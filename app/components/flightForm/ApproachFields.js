import React, {useEffect, useState} from 'react';
import {Modal, Pressable} from 'react-native';
import AppTextInput from '../AppTextInput';
import FormField from '../FormField';
import FormSection from '../FormSection';
import PlatformActionButton from '../PlatformActionButton';
import FieldValueButton from '../FieldValueButton';
import {approachAirports, clearApproachRow} from '../../forms/approachLocations.mjs';
import { View, TouchableOpacity } from 'react-native';
import AppText from '../AppText';
import ApproachPicker from '../ApproachPicker';
import Checkbox from '../Checkbox';
import {useAppTheme} from '../../theme/ThemeProvider';

export default function ApproachFields({ values, errors, setFieldValue, formCount, setFormCount, fontScale }) {
  const {colors: theme} = useAppTheme();
  const [airportRow,setAirportRow]=useState(null);
  const airports=approachAirports(values.route);
  useEffect(()=>{
    const allowed=approachAirports(values.route);
    (values.approaches || []).forEach((row,index)=>{
      if(row.airport && !allowed.includes(row.airport))setFieldValue(`approaches[${index}].airport`,'');
    });
  },[values.route,values.approaches,setFieldValue]);
  return <FormSection legend="Approaches" style={{ paddingTop: 14 * fontScale }}>
<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 8 }}>
                  <Checkbox
                    label="Holding"
                    onPress={() => setFieldValue("hold", !values.hold)}
                    isChecked={values.hold}
                  />
                  <Checkbox
                    label="Intercepting and Tracking"
                    onPress={() => setFieldValue("intercepting_tracking", !values.intercepting_tracking)}
                    isChecked={!!values.intercepting_tracking}
                  />
                </View>
    {Array.from({ length: Math.min(3, formCount) + 1 }, (_, index) => <View key={index} style={{marginBottom: 6}}>
      <View style={{ flex: 1, minWidth: 0 }}><ApproachPicker
        typeError={errors.approaches?.[index]?.approach_type}
        countError={errors.approaches?.[index]?.number}
        setFieldValue={setFieldValue}
        approachKey={`approaches[${index}].approach_type`}
        approachValue={values.approaches[index].approach_type}
        numberKey={`approaches[${index}].number`}
        numberValue={values.approaches[index].number}
        airportInput={
        <Pressable testID={`approach-airport-${index}`} style={{width:76}} accessibilityRole="button" accessibilityLabel={`Choose Airport for Approach ${index+1}`} disabled={!airports.length} onPress={()=>setAirportRow(index)}>
          <View pointerEvents="none"><AppTextInput value={values.approaches[index].airport || ''} placeholder="Airport" isValid={!errors.approaches?.[index]?.airport} /></View>
        </Pressable>
        }
        runwayInput={
        <View style={{width:64}}><AppTextInput testID={`approach-runway-${index}`} accessibilityLabel={`Runway for Approach ${index+1}`} value={values.approaches[index].runway || ''} placeholder="RWY" maxLength={3} autoCapitalize="characters" autoCorrect={false} isValid={!errors.approaches?.[index]?.runway} onChangeText={value=>setFieldValue(`approaches[${index}].runway`,value.toUpperCase())} /></View>
        }
      />
      {!!errors.approaches?.[index]?.airport && <AppText color={theme.danger}>{errors.approaches[index].airport}</AppText>}
      {!!errors.approaches?.[index]?.runway && <AppText color={theme.danger}>{errors.approaches[index].runway}</AppText>}
      </View>
    </View>)}
    <Modal transparent visible={airportRow!==null} animationType="fade" onRequestClose={()=>setAirportRow(null)}>
      <View style={{flex:1,justifyContent:'center',padding:24,backgroundColor:'rgba(0,0,0,0.35)'}}><View style={{backgroundColor:theme.surface,padding:16,borderRadius:12}}>
        <AppText size={18} weight="600">Approach Airport</AppText>
        {airports.map(code=><FieldValueButton key={code} title={code} outlined={false} onPress={()=>{setFieldValue(`approaches[${airportRow}].airport`,code);setAirportRow(null);}} />)}
        <PlatformActionButton title="Clear" variant="text" onPress={()=>{setFieldValue(`approaches[${airportRow}].airport`,'');setAirportRow(null);}} />
        <PlatformActionButton title="Cancel" variant="text" onPress={()=>setAirportRow(null)} />
      </View></View>
    </Modal>
    <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10}}>
      {formCount < 3 ? <TouchableOpacity onPress={() => setFormCount(formCount + 1)}>
        <AppText color={theme.success}>Add Approach</AppText>
      </TouchableOpacity> : <View />}
      <TouchableOpacity onPress={() => {
        const index = Math.min(3, formCount);
        // One Formik update validates the cleared row, not four stale snapshots.
        setFieldValue('approaches', clearApproachRow(values.approaches, index));
        setFormCount(Math.max(0, index - 1));
      }}><AppText color={theme.danger}>Remove</AppText></TouchableOpacity>
    </View>
    <View style={{flexDirection: fontScale > 1.3 ? 'column' : 'row', gap: 10, marginTop: 8}}>
      {[
        ['instrument', 'Actual Instrument'],
        ['simulated_instrument', 'Simulated Instrument'],
      ].map(([field, label]) => <FormField key={field} style={{flex: 1, minWidth: 0}}
          label={label} error={errors[field]}
          testID={`flight-${field}`} accessibilityLabel={label} placeholder="##.#" keyboardType="decimal-pad" autoCorrect={false}
          clearButtonMode="while-editing" value={String(values[field] ?? '')} isValid={!errors[field]}
          onChangeText={value => setFieldValue(field, value)} />)}
    </View>
  </FormSection>;
}
