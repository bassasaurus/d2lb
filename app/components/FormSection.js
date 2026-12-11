import React from 'react';
import {View, useWindowDimensions} from 'react-native';
import AppText from './AppText';
import {useAppTheme} from '../theme/ThemeProvider';
import {FORM_SPACING} from '../theme/layout.mjs';

/** @param {import('react-native').ViewProps & {legend?: string, invalid?: boolean}} props */
export default function FormSection({legend, invalid = false, children, style, ...props}) {
  const {colors} = useAppTheme();
  const {fontScale} = useWindowDimensions();
  return <View {...props} style={[{
    borderWidth: 1, borderColor: invalid ? colors.danger : colors.border,
    borderRadius: 10, padding: 10, marginTop: legend ? 12 : FORM_SPACING.section, marginBottom: 4,
  }, style]}>
    {!!legend && <AppText size={14} weight="600" style={{position: 'absolute', left: 12,
      paddingHorizontal: 6, lineHeight: 20, backgroundColor: colors.surface, top: -10 * fontScale}}>{legend}</AppText>}
    {children}
  </View>;
}
