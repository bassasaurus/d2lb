import test from 'node:test';
import assert from 'node:assert/strict';
import {loadJsxModule} from './helpers/jsxModule.mjs';
import {hookHarness} from './helpers/hookHarness.mjs';
const tick=()=>new Promise(setImmediate);
const plain=value=>JSON.parse(JSON.stringify(value));

function submission({save=async value=>value,complete=async()=>{},enter=false}={}) {
  const h=hookHarness();const calls=[];
  const Hook=loadJsxModule(new URL('../app/components/flightForm/useFlightSubmission.js',import.meta.url),{react:h.react}, {},'useFlightSubmission');
  const draft={handle:{current:{complete}},savedNavigation:{current:false}};
  const callbacks={save,draft,selectedAircraft:()=>null,onSaved:value=>calls.push(['saved',value]),
    onEnterLessonDetails:value=>calls.push(['lesson',value]),onReset:()=>calls.push(['reset'])};
  const result=h.render(()=>Hook(callbacks));result.setLessonIntent(enter);
  const helpers={resetForm:value=>calls.push(['form',value]),setErrors:value=>calls.push(['errors',value]),
    setStatus:value=>calls.push(['status',value]),setSubmitting:value=>calls.push(['submitting',value])};
  return {result,draft,calls,helpers};
}

test('submission persists prepared values before clearing the draft and follows the selected lesson action',async()=>{
  const order=[];const f=submission({enter:true,save:async values=>{order.push('save');return {...values,local_id:'phone-id'};},
    complete:async()=>order.push('complete')});
  const values={date:'12/11/2026',route:'iah-aus',duration:'1.0',pilot_in_command:true,dual:false};
  await f.result.submit(values,f.helpers);
  assert.deepEqual(order,['save','complete']);assert.equal(f.draft.savedNavigation.current,true);
  const lesson=f.calls.find(([event])=>event==='lesson')[1];assert.equal(lesson.route,'IAH-AUS');assert.equal(lesson.dual,true);
  assert.equal(lesson.validate_airports,true);assert.equal(lesson.local_id,'phone-id');
  assert.equal(values.dual,false);assert.deepEqual(f.calls.map(([event])=>event),['form','reset','lesson','submitting']);
});

test('concurrent submit calls persist once, and Dual retains lesson navigation without an explicit button intent',async()=>{
  let release;let saves=0;
  const pending=new Promise(resolve=>{release=resolve;});
  const f=submission({save:async()=>{saves++;await pending;return {local_id:'queued'};}});
  const values={route:'IAH-AUS',dual:true};
  const first=f.result.submit(values,f.helpers);
  await f.result.submit(values,f.helpers);assert.equal(saves,1);
  release();await first;assert.equal(f.calls.filter(([event])=>event==='lesson').length,1);
});

test('failed persistence keeps the draft and maps validation errors without success navigation',async()=>{
  let cleared=false;
  const f=submission({save:async()=>{throw {response:{status:400,data:{duration:['Enter Duration.']}}};},complete:async()=>{cleared=true;}});
  await f.result.submit({route:'IAH-AUS'},f.helpers);
  assert.equal(cleared,false);assert.equal(f.draft.savedNavigation.current,false);
  assert.deepEqual(plain(f.calls.find(([event])=>event==='errors')[1]),{duration:'Enter Duration.'});
  assert.equal(f.calls.some(([event])=>event==='saved' || event==='lesson'),false);
  assert.deepEqual(f.calls.at(-1),['submitting',false]);
});

test('ordinary offline save retains its queued identity and calls only the saved action',async()=>{
  const f=submission({save:async()=>({local_id:'offline-flight',sync_state:'pending_create'})});
  await f.result.submit({route:'IAH-AUS',dual:false},f.helpers);
  assert.equal(f.calls.find(([event])=>event==='saved')[1].sync_state,'pending_create');
  assert.equal(f.calls.some(([event])=>event==='lesson'),false);
});

function draftActions({flush=async()=>{}}={}) {
  const h=hookHarness();const calls=[];const alerts=[];
  const Hook=loadJsxModule(new URL('../app/components/flightForm/useFlightDraftActions.js',import.meta.url),{
    react:h.react,'react-native':{Alert:{alert:(...args)=>alerts.push(args)}},
  },{},'useFlightDraftActions');
  const render=()=>h.render(()=>Hook({onDraftSaved:()=>calls.push('saved'),onChooseDefault:()=>calls.push('settings')}));
  const current=render();current.handle.current={flush};
  return {render,current,calls,alerts};
}

test('draft save is guarded against duplicate taps and completes before navigating',async()=>{
  let release;let flushes=0;const pending=new Promise(resolve=>{release=resolve;});
  const h=draftActions({flush:async()=>{flushes++;await pending;}});
  const first=h.current.save();await h.current.save();assert.equal(flushes,1);assert.equal(h.render().saving,true);
  assert.deepEqual(h.calls,[]);release();await first;
  assert.deepEqual(h.calls,['saved']);assert.equal(h.current.savedNavigation.current,true);assert.equal(h.render().saving,false);
});

test('failed draft writes block leaving both through Save Draft and Choose Default',async()=>{
  const h=draftActions({flush:async()=>{throw new Error('disk full');}});
  await h.current.save();await h.current.chooseDefault();
  assert.deepEqual(h.calls,[]);assert.equal(h.current.savedNavigation.current,false);assert.equal(h.alerts.length,2);
});

test('reference loading pins both lookups to one account, ignores stale results, and reports real loading failures',async()=>{
  for (const mode of ['ready','unfocused','account-changed','failed']) {
    const h=hookHarness();let focus,version=1,scope='account-a',release;
    const pending=new Promise(resolve=>{release=resolve;});const lookups=[];
    const Hook=loadJsxModule(new URL('../app/components/flightForm/useFlightReferences.js',import.meta.url),{
      react:h.react,'@react-navigation/native':{useFocusEffect:read=>{focus=read;}},
      '../../auth/session':{session:{snapshot:()=>({version})}},'../../storage/flights':{flightScope:async()=>scope},
      '../../storage/aircraft':{listAircraft:async account=>{lookups.push(account);await pending;if(mode==='failed')throw new Error('disk');return [{aircraft_type:'C172'}];}},
      '../../storage/tailnumbers':{listTailnumbers:async account=>{lookups.push(account);await pending;return [{registration:'TEST'}];}},
    },{},'useFlightReferences');
    const render=()=>h.render(()=>Hook());const initial=render();const cleanup=focus();await tick();
    assert.equal(initial.references.current.status,'loading');
    if(mode==='unfocused')cleanup();if(mode==='account-changed'){version=2;scope='account-b';}
    release();await tick();const result=render();
    assert.deepEqual(lookups,['account-a','account-a']);
    assert.equal(result.references.current.status,mode==='ready'?'ready':mode==='failed'?'error':'loading');
    assert.equal(result.aircraft.length,mode==='ready'?1:0);
    if(mode==='ready')assert.equal(result.selectedAircraft({aircraft_type:'C172'}).aircraft_type,'C172');
    cleanup();
  }
});
