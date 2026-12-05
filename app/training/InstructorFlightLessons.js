import {trainingRecordTitle} from '../lessons/trainingRecordTitle.mjs';
import PendingEndorsement from './PendingEndorsement';
import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import useLiveTrainingList from './useLiveTrainingList';
import {formatDate} from '../formatting/dates.mjs';
import {useAppTheme} from '../theme/ThemeProvider';

export default function InstructorFlightLessons({navigation,refreshToken}) {
  const {colors}=useAppTheme();
  const [page,setPage]=useState(1),[retry,setRetry]=useState(0);
  const {data,error}=useLiveTrainingList({section:'issued_lessons',page,refreshToken:JSON.stringify([retry,refreshToken]),
    load:(client,signal)=>client.instructorLessons(page,signal),errorMessage:'Could Not Load Flight Lessons Given. Retry When Connected.'});
  return <View>
    {!!error && <Card><Text color={colors.danger}>{error}</Text><PlatformActionButton title="Retry" onPress={()=>setRetry(v=>v+1)} /></Card>}
    {!data && !error && <Text>Loading Flight Lessons Given…</Text>}
    {data?.enabled && <>
      {(data.invitations || []).map(row=><PendingEndorsement key={`pending-${row.id}`} row={row} navigation={navigation} issuing onRefresh={()=>setRetry(v=>v+1)} />)}
      {data.lessons.map(row=><Pressable key={row.id} accessibilityRole="button" onPress={()=>navigation.navigate('LessonRecord',{id:row.id})}>
        <Card style={{marginBottom:8}}><Text weight="600">{trainingRecordTitle(row)}</Text>
          <Text>{formatDate(row.date)} · {row.student}</Text><Text color={colors.muted}>{row.status}</Text></Card>
      </Pressable>)}
      {!data.lessons.length && !data.invitations?.length && <Card><Text>No Flight Lessons Given Yet.</Text></Card>}
      {data.pages>1 && <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
        <PlatformActionButton title="Previous" disabled={page<=1} onPress={()=>setPage(v=>v-1)} /><Text>{data.page} / {data.pages}</Text>
        <PlatformActionButton title="Next" disabled={page>=data.pages} onPress={()=>setPage(v=>v+1)} />
      </View>}
    </>}
  </View>;
}
