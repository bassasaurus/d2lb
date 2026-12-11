import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrainingListPoller, trainingNetworkAvailable} from '../app/training/trainingListPoller.mjs';
const token=letter=>({schema_version:1,section:'issued_ground',revision:letter.repeat(64)});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('training can load from a local API without public internet while truly offline production stays paused',()=>{
  const offline={isConnected:false,isInternetReachable:false};
  for(const origin of ['http://127.0.0.1:8000','http://localhost:8000','http://10.0.2.2:8000'])
    assert.equal(trainingNetworkAvailable(offline,origin),true);
  assert.equal(trainingNetworkAvailable(offline,'https://direct2logbook.com'),false);
  assert.equal(trainingNetworkAvailable(offline,'https://localhost.evil.example'),false);
  assert.equal(trainingNetworkAvailable({isConnected:true,isInternetReachable:false},'http://192.168.1.20:8000'),true);
  assert.equal(trainingNetworkAvailable({isConnected:null,isInternetReachable:null},'https://direct2logbook.com'),true);
  assert.equal(trainingNetworkAvailable({isConnected:true,isInternetReachable:true},'https://direct2logbook.com'),true);
});
function setup(overrides={}){
  const timers=new Map(),calls={reads:0,changes:0,errors:0,unavailable:0};let id=0;
  const poller=createTrainingListPoller({section:'issued_ground',read:async()=>({current:async()=>true}),
    fetchRevision:async()=>{calls.reads++;return token('a');},onChange:async()=>{calls.changes++;},
    onError:()=>{calls.errors++;},onUnavailable:()=>{calls.unavailable++;},
    setTimer:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimer:key=>timers.delete(key),...overrides});
  return {poller,calls,timers,fire:delay=>{const entry=[...timers].find(([,timer])=>timer.delay===delay);assert.ok(entry);timers.delete(entry[0]);entry[1].fn();}};
}
test('an empty list keeps checking and discovers a new request, then a signature',async()=>{
  const revisions=[token('a'),token('a'),token('b'),token('c')];
  const state=setup({fetchRevision:async()=>revisions.shift()});
  await state.poller.refresh();assert.equal(state.calls.changes,1);
  await state.poller.refresh();assert.equal(state.calls.changes,1);
  await state.poller.refresh();await state.poller.refresh();assert.equal(state.calls.changes,3);
  assert.equal([...state.timers.values()][0].delay,5000);state.poller.dispose();
});
test('a failed list fetch is retried even when the server revision has not changed',async()=>{
  let tries=0;
  const state=setup({onChange:async()=>{if(++tries===1)throw new Error('network');}});
  await state.poller.refresh();assert.equal(state.calls.errors,1);
  assert.ok([...state.timers.values()].some(timer=>timer.delay===10000));
  await state.poller.refresh();assert.equal(tries,2);state.poller.dispose();
});
test('paused, disposed and switched-account requests cannot apply responses',async()=>{
  let active=false,current=true,release;
  const state=setup({isActive:()=>active,read:async()=>({current:async()=>current}),fetchRevision:()=>new Promise(resolve=>{release=resolve;})});
  await state.poller.refresh();assert.equal(state.calls.changes,0);active=true;
  const pending=state.poller.refresh();await flush();current=false;release(token('b'));await pending;
  assert.equal(state.calls.changes,0);
  current=true;const next=state.poller.refresh();await flush();state.poller.dispose();release(token('c'));await next;
  assert.equal(state.calls.changes,0);assert.equal(state.timers.size,0);
});
test('requests never overlap and unsupported deployments fall back once',async()=>{
  let release;
  const state=setup({fetchRevision:()=>new Promise(resolve=>{release=resolve;})});
  const first=state.poller.refresh();assert.equal(state.poller.refresh(),first);await flush();release(token('a'));await first;state.poller.dispose();
  const old=setup({fetchRevision:async()=>{throw {response:{status:404}};}});
  await old.poller.refresh();await old.poller.refresh();assert.equal(old.calls.unavailable,1);assert.equal(old.timers.size,0);old.poller.dispose();
});
test('malformed or wrong-list revisions never replace a list',async()=>{
  for(const data of [null,{...token('a'),section:'received_ground'},token('z')]){
    const state=setup({fetchRevision:async()=>data});await state.poller.refresh();assert.equal(state.calls.changes,0);assert.equal(state.calls.errors,1);state.poller.dispose();
  }
});
