import React from 'react';
import { View } from 'react-native';
import Text from '../AppText';
import FormField from '../FormField';
import FormSection from '../FormSection';
import Checkbox from '../Checkbox';

import { FLIGHT_ROLES, PRIMARY_FLIGHT_ROLES, hasRequiredFlightRole, toggleFlightRole, isFlightRoleDisabled } from '../../forms/flightRoles.mjs';
import { hasRequiredSoloLandings } from '../../forms/landingRequirements.mjs';

const ROLE_GRID_ORDER = ['pilot_in_command', 'second_in_command', 'instructor', 'solo', 'dual'];

export default function ExperienceFields({ values, errors, setValues, setFieldValue, styles, fontScale, roleColumns, onRoleLayout }) {
  const setRoleWidth = onRoleLayout;
  return <><FormSection legend="Role" invalid={!hasRequiredFlightRole(values)} style={{ marginTop: 6, paddingTop: 10 * fontScale }}>
  <View style={[styles.roleGrid, { marginTop: 0, rowGap: 0 }]}
    onLayout={event => setRoleWidth(event.nativeEvent.layout.width)}>
    {FLIGHT_ROLES.filter(([field]) => PRIMARY_FLIGHT_ROLES.includes(field))
      .sort(([left], [right]) => ROLE_GRID_ORDER.indexOf(left) - ROLE_GRID_ORDER.indexOf(right)).map(([field, label]) => <View key={field}
      style={[styles.checkboxContainer, { width: `${100 / Math.min(3, roleColumns)}%` }]}>
      <Checkbox label={label} multiline={field === 'dual'} isChecked={!isFlightRoleDisabled(values, field) && values[field]} disabled={isFlightRoleDisabled(values, field)}
        onPress={() => setValues(current => toggleFlightRole(current, field))} />
    </View>)}
  </View>
  {!hasRequiredFlightRole(values) && <Text style={styles.errors}>Required</Text>}
</FormSection>
{!hasRequiredSoloLandings(values) && <Text style={styles.errors} accessibilityLiveRegion="polite">
  Enter Day or Night landings for Solo.
</Text>}
<View testID="flight-landings-row" style={{flexDirection:'row',alignItems:'flex-start',gap:10,marginTop:8}}>
  <FormField style={{width:190*fontScale,maxWidth:'100%',minWidth:0,paddingTop:0}} label="Day Landings" labelPosition="left" error={errors.landings_day} errorStyle={styles.errors}
      testID="flight-landings-day" accessibilityLabel="Day Landings" placeholder="#" keyboardType="number-pad"
      value={String(values.landings_day ?? '')} isValid={!errors.landings_day && hasRequiredSoloLandings(values)}
      onChangeText={value => setFieldValue('landings_day',value)} />

</View>
</>;
}
