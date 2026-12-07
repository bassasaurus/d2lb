import React, { useState } from 'react';
import { Modal, Pressable, View, ScrollView, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {SafeAreaView} from 'react-native-safe-area-context';
import Card from '../components/Card';
import FieldValueButton from '../components/FieldValueButton';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';

const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export default function MonthYearPicker({value, onChange, disabled, invalid = false, label='Month / Year'}) {
  const {colors} = useAppTheme();
  const {fontScale}=useWindowDimensions();
  const [open,setOpen] = useState(false);
  const [year,setYear] = useState(new Date().getFullYear());
  const match = /^(\d{4})-(\d{2})/.exec(value || '');
  return <>
    <FieldValueButton accessibilityLabel={`${label}, ${match ? `${months[Number(match[2])-1]} ${match[1]}` : 'Select Month / Year'}`} title={match ? `${months[Number(match[2])-1]} ${match[1]}` : 'Select Month / Year'} invalid={invalid} disabled={disabled}
      style={{marginVertical:0,...(invalid ? {borderColor:colors.danger} : {})}}
      onPress={() => {setYear(match ? Number(match[1]) : new Date().getFullYear());setOpen(true);}} />
    <Modal transparent visible={open} onRequestClose={() => setOpen(false)} animationType="fade">
      <SafeAreaView style={{flex:1,backgroundColor:'#0008',alignItems:'center',justifyContent:'center',padding:16}}>
        <Card style={{width:'100%',maxWidth:360,maxHeight:'100%'}}><ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" weight="600">Month / Year</Text>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginVertical:8}}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous Year" onPress={() => setYear(current => Math.max(1,current-1))} style={{padding:12}}>
              <MaterialCommunityIcons name="chevron-left" size={24} color={colors.primary} />
            </Pressable>
            <Text size={18} weight="600">{year}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next Year" onPress={() => setYear(current => Math.min(9999,current+1))} style={{padding:12}}>
              <MaterialCommunityIcons name="chevron-right" size={24} color={colors.primary} />
            </Pressable>
          </View>
          <View style={{flexDirection:'row',flexWrap:'wrap'}}>
            {months.map((month,index) => <Pressable key={month} accessibilityRole="button" accessibilityLabel={`${month} ${year}`}
              onPress={() => {onChange(`${String(year).padStart(4,'0')}-${String(index+1).padStart(2,'0')}`);setOpen(false);}}
              accessibilityState={{selected:match?.[1] === String(year) && Number(match?.[2]) === index+1}}
              style={{width:fontScale>1.5?'50%':'25%',paddingVertical:14,alignItems:'center',borderRadius:5,
                backgroundColor:match?.[1] === String(year) && Number(match?.[2]) === index+1 ? colors.selected : colors.surface}}><Text color={match?.[1] === String(year) && Number(match?.[2]) === index+1 ? colors.selectedText : colors.primary}>{month}</Text></Pressable>)}
          </View>
          <PlatformActionButton title="Cancel" variant="text" onPress={() => setOpen(false)} />
        </ScrollView></Card>
      </SafeAreaView>
    </Modal>
  </>;
}
