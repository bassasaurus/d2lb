import React, {useEffect, useRef, useState} from 'react';
import {Alert, View, Platform} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {usePreventRemove} from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import MonthYearPicker from '../components/MonthYearPicker';
import Text from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import PrimaryActionButton from '../components/PrimaryActionButton';
import PlatformActionButton from '../components/PlatformActionButton';
import FormKeyboardAvoidingView from '../components/FormKeyboardAvoidingView';
import ScrollableFormCard from '../components/ScrollableFormCard';
import {useAppTheme} from '../theme/ThemeProvider';
import {flightScope} from '../storage/flights';
import {session} from '../auth/session';
import api from '../api/axiosConfig';
import {RESPONSIBILITY} from './capture.mjs';
import {catalogURL, invitationURL, selectKind, applyFieldRules, catalogRequest, readableErrors} from './catalog.mjs';
import EndorsementChoice from './EndorsementChoice';
import {formatDate} from '../formatting/dates.mjs';

export default function EndorsementScreen({route,navigation}) {
  const flight=route.params?.item;
  const {colors}=useAppTheme();
  const [schema,setSchema]=useState(null), [values,setValues]=useState({}), [review,setReview]=useState(null);
  const [saving,setSaving]=useState(false), [error,setError]=useState(''), [saved,setSaved]=useState(false), [dateField,setDateField]=useState(null);
  const dirty=useRef(false), busy=useRef(false), revision=useRef(0), submission=useRef(Crypto.randomUUID());
  const entry=schema?.catalog.find(row=>row.kind===values.kind);
  usePreventRemove(dirty.current && !saved,({data})=>Alert.alert('Leave endorsement?','Unsaved changes will be discarded.',[
    {text:'Keep editing',style:'cancel'},{text:'Discard',style:'destructive',onPress:()=>navigation.dispatch(data.action)}]));
  useEffect(()=>{if(saved)navigation.goBack();},[saved,navigation]);
  useEffect(()=>{
    let active=true;
    if(flight && !flight.id){setError('Sync this flight before requesting an endorsement.');return;}
    (async()=>{
      const scope=await flightScope(), token=await session.getToken();
      const response=await api.get(catalogURL(flight),{pinnedToken:token});
      if(!active || await flightScope()!==scope)return;
      const data=response.data;
      setSchema(data);
      setValues(selectKind({...data.initial, completed_date:flight?.date || '', instructor_date_type:'RE', instructor_end_date:''},data.catalog.find(row=>row.kind===data.initial.kind) || data.catalog[0]));
    })().catch(()=>{if(active)setError('Connect to load endorsement forms.');});
    return()=>{active=false;};
  },[flight?.id]);
  useEffect(()=>{
    if(!schema)return;
    let active=true;
    const timer=setTimeout(async()=>{
      try {
        const scope=await flightScope(), token=await session.getToken();
        const response=await api.post('/api/mobile/endorsements/catalog/',catalogRequest(values,flight,submission.current),{pinnedToken:token});
        if(active && await flightScope()===scope)setReview(response.data);
      } catch {if(active)setReview({valid:false,body:'Connect to review the endorsement. Your entries are still here.'});}
    },350);
    return()=>{active=false;clearTimeout(timer);};
  },[values,schema,flight]);
  const change=(key,value)=>{dirty.current=true;revision.current++;setReview(null);setError('');setValues(old=>applyFieldRules({...old,[key]:value},entry,old));};
  const chooseKind=kind=>{dirty.current=true;revision.current++;setReview(null);setValues(old=>selectKind(old,schema.catalog.find(row=>row.kind===kind)));};
  const save=async()=>{
    if(busy.current || !review?.valid)return;
    busy.current=true;setSaving(true);setError('');
    const ticket=revision.current;
    try {
      const scope=await flightScope(), token=await session.getToken();
      await api.post(invitationURL(flight),catalogRequest(values,flight,submission.current),{pinnedToken:token});
      if(await flightScope()!==scope || ticket!==revision.current)return;
      dirty.current=false;setSaved(true);
      Alert.alert('Invitation Sent','The instructor can review and sign on their own device. PDF copies will be emailed to both parties.');
    } catch(failure) {setError(failure.response?.data?.detail || readableErrors(failure.response?.data) || 'Connect to send the invitation. Your entries are still here.');}
    finally {busy.current=false;setSaving(false);}
  };
  const input=(name,label,{required=true,readonly=false,...props}={})=><View key={name} style={{marginBottom:12}}>
    <AppTextInput accessibilityLabel={label} placeholder={label} value={String(values[name] || '')} editable={!saving && !readonly}
      isValid={!required || !!values[name] && !review?.errors?.[name]} autoCorrect={false} onChangeText={value=>change(name,value)} {...props} />
    {!!review?.errors?.[name] && <Text color={colors.danger} size={12}>{review.errors[name].map(item=>item.message).join(' ')}</Text>}
  </View>;
  const date=(name,label)=><View key={name} style={{marginBottom:12}}>
    <Text size={14} color={colors.muted}>{label}</Text>
    <PlatformActionButton title={values[name]?formatDate(values[name]):'Select Date'} variant="text" disabled={saving} onPress={()=>setDateField(name)} />
    {dateField===name && <>
      <DateTimePicker mode="date" display={Platform.OS==='ios'?'inline':'default'} value={values[name]?new Date(`${values[name]}T12:00:00`):new Date()} onChange={(event,chosen)=>{
        if(Platform.OS!=='ios')setDateField(null);
        if(chosen && event.type!=='dismissed')change(name,`${chosen.getFullYear()}-${String(chosen.getMonth()+1).padStart(2,'0')}-${String(chosen.getDate()).padStart(2,'0')}`);
      }} />
      {Platform.OS==='ios' && <PlatformActionButton title="Done" variant="text" onPress={()=>setDateField(null)} />}
    </>}
  </View>;
  const visibleField=field=>!field.hidden && (!field.visible_when || field.visible_when.values.includes(values[field.visible_when.field]));
  const catalogField=field=>field.type==='choice' ? <EndorsementChoice key={field.name} label={field.label} value={values[field.name]} options={field.choices} onChange={value=>change(field.name,value)} disabled={saving} />
    : field.type==='date' ? date(field.name,field.label) : input(field.name,field.label,{required:field.required || field.required_when_visible,keyboardType:field.type==='integer'?'number-pad':field.type==='decimal'?'decimal-pad':'default',multiline:field.type==='textarea',maxLength:field.max_length || 1000});
  return <FormKeyboardAvoidingView style={{flex:1,backgroundColor:colors.background}}><ScrollableFormCard footer={<PrimaryActionButton title={saving?'Sending…':'Email Instructor to Sign'} disabled={saving || !review?.valid || !!flight && !flight.id} onPress={save} />}>
    <Text size={20} weight="600">{entry?.label || (flight?'Lesson Details':'Add Endorsement')}</Text>
    {flight && <Text color={colors.muted}>Flight index {flight.id || 'assigned after sync'} · {formatDate(flight.date)}</Text>}
    {flight && !flight.id ? <Text color={colors.warning}>Sync this flight before requesting an endorsement.</Text> : null}
    {schema && <>
      {!flight && <EndorsementChoice label="Endorsement" value={values.kind} options={schema.catalog.map(row=>[row.kind,row.navigation_label || row.label,row.group,row.faa_designator])} groupLabels={schema.groups} onChange={chooseKind} disabled={saving} />}
      <Text size={12} color={colors.muted}>{entry.faa_designator}</Text>
      <Text size={12} color={colors.muted}>{entry.reference} · {entry.guidance}</Text>
      {date('completed_date',entry.date_label)}
      {!!review?.authorization_preview && <Text style={{marginBottom:12}}>{review.authorization_preview.text}</Text>}
      {entry.needs_aircraft && input('aircraft_model',entry.aircraft_label,{readonly:!!flight})}
      {['BFR','IPC'].includes(values.kind) && <EndorsementChoice label="Training Platform" value={values.platform} options={['aircraft','FFS','FTD'].map(value=>[value,value==='aircraft'?'Aircraft':value])} onChange={value=>change('platform',value)} disabled={saving} />}
      {values.kind==='IPC' && <EndorsementChoice label="IPC Category" value={values.category} options={[["A","Airplane"],["R","Helicopter"]]} onChange={value=>change('category',value)} disabled={saving} />}
      {entry.fields.filter(field=>field.name!=='issuer_role' && field.placement!=='issuer' && visibleField(field)).map(catalogField)}
      <Text size={18} weight="600">Pilot / Student</Text>
      {input('pilot_name','Pilot Name')}
      {entry.shows_pilot_grade && <EndorsementChoice label="Pilot Certificate Grade (Optional)" value={values.pilot_grade} options={entry.pilot_grade_choices} onChange={value=>change('pilot_grade',value)} disabled={saving} />}
      {input('pilot_certificate',entry.pilot_certificate_label,{maxLength:40,required:entry.needs_pilot_certificate})}
      {input('pilot_email','Pilot Email',{keyboardType:'email-address',autoCapitalize:'none'})}
      <Text size={18} weight="600">{entry.signer_section_label}</Text><Text size={12} color={colors.muted}>{entry.issuer_label}</Text>
      {input('instructor_name',entry.signer_name_label)}
      {input('instructor_certificate',entry.signer_certificate_label,{maxLength:40,required:!(entry.signer_certificate_optional_for || []).includes(values.issuer_role)})}
      {entry.fields.filter(field=>(field.name==='issuer_role' || field.placement==='issuer') && visibleField(field)).map(catalogField)}
      {(entry.needs_instructor_date || entry.show_optional_signer_date || values.issuer_role==='flight_instructor') && <>
        <EndorsementChoice label="Instructor Date" value={values.instructor_date_type} options={[["RE","Recent Experience End Date"],["Exp.","Certificate Expiration Date"]]} onChange={value=>change('instructor_date_type',value)} disabled={saving} />
        <MonthYearPicker value={values.instructor_end_date} disabled={saving} onChange={value=>change('instructor_end_date',value)} />
      </>}
      {input('instructor_email',entry.signer_email_label,{keyboardType:'email-address',autoCapitalize:'none'})}
      <Text size={18} weight="600" style={{marginTop:16}}>Review Endorsement</Text>
      <Text style={{marginVertical:12}}>{review?.body || 'Complete the required details to review the endorsement.'}</Text>
      {!!review && !review.valid && <Text color={colors.danger}>{readableErrors(review)}</Text>}
    </>}
    <Text size={12} color={colors.muted}>The instructor receives a private, expiring email link to review and sign on their own device. No account is required.</Text>
    <Text size={12} color={colors.muted} style={{marginTop:12}}>{RESPONSIBILITY}</Text>
    {!!error && <Text color={colors.danger} accessibilityLiveRegion="polite">{error}</Text>}
  </ScrollableFormCard></FormKeyboardAvoidingView>;
}
