import React, { useCallback, useEffect, useRef } from 'react';
import { Keyboard, TextInput, useWindowDimensions } from 'react-native';
import { KeyboardAwareScrollView, nativeKeyboardAvailable } from './keyboardController';
import { withScrollOverflow } from './OverflowLists';

const AwareScrollView = withScrollOverflow(KeyboardAwareScrollView);
// Leave room below the input for its inline validation feedback.
const FEEDBACK_SPACE = 40;

export default function FormScrollView({ bottomOffset = 12, onContentSizeChange, onKeyboardDidShow, onFocusCapture, onBlurCapture, ...props }) {
  const {fontScale}=useWindowDimensions();
  const feedbackSpace=FEEDBACK_SPACE*Math.max(1,fontScale);
  const scroll = useRef(null);
  const frame = useRef(null);
  const ownsFocus = useRef(false);
  const revealFocusedInput = useCallback(() => {
    if (nativeKeyboardAvailable || !ownsFocus.current || !Keyboard.isVisible()) return;
    globalThis.cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const input = TextInput.State.currentlyFocusedInput();
      if (input && ownsFocus.current && Keyboard.isVisible()) {
        scroll.current?.scrollResponderScrollNativeHandleToKeyboard(input, bottomOffset + feedbackSpace, true);
      }
    });
  }, [bottomOffset,feedbackSpace]);
  useEffect(() => () => globalThis.cancelAnimationFrame(frame.current), []);
  return <AwareScrollView ref={scroll} keyboardShouldPersistTaps="handled" {...props}
    onFocusCapture={event => { ownsFocus.current = true; onFocusCapture?.(event); revealFocusedInput(); }}
    onBlurCapture={event => { ownsFocus.current = false; onBlurCapture?.(event); }}
    onContentSizeChange={(...args) => { onContentSizeChange?.(...args); revealFocusedInput(); }}
    onKeyboardDidShow={event => { onKeyboardDidShow?.(event); revealFocusedInput(); }}
    {...(nativeKeyboardAvailable ? { bottomOffset: bottomOffset + feedbackSpace, disableScrollOnKeyboardHide: true } : {})} />;
}
