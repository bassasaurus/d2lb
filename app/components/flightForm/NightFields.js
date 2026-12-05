import React from 'react';
import {View} from 'react-native';
import AppText from '../AppText';
import AppTextInput from '../AppTextInput';
import {nightPairWarnings} from '../../forms/nightWarning.mjs';

export default function NightFields({values, errors, setFieldValue, styles, theme, fontScale}) {
  const warning = nightPairWarnings(values).night;
  return <View testID="flight-night-landings-section" style={[styles.approachesSection, styles.legendSection, {paddingTop: 6}]}>
    <AppText size={14} weight="600" style={[styles.sectionLegend, {top: -10 * fontScale}]}>Night</AppText>
    <View style={{flexDirection: fontScale > 1.3 ? 'column' : 'row', gap: 10}}>
      {[
        ['night', 'Duration', '##.#', 'decimal-pad', 'flight-night'],
        ['landings_night', 'Landings', '#', 'number-pad', 'flight-landings-night'],
        ['night_full_stop_count', 'Full Stops', '#', 'number-pad', 'flight-night-full-stops'],
      ].map(([field, label, placeholder, keyboardType, testID]) => <View key={field} style={{flex: 1, minWidth: 0}}>
        <AppTextInput testID={testID} accessibilityLabel={`Night ${label}`} placeholder={placeholder} keyboardType={keyboardType}
          value={String(values[field] ?? '')} isValid={!errors[field] && !(field === 'night' && warning)}
          onChangeText={value => setFieldValue(field, value)} />
        <AppText>{label}</AppText>
        {!!errors[field] && <AppText style={styles.errors}>{errors[field]}</AppText>}
      </View>)}
    </View>
    {!!warning && <AppText color={theme.danger} accessibilityLiveRegion="polite" style={{marginTop: 4}}>{warning}</AppText>}
  </View>;
}
