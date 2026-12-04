import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import RecordIssue, { reviewRecord } from '../components/RecordIssue';
import RecordSyncIndicator from '../components/RecordSyncIndicator';
import { CATEGORY_CHOICES, classDisplay, classRequired } from './classification.mjs';
import { useAppTheme } from '../theme/ThemeProvider';

export default function AircraftListCard({ item, tailnumberCount, scope, navigation }) {
  const { colors } = useAppTheme();
  const category = CATEGORY_CHOICES.find(([key]) => key === item.aircraft_category)?.[1] || 'Category Not Recorded';
  const aircraftClass = classRequired(item.aircraft_category)
    ? classDisplay(item.aircraft_category, item.aircraft_class) : '';
  return <Card compact style={{ marginBottom: 8 }}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View ${item.aircraft_type}`}
      onPress={() => item.needs_attention ? reviewRecord(navigation, 'aircraft', item) : navigation.navigate('AircraftDetail', { item })}
      style={{ minHeight: 64, paddingVertical: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text weight="600" size={20} color={colors.primary} style={{ flex: 1 }}>{item.aircraft_type}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
          <Text size={14} color={colors.muted} style={{ textAlign: 'right', flexShrink: 1 }}>
            {tailnumberCount == null ? 'Tailnumbers' : `${tailnumberCount} ${tailnumberCount === 1 ? 'Tailnumber' : 'Tailnumbers'}`}
          </Text>
        </View>
      </View>
      <Text size={15} color={colors.muted} style={{ marginTop: 4 }}>{category}{aircraftClass ? ` · ${aircraftClass}` : ''}</Text>
      {item.sync_state !== 'synced' && !item.needs_attention &&
        <Text size={13} color={colors.muted} style={{ marginTop: 4 }}>Saved on Device</Text>}
    </TouchableOpacity>
    <RecordIssue item={item} kind="aircraft" navigation={navigation} />
    <View style={{ marginTop: 6 }}><RecordSyncIndicator item={item} scope={scope} /></View>
  </Card>;
}
