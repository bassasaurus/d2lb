import './app/startup/nativeSplash';
import UpdateAvailable from './app/updates/UpdateAvailable';
import useDeviceSessions from './app/auth/useDeviceSessions';
import useTrainingPush from './app/notifications/useTrainingPush';
import { revocations } from './app/auth/session';
import { initializeMonitoring, monitoring } from './app/monitoring';
import { KeyboardProvider } from './app/components/keyboardController';
import PlatformActionButton from './app/components/PlatformActionButton';
import useAutoSync from './app/api/useAutoSync';
import * as ScreenOrientation from 'expo-screen-orientation';
import StartupArtwork from './app/components/StartupArtwork';
import WhatsNew from './app/components/WhatsNew';
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState, useRef } from "react";
import DrawerNavigator from "./app/navigation/DrawerNavigator";
import AppContext from "./app/components/AppContext";
import * as Sentry from "@sentry/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { session } from "./app/auth/session";
import { View } from "react-native";
import AppText from "./app/components/AppText";
import { ThemeProvider, useAppTheme } from "./app/theme/ThemeProvider";
import fetchTailnumbers from "./app/api/fetchTailnumbers";


initializeMonitoring();


function App() {
  const formGuards = useRef(new Map());
  useEffect(() => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); }, []);
  const [auth, setAuth] = useState(session.snapshot());
  const [sessionError, setSessionError] = useState(false);
  const [startupVisible, setStartupVisible] = useState(true);
  const finishStartup = useCallback(() => setStartupVisible(false), []);
  const isSignedIn = Boolean(auth.token);
  useAutoSync(auth);
  useDeviceSessions(auth);
  const trainingPush = useTrainingPush(auth);
  const restoreSession = () => {
    setSessionError(false);
    session.restore().catch(() => setSessionError(true));
  };
  const [activityVisible, setActivityVisible] = useState(false);
  
  const [flightList, setFlightList] = useState([])
  const [offlineFlights, setOfflineFlights] = useState([])

  const appSettings = {
    trainingPush,
    formGuards,
    isSignedInValue: isSignedIn,
    signOut: async () => {
      await session.signOut();
      revocations.flush().catch(() => {});
    },
    sessionReason: auth.reason,

    activityVisibleValue: activityVisible,
    setActivityVisible,

    flightListValue: flightList, 
    setFlightList,

    offlineFlightsValue: offlineFlights, 
    setOfflineFlights,
  };

  useEffect(() => {
    const unsubscribe = session.subscribe(value => {
      monitoring.reset();
      setAuth(value);
      setFlightList([]);
      setOfflineFlights([]);
      setActivityVisible(false);
    });
    restoreSession();
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isSignedIn) fetchTailnumbers().catch(() => {});
    // Authentication rejection is handled centrally; offline errors keep the session.
  }, [isSignedIn, auth.version]);

  return (
    <ThemeProvider>
    <AppAppearance>
    <SafeAreaProvider>
    <KeyboardProvider preload={false}>
      <AppContext.Provider value={appSettings}>
        {!auth.ready || startupVisible ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {startupVisible || !sessionError ? <ThemedStartupArtwork onNameVisible={finishStartup} /> : <><AppText>Could not unlock your saved session.</AppText><PlatformActionButton variant="text" title="Try again" onPress={restoreSession} /></>}
        </View> : <>
          <UpdateAvailable auth={auth}>
            <DrawerNavigator />
            <WhatsNew />
          </UpdateAvailable>
        </>}
      </AppContext.Provider>
    </KeyboardProvider>
    </SafeAreaProvider>
    </AppAppearance>
    </ThemeProvider>
  );
}

function ThemedStartupArtwork({ onNameVisible }) {
  const { colors } = useAppTheme();
  return <StartupArtwork colors={colors} onNameVisible={onNameVisible} />;
}

function AppAppearance({ children }) {
  const { colors, isDark } = useAppTheme();
  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    {children}
  </GestureHandlerRootView>;
}

export default Sentry.wrap(App);
