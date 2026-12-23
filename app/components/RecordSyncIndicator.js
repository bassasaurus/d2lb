import React, { useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { recordSyncActivity, recordSyncPresentation } from '../api/recordSyncActivity.mjs';
import { useAppTheme } from '../theme/ThemeProvider';
import AppText from './AppText';

export default function RecordSyncIndicator({ item, scope, animate = true, index, compact = false }) {
  const { colors } = useAppTheme();
  const localId = item.local_id ?? `server:${item.id}`;
  const [activity, setActivity] = useState(() => recordSyncActivity.snapshot(scope, localId));
  const { sending, synced: acknowledged, failed } = recordSyncPresentation(item, activity);
  const hasIndex = Number.isSafeInteger(index) && index > 0;
  const badge = compact || hasIndex;
  // A flight acknowledgment can precede the refreshed server-assigned index.
  const synced = acknowledged && (!badge || hasIndex);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [width, setWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const patternId = `sync-stripes-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  useEffect(() => {
    const refresh = () => setActivity(recordSyncActivity.snapshot(scope, localId));
    refresh();
    return recordSyncActivity.subscribe((account, record) => {
      if (account === scope && record === localId) refresh();
    });
  }, [scope, localId]);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  const draft = Boolean(item.is_draft);
  const pending = !draft && !sending && !failed && !synced;
  const working = !draft && animate && sending;
  useEffect(() => {
    progress.setValue(0);
    if (!working || reduceMotion) return;
    const animation = Animated.loop(Animated.timing(progress, {
      toValue: 1, duration: 500, easing: Easing.linear, useNativeDriver: true,
    }));
    animation.start();
    return () => animation.stop();
  }, [working, reduceMotion, progress]);
  const label = draft ? 'Draft — saved only on this device' : sending ? 'Sync in progress' : failed ? 'Sync failed' : synced ? 'Synced' : 'Pending Sync';
  const color = draft ? colors.syncIndicatorPending : sending ? colors.syncIndicatorSynced : failed ? colors.syncIndicatorFailed : synced ? colors.syncIndicatorSynced : colors.syncIndicatorPending;
  const badgeText = hasIndex ? index : draft ? 'Draft' : sending ? 'Syncing' : failed ? 'Review' : synced ? '' : 'Pending';
  const height = badge ? 14 : 5;
  const backgroundColor = badge ? (draft || pending || (sending && !hasIndex) ? '#b45309' : failed ? '#ba1a2c' : '#18743b') : color;
  return <View accessible accessibilityLabel={hasIndex ? `Index ${index}, ${label}` : label} onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={{ minHeight: height, width: '100%', minWidth: badge ? 30 : undefined,
      alignItems: 'center', justifyContent: 'center', paddingHorizontal: badge ? 3 : 0,
      overflow: 'hidden', borderRadius: badge ? 4 : 2.5, backgroundColor }}>
    {(working || pending) && width > 0 && <Animated.View testID="record-sync-animation" pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: -20, width: width + 40, height,
        transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }}>
      <Svg width="100%" height={height}>
        <Defs><Pattern id={patternId} width={20} height={height} patternUnits="userSpaceOnUse">
          <Path d={`M-${height} ${height}L0 0H8L${8-height} ${height}ZM${20-height} ${height}L20 0H28L${28-height} ${height}Z`} fill="#ffffff" opacity={colors.syncStripeOpacity} />
        </Pattern></Defs>
        <Rect width="100%" height={height} fill={`url(#${patternId})`} />
      </Svg>
    </Animated.View>}
    {badge && <AppText size={hasIndex ? 11 : 10} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} weight="bold" color="#ffffff" style={{ lineHeight: 14, includeFontPadding: false, textAlign: 'center' }}>{badgeText}</AppText>}
  </View>;
}
