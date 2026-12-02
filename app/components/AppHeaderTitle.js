import React from 'react';
import Text from './AppText';

// Keep navigation chrome legible inside the native header's fixed height.
// Screen content continues to use the user's full accessibility text size.
export default function AppHeaderTitle({children}) {
  return <Text accessibilityRole="header" size={18} weight="600" maxFontSizeMultiplier={1.4} numberOfLines={1}>{children}</Text>;
}
