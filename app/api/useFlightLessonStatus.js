import { useCallback, useEffect, useRef } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import NetInfo from '@react-native-community/netinfo';
import api from './axiosConfig';
import { canAttemptApiSync } from './autoSync.mjs';
import { createLessonStatusPoller } from './lessonStatusPoller.mjs';
import { flightStore, flightScope, tokenPartition } from '../storage/flights';

export default function useFlightLessonStatus({ flightId, enabled = true, onChange }) {
  const callback = useRef(onChange);
  useEffect(() => { callback.current = onChange; }, [onChange]);
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    let active = true;
    const poller = createLessonStatusPoller({
      isActive: () => AppState.currentState === 'active',
      canRequest: async () => canAttemptApiSync(await NetInfo.fetch(), api.defaults.baseURL),
      read: async () => {
        const partition = await tokenPartition(), scope = await flightScope(), store = await flightStore();
        const records = await store.list(scope);
        const ids = [...new Set(records.filter(row => !flightId || row.id === flightId)
          .map(row => row.id).filter(id => Number.isSafeInteger(id) && id > 0))].slice(0,100);
        return { scope, store, ids, isCurrent: async () => await tokenPartition() === partition };
      },
      fetch: async context => {
        if (!await context.isCurrent()) throw new Error('Account changed.');
        return (await api.get('/api/mobile/flights/lesson-status/', {
          params: { ids: context.ids.join(',') }, timeout: 5000,
        })).data;
      },
      apply: async (context, rows) => {
        if (!await context.isCurrent()) return 0;
        return context.store.applyLessonStatuses(context.scope, rows);
      },
      onChange: async context => {
        const records = await context.store.list(context.scope);
        if (active && await context.isCurrent()) callback.current?.(records);
      },
    });
    poller.refresh();
    const signed = DeviceEventEmitter.addListener('training-updated', () => poller.refresh());
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') poller.refresh(); });
    const network = NetInfo.addEventListener(state => {
      if (canAttemptApiSync(state, api.defaults.baseURL)) poller.refresh();
    });
    return () => { active = false; poller.dispose(); foreground.remove(); signed.remove(); network(); };
  }, [flightId, enabled]));
}
