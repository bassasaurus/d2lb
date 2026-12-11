import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, DeviceEventEmitter, Linking, Platform } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import { updatePushClient, updatePushRelease, createUpdatePushOpener } from '../updates/updatePush.mjs';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import api from '../api/axiosConfig';
import { session } from '../auth/session';
import { createTrainingPushOpener, registerTrainingPush, trainingEventId } from './trainingPush.mjs';

export const trainingPushNavigation = createNavigationContainerRef();

async function loadNotifications() {
  // Older installed binaries continue working until the next native build.
  if (isRunningInExpoGo() || !requireOptionalNativeModule('ExpoPushTokenManager')) return null;
  return import('expo-notifications');
}

export default function useTrainingPush(auth) {
  const [status, setStatus] = useState('loading');
  const controls = useRef(null), opener = useRef(null);
  useEffect(() => {
    let live = true, running = false, notifications, listeners = [];
    const current = () => live && Boolean(auth.token?.startsWith('d2l_')) && session.snapshot().version === auth.version && session.snapshot().token === auth.token;
    const updateClient = updatePushClient({ platform: Platform.OS, development: __DEV__,
      configured: Constants.expoConfig?.extra?.updateChannel, version: Application.nativeApplicationVersion,
      build: Application.nativeBuildVersion });
    const register = token => api.post('/api/mobile/push-device/', { token,
      ...(updateClient ? { update_client: updateClient } : {}) }, { pinnedToken: auth.token });
    const unregister = () => api.delete('/api/mobile/push-device/', { pinnedToken: auth.token });
    const bridge = createTrainingPushOpener({ current, ready: () => trainingPushNavigation.isReady(),
      resolve: async id => (await api.get(`/api/mobile/push-events/${id}/`, { pinnedToken: auth.token })).data,
      navigate: target => trainingPushNavigation.navigate(target.screen, target.params),
      changed: () => DeviceEventEmitter.emit('training-updated'),
      unavailable: () => Alert.alert('Training Record Unavailable', 'This request may have expired or changed. Check your Training records.'),
      consumed: id => {
        // Do not reopen the last tapped alert on every subsequent cold start.
        notifications?.getLastNotificationResponseAsync().then(last => {
          if (current() && trainingEventId(last?.notification?.request?.content?.data) === id) return notifications.clearLastNotificationResponseAsync();
        }).catch(() => {});
      },
    });
    const updates = createUpdatePushOpener({ client: updateClient, current, open: url => Linking.openURL(url),
      unavailable: () => Alert.alert('Could Not Open Download', 'Open Google Play to check for the update.'),
      consumed: release => {
        notifications?.getLastNotificationResponseAsync().then(last => {
          const previous = updatePushRelease(last?.notification?.request?.content?.data, updateClient);
          if (current() && previous?.dismissalKey === release.dismissalKey) return notifications.clearLastNotificationResponseAsync();
        }).catch(() => {});
      },
    });
    const accept = data => { if (!updates.accept(data)) bridge.accept(data); };
    opener.current = bridge;
    const update = async (requestPermission = false) => {
      if (!current() || running || !notifications) return;
      running = true;
      try {
        const result = await registerTrainingPush({ notifications,
          projectId: Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId,
          iosSimulator: Platform.OS === 'ios' && !Device.isDevice,
          requestPermission, current, register, unregister });
        if (current()) setStatus(result);
      } catch {
        if (current()) setStatus('unavailable');
      } finally { running = false; }
    };
    controls.current = { enable: () => update(true) };
    // Preference is maintained by OS permission. Disabling through Settings
    // opens OS notification settings so foreground registration cannot reenable it.
    setStatus(auth.token ? 'loading' : 'off');
    if (auth.token?.startsWith('d2l_')) {
      (async () => {
        notifications = await loadNotifications();
        if (!current()) return;
        if (!notifications) { setStatus('needs-build'); return; }
        if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('training', {
          name: 'Training Signatures', importance: notifications.AndroidImportance.DEFAULT,
          lockscreenVisibility: notifications.AndroidNotificationVisibility.PRIVATE,
        });
        if (updateClient) await notifications.setNotificationChannelAsync('updates', {
          name: 'App Updates', importance: notifications.AndroidImportance.DEFAULT,
          lockscreenVisibility: notifications.AndroidNotificationVisibility.PRIVATE,
        });
        if (!current()) return;
        notifications.setNotificationHandler({ handleNotification: async notification => {
          const data = notification.request.content.data;
          const recognized = current() && Boolean(trainingEventId(data) || updatePushRelease(data, updateClient));
          return { shouldShowBanner: recognized, shouldShowList: recognized, shouldPlaySound: false, shouldSetBadge: false };
        } });
        listeners = [
          notifications.addNotificationResponseReceivedListener(response => accept(response.notification.request.content.data)),
          notifications.addNotificationReceivedListener(notification => {
            if (current() && trainingEventId(notification.request.content.data)) DeviceEventEmitter.emit('training-updated');
          }),
          notifications.addPushTokenListener(() => { void update(); }),
        ];
        const last = await notifications.getLastNotificationResponseAsync();
        if (current() && last) accept(last.notification.request.content.data);
        await update();
      })().catch(() => { if (current()) setStatus('unavailable'); });
    }
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') { void update(); void bridge.flush(); }
    });
    const network = NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable !== false) { void update(); void bridge.flush(); }
    });
    return () => { live = false; controls.current = null; bridge.dispose(); updates.dispose(); listeners.forEach(listener => listener.remove()); foreground.remove(); network(); };
  }, [auth.token, auth.version]);
  const enable = useCallback(() => controls.current?.enable(), []);
  const onNavigationReady = useCallback(() => { void opener.current?.flush(); }, []);
  return { status, enable, onNavigationReady };
}
