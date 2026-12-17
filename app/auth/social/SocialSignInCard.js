import React, { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import Card from '../../components/Card';
import Text from '../../components/AppText';
import AppTextInput from '../../components/AppTextInput';
import Checkbox from '../../components/Checkbox';
import PlatformActionButton from '../../components/PlatformActionButton';
import { useAppTheme } from '../../theme/ThemeProvider';
import { openPublicDocument } from '../../settings/publicDocuments';
import api from '../../api/axiosConfig';
import { session, authOrigin, revocations } from '../session';
import { acceptDeviceSession } from '../acceptDeviceSession.mjs';
import { deviceMetadata } from '../deviceMetadata';
import { bindAccountScope } from '../../storage/flights';
import * as native from './nativeProvider';
import { createSocialFlow, socialCanceled, socialError } from './flow.mjs';

export default function SocialSignInCard({ disabled = false, onActive = () => {} }) {
  const { colors, isDark } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const [waitingProvider, setWaitingProvider] = useState(false);
  const [signup, setSignup] = useState(null);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const flow = useRef(null);
  if (!flow.current) flow.current = createSocialFlow({ api, native, session, device: deviceMetadata, onProviderWaiting: setWaitingProvider,
    accept: (data, expected) => acceptDeviceSession(data, expected, {
      bind: (token, id) => bindAccountScope(token, id, { refreshFlights: true }), save: session.signIn,
      revoke: token => revocations.enqueue(authOrigin, token),
    }) });
  const run = async action => {
    if (busy || disabled) return;
    setBusy(true); setError(''); onActive(true);
    try {
      const result = await action();
      if (result?.signup) { setSignup(result.signup); setTerms(false); }
      else onActive(false);
    } catch (failure) {
      if (!socialCanceled(failure)) setError(socialError(failure));
      // A failed/expired proof is restarted rather than cached or queued offline.
      flow.current.cancel(); setSignup(null); onActive(false);
    } finally { setBusy(false); }
  };
  return <Card style={{ marginTop: 14, marginBottom: 4, gap: 8, borderWidth: 0, backgroundColor: 'transparent' }}>
    <Text accessibilityRole="header" size={18} weight="600" style={{ textAlign: 'center', marginBottom: signup ? 0 : 8 }}>{signup ? 'Create Your Account' : 'Sign In or Sign Up'}</Text>
    {!signup && <>
      <native.ProviderButton isDark={isDark} disabled={disabled || busy}
        onPress={() => native.requiresBuild
          ? Alert.alert('Development Build Required', 'Use the development build to sign in with your provider.')
          : run(() => flow.current.start())} />
    </>}
    {waitingProvider && <>
      <Text accessibilityLiveRegion="polite" color={colors.muted} style={{ textAlign: 'center' }}>Waiting for {native.providerName}…</Text>
      <PlatformActionButton title="Cancel Sign-In" variant="link" onPress={() => flow.current.cancel()} />
    </>}
    {signup && <>
      <Text>{signup.email}</Text>
      <AppTextInput testID="signup-first-name" accessibilityLabel="First Name" placeholder="First Name" value={signup.first_name} maxLength={30}
        autoComplete="given-name" onChangeText={first_name => setSignup(value => ({ ...value, first_name }))} />
      <AppTextInput testID="signup-last-name" accessibilityLabel="Last Name" placeholder="Last Name" value={signup.last_name} maxLength={30}
        autoComplete="family-name" onChangeText={last_name => setSignup(value => ({ ...value, last_name }))} />
      <Checkbox label="I Agree to the Terms of Service" isChecked={terms} disabled={busy} onPress={() => setTerms(value => !value)} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
        <PlatformActionButton title="Terms of Service" variant="link" onPress={() => openPublicDocument('terms', isDark)} />
        <PlatformActionButton title="Privacy" variant="link" onPress={() => openPublicDocument('privacy', isDark)} />
      </View>
      <PlatformActionButton title={busy ? 'Creating Account…' : 'Create Account'} disabled={busy || !terms || !signup.first_name.trim() || !signup.last_name.trim()}
        onPress={() => run(() => flow.current.signup({ ...signup, accept_terms: terms }))} />
      <PlatformActionButton title="Cancel" variant="link" disabled={busy} onPress={() => { flow.current.cancel(); setSignup(null); setTerms(false); setError(''); onActive(false); }} />
    </>}
    {!!error && <Text accessibilityLiveRegion="polite" color={colors.danger}>{error}</Text>}
  </Card>;
}
