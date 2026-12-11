import React from 'react';
import { View, Pressable, useWindowDimensions } from 'react-native';
import AppText from './AppText';
import { useAppTheme } from '../theme/ThemeProvider';

/** @param {{onPress: () => void, isChecked: boolean, label?: string, disabled?: boolean,
 * multiline?: boolean, isValid?: boolean, labelSize?: number,
 * role?: import('react-native').AccessibilityRole}} props */
export default function Checkbox({ onPress, isChecked, label, disabled = false, multiline = false, isValid = true, labelSize, role = "checkbox" }) {
  const { colors } = useAppTheme();
  const {fontScale}=useWindowDimensions();
  return <Pressable onPress={onPress} disabled={disabled} accessibilityRole={role}
    accessibilityState={{ checked: Boolean(isChecked), disabled }} accessibilityLabel={label}
    style={{ opacity: disabled ? 0.45 : 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: label ? 44 : undefined }}>
    <View style={{ height: 20, width: 20, flexShrink: 0,
      backgroundColor: isChecked ? colors.selected : colors.surface,
      borderColor: !isValid ? colors.danger : isChecked ? colors.selectedBorder : colors.border, borderWidth: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' }}>
      {isChecked && <AppText allowFontScaling={false} size={14} weight="bold" color={colors.selectedText} accessible={false} style={{lineHeight:17}}>✓</AppText>}
    </View>
    {label && <AppText color={disabled ? colors.appearanceMuted : colors.selectionText} size={labelSize} numberOfLines={multiline || fontScale>1.3 ? undefined : 1} style={{ flexShrink: 1 }}>{label}</AppText>}
  </Pressable>;
}
