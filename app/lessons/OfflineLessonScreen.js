import React,{useEffect,useRef,useState} from 'react';
import {DeviceEventEmitter,View} from 'react-native';
import {useAppTheme} from '../theme/ThemeProvider';
import FormKeyboardAvoidingView from '../components/FormKeyboardAvoidingView';
import ScrollableFormCard from '../components/ScrollableFormCard';
import AppText from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import Checkbox from '../components/Checkbox';
import PlatformActionButton from '../components/PlatformActionButton';
import {flightStore} from '../storage/flights';
import {offlineLessons,lessonQueued,syncOfflineLessons} from './offlineLessons';
import NetInfo from '@react-native-community/netinfo';
import {canAttemptApiSync} from '../api/autoSync.mjs';
import api from '../api/axiosConfig';
import syncFlightData from '../api/syncFlightData';
import {formatDate} from '../formatting/dates.mjs';
import {lessonRoleValues} from './lessonWorkflow.mjs';
import {offlineLessonKey} from './offlineLessonQueue.mjs';

export default function OfflineLessonScreen({route,navigation}){
  const {colors}=useAppTheme(),localId=route.params.localId,editId=route.params.editInvitationId;
  const key=offlineLessonKey(localId,editId),context=editId?{edit_invitation_id:editId}:{};
  const [flight,setFlight]=useState(null),[values,setValues]=useState(null),[issuing,setIssuing]=useState(false);
  const [instructorEnabled,setInstructorEnabled]=useState(false),[row,setRow]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [missingFlight,setMissingFlight]=useState(false);
  const service=useRef(null),working=useRef(false),live=useRef(false),dirty=useRef(false);
  const roleDrafts=useRef({});
  useEffect(()=>{
    live.current=true;
    (async()=>{
      const api=await offlineLessons(),store=await flightStore();
      const record=(await store.list(api.client.scope)).find(item=>item.local_id===localId);
      const saved=await api.store.get(key),availability=(await store.reference(api.client.scope,'instructor-availability'))[0];
      if(!record && !saved)throw new Error('Reopen Lesson Details to Review This Flight.');
      if(record?.has_signed_lesson || (record?.lesson_signature_pending && !editId))throw new Error('Reopen Lesson Details to Review This Flight.');
      let editSchema;
      if(editId && !saved)editSchema=await api.client.form(record?.id || saved?.flight.id,{edit_invitation_id:editId});
      if(!live.current || !await api.client.current())return;
      service.current=api;setFlight(record || saved.flight);setMissingFlight(!record);setRow(saved);setInstructorEnabled(availability?.enabled===true);
      setIssuing(saved?.issuing ?? editSchema?.issuing_instructor ?? false);
      setValues(saved?.fields || (editSchema?Object.fromEntries(editSchema.fields.map(field=>[field.name,String(field.value ?? '')])):{detail_1:'',instructor_email:'',pilot_name:'',pilot_email:''}));
      try{
        const fresh=await api.client.instructorAvailability();
        if(live.current && await api.client.current())setInstructorEnabled(fresh.enabled===true);
      }catch{/* Offline entry uses only this account's last confirmed setting. */}
    })().catch(error=>{if(live.current)setMessage(error.message || 'Could Not Open Saved Lesson Details.');});
    const settings=DeviceEventEmitter.addListener('instructor-settings-updated',async()=>{
      const active=service.current;if(!active)return;
      try{
        const cached=(await (await flightStore()).reference(active.client.scope,'instructor-availability'))[0];
        if(live.current && await active.client.current())setInstructorEnabled(cached?.enabled===true);
      }catch{if(live.current)setInstructorEnabled(false);}
    });
    return()=>{live.current=false;settings.remove();};
  },[key,localId,editId]);
  const locked=missingFlight || (row && !['draft','review'].includes(row.state)) || !!row?.request;
  useEffect(()=>{
    if(!values || !flight || !service.current || locked || !dirty.current)return;
    dirty.current=false;
    let active=true;
    const {store,client}=service.current;
    (async()=>{
      if(!await client.current())return;
      const saved=await store.save(key,flight,values,issuing,editId?{edit_invitation_id:editId}:{});
      if(active && live.current){setRow(saved);setMessage('Draft Saved on This Device');}
    })().catch(()=>{if(active && live.current)setMessage('Could Not Save These Changes. Keep This Screen Open and Retry.');});
    return()=>{active=false;};
  },[key,flight,values,issuing,locked,editId]);
  const queue=async()=>{
    if(working.current || !service.current || !flight || !values || locked || (issuing && !instructorEnabled))return;
    working.current=true;setBusy(true);
    try{
      const {store,client}=service.current;if(!await client.current())throw new Error('Account Changed.');
      await store.save(key,flight,values,issuing,context);await store.enqueue(key);
      lessonQueued();
      if(issuing && canAttemptApiSync(await NetInfo.fetch(),api.defaults.baseURL)){
        try{await syncFlightData();await syncOfflineLessons();}
        catch{/* The durable lesson remains queued if the connection fails. */}
        const saved=await store.get(key);
        if(live.current && await client.current() && saved?.state==='sent' && saved.signing_method==='account'){
          navigation.popTo('LessonDetails',{localId});
          navigation.navigate('Training',{screen:'InstructorSign',params:{id:saved.invitation_id,returnTab:'instructor',returnSection:'lessons'}});
          return;
        }
      }
      if(live.current && await client.current())navigation.popTo('LessonDetails',{localId});
    }catch(error){if(live.current)setMessage(error.message || 'Could Not Queue the Request. Your Details Are Still Here.');}
    finally{working.current=false;if(live.current)setBusy(false);}
  };
  const switchRole=()=>{
    if(!instructorEnabled || locked || busy || editId)return;
    roleDrafts.current[String(issuing)]={pilot_name:values.pilot_name,pilot_email:values.pilot_email};
    dirty.current=true;setValues(lessonRoleValues(values,!issuing,roleDrafts.current));setIssuing(value=>!value);
  };
  const input=(name,label,multiline=false)=><View style={{marginTop:10}}><AppText weight="600" style={{marginBottom:4}}>{label}</AppText>
    <AppTextInput testID={`offline-lesson-${name}`} accessibilityLabel={label} value={values[name] || ''} editable={!locked && !busy}
      isValid={!row?.errors?.[name]?.length && Boolean(values[name]?.trim())}
      onChangeText={text=>{dirty.current=true;setValues(old=>({...old,[name]:text}));}} autoCapitalize={name.includes('email')?'none':'sentences'} autoCorrect={!name.includes('email')}
      keyboardType={name.includes('email')?'email-address':'default'} multiline={multiline}
      style={multiline?{minHeight:120,textAlignVertical:'top',paddingTop:10}:undefined} />
    {!!row?.errors?.[name] && <AppText size={13} color={colors.danger}>{row.errors[name].map(item=>item.message).join(' ')}</AppText>}
  </View>;
  return <FormKeyboardAvoidingView style={{flex:1,backgroundColor:colors.background}}>
    <ScrollableFormCard footer={<PlatformActionButton title={busy?'Saving…':issuing?'Sign On This Device':'Queue Request to Instructor'} onPress={queue}
      disabled={busy || !values?.detail_1?.trim() || locked || (issuing && !instructorEnabled) || !(issuing?values?.pilot_name?.trim() && values?.pilot_email?.trim():values?.instructor_email?.trim())} />}>
      <AppText size={20} weight="600">Lesson Details</AppText>
      {flight && <><AppText>{flight.logbook_number?`Index ${flight.logbook_number} · `:''}{formatDate(flight.date)} · {flight.aircraft_type}</AppText><AppText>{flight.route}</AppText></>}
      <AppText color={colors.muted} style={{marginTop:8}}>Saved as Encrypted Data on This Device. Signing Requests Send After Reconnection.</AppText>
      {values && <>
        {instructorEnabled && <Checkbox label="I Am the Issuing Instructor" isChecked={issuing} disabled={busy || locked || !!editId} onPress={switchRole} />}
        <AppText weight="600" style={{marginTop:8}}>{issuing?'You’re the Instructor — Issuing a Lesson':'You’re the Student — Requesting a Signature'}</AppText>
        {issuing && !instructorEnabled && <AppText color={colors.danger} style={{marginTop:8}}>Enable Instructor Features in Settings Before Sending This Instructor-Issued Draft.</AppText>}
        {issuing?<>
          <AppText color={colors.muted} style={{marginTop:4}}>Enter the Student Who Received Your Training.</AppText>
          <AppText size={13} color={colors.muted} style={{marginTop:4}}>Sign Here After Validation. If Offline, Your Lesson Waits for Sync Before Signing.</AppText>
          {input('pilot_name','Student Name')}{input('pilot_email','Student Email')}
          <AppText size={13} color={colors.muted} style={{marginTop:4}}>The Student Receives the Lesson After You Sign.</AppText>
          <AppText color={colors.muted} style={{marginTop:8}}>Your Saved Instructor Details Will be Supplied by the App</AppText>
        </>:<>
          {input('instructor_email','Instructor Email')}
          <AppText size={13} color={colors.muted} style={{marginTop:4}}>The Signing Link Goes to Your Instructor.</AppText>
        </>}
        {input('detail_1','Lesson Details',true)}
      </>}
      {!!row?.errors?.__all__ && <AppText color={colors.danger} style={{marginTop:8}}>{row.errors.__all__.map(item=>item.message).join(' ')}</AppText>}
      {row?.state==='review' && row.request && !missingFlight && <PlatformActionButton title="Retry Unchanged Request" variant="text" disabled={busy} onPress={async()=>{
        if(working.current || !service.current)return;working.current=true;setBusy(true);
        try{const {store,client}=service.current;if(!await client.current())return;const saved=await store.enqueue(key);lessonQueued();if(live.current)setRow(saved);}
        catch{if(live.current)setMessage('Could Not Queue This Retry. Please Try Again.');}
        finally{working.current=false;if(live.current)setBusy(false);}
      }} />}
      <AppText accessibilityLiveRegion="polite" style={{marginTop:10}} color={row?.state==='review'?colors.danger:colors.muted}>{message || row?.message}</AppText>
    </ScrollableFormCard>
  </FormKeyboardAvoidingView>;
}
