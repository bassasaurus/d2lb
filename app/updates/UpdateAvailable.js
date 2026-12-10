import React, { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import api from '../api/axiosConfig';
import AppText from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { availableRelease, releaseChannel } from './releasePolicy.mjs';

export default function UpdateAvailable({ auth }) {
  const [release, setRelease] = useState(null);
  const [opening, setOpening] = useState(false);
  const { colors } = useAppTheme();
  useEffect(() => {
    setRelease(null);
    if (!auth.ready || !auth.token || __DEV__) return;
    let active = true, checking = false, nextCheck = 0;
    async function check() {
      if (!active || checking || Date.now() < nextCheck) return;
      checking = true;
      // Connection failures stay quiet and never interfere with offline logging.
      nextCheck = Date.now() + 15 * 60 * 1000;
      try {
        const releaseType = Platform.OS === 'ios' ? await Application.getIosApplicationReleaseTypeAsync() : null;
        const storeEnvironment = Platform.OS === 'ios' ? await Application.getAppleStoreEnvironmentAsync() : null;
        const channel = releaseChannel({ platform: Platform.OS, development: __DEV__, releaseType, storeEnvironment,
          configured: Constants.expoConfig?.extra?.updateChannel });
        const version = Application.nativeApplicationVersion, build = Application.nativeBuildVersion;
        if (!channel || !version || !build) return;
        const { data } = await api.get('/api/mobile/releases/', { params: { channel, version, build } });
        const candidate = availableRelease(data, channel);
        const dismissed = candidate && await AsyncStorage.getItem(candidate.dismissalKey);
        if (active) setRelease(dismissed ? null : candidate);
        nextCheck = Date.now() + 6 * 60 * 60 * 1000;
      } catch { /* Keep logging available when the release service or store is offline. */ }
      finally { checking = false; }
    }
    check();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    return () => { active = false; subscription.remove(); };
  }, [auth.ready, auth.token, auth.version]);

  if (!release) return null;
  async function dismiss() {
    const current = release;
    setRelease(null);
    try { await AsyncStorage.setItem(current.dismissalKey, 'dismissed'); } catch { /* Session dismissal still works. */ }
  }
  async function open() {
    setOpening(true);
    try { await Linking.openURL(release.download_url); }
    catch { Alert.alert('Could Not Open Download', 'Please open TestFlight or your app store to check for updates.'); }
    finally { setOpening(false); }
  }
  return <SafeAreaView edges={['top']} style={{ backgroundColor: colors.surface }}>
    <View testID="app-update-banner" accessibilityLiveRegion="polite" style={{ paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border }}>
      <AppText weight="600">Update Available · {release.version}</AppText>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <PlatformActionButton title="Update" variant="text" disabled={opening} onPress={open} />
        <PlatformActionButton title="Not Now" variant="text" onPress={dismiss} />
      </View>
    </View>
  </SafeAreaView>;
}
