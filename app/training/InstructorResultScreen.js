import SaveButton from '../components/SaveButton';
import React,{useEffect,useRef,useState} from 'react';
import {Pressable,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import ScrollView from './TrainingScrollView';
import Card from '../components/Card';
import Text from '../components/AppText';
import Checkbox from '../components/Checkbox';
import PlatformActionButton from '../components/PlatformActionButton';
import EndorsementDateField from './EndorsementDateField';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from '../lessons/lessonApi';

export default function InstructorResultScreen({route}) {
  const {colors}=useAppTheme();const id=route.params.id;
  const [schema,setSchema]=useState(null),[values,setValues]=useState(null),[preview,setPreview]=useState(null),[locked,setLocked]=useState(false);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(0),[loadRetry,setLoadRetry]=useState(0);
  const client=useRef(null),working=useRef(false),alive=useRef(false);
  useEffect(()=>{
    let active=true;alive.current=true;setSchema(null);setValues(null);setPreview(null);setMessage('');
    (async()=>{const api=await lessonApi(),data=await api.instructorResult(id);
      if(active && await api.current()){client.current=api;setSchema(data);setValues(data.values);setLocked(data.lockable);setMessage('');}})()
      .catch(error=>{if(active)setMessage(error.response?.data?.detail || 'Could Not Load Test Result. Retry When Connected.');});
    return()=>{active=false;alive.current=false;};
  },[id,loadRetry]);
  const key=JSON.stringify(values),changed=schema && key!==JSON.stringify(schema.values);
  useEffect(()=>{
    if(!values || !client.current || locked)return;
    let active=true;const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{const result=await client.current.resultPreview(id,JSON.parse(key),controller.signal);if(active)setPreview({...result,key});}
      catch(error){if(active)setMessage(error.response?.data?.detail || 'Could Not Validate. Retry When Connected.');}
    },300);
    return()=>{active=false;clearTimeout(timer);controller.abort();};
  },[id,key,values,locked,retry]);
  const edit=(name,value)=>{setValues(current=>({...current,[name]:value}));setPreview(null);setMessage('');};
  const save=async()=>{
    if(working.current || locked || !changed || !preview?.valid || preview.key!==key)return;
    working.current=true;setBusy(true);setMessage('');
    try{const data=await client.current.resultSave(id,values);if(alive.current && await client.current.current()){
      setSchema(current=>({...current,...data}));setValues(data.values);setLocked(data.lockable);setPreview(null);setMessage('Saved.');}}
    catch(error){if(alive.current){if(error.response?.data?.errors)setPreview({...error.response.data,key});setMessage(error.response?.data?.detail || 'Could Not Confirm the Save. Your Choices Are Still Here. Retry When Connected.');}}
    finally{working.current=false;if(alive.current)setBusy(false);}
  };
  const errors=preview?.errors || {};
  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}>
    {!schema?<Card><Text>{message || 'Loading…'}</Text>{!!message && <PlatformActionButton title="Retry" onPress={()=>setLoadRetry(value=>value+1)} />}</Card>:<Card>
      <Text accessibilityRole="header" size={20} weight="600">{schema.title}</Text><Text>{schema.pilot_name}</Text>
      <Text weight="600" style={{marginTop:8}}>Student Test Result</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{schema.choices.map(([value,label])=><Checkbox key={value} multiline label={label} isChecked={values.outcome===value}
        disabled={locked || busy} onPress={()=>edit('outcome',value)} />)}</View>
      {!!errors.outcome && <Text color={colors.danger}>{errors.outcome.map(row=>row.message).join(' ')}</Text>}
      <Text weight="600" style={{marginTop:8,marginBottom:4}}>Test Date</Text>
      <EndorsementDateField label="Test Date" value={values.test_date} onChange={value=>edit('test_date',value)} disabled={locked || busy} invalid={!!errors.test_date} maxToday />
      {!!errors.test_date && <Text color={colors.danger}>{errors.test_date.map(row=>row.message).join(' ')}</Text>}
      {schema.show_first_attempt && <Checkbox multiline label="First Attempt" isChecked={values.first_attempt} disabled={locked || busy} onPress={()=>edit('first_attempt',!values.first_attempt)} />}
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginTop:8}}>
        <View style={{flex:1}}>{!locked && <SaveButton changed={changed} busy={busy} disabled={!preview?.valid || preview.key!==key} onPress={save} />}</View>
        <Pressable accessibilityRole="button" accessibilityLabel={locked?'Unlock Test Result':'Lock Test Result'} accessibilityState={{disabled:busy || !schema.lockable || Boolean(changed),checked:locked}}
          disabled={busy || !schema.lockable || Boolean(changed)} onPress={()=>setLocked(value=>!value)} style={{padding:8,opacity:!schema.lockable || Boolean(changed)?0.45:1}}>
          <MaterialCommunityIcons name={locked?'lock':'lock-open-variant'} color={colors.text} size={30} accessible={false} />
        </Pressable>
      </View>
      <Text size={12} color={colors.muted}>Retain Through {schema.retain_until}</Text>
      {!!message && <Text accessibilityLiveRegion="polite" style={{marginTop:8}}>{message}</Text>}
      {!locked && !!message && <PlatformActionButton title="Retry Validation" variant="text" onPress={()=>setRetry(value=>value+1)} />}
    </Card>}
  </ScrollView>;
}
