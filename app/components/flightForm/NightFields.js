import React from 'react';
import {View} from 'react-native';
import AppText from '../AppText';
import FormField from '../FormField';
import FormSection from '../FormSection';
import {useAppTheme} from '../../theme/ThemeProvider';
import {nightPairWarnings} from '../../forms/nightWarning.mjs';

export default function NightFields({values, errors, setFieldValue, fontScale}) {
  const {colors} = useAppTheme();
  const warning = nightPairWarnings(values).night;
  return <FormSection legend="Night" testID="flight-night-landings-section" style={{paddingTop: 6}}>
    <View style={{flexDirection: fontScale > 1.3 ? 'column' : 'row', gap: 10}}>
      {[
        ['night', 'Duration', '##.#', 'decimal-pad', 'flight-night'],
        ['landings_night', 'Landings', '#', 'number-pad', 'flight-landings-night'],
        ['night_full_stop_count', 'Full Stops', '#', 'number-pad', 'flight-night-full-stops'],
      ].map(([field, label, placeholder, keyboardType, testID]) => <FormField key={field} style={{flex: 1, minWidth: 0}}
          label={label} error={errors[field]}
          testID={testID} accessibilityLabel={`Night ${label}`} placeholder={placeholder} keyboardType={keyboardType}
          value={String(values[field] ?? '')} isValid={!errors[field] && !(field === 'night' && warning)}
          onChangeText={value => setFieldValue(field, value)} />)}
    </View>
    {!!warning && <AppText color={colors.danger} accessibilityLiveRegion="polite" style={{marginTop: 4}}>{warning}</AppText>}
  </FormSection>;
}
