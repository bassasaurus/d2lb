import React,{useEffect,useRef,useState} from 'react';
import { View,Pressable,useWindowDimensions } from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import Text from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import PrimaryActionButton from '../components/PrimaryActionButton';
import PlatformActionButton from '../components/PlatformActionButton';
import FormKeyboardAvoidingView from '../components/FormKeyboardAvoidingView';
import ScrollableFormCard from '../components/ScrollableFormCard';
import EndorsementTitle from '../training/EndorsementTitle';
import EndorsementDateField from '../training/EndorsementDateField';
import MonthYearPicker from '../settings/MonthYearPicker';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from './lessonApi';
import {lessonFormValues,lessonCanSend,lessonError} from './lessonWorkflow.mjs';

function loadError(error, formal) {
  return typeof error.response?.data?.detail === 'string' ? error.response.data.detail : formal ? 'Could Not Load Endorsement Details. Check Your Connection and Retry.' : lessonError(error);
}

export default function LessonFormScreen({route,navigation}) {
  const {colors}=useAppTheme();const focused=useIsFocused();
  const {width,fontScale}=useWindowDimensions();
  const wide=width/fontScale>=768;
  const inputHeight=Math.max(48,Math.ceil(22*fontScale)+20);
  const {flightId,localId,kind,issuing=false}=route.params;
  const formal=Boolean(kind);
  const [signingMethod,setSigningMethod]=useState(issuing?'account':'email');
  const context=route.params.context || {};
  const contextKey=JSON.stringify(context);
  const [schema,setSchema]=useState(null),[values,setValues]=useState(null),[preview,setPreview]=useState(null);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[loadRetry,setLoadRetry]=useState(0);
  const client=useRef(null),working=useRef(false),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let active=true;const controller=new AbortController();
    setSchema(null);setValues(null);setPreview(null);setMessage('');
    (async()=>{
      const api=await lessonApi();const data=await (formal?api.endorsementForm(kind,controller.signal,issuing,JSON.parse(contextKey)):api.form(flightId,JSON.parse(contextKey),controller.signal));
      if(active && await api.current()){client.current=api;setSchema(data);setValues(lessonFormValues(data));}
    })().catch(error=>{if(active)setMessage(loadError(error,formal));});
    return()=>{active=false;controller.abort();};
  },[flightId,kind,formal,issuing,contextKey,loadRetry]);
  const valuesKey=JSON.stringify(values);
  useEffect(()=>{
    if(!values || !client.current || !focused)return;
    let active=true;const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const data=await (formal?client.current.endorsementPreview(kind,JSON.parse(valuesKey),controller.signal,issuing,JSON.parse(contextKey)):client.current.preview(flightId,JSON.parse(contextKey),JSON.parse(valuesKey),controller.signal));
        if(active){setPreview({...data,valuesKey});setMessage('');}
      }catch(error){if(active)setMessage(loadError(error,formal));}
    },350);
    return()=>{active=false;clearTimeout(timer);controller.abort();};
  },[flightId,kind,formal,issuing,contextKey,valuesKey,values,focused,retry]);
  const edit=(name,value)=>{setValues(current=>({...current,[name]:value}));setPreview(null);setMessage('');};
  const send=async()=>{
    if(!lessonCanSend(values,preview,busy) || working.current)return;
    working.current=true;setBusy(true);setMessage('');
    try{
      const result=await (formal?client.current.endorsementSend(kind,values,issuing,signingMethod,JSON.parse(contextKey)):client.current.send(flightId,JSON.parse(contextKey),values));
      if(formal && issuing && signingMethod==='account'){
        if(mounted.current && await client.current.current())navigation.replace('InstructorSign',{id:result.invitation_id});
        return;
      }
      if(mounted.current && await client.current.current())navigation.popTo(formal?'TrainingHome':'LessonDetails',formal?{invitationSent:true,activeTab:issuing?'instructor':'endorsements'}:{localId,flightId});
    }catch(error){if(mounted.current){
      if(error.response?.data?.fields)setPreview({...error.response.data,valuesKey});
      setMessage(typeof error.response?.data?.detail==='string'?error.response.data.detail:'Could Not Confirm the Request. Your Details Are Still Here. Retry When Connected.');
    }}finally{working.current=false;if(mounted.current)setBusy(false);}
  };
  const visible=preview?.fields || schema?.fields || [];
  const sectionFields=section=>visible.filter(field=>!field.hidden && (field.section || 'training')===section);
  const renderField=field=>{
        const error=preview?.errors?.[field.name]?.map(item=>item.message).join(' ');
        const value=values[field.name] ?? '';
        return <View key={field.name} style={{marginTop:14}}>
          <Text weight="600" style={{marginBottom:4}}>{field.label}</Text>
          {field.readonly ? <Text>{field.choices.find(([key])=>key===value)?.[1] || field.display_value || value}</Text>
            : field.type==='date' ? <EndorsementDateField label={field.label} value={value} disabled={busy} invalid={!!error || (field.required && !value)} maxToday={field.max_today} onChange={value=>edit(field.name,value)} />
            : field.type==='month' ? <MonthYearPicker label={field.label} value={value} disabled={busy} invalid={!!error || (field.required && !value)} onChange={value=>edit(field.name,value)} />
            : field.type==='choice' ? <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
              {field.choices.map(([key,label])=><Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:value===key,disabled:busy}}
                disabled={busy} onPress={()=>edit(field.name,key)} style={{padding:10,minHeight:44,justifyContent:'center',borderWidth:1,borderRadius:5,
                  borderColor:error?colors.danger:value===key?colors.selectedBorder:colors.border,
                  backgroundColor:value===key?colors.selected:colors.surface}}><Text color={value===key?colors.selectedText:colors.text}>{label}</Text></Pressable>)}
            </View> : <AppTextInput accessibilityLabel={field.label} placeholder={field.label} value={value} editable={!busy}
              accessibilityHint={error || (field.required?'Required Field':undefined)}
              isValid={!error && (!field.required || Boolean(value.trim()))} maxLength={field.max_length || undefined}
              multiline={field.type==='multiline'} style={{marginTop:0,minHeight:inputHeight,height:inputHeight,...(field.type==='multiline'?{minHeight:Math.max(110,inputHeight*2),height:undefined,textAlignVertical:'top',paddingTop:10}: {})}}
              autoCapitalize={field.name.includes('certificate')?'characters':field.type==='email'?'none':'sentences'}
              autoCorrect={field.type!=='email' && !field.name.includes('certificate')}
              keyboardType={field.type==='email'?'email-address':field.type==='number'?'decimal-pad':'default'}
              onChangeText={text=>edit(field.name,field.name.includes('certificate')?text.toUpperCase():text)} />}
          {!!error && <Text size={13} color={colors.danger} accessibilityLiveRegion="polite">{error}</Text>}
        </View>;
  };
  return <FormKeyboardAvoidingView style={{flex:1,backgroundColor:colors.background}}>
    <ScrollableFormCard keyboardDismissMode="on-drag" footer={<PrimaryActionButton title={busy?'Saving…':issuing && signingMethod==='account'?'Review and Sign':'Send to Instructor'} disabled={!lessonCanSend(values,preview,busy)} onPress={send} />}>
      <EndorsementTitle size={20}>{schema?.title || (formal?'Endorsement':'Lesson Details')}</EndorsementTitle>
      {!!schema?.designator && <Text color={colors.muted}>{schema.designator}</Text>}
      {!schema && <><Text style={{marginTop:8}}>{message || 'Loading…'}</Text>{!!message && <PlatformActionButton title="Retry" onPress={()=>setLoadRetry(value=>value+1)} />}</>}
      {schema && <View style={{flexDirection:wide?'row':'column',gap:wide?20:16}}>
        <View style={{flex:wide?1:undefined,minWidth:0}}>
          {sectionFields('training').map(renderField)}
          {!!sectionFields('pilot').length && <Text accessibilityRole="header" size={18} weight="600" style={{marginTop:20}}>Pilot / Student</Text>}
          {sectionFields('pilot').map(renderField)}
        </View>
        <View style={{flex:wide?1:undefined,minWidth:0}}>
          {sectionFields('details').map(renderField)}
          {!!sectionFields('instructor').length && <Text accessibilityRole="header" size={18} weight="600" style={{marginTop:wide && !sectionFields('details').length?14:20}}>{schema.instructor_heading || 'Instructor'}</Text>}
          {sectionFields('instructor').map(renderField)}
        </View>
      </View>}
      {!!preview?.errors?.__all__ && <Text color={colors.danger}>{preview.errors.__all__.map(item=>item.message).join(' ')}</Text>}
      {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite" style={{marginTop:12}}>{message}</Text>}
      {!!message && schema && <PlatformActionButton title="Retry Validation" variant="text" onPress={()=>setRetry(value=>value+1)} />}
      {formal && issuing && schema && <View style={{marginTop:12}}>
        <Text weight="600" style={{marginBottom:4}}>Signing Method</Text>
        <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{[['account','Sign Here'],['email','Email Signing Link']].map(([key,label])=><Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:signingMethod===key,disabled:busy}}
          disabled={busy} onPress={()=>setSigningMethod(key)} style={{minHeight:44,padding:10,borderWidth:1,borderRadius:5,borderColor:signingMethod===key?colors.selectedBorder:colors.border,backgroundColor:signingMethod===key?colors.selected:colors.surface}}>
          <Text color={signingMethod===key?colors.selectedText:colors.text}>{label}</Text></Pressable>)}</View>
      </View>}
      {formal && schema && signingMethod==='email' && <Text size={13} color={colors.muted} style={{marginTop:12}}>The Instructor Receives a Private Link to Review and Sign. The Link Expires in 24 Hours.</Text>}
      {schema && <View style={{marginTop:16,borderTopWidth:1,borderTopColor:colors.border,paddingTop:12}}>
        <Text weight="600">{formal?'Endorsement Preview':'Lesson Preview'}</Text>
        <Text style={{marginTop:8}}>{preview?.preview_body || schema.preview_body}</Text>
        <Text size={13} color={colors.muted} style={{marginTop:8}}>{preview?.preview_credentials || schema.preview_credentials}</Text>
      </View>}
    </ScrollableFormCard>
  </FormKeyboardAvoidingView>;
}
