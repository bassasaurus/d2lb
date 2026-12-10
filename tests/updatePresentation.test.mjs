import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {loadJsxModule, nodes} from './helpers/jsxModule.mjs';
const require = createRequire(import.meta.url);

test('first-sync shows a spinner before totals are known and real percentage after a page arrives', () => {
  const Progress = loadJsxModule(new URL('../app/components/InitialLogbookProgress.js', import.meta.url), {
    'react-native':{View:'View',ActivityIndicator:'Spinner'}, './AppText':'Text', './Card':'Card',
    '../theme/ThemeProvider':{useAppTheme:()=>({colors:{primary:'blue',border:'gray',muted:'gray'}})},
  });
  const opening = nodes(Progress({progress:{label:'Opening Your Logbook'}}));
  assert.ok(opening.some(node=>node.type==='Spinner'));
  assert.ok(!opening.some(node=>node.props?.accessibilityRole==='progressbar'));
  const downloading = nodes(Progress({progress:{label:'Downloading',loaded:25,total:100}}));
  assert.equal(downloading.find(node=>node.props?.accessibilityRole==='progressbar').props.accessibilityValue.now,25);
  assert.ok(downloading.some(node=>node.type==='Text' && node.props.children.join('')==='Downloading · 25 of 100 Flights'));
});

test('update banner opens only the supplied validated store link and persists dismissal per build', async () => {
  const calls = [], saved = [];
  const release = {version:'0.32.0', build:70, download_url:'https://testflight.apple.com/join/test', dismissalKey:'mobile-update:testflight:0.32.0:70'};
  let hook=0;
  const Banner = loadJsxModule(new URL('../app/updates/UpdateAvailable.js', import.meta.url), {
    react:{...require('react'),useEffect:()=>{},useState:()=>[hook++===0?release:false,()=>{}]},
    'react-native':{View:'View',Platform:{OS:'ios'},Linking:{openURL:async url=>calls.push(url)},Alert:{alert:()=>{}}},
    'react-native-safe-area-context':{SafeAreaView:'SafeArea'},
    '@react-native-async-storage/async-storage':{setItem:async(...args)=>saved.push(args)},
    'expo-application':{},'expo-constants':{},'../api/axiosConfig':{},
    '../components/AppText':'Text','../components/PlatformActionButton':'Button',
    '../theme/ThemeProvider':{useAppTheme:()=>({colors:{surface:'white',border:'gray'}})},
  });
  const tree = nodes(Banner({auth:{ready:true,token:'test-only'}}));
  await tree.find(node=>node.props?.title==='Update').props.onPress();
  assert.deepEqual(calls,[release.download_url]);
  await tree.find(node=>node.props?.title==='Not Now').props.onPress();
  assert.equal(saved[0][0],release.dismissalKey);
});
