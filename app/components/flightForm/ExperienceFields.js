import React from 'react';
import { View } from 'react-native';
import AppText from '../AppText';
import Text from '../AppText';
import AppTextInput from '../AppTextInput';
import Checkbox from '../Checkbox';

import { useAppTheme } from '../../theme/ThemeProvider';
import { FLIGHT_ROLES, PRIMARY_FLIGHT_ROLES, hasRequiredFlightRole, toggleFlightRole, isFlightRoleDisabled } from '../../forms/flightRoles.mjs';
import { hasRequiredSoloLandings } from '../../forms/landingRequirements.mjs';
import { nightPairWarnings } from '../../forms/nightWarning.mjs';

function NightPairWarning({ values }) {
  const { colors } = useAppTheme();
  const message = nightPairWarnings(values).night;
  return message ? <AppText color={colors.danger} accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>{message}</AppText> : null;
}

export default function ExperienceFields({ values, errors, setValues, setFieldValue, styles, theme: STYLES, fontScale, roleColumns, onRoleLayout }) {
  const setRoleWidth = onRoleLayout;
  return <><View style={[styles.approachesSection, styles.legendSection, { paddingTop: 14 * fontScale }, !hasRequiredFlightRole(values) && { borderColor: STYLES.danger }]}>
  <AppText size={14} weight="600" style={[styles.sectionLegend, { top: -10 * fontScale }]}>Role</AppText>
  <View style={[styles.roleGrid, { marginTop: 0 }]}
    onLayout={event => setRoleWidth(event.nativeEvent.layout.width)}>
    {FLIGHT_ROLES.filter(([field]) => PRIMARY_FLIGHT_ROLES.includes(field)).map(([field, label]) => <View key={field}
      style={[styles.checkboxContainer, { width: `${100 / (roleColumns >= 4 ? 4 : Math.min(2, roleColumns))}%` }]}>
      <Checkbox label={label} multiline={field === 'dual'} isChecked={!isFlightRoleDisabled(values, field) && values[field]} disabled={isFlightRoleDisabled(values, field)}
        onPress={() => setValues(current => toggleFlightRole(current, field))} />
    </View>)}
  </View>
  {!hasRequiredFlightRole(values) && <Text style={styles.errors}>Required</Text>}
</View>
<View style={styles.roleGrid}>
  {FLIGHT_ROLES.filter(([field]) => field !== 'simulator' && !PRIMARY_FLIGHT_ROLES.includes(field)).map(([field, label]) => <View key={field}
    style={[styles.checkboxContainer, { width: `${100 / Math.min(3, roleColumns)}%` }]}>
    <Checkbox label={label} isChecked={!isFlightRoleDisabled(values, field) && values[field]} disabled={isFlightRoleDisabled(values, field)}
      onPress={() => setValues(current => toggleFlightRole(current, field))} />
  </View>)}
</View>
{!hasRequiredSoloLandings(values) && <Text style={styles.errors} accessibilityLiveRegion="polite">
  Enter Day or Night landings for Solo.
</Text>}
<View testID="flight-landings-row" style={{flexDirection:'row',alignItems:'flex-start',gap:10,marginTop:18}}>
  <View style={{flex:1,minWidth:0,paddingTop:14 * fontScale}}>
    <AppTextInput testID="flight-landings-day" accessibilityLabel="Day Landings" placeholder="#" keyboardType="number-pad"
      value={String(values.landings_day ?? '')} isValid={!errors.landings_day && hasRequiredSoloLandings(values)}
      onChangeText={value => setFieldValue('landings_day',value)} />
    <AppText>Day Landings</AppText>
    {!!errors.landings_day && <Text style={styles.errors}>{errors.landings_day}</Text>}
    <AppTextInput
      isValid={!errors.instrument}
      value={values.instrument.toString()}
      accessibilityLabel="Actual Instrument"
      onChangeText={(val) => {
        setFieldValue("instrument", val);
      }}
      placeholder='##.#'
      autoCorrect={false}
      keyboardType={"numeric"}
      clearButtonMode={"while-editing"}
    ></AppTextInput>
    <View>
      {errors.instrument ? (
        <Text style={styles.errors}>{errors.instrument}</Text>
      ) : (
        <View>
          <AppText>Actual Instrument</AppText>
        </View>
      )}
    </View>
    <AppTextInput
      isValid={!errors.simulated_instrument}
      value={values.simulated_instrument.toString()}
      accessibilityLabel="Simulated Instrument"
      onChangeText={(val) => {
        setFieldValue("simulated_instrument", val);
      }}
      placeholder='##.#'
      autoCorrect={false}
      keyboardType={"numeric"}
      clearButtonMode={"while-editing"}
    ></AppTextInput>

    <View>
      {errors.simulated_instrument ? (
        <Text style={styles.errors}>
          {errors.simulated_instrument}
        </Text>
      ) : (
        <View>
          <AppText>{values.simulator && values.instrument_credit_eligible ? 'Simulated Instrument' : 'Simulated Instrument'}</AppText>
        </View>
      )}
    </View>
  </View>
  <View testID="flight-night-landings-section" style={[styles.approachesSection,{flex:1,minWidth:0,marginTop:0,marginBottom:0,paddingTop:14 * fontScale}]}>
    <AppText size={14} weight="600" style={[styles.sectionLegend,{top:-10 * fontScale}]}>Night</AppText>
    <AppTextInput testID="flight-night" accessibilityLabel="Night" placeholder="##.#" keyboardType="decimal-pad"
      value={String(values.night ?? '')} isValid={!errors.night && !nightPairWarnings(values).night}
      onChangeText={value => setFieldValue('night',value)} />
    <AppText>Duration</AppText>
    {!!errors.night && <Text style={styles.errors}>{errors.night}</Text>}
    <AppTextInput testID="flight-landings-night" accessibilityLabel="Night Landings" placeholder="#" keyboardType="number-pad"
      value={String(values.landings_night ?? '')} isValid={!errors.landings_night && hasRequiredSoloLandings(values)}
      onChangeText={value => setFieldValue('landings_night',value)} />
    <AppText>Landings</AppText>
    {!!errors.landings_night && <Text style={styles.errors}>{errors.landings_night}</Text>}
    <AppTextInput testID="flight-night-full-stops" accessibilityLabel="Night Full Stops" placeholder="#" keyboardType="number-pad"
      value={String(values.night_full_stop_count ?? '')} isValid={!errors.night_full_stop_count}
      onChangeText={value => setFieldValue('night_full_stop_count',value)} />
    <AppText>Full Stops</AppText>
    {!!errors.night_full_stop_count && <Text style={styles.errors}>{errors.night_full_stop_count}</Text>}
    <NightPairWarning values={values} />
  </View>
</View>
</>;
}
