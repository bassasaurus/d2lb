import test from 'node:test';
import assert from 'node:assert/strict';
import { createSocialFlow, socialCanceled, socialError } from '../app/auth/social/flow.mjs';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';

function fixture(options = {}) {
  const calls = []; const installed = []; const expected = { token: null, version: 2 };
  let signup = false;
  const api = { post: async (url, payload, config) => {
    calls.push({ url, payload, config });
    return { data: url.endsWith('challenge/') ? { challenge_id: 'test-challenge', nonce: 'test-nonce', client_id: 'test-client' }
      : signup && !payload.accept_terms ? { needs_signup: true, email: 'pilot@example.com', first_name: 'Test', last_name: 'Pilot' }
      : { token: 'test-session', account_id: 42 } };
  } };
  const native = { provider: 'apple', authenticate: async challenge => {
    assert.equal(challenge.nonce, 'test-nonce'); return { identity_token: 'test-provider-proof' };
  } };
  const flow = createSocialFlow({ api, native, session: { snapshot: () => expected }, device: () => ({ platform: 'ios' }),
    accept: async (data, baseline) => installed.push({ data, baseline }), ...options });
  return { calls, installed, flow, native, api, expected, newAccount() { signup = true; } };
}
test('existing provider identity installs a device session against the original login snapshot', async () => {
  const f = fixture(); assert.equal((await f.flow.start()).signedIn, true);
  assert.equal(f.calls[0].payload.provider, 'apple');
  assert.equal(f.calls[1].payload.identity_token, 'test-provider-proof');
  assert.equal(f.calls[1].config.skipAuth, true);
  assert.equal(f.installed[0].baseline, f.expected);
});
test('new account waits for names and explicit terms confirmation before creating or signing in', async () => {
  const f = fixture(); f.newAccount(); const result = await f.flow.start();
  assert.equal(result.signup.email, 'pilot@example.com'); assert.equal(f.installed.length, 0);
  await assert.rejects(f.flow.signup({ first_name: '', last_name: 'Pilot', accept_terms: true }));
  await assert.rejects(f.flow.signup({ first_name: 'Test', last_name: 'Pilot', accept_terms: false }));
  assert.equal(f.calls.length, 2);
  assert.equal((await f.flow.signup({ first_name: ' Test ', last_name: 'Pilot', accept_terms: true })).signedIn, true);
  assert.equal(f.calls[2].payload.first_name, 'Test');
  assert.equal(f.calls[2].payload.accept_terms, true);
  assert.equal(f.installed[0].baseline, f.expected);
});
test('cancellation discards the pending proof and does not sign up later', async () => {
  const f = fixture(); f.newAccount(); await f.flow.start(); f.flow.cancel();
  assert.equal(await f.flow.signup({ first_name: 'Test', last_name: 'Pilot', accept_terms: true }), null);
  assert.equal(f.installed.length, 0);
  for (const code of ['ERR_REQUEST_CANCELED', 'SIGN_IN_CANCELLED', 'CANCELED']) assert.equal(socialCanceled({ code }), true);
});
test('offline and verification failures do not install or queue sessions', async () => {
  const f = fixture(); f.api.post = async () => { throw { request: {}, message: 'offline' }; };
  await assert.rejects(f.flow.start()); assert.equal(f.installed.length, 0);
  assert.match(socialError({ request: {} }), /connection/i);
  assert.match(socialError({ response: { status: 409, data: { code: 'account_exists' } } }), /existing method/);
});
test('repeated taps cannot issue overlapping provider requests', async () => {
  const f = fixture(); let resume;
  f.native.authenticate = () => new Promise(resolve => { resume = resolve; });
  const pending = f.flow.start(); await Promise.resolve();
  assert.equal(await f.flow.start(), null); resume({ identity_token: 'test-proof' }); await pending;
  assert.equal(f.calls.length, 2); assert.equal(f.installed.length, 1);
});
test('Apple SDK receives the server nonce and state and rejects a mismatched state', async () => {
  let request;
  const native = loadJsxModule(new URL('../app/auth/social/nativeProvider.ios.js', import.meta.url), {
    expo: { isRunningInExpoGo: () => false }, 'expo-apple-authentication': {
      isAvailableAsync: async () => true, AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
      signInAsync: async value => { request = value; return { state: value.state, identityToken: 'signed-token', fullName: { givenName: 'Test', familyName: 'Pilot' } }; },
    },
  }, {}, null);
  const proof = await native.authenticate({ nonce: 'server-nonce', challenge_id: 'server-state' });
  assert.equal(request.nonce, 'server-nonce'); assert.equal(request.state, 'server-state');
  assert.equal(proof.first_name, 'Test'); assert.equal(proof.identity_token, 'signed-token');
});
test('Google uses Android Credential Manager with explicit audience/nonce and account creation fallback', async () => {
  const config = []; const calls = [];
  const sdk = { GoogleOneTapSignIn: { configure: value => config.push(value), checkPlayServices: async () => {},
    signIn: async () => { calls.push('signIn'); return { type: 'noSavedCredentialFound' }; },
    createAccount: async () => { calls.push('createAccount'); return { type: 'success', data: { idToken: 'signed-token', user: { givenName: 'Test', familyName: 'Pilot' } } }; } },
    isNoSavedCredentialFoundResponse: value => value.type === 'noSavedCredentialFound', isSuccessResponse: value => value.type === 'success' };
  const native = loadJsxModule(new URL('../app/auth/social/nativeProvider.android.js', import.meta.url), {
    expo: { isRunningInExpoGo: () => false }, '../../components/PlatformActionButton': 'Button', 'react-native-nitro-google-signin': sdk,
  }, {}, null);
  const proof = await native.authenticate({ nonce: 'server-nonce', client_id: 'web-client' });
  assert.equal(config[0].webClientId, 'web-client'); assert.equal(config[0].nonce, 'server-nonce');
  assert.deepEqual(calls, ['signIn', 'createAccount']); assert.equal(proof.identity_token, 'signed-token');
});
test('Expo Go shows full-color provider controls without starting native authentication', () => {
  const native = { provider: 'apple', providerName: 'Apple', requiresBuild: true, ProviderButton: 'ProviderButton' };
  const Card = loadJsxModule(new URL('../app/auth/social/SocialSignInCard.js', import.meta.url), {
    '../../components/AppText': 'Text', '../../components/Card': 'Card', '../../components/AppTextInput': 'Input',
    '../../components/Checkbox': 'Checkbox', '../../components/PlatformActionButton': 'Button',
    '../../theme/ThemeProvider': { useAppTheme: () => ({ colors: { muted: '#888' }, isDark: true }) },
    '../../settings/publicDocuments': { openPublicDocument() {} }, '../../api/axiosConfig': {},
    '../session': { session: {}, revocations: {}, authOrigin: 'https://example.invalid' },
    '../acceptDeviceSession.mjs': {}, '../deviceMetadata': {}, '../../storage/flights': {}, './nativeProvider': native,
    react: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), useRef: () => ({ current: {} }),
      useState: initial => [initial, () => {}] },
  });
  const tree = Card({});
  assert.equal(nodes(tree).find(node => node.type === 'ProviderButton').props.disabled, false);
  const text = JSON.stringify(tree);
  assert.ok(text.includes('Sign In or Sign Up'));
  assert.equal(nodes(tree).find(node => node.props?.accessibilityRole === 'header').props.style.textAlign, 'center');
  assert.ok(!text.includes('Sign In or Create Account'));
  assert.ok(!text.includes('Available in the Next App Build'));
});

