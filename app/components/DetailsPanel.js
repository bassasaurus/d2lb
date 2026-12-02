import React from 'react';
import {View,useWindowDimensions} from 'react-native';
import AppText from './AppText';
import Mileage from './Mileage';
import {launchLabel} from '../forms/launchMethods.mjs';
import {approachLabel} from '../forms/approachChoices.mjs';
import {useAppTheme} from '../theme/ThemeProvider';

export default function DetailsPanel({route}) {
  const {colors}=useAppTheme(),{width,fontScale}=useWindowDimensions();
  const flight=route.params.item;
  const columns=width/fontScale>=360?2:1;
  const blank=value=>value==null || value==='' || Number(value)===0?'—':String(value);
  const fields=[['Day Landings',blank(flight.landings_day)],['Night Landings',blank(flight.landings_night)],
    ['Night Full Stops',flight.night_full_stop_count==null?'—':String(flight.night_full_stop_count)],
    ['Night',blank(flight.night)],['Actual Instrument',blank(flight.instrument)],['Simulated Instrument',blank(flight.simulated_instrument)]];
  return <View>
    {!!flight.launch_method && <AppText style={{marginBottom:8}}>Launch Method: {launchLabel(flight.launch_method)}</AppText>}
    {flight.simulator?<View style={{marginBottom:12}}><AppText weight="600">Aircraft Represented: {flight.aircraft_type}</AppText>
      <AppText>{flight.device_type || 'Sim (Device Type Not Recorded)'}{flight.device_id?` · ${flight.device_id}`:''}</AppText>
      {!!flight.training_program && <AppText>Part {flight.training_program}</AppText>}
      <AppText color={colors.muted}>Simulator Time Is Separate From Aircraft Flight Totals.</AppText>
    </View>:<AppText style={{marginBottom:12}}>Operating Rule: {flight.operating_rule?`Part ${flight.operating_rule}`:flight.legacy_operating_rules?.map(rule=>`Part ${rule}`).join(' / ') || '—'}</AppText>}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{fields.map(([label,value])=><View key={label} style={{width:columns===1?'100%':'47%',minWidth:0,gap:3}}><AppText size={14} color={colors.muted}>{label}</AppText><AppText size={16}>{value}</AppText></View>)}</View>
    <View style={{marginTop:12}}><AppText size={14} weight="600">Approaches</AppText>
      {flight.approaches?.length?flight.approaches.map((item,index)=><AppText key={index}>{approachLabel(item.approach_type)} × {item.number}</AppText>):<AppText>—</AppText>}
      {!!flight.hold && <AppText>Holding</AppText>}{!!flight.intercepting_tracking && <AppText>Intercepting and Tracking</AppText>}
    </View>
    <View style={{marginVertical:12}}><AppText size={14} weight="600">Remarks</AppText><AppText>{flight.remarks || '—'}</AppText></View>
    {!flight.simulator && <Mileage flight={flight} />}
  </View>;
}
