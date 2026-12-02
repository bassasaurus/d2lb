import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {AESEncryptionKey,AESSealedData,aesEncryptAsync,aesDecryptAsync} from 'expo-crypto';
import {DeviceEventEmitter} from 'react-native';
import {lessonApi} from '../lessons/lessonApi';
import {createOfflineSigningStore} from './offlineSigningStore.mjs';
import {encryptedSigningStorage} from './encryptedSigningStorage.mjs';
import {localChanges} from '../storage/localChanges.mjs';

const stores=new Map();
const secureOptions={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
export async function offlineSigning(){
  const client=await lessonApi(),scope=client.scope;
  if(!stores.has(scope)){
    stores.set(scope,createOfflineSigningStore(encryptedSigningStorage({scope,
      storage:{get:key=>AsyncStorage.getItem(key),set:(key,value)=>AsyncStorage.setItem(key,value)},
      secure:{get:key=>SecureStore.getItemAsync(key,secureOptions),set:(key,value)=>SecureStore.setItemAsync(key,value,secureOptions)},
      crypto:{
        generate:async()=>(await AESEncryptionKey.generate()).encoded('base64'),
        import:value=>AESEncryptionKey.import(value,'base64'),
        seal:async(value,key,account)=>(await aesEncryptAsync(new globalThis.TextEncoder().encode(value),key,
          {additionalData:new globalThis.TextEncoder().encode(account)})).combined('base64'),
        open:async(value,key,account)=>new globalThis.TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(value),key,
          {additionalData:new globalThis.TextEncoder().encode(account)})),
      },
    })));
  }
  return {store:stores.get(scope),client};
}
export async function pendingOfflineSignatures(){
  const {store}=await offlineSigning();return (await store.list()).some(row=>row.state==='pending');
}
export async function syncOfflineSignatures(){
  const {store,client}=await offlineSigning();
  await store.drain(async(id,signature,review)=>{
    const fresh=await client.signingReview(id);
    if(fresh.signed)return fresh;
    if(['title','body','credentials','consent'].some(field=>fresh[field]!==review[field])){
      const error=new Error('Signing Details Changed.');error.response={status:409};throw error;
    }
    return client.signHere(id,signature);
  },client.current);
  if(await client.current())DeviceEventEmitter.emit('training-updated');
}
export function signingQueued(){localChanges.notify();DeviceEventEmitter.emit('training-updated');}
