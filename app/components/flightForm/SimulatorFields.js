import React from 'react';
import { View, Pressable } from 'react-native';
import AppText from '../AppText';
import Text from '../AppText';
import AppTextInput from '../AppTextInput';
import Checkbox from '../Checkbox';
import FormSection from '../FormSection';

import { DEVICE_TYPES } from '../../forms/simulatorEntry.mjs';

export default function SimulatorFields({ values, errors, handleChange, handleBlur, setFieldValue, initialValues, styles, theme: STYLES }) {
  return <>{values.simulator && <FormSection>
  <AppText weight="600">Training Device</AppText>
  <AppText>Aircraft Type is the aircraft represented. Simulator time is separate from flight totals.</AppText>
  <AppText style={{ marginTop: 8 }}>Device Type</AppText>
  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
    {DEVICE_TYPES.map(([type, name]) => <Pressable key={type} testID={`device-type-${type}`}
      accessibilityRole="radio" accessibilityLabel={`${type} — ${name}`}
      accessibilityState={{ checked: values.device_type === type }}
      onPress={() => setFieldValue('device_type', type)}
      style={{ flex: 1, alignItems: 'center', padding: 10, borderRadius: 8, borderWidth: 1,
        backgroundColor: values.device_type === type ? STYLES.selected : STYLES.surface, borderColor: values.device_type === type ? STYLES.selectedBorder : !values.device_type ? STYLES.danger : STYLES.grey }}>
      <AppText color={values.device_type === type ? STYLES.selectedText : STYLES.selectionText} weight="600">{type}</AppText>
    </Pressable>)}
  </View>
  <AppText style={{ marginTop: 8 }}>Training Program (optional)</AppText>
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 }}>
    {[['', 'Not specified'], ['121', 'FAR 121'], ['141', 'FAR 141'], ['142', 'FAR 142']].map(([program, label]) => <Pressable key={program}
      accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: (values.training_program || '') === program }}
      onPress={() => setFieldValue('training_program', program)}
      style={{ padding: 10, borderRadius: 8, borderWidth: 1, backgroundColor: (values.training_program || '') === program ? STYLES.selected : STYLES.surface, borderColor: (values.training_program || '') === program ? STYLES.selectedBorder : STYLES.grey }}>
      <AppText color={(values.training_program || '') === program ? STYLES.selectedText : STYLES.selectionText}>{label}</AppText>
    </Pressable>)}
  </View>
  {!!errors.training_program && <Text style={styles.errors}>{errors.training_program}</Text>}
  {!!values.device_type && <AppText>{DEVICE_TYPES.find(([type]) => type === values.device_type)?.[1]}</AppText>}
  {!!errors.device_type && <Text style={styles.errors}>{errors.device_type}</Text>}
  <AppTextInput testID="flight-device-id" value={values.device_id || ''} isValid={Boolean(values.device_id) && !errors.device_id}
    placeholder="Device ID" maxLength={100} autoCorrect={false}
    onChangeText={handleChange('device_id')} onBlur={handleBlur('device_id')} />
  {!!errors.device_id && <Text style={styles.errors}>{errors.device_id}</Text>}
  {values.device_type === 'ATD' && <View style={{ marginVertical: 8 }}>
    <AppText>ATD Classification</AppText>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {['BATD', 'AATD'].map(type => <Pressable key={type} accessibilityRole="radio"
        accessibilityState={{ checked: values.atd_type === type }} accessibilityLabel={type}
        style={{ minHeight: 44, padding: 10, borderWidth: 1, borderRadius: 5, backgroundColor: values.atd_type === type ? STYLES.selected : STYLES.surface, borderColor: values.atd_type === type ? STYLES.selectedBorder : !values.atd_type ? STYLES.danger : STYLES.grey }} onPress={() => setFieldValue('atd_type', type)}>
        <AppText color={values.atd_type === type ? STYLES.selectedText : STYLES.selectionText}>{values.atd_type === type ? '● ' : '○ '}{type}</AppText>
      </Pressable>)}
    </View>
    {!!errors.atd_type && <Text style={styles.errors}>{errors.atd_type}</Text>}
  </View>}
  <View style={{ marginTop: 8 }}><Checkbox label="Eligible Instrument–Airplane training"
    isChecked={values.instrument_credit_eligible}
    onPress={() => setFieldValue('instrument_credit_eligible', !values.instrument_credit_eligible)} /></View>
  <AppText>Approved instrument training with an authorized instructor. Select Dual and enter the instrument portion below.</AppText>
  {!!errors.instrument_credit_eligible && <Text style={styles.errors}>{errors.instrument_credit_eligible}</Text>}
  {!!errors.dual && <Text style={styles.errors}>{errors.dual}</Text>}
  {Boolean(initialValues.id) && !initialValues.device_type && !values.device_type &&
    <AppText>Choose the device type for this existing Sim entry.</AppText>}
</FormSection>}</>;
}
