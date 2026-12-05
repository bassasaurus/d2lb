import {trainingRecordTitle} from './trainingRecordTitle.mjs';
import React,{useCallback,useRef,useState} from 'react';
import { Image } from 'react-native';
import * as Sentry from '@sentry/react-native';
import EndorsementTitle from '../training/EndorsementTitle';
import PreviousLessonSignoffs from './PreviousLessonSignoffs';
import { useFocusEffect } from '@react-navigation/native';
import ScrollView from '../training/TrainingScrollView';
import Card from '../components/Card';
import RecordIssue from '../components/RecordIssue';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { flightStore,flightScope } from '../storage/flights';
import syncFlightData from '../api/syncFlightData';
import useFlightLessonStatus from '../api/useFlightLessonStatus';
import { lessonApi } from './lessonApi';
import { lessonFlightReady,lessonError } from './lessonWorkflow.mjs';

export default function LessonDetailsScreen({route,navigation}) {
  const {colors}=useAppTheme();
  const [flight,setFlight]=useState(null),[data,setData]=useState(null),[message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const feedbackTimer=useRef(null);
  const apiRef=useRef(null),active=useRef(false),working=useRef(false),reload=useRef(null);
  const localId=route.params.localId;
  const serverFlightId=route.params.flightId;
  const startNew=route.params.startNew === true;
  useFocusEffect(useCallback(()=>{
    active.current=true;
    let live=true, loading=false;
    setData(null);setFlight(null);
    let autoSyncAttempted=false;
    const load=async(sync=false)=>{
      if (loading || working.current) return;
      loading=true;setBusy(true);setMessage('');
      try {
        const client=await lessonApi();if(!live)return;apiRef.current=client;
        const store=await flightStore();
        let record=(await store.list(client.scope)).find(item=>item.local_id===localId || (serverFlightId && item.id===serverFlightId));
        if(!record && Number.isSafeInteger(serverFlightId) && serverFlightId>0)record={id:serverFlightId,sync_state:'synced',local_id:localId};
        if (!lessonFlightReady(record) && (sync || !autoSyncAttempted)) {
          autoSyncAttempted=true;
          try {await syncFlightData();} catch {/* The saved flight stays on the device. */}
          if (!live || !await client.current()) return;
          record=(await store.list(await flightScope())).find(item=>item.local_id===localId);
        }
        if (!live || !await client.current()) return;
        setFlight(record || null);
        if (!lessonFlightReady(record)) {setData(null);return;}
        const snapshot=await client.load(record.id);
        if (live && await client.current()) {
          setData(snapshot);setMessage('');
          if(startNew && snapshot.can_add){
            navigation.setParams({startNew:false});
            navigation.navigate('LessonForm',{flightId:record.id,localId,context:{}});
          }
        }
      } catch(error) {if(live)setMessage(lessonError(error));}
      finally {loading=false;if(live)setBusy(false);}
    };
    reload.current=load;load();
    return()=>{clearTimeout(feedbackTimer.current);live=false;active.current=false;reload.current=null;apiRef.current=null;};
  },[localId,serverFlightId,startNew,navigation]));
  useFlightLessonStatus({flightId:flight?.id,enabled:lessonFlightReady(flight),onChange:()=>reload.current?.()});
  const edit=context=>navigation.navigate('LessonForm',{flightId:flight.id,localId,context});
  const resend=async id=>{
    if(working.current || !apiRef.current)return;
    working.current=true;setBusy(true);setMessage('');
    let sent=false;
    try{await apiRef.current.resend(id);sent=true;}
    catch(error){if(active.current)setMessage(lessonError(error));}
    finally{working.current=false;if(active.current){
      setBusy(false);
      if(sent){await reload.current?.();if(active.current){setMessage('Invitation Resent.');
        clearTimeout(feedbackTimer.current);feedbackTimer.current=setTimeout(()=>{if(active.current)setMessage('');},750);}}
    }}
  };
  const renderLesson=item=><Card key={item.id} style={{marginBottom:12}}>
        <EndorsementTitle>{trainingRecordTitle(item)}</EndorsementTitle><Text color={colors.muted}>{item.status}</Text>
        <Text style={{marginVertical:10}}>{item.body}</Text><Text>{item.credentials}</Text>
        <Sentry.Mask><Image source={{uri:item.signature}} accessibilityLabel="Instructor Signature" resizeMode="contain" style={{height:85,width:'100%',marginVertical:8,tintColor:colors.text}} /></Sentry.Mask>
        <Text size={12} color={colors.muted}>Signed {item.signed_at}</Text>
        {!!item.correction_reason && <Text style={{marginTop:8}}>{item.correction_reason}</Text>}
        {item.can_replace && <PlatformActionButton title="Replace Lesson Details" variant="text" onPress={()=>edit({replace_id:item.id})} />}
        <PreviousLessonSignoffs lessons={item.previous_lessons} renderLesson={renderLesson} />
      </Card>;

  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}>
    {!lessonFlightReady(flight) ? <Card>
      <Text accessibilityRole="header" size={18} weight="600">Lesson Details</Text>
      <Text style={{marginVertical:8}}>Your Flight Is Saved on This Device. Sync It Before Requesting a Lesson Signature.</Text>
      <RecordIssue item={flight || {}} kind="flight" navigation={navigation} />
      <PlatformActionButton title={busy?'Syncing…':'Sync Flight'} disabled={busy} onPress={()=>reload.current?.(true)} />
    </Card> : !data ? <Card><Text>{message || 'Loading Lesson Details…'}</Text></Card> : <>
      <Card style={{marginBottom:12}}><Text size={18} weight="600">Flight {data.flight.index} · {data.flight.date}</Text>
        <Text>{data.flight.aircraft}</Text>
        {data.can_add && <PlatformActionButton title="Add Lesson Details" disabled={busy} onPress={()=>edit({})} />}
      </Card>
      {data.invitations.map(item=><Card key={`invitation-${item.id}`} style={{marginBottom:12}}>
        <EndorsementTitle>Lesson Details</EndorsementTitle><Text color={colors.muted}>{item.status}</Text>
        {!!item.correction_reason && <Text style={{marginTop:8}}>{item.correction_reason}</Text>}
        {item.can_edit && <PlatformActionButton title="Edit Lesson Details" disabled={busy} onPress={()=>edit({edit_invitation_id:item.id})} />}
        {item.can_resend && <PlatformActionButton title="Resend Invitation" variant="text" disabled={busy} onPress={()=>resend(item.id)} />}
      </Card>)}
      {(data.lesson_groups || data.lessons.filter(item=>item.is_current)).map(renderLesson)}
    </>}
    {!!message && (!lessonFlightReady(flight) || !!data) && <Text accessibilityLiveRegion="polite" style={{marginVertical:8}}>{message}</Text>}
    <PlatformActionButton title={busy?'Refreshing…':'Refresh'} variant="text" disabled={busy} onPress={()=>reload.current?.()} />
  </ScrollView>;
}
