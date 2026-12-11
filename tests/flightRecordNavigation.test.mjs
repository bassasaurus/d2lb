import test from 'node:test';
import assert from 'node:assert/strict';
import {flightRouteParams,flightRouteIdentity,readFlightRecord,flightInitialValues,requireEditableFlight} from '../app/flights/flightRecord.mjs';
import {loadJsxModule,nodes} from './helpers/jsxModule.mjs';
import {hookHarness} from './helpers/hookHarness.mjs';
const tick=()=>new Promise(setImmediate);
const plain=value=>JSON.parse(JSON.stringify(value));

test('routes contain only stable IDs, including offline records and legacy route recovery',()=>{
  const record={id:42,local_id:'phone-uuid',duration:'2.0',remarks:'private',has_signed_lesson:true};
  assert.deepEqual(flightRouteParams(record),{localId:'phone-uuid',flightId:42});
  assert.deepEqual(flightRouteParams({local_id:'offline-only'}),{localId:'offline-only'});
  assert.deepEqual(flightRouteParams({id:42}),{localId:'server:42',flightId:42});
  assert.deepEqual(flightRouteIdentity({item:record}),{localId:'phone-uuid',flightId:42});
  assert.deepEqual(flightRouteIdentity({localId:'new-offline',item:record}),{localId:'new-offline',flightId:undefined});
});

test('stored records take precedence over navigation snapshots and normalization leaves storage untouched',async()=>{
  const record={id:42,local_id:'phone-uuid',duration:'2.0',night:null,legacy_operating_rules:null,
    approaches:[{approach_type:'ILS',number:'1'}]};
  const source=JSON.stringify(record);const scopes=[];
  const store={list:async scope=>{scopes.push(scope);return [record];}};
  assert.equal(await readFlightRecord(store,'account',flightRouteIdentity({item:{...record,duration:'old'}})),record);
  assert.equal(await readFlightRecord(store,'account',{localId:'server:42',flightId:42}),record);
  assert.equal(await readFlightRecord(store,'account',{localId:'missing'}),null);
  assert.deepEqual(scopes,['account','account','account']);
  const values=flightInitialValues(record);assert.equal(values.night,'');assert.equal(values.legacy_operating_rules,null);
  assert.equal(values.approaches.length,4);values.approaches[0].number='4';
  assert.equal(JSON.stringify(record),source);
});

function recordsHarness({pendingRead=false}={}) {
  const h=hookHarness();let focus,stop,version=1,scope='account-a',change,sync,sessionChange;
  let records=[{id:42,local_id:'phone-uuid',duration:'2.0'}],gate,release;
  const waits=new Promise(resolve=>{release=resolve;});if(pendingRead)gate=waits;
  const store={list:async requested=>{assert.equal(requested,'account-a');const snapshot=records;await gate;return snapshot;}};
  const Hook=loadJsxModule(new URL('../app/flights/useFlightRecord.js',import.meta.url),{
    react:h.react,'@react-navigation/native':{useFocusEffect:callback=>{focus=callback;}},
    '../auth/session':{session:{snapshot:()=>({version}),subscribe:listener=>{sessionChange=listener;return()=>{sessionChange=null;};}}},
    '../storage/flights':{flightScope:async()=>scope,flightStore:async()=>store},
    '../storage/localChanges.mjs':{localChanges:{subscribe:listener=>{change=listener;return()=>{change=null;};}}},
    '../api/autoSync.mjs':{subscribeAutoSync:listener=>{sync=listener;return()=>{sync=null;};}},
  });
  const render=()=>h.render(()=>Hook({localId:'phone-uuid',flightId:42}));
  render();stop=focus();
  return {render,replace:next=>{records=next;},release:()=>{gate=null;release();},
    change:account=>change?.(account),sync:event=>sync?.(event),
    switchAccount:()=>{version=2;scope='account-b';sessionChange?.({version});},
    stop:()=>stop(),listeners:()=>[change,sync,sessionChange]};
}

test('record hook reads the local store offline and refreshes updated locks without writing navigation state',async()=>{
  const h=recordsHarness();await tick();
  assert.equal(h.render().flight.duration,'2.0');assert.equal(h.render().scope,'account-a');
  h.replace([{id:42,local_id:'phone-uuid',duration:'3.0',has_signed_lesson:true}]);
  h.change('another-account');await tick();assert.equal(h.render().flight.duration,'2.0');
  h.change('account-a');await tick();assert.equal(h.render().flight.duration,'3.0');
  assert.throws(()=>requireEditableFlight(h.render().flight),/Signed Lesson Details/);
  h.replace([]);h.sync('completed');await tick();assert.equal(h.render().flight,null);assert.match(h.render().error,/No Longer Available/);
  h.stop();assert.deepEqual(h.listeners(),[null,null,null]);
});

