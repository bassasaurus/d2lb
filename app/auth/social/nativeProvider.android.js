import React from 'react';
import { isRunningInExpoGo } from 'expo';
import { Image, Pressable } from 'react-native';
export const provider = 'google';
export const providerName = 'Google';
export const requiresBuild = isRunningInExpoGo();
export async function authenticate(challenge) {
  const sdk = require('react-native-nitro-google-signin');
  const google = sdk.GoogleOneTapSignIn;
  google.configure({ webClientId: challenge.client_id, nonce: challenge.nonce, autoSelectOnSignIn: false });
  await google.checkPlayServices();
  let response = await google.signIn();
  if (sdk.isNoSavedCredentialFoundResponse(response)) response = await google.createAccount();
  if (sdk.isNoSavedCredentialFoundResponse(response)) response = await google.presentExplicitSignIn();
  if (!sdk.isSuccessResponse(response)) { const error = new Error('Sign-in canceled.'); error.code = 'CANCELED'; throw error; }
  if (!response.data.idToken) throw new Error('Google did not return a sign-in token. Please try again.');
  return { identity_token: response.data.idToken, first_name: response.data.user?.givenName || '', last_name: response.data.user?.familyName || '' };
}
export function ProviderButton({ onPress, disabled }) {
  const source = require('../../assets/google-signin/neutral-pill.png');
  return <Pressable accessibilityRole="button" accessibilityLabel="Sign in with Google"
    accessibilityState={{ disabled: Boolean(disabled) }} disabled={disabled} onPress={onPress}
    style={{ alignSelf: 'center', borderRadius: 24, overflow: 'hidden', minHeight: 48, maxWidth: '100%', justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
    <Image source={source} accessible={false} resizeMode="contain"
      style={{ width: 216, height: 48, maxWidth: '100%' }} />
  </Pressable>;
}
