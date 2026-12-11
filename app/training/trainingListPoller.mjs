// UI freshness only. Django supplies list membership, permissions and record status.
import {canAttemptApiSync} from '../api/autoSync.mjs';

export function trainingNetworkAvailable(network, origin) {
  // Local simulator/LAN APIs can be reachable without public internet access.
  // Preserve the initial request while NetInfo's reachability is still unknown.
  return canAttemptApiSync(network, origin)
    || (network.isConnected !== false && network.isInternetReachable !== false);
}

export function createTrainingListPoller({section,read,fetchRevision,onChange,isActive=()=>true,
  onUnavailable=()=>{},onError=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}) {
  let revision=null,running=null,timer,controller,disposed=false,unavailable=false,delay=5000;
  const current=()=>!disposed && isActive();
  function refresh(){
    if(disposed || unavailable)return Promise.resolve();
    if(running)return running;
    clearTimer(timer);
    running=(async()=>{
      let timeout;
      try{
        if(!current())return;
        const context=await read();
        if(!current() || !await context.current())return;
        controller=new AbortController();timeout=setTimer(()=>controller.abort(),10000);
        const data=await fetchRevision(context,controller.signal);
        if(!current() || !await context.current())return;
        if(data?.schema_version!==1 || data.section!==section || !/^[a-f0-9]{64}$/.test(data.revision || ''))throw new Error('Invalid training update.');
        if(data.revision!==revision){
          await onChange(context,controller.signal,()=>current() && !controller.signal.aborted);
          if(current() && await context.current())revision=data.revision;
        }
        delay=5000;
      }catch(error){
        if(!current())return;
        if([403,404,405].includes(error.response?.status)){
          unavailable=true;await onUnavailable(error);
        }else {delay=Math.min(60000,delay*2);onError(error);}
      }finally{clearTimer(timeout);}
    })().finally(()=>{running=null;if(current() && !unavailable)timer=setTimer(refresh,delay);});
    return running;
  }
  return {refresh,dispose(){disposed=true;clearTimer(timer);controller?.abort();}};
}
