import React from 'react';
import { Pressable } from 'react-native';
import Text from './AppText';
import { useAppTheme } from '../theme/ThemeProvider';

// A tappable field value uses the text theme; action buttons keep action colors.
/** @param {Omit<import('./controlTypes').AppButtonProps, 'tone'|'variant'|'state'|'icon'> & {outlined?: boolean, invalid?: boolean}} props */
export default function FieldValueButton({ title, onPress, disabled = false, outlined = true,
  invalid = false, accessibilityLabel, accessibilityHint, style }) {
  const { colors } = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || title}
    accessibilityHint={accessibilityHint} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    android_ripple={{ color: colors.accentBackground }}
    style={[{ minHeight: 48, paddingHorizontal: 16, paddingVertical: 10,
      alignItems: 'center', justifyContent: 'center', borderRadius: 24,
      borderWidth: outlined ? 1 : 0, borderColor: invalid ? colors.danger : colors.border }, style]}>
    <Text size={17} weight="600" maxFontSizeMultiplier={2}
      color={disabled ? colors.appearanceMuted : colors.selectionText} style={{ textAlign: 'center' }}>{title}</Text>
  </Pressable>;
}
