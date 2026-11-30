import React, {useState} from 'react';
import {Modal, View, SectionList, Pressable} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Text from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
export default function EndorsementChoice({label, value, options, onChange, disabled, multiple=false, groupLabels=null}) {
  const {colors}=useAppTheme();
  const [open,setOpen]=useState(false), [search,setSearch]=useState('');
  const visible=options.filter(([,text])=>text.toLowerCase().includes(search.toLowerCase()));
  const sections=groupLabels ? Object.entries(groupLabels).map(([key,title])=>({title,data:visible.filter(row=>row[2]===key)})).filter(row=>row.data.length) : [{title:'',data:visible}];
  const selected=options.filter(([id])=>multiple ? (value || []).includes(String(id)) : String(id)===value);
  return <View style={{marginBottom:12}}>
    <Text size={14} color={colors.muted}>{label}</Text>
    <PlatformActionButton title={selected.map(([,text])=>text).join(', ') || 'Select'} variant="text" disabled={disabled} onPress={()=>{setSearch('');setOpen(true);}} />
    <Modal visible={open} animationType="slide" onRequestClose={()=>setOpen(false)}>
      <SafeAreaView style={{flex:1,backgroundColor:colors.background,padding:16}}>
        <Text size={20} weight="600">{label}</Text>
        <AppTextInput placeholder="Search" accessibilityLabel={`Search ${label}`} value={search} onChangeText={setSearch} />
        <SectionList sections={sections} keyExtractor={row=>String(row[0])}
          renderSectionHeader={({section})=>section.title ? <View style={{backgroundColor:colors.background,paddingVertical:12}}><Text weight="600">{section.title}</Text></View>:null}
          renderItem={({item:[id,text,,designator]})=><Pressable accessibilityRole={multiple?'checkbox':'radio'} accessibilityState={{checked:multiple?(value || []).includes(String(id)):String(id)===value}}
            onPress={()=>{onChange(multiple ? (value || []).includes(String(id)) ? value.filter(item=>item!==String(id)) : [...(value || []),String(id)] : String(id));if(!multiple)setOpen(false);}}
            style={{paddingVertical:16,borderBottomWidth:1,borderColor:colors.border}}><Text>{multiple && (value || []).includes(String(id))?'✓ ':''}{text}</Text>{!!designator && <Text size={12} color={colors.muted}>{designator}</Text>}</Pressable>} />
        <PlatformActionButton title="Done" onPress={()=>setOpen(false)} />
      </SafeAreaView>
    </Modal>
  </View>;
}
