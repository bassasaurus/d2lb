import React from 'react';
import { View } from 'react-native';
import AppText from '../AppText';
import Text from '../AppText';
import AppTextInput from '../AppTextInput';
import Checkbox from '../Checkbox';

import { FLIGHT_ROLES, PRIMARY_FLIGHT_ROLES, hasRequiredFlightRole, toggleFlightRole, isFlightRoleDisabled } from '../../forms/flightRoles.mjs';
import { hasRequiredSoloLandings } from '../../forms/landingRequirements.mjs';

const ROLE_GRID_ORDER = ['pilot_in_command', 'second_in_command', 'instructor', 'solo', 'dual'];

export default function ExperienceFields({ values, errors, setValues, setFieldValue, styles, theme: STYLES, fontScale, roleColumns, onRoleLayout }) {
  const setRoleWidth = onRoleLayout;
  return <><View style={[styles.approachesSection, styles.legendSection, { marginTop: 6, paddingTop: 10 * fontScale }, !hasRequiredFlightRole(values) && { borderColor: STYLES.danger }]}>
  <AppText size={14} weight="600" style={[styles.sectionLegend, { top: -10 * fontScale }]}>Role</AppText>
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
</View>
{!hasRequiredSoloLandings(values) && <Text style={styles.errors} accessibilityLiveRegion="polite">
  Enter Day or Night landings for Solo.
</Text>}
<View testID="flight-landings-row" style={{flexDirection:'row',alignItems:'flex-start',gap:10,marginTop:8}}>
  <View style={{flex:1,minWidth:0,paddingTop:0}}>
    <AppTextInput testID="flight-landings-day" accessibilityLabel="Day Landings" placeholder="#" keyboardType="number-pad"
      value={String(values.landings_day ?? '')} isValid={!errors.landings_day && hasRequiredSoloLandings(values)}
      onChangeText={value => setFieldValue('landings_day',value)} />
    <AppText>Day Landings</AppText>
    {!!errors.landings_day && <Text style={styles.errors}>{errors.landings_day}</Text>}

  </View>

</View>
</>;
}
