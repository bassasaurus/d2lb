import test from 'node:test';
import assert from 'node:assert/strict';
import { trainingEventId, allowedDestination, registerTrainingPush, createTrainingPushOpener } from '../app/notifications/trainingPush.mjs';

const id='12345678-1234-1234-1234-123456789abc';
const data={type:'training',event_id:id};
const destination={area:'Instructor Records',screen:'InstructorSign',params:{id:12}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('payload accepts opaque training IDs only; server destinations are allowlisted',()=>{
  assert.equal(trainingEventId(data),id);
  assert.equal(trainingEventId({type:'training',event_id:'https://private-link'}),null);
  assert.equal(trainingEventId({type:'other',event_id:id}),null);
  assert.equal(allowedDestination({...destination,screen:'DeleteFlight'}),null);
  assert.equal(allowedDestination({...destination,area:'Admin'}),null);
  assert.equal(allowedDestination(destination).params.params.screen,'InstructorSign');
});

test('permission is requested only from Enable, denial unregisters and email remains independent',async()=>{
  let asked=0,registered=0,removed=0;
  const notifications={getPermissionsAsync:async()=>({granted:false,canAskAgain:true}),
    requestPermissionsAsync:async()=>{asked++;return {granted:false,canAskAgain:false};}};
  const options={notifications,projectId:'project',current:()=>true,register:async()=>registered++,unregister:async()=>removed++};
  assert.equal(await registerTrainingPush(options),'off');
  assert.equal(asked,0);
  assert.equal(await registerTrainingPush({...options,requestPermission:true}),'denied');
  assert.equal(asked,1);assert.equal(registered,0);assert.equal(removed,2);
});

test('registration uses current session and aborts token response after account switch',async()=>{
  let current=true,registered=[];
  const notifications={getPermissionsAsync:async()=>({granted:true}),getExpoPushTokenAsync:async({projectId})=>{
    assert.equal(projectId,'project');current=false;return {data:'secret-device-token'};
  }};
  const options={notifications,projectId:'project',current:()=>current,register:async token=>registered.push(token),unregister:async()=>{}};
  assert.equal(await registerTrainingPush(options),'cancelled');assert.deepEqual(registered,[]);
  current=true;notifications.getExpoPushTokenAsync=async()=>({data:'new-token'});
  assert.equal(await registerTrainingPush(options),'enabled');assert.deepEqual(registered,['new-token']);
});

test('iOS provisional permission allows quiet notification registration without a new prompt',async()=>{
  let registered=false;
  const notifications={IosAuthorizationStatus:{PROVISIONAL:3},getPermissionsAsync:async()=>({granted:false,ios:{status:3}}),
    requestPermissionsAsync:()=>assert.fail(),getExpoPushTokenAsync:async()=>({data:'token'})};
  assert.equal(await registerTrainingPush({notifications,projectId:'project',current:()=>true,register:async()=>{registered=true;},unregister:()=>assert.fail()}),'enabled');
  assert.equal(registered,true);
});

test('iOS simulator uses APNs sandbox; physical builds keep profile environment detection',async()=>{
  const calls=[];
  const notifications={getPermissionsAsync:async()=>({granted:true}),getExpoPushTokenAsync:async options=>{calls.push(options);return {data:'token'};}};
  const options={notifications,projectId:'project',current:()=>true,register:async()=>{},unregister:()=>assert.fail()};
  await registerTrainingPush({...options,iosSimulator:true});
  await registerTrainingPush(options);
  assert.deepEqual(calls,[{projectId:'project',development:true},{projectId:'project'}]);
});

test('cold-launch tap waits for navigation then opens once and refreshes lists',async()=>{
  let ready=false,opens=0,changes=0,reads=0;
  const opener=createTrainingPushOpener({current:()=>true,ready:()=>ready,
    resolve:async value=>{assert.equal(value,id);reads++;return {destination};},
    navigate:()=>opens++,changed:()=>changes++,unavailable:()=>assert.fail()});
  opener.accept(data);await tick();assert.equal(reads,0);
  ready=true;await opener.flush();opener.accept(data);await tick();
  assert.equal(opens,1);assert.equal(changes,1);assert.equal(reads,1);
});

test('offline opening retries and expired requests show unavailable once',async()=>{
  let online=false,opens=0,missing=0;
  const opener=createTrainingPushOpener({current:()=>true,ready:()=>true,
    resolve:async()=>{if(!online)throw new Error('offline');return {destination};},
    navigate:()=>opens++,changed:()=>{},unavailable:()=>missing++});
  opener.accept(data);await tick();assert.equal(opens,0);
  online=true;await opener.flush();assert.equal(opens,1);
  const expired=createTrainingPushOpener({current:()=>true,ready:()=>true,
    resolve:async()=>{throw {response:{status:404}};},navigate:()=>assert.fail(),changed:()=>{},unavailable:()=>missing++});
  expired.accept(data);await tick();expired.accept(data);await tick();assert.equal(missing,1);
});

test('account switch or disposal prevents late navigation or signing',async()=>{
  let finish,current=true,opens=0;
  const opener=createTrainingPushOpener({current:()=>current,ready:()=>true,
    resolve:()=>new Promise(resolve=>{finish=resolve;}),navigate:()=>opens++,changed:()=>{},unavailable:()=>{}});
  opener.accept(data);await tick();current=false;finish({destination});await tick();assert.equal(opens,0);
  opener.dispose();current=true;await opener.flush();assert.equal(opens,0);
});
