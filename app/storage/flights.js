import { aircraftScope } from './aircraftScope.mjs';
import { tailnumberScope } from './tailnumberRecords.mjs';
import { monitoring } from '../monitoring';
import { monitoredStorage } from '../monitoring/core.mjs';
import { session } from '../auth/session';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/axiosConfig';
import { createFlightStore } from './flightStore.mjs';
import { downloadFlightWindow } from '../api/flightWindow.mjs';

let storePromise;
export function flightStore() {
  if (!storePromise) {
    storePromise = SQLite.openDatabaseAsync('logbook-offline.db').then(db => createFlightStore(monitoredStorage(db, monitoring.report))).catch(error => {
      monitoring.report(error, { resource: 'database', action: 'open' });
      storePromise = undefined;
      throw error;
    });
  }
  return storePromise;
}

export async function tokenPartition() {
  const token = await session.getToken();
  if (!token) throw new Error('Sign in before accessing local flights.');
  // Never store the credential itself in the database. A rotated token uses a
  // separate partition until a stable server account identifier is introduced.
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${api.defaults.baseURL}|${token}`);
}

export async function flightScope() {
  const partition = await tokenPartition();
  return await AsyncStorage.getItem(`flight-scope:${partition}`) || partition;
}

export async function saveLocalFlight(flight, {expectedScope} = {}) {
  const version = session.snapshot().version;
  const scope = await flightScope();
  if (expectedScope && scope !== expectedScope) throw new Error('Account Changed. Reopen This Flight.');
  const localId = flight.local_id || (flight.id ? `server:${flight.id}` : Crypto.randomUUID());
  const store = await flightStore();
  if (session.snapshot().version !== version || await flightScope() !== scope)
    throw new Error('Account Changed. Reopen This Flight.');
  const sync_generation = await store.save(scope, localId, flight);
  monitoring.breadcrumb({ resource: 'flight', action: flight.id ? 'update' : 'create', phase: 'saved', record_id: flight.id, local_id: localId });
  return { ...flight, sync_generation, local_id: localId, sync_state: flight.id ? 'pending_update' : 'pending_create' };
}

export async function refreshFlightCache(scope, { onProgress } = {}) {
  const flights = await downloadFlightWindow({
    origin: api.defaults.baseURL,
    onProgress,
    getPage: async url => (await api.get(url)).data,
    isCurrent: async () => await flightScope() === scope,
  });
  const store = await flightStore();
  await store.cacheSnapshot(scope, flights);
  await store.cacheReference(scope, 'flight-window-sync', [{ downloaded_at: new Date().toISOString(), flight_metadata_version: 'lesson-locks-v1' }]);
}

// The authenticated login response binds a rotated credential to the same
// account cache before publishing it, preserving queued flights across logins.
export async function bindAccountScope(token, accountId, { refreshFlights = false } = {}) {
  if (!Number.isInteger(accountId) || accountId <= 0) return;
  const partition = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${api.defaults.baseURL}|${token}`);
  const scope = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${api.defaults.baseURL}|account:${accountId}`);
  const previous = await AsyncStorage.getItem(`flight-scope:${partition}`) || partition;
  const store = await flightStore();
  await store.moveScope(previous, scope);
  await store.moveScope(aircraftScope(previous), aircraftScope(scope));
  await store.moveScope(tailnumberScope(previous), tailnumberScope(scope));
  // A fresh login must download current server records, even when this account
  // already has a snapshot. Keep its cached rows, outbox and drafts available
  // until the normal guarded refresh succeeds. Device-session rotation leaves
  // this marker alone, avoiding a download on every foreground registration.
  if (refreshFlights) await store.cacheReference(scope, 'flight-window-sync', []);
  await AsyncStorage.setItem(`flight-scope:${partition}`, scope);
}
