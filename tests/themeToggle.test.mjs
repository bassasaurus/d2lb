import test from 'node:test';
import assert from 'node:assert/strict';
import {bootstrapAppearanceIcons} from '../app/theme/bootstrapAppearanceIcons.mjs';
import {loadJsxModule} from './helpers/jsxModule.mjs';
for(const [preference,next] of [['system','light'],['light','dark'],['dark','system']]){
 test(`logbook theme control saves ${next} after ${preference}`,async()=>{
  let saved;
  const Toggle=loadJsxModule(new URL('../app/components/ThemeToggle.js',import.meta.url),{
   'react-native':{Pressable:'Pressable',Platform:{OS:'android'},Alert:{}},
   'react-native-svg':{SvgXml:'BootstrapIcon'},
   expo:{requireOptionalNativeModule:()=>null},
   '../theme/ThemeProvider':{useAppTheme:()=>({preference,saving:false,colors:{appearanceText:'#abc'},setPreference:async value=>{saved=value;}})},
  });
  const tree=Toggle();
  assert.match(tree.props.accessibilityLabel,new RegExp(`Theme: ${preference}`,'i'));
  await tree.props.onPress();
  assert.equal(saved,next);
  assert.equal(tree.props.style.minHeight,44);
  assert.equal(tree.props.children.type,'BootstrapIcon');
  assert.equal(tree.props.children.props.xml,bootstrapAppearanceIcons[preference]);
  assert.equal(tree.props.children.props.color,'#abc');
  assert.equal(tree.props.children.props.width,23);
 });
}

for(const nativeAvailable of [true,false]){
 test(`iOS appearance icons support native symbols: ${nativeAvailable}`,()=>{
  const Toggle=loadJsxModule(new URL('../app/components/ThemeToggle.js',import.meta.url),{
   'react-native':{Pressable:'Pressable',Platform:{OS:'ios'},Alert:{}},
   'react-native-svg':{SvgXml:'BootstrapIcon'},
   expo:{requireOptionalNativeModule:()=>nativeAvailable?{}:null},
   'expo-symbols':{SymbolView:'NativeSymbol'},
   '@expo/vector-icons':{Ionicons:'AppleFallback',MaterialIcons:'MaterialIcon'},
   '../theme/ThemeProvider':{useAppTheme:()=>({preference:'system',saving:false,colors:{appearanceText:'#abc'}})},
  });
  const icon=Toggle().props.children;
  assert.equal(icon.type,nativeAvailable?'NativeSymbol':'AppleFallback');
  assert.equal(icon.props.name,nativeAvailable?'circle.lefthalf.filled':'contrast');
 });
}
