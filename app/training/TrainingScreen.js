import CertificateProgress from './CertificateProgress';
import GroundTraining from './GroundTraining';
import OfflineSigningRequests from './OfflineSigningRequests';
import React,{useEffect,useRef,useState} from 'react';
import {Pressable,RefreshControl,View,DeviceEventEmitter,useWindowDimensions} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import PreviousLessonSignoffs from '../lessons/PreviousLessonSignoffs';
import ScrollView from './TrainingScrollView';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {formatDate} from '../formatting/dates.mjs';
import {lessonApi} from '../lessons/lessonApi';
import {lessonError} from '../lessons/lessonWorkflow.mjs';
import {CONTROL_SPACING} from '../theme/layout.mjs';
import EndorsementTitle from './EndorsementTitle';
import PendingEndorsement from './PendingEndorsement';
import InstructorRecords from './InstructorRecords';

const tabs=[['endorsements','Endorsements'],['lessons','Flight Training'],['ground','Ground Training'],['certificates','Certificate Progress']];
export default function TrainingScreen({navigation,route}) {
  const {colors}=useAppTheme();
  const {fontScale}=useWindowDimensions();
  const [tabWidth,setTabWidth]=useState(0);
  const tabColumns=fontScale>1.8?1:tabWidth/fontScale>=600?4:2;
  const focused=useIsFocused();
  const [tab,setTab]=useState('endorsements'),[page,setPage]=useState(1),[loaded,setData]=useState(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(0);
  const generation=useRef(0);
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
      if(active && await client.current()){setInstructorEnabled(result.enabled);if(!result.enabled)setTab(current=>current==='instructor'?'endorsements':current);}})()
      .catch(()=>{if(active)setInstructorEnabled(false);});
    return()=>{active=false;};
  },[focused,retry]);
  useEffect(()=>{
    const target=route.params?.activeTab;
    if(target && (target!=='instructor' || instructorEnabled)){
      setTab(target);setPage(1);navigation.setParams({activeTab:undefined});
    }
  },[route.params?.activeTab,instructorEnabled,navigation]);
  const data=loaded?.tab===tab?loaded:null;
  useEffect(()=>{
    if(!focused || ['certificates','ground'].includes(tab))return;
    let active=true;const version=++generation.current;
    setBusy(true);setMessage('');setData(null);
    (async()=>{
      const client=await lessonApi(),snapshot=await client.training(tab,page);
      if(active && generation.current===version && await client.current()){
        if(tab==='instructor' && !snapshot.enabled){setInstructorEnabled(false);setTab('endorsements');setPage(1);return;}
        setData({...snapshot,tab});
      }
    })().catch(error=>{if(active)setMessage(tab==='instructor'?(error.response?.data?.detail || 'Could Not Load Instructor Records. Retry When Connected.'):lessonError(error));})
      .finally(()=>{if(active)setBusy(false);});
    return()=>{active=false;};
  },[tab,page,retry,focused]);
  const openLesson=row=>row.flight_id && row.is_current!==false
    ? navigation.navigate('LessonDetails',{localId:`server:${row.flight_id}`,flightId:row.flight_id})
    : navigation.navigate('LessonRecord',{id:row.id});
  const lessonRow=row=><Card key={`lesson-${row.id}`} style={{marginBottom:8}}>
    <Pressable accessibilityRole="button" onPress={()=>openLesson(row)}>
      <Text weight="600">Lesson {row.lesson_number} · Index {row.flight_number}</Text>
      <Text>{row.date}</Text><Text color={colors.muted}>{row.status}</Text>
    </Pressable>
    <PreviousLessonSignoffs lessons={row.previous_lessons} renderLesson={lessonRow} />
  </Card>;
  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}
    refreshControl={<RefreshControl refreshing={busy} onRefresh={()=>setRetry(value=>value+1)} />}>
    <View accessibilityRole="tablist" onLayout={event=>setTabWidth(event.nativeEvent.layout.width)} style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginBottom:CONTROL_SPACING}}>
      {[...tabs,...(instructorEnabled?[['instructor','Instructor Records']]:[])].map(([key,label])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:tab===key}}
        onPress={()=>{if(key===tab)return;generation.current+=1;setData(null);setMessage('');setBusy(false);setTab(key);setPage(1);}}
        style={{flexGrow:1,flexShrink:0,width:tabColumns===1?'100%':tabColumns===2?'48%':'23%',minWidth:0,minHeight:48,alignItems:'center',justifyContent:'center',borderWidth:1,borderRadius:4,padding:6,
          borderColor:tab===key?colors.selectedBorder:colors.border,backgroundColor:tab===key?colors.selected:colors.surface}}>
        <Text size={14} weight="600" style={{textAlign:'center'}} color={tab===key?colors.selectedText:colors.text}>{label}</Text>
      </Pressable>)}
    </View>
    <OfflineSigningRequests navigation={navigation} showReady={!data} />
    {tab==='certificates'?<CertificateProgress refreshToken={retry} navigation={navigation} />:tab==='ground'?<GroundTraining refreshToken={retry} navigation={navigation} />:<>
      {!!message && <Card><Text color={colors.danger}>{message}</Text><PlatformActionButton title="Retry" onPress={()=>setRetry(value=>value+1)} /></Card>}
      {!data && !message && <Card><Text>Loading…</Text></Card>}
      {data && tab==='instructor' && data.enabled && <InstructorRecords data={data} navigation={navigation} onRefresh={()=>setRetry(value=>value+1)} />}
      {data && tab==='lessons' && <>
        {data.invitations.map(row=><Pressable key={`invitation-${row.id}`} accessibilityRole="button" onPress={()=>openLesson(row)}>
          <Card style={{marginBottom:8}}><Text weight="600">Index {row.flight_number} · {row.date}</Text><Text color={colors.muted}>{row.status}</Text></Card>
        </Pressable>)}
        {data.lessons.map(lessonRow)}
        {!data.lessons.length && !data.invitations.length && <Card><Text>No Lesson Sign-offs Yet.</Text></Card>}
      </>}
      {data && tab==='endorsements' && <>
        <PlatformActionButton title="New Endorsement" onPress={()=>navigation.navigate('EndorsementChoices')} />
        {data.invitations.map(row=><PendingEndorsement key={`invitation-${row.id}`} row={row} navigation={navigation} onRefresh={()=>setRetry(value=>value+1)} />)}
        {data.endorsements.map(row=><Pressable key={row.id} accessibilityRole="button" disabled={!row.can_open}
          accessibilityState={{disabled:!row.can_open}} onPress={()=>navigation.navigate('EndorsementRecord',{record:row})}>
          <Card style={{marginBottom:8}}><EndorsementTitle color={row.status==='rescinded'?colors.danger:row.status==='signed'?colors.text:colors.muted}>{row.kind_label}</EndorsementTitle>
            <Text color={colors.muted}>{formatDate(row.completed_date)} · {row.status_label}</Text></Card>
        </Pressable>)}
        {!data.endorsements.length && !data.invitations.length && <Card><Text>No Endorsements Yet.</Text></Card>}
      </>}
      {data?.pages>1 && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <PlatformActionButton title="Previous" variant="text" disabled={page<=1 || busy} onPress={()=>setPage(value=>value-1)} />
        <Text>{data.page} / {data.pages}</Text>
        <PlatformActionButton title="Next" variant="text" disabled={page>=data.pages || busy} onPress={()=>setPage(value=>value+1)} />
      </View>}
    </>}
  </ScrollView>;
}
