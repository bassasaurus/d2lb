import {useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useNetInfo} from '@react-native-community/netinfo';
import {lessonApi} from '../lessons/lessonApi';
import {createTrainingListPoller, trainingNetworkAvailable} from './trainingListPoller.mjs';
import api from '../api/axiosConfig';

export default function useLiveTrainingList({section,page,refreshToken,enabled=true,load,errorMessage}) {
  const focused=useIsFocused(),network=useNetInfo();
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const loadRef=useRef(load),errorRef=useRef(errorMessage);loadRef.current=load;errorRef.current=errorMessage;
  const [state,setState]=useState({key:null,data:null,error:'',loading:false});
  const key=JSON.stringify([section,page,refreshToken]);
  const online=trainingNetworkAvailable(network, api.defaults.baseURL);
  useEffect(()=>{const event=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>event.remove();},[]);
  useEffect(()=>{
    if(!enabled || !section || !focused || !foreground || !online)return;
    let active=true;
    setState(old=>old.key===key?{...old,error:''}:{key,data:null,error:'',loading:true});
    const apply=async(client,signal,current)=>{
      const data=await loadRef.current(client,signal);
      if(active && current() && await client.current())setState({key,data,error:'',loading:false});
    };
    const poller=createTrainingListPoller({section,read:lessonApi,
      fetchRevision:(client,signal)=>client.trainingUpdates(section,signal),
      isActive:()=>active,
      onChange:apply,
      onError:error=>{if(active)setState(old=>({...old,key,error:typeof errorRef.current==='function'?errorRef.current(error):errorRef.current,loading:false}));},
      // Preserve compatibility while the new API has not been deployed.
      onUnavailable:async()=>{
        try{const client=await lessonApi();await apply(client,undefined,()=>active);}
        catch(error){if(active)setState(old=>({...old,key,error:typeof errorRef.current==='function'?errorRef.current(error):errorRef.current,loading:false}));}
      },
    });
    poller.refresh();return()=>{active=false;poller.dispose();};
  },[section,key,enabled,focused,foreground,online]);
  return state.key===key?state:{data:null,error:!online?'Connect to Load Training Records.':'',loading:enabled && online};
}
