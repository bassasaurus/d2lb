import test from 'node:test';
import assert from 'node:assert/strict';
import {loadJsxModule} from './helpers/jsxModule.mjs';

test('app scheduler alone owns retry timer, delegates full sync, and releases every subscription',async()=>{
  let effect,workerOptions,interval,cleared,local,network,foreground;const stopped=[];let requests=0;
  const useAutoSync=loadJsxModule(new URL('../app/api/useAutoSync.js',import.meta.url),{
    react:{useEffect:fn=>{effect=fn;}},
    'react-native':{AppState:{currentState:'active',addEventListener:(_,fn)=>{foreground=fn;return {remove:()=>stopped.push('foreground')};}}},
    '@react-native-community/netinfo':{addEventListener:fn=>{network=fn;return ()=>stopped.push('network');},refresh:async()=>({online:true})},
    '../auth/session':{session:{snapshot:()=>({version:7})}},
    '../monitoring':{monitoring:{breadcrumb:()=>{}}},
    '../storage/flights':{flightScope:async()=>'account',flightStore:async()=>({})},
    '../storage/aircraft':{aircraftScope:scope=>scope+'-aircraft'},
    '../storage/tailnumberRecords.mjs':{tailnumberScope:scope=>scope+'-tails'},
    './logbookRefresh.mjs':{logbookRetryableCount:async()=>0},
    '../lessons/offlineLessons':{pendingOfflineLessons:async()=>true},
    '../training/offlineSigning':{pendingOfflineSignatures:async()=>false},
    './requestSync':{requestFullSync:()=>{requests++;}},
    './autoSync.mjs':{canAttemptApiSync:state=>state.online,createAutoSync:options=>{workerOptions=options;return {request:()=>requests++,network:()=>{},dispose:()=>stopped.push('worker')};}},
    './axiosConfig':{defaults:{baseURL:'https://example.test'}},
    '../storage/localChanges.mjs':{localChanges:{subscribe:fn=>{local=fn;return ()=>stopped.push('local');}}},
  },{setInterval:(fn,ms)=>{interval={fn,ms};return 42;},clearInterval:id=>{cleared=id;}});
  useAutoSync({ready:true,token:'private',version:7});const cleanup=effect();
  assert.equal(interval.ms,30000);assert.equal(await workerOptions.hasPending(),true);
  assert.equal(workerOptions.isActive(),true);foreground('background');assert.equal(workerOptions.isActive(),false);
  foreground('active');await local();network({online:true});await workerOptions.sync();assert.equal(requests,1);
  assert.equal(workerOptions.onComplete,undefined); // Coordinator owns result events.
  cleanup();assert.equal(cleared,42);assert.deepEqual(stopped,['local','network','foreground','worker']);
});

test('sync facade binds all execution stages and rejects a stale session even for the same token',async()=>{
  let version=1,config;const calls=[];
  const api=loadJsxModule(new URL('../app/api/requestSync.js',import.meta.url),{
    '../auth/session':{session:{snapshot:()=>({version})}},
    '../storage/flights':{tokenPartition:async()=>'same-token'},
    './syncFlightData':()=>{},'../lessons/offlineLessons':{syncOfflineLessons:()=>{}},
    '../training/offlineSigning':{syncOfflineSignatures:()=>{}},
    './autoSync.mjs':{notifyAutoSync:()=>{}},
    './syncCoordinator.mjs':{createSyncCoordinator:options=>{config=options;return request=>calls.push(request);}},
  },{},null);
  const old=await config.context();assert.equal(await old.current(),true);version=2;assert.equal(await old.current(),false);
  assert.notEqual((await config.context()).key,old.key);
  api.requestLogbookSync({retry:true});api.requestFullSync();api.requestFlightLessonSync();api.requestSignatureSync();
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[
    {retry:true,include:['logbook']},{include:['logbook','lessons','signatures']},
    {include:['logbook','lessons']},{include:['signatures']},
  ]);
  assert.deepEqual(Object.keys(config.stages),['logbook','lessons','signatures']);
});
