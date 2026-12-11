import React from 'react';
import { CARD_RADIUS } from '../theme/layout.mjs';
import { View } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';

/** @param {import('react-native').ViewProps & {compact?: boolean}} props */
export default function Card({ children, style, compact = true, ...props }) {
  const { colors } = useAppTheme();
  return <View {...props} style={[{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: compact ? 12 : 14, paddingVertical: compact ? 8 : 14 }, style, { borderRadius: CARD_RADIUS }]}>
    {children}
  </View>;
}
