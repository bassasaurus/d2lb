import React,{useRef,useState} from 'react';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from '../lessons/lessonApi';
import {flightStore} from '../storage/flights';
import EndorsementTitle from './EndorsementTitle';

export default function PendingEndorsement({row,navigation,issuing=false,onRefresh}) {
  const {colors}=useAppTheme();const working=useRef(false);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const resend=async()=>{
    if(working.current)return;working.current=true;setBusy(true);setMessage('');
    try{const client=await lessonApi();await client.resend(row.id);if(await client.current()){setMessage('Invitation Resent.');onRefresh();}}
    catch(error){setMessage(error.response?.data?.detail || 'Not Sent. Check Your Connection and Retry.');}
    finally{working.current=false;setBusy(false);}
  };
  const edit=async()=>{
    if(row.kind!=='LES' || !issuing){
      navigation.navigate(row.kind==='LES'?'LessonForm':'EndorsementForm',{
        kind:row.kind==='LES'?undefined:row.kind,flightId:row.flight_id,issuing,context:{edit_invitation_id:row.id}});
      return;
    }
    if(working.current)return;working.current=true;setBusy(true);setMessage('');
    try{
      const client=await lessonApi(),store=await flightStore();
      const flight=(await store.list(client.scope)).find(item=>item.id===row.flight_id) || await client.progressFlight(row.flight_id);
      if(await client.current())navigation.navigate('OfflineLesson',{localId:flight.local_id,editInvitationId:row.id});
    }catch{setMessage('Could Not Open Lesson Details. Please Try Again.');}
    finally{working.current=false;setBusy(false);}
  };
  return <Card style={{marginBottom:8}}>
    <EndorsementTitle>{row.kind_label}</EndorsementTitle>
    {issuing && <Text>{row.pilot_name}</Text>}
    <Text color={colors.muted}>{row.status}</Text>
    {!!row.correction_reason && <Text style={{marginVertical:8}}>{row.correction_reason}</Text>}
    {row.can_edit && <PlatformActionButton title={row.kind==='GND'?'Edit Ground Training':row.kind==='LES'?'Edit Flight Lesson':'Edit Endorsement'} disabled={busy} onPress={edit} />}
    {row.can_resend && <PlatformActionButton title={busy?'Sending…':'Resend Invitation'} variant="text" disabled={busy} onPress={resend} />}
    {row.can_sign_here && <PlatformActionButton title="Sign On This Device" disabled={busy} onPress={()=>navigation.navigate('InstructorSign',{id:row.id,returnTab:issuing?'instructor':'ground',returnSection:row.kind==='GND'?'ground':row.kind==='LES'?'lessons':'endorsements'})} />}
    {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
  </Card>;
}
