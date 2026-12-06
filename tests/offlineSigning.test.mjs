import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {createOfflineSigningStore,signatureDrawingValid} from '../app/training/offlineSigningStore.mjs';
const review={title:'TEST ONLY Endorsement',body:'Student private details',credentials:'0000000CFI',consent:'Confirm',signed:false};
const drawing={strokes:[[[.1,.2],[.7,.5]]],consent:true,signed_at:'2026-12-01T19:00:00Z',stroke_aspect_ratio:3};
function fixture(){let cipher=null;const key=randomBytes(32);return {
  bytes:()=>cipher,
  store:()=>createOfflineSigningStore({read:async()=>cipher,write:async value=>{cipher=value;},
    seal:async value=>{const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);const bytes=Buffer.concat([c.update(value,'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),bytes]).toString('base64');},
    open:async value=>{const bytes=Buffer.from(value,'base64'),d=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));d.setAuthTag(bytes.subarray(12,28));return Buffer.concat([d.update(bytes.subarray(28)),d.final()]).toString('utf8');}}),
};}
test('review and queued signature persist encrypted across restart',async()=>{
 const f=fixture(),store=f.store();await store.cache(7,review);await store.enqueue(7,drawing);
 assert.ok(!f.bytes().includes(review.body));assert.ok(!f.bytes().includes('strokes'));
 const restarted=f.store();assert.deepEqual((await restarted.review(7)).signature,drawing);
 assert.equal((await restarted.list())[0].state,'pending');
});
test('signing requires a previously loaded review and explicit drawing/consent',async()=>{
 const store=fixture().store();await assert.rejects(store.enqueue(7,drawing));await store.cache(7,review);
 for(const invalid of [{...drawing,strokes:[]},{...drawing,consent:false}])await assert.rejects(store.enqueue(7,invalid));
});
test('double taps retain the first signature and original capture time',async()=>{
 const store=fixture().store();await store.cache(7,review);
 await Promise.all([store.enqueue(7,drawing),store.enqueue(7,{...drawing,signed_at:'changed'})]);
 assert.deepEqual((await store.review(7)).signature,drawing);
});
test('network failure retains the signature and retry acknowledges it once',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);
 await assert.rejects(store.drain(async()=>{throw new Error('Offline');}));
 assert.equal((await store.list())[0].state,'pending');let sends=0;
 await store.drain(async(id,signature)=>{sends++;assert.equal(id,7);assert.deepEqual(signature,drawing);return {signed:true};});
 await store.drain(async()=>{sends++;});assert.equal(sends,1);assert.deepEqual(await store.list(),[]);
});
test('lost response retries the same request and preserves duplicate protection',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);let saved=0,receipt;
 const send=async(id,signature)=>{if(receipt)return receipt;saved++;receipt={signed:true};assert.deepEqual(signature,drawing);throw new Error('Reply lost');};
 await assert.rejects(store.drain(send));await store.drain(send);assert.equal(saved,1);assert.deepEqual(await store.list(),[]);
});
test('changed, expired and forbidden requests stop for review; signatures are retained',async()=>{
 for(const status of [400,403,404,409]){const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);
 await store.drain(async()=>{throw {response:{status}};});assert.equal((await store.list())[0].state,'review');
 let retried=false;await store.drain(async()=>{retried=true;});assert.equal(retried,false);assert.deepEqual((await store.review(7)).signature,drawing);}
});
test('rate limits and server failures remain retryable',async()=>{
 for(const status of [401,408,429,503]){const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);await assert.rejects(store.drain(async()=>{throw {response:{status}};}));assert.equal((await store.list())[0].state,'pending');}
});
test('account changes prevent upload or receipt consumption',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);let active=false,sends=0;
 await store.drain(async()=>{sends++;},async()=>active);assert.equal(sends,0);
 active=true;await store.drain(async()=>{active=false;return {signed:true};},async()=>active);
 assert.equal((await store.list())[0].state,'pending');
});
test('concurrent flushes share a single send',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);let sends=0;
 await Promise.all([store.drain(async()=>{sends++;return {signed:true};}),store.drain(async()=>{sends++;return {signed:true};})]);assert.equal(sends,1);
});
test('cache refresh never replaces a reviewed signature waiting for sync',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);
 await store.cache(7,{...review,body:'different'});assert.equal((await store.review(7)).review.body,review.body);
});
test('cached reviews are bounded without evicting queued signatures',async()=>{
 const store=fixture().store();await store.cache(1,review);await store.enqueue(1,drawing);
 for(let id=2;id<40;id++)await store.cache(id,review);
 assert.equal((await store.list()).length,31);assert.deepEqual((await store.review(1)).signature,drawing);
});
test('storage overflow fails safely without replacing a saved request',async()=>{
 const store=fixture().store();await store.cache(1,review);await store.enqueue(1,drawing);
 await assert.rejects(store.cache(2,{...review,body:'x'.repeat(1024*1024)}));
 assert.deepEqual((await store.review(1)).signature,drawing);assert.equal(await store.review(2),null);
});

