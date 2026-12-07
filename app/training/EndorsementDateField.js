import React,{useState} from 'react';
import {Modal,Platform,View,ScrollView,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Card from '../components/Card';
import FieldValueButton from '../components/FieldValueButton';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {formatDate} from '../formatting/dates.mjs';

export default function EndorsementDateField({value,onChange,disabled,invalid,maxToday,label='Date'}) {
  const {fontScale}=useWindowDimensions();
  const {colors,isDark}=useAppTheme();const [open,setOpen]=useState(false);
  const parts=(value || '').split('-').map(Number);
  const date=parts.length===3 && parts.every(Number.isFinite)?new Date(parts[0],parts[1]-1,parts[2],12):new Date();
  const change=(_,selected)=>{
    if(Platform.OS==='android')setOpen(false);
    if(selected)onChange(`${selected.getFullYear()}-${String(selected.getMonth()+1).padStart(2,'0')}-${String(selected.getDate()).padStart(2,'0')}`);
  };
  const picker=<DateTimePicker style={{width:'100%',backgroundColor:colors.surface}} value={date} mode="date" themeVariant={isDark?'dark':'light'} display={Platform.OS==='ios'?(fontScale>1.5?'spinner':'inline'):'default'} maximumDate={maxToday?new Date():undefined} onChange={change} />;
  return <>
    <View style={{borderWidth:1,borderColor:invalid?colors.danger:colors.border,borderRadius:5,flexDirection:'row',alignItems:'center'}}>
      <View style={{flex:1}}><FieldValueButton accessibilityLabel={`${label}, ${value?formatDate(value):'Select Date'}`} accessibilityHint={invalid?'Choose a Date':undefined} title={value?formatDate(value):'Select Date'} disabled={disabled} outlined={false} style={{minHeight:46,marginVertical:0}} onPress={()=>setOpen(true)} /></View>
      <MaterialCommunityIcons accessible={false} name="calendar" color={colors.text} size={22} style={{marginRight:12}} />
    </View>
    {open && (Platform.OS==='android'?picker:<Modal transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
      <SafeAreaView style={{flex:1,justifyContent:'center',padding:16,backgroundColor:'#0008'}}><Card style={{maxHeight:'100%'}}><ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}}>
        <Text weight="600">Select Date</Text>{picker}<PlatformActionButton title="Done" onPress={()=>{if(!value)change(null,date);setOpen(false);}} />
      </ScrollView></Card></SafeAreaView>
    </Modal>)}
  </>;
}
