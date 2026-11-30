import { endorsementStore } from '../endorsements/storage';
import { drainEndorsements } from '../endorsements/store.mjs';
import { reminderCache } from '../settings/reminderStorage';
import { reminderEvents } from '../settings/reminderEvents.mjs';
import { regulatoryPreferences } from '../settings/regulatoryPreferenceStorage';
import { medicalPreferences } from '../settings/medicalPreferenceStorage';
import { monitoring, observeSyncEvent } from '../monitoring';
import { recordSyncFeedback } from './flightSyncFeedback.mjs';
import { syncTailnumbers } from './syncTailnumbers';
import { tailnumberScope } from '../storage/tailnumbers';
import { session } from '../auth/session';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from './axiosConfig';
import { flightScope, flightStore, tokenPartition } from '../storage/flights';
import { drainFlightQueue } from './syncEngine.mjs';
import { syncAircraft } from './syncAircraft';
import { aircraftScope } from '../storage/aircraft';
import { logbookPendingCount } from './logbookRefresh.mjs';

export const LAST_SUCCESSFUL_SYNC = 'last-successful-sync';
const running = new Map();
async function synchronize(partition, retry) {
  const capabilities = (await api.get('/api/mobile/session/')).data;
  if (capabilities.sync_protocol !== 1 || !Number.isInteger(capabilities.account_id)) throw new Error('Server sync upgrade is required.');
  if (await tokenPartition() !== partition) throw new Error('Account changed during sync.');
  monitoring.account(capabilities.account_id);
  const scope = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${api.defaults.baseURL}|account:${capabilities.account_id}`);
  const store = await flightStore();
  const previousScope = await flightScope();
  await store.moveScope(previousScope, scope);
  await store.moveScope(aircraftScope(previousScope), aircraftScope(scope));
  await store.moveScope(tailnumberScope(previousScope), tailnumberScope(scope));
  await endorsementStore.moveScope(previousScope,scope);
  await AsyncStorage.setItem(`flight-scope:${partition}`, scope);
  // Reminder preferences are independent of flight uploads; keep them queued if unavailable.
  medicalPreferences.sync(scope).catch(() => {});
  regulatoryPreferences.sync(scope).catch(() => {});
  const scopes = [scope, aircraftScope(scope), tailnumberScope(scope)];
  if (retry) await store.retryPendingOperations(scopes);
  await syncAircraft(scope, partition, capabilities.aircraft_sync === true, capabilities.default_aircraft_sync === true);
  await syncTailnumbers(scope, partition, capabilities.tailnumber_sync === true);
  try {
    const { data } = await api.get('/api/mobile/flight-defaults/');
    if (await tokenPartition() === partition) await store.cacheReference(scope, 'flight-defaults', [data]);
  } catch { /* Cached defaults remain available offline and on older servers. */ }
  await drainFlightQueue({
    store, scope, onSyncEvent: observeSyncEvent,
    onAcknowledged: ({ scope: account, operation, flight }) => recordSyncFeedback.record(account, operation, flight),
    uuid: () => Crypto.randomUUID(),
    isCurrent: async () => await tokenPartition() === partition,
    send: async data => {
      if (!data.data?.simulator && data.data && Object.hasOwn(data.data, 'operating_rule') && capabilities.flight_operating_rules !== true) {
        throw new Error('Operating rules need the server update. This flight remains saved on your device.');
      }
      if (data.data?.validate_airports && capabilities.route_airport_validation !== true) {
        throw new Error('Airport validation requires the server update. Saved locally until then.');
      }
      // Bind the request to the account that owns the queued operation.
      const token = await session.getToken();
      if (await tokenPartition() !== partition) throw new Error('Account changed during sync.');
      const pendingAircraft = await store.list(aircraftScope(scope));
      if (pendingAircraft.some(row => row.aircraft_type === data.data?.aircraft_type && row.sync_state !== 'synced')) {
        throw new Error('Aircraft changes must sync before this flight.');
      }
      const tails = await store.list(tailnumberScope(scope));
      if (tails.some(row => row.registration === data.data?.registration && row.sync_state !== 'synced')) {
        throw new Error('Tailnumber must upload before this flight.');
      }
      return (await api.post('/api/mobile/flight-sync/', data, { pinnedToken: token })).data;
    },
  });
  await drainEndorsements({store:endorsementStore,scope,flights:await store.list(scope),
    isCurrent: async () => await tokenPartition() === partition,
    send: async (id,data) => {
      const token = await session.getToken();
      if (await tokenPartition() !== partition) throw new Error('Account changed during sync.');
      return (await api.post(`/api/mobile/flights/${id}/endorsements/`,data,{pinnedToken:token})).data;
    }, onSynced:async () => { await reminderCache.invalidate(scope); reminderEvents.publish({type:'endorsement',scope}); }});
  if (await logbookPendingCount(store, scopes) === 0 && await tokenPartition() === partition) {
    await store.cacheReference(scope, LAST_SUCCESSFUL_SYNC, [{ completed_at: new Date().toISOString() }]);
  }
  return scope;
}
export default async function syncFlightData({ retry = false } = {}) {
  const partition = await tokenPartition();
  if (retry && running.has(partition)) {
    await running.get(partition).catch(() => {});
    if (await tokenPartition() !== partition) throw new Error('Account changed during sync.');
  }
  if (!running.has(partition)) {
    running.set(partition, synchronize(partition, retry).catch(error => { monitoring.report(error, { resource: 'flight', action: 'sync' }); throw error; }).finally(() => { running.delete(partition); }));
  }
  return running.get(partition);
}
