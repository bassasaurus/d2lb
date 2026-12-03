import {useIsFocused} from '@react-navigation/native';
import React,{useEffect,useState} from 'react';
import {AppState,Pressable,View} from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from '../lessons/lessonApi';
import {formatDate} from '../formatting/dates.mjs';
import PendingEndorsement from './PendingEndorsement';

export default function GroundTraining({navigation,refreshToken}) {
  const {colors}=useAppTheme();const focused=useIsFocused();
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>setForeground(state==='active'));
    return()=>subscription.remove();
  },[]);
  const [data,setData]=useState(null),[page,setPage]=useState(1),[retry,setRetry]=useState(0),[error,setError]=useState('');
  useEffect(()=>{
    if(!focused || !foreground)return;
    let active=true,timer,loading=false;const controller=new AbortController();
    setData(null);setError('');
    const load=async()=>{if(loading)return;loading=true;
      try{const client=await lessonApi(),result=await client.groundTraining(page,controller.signal);
        if(active && await client.current()){setData(result);setError('');if(result.invitations.some(row=>row.awaiting_signature))timer=setTimeout(load,5000);}
      }catch(failure){if(active && failure.code!=='ERR_CANCELED')setError('Could Not Load Ground Training. Retry When Connected.');}
      finally{loading=false;}
    };
    load();return()=>{active=false;clearTimeout(timer);controller.abort();};
  },[page,retry,focused,foreground,refreshToken]);
  return <View>
    <PlatformActionButton title="Log Ground Training" onPress={()=>navigation.navigate('EndorsementForm',{kind:'GND'})} />
    {!!error && <Card><Text color={colors.danger}>{error}</Text><PlatformActionButton title="Retry" onPress={()=>setRetry(v=>v+1)} /></Card>}
    {!data && !error && <Card><Text>Loading Ground Training…</Text></Card>}
    {data && <>
      <Card style={{marginVertical:8}}><Text weight="600">{Number(data.totals.received).toFixed(1)} hr Received · {Number(data.totals.given).toFixed(1)} hr Given</Text><Text color={colors.muted}>Ground Hours Are Separate From Flight and Simulator Time.</Text></Card>
      {data.invitations.map(row=><PendingEndorsement key={row.id} row={row} navigation={navigation} issuing={row.issuing} onRefresh={()=>setRetry(v=>v+1)} />)}
      {data.records.map(row=><Pressable key={row.id} accessibilityRole="button" onPress={()=>navigation.navigate('GroundRecord',{id:row.id})}>
        <Card style={{marginBottom:8}}><Text weight="600">{formatDate(row.completed_date)} · {row.duration} hr</Text><Text>{row.subjects}</Text><Text color={colors.muted}>{row.issuing?`Student: ${row.student}`:`Instructor: ${row.instructor}`} · {row.status}</Text>{!!row.correction_reason && <Text color={colors.warning}>{row.correction_reason}</Text>}</Card>
      </Pressable>)}
      {!data.records.length && !data.invitations.length && <Card><Text>No Ground Lessons Yet.</Text></Card>}
      {data.pages>1 && <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><PlatformActionButton title="Previous" disabled={page<=1} onPress={()=>setPage(v=>v-1)} /><Text>{data.page} / {data.pages}</Text><PlatformActionButton title="Next" disabled={page>=data.pages} onPress={()=>setPage(v=>v+1)} /></View>}
    </>}
  </View>;
}
