import React, {useCallback, useState} from 'react';
import {Alert, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {File, Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {withScrollOverflow} from '../components/OverflowLists';
import {ScrollView} from 'react-native';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {flightScope} from '../storage/flights';
import {session} from '../auth/session';
import api from '../api/axiosConfig';
import {formatDate} from '../formatting/dates.mjs';
const OverflowScrollView=withScrollOverflow(ScrollView);
export default function TrainingScreen({navigation}) {
  const {colors}=useAppTheme();
  const [pending,setPending]=useState([]), [rows,setRows]=useState([]), [page,setPage]=useState(1), [pages,setPages]=useState(1), [error,setError]=useState(''), [open,setOpen]=useState(null), [busy,setBusy]=useState(false);
  useFocusEffect(useCallback(()=>{
    let active=true;
    (async()=>{
      const scope=await flightScope(),token=await session.getToken();
      const response=await api.get(`/api/mobile/endorsements/?page=${page}`,{pinnedToken:token});
      if(active && await flightScope()===scope){setRows(response.data.endorsements);setPending(response.data.invitations || []);setPages(response.data.pages);setError('');}
    })().catch(()=>{if(active)setError('Connect to load signed endorsements. Your emailed copies remain available.');});
    return()=>{active=false;};
  },[page]));
  const download=async row=>{
    setBusy(true);let file;
    try {
      const scope=await flightScope(),token=await session.getToken();
      const response=await api.get(`/api/mobile/endorsements/${row.id}/pdf/`,{responseType:'arraybuffer',pinnedToken:token});
      if(await flightScope()!==scope)return;
      file=new File(Paths.cache,`endorsement-${row.id}.pdf`);file.create({overwrite:true});file.write(new Uint8Array(response.data));
      await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf'});
    } catch {Alert.alert('PDF unavailable','Connect and try again. Copies are also sent by email.');}
    finally {try {file?.delete();} catch {/* Temporary copy cleanup. */}setBusy(false);}
  };
  return <OverflowScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{padding:16,gap:12}}>
    <Card><Text size={20} weight="600">Endorsements</Text><PlatformActionButton title="Add from Training" variant="text" onPress={()=>navigation.navigate('EndorsementCreate')} />
      <Text color={colors.muted}>Formal endorsements, including BFR and IPC, are kept here. Add signed Lesson Details from a flight's detail page.</Text></Card>
    {!!error && <Text color={colors.danger}>{error}</Text>}
    {pending.map(row=><Card key={`pending-${row.id}`}><Text weight="600">{row.kind_label || row.kind}</Text><Text color={colors.muted}>Awaiting Instructor Signature · Link expires {formatDate(row.expires_at)}</Text>
      <PlatformActionButton title="Resend" variant="text" disabled={busy} onPress={async()=>{
        setBusy(true);
        try {const token=await session.getToken();await api.post(`/api/mobile/endorsements/invitations/${row.id}/resend/`,{}, {pinnedToken:token});Alert.alert('Invitation Resent','Use the newest email link.');}
        catch(failure){Alert.alert('Could not resend',failure.response?.data?.detail || 'Connect and try again.');}
        finally{setBusy(false);}
      }} /></Card>)}
    {!rows.length && !pending.length && !error && <Text color={colors.muted}>No endorsements recorded.</Text>}
    {rows.map(row=><Card key={row.id}>
      <PlatformActionButton title={`${row.kind_label || row.kind} — ${formatDate(row.completed_date)}`} variant="text" onPress={()=>setOpen(open===row.id?null:row.id)} />
      {!!row.invalidation && <Text color={colors.danger}>Invalidated · {row.invalidation.reason}</Text>}
      {!!row.replaced_by_id && <Text color={colors.warning}>Replaced by endorsement {row.replaced_by_id}</Text>}
      {open===row.id && <View style={{gap:8}}><Text>{row.body}</Text>{!!(row.document.authorization_endorsement_date || row.document.authorization_training_date) && <Text>Authorization Until {formatDate(row.document.authorization_expires)}</Text>}<Text>{row.document.instructor_name} · {row.document.instructor_certificate}</Text>
        {!!row.flight_index && <Text color={colors.muted}>Flight index {row.flight_reference || row.flight_index}</Text>}
        <PlatformActionButton title="Download / Print PDF" variant="text" disabled={busy} onPress={()=>download(row)} />
      </View>}
    </Card>)}
    <View style={{flexDirection:'row',justifyContent:'space-between'}}>
      <PlatformActionButton title="Previous" variant="text" disabled={page===1} onPress={()=>setPage(value=>value-1)} />
      <Text>{page} / {pages}</Text><PlatformActionButton title="Next" variant="text" disabled={page>=pages} onPress={()=>setPage(value=>value+1)} />
    </View>
  </OverflowScrollView>;
}
