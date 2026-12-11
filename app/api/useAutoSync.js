import {pendingOfflineSignatures} from '../training/offlineSigning';
import {pendingOfflineLessons} from '../lessons/offlineLessons';
import { monitoring } from '../monitoring';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { session } from '../auth/session';
import { flightScope, flightStore } from '../storage/flights';
import { aircraftScope } from '../storage/aircraft';
import { tailnumberScope } from '../storage/tailnumberRecords.mjs';
import { logbookRetryableCount } from './logbookRefresh.mjs';
import {requestFullSync} from './requestSync';
import { canAttemptApiSync, createAutoSync } from './autoSync.mjs';
import api from './axiosConfig';
import { localChanges } from '../storage/localChanges.mjs';

export default function useAutoSync(auth) {
  useEffect(() => {
    if (!auth.ready || !auth.token) return;
    let foreground = AppState.currentState === 'active';
    const worker = createAutoSync({
      isOnline: state => canAttemptApiSync(state, api.defaults.baseURL),
      isActive: () => foreground && session.snapshot().version === auth.version,
      hasPending: async () => {
        const scope = await flightScope();
        return await logbookRetryableCount(await flightStore(), [scope, aircraftScope(scope), tailnumberScope(scope)]) > 0 || await pendingOfflineLessons() || await pendingOfflineSignatures();
      },
      sync: requestFullSync,
    });
    let previousOnline;
    const unsubscribe = NetInfo.addEventListener(state => {
      const online = canAttemptApiSync(state, api.defaults.baseURL);
      if (online !== previousOnline) monitoring.breadcrumb({ resource: 'flight', action: 'sync', phase: online ? 'connected' : 'offline' });
      previousOnline = online;
      worker.network(state);
    });
    const check = () => NetInfo.refresh().then(state => worker.network(state, true)).catch(() => {});
    const stopLocalChanges = localChanges.subscribe(check);
    const subscription = AppState.addEventListener('change', state => {
      foreground = state === 'active';
      if (foreground) check();
    });
    const timer = setInterval(() => worker.request(), 30000);
    return () => { stopLocalChanges(); unsubscribe(); subscription.remove(); clearInterval(timer); worker.dispose(); };
  }, [auth.ready, auth.token, auth.version]);
}
