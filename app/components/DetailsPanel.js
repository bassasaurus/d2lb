import {approachDescription} from '../forms/approachLocations.mjs';
import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import AppText from './AppText';
import Card from './Card';
import Mileage from './Mileage';
import { launchLabel } from '../forms/launchMethods.mjs';
import { approachLabel } from '../forms/approachChoices.mjs';
import { useAppTheme } from '../theme/ThemeProvider';

export default function DetailsPanel({ route, style, showMileage = true }) {
  const { colors } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const flight = route.params.item;
  const columns = width / fontScale >= 360 ? 2 : 1;
  const blank = value => value == null || value === '' || Number(value) === 0 ? '—' : String(value);
  const time = [['Day Landings', blank(flight.landings_day)], ['Actual Instrument', blank(flight.instrument)],
    ['Simulated Instrument', blank(flight.simulated_instrument)]];
  const landings = [['Night', blank(flight.night)], ['Night Landings', blank(flight.landings_night)],
    ['Night Full Stop', flight.night_full_stop_count == null ? '—' : String(flight.night_full_stop_count)]];
  const fields = (entries, align = 'left') => <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
    {entries.map(([label, value]) => <View key={label} style={{ minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <AppText size={14} color={colors.muted} style={{ flex: 1, textAlign: align }}>{label}</AppText><AppText size={16} style={{ textAlign: 'right' }}>{value}</AppText>
    </View>)}
  </View>;
  const section = { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 };
  return <Card style={style}>
    {flight.simulator && <View style={{ gap: 3, marginBottom: 8 }}>
      <AppText size={14}>Aircraft Represented: {flight.aircraft_type}</AppText>
      <AppText size={14}>{flight.device_type || 'Sim (Device Type Not Recorded)'}{flight.device_id ? ` · ${flight.device_id}` : ''}</AppText>
      {!!flight.training_program && <AppText size={14}>Part {flight.training_program}</AppText>}
      <AppText size={13} color={colors.muted}>Simulator Time Is Separate From Aircraft Flight Totals.</AppText>
    </View>}
    <View style={{ flexDirection: columns === 1 ? 'column' : 'row', gap: 12 }}>
      {fields(time)}{fields(landings, 'right')}
    </View>
    {!flight.simulator && <View style={[section, { gap: 4 }]}>
      <AppText size={14}>Operating Rule: {flight.operating_rule ? `Part ${flight.operating_rule}` : flight.legacy_operating_rules?.map(rule => `Part ${rule}`).join(' / ') || '—'}</AppText>
      {!!flight.launch_method && <AppText size={14}>Launch Method: {launchLabel(flight.launch_method)}</AppText>}
    </View>}
    <View style={section}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <AppText size={14} weight="600">Approaches</AppText>
        {!flight.approaches?.length && <AppText size={14} color={colors.muted}>—</AppText>}
      </View>
      {flight.approaches?.map((item, index) => <AppText size={14} key={index} style={{ marginTop: 3 }}>{approachDescription({...item,approach_type:approachLabel(item.approach_type)})} × {item.number}</AppText>)}
      {!!flight.hold && <AppText size={14} style={{ marginTop: 3 }}>Holding</AppText>}
      {!!flight.intercepting_tracking && <AppText size={14} style={{ marginTop: 3 }}>Intercepting and Tracking</AppText>}
    </View>
    <View style={section}>
      <AppText size={14} weight="600">Remarks</AppText><AppText size={14} style={{ marginTop: 3 }}>{flight.remarks || '—'}</AppText>
      {!flight.simulator && showMileage && <View style={{ marginTop: 6 }}><Mileage flight={flight} /></View>}
    </View>
  </Card>;
}
