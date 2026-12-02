import {signatureDrawingValid} from './offlineSigningStore.mjs';
import {offlineSigning,signingQueued,syncOfflineSignatures} from './offlineSigning';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View,DeviceEventEmitter,useWindowDimensions} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import * as ScreenOrientation from 'expo-screen-orientation';
import ScrollView from './TrainingScrollView';
import Card from '../components/Card';
import Text from '../components/AppText';
import Checkbox from '../components/Checkbox';
import PrimaryActionButton from '../components/PrimaryActionButton';
import PlatformActionButton from '../components/PlatformActionButton';
import SignaturePad from '../signature/SignaturePad';
import {useAppTheme} from '../theme/ThemeProvider';
import EndorsementTitle from './EndorsementTitle';

export default function InstructorSignScreen({route,navigation}) {
  const {width,fontScale}=useWindowDimensions();
  const stackActions=width/fontScale<360;
  const {colors}=useAppTheme();const id=route.params.id;
  const [review,setReview]=useState(null),[strokes,setStrokes]=useState([]),[consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false),[drawing,setDrawing]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(0);
  const client=useRef(null),savedStore=useRef(null),active=useRef(false),working=useRef(false);
  const [queued,setQueued]=useState(null),[cachedReview,setCachedReview]=useState(false);
  useFocusEffect(useCallback(()=>{
    let lock;
    const rotate=ScreenOrientation.getOrientationLockAsync().then(value=>{lock=value;return ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);}).catch(()=>{});
    return()=>{rotate.then(()=>ScreenOrientation.lockAsync(lock ?? ScreenOrientation.OrientationLock.PORTRAIT_UP)).catch(()=>{});};
  },[]));
  useEffect(()=>{setStrokes([]);setConsent(false);},[id]);
  useEffect(()=>{
    let live=true;active.current=true;setMessage('');setReview(null);setCachedReview(false);client.current=null;
    (async()=>{
      const {store,client:api}=await offlineSigning();
      if(!live || !await api.current())return;
      client.current=api;savedStore.current=store;
      const saved=await store.review(id);
      if(saved?.signature){setQueued(saved);return;}
      setQueued(null);
      try {
        const data=await api.signingReview(id);
        if(!live || !await api.current())return;
        if(data.signed){await store.forget(id);DeviceEventEmitter.emit('training-updated');navigation.popTo('TrainingHome',{activeTab:route.params.returnTab || (data.endorsement?.kind==='GND'?'ground':'instructor')});}
        else {await store.cache(id,data);if(live && await api.current())setReview(data);}
      }catch(error){
        if(!live || !await api.current())return;
        if(saved?.review && (!error.response || error.response.status>=500)){setReview(saved.review);setCachedReview(true);setMessage('Saved Request Available for Offline Signing.');}
        else throw error;
      }
    })().catch(error=>{if(live)setMessage(error.response?.data?.detail || 'Could Not Load Signing Request. Retry When Connected.');});
    return()=>{live=false;active.current=false;};
  },[id,retry,navigation,route.params.returnTab]);
  const sign=async()=>{
    if(working.current || !review || !signatureDrawingValid(strokes) || !consent || !client.current)return;
    working.current=true;setBusy(true);setMessage('');setCachedReview(false);
    try{
      if(!await client.current.current())throw new Error('Account Changed.');
      await savedStore.current.enqueue(id,{strokes,stroke_aspect_ratio:3,consent:true,signed_at:new Date().toISOString(),
        signing_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'});
      if(active.current && await client.current.current()){
        signingQueued();navigation.popTo('TrainingHome',{activeTab:route.params.returnTab || (review?.kind==='GND'?'ground':'instructor')});
      }
    }catch(error){if(active.current)setMessage(error.response?.data?.detail || 'Could Not Save the Signature on This Device. Your Drawing Is Still Here. Please Retry.');}
    finally{working.current=false;if(active.current)setBusy(false);}
  };
  return <ScrollView scrollEnabled={!drawing} style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}>
    <Card>{queued?<><EndorsementTitle>{queued.review.title}</EndorsementTitle><Text>{queued.message}</Text>
      <PlatformActionButton title={busy?'Syncing…':'Retry Sync'} disabled={busy} onPress={async()=>{setBusy(true);try{await syncOfflineSignatures();setRetry(value=>value+1);}catch{setMessage('Still Pending Sync. Retry When Connected.');}finally{setBusy(false);}}} />
      {queued.state==='review' && <PlatformActionButton title="Discard Saved Signature and Review Again" variant="text" destructive onPress={async()=>{try{await savedStore.current.forget(id);setQueued(null);setRetry(value=>value+1);}catch{setMessage('Could Not Clear the Saved Signature. Please Retry.');}}} />}</>:!review?<Text>{message || 'Loading…'}</Text>:<>
      <EndorsementTitle size={20}>{review.title}</EndorsementTitle><Text color={colors.muted}>{review.designator}</Text>
      <Text style={{marginVertical:12}}>{review.body}</Text><Text>{review.credentials}</Text>
      <Text weight="600" style={{marginTop:16,marginBottom:4}}>Instructor Signature</Text>
      <SignaturePad themed strokes={strokes} disabled={busy} onBegin={()=>setDrawing(true)} onChange={value=>{setStrokes(value);setDrawing(false);}} />
      <PlatformActionButton title="Clear" variant="text" destructive disabled={busy || !strokes.length} onPress={()=>{setStrokes([]);setConsent(false);}} />
      <Checkbox label={review.consent} multiline isChecked={consent} disabled={busy} onPress={()=>setConsent(value=>!value)} />
      <Text size={12} color={colors.muted} style={{marginVertical:8}}>Your signature is stored as encrypted data and only converted to an image when needed for display or PDF exports.</Text>
      <View style={{flexDirection:stackActions?'column':'row',gap:12}}>
        <View style={{flex:stackActions?undefined:1}}><PlatformActionButton title="Cancel" variant="outlined" disabled={busy} onPress={()=>navigation.popTo('TrainingHome',{activeTab:route.params.returnTab || (review?.kind==='GND'?'ground':'instructor')})} /></View>
        <View style={{flex:stackActions?undefined:1}}><PrimaryActionButton title={busy?'Signing…':review.kind==='GND'?'Sign Ground Training':'Sign Endorsement'} disabled={busy || !consent || !signatureDrawingValid(strokes)} onPress={sign} /></View>
      </View>
    </>}
    {!!message && <><Text color={cachedReview?colors.muted:colors.danger} accessibilityLiveRegion="polite">{message}</Text><PlatformActionButton title="Check Signing Status" onPress={()=>setRetry(value=>value+1)} disabled={busy} /></>}
    </Card>
  </ScrollView>;
}
