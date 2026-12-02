import React,{useEffect,useRef,useState} from 'react';
import {View,Platform,useWindowDimensions} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import PlatformActionButton from '../components/PlatformActionButton';
import Text from '../components/AppText';
import {useAppTheme} from '../theme/ThemeProvider';
import {openEndorsementPdfAndroid,shareEndorsementPdf} from './endorsementPdfFiles';

export default function EndorsementPdfActions({record}) {
  const navigation=useNavigation();
  const {width,fontScale}=useWindowDimensions();
  const stackActions=width/fontScale<360;
  const {colors}=useAppTheme();const [busy,setBusy]=useState(''),[message,setMessage]=useState('');
  const working=useRef(false),active=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const allowed=record.can_download_pdf ?? record.can_open;
  if(!allowed)return null;
  const action=async type=>{
    if(type==='view' && Platform.OS==='ios'){navigation.navigate('EndorsementPDF',{id:record.id});return;}
    if(working.current)return;working.current=true;setBusy(type);setMessage('');
    try{await (type==='view'?openEndorsementPdfAndroid(record.id):shareEndorsementPdf(record.id));}
    catch(error){if(active.current)setMessage(error.response?.status===403?'This Endorsement Has Expired. PDF Viewing and Sharing Are Unavailable.':
      error.response?.status===404?'Endorsement Not Found. Refresh Training and Retry.':
      error.response?'Could Not Download the PDF. Check Your Connection and Retry.':error.message || 'Could Not Open the PDF. Please Retry.');}
    finally{working.current=false;if(active.current)setBusy('');}
  };
  return <View style={{marginTop:12}}>
    <View style={{flexDirection:stackActions?'column':'row',gap:12}}>
      <View style={{flex:stackActions?undefined:1}}><PlatformActionButton title={busy==='view'?'Opening PDF…':'View PDF'} disabled={!!busy} onPress={()=>action('view')} /></View>
      <View style={{flex:stackActions?undefined:1}}><PlatformActionButton title={busy==='share'?'Preparing PDF…':'Share PDF'} disabled={!!busy} onPress={()=>action('share')} /></View>
    </View>
    {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite">{message}</Text>}
  </View>;
}