test('Google button uses the approved borderless filled asset in both themes and preserves its action', () => {
  let taps = 0;
  const native = loadJsxModule(new URL('../app/auth/social/nativeProvider.android.js', import.meta.url), {
    expo: { isRunningInExpoGo: () => true }, 'react-native': { Image: 'Image', Pressable: 'Pressable' },
    '../../assets/google-signin/neutral-pill.png': 'google-neutral-approved',
  }, {}, null);
  for (const isDark of [false, true]) {
    const tree = native.ProviderButton({ isDark, disabled: false, onPress: () => taps++ });
    assert.equal(tree.props.accessibilityLabel, 'Sign in with Google');
    assert.equal(nodes(tree).find(row => row.type === 'Image').props.source, 'google-neutral-approved');
    assert.equal(nodes(tree).find(row => row.type === 'Image').props.resizeMode, 'contain');
    tree.props.onPress();
  }
  assert.equal(taps, 2);
  assert.equal(native.ProviderButton({ disabled: true }).props.disabled, true);
});

test('canceling a stuck native prompt unlocks sign-in and ignores its late proof', async () => {
  const phases = []; const f = fixture({ onProviderWaiting: value => phases.push(value) });
  let finish; const proof = new Promise(resolve => { finish = resolve; });
  f.native.authenticate = () => proof;
  const attempt = f.flow.start(); await Promise.resolve();
  f.flow.cancel();
  await assert.rejects(attempt, error => socialCanceled(error));
  finish({ identity_token: 'late-proof' }); await Promise.resolve();
  assert.equal(f.calls.length, 1); assert.equal(f.installed.length, 0);
  assert.deepEqual(phases, [true, false]);
  f.native.authenticate = async () => ({ identity_token: 'fresh-proof' });
  assert.equal((await f.flow.start()).signedIn, true);
});

