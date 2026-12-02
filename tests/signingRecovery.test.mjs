import test from 'node:test';
import assert from 'node:assert/strict';
import {persistenceFixture,review,drawing} from './helpers/signingPersistence.mjs';

async function queued(){const f=persistenceFixture();await f.store().cache(7,review);await f.store().enqueue(7,drawing);return f;}

test('full storage preserves the prior encrypted signature and permits a later retry',async()=>{
  const f=await queued(),before=f.bytes.get('offline-signing:a');f.fault.write=true;
  await assert.rejects(f.store().cache(8,review),/Storage full/);
  assert.equal(f.bytes.get('offline-signing:a'),before);
  f.fault.write=false;await f.store().cache(8,review);
  assert.deepEqual((await f.store().review(7)).signature,drawing);
});
test('unreadable storage never becomes an empty replacement cache',async()=>{
  const f=await queued(),before=f.bytes.get('offline-signing:a');f.fault.read=true;
  await assert.rejects(f.store().cache(8,review));f.fault.read=false;
  assert.equal(f.bytes.get('offline-signing:a'),before);
});
test('missing device key cannot generate a new key over existing ciphertext',async()=>{
  const f=await queued(),before=f.bytes.get('offline-signing:a'),key=f.keys.get('offline-signing-key-a');
  const generated=f.metrics.generated;f.keys.clear();
  await assert.rejects(f.store().cache(8,review),/Key Is Unavailable/);
  assert.equal(f.metrics.generated,generated);assert.equal(f.bytes.get('offline-signing:a'),before);
  f.keys.set('offline-signing-key-a',key);assert.deepEqual((await f.store().review(7)).signature,drawing);
});
test('locked secure storage leaves the drawing intact for an unlocked retry',async()=>{
  const f=await queued(),before=f.bytes.get('offline-signing:a');f.fault.keyRead=true;
  const store=f.store();await assert.rejects(store.list(),/Device locked/);
  f.fault.keyRead=false;assert.deepEqual((await store.review(7)).signature,drawing);
  assert.equal(f.bytes.get('offline-signing:a'),before);
});
test('failed key creation cannot write plaintext or poison the key retry',async()=>{
  const f=persistenceFixture(),store=f.store();f.fault.keyWrite=true;
  await assert.rejects(store.cache(7,review));assert.equal(f.bytes.size,0);assert.equal(f.keys.size,0);
  f.fault.keyWrite=false;await store.cache(7,review);
  assert.equal((await store.list()).length,1);assert.equal(f.keys.size,1);
  assert.ok(!f.bytes.get('offline-signing:a').includes(review.body));
});
test('concurrent encrypted writes share one device key',async()=>{
  const f=persistenceFixture(),store=f.store();
  await Promise.all([store.cache(7,review),store.cache(8,review),store.cache(9,review)]);
  assert.equal(f.metrics.generated,1);assert.equal((await f.store().list()).length,3);
});
test('authenticated encryption detects changed ciphertext without overwriting it',async()=>{
  const f=await queued(),data=Buffer.from(f.bytes.get('offline-signing:a'),'base64');data[20]^=1;
  const damaged=data.toString('base64');f.bytes.set('offline-signing:a',damaged);
  await assert.rejects(f.store().list());await assert.rejects(f.store().cache(8,review));
  assert.equal(f.bytes.get('offline-signing:a'),damaged);
});
test('copying key and ciphertext to another account fails the account binding',async()=>{
  const f=await queued();f.keys.set('offline-signing-key-b',f.keys.get('offline-signing-key-a'));
  f.bytes.set('offline-signing:b',f.bytes.get('offline-signing:a'));
  await assert.rejects(f.store('b').list());assert.deepEqual((await f.store('a').review(7)).signature,drawing);
});
test('unknown versions and malformed decrypted state remain available for recovery',async()=>{
  for(const value of ['{broken',JSON.stringify({version:2,requests:{}}),JSON.stringify({version:1,requests:[]}),JSON.stringify({version:1,requests:{7:null}})]){
    const f=persistenceFixture(),adapter=f.adapter('a'),raw=await adapter.seal(value);f.bytes.set('offline-signing:a',raw);
    await assert.rejects(f.store().cache(8,review));assert.equal(f.bytes.get('offline-signing:a'),raw);
  }
});
test('uncertain local write retries preserve the first capture rather than signing twice',async()=>{
  const f=persistenceFixture(),store=f.store();await store.cache(7,review);f.fault.afterWrite=true;
  await assert.rejects(store.enqueue(7,drawing));f.fault.afterWrite=false;
  await f.store().enqueue(7,{...drawing,signed_at:'different retry time'});
  assert.deepEqual((await f.store().review(7)).signature,drawing);
});
test('failed receipt cleanup retains an acknowledged signature until safe retry',async()=>{
  const f=await queued(),store=f.store();let serverRecords=0,receipt;
  const send=async()=>{if(!receipt){serverRecords++;receipt={signed:true};}return receipt;};
  f.fault.write=true;await assert.rejects(store.drain(send));f.fault.write=false;
  assert.deepEqual((await f.store().review(7)).signature,drawing);
  await f.store().drain(send);assert.equal(serverRecords,1);assert.deepEqual(await f.store().list(),[]);
});
test('failed rejection-status write retains all original signature data',async()=>{
  const f=await queued();f.fault.write=true;
  await assert.rejects(f.store().drain(async()=>{throw {response:{status:409}};}));f.fault.write=false;
  assert.deepEqual((await f.store().review(7)).signature,drawing);
});
