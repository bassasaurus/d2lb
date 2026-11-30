import React, {useState} from 'react';
import {Modal, View, ScrollView, Pressable} from 'react-native';
import Text from './AppText';
import PlatformActionButton from './PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {MONTHS, yearMonth, yearMonthLabel} from '../formatting/yearMonth.mjs';

export default function MonthYearPicker({value, onChange, disabled=false}) {
  const {colors} = useAppTheme();
  const [visible,setVisible] = useState(false);
  const [year,setYear] = useState(new Date().getFullYear());
  const open = () => {
    setYear(Number(yearMonth(value).slice(0,4)) || new Date().getFullYear());
    setVisible(true);
  };
  return <>
    <PlatformActionButton title={yearMonthLabel(value) || 'Select Month/Year'} variant="text" disabled={disabled} onPress={open} />
    <Modal transparent visible={visible} animationType="fade" onRequestClose={()=>setVisible(false)}>
      <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.5)',justifyContent:'center',padding:24}}>
        <View style={{backgroundColor:colors.surface,borderRadius:12,padding:16,maxHeight:'85%'}} accessibilityViewIsModal>
          <Text size={18} weight="600">Select Month/Year</Text>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginVertical:12}}>
            <PlatformActionButton title="Previous Year" variant="text" disabled={year<=1} onPress={()=>setYear(y=>y-1)} />
            <Text weight="600" accessibilityLiveRegion="polite">{String(year).padStart(4,'0')}</Text>
            <PlatformActionButton title="Next Year" variant="text" disabled={year>=9999} onPress={()=>setYear(y=>y+1)} />
          </View>
          <ScrollView><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
            {MONTHS.map((month,index)=>{
              const candidate=`${String(year).padStart(4,'0')}-${String(index+1).padStart(2,'0')}`;
              const selected=yearMonth(value)===candidate;
              return <Pressable key={month} accessibilityRole="button" accessibilityLabel={`${month} ${year}`} accessibilityState={{selected}}
                onPress={()=>{onChange(candidate);setVisible(false);}}
                style={{flexBasis:'30%',flexGrow:1,padding:14,borderRadius:8,borderWidth:1,borderColor:selected?colors.primary:colors.border,alignItems:'center'}}>
                <Text color={selected?colors.primary:colors.text}>{month}</Text>
              </Pressable>;
            })}
          </View></ScrollView>
          <PlatformActionButton title="Cancel" variant="text" onPress={()=>setVisible(false)} />
        </View>
      </View>
    </Modal>
  </>;
}
