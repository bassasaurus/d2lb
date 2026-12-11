import StartupArtwork from '../components/StartupArtwork';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Appearance, Platform, useColorScheme, View } from 'react-native';
import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { DarkTheme, DefaultTheme } from '@react-navigation/native';
import { PALETTES, effectiveScheme, paletteFor, appearanceOnlyPalette } from './palettes.mjs';
import { createPreferenceStore, createAccentPreferenceStore } from './preferenceStore.mjs';
import { STYLES as baseStyles } from '../styles/styles';

const ThemeContext = createContext(null);
export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const storage = useRef(createPreferenceStore(AsyncStorage));
  const accentStorage = useRef(createAccentPreferenceStore(AsyncStorage));
  const [preference, setPreference] = useState('system');
  const [accent, setAccent] = useState('default');
  const [ready, setReady] = useState(false);
  const [writes, setWrites] = useState(0);
  const [reduceTransparency, setReduceTransparency] = useState(true);
  const glassAvailable = useMemo(() => Platform.OS === 'ios'
    && isGlassEffectAPIAvailable() && isLiquidGlassAvailable(), []);
  useEffect(() => {
    if (Platform.OS !== 'ios') return undefined;
    let active = true;
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then(value => { if (active) setReduceTransparency(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => { active = false; subscription.remove(); };
  }, []);
  const glassEnabled = glassAvailable && !reduceTransparency;
  const scheme = effectiveScheme(preference, systemScheme);
  useEffect(() => {
    let active = true;
    Promise.all([storage.current.load().catch(() => 'system'), accentStorage.current.load().catch(() => 'default')])
      .then(([mode, color]) => { if (active) { setPreference(mode); setAccent(color); } })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (ready) Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference, ready]);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(PALETTES[scheme].background).catch(() => {});
  }, [scheme]);
  const value = useMemo(() => {
    const colors = paletteFor(scheme, accent);
    const navigationBase = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      preference, accent, scheme, glassEnabled, isDark: scheme === 'dark', colors, saving: writes > 0,
      styles: { ...baseStyles, ...colors, blue: colors.accentText, black: colors.text,
        white: colors.surface, grey: colors.border, red: colors.danger, green: colors.actionGreen,
        lightblue: colors.selected, itemBackground: colors.background, elementBackground: colors.surface,
        inputBorderColor: colors.border },
      navigationTheme: { ...navigationBase, colors: { ...navigationBase.colors,
        primary: colors.primary, background: colors.background, card: colors.surface,
        text: colors.text, border: colors.border, notification: colors.danger } },
      async setPreference(next) {
        setWrites(count => count + 1);
        try { setPreference(await storage.current.save(next)); }
        finally { setWrites(count => count - 1); }
      },
      async setAccent(next) {
        setWrites(count => count + 1);
        try { setAccent(await accentStorage.current.save(next)); }
        finally { setWrites(count => count - 1); }
      },
    };
  }, [scheme, preference, accent, writes, glassEnabled]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: PALETTES[scheme].background, alignItems: 'center', justifyContent: 'center' }}>
    <StartupArtwork colors={PALETTES[scheme]} />
  </View>;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('App theme must be used inside ThemeProvider.');
  return value;
}

// Flight Detail's middle card uses ordinary Light/Dark text, not the user's accent.
export function AppearanceTextScope({ children }) {
  const theme = useAppTheme();
  const value = useMemo(() => {
    const neutral = appearanceOnlyPalette(theme.scheme);
    const colors = {...neutral, heading: neutral.text, selectionText: neutral.text};
    return { ...theme, colors, styles: { ...theme.styles, ...colors, blue: colors.accentText,
      black: colors.text, white: colors.surface, grey: colors.border, red: colors.danger,
      green: colors.actionGreen, lightblue: colors.selected, itemBackground: colors.background,
      elementBackground: colors.surface, inputBorderColor: colors.border } };
  }, [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
