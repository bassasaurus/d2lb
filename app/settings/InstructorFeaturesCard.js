import React, { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Pressable, View, DeviceEventEmitter } from 'react-native';
import Card from '../components/Card';
import MonthYearPicker from './MonthYearPicker';
import Text from '../components/AppText';
import Checkbox from '../components/Checkbox';
import AppTextInput from '../components/AppTextInput';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { flightScope, flightStore } from '../storage/flights';
import { session } from '../auth/session';
import api from '../api/axiosConfig';
import { instructorCertificateError, instructorAttestationRequired, instructorSettingsPayload, INSTRUCTOR_SETTINGS_CONFIG, INSTRUCTOR_ATTESTATION, certificateInput } from './instructorSettings.mjs';

export default function InstructorFeaturesCard() {
  const isFocused = useIsFocused();
  const { colors } = useAppTheme();
  const [values, setValues] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [attested, setAttested] = useState(false);
  const account = useRef(null);
  const working = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    generation.current += 1;
    setBusy(working.current);
    setValues(null); setSaved(null); setAttested(false); setMessage('');
    (async () => {
      const scope = await flightScope();
      const token = await session.getToken();
      if (!active || await flightScope() !== scope) return;
      account.current = scope;
      try {
        const { data } = await api.get('/api/mobile/instructor-settings/', { ...INSTRUCTOR_SETTINGS_CONFIG, pinnedToken: token });
        if (!active || await flightScope() !== scope) return;
        await (await flightStore()).cacheReference(scope,'instructor-availability',[{enabled:data.cfi_features_enabled===true}]);
        if (!active || await flightScope() !== scope) return;
        setValues(data);setSaved(data);
      } catch { if (active) setMessage('Could Not Load Instructor Settings. Check Your Connection and Retry.'); }
    })().catch(() => { if (active) setMessage('Could Not Load Instructor Settings.'); });
    return () => {active = false;account.current = null;};
  }, [isFocused, retry]);
  const error = values?.cfi_features_enabled ? instructorCertificateError(values) : '';
  const needsAttestation = instructorAttestationRequired(values, saved);
  const attestationMissing = needsAttestation && !attested;
  const changed = values && JSON.stringify(values) !== JSON.stringify(saved);
  const save = async () => {
    if (!changed || error || attestationMissing || working.current || !account.current) return;
    const scope = account.current;
    const version = generation.current;
    working.current = true;setBusy(true);setMessage('');
    try {
      const token = await session.getToken();
      if (await flightScope() !== scope) return;
      const { data } = await api.patch('/api/mobile/instructor-settings/', instructorSettingsPayload(values, attested), { ...INSTRUCTOR_SETTINGS_CONFIG, pinnedToken: token });
      if (generation.current !== version || account.current !== scope || await flightScope() !== scope) return;
      await (await flightStore()).cacheReference(scope,'instructor-availability',[{enabled:data.cfi_features_enabled===true}]);
      if (generation.current !== version || account.current !== scope || await flightScope() !== scope) return;
      setValues(data);setSaved(data);setAttested(false);DeviceEventEmitter.emit('instructor-settings-updated');
    } catch (failure) {
      if (generation.current === version && account.current === scope) setMessage(failure.response?.status === 400
        ? Object.values(failure.response.data).flat().join(' ')
        : 'Not Saved. Check Your Connection and Retry.');
    } finally {
      working.current = false;
      if (account.current === scope) setBusy(false);
    }
  };
  const edit = patch => {setValues(current => ({...current,...patch}));setMessage('');};
  return <Card style={{ marginBottom: 12 }}>
    <Text accessibilityRole="header" size={18} weight="600">Instructor Features</Text>
    {!values ? <>
      <Text color={message ? colors.danger : colors.muted} style={{ marginTop: 8 }}>{message || 'Loading…'}</Text>
      {!!message && <PlatformActionButton title="Retry" variant="text" onPress={() => setRetry(current => current + 1)} />}
    </> : <>
      <Checkbox label="Enable Instructor Features" isChecked={values.cfi_features_enabled} disabled={busy}
        onPress={() => edit({cfi_features_enabled:!values.cfi_features_enabled})} />
      {values.cfi_features_enabled && <>
      <Text weight="600" style={{ marginTop: 2 }}>Instructor Type</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
        {[['flight_instructor','Flight Instructor'],['ground_instructor','Ground Instructor']].map(([key,label]) =>
          <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:values.instructor_kind === key,disabled:busy}}
            disabled={busy} onPress={() => edit({instructor_kind:key})}
            style={{ borderWidth: 1, borderRadius: 8, minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, backgroundColor:values.instructor_kind === key ? colors.selected : colors.surface, borderColor:values.instructor_kind === key ? colors.selectedBorder : colors.border }}>
            <Text color={values.instructor_kind === key ? colors.selectedText : colors.selectionText}>{label}</Text>
          </Pressable>)}
      </View>
      <Text weight="600" style={{ marginTop: 8 }}>Certificate Number</Text>
      <AppTextInput style={{ marginTop: 4 }} accessibilityLabel="Certificate Number" placeholder="Certificate Number" value={values.instructor_certificate_number}
        editable={!busy} autoCapitalize="characters" autoCorrect={false} maxLength={40} isValid={!error}
        onChangeText={value => edit({instructor_certificate_number:certificateInput(value)})} />
      <Text size={12} color={colors.muted} style={{ lineHeight: 15, marginTop: 3 }}>Stored as Encrypted Data.{'\n'}Prefills Endorsements You Initiate for Students</Text>
      {values.instructor_kind === 'flight_instructor' && <>
        <Text weight="600" style={{ marginTop: 8 }}>Instructor Date</Text>
        <View style={{ flexDirection:'row',flexWrap:'wrap',gap:6,marginVertical:4 }}>
          {[['RE','Recent Experience'],['Exp.','Certificate Expiration']].map(([key,label]) => <Pressable key={key} accessibilityRole="radio"
            accessibilityState={{checked:values.instructor_date_type === key,disabled:busy}} disabled={busy}
            onPress={() => edit({instructor_date_type:key})}
            style={{borderWidth:1,borderRadius:8,padding:10,backgroundColor:values.instructor_date_type === key ? colors.selected : colors.surface, borderColor:values.instructor_date_type === key ? colors.selectedBorder : colors.border}}>
            <Text color={values.instructor_date_type === key ? colors.selectedText : colors.selectionText}>{label}</Text>
          </Pressable>)}
        </View>
        <MonthYearPicker value={values.instructor_end_date} disabled={busy} onChange={value => edit({instructor_end_date:value})} />
      </>}
      {!!error && <Text size={13} color={colors.danger} accessibilityLiveRegion="polite">{error}</Text>}
      {needsAttestation && <View style={{ marginTop: 8 }}>
        <Checkbox label={values.attestation_text || INSTRUCTOR_ATTESTATION} multiline
          isChecked={attested} isValid={attested} disabled={busy} onPress={() => setAttested(current => !current)} />
      </View>}
      </>}
      {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite">{message}</Text>}
      <PlatformActionButton style={{ marginTop: 12 }} title={busy ? 'Saving…' : changed ? 'Save' : 'Saved'} disabled={busy || !changed || Boolean(error) || attestationMissing} onPress={save} />
    </>}
  </Card>;
}
