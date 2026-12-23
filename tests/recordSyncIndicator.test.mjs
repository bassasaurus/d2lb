import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';
import { recordSyncPresentation } from '../app/api/recordSyncActivity.mjs';
import { paletteFor } from '../app/theme/palettes.mjs';

function render(item, { scheme = 'light', activity, animate = true, reduceMotion = false, index, compact = false } = {}) {
  const colors = paletteFor(scheme, '#FF000080');
  let state = 0;
  const initialStates = [activity, reduceMotion, 200];
  const Indicator = loadJsxModule(new URL('../app/components/RecordSyncIndicator.js', import.meta.url), {
    react: { ...React, useEffect() {}, useId: () => 'test', useRef: value => ({ current: value }),
      useState: () => [initialStates[state++], () => {}] },
    './AppText': 'AppText',
    'react-native': { View: 'View', AccessibilityInfo: {}, Easing: {},
      Animated: { View: 'AnimatedView', Value: class { interpolate() { return 0; } } } },
    'react-native-svg': { __esModule: true, default: 'Svg', Defs: 'Defs', Path: 'Path', Pattern: 'Pattern', Rect: 'Rect' },
    '../api/recordSyncActivity.mjs': { recordSyncPresentation, recordSyncActivity: { snapshot: () => activity } },
    '../theme/ThemeProvider': { useAppTheme: () => ({ colors }) },
  });
  const tree = Indicator({ item, scope: 'test', animate, index, compact });
  return { tree, colors, striped: nodes(tree).some(node => node.type === 'Pattern') };
}

for (const scheme of ['light', 'dark']) {
  test(`${scheme}: drafts are solid orange; pending sync is striped orange`, () => {
    const draft = render({ is_draft: true, sync_state: 'pending_create' }, { scheme });
    assert.equal(draft.striped, false);
    assert.match(draft.tree.props.accessibilityLabel, /^Draft/);
    assert.equal(draft.tree.props.style.backgroundColor, draft.colors.syncIndicatorPending);
    for (const animate of [true, false]) {
      const pending = render({ sync_state: 'pending_update' }, { scheme, animate, reduceMotion: true });
      assert.equal(pending.striped, true);
      assert.equal(pending.tree.props.accessibilityLabel, 'Pending Sync');
      assert.equal(pending.tree.props.style.backgroundColor, pending.colors.syncIndicatorPending);
    }
  });
}

test('synced, failed, and actively sending indicators retain their distinct status', () => {
  const synced = render({ sync_state: 'synced' });
  assert.equal(synced.striped, false);
  assert.equal(synced.tree.props.style.backgroundColor, synced.colors.syncIndicatorSynced);
  const failed = render({ sync_state: 'pending_update', sync_error: 'Offline' });
  assert.equal(failed.striped, false);
  assert.equal(failed.tree.props.accessibilityLabel, 'Sync failed');
  assert.equal(failed.tree.props.style.backgroundColor, failed.colors.syncIndicatorFailed);
  const sending = render({ sync_state: 'pending_update', sync_generation: 1 }, { activity: { phase: 'sending', generation: 1 } });
  assert.equal(sending.striped, true);
  assert.equal(sending.tree.props.accessibilityLabel, 'Sync in progress');
  assert.equal(sending.tree.props.style.backgroundColor, sending.colors.syncIndicatorSynced);
});

for (const scheme of ['light', 'dark']) {
  test(`${scheme}: index badge shows white numbers on green and announces sync state`, () => {
    const {tree} = render({sync_state:'synced'}, {scheme,index:3231});
    assert.equal(tree.props.style.backgroundColor, '#18743b');
    assert.equal(tree.props.accessibilityLabel, 'Index 3231, Synced');
    const number = nodes(tree).find(node=>node.type==='AppText');
    assert.equal(number.props.children,3231);
    assert.equal(number.props.color,'#ffffff');
    assert.equal(tree.props.style.width,'100%');
    assert.equal(number.props.style.textAlign,'center');
  });
}
test('index badge retains draft, pending, sending, and error distinctions', () => {
  const draft = render({is_draft:true}, {index:4});
  assert.equal(draft.striped,false);
  assert.match(draft.tree.props.accessibilityLabel,/Draft/);
  const pending = render({sync_state:'pending_update'}, {index:4});
  assert.equal(pending.striped,true);
  assert.equal(pending.tree.props.style.backgroundColor,'#b45309');
  const failed = render({sync_state:'pending_update',sync_error:'Offline'}, {index:4});
  assert.equal(failed.tree.props.style.backgroundColor,'#ba1a2c');
  assert.match(failed.tree.props.accessibilityLabel,/Sync failed/);
  const sending=render({sync_state:'pending_update',sync_generation:2},{index:4,activity:{phase:'sending',generation:2}});
  assert.equal(sending.striped,true);
  assert.match(sending.tree.props.accessibilityLabel,/Sync in progress/);
});

test('unsynced new flights retain a status badge before receiving an index', () => {
  for (const [item,expected] of [[{is_draft:true},'Draft'],[{sync_state:'pending_create'},'Pending']]) {
    const {tree}=render(item,{compact:true,index:null});
    assert.equal(nodes(tree).find(node=>node.type==='AppText').props.children,expected);
    assert.ok(!tree.props.accessibilityLabel.includes('null'));
  }
});

test('flight badges remain pending until a valid server index is present', () => {
  for (const index of [undefined, null, 0, -1, 1.5, '', '3231', Number.NaN]) {
    const {tree,striped}=render({sync_state:'synced'},{compact:true,index});
    assert.equal(nodes(tree).find(node=>node.type==='AppText').props.children,'Pending');
    assert.equal(tree.props.accessibilityLabel,'Pending Sync');
    assert.equal(tree.props.style.backgroundColor,'#b45309');
    assert.equal(striped,true);
  }
});

test('an upload acknowledgment does not turn a flight green before its index arrives', () => {
  const item={sync_state:'pending_create',sync_generation:2};
  const activity={phase:'synced',generation:2};
  const pending=render(item,{compact:true,activity});
  assert.equal(pending.tree.props.style.backgroundColor,'#b45309');
  assert.equal(pending.tree.props.accessibilityLabel,'Pending Sync');
  const refreshed=render(item,{compact:true,index:3231,activity});
  assert.equal(refreshed.tree.props.style.backgroundColor,'#18743b');
  assert.equal(refreshed.tree.props.accessibilityLabel,'Index 3231, Synced');
});

test('a sending flight without an index uses orange stripes and retains its syncing message', () => {
  const {tree,striped}=render({sync_state:'pending_create',sync_generation:2},
    {compact:true,activity:{phase:'sending',generation:2}});
  assert.equal(tree.props.style.backgroundColor,'#b45309');
  assert.equal(tree.props.accessibilityLabel,'Sync in progress');
  assert.equal(nodes(tree).find(node=>node.type==='AppText').props.children,'Syncing');
  assert.equal(striped,true);
});
