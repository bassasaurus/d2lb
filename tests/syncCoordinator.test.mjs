import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyncCoordinator} from '../app/api/syncCoordinator.mjs';
const tick = () => new Promise(setImmediate);
function deferred() {let resolve, reject;const promise = new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
function harness(overrides = {}) {
  let account = 'a';const calls=[],events=[];
  const request = createSyncCoordinator({context: async()=>{
    const key=account;return {key,current:async()=>key===account};
  }, stages:Object.fromEntries(['logbook','lessons','signatures'].map(name=>[name,async options=>{
    calls.push([name,options]);return overrides[name] ? overrides[name](options) : 'scope-a';
  }])),notify:(...event)=>events.push(event)});
  return {request,calls,events,switchAccount:()=>{account='b';}};
}
test('overlapping screens and scheduler share a pipeline and keep dependency order',async()=>{
  const hold=deferred();const h=harness({logbook:()=>hold.promise});
  const first=h.request();await tick();
  const second=h.request({include:['logbook','lessons','signatures']});await tick();
  assert.equal(h.calls.length,1);hold.resolve('scope-a');
  assert.deepEqual(await Promise.all([first,second]),['scope-a','scope-a']);
  assert.deepEqual(h.calls.map(([name])=>name),['logbook','lessons','signatures']);
  assert.deepEqual(h.events.map(([event])=>event),['started','completed']);
});
test('explicit retry waits for a normal run, then concurrent retries coalesce',async()=>{
  const normal=deferred(),retry=deferred();
  const h=harness({logbook:options=>options.retry?retry.promise:normal.promise});
  const first=h.request();await tick();
  const retries=[h.request({retry:true}),h.request({retry:true})];await tick();
  assert.equal(h.calls.length,1);normal.resolve('scope-a');await first;await tick();
  assert.equal(h.calls.length,2);assert.equal(h.calls[1][1].retry,true);
  retry.resolve('scope-a');await Promise.all(retries);assert.equal(h.calls.length,2);
});
test('explicit retry survives prior failure and failed requests do not poison future work',async()=>{
  const hold=deferred();let attempt=0;
  const h=harness({logbook:()=>++attempt===1?hold.promise:'scope-a'});
  const first=h.request();const rejected=assert.rejects(first,/offline/);await tick();
  const retry=h.request({retry:true});hold.reject(new Error('offline'));
  await rejected;assert.equal(await retry,'scope-a');assert.equal(attempt,2);
  assert.deepEqual(h.events.map(([event])=>event),['started','failed','started','completed']);
});
test('account switch stops remaining stages and suppresses old-account result events',async()=>{
  const hold=deferred();const h=harness({logbook:()=>hold.promise});
  const old=h.request({include:['logbook','lessons','signatures']});
  const rejected=assert.rejects(old,/Account changed/);await tick();h.switchAccount();hold.resolve();await rejected;
  assert.deepEqual(h.calls.map(([name])=>name),['logbook']);
  assert.deepEqual(h.events.map(([event])=>event),['started']);
  await h.request({include:['signatures']});assert.equal(h.calls.at(-1)[0],'signatures');
});
test('a stage already completed can run again for newly queued local edits',async()=>{
  const hold=deferred();const h=harness({lessons:()=>hold.promise});
  const first=h.request({include:['logbook','lessons']});await tick();
  const second=h.request();await tick();hold.resolve();await Promise.all([first,second]);
  assert.deepEqual(h.calls.map(([name])=>name),['logbook','lessons','logbook']);
});
test('training-only retry never retries unrelated logbook operations',async()=>{
  const h=harness();await h.request({include:['signatures']});
  assert.deepEqual(h.calls,[['signatures',undefined]]);
});
test('stage failure leaves subsequent stages unexecuted and allows a safe later request',async()=>{
  let fail=true;const h=harness({lessons:()=>{if(fail)throw new Error('not connected');}});
  await assert.rejects(h.request({include:['logbook','lessons','signatures']}),/not connected/);
  assert.deepEqual(h.calls.map(([name])=>name),['logbook','lessons']);
  fail=false;await h.request({include:['logbook','lessons','signatures']});
  assert.equal(h.calls.at(-1)[0],'signatures');
});
test('completion subscribers can request fresh work without joining a finished job',async()=>{
  let requests=0;let followup;let request;
  request=createSyncCoordinator({context:async()=>({key:'a',current:async()=>true}),stages:{logbook:async()=>++requests},
    notify:event=>{if(event==='completed'&&requests===1)followup=request();}});
  await request();await followup;assert.equal(requests,2);
});
