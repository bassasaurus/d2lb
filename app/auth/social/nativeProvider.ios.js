import React from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import { isRunningInExpoGo } from 'expo';
export const provider = 'apple';
export const providerName = 'Apple';
export const requiresBuild = isRunningInExpoGo();
export async function authenticate(challenge) {
  if (!await AppleAuthentication.isAvailableAsync()) throw new Error('Apple sign-in is unavailable on this device.');
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    nonce: challenge.nonce, state: challenge.challenge_id,
  });
  if (credential.state !== challenge.challenge_id || !credential.identityToken) throw new Error('Sign-in could not be verified. Please try again.');
  return { identity_token: credential.identityToken, first_name: credential.fullName?.givenName || '', last_name: credential.fullName?.familyName || '' };
}
export function ProviderButton({ onPress, disabled, isDark }) {
  return <AppleAuthentication.AppleAuthenticationButton
    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
    buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
    cornerRadius={12} style={{ height: 48, width: '100%', opacity: disabled ? 0.5 : 1 }}
    onPress={() => { if (!disabled) onPress(); }} />;
}
