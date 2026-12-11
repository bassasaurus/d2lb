import React from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import Text from '../components/AppText';
import {useAppTheme} from '../theme/ThemeProvider';

export default function TrainingTabs({tabs,value,onChange,label}) {
  const {colors}=useAppTheme();
  return <View style={{borderBottomWidth:1,borderBottomColor:colors.border,marginBottom:8}}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{flexGrow:1}} accessibilityRole="tablist" accessibilityLabel={label}>
      {tabs.map(([key,title,accessibleTitle])=><Pressable key={key} accessibilityRole="tab" accessibilityLabel={accessibleTitle || title}
        accessibilityState={{selected:value===key}} onPress={()=>onChange(key)}
        style={{flexGrow:1,minHeight:44,paddingHorizontal:10,paddingVertical:10,justifyContent:'center',alignItems:'center',borderBottomWidth:2,
          borderBottomColor:value===key?colors.primary:'transparent'}}>
        <Text size={14} weight={value===key?'700':'500'} color={value===key?colors.primary:colors.selectionText}>{title}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}
