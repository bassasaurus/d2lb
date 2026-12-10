import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import startup from '../startup/startupConfig.json';
import { launchScheme, hideNativeSplash } from '../startup/nativeSplash';
import { createSplashHandoff } from '../startup/splashHandoff.mjs';

const MARK_SIZE = startup.markSize;
const STARTUP_MARK_SIZE = Platform.OS === 'android' ? startup.androidImageWidth : startup.iosImageWidth;
const WORDMARK_TOP = 35;
const LOGO_WIDTH = 334;
const LOGO_HEIGHT = 77;
const launch = startup[launchScheme];
const source = launchScheme === 'dark'
  ? require('../assets/startup-mark-dark.png') : require('../assets/startup-mark-light.png');

export default function StartupArtwork({ colors, onNameVisible }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [ready, setReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const handoff = useMemo(() => createSplashHandoff({
    frame: callback => requestAnimationFrame(callback), hide: hideNativeSplash, ready: () => setReady(true),
  }), []);
  useEffect(() => { handoff.activate(); return () => handoff.dispose(); }, [handoff]);
  const initialOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const markScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, MARK_SIZE / STARTUP_MARK_SIZE] });
  const nameOffset = progress.interpolate({ inputRange: [0, 1], outputRange: [56, 0] });
  const { width } = useWindowDimensions();
  const wordmarkWidth = Math.min(LOGO_WIDTH, Math.max(120, width - 64));
  const scale = wordmarkWidth / LOGO_WIDTH;

  useEffect(() => {
    if (!onNameVisible || !ready) return;
    let active = true;
    let animation;
    const reveal = reduceMotion => {
      if (!active) return;
      if (reduceMotion) {
        progress.setValue(1);
        onNameVisible();
        return;
      }
      animation = Animated.timing(progress, { toValue: 1, delay: 150, duration: 400, useNativeDriver: true });
      animation.start(({ finished }) => { if (active && finished) onNameVisible(); });
    };
    AccessibilityInfo.isReduceMotionEnabled().then(reveal, () => reveal(false));
    return () => { active = false; animation?.stop(); };
  }, [onNameVisible, progress, ready]);

  const logo = tint => imageFailed ? <Svg width={STARTUP_MARK_SIZE} height={STARTUP_MARK_SIZE} viewBox={startup.viewBox}>
    <Path fill={tint || launch.text} d={startup.path} />
  </Svg> : <Image source={source} resizeMode="contain" fadeDuration={0} accessible={false}
    onLoad={handoff.imageLoaded} onError={() => { setImageFailed(true); handoff.imageLoaded(); }}
    style={{ width: STARTUP_MARK_SIZE, height: STARTUP_MARK_SIZE, ...(tint ? { tintColor: tint } : {}) }} />;
  return <View accessible accessibilityRole="progressbar" onLayout={handoff.layout}
    accessibilityLabel="Direct2Logbook. Opening your logbook."
    style={[styles.screen, { backgroundColor: colors.background }]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { backgroundColor: launch.background, opacity: initialOpacity }]} />
    <View style={styles.mark}>
      <Animated.View accessible={false} style={[styles.animatedMark, { transform: [{ scale: markScale }] }]}>
        <Animated.View style={{ opacity: initialOpacity }}>{logo()}</Animated.View>
        <Animated.View style={[StyleSheet.absoluteFillObject, { opacity: progress }]}>{logo(colors.text)}</Animated.View>
      </Animated.View>
      {onNameVisible && <Animated.View style={[styles.name, { opacity: progress, transform: [{ translateY: nameOffset }] }]}>
        <View style={{ width: wordmarkWidth, height: (LOGO_HEIGHT - WORDMARK_TOP) * scale, overflow: 'hidden' }}>
          <Image source={require('../assets/D2LB_LOGO_Dark_top.png')} resizeMode="contain" accessible={false}
            style={{ width: wordmarkWidth, height: LOGO_HEIGHT * scale, marginTop: -WORDMARK_TOP * scale, tintColor: colors.text }} />
        </View>
        <Text style={[styles.label, { color: colors.muted }]}>Opening your logbook…</Text>
      </Animated.View>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  mark: { width: MARK_SIZE, height: MARK_SIZE },
  animatedMark: { position: 'absolute', top: (MARK_SIZE - STARTUP_MARK_SIZE) / 2, left: (MARK_SIZE - STARTUP_MARK_SIZE) / 2 },
  name: { position: 'absolute', top: MARK_SIZE * 0.75, alignSelf: 'center', alignItems: 'center' },
  label: { marginTop: 12, fontSize: 14 },
});
