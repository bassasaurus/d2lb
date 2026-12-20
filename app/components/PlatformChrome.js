import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import GlassSurface from './GlassSurface';
import ThemeToggle from './ThemeToggle';
import { getHeaderTitle } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeProvider';

export function PlatformHeaderBar({ title, left, right, includeTopInset = true, testID, titleColor }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  const contents = <>
    <View style={styles.headerSlot}>{left}</View>
    <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.4}
      style={[styles.title, { color: titleColor || colors.heading }, styles.centeredTitle]}>{title}</Text>
    <View style={styles.headerSlot}>{right}</View>
  </>;
  return <View testID={testID} style={{ paddingTop: (includeTopInset ? insets.top : 0) + (ios ? 6 : 0),
    paddingHorizontal: ios ? 12 : 8, paddingBottom: ios ? 10 : 0,
    backgroundColor: ios ? 'transparent' : colors.chromeSurface }}>
    {ios ? <GlassSurface style={styles.glassBar}>{contents}</GlassSurface>
      : <View style={styles.materialBar}>{contents}</View>}
  </View>;
}

// Preserve each navigator's existing back/close action, including draft guards.
export function PlatformHeader({ navigation, route, options = {}, back }) {
  const { colors } = useAppTheme();
  const title = getHeaderTitle(options, route?.name || '');
  const left = options.headerLeft ? options.headerLeft({ tintColor: colors.text, canGoBack: Boolean(back) })
    : <HeaderIcon icon={back ? 'arrow-left' : 'menu'} label={back ? 'Back' : 'Open navigation menu'}
      onPress={() => back ? navigation.goBack() : navigation.openDrawer?.()} />;
  const right = options.headerRight?.({ tintColor: colors.text, canGoBack: Boolean(back) });
  return <PlatformHeaderBar title={title} left={left} right={right} />;
}

function HeaderIcon({ icon, label, onPress, testID }) {
  const { colors } = useAppTheme();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label}
    onPress={onPress} android_ripple={{ color: `${colors.actionText}24`, borderless: true }}
    style={({ pressed }) => [styles.menu, { backgroundColor: pressed && Platform.OS === 'ios' ? `${colors.actionText}18` : 'transparent' }]}>
    <MaterialCommunityIcons name={icon} size={25} color={colors.appearanceText} accessible={false} />
  </Pressable>;
}

export function LogbookHeader({ navigation }) {
  const { colors } = useAppTheme();
  return <PlatformHeaderBar title="Direct2Logbook" titleColor={colors.primary} testID="logbook-native-header" right={<ThemeToggle />}
    left={<HeaderIcon testID="logbook-menu" icon="menu" label="Open navigation menu" onPress={() => navigation.openDrawer()} />} />;
}

export function usePlatformHeaderOptions() {
  const insets = useSafeAreaInsets();
  return { header: PlatformHeader, headerMode: 'screen', headerShadowVisible: false,
    headerStyle: { height: insets.top + (Platform.OS === 'ios' ? 68 : 64) } };
}

export function useCreateActionClearance(title = 'New Flight') {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, 2);
  const available = Math.max(100, width - insets.left - insets.right - 116);
  const lines = Math.max(1, Math.ceil(title.length * 17 * 0.58 * scale / available));
  return Math.max(56, Math.ceil(22 * scale * lines) + 24) + 40 + insets.bottom;
}

export function FloatingCreateAction({ children, ...props }) {
  const insets = useSafeAreaInsets();
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0,
    zIndex: 30, elevation: 8, paddingBottom: insets.bottom }}>
    {children}
    <PlatformCreateAction {...props} />
  </View>;
}

export function LogbookCreateAction(props) {
  return <PlatformCreateAction {...props} title="New Flight" testID="new-flight-action" />;
}

export function PlatformCreateAction({ title, onPress, testID, horizontalPadding = 16 }) {
  const { colors } = useAppTheme();
  const ios = Platform.OS === 'ios';
  const label = ios ? colors.appearanceText : colors.onActionContainer;
  const button = <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title}
    onPress={onPress} android_ripple={{ color: '#18314d24' }}
    style={({ pressed }) => [styles.createButton, { backgroundColor: pressed && ios ? `${colors.actionText}12` : 'transparent' }]}>
    <View style={ios ? [styles.plusBadge, { backgroundColor: colors.actionGreen }] : undefined}>
      <MaterialCommunityIcons name="plus" size={ios ? 23 : 26} color={ios ? '#ffffff' : label} accessible={false} />
    </View>
    <Text maxFontSizeMultiplier={2} style={[styles.createLabel, { color: label }]}>{title}</Text>
  </Pressable>;
  return <View pointerEvents="box-none" style={[styles.actionPosition, { alignItems: ios ? 'center' : 'flex-end', paddingHorizontal: horizontalPadding }]}>
    {ios ? <GlassSurface interactive style={styles.glassAction}>{button}</GlassSurface>
      : <View style={[styles.materialAction, { backgroundColor: colors.actionContainer, shadowColor: colors.shadow }]}>{button}</View>}
  </View>;
}

const styles = StyleSheet.create({
  glassBar: { height: 52, borderRadius: 28, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  materialBar: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerSlot: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  menu: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '600', flex: 1 },
  centeredTitle: { textAlign: 'center', fontSize: 20 },
  actionPosition: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  glassAction: { borderRadius: 30, minWidth: 184, maxWidth: '100%' },
  materialAction: { borderRadius: 16, maxWidth: '100%', elevation: 3,
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.14, shadowRadius: 6, overflow: 'hidden' },
  createButton: { minHeight: 56, paddingHorizontal: 20, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 28 },
  plusBadge: { height: 32, width: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  createLabel: { fontSize: 17, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
});
