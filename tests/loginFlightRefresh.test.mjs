import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createFlightStore } from '../app/storage/flightStore.mjs';
import { createDraftStore, draftKey } from '../app/drafts/draftStore.mjs';
import { shouldRefreshLogbook } from '../app/api/logbookRefresh.mjs';
import { acceptDeviceSession } from '../app/auth/acceptDeviceSession.mjs';
import { adapter } from './helpers/sqlite.mjs';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';
import { hookHarness } from './helpers/hookHarness.mjs';

const origin = 'http://10.0.2.2:8000';
const digest = value => createHash('sha256').update(value).digest('hex');
const scope = digest(`${origin}|account:42`);
const marker = 'flight-window-sync';
const flight = { id: 1, date: '2026-12-01', route: 'AAA-BBB', duration: '1.0', approaches: [] };

async function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const store = await createFlightStore(adapter(db));
  const values = new Map();
  const storage = { getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => values.set(key, value), removeItem: async key => values.delete(key) };
  const session = { getToken: async () => 'new-token' };
  let download = async () => ({ results: [{ ...flight, remarks: 'updated online' }, { ...flight, id: 3 }], next: null, count: 2 });
  const api = { defaults: { baseURL: origin }, get: (...args) => download(...args) };
  const module = loadJsxModule(new URL('../app/storage/flights.js', import.meta.url), {
    '../monitoring': { monitoring: { report() {} } }, '../auth/session': { session },
    'expo-sqlite': { openDatabaseAsync: async () => adapter(db) },
    'expo-crypto': { CryptoDigestAlgorithm: { SHA256: 'sha256' }, digestStringAsync: async (_, value) => digest(value) },
    '@react-native-async-storage/async-storage': storage, '../api/axiosConfig': api,
    './flightStore.mjs': { createFlightStore: async () => store },
  }, {}, null);
  // Axios response envelope; the downloader otherwise exercises its real logic.
  api.get = async (...args) => ({ data: await download(...args) });
  await store.cacheSnapshot(scope, [flight, { ...flight, id: 2 }]);
  await store.cacheReference(scope, marker, [{ downloaded_at: '2026-12-01T00:00:00Z', flight_metadata_version: 'lesson-locks-v1' }]);
  return { ...module, store, storage, setDownload: fn => { download = fn; } };
}

test('accepted sign-in marks an existing snapshot stale before publishing the session', async t => {
  const f = await fixture(t);
  const before = await f.store.list(scope);
  await acceptDeviceSession({ token: 'new-token', account_id: 42 }, { token: null, version: 1 }, {
    bind: (token, account) => f.bindAccountScope(token, account, { refreshFlights: true }),
    save: async () => {
      assert.deepEqual(await f.store.reference(scope, marker), []);
      assert.equal(shouldRefreshLogbook({ hasSnapshot: false, pending: 0 }), true);
      assert.deepEqual(await f.store.list(scope), before);
      return true;
    }, revoke: () => assert.fail('successful login must not revoke its credential'),
  });
  await f.refreshFlightCache(scope);
  assert.equal((await f.store.list(scope)).some(row => row.id === 3), true);
  assert.ok((await f.store.reference(scope, marker))[0].downloaded_at);
});

test('login and download preserve pending edits, creates, tombstones, retry identity and drafts', async t => {
  const f = await fixture(t);
  await f.store.save(scope, 'server:1', { ...flight, remarks: 'local pending edit' });
  await f.store.save(scope, 'local-create', { ...flight, id: undefined, route: 'BBB-CCC' });
  await f.store.remove(scope, 'server:2');
  const operation = await f.store.nextOperation(scope, 'stable-retry-id');
  const drafts = createDraftStore(f.storage);
  const key = draftKey(scope, 'flight', 'new');
  await drafts.save(key, {}, { route: 'unfinished', duration: '' });
  const originalDraft = await f.storage.getItem(key);
  await f.bindAccountScope('new-token', 42, { refreshFlights: true });
  f.setDownload(async () => ({ results: [flight, { ...flight, id: 2 }, { ...flight, id: 3 }], count: 3, next: null }));
  await f.refreshFlightCache(scope);
  const rows = await f.store.list(scope);
  assert.equal(rows.find(row => row.id === 1).remarks, 'local pending edit');
  assert.ok(rows.find(row => row.local_id === 'local-create'));
  assert.equal(rows.some(row => row.id === 2), false);
  assert.ok(rows.find(row => row.id === 3));
  assert.equal(await f.store.pendingCount(scope), 3);
  assert.deepEqual(await f.store.nextOperation(scope, 'must-not-replace-retry-id'), operation);
  assert.equal(await f.storage.getItem(key), originalDraft);
});

