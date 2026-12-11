import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Modal, Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import api from '../api/axiosConfig';
import AppText from '../components/AppText';
import Card from '../components/Card';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { availableRelease, releaseChannel } from './releasePolicy.mjs';

const UpdateContext = createContext({ release: null, opening: false, open: () => {} });
export const useAppUpdate = () => useContext(UpdateContext);

export default function UpdateAvailable({ auth, children }) {
  const [release, setRelease] = useState(null);
  const [opening, setOpening] = useState(false);
  const [popupVisible, setPopupVisible] = useState(false);
  const { colors } = useAppTheme();
  useEffect(() => {
    setRelease(null);
    setPopupVisible(false);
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
        const { data } = await api.get('/api/mobile/releases/', { params: { channel, version, build }, pinnedToken: auth.token });
        const candidate = availableRelease(data, channel);
        const dismissed = candidate && await AsyncStorage.getItem(candidate.dismissalKey);
        if (active) {
          // Dismissing the popup must not remove the drawer's Update link.
          setRelease(candidate);
          setPopupVisible(Boolean(candidate && !dismissed));
        }
        nextCheck = Date.now() + 6 * 60 * 60 * 1000;
      } catch { /* Keep logging available when the release service or store is offline. */ }
      finally { checking = false; }
    }
    check();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    return () => { active = false; subscription.remove(); };
  }, [auth.ready, auth.token, auth.version]);

  async function dismiss() {
    if (!release) return;
    setPopupVisible(false);
    try { await AsyncStorage.setItem(release.dismissalKey, 'dismissed'); } catch { /* Session dismissal still works. */ }
  }
  async function open() {
    if (!release || opening) return;
    setOpening(true);
    try { await Linking.openURL(release.download_url); await dismiss(); }
    catch { Alert.alert('Could Not Open Download', 'Please open TestFlight or your app store to check for updates.'); }
    finally { setOpening(false); }
  }
  return <UpdateContext.Provider value={{ release, opening, open }}>
    {children}
    {release && popupVisible && <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <Card testID="app-update-popup" accessibilityViewIsModal style={{ width: '100%', maxWidth: 360, padding: 16, gap: 12 }}>
          <AppText accessibilityRole="header" size={20} weight="600">Update Available</AppText>
          <AppText>Version {release.version} Is Ready to Download.</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 12 }}>
            <PlatformActionButton title="Not Now" variant="text" onPress={dismiss} />
            <PlatformActionButton title="Update" onPress={open} disabled={opening} />
          </View>
        </Card>
      </View>
    </Modal>}
  </UpdateContext.Provider>;
}
