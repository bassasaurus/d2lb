/* global TextEncoder, TextDecoder */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { AESEncryptionKey, AESSealedData, aesEncryptAsync, aesDecryptAsync } from 'expo-crypto';
import { createEndorsementStore } from './store.mjs';
const keys = new Map();
async function accountKey(scope) {
  if (!keys.has(scope)) keys.set(scope, (async () => {
    const name = `endorsement-aes-${scope}`;
    let saved = await SecureStore.getItemAsync(name);
    if (!saved) {
      const key = await AESEncryptionKey.generate();
      saved = await key.encoded('base64');
      await SecureStore.setItemAsync(name, saved, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
      });
    }
    return AESEncryptionKey.import(saved, 'base64');
  })().catch(error => {
    keys.delete(scope);
    throw error;
  }));
  return keys.get(scope);
}
const encoder = new TextEncoder(),
  decoder = new TextDecoder();
export const endorsementStore = createEndorsementStore(AsyncStorage, async (scope, value) => {
  const sealed = await aesEncryptAsync(encoder.encode(JSON.stringify(value)), await accountKey(scope), {
    additionalData: encoder.encode(scope)
  });
  return sealed.combined('base64');
}, async (scope, value) => JSON.parse(decoder.decode(await aesDecryptAsync(AESSealedData.fromCombined(value), await accountKey(scope), {
  additionalData: encoder.encode(scope)
}))));