test('a native prompt that never resolves times out and allows another attempt', async () => {
  const f = fixture({ providerTimeoutMs: 1 });
  f.native.authenticate = () => new Promise(() => {});
  await assert.rejects(f.flow.start(), error => error.code === 'PROVIDER_TIMEOUT');
  assert.equal(f.calls.length, 1); assert.equal(f.installed.length, 0);
  assert.match(socialError({ code: 'PROVIDER_TIMEOUT' }), /timed out/i);
  f.native.authenticate = async () => ({ identity_token: 'fresh-proof' });
  assert.equal((await f.flow.start()).signedIn, true);
});

for (const provider of ['apple', 'google']) test(`${provider}: confirmation submits one request and installs one session on repeated taps`, async () => {
  const f = fixture(); f.native.provider = provider; f.newAccount();
  const preview = await f.flow.start();
  assert.equal(preview.signup.email, 'pilot@example.com');
  assert.equal(f.calls[0].payload.provider, provider);
  assert.equal(f.installed.length, 0);
  const send = f.api.post; let finish;
  f.api.post = (...args) => new Promise(resolve => { finish = async () => resolve(await send(...args)); });
  const confirmed = { first_name: 'Test', last_name: 'Pilot', accept_terms: true };
  const first = f.flow.signup(confirmed);
  assert.equal(await f.flow.signup(confirmed), null);
  await finish();
  assert.equal((await first).signedIn, true);
  assert.equal(await f.flow.signup(confirmed), null);
  assert.equal(f.calls.length, 3);
  assert.equal(f.installed.length, 1);
});

test('Apple rejects unavailable authentication, mismatched state, and missing token before contacting the app server', async () => {
  let available = false, credential, opened = 0;
  const native = loadJsxModule(new URL('../app/auth/social/nativeProvider.ios.js', import.meta.url), {
    expo: { isRunningInExpoGo: () => false }, 'expo-apple-authentication': {
      isAvailableAsync: async () => available,
      AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
      signInAsync: async () => { opened++; return credential; },
    },
  }, {}, null);
  const challenge = { nonce: 'nonce', challenge_id: 'expected-state' };
  await assert.rejects(native.authenticate(challenge), /unavailable/);
  assert.equal(opened, 0);
  available = true;
  credential = { state: 'wrong-state', identityToken: 'proof' };
  await assert.rejects(native.authenticate(challenge), /could not be verified/);
  credential = { state: challenge.challenge_id, identityToken: null };
  await assert.rejects(native.authenticate(challenge), /could not be verified/);
  credential = { state: challenge.challenge_id, identityToken: 'proof' };
  assert.deepEqual(JSON.parse(JSON.stringify(await native.authenticate(challenge))),
    { identity_token: 'proof', first_name: '', last_name: '' });
});

test('Google explicit sign-in fallback preserves the audience and nonce and rejects missing tokens', async () => {
  const calls = []; let response = { type: 'canceled' };
  const sdk = { GoogleOneTapSignIn: {
    configure: value => calls.push(value), checkPlayServices: async () => {},
    signIn: async () => ({ type: 'noSavedCredentialFound' }),
    createAccount: async () => ({ type: 'noSavedCredentialFound' }),
    presentExplicitSignIn: async () => response,
  }, isNoSavedCredentialFoundResponse: value => value.type === 'noSavedCredentialFound',
     isSuccessResponse: value => value.type === 'success' };
  const native = loadJsxModule(new URL('../app/auth/social/nativeProvider.android.js', import.meta.url), {
    expo: { isRunningInExpoGo: () => false }, 'react-native-nitro-google-signin': sdk,
  }, {}, null);
  const challenge = { nonce: 'server-nonce', client_id: 'server-audience' };
  await assert.rejects(native.authenticate(challenge), error => socialCanceled(error));
  response = { type: 'success', data: { idToken: null } };
  await assert.rejects(native.authenticate(challenge), /did not return a sign-in token/);
  response = { type: 'success', data: { idToken: 'proof', user: {} } };
  assert.equal((await native.authenticate(challenge)).identity_token, 'proof');
  assert.equal(calls.length, 3);
  assert.ok(calls.every(value => value.webClientId === challenge.client_id && value.nonce === challenge.nonce));
});
