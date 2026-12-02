import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import * as Sharing from 'expo-sharing';
import {AppState} from 'react-native';
import api from '../api/axiosConfig';
import {session} from '../auth/session';
import {prepareEndorsementPdf,bytesToBase64} from './endorsementPdf.mjs';

const root=()=>`${FileSystem.cacheDirectory}endorsement-pdfs/`;
const lifetime=60*60*1000;
const remove=uri=>FileSystem.deleteAsync(uri,{idempotent:true});
let observed=session.snapshot();
session.subscribe(next=>{if(next.token!==observed.token){remove(root()).catch(()=>{});observed=next;}});
async function prune(){
  await FileSystem.makeDirectoryAsync(root(),{intermediates:true});
  for(const name of await FileSystem.readDirectoryAsync(root())){
    const created=Number(name.split('-')[0]);
    if(!created || Date.now()-created>lifetime)await remove(root()+name).catch(()=>{});
  }
}
AppState.addEventListener('change',state=>{if(state==='active')prune().catch(()=>{});});

export async function downloadEndorsementPdf(id){
  if(!Number.isSafeInteger(id) || id<1)throw new Error('Reopen the Endorsement.');
  const token=await session.getToken(),version=session.snapshot().version;
  const current=async()=>Boolean(token) && session.snapshot().token===token && session.snapshot().version===version;
  await prune();
  return prepareEndorsementPdf({current,
    download:()=>api.get(`/api/mobile/endorsements/${id}/pdf/`,{responseType:'arraybuffer',headers:{Accept:'application/pdf, application/json','Cache-Control':'no-cache'},pinnedToken:token}),
    write:async(name,bytes)=>{
      const directory=`${root()}${Date.now()}-${Crypto.randomUUID()}/`,uri=directory+name;
      const dispose=()=>remove(directory);
      try{await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
        await FileSystem.writeAsStringAsync(uri,bytesToBase64(bytes),{encoding:FileSystem.EncodingType.Base64});
        setTimeout(()=>dispose().catch(()=>{}),lifetime);
        return {uri,directory,dispose};}
      catch(error){await dispose();throw error;}
    },
  });
}

export async function openEndorsementPdfAndroid(id){
  const document=await downloadEndorsementPdf(id);
  try{
    const {startActivityAsync}=require('expo-intent-launcher');
    const uri=await FileSystem.getContentUriAsync(document.uri);
    await document.assertCurrent();
    await startActivityAsync('android.intent.action.VIEW',{data:uri,type:'application/pdf',flags:1});
  }catch(error){await document.dispose();
    if(error.response || /Account Changed/.test(error.message))throw error;
    throw new Error('No PDF Viewer Is Available. Use Share PDF to Choose an App.');}
}

export async function shareEndorsementPdf(id){
  if(!await Sharing.isAvailableAsync())throw new Error('PDF Sharing Is Unavailable on This Device.');
  const document=await downloadEndorsementPdf(id);
  try{await document.assertCurrent();await Sharing.shareAsync(document.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:document.name});}
  catch(error){await document.dispose();throw error;}
  // Receivers may read asynchronously. Prune private cache files after one hour or on logout.
}
