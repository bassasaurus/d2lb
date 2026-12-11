import {useCallback, useRef, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {session} from '../auth/session';
import {flightScope, flightStore} from '../storage/flights';
import {localChanges} from '../storage/localChanges.mjs';
import {subscribeAutoSync} from '../api/autoSync.mjs';
import {flightEditError, readFlightRecord} from './flightRecord.mjs';

export default function useFlightRecord({localId, flightId}) {
  const owner = useRef(session.snapshot().version);
  const scopeRef = useRef(null);
  const refreshRef = useRef(null);
  const key = JSON.stringify([localId, flightId]);
  const [state, setState] = useState({key, flight: null, scope: null, loading: true, error: ''});
  const readCurrent = useCallback(async () => {
    if (session.snapshot().version !== owner.current) throw flightEditError('Account Changed. Reopen This Flight.');
    const scope = await flightScope();
    if (scopeRef.current && scopeRef.current !== scope) throw flightEditError('Account Changed. Reopen This Flight.');
    const record = await readFlightRecord(await flightStore(), scope, {localId, flightId});
    if (session.snapshot().version !== owner.current || await flightScope() !== scope)
      throw flightEditError('Account Changed. Reopen This Flight.');
    return {record, scope};
  }, [localId, flightId]);
  useFocusEffect(useCallback(() => {
    let active = true, pending = null, queued = false;
    const load = () => {
      if (pending) {queued = true;return pending;}
      pending = (async () => {
        do {
          queued = false;
          try {
            const {record, scope} = await readCurrent();
            if (active) {
              scopeRef.current = scope;
              setState({key, flight: record, scope, loading: false,
                error: record ? '' : 'This Flight Is No Longer Available on This Device.'});
            }
          } catch {
            if (active) setState({key, flight: null, scope: null, loading: false,
              error: 'Could Not Open This Flight. Please Try Again.'});
          }
        } while (active && queued);
      })().finally(() => {pending = null;});
      return pending;
    };
    refreshRef.current = load;
    load();
    // Until the first read establishes the scope, queue changes rather than
    // dropping an update that may have arrived after its database snapshot.
    const stopChanges = localChanges.subscribe(scope => {if (scopeRef.current === null || scope === scopeRef.current) load();});
    const stopSync = subscribeAutoSync(event => {if (event === 'completed') load();});
    const stopSession = session.subscribe(snapshot => {
      if (active && snapshot.version !== owner.current)
        setState({key, flight: null, scope: null, loading: false, error: 'Account Changed. Reopen This Flight.'});
    });
    return () => {active = false;refreshRef.current = null;stopChanges();stopSync();stopSession();};
  }, [key, readCurrent]));
  const refresh = useCallback(() => refreshRef.current?.(), []);
  return {...(state.key === key ? state : {flight: null, scope: null, loading: true, error: ''}), refresh, readCurrent};
}
