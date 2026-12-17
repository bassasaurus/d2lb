import React, { useState } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Text from '../components/AppText';
import Card from '../components/Card';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { useTrainingNotifications } from '../context/AppProviders';
import useSetup from './useSetup';
import { IMPORT_INSTRUCTIONS, SETUP_CHOICES, WEBSITE, setupDestination } from './setup.mjs';

export default function SetupChecklist({ navigation, show = false }) {
  const setup = useSetup({ show });
  const { colors } = useAppTheme();
  const notifications = useTrainingNotifications();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const data = setup.data;
  if (!show && (!data?.visible || data.complete)) return null;
  const choose = key => { setChoosing(false); setup.update({ action: 'choose', path: key }); };
  const computer = data?.path === 'import' || data?.path === 'balances';
  const choices = data?.visible && (!data.path || choosing);
  return <Card testID="setup-checklist" style={{ marginBottom: 8 }}>
    <Text accessibilityRole="header" size={18} weight="600">{choices ? 'How Would You Like to Start?' : 'Your Setup'}</Text>
    {setup.loading && <Text color={colors.muted}>Checking Setup…</Text>}
    {!!setup.error && <View><Text accessibilityLiveRegion="polite" color={colors.danger}>{setup.error}</Text>
      <PlatformActionButton title="Try Again" variant="link" disabled={setup.busy} onPress={setup.refresh} /></View>}
    {setup.offline && <Text color={colors.muted}>Saved Progress · Connect to Update</Text>}
    {choices && <>
      <Text style={{ marginTop: 4 }}>Use the same account on web and mobile.</Text>
      {SETUP_CHOICES.map(choice => <View key={choice.key} style={{ marginTop: 8 }}>
        <PlatformActionButton title={choice.title} variant="outlined" disabled={setup.busy} onPress={() => choose(choice.key)} />
        <Text size={14} color={colors.muted} style={{ marginTop: 2 }}>{choice.text}</Text>
      </View>)}
    </>}
    {data?.path && !choosing && <>
      <Text color={colors.muted} style={{ marginTop: 4 }}>{data.complete ? 'Setup Complete' : `${data.completed} of ${data.total} Required Steps Complete`}</Text>
      {computer && <View style={{ marginTop: 8 }}>
        <Text weight="600">{data.path === 'import' ? 'Import From a Computer' : 'Enter Previous Totals From a Computer'}</Text>
        <Text style={{ marginTop: 4 }}>{data.path === 'import' ? IMPORT_INSTRUCTIONS : 'Sign in to direct2logbook.com from a computer using the same account to enter Previous Aircraft Totals. Your totals will sync to this app.'}</Text>
        <PlatformActionButton title={copied ? 'Copied' : 'Copy Website Link'} variant="link" onPress={async () => {
          try { await Clipboard.setStringAsync(WEBSITE); setCopied(true); setCopyError(false); } catch { setCopyError(true); }
        }} />
        {copyError && <Text color={colors.muted}>{WEBSITE}</Text>}
      </View>}
      {data.steps.map(step => <View key={step.kind} style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 6 }}>
        <Text weight="600">{step.done ? '✓ ' : ''}{step.label}{step.optional ? ' · Optional' : ''}{step.skipped ? ' · Skipped' : ''}</Text>
        {!step.done && !['import', 'balances'].includes(step.kind) && <PlatformActionButton title={step.kind === 'defaults' ? 'Set Flight Defaults' : step.label}
          variant="link" onPress={() => navigation.navigate(...setupDestination(step.kind === 'training' && !data.steps.some(item => item.kind === 'instructor' && item.done) ? 'instructor' : step.kind))} />}
        {!step.done && step.kind === 'defaults' && <PlatformActionButton title="Skip for Now" variant="link" disabled={setup.busy}
          onPress={() => setup.update({ action: 'skip_defaults' })} />}
      </View>)}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 6 }}>
        <Text weight="600">{notifications?.status === 'enabled' ? '✓ ' : ''}Training Notifications · Optional</Text>
        <Text size={14} color={colors.muted}>Get notified about signature requests and signed training records.</Text>
        {notifications?.status !== 'enabled' && <PlatformActionButton title="Notification Settings" variant="link"
          onPress={() => navigation.navigate('MainDrawer', { screen: 'Settings' })} />}
      </View>
      <PlatformActionButton title="Choose Another Starting Point" variant="link" disabled={setup.busy} onPress={() => setChoosing(true)} />
    </>}
    {data?.visible && <PlatformActionButton title={choosing ? 'Cancel' : data.complete ? 'Done' : computer ? 'I’ll Do This Later' : 'Skip for Now'} variant="link"
      disabled={setup.busy} onPress={() => choosing ? setChoosing(false) : setup.update({ action: 'dismiss' })} />}
    {show && data?.visible === false && <PlatformActionButton title="Reopen Setup" variant="link" disabled={setup.busy} onPress={() => setup.update({ action: 'restore' })} />}
  </Card>;
}
