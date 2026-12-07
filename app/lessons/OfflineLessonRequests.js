import React,{useCallback,useState} from 'react';
import {DeviceEventEmitter} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {offlineLessons} from './offlineLessons';

export default function OfflineLessonRequests({navigation,issued=false}){
  const {colors}=useAppTheme();const [rows,setRows]=useState([]),[error,setError]=useState('');
  useFocusEffect(useCallback(()=>{
    let active=true;
    const load=async()=>{try{const {store,client}=await offlineLessons(),saved=await store.list();
      if(active && await client.current()){setRows(saved);setError('');}}
      catch{if(active)setError('Could Not Read Saved Lesson Details.');}};
    load();const event=DeviceEventEmitter.addListener('training-updated',load);
    return()=>{active=false;event.remove();};
  },[]));
  return <>{!!error && <Card><Text color={colors.danger}>{error}</Text></Card>}
    {rows.filter(row=>row.state!=='sent' && !!row.issuing===issued).map(row=><Card key={row.key} style={{marginBottom:8}}>
      <Text weight="600">Lesson Details{row.flight.index?` · Index ${row.flight.index}`:''}</Text>
      <Text color={row.state==='review'?colors.danger:colors.muted}>{row.message}</Text>
      <PlatformActionButton title="View Saved Lesson Details" variant="link" onPress={()=>navigation.navigate('OfflineLesson',{localId:row.flight.local_id,editInvitationId:row.context?.edit_invitation_id})} />
    </Card>)}
  </>;
}
