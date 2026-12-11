/**
 * Shared control contracts. Keep wording independent of visual/action state.
 * @typedef {'filled'|'outlined'|'text'|'link'} ButtonVariant
 * @typedef {'default'|'positive'|'danger'} ButtonTone
 * @typedef {'idle'|'saved'} ButtonState
 * @typedef {Object} AppButtonProps
 * @property {string} title
 * @property {(event: import('react-native').GestureResponderEvent) => void|Promise<void>} onPress
 * @property {ButtonVariant} [variant]
 * @property {ButtonTone} [tone]
 * @property {ButtonState} [state]
 * @property {boolean} [disabled]
 * @property {string} [accessibilityLabel]
 * @property {string} [accessibilityHint]
 * @property {string} [testID]
 * @property {import('react').ComponentProps<typeof import('@expo/vector-icons').MaterialCommunityIcons>['name']} [icon]
 * @property {import('react-native').StyleProp<import('react-native').ViewStyle>} [style]
 */
export {};
