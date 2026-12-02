import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFocusEffect} from '@react-navigation/native';
import {WebView} from 'react-native-webview';
import * as Sentry from '@sentry/react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {session} from '../auth/session';
import {downloadEndorsementPdf,shareEndorsementPdf} from './endorsementPdfFiles';
import {allowedPdfNavigation} from './endorsementPdf.mjs';

export default function EndorsementPdfScreen({route}){
  const {colors}=useAppTheme(),id=route.params.id;
  const insets=useSafeAreaInsets();
  const [document,setDocument]=useState(null),[message,setMessage]=useState(''),[retry,setRetry]=useState(0),[sharing,setSharing]=useState(false);
  const current=useRef(null),active=useRef(false),working=useRef(false);
  useFocusEffect(useCallback(()=>{const replay=Sentry.getReplay?.();replay?.pause();return()=>replay?.resume();},[]));
  useEffect(()=>{
    let live=true;active.current=true;setMessage('');setDocument(null);
    const unsubscribe=session.subscribe(()=>{if(current.current){current.current.dispose().catch(()=>{});current.current=null;setDocument(null);setMessage('Account Changed. Reopen the Endorsement.');}});
    downloadEndorsementPdf(id).then(file=>{if(!live){file.dispose().catch(()=>{});return;}current.current=file;setDocument(file);})
      .catch(error=>{if(live)setMessage(error.response?.status===403?'This Endorsement Has Expired. PDF Viewing Is Unavailable.':'Could Not Load the PDF. Check Your Connection and Retry.');});
    return()=>{live=false;active.current=false;unsubscribe();current.current?.dispose().catch(()=>{});current.current=null;};
  },[id,retry]);
  const share=async()=>{
    if(working.current)return;working.current=true;setSharing(true);setMessage('');
    try{await shareEndorsementPdf(id);}catch(error){if(active.current)setMessage(error.response?.status===403?'This Endorsement Has Expired. PDF Sharing Is Unavailable.':error.message || 'Could Not Share PDF. Please Retry.');}
    finally{working.current=false;if(active.current)setSharing(false);}
  };
  return <View style={{flex:1,backgroundColor:colors.background,paddingTop:12,paddingBottom:12+insets.bottom,paddingLeft:12+insets.left,paddingRight:12+insets.right}}>
    {!document?<Card><Text>{message || 'Loading PDF…'}</Text>{!!message && <PlatformActionButton title="Retry" onPress={()=>setRetry(value=>value+1)} />}</Card>:<>
      <Text numberOfLines={2} style={{marginBottom:8}}>{document.name}</Text>
      <Sentry.Mask style={{flex:1}}><WebView key={document.uri} source={{uri:document.uri}} allowingReadAccessToURL={document.directory}
        originWhitelist={['file://*']} javaScriptEnabled={false} incognito cacheEnabled={false}
        onShouldStartLoadWithRequest={request=>allowedPdfNavigation(request.url,document.uri)}
        onError={()=>setMessage('Could Not Display the PDF. Go Back and Retry.')}
        style={{flex:1,backgroundColor:colors.surface}} accessibilityLabel="Endorsement PDF" /></Sentry.Mask>
      {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite">{message}</Text>}
      <PlatformActionButton title={sharing?'Preparing PDF…':'Share PDF'} disabled={sharing} onPress={share} />
    </>}
  </View>;
}
