import React,{useCallback,useEffect,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Image} from 'react-native';
import * as Sentry from '@sentry/react-native';
import ScrollView from './TrainingScrollView';
import Card from '../components/Card';
import Text from '../components/AppText';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from '../lessons/lessonApi';
import {lessonError} from '../lessons/lessonWorkflow.mjs';
import {formatDate} from '../formatting/dates.mjs';
import EndorsementTitle from './EndorsementTitle';
import EndorsementPdfActions from './EndorsementPdfActions';

export default function TrainingRecordScreen({route}) {
  const {colors}=useAppTheme();
  const [lesson,setLesson]=useState(null),[error,setError]=useState('');
  const record=route.params.record;
  const id=route.params.id;
  useFocusEffect(useCallback(()=>{
    // Native PDF preview/share controllers sit outside the React masking tree.
    const replay=Sentry.getReplay?.();
    replay?.pause();
    return()=>replay?.resume();
  },[]));
  useEffect(()=>{
    if(record)return;
    let active=true;
    (async()=>{const client=await lessonApi(),data=await client.lesson(id);if(active && await client.current())setLesson(data);})()
      .catch(failure=>{if(active)setError(lessonError(failure));});
    return()=>{active=false;};
  },[id,record]);
  const item=record || lesson;
  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:12}}>
    <Card>{!item?<Text>{error || 'Loading…'}</Text>:<>
      <EndorsementTitle size={20}>{record?record.kind_label:`Lesson ${lesson.lesson_number}`}</EndorsementTitle>
      <Text color={colors.muted}>{record?`${formatDate(record.completed_date)} · ${record.status_label}`:`Flight ${lesson.flight_number} · ${lesson.status}`}</Text>
      <Text style={{marginVertical:12}}>{item.body}</Text>
      {record?<Text>Instructor: {record.document.instructor_name} · {record.document.instructor_certificate}</Text>:<Text>{lesson.credentials}</Text>}
      <Sentry.Mask><Image source={{uri:item.signature}} accessibilityLabel="Instructor Signature" resizeMode="contain"
        style={{height:100,width:'100%',marginVertical:8,tintColor:colors.text}} /></Sentry.Mask>
      {!!record && <EndorsementPdfActions record={record} />}
    </>}</Card>
  </ScrollView>;
}
