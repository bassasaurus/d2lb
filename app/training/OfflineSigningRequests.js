import React,{useCallback,useState} from 'react';
import {DeviceEventEmitter} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {offlineSigning} from './offlineSigning';

export default function OfflineSigningRequests({navigation}){
  const [rows,setRows]=useState([]),[error,setError]=useState('');
  const [offline,setOffline]=useState(false);
  useFocusEffect(useCallback(()=>{
    let active=true;
    const load=async()=>{try{const {store,client}=await offlineSigning();const result=await store.list();
      if(active && await client.current()){setRows(result);setError('');}
      const status=await store.reconcile(client.signingReview,async()=>active && await client.current());
      if(active && await client.current()){setRows(await store.list());setOffline(status.offline);}}
      catch{if(active)setError('Could Not Read Saved Signing Requests.');}};
    load();const events=DeviceEventEmitter.addListener('training-updated',load);
    return()=>{active=false;events.remove();};
  },[]));
  return <>{!!error && <Card><Text>{error}</Text></Card>}{rows.filter(row=>offline || row.state!=='ready').map(row=><Card key={row.id} style={{marginBottom:8}}>
    <Text size={18} weight="600">{row.title}</Text>
    <Text>{row.state==='pending'?'Signature Pending Sync':row.state==='review'?row.message:'Available for Offline Signing'}</Text>
    <PlatformActionButton title={row.state==='ready'?'Sign On This Device':'View Pending Signature'} onPress={()=>navigation.navigate('InstructorSign',{id:row.id})} />
  </Card>)}</>;
}
