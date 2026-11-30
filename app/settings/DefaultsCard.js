import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View } from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import Checkbox from '../components/Checkbox';
import AircraftPicker from '../components/AircraftPicker';
import { useAppTheme } from '../theme/ThemeProvider';
import { flightScope, flightStore } from '../storage/flights';
import { listAircraft, saveDefaultAircraft, saveAircraftFlightDefaults } from '../storage/aircraft';
import { OPERATING_RULES } from '../forms/operatingRules.mjs';
import api from '../api/axiosConfig';
import { session } from '../auth/session';

export default function DefaultsCard() {
  const { colors } = useAppTheme();
  const [rows, setRows] = useState([]);
  const [type, setType] = useState('');
  const [rule, setRule] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const changes = useRef(0);
  const account = useRef(null);
  const load = async scope => {
    const version = changes.current;
    const aircraft = await listAircraft(scope);
    const cached = (await (await flightStore()).reference(scope, 'flight-defaults'))[0];
    if (await flightScope() !== scope || account.current !== scope || changes.current !== version) return;
    setRows(aircraft);
    setType(aircraft.find(row => row.is_default)?.aircraft_type || '');
    if (cached && typeof cached.operating_rule === 'string') setRule(cached.operating_rule);
  };
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const scope = await flightScope();
      if (!active) return;
      account.current = scope;
      await load(scope);
      try {
        const version = changes.current;
        const { data } = await api.get('/api/mobile/flight-defaults/');
        if (!active || account.current !== scope || await flightScope() !== scope || changes.current !== version) return;
        await (await flightStore()).cacheReference(scope, 'flight-defaults', [data]);
        setRule(data.operating_rule);
      } catch { /* Keep cached defaults; flight validation handles missing selections. */ }
    })().catch(() => {});
    return () => { active = false; account.current = null; };
  }, []));
  const update = async action => {
    if (working.current || !account.current) return;
    const scope = account.current;
    working.current = true;
    changes.current += 1;
    setBusy(true);
    setMessage('');
    try {
      if (await flightScope() !== scope) return;
      await action(scope);
      await load(scope);
    } catch { if (account.current === scope) setMessage('Could not save. Check your connection and try again.'); }
    finally { working.current = false; setBusy(false); }
  };
  const selected = rows.find(row => row.aircraft_type === type);
  return <Card style={{ marginBottom: 12 }}>
    <Text accessibilityRole="header" size={18} weight="600">Defaults</Text>
    <Text size={13} color={colors.muted}>Prefills new flights. Saved flights are unchanged.</Text>
    <Text weight="600" style={{ marginTop: 10 }}>Aircraft</Text>
    <AircraftPicker initialValue={type} isValid fieldName="aircraft" placeholder="No Default"
      setFieldValue={(_, value) => update(scope => saveDefaultAircraft(value, scope))} />
    {!!selected && <>
      <View style={{ flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
        {['PIC', 'SIC', 'cross_country'].map(field => <Checkbox key={field} label={field === 'cross_country' ? 'XC' : field}
          isChecked={field === 'cross_country' ? selected.default_cross_country : selected.default_crew_role === field}
          disabled={busy || selected.needs_attention} onPress={() => update(scope => saveAircraftFlightDefaults(selected, field, scope))} />)}
      </View>
    </>}
    <Text weight="600" style={{ marginTop: 10 }}>Operating Rule</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {OPERATING_RULES.map(([code, label]) => <Checkbox key={code} label={label} isChecked={rule === code} disabled={busy}
        onPress={() => update(async scope => {
          const token = await session.getToken();
          if (await flightScope() !== scope || account.current !== scope) return;
          const { data } = await api.patch('/api/mobile/flight-defaults/', { operating_rule: rule === code ? '' : code }, { pinnedToken: token });
          if (await flightScope() !== scope || account.current !== scope) return;
          await (await flightStore()).cacheReference(scope, 'flight-defaults', [data]);
        })} />)}
    </View>
    {!!message && <Text accessibilityLiveRegion="polite" color={colors.danger}>{message}</Text>}
  </Card>;
}
