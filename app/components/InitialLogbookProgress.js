import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import AppText from './AppText';
import Card from './Card';
import { useAppTheme } from '../theme/ThemeProvider';

export default function InitialLogbookProgress({ progress }) {
  const { colors } = useAppTheme();
  const total = progress.total, loaded = progress.loaded;
  const known = Number.isFinite(total) && total > 0 && Number.isFinite(loaded);
  const value = known ? Math.min(100, Math.max(0, loaded / total * 100)) : null;
  return <Card style={{ marginHorizontal: 12, padding: 16, gap: 12 }} testID="initial-logbook-progress">
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <ActivityIndicator color={colors.primary} accessibilityLabel="Loading logbook" />
      <AppText accessibilityLiveRegion="polite" style={{ flex: 1 }}>{progress.label}{known ? ` · ${loaded} of ${total} Flights` : ''}</AppText>
    </View>
    {known && <View accessibilityRole="progressbar" accessibilityLabel="Flight download progress"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}
      style={{ height: 6, overflow: 'hidden', borderRadius: 3, backgroundColor: colors.border }}>
      <View style={{ width: `${value}%`, height: '100%', backgroundColor: colors.primary }} />
    </View>}
  </Card>;
}
