import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import AppText from '../AppText';
import ApproachPicker from '../ApproachPicker';

export default function ApproachFields({ values, errors, setFieldValue, formCount, setFormCount, styles, theme, fontScale }) {
  return <View style={[styles.approachesSection, styles.legendSection, { paddingTop: 14 * fontScale }]}>
    <AppText size={14} weight="600" style={[styles.sectionLegend, { top: -10 * fontScale }]}>Approaches</AppText>
    {Array.from({ length: Math.min(3, formCount) + 1 }, (_, index) => <View key={index} style={styles.approachRow}>
      <View style={{ flex: 1, minWidth: 0 }}><ApproachPicker
        typeError={errors.approaches?.[index]?.approach_type}
        countError={errors.approaches?.[index]?.number}
        setFieldValue={setFieldValue}
        approachKey={`approaches[${index}].approach_type`}
        approachValue={values.approaches[index].approach_type}
        numberKey={`approaches[${index}].number`}
        numberValue={values.approaches[index].number}
      /></View>
      <View style={styles.clearApproachType}>
        {formCount === index ? <TouchableOpacity onPress={() => {
          setFieldValue(`approaches[${index}].approach_type`, '');
          setFieldValue(`approaches[${index}].number`, '');
          setFormCount(Math.max(0, formCount - 1));
        }}><AppText color={theme.danger}>Remove</AppText></TouchableOpacity> : <View />}
      </View>
    </View>)}
    <View style={{ flexDirection: 'row' }}>
      {formCount < 3 ? <TouchableOpacity onPress={() => setFormCount(formCount + 1)}>
        <AppText style={{ marginTop: 10, color: theme.success }}>Add approach</AppText>
      </TouchableOpacity> : <View style={{ paddingLeft: 125 }} />}
    </View>
  </View>;
}
