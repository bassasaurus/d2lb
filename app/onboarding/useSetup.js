import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/axiosConfig';
import { session } from '../auth/session';
import { flightScope, flightStore } from '../storage/flights';
import { createSetupClient } from './setup.mjs';

export default function useSetup({ show = false } = {}) {
  const [state, setState] = useState({ data: null, loading: true, busy: false, error: '', offline: false });
  const generation = useRef(0);
  const running = useRef(false);
  const progress = useRef(null);
  const client = useRef(null);
  if (!client.current) client.current = createSetupClient({ transport: api, scope: flightScope,
    token: () => session.getToken(), cache: {
      get: async (owner, key) => (await (await flightStore()).reference(owner, key))[0],
      set: async (owner, key, value) => (await flightStore()).cacheReference(owner, key, [value]),
    } });
  const refresh = useCallback(async () => {
    if (running.current || AppState.currentState !== 'active') return;
    const version = generation.current;
    running.current = true;
    try {
      const result = await client.current.load(show);
      if (version === generation.current) progress.current = result.data;
      if (version === generation.current) setState(previous => ({ ...previous, ...result, loading: false, error: '' }));
    } catch {
      if (version === generation.current) setState(previous => ({ ...previous, loading: false, error: 'Connect to update your setup progress.' }));
    } finally { running.current = false; }
  }, [show]);
  useFocusEffect(useCallback(() => {
    generation.current += 1;
    setState(previous => ({ ...previous, busy: false }));
    refresh();
    const timer = setInterval(() => {
      if (progress.current?.visible && !progress.current.complete) refresh();
    }, 30000);
    const subscription = AppState.addEventListener('change', next => { if (next === 'active') refresh(); });
    return () => { generation.current += 1; clearInterval(timer); subscription.remove(); };
  }, [refresh]));
  const update = async action => {
    if (running.current) return;
    running.current = true;
    const version = generation.current;
    setState(previous => ({ ...previous, busy: true, error: '' }));
    try {
      const result = await client.current.update(action, show);
      if (version === generation.current) progress.current = result.data;
      if (version === generation.current) setState(previous => ({ ...previous, ...result, busy: false, loading: false }));
    } catch {
      if (version === generation.current) setState(previous => ({ ...previous, busy: false, error: 'Could not save. Connect and try again.' }));
    } finally { running.current = false; }
  };
  return { ...state, update, refresh };
}
