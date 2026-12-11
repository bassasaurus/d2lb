import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';

/** @param {import('react-native').TextProps & {size?: number, color?: string, weight?: import('react-native').TextStyle['fontWeight']}} props */
function AppText({ children, size, color, weight, style, ...props }) {
  const { colors } = useAppTheme();
  // Missing required entries are indicated by the field outline.
  if (children === 'Required') return null;
  const textWeight = weight ?? StyleSheet.flatten(style)?.fontWeight;
  const heading = props.accessibilityRole === 'header' || textWeight === 'bold' || Number(textWeight) >= 600;
  return <Text {...props} style={[{ fontSize: size, color: color ?? (heading ? colors.heading : colors.text), fontWeight: weight }, style]}>
    {children}
  </Text>;
}
export default AppText;
