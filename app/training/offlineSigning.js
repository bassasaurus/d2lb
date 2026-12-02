import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {AESEncryptionKey,AESSealedData,aesEncryptAsync,aesDecryptAsync} from 'expo-crypto';
import {DeviceEventEmitter} from 'react-native';
import {lessonApi} from '../lessons/lessonApi';
import {createOfflineSigningStore} from './offlineSigningStore.mjs';
import {localChanges} from '../storage/localChanges.mjs';

const stores=new Map();
const secureOptions={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
export async function offlineSigning(){
  const client=await lessonApi(),scope=client.scope;
  if(!stores.has(scope)){
    const storageKey=`offline-signing:${scope}`,keyName=`offline-signing-key-${scope}`;
    let keyPromise;
    const key=()=>keyPromise || (keyPromise=(async()=>{
      let encoded=await SecureStore.getItemAsync(keyName,secureOptions);
      if(!encoded){
        if(await AsyncStorage.getItem(storageKey))throw new Error('Saved Signing Key Is Unavailable.');
        const created=await AESEncryptionKey.generate();encoded=await created.encoded('base64');
        await SecureStore.setItemAsync(keyName,encoded,secureOptions);
      }
      return AESEncryptionKey.import(encoded,'base64');
    })().catch(error=>{keyPromise=null;throw error;}));
    const aad=new globalThis.TextEncoder().encode(scope);
    stores.set(scope,createOfflineSigningStore({
      read:()=>AsyncStorage.getItem(storageKey),write:value=>AsyncStorage.setItem(storageKey,value),
      seal:async value=>(await aesEncryptAsync(new globalThis.TextEncoder().encode(value),await key(),{additionalData:aad})).combined('base64'),
      open:async value=>new globalThis.TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(value),await key(),{additionalData:aad})),
    }));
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
