import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {encryptedSigningStorage} from '../app/training/encryptedSigningStorage.mjs';
const crypto={generate:async()=>randomBytes(32).toString('base64'),import:async value=>Buffer.from(value,'base64'),
  seal:async(value,key,scope)=>{const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(scope));const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64');},
  open:async(value,key,scope)=>{const raw=Buffer.from(value,'base64'),cipher=createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));cipher.setAAD(Buffer.from(scope));cipher.setAuthTag(raw.subarray(12,28));return Buffer.concat([cipher.update(raw.subarray(28)),cipher.final()]).toString('utf8');}};
function fixture(){const values=new Map(),keys=new Map();return {values,keys,store:(scope,namespace='offline-lessons')=>encryptedSigningStorage({scope,namespace,crypto,storage:{get:async key=>values.get(key),set:async(key,value)=>values.set(key,value)},secure:{get:async key=>keys.get(key),set:async(key,value)=>keys.set(key,value)}})};}
test('lesson text and email persist only as authenticated ciphertext and recover after restart',async()=>{
 const f=fixture(),store=f.store('account-one'),data='Lesson: TEST ONLY stalls; instructor@example.test';
 await store.write(await store.seal(data));const raw=await store.read();assert.equal(raw.includes('stalls'),false);assert.equal(raw.includes('example.test'),false);
 assert.equal(await f.store('account-one').open(raw),data);
});
test('lesson and signature storage use separate keys; accounts cannot decrypt each other',async()=>{
 const f=fixture(),lessons=f.store('account-one'),signatures=f.store('account-one','offline-signing'),other=f.store('account-two');
 const raw=await lessons.seal('private lesson');await assert.rejects(signatures.open(raw));await assert.rejects(other.open(raw));
 assert.equal(f.keys.size,3);
});
test('missing encryption keys never replace or silently erase saved lesson data',async()=>{
 const f=fixture(),store=f.store('account-one');await store.write(await store.seal('private'));const raw=await store.read();f.keys.clear();
 await assert.rejects(f.store('account-one').open(raw),/Key Is Unavailable/);assert.equal(await store.read(),raw);assert.equal(f.keys.size,0);
});
