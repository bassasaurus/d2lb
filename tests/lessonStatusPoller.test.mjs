import test from 'node:test';
import assert from 'node:assert/strict';
import { createLessonStatusPoller, validateLessonStatuses } from '../app/api/lessonStatusPoller.mjs';
const status = {id:19,logbook_number:3,has_signed_lesson:true,lesson_signature_pending:false};
const response = {schema_version:1,flights:[status]};
function setup(overrides={}) {
  const calls = {fetch:0,apply:0,change:0,timers:[]};
  const poller = createLessonStatusPoller({
    read:async()=>({ids:[19],isCurrent:async()=>true}),
    fetch:async()=>{calls.fetch++;return response;},
    apply:async()=>{calls.apply++;return 1;},
    isActive:()=>true,canRequest:async()=>true,
    onChange:async()=>{calls.change++;},
    setTimer:(fn,delay)=>{calls.timers.push({fn,delay});return 1;},clearTimer:()=>{}, ...overrides,
  });
  return {poller,calls};
}
test('foreground updates use server status and schedule one small refresh',async()=>{
  const {poller,calls}=setup();await poller.refresh();
  assert.equal(calls.fetch,1);assert.equal(calls.apply,1);assert.equal(calls.change,1);
  assert.equal(calls.timers[0].delay,5000);poller.dispose();
});
test('offline and background do not request or change cached status',async()=>{
  for(const overrides of [{canRequest:async()=>false},{isActive:()=>false}]){
    const {poller,calls}=setup(overrides);await poller.refresh();assert.equal(calls.fetch,0);assert.equal(calls.apply,0);poller.dispose();
  }
});
test('account switches and disposed screens reject late responses',async()=>{
  let release; const waiting = new Promise(resolve=>{release=resolve;});
  const {poller,calls}=setup({fetch:()=>waiting});
  const first = poller.refresh();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(poller.refresh(),first);poller.dispose();release(response);await first;
  assert.equal(calls.apply,0);assert.equal(calls.change,0);assert.equal(calls.timers.length,0);
  const other=setup({read:async()=>({ids:[19],isCurrent:async()=>false})});
  await other.poller.refresh();assert.equal(other.calls.apply,0);other.poller.dispose();
});
test('transient failures back off and old APIs stop polling',async()=>{
  const {poller,calls}=setup({fetch:async()=>{throw new Error('offline');}});
  await poller.refresh();assert.equal(calls.apply,0);assert.equal(calls.timers[0].delay,10000);poller.dispose();
  const old=setup({fetch:async()=>{throw {response:{status:404}};}});
  await old.poller.refresh();await old.poller.refresh();assert.equal(old.calls.timers.length,0);old.poller.dispose();
});
test('malformed or unsolicited status cannot modify the cache',()=>{
  assert.deepEqual(validateLessonStatuses(response,[19]),[status]);
  for(const data of [{flights:[]},{schema_version:1,flights:[{...status,id:20}]},
    {schema_version:1,flights:[{...status,has_signed_lesson:'true'}]},
    {schema_version:1,flights:[status,status]}]) assert.throws(()=>validateLessonStatuses(data,[19]));
});
