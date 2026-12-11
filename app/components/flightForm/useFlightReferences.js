import {useCallback, useRef, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {listAircraft} from '../../storage/aircraft';
import {listTailnumbers} from '../../storage/tailnumbers';
import {flightScope} from '../../storage/flights';
import {session} from '../../auth/session';

export function useFlightReferences() {
  const references = useRef({status: 'loading', aircraft: [], tailnumbers: []});
  const [aircraft, setAircraft] = useState([]);
  useFocusEffect(useCallback(() => {
    let active = true;
    const version = session.snapshot().version;
    const current = () => active && session.snapshot().version === version;
    references.current = {...references.current, status: 'loading'};
    (async () => {
      const scope = await flightScope();
      const [tailnumbers, records] = await Promise.all([listTailnumbers(scope), listAircraft(scope)]);
      if (current() && await flightScope() === scope) {
        references.current = {status: 'ready', aircraft: records, tailnumbers};
        setAircraft(records);
      }
    })().catch(() => {
      if (current()) {
        references.current = {status: 'error', aircraft: [], tailnumbers: []};
        setAircraft([]);
      }
    });
    return () => {active = false;};
  }, []));
  const selectedAircraft = useCallback(values => aircraft.find(row => row.aircraft_type === values.aircraft_type), [aircraft]);
  return {references, aircraft, selectedAircraft};
}