test('an account switch or unmount discards in-flight reads and prevents old-account edits',async()=>{
  for(const mode of ['account','unmount']) {
    const h=recordsHarness({pendingRead:true});await tick();
    if(mode==='account')h.switchAccount();else h.stop();
    h.release();await tick();assert.equal(h.render().flight,null);
    if(mode==='account'){await assert.rejects(h.render().readCurrent(),/Account Changed/);h.stop();}
  }
});

test('a change arriving during a read gets another read rather than losing the update',async()=>{
  const h=recordsHarness();await tick();
  // Start another read, then notify again before its asynchronous work completes.
  h.change('account-a');h.replace([{id:42,local_id:'phone-uuid',has_signed_lesson:true}]);h.change('account-a');
  await tick();assert.equal(h.render().flight.has_signed_lesson,true);h.stop();
});

test('edit screen uses current record fields, checks new locks at save time, and returns only IDs',async()=>{
  const h=hookHarness();const calls=[];let current={id:42,local_id:'phone-uuid',duration:'2.0',approaches:[]};
  const Screen=loadJsxModule(new URL('../app/Screens/FlightUpdateScreen.js',import.meta.url),{
    react:h.react,'@react-navigation/native':{useNavigation:()=>({replace:(...args)=>calls.push(['replace',...args]),popTo:(...args)=>calls.push(['popTo',...args])})},
    '../api/useFlightLessonStatus':()=>{},'../components/AppText':'Text','../components/Card':'Card',
    '../components/LessonLock':'LessonLock','../components/FlightForm':'FlightForm','../flights/FlightRecordStatus':'FlightRecordStatus',
    '../storage/flights':{saveLocalFlight:async(value,options)=>{calls.push(['save',value,options]);return value;}},
    '../flights/useFlightRecord':identity=>{assert.equal(identity.localId,'phone-uuid');return {flight:current,
      readCurrent:async()=>({record:current,scope:'account-a'})};},
  });
  const render=()=>h.render(()=>Screen({route:{params:{localId:'phone-uuid',item:{duration:'stale'}}}}));
  const form=render();assert.equal(form.type,'FlightForm');assert.equal(form.props.initialValues.duration,'2.0');
  await form.props.onSave(current);assert.deepEqual(plain(calls[0][2]),{expectedScope:'account-a'});
  form.props.onSaved(current);assert.deepEqual(plain(calls[1]),['popTo','FlightDetail',{localId:'phone-uuid',flightId:42}]);
  for(const flag of ['has_signed_lesson','lesson_signature_pending']) {
    current={...current,[flag]:true};
    assert.notEqual(render().type,'FlightForm');
    await assert.rejects(form.props.onSave(current));delete current[flag];
  }
  current=null;await assert.rejects(form.props.onSave({id:42}));
  assert.equal(calls.filter(([event])=>event==='save').length,1);
});

test('local persistence keeps the queued identity and rejects account changes before writing',async()=>{
  for (const mode of ['save','wrong-scope','account-change']) {
    let version=1,scope='account-a';const writes=[];
    const save=loadJsxModule(new URL('../app/storage/flights.js',import.meta.url),{
      '../monitoring':{monitoring:{breadcrumb(){},report(){}}},
      '../monitoring/core.mjs':{monitoredStorage:db=>db},
      '../auth/session':{session:{snapshot:()=>({version}),getToken:async()=>'test-token'}},
      'expo-sqlite':{openDatabaseAsync:async()=>{if(mode==='account-change'){version=2;scope='account-b';}return {};}},
      'expo-crypto':{CryptoDigestAlgorithm:{SHA256:'sha256'},digestStringAsync:async()=>'partition',randomUUID:()=>assert.fail('existing local ID must be retained')},
      '@react-native-async-storage/async-storage':{getItem:async()=>scope},
      '../api/axiosConfig':{defaults:{baseURL:'https://example.invalid'}},
      './flightStore.mjs':{createFlightStore:()=>({save:async(...args)=>{writes.push(args);return 7;}})},
    },{},'saveLocalFlight');
    const record={id:42,local_id:'phone-uuid',duration:'2.0'};
    if(mode==='save') {
      const result=await save(record,{expectedScope:'account-a'});
      assert.equal(result.local_id,'phone-uuid');assert.equal(result.sync_generation,7);assert.equal(result.sync_state,'pending_update');
      assert.equal(writes.length,1);assert.deepEqual(plain(writes[0]),['account-a','phone-uuid',record]);
    } else {
      await assert.rejects(save(record,{expectedScope:mode==='wrong-scope'?'another-account':'account-a'}),/Account Changed/);
      assert.deepEqual(writes,[]);
    }
  }
});

test('a local update during the initial record read is not lost while offline',async()=>{
  const h=recordsHarness({pendingRead:true});await tick();
  h.replace([{id:42,local_id:'phone-uuid',duration:'4.0',has_signed_lesson:true}]);
  h.change('account-a');h.release();await tick();
  assert.equal(h.render().flight.duration,'4.0');
  assert.equal(h.render().flight.has_signed_lesson,true);h.stop();
});
