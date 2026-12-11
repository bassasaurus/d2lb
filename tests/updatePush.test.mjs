import test from 'node:test';
import assert from 'node:assert/strict';
import {updatePushClient, updatePushRelease, createUpdatePushOpener} from '../app/updates/updatePush.mjs';
const client = updatePushClient({platform:'android',development:false,configured:'google_play',version:'0.32.1',build:'64'});
const data = {type:'app_update',channel:'google_play',version:'0.32.2',build:65,download_url:'https://play.google.com/apps/internaltest/4701642067587273040'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('only installed Google Play Android builds advertise update-push support',()=>{
  assert.equal(client.build,64);
  for(const override of [{platform:'ios'},{development:true},{configured:null},{build:'bad'}]) {
    assert.equal(updatePushClient({platform:'android',development:false,configured:'google_play',version:'0.32.1',build:'64',...override}),null);
  }
});

test('only newer D2LB Play downloads are accepted, never arbitrary push URLs',()=>{
  assert.ok(updatePushRelease(data,client));
  for(const change of [{type:'training'},{version:['0.33.0']},{download_url:[data.download_url]},{channel:'testflight'},{version:'0.32.0'},{version:'0.32.1',build:64},
    {download_url:'https://evil.test/app'},{download_url:'https://play.google.com/store/apps/details?id=another.app'},
    {download_url:'https://play.google.com/apps/internaltest/another-app'},{download_url:'http://play.google.com/apps/testing/com.direct2lobook.mobile'}]) {
    assert.equal(updatePushRelease({...data,...change},client),null);
  }
  assert.equal(updatePushRelease(data,null),null);
});

test('tap opens the validated download once and consumes the cold-launch response',async()=>{
  const opened=[],consumed=[];
  const opener=createUpdatePushOpener({client,current:()=>true,open:async url=>opened.push(url),consumed:r=>consumed.push(r.build),unavailable:()=>assert.fail()});
  assert.equal(opener.accept(data),true);opener.accept(data);await tick();opener.accept(data);await tick();
  assert.deepEqual(opened,[data.download_url]);assert.deepEqual(consumed,[65]);
});

test('signed-out/disposed sessions do not open links and a failed launch can be retried by tapping',async()=>{
  let active=false,attempts=0,errors=0;
  const opener=createUpdatePushOpener({client,current:()=>active,open:async()=>{attempts++;if(attempts===1)throw Error('no handler');},consumed:()=>{},unavailable:()=>errors++});
  assert.equal(opener.accept(data),false);active=true;opener.accept(data);await tick();assert.equal(errors,1);
  opener.accept(data);await tick();assert.equal(attempts,2);
  opener.dispose();assert.equal(opener.accept({...data,build:66}),false);
});
