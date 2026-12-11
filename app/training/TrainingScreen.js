import {trainingRecordTitle} from '../lessons/trainingRecordTitle.mjs';
import CertificateProgress from './CertificateProgress';
import GroundTraining from './GroundTraining';
import OfflineSigningRequests from './OfflineSigningRequests';
import OfflineLessonRequests from '../lessons/OfflineLessonRequests';
import React,{useEffect,useState} from 'react';
import {Pressable,RefreshControl,View,DeviceEventEmitter} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import PreviousLessonSignoffs from '../lessons/PreviousLessonSignoffs';
import ScrollView from './TrainingScrollView';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import PrimaryActionButton from '../components/PrimaryActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {formatDate} from '../formatting/dates.mjs';
import {lessonApi} from '../lessons/lessonApi';
import {lessonError} from '../lessons/lessonWorkflow.mjs';
import TrainingTabs from './TrainingTabs';
import EndorsementTitle from './EndorsementTitle';
import PendingEndorsement from './PendingEndorsement';
import InstructorRecords from './InstructorRecords';
import useLiveTrainingList from './useLiveTrainingList';

const tabs=[['endorsements','Endorsements Received'],['lessons','Flight Training','Flight Lessons Received'],['ground','Ground Training','Ground Training Received'],['certificates','Progress','Certificate Progress']];
export default function TrainingScreen({navigation,route}) {
  const {colors}=useAppTheme();
  const instructorDestination=!!route.params?.instructorDestination;
  const focused=useIsFocused();
  const [tab,setTab]=useState(instructorDestination?'instructor':'endorsements'),[page,setPage]=useState(1);
  const [retry,setRetry]=useState(0);
  const [instructorSection,setInstructorSection]=useState('endorsements');
  useEffect(()=>{
    if(!focused)return;
    const event=DeviceEventEmitter.addListener('training-updated',()=>setRetry(value=>value+1));
    return()=>event.remove();
  },[focused]);
  const [instructorEnabled,setInstructorEnabled]=useState(false);
  useEffect(()=>{
    if(!focused)return;
    let active=true;
    (async()=>{const client=await lessonApi(),result=await client.instructorAvailability();
      if(active && await client.current()){setInstructorEnabled(result.enabled);if(!result.enabled && !instructorDestination)setTab(current=>current==='instructor'?'endorsements':current);}})()
      .catch(()=>{if(active)setInstructorEnabled(false);});
    return()=>{active=false;};
  },[focused,retry,instructorDestination]);
  useEffect(()=>{
    const target=route.params?.activeTab;
    if(target && (target==='instructor')!==instructorDestination && (target!=='instructor' || instructorEnabled)){
      navigation.setParams({activeTab:undefined,focusGround:undefined,instructorSection:undefined,invitationSent:undefined});
      navigation.getParent()?.navigate(target==='instructor'?'Instructor Records':'Training',{screen:'TrainingHome',params:{activeTab:target,instructorSection:route.params?.focusGround?'ground':route.params?.instructorSection || 'endorsements'}});
      return;
    }
    if(target && (target!=='instructor' || instructorEnabled)){
      if(route.params?.focusGround)setInstructorSection('ground');
      else if(['endorsements','lessons','ground'].includes(route.params?.instructorSection))setInstructorSection(route.params.instructorSection);
      setTab(target);setPage(1);setRetry(value=>value+1);
      navigation.setParams({activeTab:undefined,focusGround:undefined,instructorSection:undefined,invitationSent:undefined});
    }
  },[route.params?.activeTab,route.params?.focusGround,route.params?.instructorSection,instructorEnabled,instructorDestination,navigation]);
  const section=tab==='endorsements'?'received_endorsements':tab==='lessons'?'received_lessons':tab==='instructor' && instructorSection==='endorsements'?'issued_endorsements':null;
  const {data,error:message,loading:busy}=useLiveTrainingList({section,page,refreshToken:retry,enabled:!!section && (!instructorDestination || instructorEnabled),
    load:(client,signal)=>client.training(tab,page,signal),
    errorMessage:error=>tab==='instructor'?(error.response?.data?.detail || 'Could Not Load Instructor Records. Retry When Connected.'):lessonError(error)});
  useEffect(()=>{
    if(data && tab==='instructor' && !data.enabled){setInstructorEnabled(false);if(!instructorDestination)setTab('endorsements');setPage(1);}
  },[data,tab,instructorDestination]);
  const openLesson=row=>row.flight_id && row.is_current!==false
    ? navigation.navigate('LessonDetails',{localId:`server:${row.flight_id}`,flightId:row.flight_id})
    : navigation.navigate('LessonRecord',{id:row.id});
  const lessonRow=row=><Card key={`lesson-${row.id}`} style={{marginBottom:8}}>
    <Pressable accessibilityRole="button" onPress={()=>openLesson(row)}>
      <Text weight="600">{trainingRecordTitle(row)}</Text>
      <Text>{row.date}</Text><Text color={colors.muted}>{row.status}</Text>
    </Pressable>
    <PreviousLessonSignoffs lessons={row.previous_lessons} renderLesson={lessonRow} />
  </Card>;
  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}
    refreshControl={<RefreshControl refreshing={busy} onRefresh={()=>setRetry(value=>value+1)} />}>
    {!instructorDestination && <PrimaryActionButton title="New Endorsement" onPress={()=>navigation.navigate('EndorsementChoices')} />}
    {!instructorDestination && <TrainingTabs tabs={tabs} value={tab} label="Training Sections" onChange={key=>{setTab(key);setPage(1);}} />}
    {instructorDestination && !instructorEnabled && <Card><Text>Enable Instructor Features in Settings to View Instructor Records.</Text></Card>}
    <OfflineSigningRequests navigation={navigation} />
    {(tab==='lessons' || (tab==='instructor' && instructorEnabled && instructorSection==='lessons')) && <OfflineLessonRequests navigation={navigation} issued={tab==='instructor'} />}
    {tab==='certificates'?<CertificateProgress refreshToken={retry} navigation={navigation} />:tab==='ground'?<GroundTraining refreshToken={retry} navigation={navigation} />:<>
      {!!message && <Card><Text color={colors.danger}>{message}</Text><PlatformActionButton title="Retry" onPress={()=>setRetry(value=>value+1)} /></Card>}
      {['endorsements','lessons'].includes(tab) && !data && !message && <Card><Text>Loading…</Text></Card>}
      {tab==='instructor' && instructorEnabled && <InstructorRecords data={data} refreshToken={retry} navigation={navigation} section={instructorSection} onSectionChange={setInstructorSection} onRefresh={()=>setRetry(value=>value+1)} />}
      {data && tab==='lessons' && <>
        {data.invitations.map(row=><Pressable key={`invitation-${row.id}`} accessibilityRole="button" disabled={!row.flight_id} accessibilityState={{disabled:!row.flight_id}} onPress={()=>openLesson(row)}>
          <Card style={{marginBottom:8}}><Text weight="600">{trainingRecordTitle(row)} · {row.date}</Text><Text color={colors.muted}>{row.status}</Text></Card>
        </Pressable>)}
        {data.lessons.map(lessonRow)}
        {!data.lessons.length && !data.invitations.length && <Card><Text>No Lesson Sign-offs Yet.</Text></Card>}
      </>}
      {data && tab==='endorsements' && <>
        {data.invitations.map(row=><PendingEndorsement key={`invitation-${row.id}`} row={row} navigation={navigation} onRefresh={()=>setRetry(value=>value+1)} />)}
        {data.endorsements.map(row=><Pressable key={row.id} accessibilityRole="button" disabled={!row.can_open}
          accessibilityState={{disabled:!row.can_open}} onPress={()=>navigation.navigate('EndorsementRecord',{record:row})}>
          <Card style={{marginBottom:8}}><EndorsementTitle color={row.status==='rescinded'?colors.danger:row.status==='signed'?colors.heading:colors.muted}>{row.kind_label}</EndorsementTitle>
            <Text color={colors.muted}>{formatDate(row.completed_date)} · {row.status_label}</Text></Card>
        </Pressable>)}
        {!data.endorsements.length && !data.invitations.length && <Card><Text>No Endorsements Yet.</Text></Card>}
      </>}
      {data?.pages>1 && (tab!=='instructor' || instructorSection==='endorsements') && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <PlatformActionButton title="Previous" variant="text" disabled={page<=1 || busy} onPress={()=>setPage(value=>value-1)} />
        <Text>{data.page} / {data.pages}</Text>
        <PlatformActionButton title="Next" variant="text" disabled={page>=data.pages || busy} onPress={()=>setPage(value=>value+1)} />
      </View>}
    </>}
  </ScrollView>;
}
