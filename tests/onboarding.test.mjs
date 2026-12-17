import test from 'node:test';
import assert from 'node:assert/strict';
import { createSetupClient, setupDestination, SETUP_CHOICES, IMPORT_INSTRUCTIONS } from '../app/onboarding/setup.mjs';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';

function fixture() {
  let owner = 'account-a';
  const memory = new Map(); const posts = []; const gets = [];
  const transport = {
    get: async (url, config) => { gets.push({ url, config }); return { data: { visible: true, path: '', steps: [] } }; },
    post: async (url, data, config) => { posts.push({ url, data, config }); return { data: { visible: false, steps: [] } }; },
  };
  const client = createSetupClient({ transport, scope: async () => owner, token: async () => 'test-token', cache: {
    get: async (scope, key) => memory.get(`${scope}/${key}`),
    set: async (scope, key, data) => { memory.set(`${scope}/${key}`, data); },
  } });
  return { client, transport, posts, gets, memory, switchAccount() { owner = 'account-b'; } };
}
test('setup choices put Start Fresh first and keep imports on a computer', () => {
  assert.deepEqual(SETUP_CHOICES.map(row => row.key), ['fresh', 'import', 'balances', 'instructor']);
  assert.match(IMPORT_INSTRUCTIONS, /from a computer using the same account/);
  assert.equal(setupDestination('aircraft')[1].params.screen, 'AircraftForm');
  assert.equal(setupDestination('registration')[1].params.screen, 'AircraftTailnumberCreate');
  assert.equal(setupDestination('flight')[1].params.screen, 'FlightCreate');
  assert.equal(setupDestination('defaults')[1].screen, 'Settings');
});
test('progress loads fresh, pins authentication and caches separately for the guide', async () => {
  const f = fixture();
  await f.client.load(false); await f.client.load(true);
  assert.equal(f.gets[0].config.pinnedToken, 'test-token');
  assert.equal(f.gets[1].url, '/api/mobile/onboarding/?show=1');
  assert.equal(f.memory.size, 2);
  await f.client.update({ action: 'dismiss' });
  assert.equal(f.posts[0].data.action, 'dismiss');
  assert.equal(f.memory.get('account-a/onboarding').visible, false);
});
test('offline progress is readable but a failed mutation is never reported as saved', async () => {
  const f = fixture(); await f.client.load();
  f.transport.get = async () => { throw new Error('offline'); };
  f.transport.post = async () => { throw new Error('offline'); };
  assert.equal((await f.client.load()).offline, true);
  await assert.rejects(f.client.update({ action: 'choose', path: 'fresh' }), /offline/);
  assert.equal(f.memory.get('account-a/onboarding').path, '');
});
test('late responses and cached progress never cross accounts', async () => {
  const f = fixture();
  f.transport.get = async () => { f.switchAccount(); return { data: { visible: true } }; };
  await assert.rejects(f.client.load(), /Account changed/);
  assert.equal(f.memory.size, 0);
});

function render(progress, { show = false, dark = false } = {}) {
  const updates = []; const navigation = [];
  const Setup = loadJsxModule(new URL('../app/onboarding/SetupChecklist.js', import.meta.url), {
    'expo-clipboard': { setStringAsync: async () => {} },
    '../components/AppText': 'Text', '../components/Card': 'Card', '../components/PlatformActionButton': 'Button',
    '../theme/ThemeProvider': { useAppTheme: () => ({ colors: { background: dark ? '#111' : '#fff', muted: '#888', border: '#555', danger: '#f00' } }) },
    '../context/AppProviders': { useTrainingNotifications: () => ({ status: 'enabled' }) },
    './useSetup': () => ({ data: progress, update: action => updates.push(action) }),
  });
  return { tree: Setup({ show, navigation: { navigate: (...args) => navigation.push(args) } }), updates, navigation };
}
for (const dark of [false, true]) test(`setup displays choices and computer import guidance in ${dark ? 'dark' : 'light'} mode`, () => {
  const start = render({ visible: true, path: '', steps: [] }, { dark });
  const buttons = nodes(start.tree).filter(node => node.type === 'Button');
  assert.equal(buttons[0].props.title, 'Start Fresh');
  buttons.find(node => node.props.title === 'Import a Logbook').props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(start.updates)), [{ action: 'choose', path: 'import' }]);
  const imported = render({ visible: true, path: 'import', completed: 0, total: 1, steps: [{ kind: 'import', label: 'Import and Review Your Logbook', done: false }] }, { dark });
  assert.ok(nodes(imported.tree).some(node => node.props?.children === IMPORT_INSTRUCTIONS || node.props?.children?.includes?.(IMPORT_INSTRUCTIONS)));
  assert.ok(nodes(imported.tree).some(node => node.props?.title === 'Copy Website Link'));
  assert.ok(nodes(imported.tree).some(node => node.props?.title === 'I’ll Do This Later'));
});
test('existing and completed accounts do not get a forced checklist', () => {
  assert.equal(render({ visible: false }).tree, null);
  assert.equal(render({ visible: true, complete: true }).tree, null);
  assert.ok(render({ visible: false }, { show: true }).tree);
});
test('defaults support skip without completing unrelated required steps', () => {
  const f = render({ visible: true, path: 'fresh', total: 2, completed: 0,
    steps: [{ kind: 'defaults', label: 'Set Flight Defaults', optional: true, done: false }] });
  nodes(f.tree).find(node => node.props?.title === 'Skip for Now').props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(f.updates)), [{ action: 'skip_defaults' }]);
});

test('instructor setup leads to Settings before signing tools and all paths stay available', () => {
  const f = render({ visible: true, path: 'instructor', total: 2, completed: 0,
    steps: [{ kind: 'instructor', label: 'Enable Instructor Features', done: false },
      { kind: 'training', label: 'Sign Your First Training Record', done: false }] });
  nodes(f.tree).find(node => node.props?.title === 'Sign Your First Training Record').props.onPress();
  assert.equal(f.navigation[0][1].screen, 'Settings');
  const ready = render({ visible: true, path: 'instructor', total: 2, completed: 1,
    steps: [{ kind: 'instructor', label: 'Enable Instructor Features', done: true },
      { kind: 'training', label: 'Sign Your First Training Record', done: false }] });
  nodes(ready.tree).find(node => node.props?.title === 'Sign Your First Training Record').props.onPress();
  assert.equal(ready.navigation[0][1].screen, 'Instructor Records');
});