test('interrupted refresh retains cached data and remains due until a successful retry', async t => {
  const f = await fixture(t);
  const before = await f.store.list(scope);
  await f.bindAccountScope('new-token', 42, { refreshFlights: true });
  f.setDownload(async () => { throw new Error('Offline'); });
  await assert.rejects(f.refreshFlightCache(scope), /Offline/);
  assert.deepEqual(await f.store.list(scope), before);
  assert.deepEqual(await f.store.reference(scope, marker), []);
  f.setDownload(async () => ({ results: [flight], count: 1, next: null }));
  await f.refreshFlightCache(scope);
  assert.ok((await f.store.reference(scope, marker))[0].downloaded_at);
});

test('background device-session registration leaves a valid snapshot and other accounts alone', async t => {
  const f = await fixture(t);
  const before = await f.store.reference(scope, marker);
  await f.store.cacheReference('another-account', marker, before);
  await f.bindAccountScope('rotated-token', 42);
  assert.deepEqual(await f.store.reference(scope, marker), before);
  await f.bindAccountScope('new-token', 42, { refreshFlights: true });
  assert.deepEqual(await f.store.reference('another-account', marker), before);
});

test('the actual login form requests freshness only after server authentication succeeds', async () => {
  const h = hookHarness();
  let rejectLogin = true;
  const bindings = [];
  let saved = 0;
  const Screen = loadJsxModule(new URL('../app/Screens/LoginScreen.js', import.meta.url), {
    '../auth/social/SocialSignInCard': 'SocialSignInCard',
    react: h.react, 'react-native': { View: 'View', Image: 'Image', Pressable: 'Pressable',
      StyleSheet: { create: value => value }, Alert: { alert() {} },
      Platform: { OS: 'android', select: options => options.android ?? options.default } },
    '../auth/acceptDeviceSession.mjs': { acceptDeviceSession },
    '../auth/session': { authOrigin: origin, revocations: { enqueue() {} },
      session: { snapshot: () => ({ token: null, version: 1 }), signIn: async () => { saved++; return true; } } },
    '../auth/deviceMetadata': { deviceMetadata: () => ({}) },
    '../storage/flights': { bindAccountScope: async (...args) => bindings.push(args) },
    '../api/axiosConfig': { post: async () => {
      if (rejectLogin) throw { response: { status: 401 } };
      return { data: { token: 'new-token', account_id: 42 } };
    } },
    '../context/AppProviders': { useActivity: () => ({ setVisible() {} }), useAuthSession: () => ({}) },
    '../theme/ThemeProvider': { useAppTheme: () => ({ styles: {} }) },
    '../components/FormKeyboardAvoidingView': 'Keyboard', '../components/Card': 'Card',
    '../components/PlatformActionButton': 'Button', '../components/PrimaryActionButton': 'Button',
    '../components/FormScrollView': 'Scroll', '../components/ActivityModal': 'Activity',
    '../components/AppTextInput': 'Input', '../components/AppText': 'Text',
    '../settings/publicDocuments': { openPublicDocument() {} },
    'react-native-safe-area-context': { SafeAreaView: 'SafeArea' }, formik: { Formik: 'Formik' },
    '../assets/D2LB_LOGO_Dark_top.png': 1,
  });
  const form = nodes(h.render(() => Screen())).find(node => node.type === 'Formik');
  const helpers = { setSubmitting() {}, setFieldValue() {} };
  await form.props.onSubmit({ username: 'pilot@example.invalid', password: 'test-only' }, helpers);
  assert.equal(bindings.length, 0);
  rejectLogin = false;
  await form.props.onSubmit({ username: 'pilot@example.invalid', password: 'test-only' }, helpers);
  assert.equal(saved, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(bindings)), [['new-token', 42, { refreshFlights: true }]]);
});
