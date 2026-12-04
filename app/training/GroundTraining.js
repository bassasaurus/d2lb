import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import PrimaryActionButton from '../components/PrimaryActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import useLiveTrainingList from './useLiveTrainingList';
import {formatDate} from '../formatting/dates.mjs';
import PendingEndorsement from './PendingEndorsement';

export default function GroundTraining({navigation,refreshToken,issued=false}) {
  const {colors}=useAppTheme();
  const [page,setPage]=useState(1),[retry,setRetry]=useState(0);
  const {data,error}=useLiveTrainingList({section:issued?'issued_ground':'received_ground',page,refreshToken:JSON.stringify([retry,refreshToken]),
    load:(client,signal)=>client.groundTraining(page,signal,issued?'issued':'received'),
    errorMessage:'Could Not Load Ground Training. Retry When Connected.'});
  return <View>
    {issued && <PrimaryActionButton title="Issue Ground Training" onPress={()=>navigation.navigate('EndorsementForm',{kind:'GND',issuing:true})} />}
    {!!error && <Card><Text color={colors.danger}>{error}</Text><PlatformActionButton title="Retry" onPress={()=>setRetry(v=>v+1)} /></Card>}
    {!data && !error && <Card><Text>Loading Ground Training…</Text></Card>}
    {data && <>
      <Card style={{marginVertical:8}}><Text weight="600">{Number(issued?data.totals.given:data.totals.received).toFixed(1)} hr {issued?'Given':'Received'}</Text><Text color={colors.muted}>Ground Hours Are Separate From Flight and Simulator Time.</Text></Card>
      {data.invitations.map(row=><PendingEndorsement key={row.id} row={row} navigation={navigation} issuing={row.issuing} onRefresh={()=>setRetry(v=>v+1)} />)}
      {data.records.map(row=><Pressable key={row.id} accessibilityRole="button" onPress={()=>navigation.navigate('GroundRecord',{id:row.id})}>
        <Card style={{marginBottom:8}}><Text weight="600">{formatDate(row.completed_date)} · {row.duration} hr</Text><Text>{row.subjects}</Text><Text color={colors.muted}>{row.issuing?`Student: ${row.student}`:`Instructor: ${row.instructor}`} · {row.status}</Text>{!!row.correction_reason && <Text color={colors.warning}>{row.correction_reason}</Text>}</Card>
      </Pressable>)}
      {!data.records.length && !data.invitations.length && <Card><Text>No Ground Lessons Yet.</Text></Card>}
      {data.pages>1 && <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><PlatformActionButton title="Previous" disabled={page<=1} onPress={()=>setPage(v=>v-1)} /><Text>{data.page} / {data.pages}</Text><PlatformActionButton title="Next" disabled={page>=data.pages} onPress={()=>setPage(v=>v+1)} /></View>}
    </>}
  </View>;
}
