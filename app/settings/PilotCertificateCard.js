import React, { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import Card from '../components/Card';
import Text from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { flightScope } from '../storage/flights';
import { session } from '../auth/session';
import api from '../api/axiosConfig';
import { certificateInput } from './instructorSettings.mjs';

export default function PilotCertificateCard() {
  const focused = useIsFocused();
  const { colors } = useAppTheme();
  const [value,setValue] = useState(null), [saved,setSaved] = useState(null);
  const [busy,setBusy] = useState(false), [message,setMessage] = useState('');
  const [retry,setRetry] = useState(0);
  const account = useRef(null), generation = useRef(0), working = useRef(false);
  useEffect(() => {
    if (!focused) return;
    let active = true;
    generation.current += 1;
    setValue(null);setSaved(null);setMessage('');setBusy(working.current);
    (async () => {
      const scope = await flightScope(), token = await session.getToken();
      if (!active || await flightScope() !== scope) return;
      account.current = scope;
      try {
        const {data} = await api.get('/api/mobile/certificate-settings/',{pinnedToken:token});
        if (!active || await flightScope() !== scope) return;
        setValue(data.pilot_certificate_number);setSaved(data.pilot_certificate_number);
      } catch { if (active) setMessage('Could Not Load Certificate Settings. Check Your Connection and Retry.'); }
    })().catch(() => { if (active) setMessage('Could Not Load Certificate Settings.'); });
    return () => { active = false;account.current = null; };
  },[focused,retry]);
  const changed = value !== null && value !== saved;
  const invalid = value !== null && value.trim().length > 40;
  const save = async () => {
    if (!changed || invalid || working.current || !account.current) return;
    const scope = account.current, version = generation.current;
    working.current = true;setBusy(true);setMessage('');
    try {
      const token = await session.getToken();
      if (await flightScope() !== scope) return;
      const {data} = await api.patch('/api/mobile/certificate-settings/',{pilot_certificate_number:value},{pinnedToken:token});
      if (generation.current !== version || account.current !== scope || await flightScope() !== scope) return;
      setValue(data.pilot_certificate_number);setSaved(data.pilot_certificate_number);
    } catch (failure) {
      if (generation.current === version && account.current === scope) setMessage(failure.response?.status === 400
        ? Object.values(failure.response.data).flat().join(' ')
        : 'Not Saved. Check Your Connection and Retry.');
    } finally { working.current = false;if (account.current === scope) setBusy(false); }
  };
  return <Card style={{marginBottom:12}}>
    <Text accessibilityRole="header" size={18} weight="600">Pilot Certificate</Text>
    {value === null ? <>
      <Text color={message ? colors.danger : colors.muted} style={{marginTop:8}}>{message || 'Loading…'}</Text>
      {!!message && <PlatformActionButton title="Retry" variant="text" onPress={()=>setRetry(current=>current+1)} />}
    </> : <>
      <Text weight="600" style={{marginTop:8}}>Pilot Certificate Number</Text>
      <AppTextInput accessibilityLabel="Pilot Certificate Number" placeholder="Certificate Number" value={value}
        editable={!busy} autoCapitalize="characters" autoCorrect={false} maxLength={40} isValid={!invalid}
        onChangeText={text=>{setValue(certificateInput(text));setMessage('');}} />
      <Text size={12} color={colors.muted} style={{lineHeight:15,marginTop:3}}>Stored as Encrypted Data.{'\n'}Prefills Endorsements You Request for Yourself.</Text>
      {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite">{message}</Text>}
      <PlatformActionButton style={{marginTop:12}} title={busy ? 'Saving…' : changed ? 'Save' : 'Saved'}
        disabled={busy || !changed || invalid} onPress={save} />
    </>}
  </Card>;
}
