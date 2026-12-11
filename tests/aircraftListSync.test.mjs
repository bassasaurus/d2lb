import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';

const tick = () => new Promise(setImmediate);
function harness({ cached = [], online = true } = {}) {
  const state = [], refs = [], timers = new Set();
  let index = 0, refIndex = 0, focus, cleanup, event, rows = cached, calls = 0, finish, reject;
  const sync = new Promise((resolve, fail) => { finish = resolve; reject = fail; });
  const Screen = loadJsxModule(new URL('../app/aircraft/AircraftListScreen.js', import.meta.url), {
    react: { ...React, useCallback: fn => fn, useRef: value => refs[refIndex++] ||= { current: value },
      useState: initial => { const key = index++; if (!(key in state)) state[key] = initial;
        return [state[key], value => { state[key] = typeof value === 'function' ? value(state[key]) : value; }]; } },
    'react-native': { Platform: { OS: 'ios' }, RefreshControl: 'RefreshControl' },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    '@react-navigation/native': { useFocusEffect: callback => { focus = callback; } },
    '@react-native-community/netinfo': { fetch: async () => ({ isConnected: online }) },
    'expo-network': {},
    '../api/axiosConfig': { defaults: { baseURL: 'https://example.test' } },
    '../api/autoSync.mjs': { canAttemptApiSync: network => network.isConnected,
      subscribeAutoSync: callback => { event = callback; return () => { event = null; }; } },
    '../api/requestSync': {requestLogbookSync: async () => { calls++; await sync; }},
    '../storage/flights': { flightScope: async () => 'account', tokenPartition: async () => 'partition',
      flightStore: async () => ({ list: async () => rows, deletedRecords: async () => [] }) },
    '../storage/aircraft': { listAircraft: async () => rows, aircraftScope: scope => scope + '-aircraft' },
    '../storage/tailnumbers': { listTailnumbers: async () => [] },
    '../storage/flightDefaults.mjs': { selectedDefaultType: () => '', aircraftWithDefault: rows => rows },
    '../theme/ThemeProvider': { useAppTheme: () => ({ styles: { blue: 'blue', danger: 'red', muted: 'gray' } }) },
    '../components/PlatformChrome': { FloatingCreateAction: 'Create', useCreateActionClearance: () => 80 },
    '../components/InitialLogbookProgress': 'Progress', '../components/RecordIssue': 'RecordIssue',
    '../components/OverflowLists': { FlatList: 'List' }, '../components/Card': 'Card',
    '../components/AppText': 'Text', './AircraftListCard': 'AircraftCard',
  }, { setTimeout: fn => { timers.add(fn); return fn; }, clearTimeout: fn => timers.delete(fn) });
  function render() { index = refIndex = 0; return nodes(Screen({ navigation: {} })); }
  return { render, list: () => render().find(node => node.type === 'List').props,
    mount: async () => { render(); cleanup = focus(); await tick(); },
    finish: async next => { rows = next; finish(); await tick(); },
    fail: async error => { reject(error); await tick(); },
    blur: () => cleanup(), calls: () => calls,
    expire: () => { for (const fn of timers) fn(); timers.clear(); },
    event: async value => { event?.(value); await tick(); },
  };
}

test('cached aircraft stay visible throughout sync and success adds no connection message', async () => {
  const old = [{ local_id: '1', aircraft_type: 'C172' }];
  const h = harness({ cached: old }); await h.mount();
  assert.deepEqual(h.list().data, old);
  assert.equal(h.calls(), 1);
  const next = [...old, { local_id: '2', aircraft_type: 'B737' }];
  await h.finish(next);
  assert.deepEqual(h.list().data, next);
  assert.equal(h.render().some(node => node.type === 'Text' && /Connected|Saved on/.test(node.props.children)), false);
  assert.equal(h.list().refreshControl.props.tintColor, 'blue');
  h.blur();
});

test('first download shows the shared progress card until completion instead of an empty-aircraft message', async () => {
  const h = harness(); await h.mount();
  assert.equal(h.list().ListEmptyComponent.type, 'Progress');
  assert.equal(h.list().ListEmptyComponent.props.progress.label, 'Syncing Aircraft and Registrations');
  await h.finish([]);
  assert.equal(h.list().ListEmptyComponent.type, 'Text');
  h.blur();
});

test('failed sync preserves cached cards and persistent error feedback; background reads do not re-upload', async () => {
  const h = harness({ cached: [{ local_id: '1' }] }); await h.mount();
  await h.fail({ response: { status: 500 } });
  const error = h.render().find(node => node.type === 'Text' && node.props.style?.color === 'red');
  assert.match(error.props.children, /Sync could not finish/);
  assert.equal(h.list().data.length, 1);
  await h.event('failed');
  assert.equal(h.calls(), 1);
  assert.ok(h.render().some(node => node.props.children === error.props.children));
  h.blur();
});

test('offline opening uses cached aircraft without an upload and dismisses the brief offline notice', async () => {
  const h = harness({ cached: [{ local_id: '1' }], online: false }); await h.mount();
  assert.equal(h.calls(), 0);
  assert.ok(h.render().some(node => node.props.children === 'Not Connected'));
  h.expire();
  assert.equal(h.render().some(node => node.props.children === 'Not Connected'), false);
  assert.equal(h.list().data.length, 1);
  h.blur();
});
