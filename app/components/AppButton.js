import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../theme/ThemeProvider';
import GlassSurface from './GlassSurface';
import { CONTROL_SPACING } from '../theme/layout.mjs';

/** @param {import('./controlTypes').AppButtonProps} props */
export default function AppButton({
  title, onPress, accessibilityLabel, accessibilityHint, variant = 'filled', tone = 'default',
  icon, disabled = false, state = 'idle', testID, style,
}) {
  const { colors } = useAppTheme();
  const ios = Platform.OS === 'ios';
  const accent = tone === 'danger' ? colors.danger : tone === 'positive' ? colors.success : variant === 'link' ? colors.selectionText : colors.actionText;
  const filled = variant === 'filled';
  const saved = disabled && state === 'saved';
  const fill = saved ? colors.savedActionBackground : tone === 'positive' ? colors.actionGreen : tone === 'danger' ? colors.actionDanger
    : ios ? colors.actionBlue : colors.actionContainer;
  const labelColor = disabled ? colors.actionDisabled : filled
    ? (!ios && tone === 'default' ? colors.onActionContainer : colors.onAction) : accent;

  return <Pressable testID={testID} accessibilityRole={variant === 'link' ? 'link' : 'button'} accessibilityLabel={accessibilityLabel || title} accessibilityHint={accessibilityHint}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    android_ripple={{ color: `${labelColor}30` }}
    style={({ pressed }) => [styles.button, {
      backgroundColor: filled && !ios ? fill : 'transparent',
      borderWidth: variant === 'outlined' ? 1 : 0,
      borderColor: colors.border,
      opacity: !filled && disabled ? 0.5 : 1,
      ...(filled && !ios && { elevation: disabled ? 0 : pressed ? 1 : 2 }),
    }, style]}>
    {filled && ios && <GlassSurface pointerEvents="none" bordered={false}
      tintColor={saved ? fill : disabled ? `${fill}55` : fill} fallbackColor={saved ? fill : disabled ? colors.surface : fill}
      style={[StyleSheet.absoluteFill, { borderRadius: 24 }]} />}
    {icon && <MaterialCommunityIcons name={icon} size={22} color={labelColor} accessible={false} />}
    <Text maxFontSizeMultiplier={2} style={[styles.label, { color: labelColor }]}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: {
    marginVertical: CONTROL_SPACING,
    minHeight: 48, paddingHorizontal: 16, paddingVertical: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 24, overflow: 'hidden',
  },
  label: { fontSize: 17, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
});
