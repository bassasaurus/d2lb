import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AppText from './AppText';
import { useAppTheme } from '../theme/ThemeProvider';
import api from '../api/axiosConfig';
import { flightScope, flightStore } from '../storage/flights';
import { distanceUnits, formatMileage } from '../maps/mileage.mjs';

export default function Mileage({ flight, overlay = false }) {
  const { colors } = useAppTheme();
  const [unit, setUnit] = useState('nm');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    setBusy(true);
    (async () => {
      try {
        const scope = await flightScope();
        const store = await flightStore();
        const cached = (await store.reference(scope, 'distance-preference'))[0];
        if (active) setUnit(distanceUnits[cached?.unit] ? cached.unit : 'nm');
        const { data } = await api.get('/api/mobile/distance-preference/');
        if (active && distanceUnits[data.unit]) {
          setUnit(data.unit);
          await store.cacheReference(scope, 'distance-preference', [data]);
        }
      } catch {
        // The cached account preference remains usable while offline.
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => { active = false; };
  }, []));

  const choose = async next => {
    setBusy(true);
    setError('');
    try {
      const scope = await flightScope();
      const { data } = await api.put('/api/mobile/distance-preference/', { unit: next });
      setUnit(data.unit);
      await (await flightStore()).cacheReference(scope, 'distance-preference', [data]);
    } catch {
      setError('Could not save units. Reconnect and try again.');
    } finally {
      setBusy(false);
    }
  };
  return <View style={{ marginBottom: overlay ? 0 : 5 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
      <AppText size={14} style={overlay ? { textShadowColor: colors.surface, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } } : undefined}>{flight.sync_state?.startsWith('pending_') ? 'Mileage available after sync' : formatMileage(flight.distance_nm, unit)}</AppText>
      <View style={{ flexDirection: 'row', gap: 2, paddingVertical: 0, borderRadius: 8 }} accessibilityLabel="Distance units">
        {Object.entries(distanceUnits).map(([key, value]) => <Pressable key={key} accessibilityRole="button"
          accessibilityLabel={`Distance in ${value.label}`} accessibilityState={{ selected: unit === key, disabled: busy }}
          disabled={busy} onPress={() => choose(key)} hitSlop={overlay ? { top: 6, bottom: 6 } : undefined} android_ripple={{ color: colors.accentBackground }}
          style={{ minHeight: overlay ? 32 : 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 6, opacity: busy ? 0.5 : 1 }}>
          <View style={{ minWidth: 38, minHeight: 28, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center', borderRadius: 6, backgroundColor: overlay ? unit === key ? `${colors.selected}CC` : 'transparent' : unit === key ? colors.selected : colors.background }}>
            <AppText size={12} color={unit === key ? colors.selectedText : colors.selectionText}>{value.label}</AppText>
          </View>
        </Pressable>)}
      </View>
    </View>
    {!!error && <AppText size={14} color={colors.danger}>{error}</AppText>}
  </View>;
}
