import { acceptDeviceSession } from './acceptDeviceSession.mjs';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import api from '../api/axiosConfig';
import { session, revocations, authOrigin } from './session';
import { deviceMetadata } from './deviceMetadata';
import { bindAccountScope } from '../storage/flights';
import { canAttemptApiSync } from '../api/autoSync.mjs';

export default function useDeviceSessions(auth) {
  useEffect(() => {
    let disposed = false;
    let running = false;
    let registered = false;
    async function refresh(state) {
      if (disposed || running || !canAttemptApiSync(state, authOrigin)) return;
      running = true;
      try {
        await revocations.flush();
        if (disposed || registered || !auth.token || session.snapshot().version !== auth.version) return;
        const response = await api.post('/api/mobile/device-session/', deviceMetadata(), { pinnedToken: auth.token });
        if (session.snapshot().version !== auth.version) {
          if (response.data.token) await revocations.enqueue(authOrigin, response.data.token);
          return;
        }
        // Bind old offline records and the new credential to the same account.
        if (response.data.token) {
          await acceptDeviceSession(response.data, auth, {
            bind: bindAccountScope, save: session.signIn,
            revoke: token => revocations.enqueue(authOrigin, token),
          });
        } else {
          await bindAccountScope(auth.token, response.data.account_id);
        }
        registered = true;
      } catch { /* Offline or an older server: keep the existing session and retry on reconnect/foreground. */ }
      finally { running = false; }
    }
    const unsubscribe = NetInfo.addEventListener(refresh);
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') NetInfo.fetch().then(refresh).catch(() => {});
    });
    return () => { disposed = true; unsubscribe(); foreground.remove(); };
  }, [auth.ready, auth.token, auth.version]);
}
