import { FORM_SPACING } from '../theme/layout.mjs';
import { useMemo } from 'react';
import React from "react";
import { View, StyleSheet, TextInput, Platform, useWindowDimensions } from "react-native";
import { textInputHeight } from '../theme/layout.mjs';
import { useAppTheme } from '../theme/ThemeProvider';

/** @param {import('react-native').TextInputProps & {title?: string, isValid?: boolean, inputRef?: import('react').Ref<import('react-native').TextInput>}} props */
function AppTextInput({ title, placeholder, isValid, onBlur, style, inputRef, ...props }) {
  const { styles: STYLES, isDark } = useAppTheme();
  const {fontScale}=useWindowDimensions();
  const styles = useMemo(() => createStyles(STYLES,fontScale), [STYLES,fontScale]);
  return (
    <View>
      <TextInput
        ref={inputRef}
        style={[styles.input, style, String(props.value ?? props.defaultValue ?? '').length === 0 && { textAlign: 'left' }]}
        placeholderTextColor={STYLES.placeholder}
        selectionColor={STYLES.blue}
        keyboardAppearance={isDark ? 'dark' : 'light'}
        title={title}
        placeholder={placeholder}
        borderColor={!isValid ? STYLES.red : STYLES.grey}
        onBlur={onBlur}
        {...props}
      ></TextInput>
    </View>
  );
}

const createStyles = (STYLES,fontScale) => StyleSheet.create({
  input: {
    color: STYLES.black,
    backgroundColor: STYLES.surface,
    paddingRight: 10,
    paddingLeft: 10,
    height: Platform.OS === 'android' ? undefined : textInputHeight(fontScale),
    minHeight: textInputHeight(fontScale),
    paddingVertical: Platform.OS === 'android' ? 8 : undefined,
    textAlignVertical: Platform.OS === 'android' ? 'center' : undefined,
    marginTop: FORM_SPACING.field,
    borderWidth: 1,
    borderRadius: STYLES.borderRadius,
  },
});

export default AppTextInput;
