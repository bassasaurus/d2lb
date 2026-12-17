import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Card from '../components/Card';
import Text from '../components/AppText';
import { useAppTheme } from '../theme/ThemeProvider';
import { metricValue } from './summary.mjs';

export default function SimulatorTraining({ rows }) {
  const [expanded, setExpanded] = useState(false);
  const { colors } = useAppTheme();
  return <Card>
    <Pressable accessibilityRole="button" accessibilityLabel="Simulator Training"
      accessibilityState={{ expanded }} accessibilityHint="Expand or collapse simulator training"
      onPress={() => setExpanded(value => !value)}
      style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text weight="600" style={{ flex: 1 }}>Simulator Training</Text>
      <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.muted} />
    </Pressable>
    {expanded && <View>
      {rows.map(row => <View key={row.program} style={{ marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text weight="600">{row.program ? `FAR ${row.program}` : row.label}</Text><Text>{metricValue('hours', row.total)}</Text></View>
        <Text color={colors.muted}>FFS {metricValue('hours', row.ffs)} · FTD {metricValue('hours', row.ftd)} · ATD {metricValue('hours', row.atd)}{Number(row.unclassified) > 0 ? ` · Unclassified ${metricValue('hours', row.unclassified)}` : ''}</Text>
      </View>)}
      <Text color={colors.muted} size={12}>Logged hours, separate from aircraft flight totals. Course-specific credit is not calculated.</Text>
    </View>}
  </Card>;
}
