import {endorsementModeValues} from './endorsementMode.mjs';
import Checkbox from '../components/Checkbox';
import React,{useEffect,useRef,useState} from 'react';
import { View,useWindowDimensions,Keyboard } from 'react-native';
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
import {lessonCanSend,lessonError} from './lessonWorkflow.mjs';
import {offlineLessons} from './offlineLessons';
import {flightStore} from '../storage/flights';

function loadError(error, formal) {
  return typeof error.response?.data?.detail === 'string' ? error.response.data.detail : formal ? 'Could Not Load Endorsement Details. Check Your Connection and Retry.' : lessonError(error);
}

export default function LessonFormScreen({route,navigation}) {
  const {colors}=useAppTheme();const focused=useIsFocused();
  const {width,fontScale}=useWindowDimensions();
  const wide=width/fontScale>=768;
  const inputHeight=Math.max(48,Math.ceil(22*fontScale)+20);
  const {flightId,localId,kind,issuing:initialIssuing=false}=route.params;
  const issuing=initialIssuing;
  const [keyboardShown,setKeyboardShown]=useState(false);
  useEffect(()=>{
    const show=Keyboard.addListener('keyboardDidShow',()=>setKeyboardShown(true));
    const hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboardShown(false));
    return()=>{show.remove();hide.remove();};
  },[]);
  const modeDrafts=useRef({}),settingsVisited=useRef(false),refreshSettings=useRef(false);
  const formal=Boolean(kind);
  const [signingMethod,setSigningMethod]=useState(issuing?'account':'email');
  const context=route.params.context || {};
  const contextKey=JSON.stringify(formal?context:{...context,issuing_instructor:issuing});
  const [schema,setSchema]=useState(null),[values,setValues]=useState(null),[preview,setPreview]=useState(null);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[loadRetry,setLoadRetry]=useState(0);
  useEffect(()=>{if(focused && settingsVisited.current){settingsVisited.current=false;refreshSettings.current=true;setLoadRetry(v=>v+1);}},[focused]);
  const client=useRef(null),working=useRef(false),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let active=true;const controller=new AbortController();
    setSchema(null);setValues(null);setPreview(null);setMessage('');
    (async()=>{
      const api=await lessonApi();const data=await (formal?api.endorsementForm(kind,controller.signal,issuing,JSON.parse(contextKey)):api.form(flightId,JSON.parse(contextKey),controller.signal));
      if(active && await api.current()){client.current=api;setSchema(data);
        setValues(endorsementModeValues(data,modeDrafts.current,issuing,refreshSettings.current));refreshSettings.current=false;
      }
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
  const saveOffline=async()=>{
    if(working.current || !values || !localId)return;
    working.current=true;setBusy(true);
    try{
      const {store,client}=await offlineLessons();
      const flight=(await (await flightStore()).list(client.scope)).find(item=>item.local_id===localId);
      if(!flight || !await client.current())throw new Error('Reopen the Flight Before Saving Lesson Details.');
      await store.save(localId,flight,values,issuing);
      if(mounted.current && await client.current())navigation.replace('OfflineLesson',{localId});
    }catch(error){if(mounted.current)setMessage(error.message || 'Could Not Save Lesson Details on This Device.');}
    finally{working.current=false;if(mounted.current)setBusy(false);}
  };
  const send=async()=>{
    if(!lessonCanSend(values,preview,busy) || working.current)return;
    working.current=true;setBusy(true);setMessage('');
    try{
      const result=await (formal?client.current.endorsementSend(kind,values,issuing,signingMethod,JSON.parse(contextKey)):client.current.send(flightId,JSON.parse(contextKey),values,signingMethod));
      if(issuing && signingMethod==='account'){
        if(mounted.current && await client.current.current()){
          const params={id:result.invitation_id,returnTab:'instructor',returnSection:kind==='GND'?'ground':formal?'endorsements':'lessons'};
          if(formal)navigation.replace('InstructorSign',params);
          else {navigation.popTo('LessonDetails',{localId,flightId});navigation.navigate('Training',{screen:'InstructorSign',params});}
        }
        return;
      }
      if(mounted.current && await client.current.current()){
        const params={invitationSent:true,instructorSection:kind==='GND'?'ground':formal?'endorsements':'lessons',focusGround:kind==='GND' && issuing,activeTab:issuing?'instructor':kind==='GND'?'ground':formal?'endorsements':'lessons'};
        if(navigation.getState().routeNames.includes('TrainingHome'))navigation.popTo('TrainingHome',params);
        else {navigation.popTo('LessonDetails',{localId,flightId});navigation.navigate('Training',{screen:'TrainingHome',params});}
      }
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
        return <View key={field.name} style={{marginTop:8}}>
          <Text weight="600" style={{marginBottom:4}}>{field.label}</Text>
          {field.readonly ? <Text>{field.choices.find(([key])=>key===value)?.[1] || field.display_value || value}</Text>
            : field.type==='date' ? <EndorsementDateField label={field.label} value={value} disabled={busy} invalid={!!error || (field.required && !value)} maxToday={field.max_today} onChange={value=>edit(field.name,value)} />
            : field.type==='month' ? <MonthYearPicker label={field.label} value={value} disabled={busy} invalid={!!error || (field.required && !value)} onChange={value=>edit(field.name,value)} />
            : field.type==='choice' ? <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
              {field.choices.map(([key,label])=><Checkbox key={key} role="radio" label={label} multiline isChecked={value===key} isValid={!error && (!field.required || !!value)} disabled={busy} onPress={()=>edit(field.name,key)} />)}
            </View> : <AppTextInput testID={`endorsement-${field.name}`} accessibilityLabel={field.label} placeholder={field.placeholder || field.label} value={value} editable={!busy}
              accessibilityHint={error || (field.required?'Required Field':undefined)}
              isValid={!error && (!field.required || Boolean(value.trim()))} maxLength={field.max_length || undefined}
              multiline={field.type==='multiline'} style={{marginTop:0,minHeight:inputHeight,height:inputHeight,...(field.type==='multiline'?{minHeight:Math.max(110,inputHeight*2),height:undefined,textAlignVertical:'top',paddingTop:10}: {})}}
              autoCapitalize={field.name.includes('certificate')?'characters':field.type==='email'?'none':'sentences'}
              autoCorrect={field.type!=='email' && !field.name.includes('certificate')}
              keyboardType={field.type==='email'?'email-address':field.type==='number'?'decimal-pad':'default'}
              onChangeText={text=>edit(field.name,field.name.includes('certificate')?text.toUpperCase():text)} />}
          {!!error && <Text size={13} color={colors.danger} accessibilityLiveRegion="polite">{error}</Text>}
          {formal && issuing && field.name==='instructor_end_date' && <PlatformActionButton title="Update in Settings" variant="link" onPress={()=>{modeDrafts.current[String(issuing)]=values;settingsVisited.current=true;navigation.navigate('Settings');}} />}
        </View>;
  };
  return <FormKeyboardAvoidingView style={{flex:1,backgroundColor:colors.background}}>
    <ScrollableFormCard keyboardDismissMode="on-drag" footer={<>{keyboardShown && <PlatformActionButton title="Done" accessibilityLabel="Done Editing" testID="training-keyboard-done" variant="text" style={{alignSelf:'flex-end',marginVertical:0,minHeight:44}} onPress={()=>Keyboard.dismiss()} />}<PrimaryActionButton title={busy?'Saving…':issuing && signingMethod==='account'?'Review and Sign':'Send to Instructor'} disabled={!lessonCanSend(values,preview,busy)} onPress={send} />
      {!formal && !context.edit_invitation_id && !context.replace_id && !!localId && <PlatformActionButton title="Save Lesson Draft on This Device" variant="text" disabled={busy || !values} onPress={saveOffline} />}
    </>}>
      <EndorsementTitle size={20}>{schema?.title || (formal?'Endorsement':'Lesson Details')}</EndorsementTitle>
      {!!schema?.designator && <Text color={colors.muted}>{schema.designator}</Text>}
      {!schema && <><Text style={{marginTop:8}}>{message || 'Loading…'}</Text>{!!message && <PlatformActionButton title="Retry" onPress={()=>setLoadRetry(value=>value+1)} />}</>}
      {schema && <View style={{flexDirection:wide?'row':'column',gap:wide?20:0,alignItems:wide?'center':undefined}}>
        <View style={{flex:wide?1:undefined,minWidth:0}}>{sectionFields('training').filter(field=>field.name==='completed_date').map(renderField)}</View>
      </View>}
      {schema && <View style={{flexDirection:wide?'row':'column',gap:wide?20:8}}>
        <View style={{flex:wide?1:undefined,minWidth:0}}>
          {!!sectionFields('pilot').length && <Text accessibilityRole="header" size={18} weight="600" style={{marginTop:10}}>Pilot / Student</Text>}
          {sectionFields('pilot').sort((a,b)=>{const order=['pilot_name','pilot_grade','pilot_certificate','pilot_email','aircraft_model'];return (order.includes(a.name)?order.indexOf(a.name):99)-(order.includes(b.name)?order.indexOf(b.name):99);}).map(renderField)}
          {sectionFields('training').filter(field=>field.name!=='completed_date').map(renderField)}
        </View>
        <View style={{flex:wide?1:undefined,minWidth:0}}>
          {!!sectionFields('instructor').length && <Text accessibilityRole="header" size={18} weight="600" style={{marginTop:10}}>{schema.instructor_heading || 'Instructor'}</Text>}
          {sectionFields('details').map(renderField)}
          {sectionFields('instructor').map(renderField)}
        </View>
      </View>}
      {!!preview?.errors?.__all__ && <Text color={colors.danger}>{preview.errors.__all__.map(item=>item.message).join(' ')}</Text>}
      {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite" style={{marginTop:10}}>{message}</Text>}
      {!!message && schema && <PlatformActionButton title="Retry Validation" variant="text" onPress={()=>setRetry(value=>value+1)} />}
      {issuing && schema?.instructor_features_enabled && <View style={{marginTop:10}}>
        <Text weight="600" style={{marginBottom:4}}>Signing Method</Text>
        <View style={{flexDirection:'row',gap:12,flexWrap:'wrap'}}>{[['account','Sign On This Device'],['email','Send a Signing Link']].map(([key,label])=><Checkbox key={key} role="radio" label={label} multiline disabled={busy} isChecked={signingMethod===key} onPress={()=>setSigningMethod(key)} />)}</View>
      </View>}
      {formal && schema && signingMethod==='email' && <Text size={13} color={colors.muted} style={{marginTop:10}}>The Instructor Receives a Private Link to Review and Sign. The Link Expires in 24 Hours.</Text>}
      {schema && <View style={{marginTop:10,borderTopWidth:1,borderTopColor:colors.border,paddingTop:8}}>
        <Text weight="600">{kind==='GND'?'Ground Training Preview':formal?'Endorsement Preview':'Lesson Preview'}</Text>
        <Text style={{marginTop:8}}>{preview?.preview_body || schema.preview_body}</Text>
        <Text size={13} color={colors.muted} style={{marginTop:8}}>{preview?.preview_credentials || schema.preview_credentials}</Text>
      </View>}
    </ScrollableFormCard>
  </FormKeyboardAvoidingView>;
}
