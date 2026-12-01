import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const {transformSync}=require('@babel/core');

function synchronization({pendingAircraft=[],pendingTailnumbers=[]}={}) {
  const events=[];
  const source=transformSync(readFileSync(new URL('../app/api/syncFlightData.js',import.meta.url),'utf8'),{
    configFile:false,babelrc:false,plugins:[require.resolve('@babel/plugin-transform-modules-commonjs')],
  }).code;
  const store={moveScope:async()=>{},cacheReference:async()=>{},
    list:async scope=>scope==='account:aircraft' ? pendingAircraft : pendingTailnumbers};
  const session={getToken:async()=>'test-only-token'};
  const mocks={
    '../settings/regulatoryPreferenceStorage':{regulatoryPreferences:{sync:async()=>{}}},
    '../settings/medicalPreferenceStorage':{medicalPreferences:{sync:async()=>{}}},
    '../monitoring':{monitoring:{account:()=>{},report:()=>{}},observeSyncEvent:()=>{}},
    './flightSyncFeedback.mjs':{recordSyncFeedback:{record:()=>{}}},
    './syncAircraft':{syncAircraft:async()=>{events.push('aircraft-start');await Promise.resolve();events.push('aircraft-end');}},
    './syncTailnumbers':{syncTailnumbers:async()=>{events.push('tailnumbers-start');await Promise.resolve();events.push('tailnumbers-end');}},
    '../storage/tailnumbers':{tailnumberScope:scope=>`${scope}:tails`},
    '../storage/aircraft':{aircraftScope:scope=>`${scope}:aircraft`},
    '../auth/session':{session},
    'expo-crypto':{CryptoDigestAlgorithm:{SHA256:'sha256'},digestStringAsync:async()=>'account',randomUUID:()=>'operation'},
    '@react-native-async-storage/async-storage':{setItem:async()=>{}},
    '../storage/flights':{flightScope:async()=>'account',flightStore:async()=>store,tokenPartition:async()=>'partition'},
    './logbookRefresh.mjs':{logbookPendingCount:async()=>0},
    './axiosConfig':{defaults:{baseURL:'http://test.invalid'},get:async url=>({data:url==='/api/mobile/session/'
      ? {sync_protocol:1,account_id:7,aircraft_sync:true,tailnumber_sync:true,default_aircraft_sync:true}: {}}),
      post:async()=>{events.push('flight-upload');return {data:{}};}},
    './syncEngine.mjs':{drainFlightQueue:async options=>{
      events.push('flight-queue');
      await options.send({action:'create',data:{aircraft_type:'C172',registration:'N12345'}});
    }},
  };
  const module={exports:{}};
  vm.runInNewContext(source,{module,exports:module.exports,require:name=>{
    assert.ok(Object.hasOwn(mocks,name),`Unexpected dependency ${name}`);return mocks[name];
  }});
  return {sync:module.exports.default,events};
}

test('sync awaits Aircraft then Tailnumbers before uploading any flight',async()=>{
  const {sync,events}=synchronization();await sync();
  assert.deepEqual(events,['aircraft-start','aircraft-end','tailnumbers-start','tailnumbers-end','flight-queue','flight-upload']);
});

test('unacknowledged or blocked dependencies prevent a flight request from being sent',async()=>{
  for (const sync_state of ['pending_create','pending_update','conflict','invalid']) {
    for (const dependency of ['aircraft','tailnumber']) {
      const {sync,events}=synchronization(dependency==='aircraft'
        ? {pendingAircraft:[{aircraft_type:'C172',sync_state}]}
        : {pendingTailnumbers:[{registration:'N12345',sync_state}]});
      await assert.rejects(sync(),dependency==='aircraft' ? /Aircraft changes must sync/ : /Tailnumber must upload/);
      assert.equal(events.includes('flight-upload'),false);
    }
  }
});
