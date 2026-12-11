import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createSplashHandoff} from '../app/startup/splashHandoff.mjs';
import {PALETTES} from '../app/theme/palettes.mjs';
const require=createRequire(import.meta.url);
const config=require('../app/startup/startupConfig.json');

async function step(frames) { await frames.shift()?.(); }

test('handoff waits for layout, decoded image, and rendered frames before hiding; starts animation afterward', async () => {
  const frames=[], events=[];
  let finishHide;
  const controller=createSplashHandoff({frame:f=>frames.push(f),hide:()=>{events.push('hide');return new Promise(resolve=>{finishHide=resolve;});},ready:()=>events.push('animate')});
  controller.layout();
  assert.equal(frames.length,0);
  controller.imageLoaded();
  controller.layout();controller.imageLoaded();
  assert.equal(frames.length,1);
  await step(frames);
  assert.deepEqual(events,[]);
  const hiding=step(frames);
  assert.deepEqual(events,['hide']);
  finishHide();await hiding;
  assert.deepEqual(events,['hide','animate']);
});

test('unmount before paint or during native hide never starts a stale animation', async () => {
  for(const duringHide of [false,true]) {
    const frames=[],events=[];
    let finish;
    const controller=createSplashHandoff({frame:f=>frames.push(f),hide:()=>new Promise(resolve=>{finish=resolve;}),ready:()=>events.push('animate')});
    controller.layout();controller.imageLoaded();
    await step(frames);
    const pending=duringHide?step(frames):null;
    controller.dispose();
    if(duringHide) finish();else await step(frames);
    await pending;
    assert.deepEqual(events,[]);
  }
});

test('missing/already-hidden native splash does not prevent opening the app', async () => {
  const frames=[],events=[];
  const controller=createSplashHandoff({frame:f=>frames.push(f),hide:async()=>{throw Error('no native splash');},ready:()=>events.push('animate')});
  controller.imageLoaded();controller.layout();
  await step(frames);await step(frames);
  assert.deepEqual(events,['animate']);
});

test('native and JS use the same light/dark assets, colors, and platform canvas sizes', () => {
  const configure=require('../app.config.js');
  const source=require('../app.json').expo;
  const native=configure({config:source}).plugins.find(plugin=>Array.isArray(plugin)&&plugin[0]==='expo-splash-screen')[1];
  assert.equal(native.image,config.light.image);
  assert.equal(native.dark.image,config.dark.image);
  assert.equal(native.ios.imageWidth,config.iosImageWidth);
  assert.equal(native.android.imageWidth,config.androidImageWidth);
  for(const mode of ['light','dark']) {
    assert.equal(config[mode].background,PALETTES[mode].background);
    assert.equal(config[mode].text,PALETTES[mode].text);
    const png=readFileSync(new URL('../'+config[mode].image,import.meta.url));
    assert.equal(png.readUInt32BE(16),1568);
    assert.equal(png.readUInt32BE(20),1568);
    assert.equal(png[25],6); // RGBA: no opaque square background.
  }
  // The full mark fits Android's 192dp circular safe area inside its 288dp canvas.
  assert.ok(Math.hypot(451-256,390-252)/784*config.androidImageWidth<96);
});

test('React effect replay cancels stale handoffs and still opens exactly once', async () => {
  const frames=[],events=[];
  const controller=createSplashHandoff({frame:f=>frames.push(f),hide:async()=>events.push('hide'),ready:()=>events.push('animate')});
  controller.layout();controller.imageLoaded();
  controller.dispose();controller.activate();
  while(frames.length) await step(frames);
  assert.deepEqual(events,['hide','animate']);
});

