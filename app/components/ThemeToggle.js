import React from 'react';
import {Alert, Platform, Pressable} from 'react-native';
import {Ionicons, MaterialIcons} from '@expo/vector-icons';
import {requireOptionalNativeModule} from 'expo';
import {useAppTheme} from '../theme/ThemeProvider';
const NativeSymbol = Platform.OS === 'ios' && requireOptionalNativeModule('SymbolModule') ? require('expo-symbols').SymbolView : null;
const modes=['system','light','dark'];
const labels={system:'System',light:'Light',dark:'Dark'};
const icons={system:'brightness-auto',light:'light-mode',dark:'dark-mode'};
const appleIcons={system:'circle.lefthalf.filled',light:'sun.max.fill',dark:'moon.fill'};
const fallbackIcons={system:'contrast',light:'sunny',dark:'moon'};
export default function ThemeToggle(){
 const {preference,setPreference,saving,colors}=useAppTheme();
 const next=modes[(modes.indexOf(preference)+1)%modes.length];
 return <Pressable testID="logbook-theme-toggle" accessibilityRole="button"
 accessibilityLabel={`Theme: ${labels[preference]}. Switch to ${labels[next]}.`}
 accessibilityState={{disabled:saving}} disabled={saving}
 onPress={()=>setPreference(next).catch(()=>Alert.alert('Appearance not saved','Please try again. Your previous setting is unchanged.'))}
 style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
 {NativeSymbol ? <NativeSymbol name={appleIcons[preference]} size={23} tintColor={colors.appearanceText} accessible={false}/>
 : Platform.OS === 'ios' ? <Ionicons name={fallbackIcons[preference]} size={23} color={colors.appearanceText} accessible={false}/>
 : <MaterialIcons name={icons[preference]} size={23} color={colors.appearanceText} accessible={false}/>}
 </Pressable>;
}
