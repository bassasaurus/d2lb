import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSessionStore } from './sessionStore.mjs';
import { createRevocations } from './revocations.mjs';
import axios from 'axios';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import { getApiBaseURL } from '../api/baseURL.mjs';

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const secure = {
    get: key => SecureStore.getItemAsync(key, options),
    set: (key, value) => SecureStore.setItemAsync(key, value, options),
    remove: key => SecureStore.deleteItemAsync(key, options),
};
export const authOrigin = getApiBaseURL({ platform: Platform.OS, isDevice: Device.isDevice, override: process.env.EXPO_PUBLIC_API_URL });
export const revocations = createRevocations({
  secure,
  send: ({ origin, token }) => axios.post(`${origin.replace(/\/$/, '')}/api/mobile/logout/`, {},
    { timeout: 5000, headers: { Authorization: `Token ${token}`, Accept: 'application/json' } }),
});
export const session = createSessionStore({ secure, legacy: AsyncStorage,
  onSignOut: current => revocations.enqueue(authOrigin, current.token),
});