test('startup does not animate before handoff and honors reduced motion afterward', async () => {
  const {loadJsxModule,nodes}=await import('./helpers/jsxModule.mjs');
  const React=require('react');
  for(const ready of [false,true]) {
    const effects=[],events=[];
    let state=0;
    class Value { interpolate(){return 0;} setValue(value){events.push(value);} }
    const Artwork=loadJsxModule(new URL('../app/components/StartupArtwork.js',import.meta.url), {
      react:{...React,useEffect:effect=>effects.push(effect),useMemo:fn=>fn(),useRef:value=>({current:value}),useState:()=>[state++===0?ready:false,()=>{}]},
      'react-native':{AccessibilityInfo:{isReduceMotionEnabled:async()=>true},Animated:{Value,View:'AnimatedView',timing:()=>{throw Error('Reduced motion must not animate');}},
        Image:'Image',Platform:{OS:'ios'},StyleSheet:{create:x=>x,absoluteFill:{position:'absolute',top:0,right:0,bottom:0,left:0}},Text:'Text',View:'View',useWindowDimensions:()=>({width:393,height:852})},
      'react-native-svg':{__esModule:true,default:'Svg',Path:'Path'},
      '../startup/nativeSplash':{launchScheme:'light',hideNativeSplash:async()=>{}},
      '../assets/startup-mark-light.png':'light-logo','../assets/startup-mark-dark.png':'dark-logo','../assets/D2LB_LOGO_Dark_top.png':'wordmark',
    });
    const rendered=nodes(Artwork({colors:PALETTES.light,onNameVisible:()=>events.push('opened')}));
    // The native mark retains its position and scale throughout the color/name fade.
    for(const view of rendered.filter(node=>node.type==='AnimatedView')) {
      for(const style of [view.props.style].flat())assert.equal(style?.transform,undefined);
    }
    // Real RN no longer exports absoluteFillObject: both crossfade layers must overlay, not stack.
    const filled=rendered.filter(node=>node.type==='AnimatedView').map(node=>Object.assign({},...[node.props.style].flat())).filter(style=>style.position==='absolute' && style.top===0 && style.right===0 && style.bottom===0 && style.left===0);
    assert.equal(filled.length,2);
    assert.ok(rendered.some(node=>node.type==='Image' && node.props.style?.width===config.iosImageWidth));
    effects.forEach(effect=>effect());
    await Promise.resolve();
    assert.deepEqual(events,ready?[1,'opened']:[]);
  }
});

test('startup mark stays at the window center on both platforms and short/tall displays', async () => {
  const {loadJsxModule,nodes}=await import('./helpers/jsxModule.mjs');
  const React=require('react');
  for(const platform of ['ios','android']) for(const dimensions of [{width:393,height:852},{width:412,height:915},{width:320,height:568}]) {
    const Artwork=loadJsxModule(new URL('../app/components/StartupArtwork.js',import.meta.url), {
      react:{...React,useEffect:()=>{},useMemo:fn=>fn(),useRef:value=>({current:value}),useState:()=>[false,()=>{}]},
      'react-native':{AccessibilityInfo:{},Animated:{Value:class {interpolate(){return 0;}},View:'AnimatedView'},
        Image:'Image',Platform:{OS:platform},StyleSheet:{create:x=>x,absoluteFill:{position:'absolute',top:0,right:0,bottom:0,left:0}},Text:'Text',View:'View',useWindowDimensions:()=>dimensions},
      'react-native-svg':{__esModule:true,default:'Svg',Path:'Path'},
      '../startup/nativeSplash':{launchScheme:'light',hideNativeSplash:async()=>{}},
      '../assets/startup-mark-light.png':'light-logo','../assets/startup-mark-dark.png':'dark-logo','../assets/D2LB_LOGO_Dark_top.png':'wordmark',
    });
    const tree=nodes(Artwork({colors:PALETTES.light,onNameVisible:()=>{}}));
    const style=node=>Object.assign({},...[node.props.style].flat());
    const screen=style(tree[0]);
    assert.deepEqual([screen.position,screen.top,screen.left,screen.width,screen.height],['absolute',0,0,dimensions.width,dimensions.height]);
    const mark=tree.find(node=>node.type==='View' && style(node).position==='absolute' && style(node).width===config[platform+'ImageWidth']);
    const box=style(mark);
    assert.equal(box.left+box.width/2,dimensions.width/2);
    assert.equal(box.top+box.height/2,dimensions.height/2);
  }
});
