import React from 'react';
import { View } from 'react-native';
import { GlassView } from 'expo-glass-effect';
import { useAppTheme } from '../theme/ThemeProvider';

// One app-wide preference listener controls all surfaces. Solid backgrounds
// preserve contrast on older devices and with Reduce Transparency enabled.
export default function GlassSurface({ children, style, interactive = false, tintColor,
  fallbackColor, bordered = true, ...props }) {
  const { colors, scheme, glassEnabled } = useAppTheme();
  if (glassEnabled) return <GlassView {...props} glassEffectStyle="regular" colorScheme={scheme}
    tintColor={tintColor} isInteractive={interactive} style={style}>{children}</GlassView>;
  return <View {...props} style={[{ backgroundColor: fallbackColor || colors.surface,
    borderColor: colors.border, borderWidth: bordered ? 1 : 0 }, style]}>{children}</View>;
}
