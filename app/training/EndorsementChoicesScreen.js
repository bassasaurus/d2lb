import React,{useEffect,useState} from 'react';
import {Pressable} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import ScrollView from './TrainingScrollView';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from '../lessons/lessonApi';

export default function EndorsementChoicesScreen({navigation,route}) {
  const {colors}=useAppTheme();
  const [issuing,setIssuing]=useState(route.params?.issuing===true);
  const [data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[open,setOpen]=useState({});
  useEffect(()=>{
    let active=true;setError('');
    (async()=>{const client=await lessonApi(),result=await client.catalog();if(active && await client.current())setData(result);})()
      .catch(()=>{if(active)setError('Could Not Load Endorsements. Check Your Connection and Retry.');});
    return()=>{active=false;};
  },[retry]);
  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}>
    {!data && <Card><Text>{error || 'Loading…'}</Text>{!!error && <PlatformActionButton title="Retry" onPress={()=>setRetry(value=>value+1)} />}</Card>}
    {data && <Card style={{marginBottom:8}}><PlatformActionButton title="Request an Endorsement" variant={issuing?'outlined':'filled'} onPress={()=>setIssuing(false)} />{data.instructor_features_enabled && <PlatformActionButton title="Issue an Endorsement" variant={issuing?'filled':'outlined'} onPress={()=>setIssuing(true)} />}</Card>}
    {data && Object.entries(data.groups).filter(([key])=>data.catalog.some(row=>row.group===key)).map(([key,title])=><Card key={key} style={{marginBottom:8}}>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:!!open[key]}} onPress={()=>setOpen(value=>({...value,[key]:!value[key]}))}
        style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:44}}>
        <Text weight="600" style={{flex:1}}>{title}</Text><MaterialCommunityIcons accessible={false} name={open[key]?'chevron-up':'chevron-down'} color={colors.text} size={22} />
      </Pressable>
      {open[key] && data.catalog.filter(row=>row.group===key).map(row=><Pressable key={row.kind} accessibilityRole="button"
        onPress={()=>navigation.navigate('EndorsementForm',{kind:row.kind,issuing:issuing && data.instructor_features_enabled===true})}
        style={{minHeight:44,paddingVertical:10,borderTopWidth:1,borderTopColor:colors.border}}>
        <Text color={colors.link || colors.text}>{row.navigation_label}</Text><Text size={12} color={colors.muted}>{row.faa_designator}</Text>
      </Pressable>)}
    </Card>)}
  </ScrollView>;
}