test('single dots, narrow marks and malformed drawings cannot be queued',async()=>{
 const store=fixture().store();await store.cache(7,review);
 for(const strokes of [[[[.5,.5]]],[[[.5,.3],[.5,.7]]],[[[NaN,.2],[.7,.5]]],[[[true,.2],[.7,.5]]],[[[-.1,.2],[.7,.5]]]]){
   assert.equal(signatureDrawingValid(strokes),false);
   await assert.rejects(store.enqueue(7,{...drawing,strokes}));
 }
 assert.equal(signatureDrawingValid(drawing.strokes),true);
});
test('server rejection reason is retained with the encrypted queued signature',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);
 await store.drain(async()=>{throw {response:{status:400,data:{detail:'Draw your signature and confirm before signing.'}}};});
 assert.equal((await store.review(7)).message,'Draw your signature and confirm before signing.');
});

test('reconciliation removes revoked cached reviews and refreshes the one current request',async()=>{
 const store=fixture().store();await store.cache(54,review);await store.cache(55,review);
 const result=await store.reconcile(async id=>{if(id===54)throw {response:{status:400}};return {...review,display_title:'Training Record — Flight 3224'};});
 assert.equal(result.offline,false);const rows=await store.list();assert.equal(rows.length,1);assert.equal(rows[0].id,55);assert.equal(rows[0].title,'Training Record — Flight 3224');
});
test('reconciliation keeps ready requests usable during a connection interruption',async()=>{
 const store=fixture().store();await store.cache(7,review);
 const result=await store.reconcile(async()=>{throw new Error('Offline');});
 assert.equal(result.offline,true);assert.equal((await store.list())[0].state,'ready');
});
test('reconciliation never deletes a queued signature or its captured consent',async()=>{
 const store=fixture().store();await store.cache(7,review);await store.enqueue(7,drawing);
 let checked=false;await store.reconcile(async()=>{checked=true;throw {response:{status:400}};});
 assert.equal(checked,false);assert.deepEqual((await store.review(7)).signature,drawing);
});
test('signature capture during reconciliation survives a late revocation response',async()=>{
 const store=fixture().store();await store.cache(7,review);
 await store.reconcile(async()=>{await store.enqueue(7,drawing);throw {response:{status:400}};});
 assert.deepEqual((await store.review(7)).signature,drawing);
});
test('completed and inaccessible unsigned reviews are removed only after server confirmation',async()=>{
 for(const response of [{signed:true},{needs_instructor_details:true},403,404,410]){
  const store=fixture().store();await store.cache(7,review);
  await store.reconcile(async()=>{if(typeof response==='number')throw {response:{status:response}};return response;});
  assert.deepEqual(await store.list(),[]);
 }
});
test('account change prevents a stale reconciliation from removing cached reviews',async()=>{
 const store=fixture().store();await store.cache(7,review);let active=true;
 await store.reconcile(async()=>{active=false;return {signed:true};},async()=>active);
 assert.equal((await store.list()).length,1);
});
