import InstructorFlightLessons from './InstructorFlightLessons';
import GroundTraining from './GroundTraining';
import React from 'react';
import {View,Pressable} from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {formatDate} from '../formatting/dates.mjs';
import {useAppTheme} from '../theme/ThemeProvider';
import EndorsementTitle from './EndorsementTitle';
import PendingEndorsement from './PendingEndorsement';
import TrainingTabs from './TrainingTabs';

export default function InstructorRecords({data,navigation,onRefresh,section,onSectionChange,refreshToken}) {
  const {colors}=useAppTheme();
  const summary=data?.test_result_summary,progress=data?.gold_seal_progress;
  return <>
    <TrainingTabs label="Instructor Record Types" value={section} onChange={onSectionChange}
      tabs={[['endorsements','Endorsements Given'],['lessons','Flight Training','Flight Lessons Given'],['ground','Ground Training','Ground Training Given']]} />
    {section==='lessons'?<InstructorFlightLessons navigation={navigation} refreshToken={refreshToken} />:section==='ground'?<GroundTraining navigation={navigation} refreshToken={refreshToken} issued />:!data?<Card><Text>Loading Endorsements Given…</Text></Card>:<>

    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,marginVertical:8}}>
      <Text weight="600" style={{flex:1}}>Endorsements You've Issued</Text>
      <View><Text style={{textAlign:'right'}}>Pass {summary.total?`${summary.passed_percent}%`:'—'}</Text>
        <Text size={12} color={colors.muted}>{summary.total} Completed Test{summary.total===1?'':'s'}</Text></View>
    </View>
    <Card style={{marginBottom:8}}><Text weight="600">Gold Seal Progress</Text>
      <Text>{progress.total}/10 Practical Tests · First-Attempt Pass {progress.total?`${progress.passed_percent}%`:'—'}</Text>
      <Text color={colors.muted}>{progress.performance_met?'Performance Target Met':'Target: 80%'}</Text>
    </Card>
    {data.invitations.map(row=><PendingEndorsement key={`invitation-${row.id}`} row={row} navigation={navigation} issuing onRefresh={onRefresh} />)}
    {data.endorsements.map(row=><Card key={row.id} style={{marginBottom:8}}>
      <Pressable accessibilityRole="button" disabled={!row.can_open} onPress={()=>navigation.navigate('EndorsementRecord',{record:row})}>
        <EndorsementTitle color={row.status==='rescinded'?colors.danger:row.status==='signed'?colors.heading:colors.muted}>{row.kind_label}</EndorsementTitle>
        <Text>{row.document.pilot_name}</Text><Text color={colors.muted}>{formatDate(row.completed_date)} · {row.status_label}</Text>
      </Pressable>
      {!!row.test_result && <>
        <Text style={{marginTop:8}}>Test Result: {row.test_result.choices.find(([key])=>key===row.test_result.values.outcome)?.[1]}</Text>
        {!!row.test_result.values.test_date && <Text>{formatDate(row.test_result.values.test_date)}</Text>}
        <PlatformActionButton title="Test Result" variant="link" onPress={()=>navigation.navigate('InstructorResult',{id:row.id})} />
      </>}
      <Text size={12} color={colors.muted}>Retain Through {row.retain_until}</Text>
    </Card>)}
    {!data.endorsements.length && !data.invitations.length && <Card><Text>No Issued Endorsements Yet.</Text></Card>}
    </>}
  </>;
}
