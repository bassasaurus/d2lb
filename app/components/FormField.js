import React from 'react';
import {View} from 'react-native';
import AppText from './AppText';
import AppTextInput from './AppTextInput';
import {useAppTheme} from '../theme/ThemeProvider';

/**
 * A controlled input with its existing below-field label and feedback.
 * @param {Omit<import('react-native').TextInputProps, 'style'> & {
 *   label?: string, error?: string, isValid?: boolean,
 *   style?: import('react-native').StyleProp<import('react-native').ViewStyle>,
 *   inputStyle?: import('react-native').StyleProp<import('react-native').TextStyle>,
 *   errorStyle?: import('react-native').StyleProp<import('react-native').TextStyle>
 * }} props
 */
export default function FormField({label, error, isValid = !error, style, inputStyle, errorStyle, ...inputProps}) {
  const {colors} = useAppTheme();
  return <View style={style}>
    <AppTextInput {...inputProps} isValid={isValid} style={inputStyle} />
    {!!label && <AppText>{label}</AppText>}
    {!!error && <AppText style={errorStyle || {color: colors.danger}}>{error}</AppText>}
  </View>;
}
