import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {AESEncryptionKey,AESSealedData,aesEncryptAsync,aesDecryptAsync,randomUUID} from 'expo-crypto';
import {DeviceEventEmitter} from 'react-native';
import {encryptedSigningStorage} from '../training/encryptedSigningStorage.mjs';
import {createOfflineLessonQueue,prepareOfflineLesson} from './offlineLessonQueue.mjs';
import {lessonApi} from './lessonApi';
import {flightStore} from '../storage/flights';
import {localChanges} from '../storage/localChanges.mjs';
const stores=new Map();
export async function offlineLessons(){
  const client=await lessonApi(),scope=client.scope;
  if(!stores.has(scope))stores.set(scope,createOfflineLessonQueue({...encryptedSigningStorage({scope,namespace:'offline-lessons',
    storage:{get:key=>AsyncStorage.getItem(key),set:(key,value)=>AsyncStorage.setItem(key,value)},
    secure:{get:key=>SecureStore.getItemAsync(key),set:(key,value)=>SecureStore.setItemAsync(key,value,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY})},
    crypto:{generate:async()=>(await AESEncryptionKey.generate()).encoded('base64'),import:value=>AESEncryptionKey.import(value,'base64'),
      seal:async(value,key,account)=>(await aesEncryptAsync(new globalThis.TextEncoder().encode(value),key,{additionalData:new globalThis.TextEncoder().encode(account)})).combined('base64'),
      open:async(value,key,account)=>new globalThis.TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(value),key,{additionalData:new globalThis.TextEncoder().encode(account)}))},
  }),uuid:randomUUID}));
  return {store:stores.get(scope),client};
}
export async function pendingOfflineLessons(){const {store}=await offlineLessons();return (await store.list()).some(row=>row.state==='pending');}
export async function syncOfflineLessons(){
  const {store,client}=await offlineLessons(),flights=await flightStore();
  await store.drain({current:client.current,resolve:async row=>{
    const record=(await flights.list(client.scope)).find(f=>f.local_id===row.flight.local_id || (row.flight.id && f.id===row.flight.id));
    if(record?.needs_attention){const error=new Error('Flight Needs Review.');error.response={status:409,data:{detail:'Correct the Flight Sync Issue Before Sending This Lesson Request.'}};throw error;}
    if(record)return record;
    if((await flights.deletedRecords(client.scope)).some(f=>f.local_id===row.flight.local_id)){
      const error=new Error('Flight Was Deleted.');error.response={status:409,data:{detail:'This Flight Was Deleted. The Lesson Request Was Not Sent.'}};throw error;
    }
    if(row.flight.id)return client.progressFlight(row.flight.id);
    return null;
  },
    prepare:(row,flight)=>prepareOfflineLesson(client,row,flight),send:request=>client.send(request.flightId,request.context,request.fields,request.signing_method || 'email')});
  if(await client.current())DeviceEventEmitter.emit('training-updated');
}
export function lessonQueued(){localChanges.notify();DeviceEventEmitter.emit('training-updated');}
