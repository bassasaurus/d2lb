import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadJsxModule,nodes} from './helpers/jsxModule.mjs';
const tick=()=>new Promise(setImmediate);
const release={available:true,channel:'google_play',version:'0.33.2',build:66,download_url:'https://play.google.com/apps/internaltest/4701642067587273040'};

function harness({dismissed=null,data=release,failOpen=false,failCheck=false}={}) {
  const state=[],effects=[],saved=[],opened=[],alerts=[];let index=0;
  const Update=loadJsxModule(new URL('../app/updates/UpdateAvailable.js',import.meta.url),{
    react:{...React,useEffect:fn=>effects.push(fn),useState:initial=>{
      const key=index++;if(!(key in state))state[key]=initial;
      return [state[key],value=>{state[key]=value;}];}},
    'react-native':{Modal:'Modal',View:'View',Platform:{OS:'android'},AppState:{addEventListener:()=>({remove(){}})},
      Linking:{openURL:async url=>{if(failOpen)throw Error('Unavailable');opened.push(url);}},Alert:{alert:(...args)=>alerts.push(args)}},
    '@react-native-async-storage/async-storage':{getItem:async()=>dismissed,setItem:async(...args)=>saved.push(args)},
    'expo-application':{nativeApplicationVersion:'0.33.1',nativeBuildVersion:'65'},
    'expo-constants':{expoConfig:{extra:{updateChannel:'google_play'}}},
    '../api/axiosConfig':{get:async()=>{if(failCheck)throw Error('Offline');return {data};}},
    '../components/AppText':'Text','../components/Card':'Card','../components/PlatformActionButton':'Button',
    '../theme/ThemeProvider':{useAppTheme:()=>({colors:{surface:'#191f29',border:'#435061'}})},
  },{__DEV__:false});
  const render=()=>{index=0;return nodes(Update({auth:{ready:true,token:'test-only',version:1},children:'navigation'}));};
  return {render,saved,opened,alerts,mount:async()=>{render();effects.shift()();await tick();}};
}

test('update appears as a compact modal; dismissing it preserves the shared drawer release',async()=>{
  const h=harness();await h.mount();let tree=h.render();
  assert.ok(tree.some(n=>n.type==='Modal' && n.props.transparent));
  assert.equal(tree.find(n=>n.props.testID==='app-update-popup').props.style.maxWidth,360);
  assert.ok(tree[0].props.children.includes('navigation'));
  await tree.find(n=>n.props.title==='Not Now').props.onPress();
  tree=h.render();assert.equal(tree.some(n=>n.type==='Modal'),false);
  assert.equal(tree[0].props.value.release.build,66);
  assert.deepEqual(h.saved,[['mobile-update:google_play:0.33.2:66','dismissed']]);
  await tree[0].props.value.open();assert.deepEqual(h.opened,[release.download_url]);
});

test('a dismissed release remains in the drawer after restart without showing the popup again',async()=>{
  const h=harness({dismissed:'dismissed'});await h.mount();const tree=h.render();
  assert.equal(tree.some(n=>n.type==='Modal'),false);assert.equal(tree[0].props.value.release.build,66);
});

test('up-to-date, untrusted and offline checks leave navigation usable without update controls',async()=>{
  for(const options of [{data:{available:false}},{data:{...release,download_url:'https://evil.example'}},{failCheck:true}]){
    const h=harness(options);await h.mount();const tree=h.render();
    assert.equal(tree[0].props.value.release,null);assert.equal(tree.some(n=>n.type==='Modal'),false);
    assert.ok(tree[0].props.children.includes('navigation'));
  }
});

test('failed store opening keeps the popup available for retry',async()=>{
  const h=harness({failOpen:true});await h.mount();await h.render()[0].props.value.open();
  assert.equal(h.saved.length,0);assert.equal(h.alerts.length,1);
  assert.ok(h.render().some(n=>n.type==='Modal'));
});

test('drawer shows an actionable Update link only when a newer release is available',async()=>{
  const calls=[];let value={release:null};
  const Link=loadJsxModule(new URL('../app/updates/DrawerUpdateLink.js',import.meta.url),{
    './UpdateAvailable':{useAppUpdate:()=>value},'../components/PlatformActionButton':'Button',
  });
  assert.equal(Link(),null);
  value={release,opening:false,open:()=>calls.push('opened')};
  const link=Link();assert.equal(link.props.title,'Update');assert.equal(link.props.variant,'link');
  assert.equal(link.props.style.marginVertical,0);assert.equal(link.props.style.paddingVertical,0);assert.equal(link.props.style.minHeight,44);
  link.props.onPress();assert.deepEqual(calls,['opened']);
  value={...value,opening:true};assert.equal(Link().props.disabled,true);
});
