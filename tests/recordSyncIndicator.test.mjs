import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';
import { recordSyncPresentation } from '../app/api/recordSyncActivity.mjs';
import { paletteFor } from '../app/theme/palettes.mjs';

function render(item, { scheme = 'light', activity, animate = true, reduceMotion = false } = {}) {
  const colors = paletteFor(scheme, '#FF000080');
  let state = 0;
  const initialStates = [activity, reduceMotion, 200];
  const Indicator = loadJsxModule(new URL('../app/components/RecordSyncIndicator.js', import.meta.url), {
    react: { ...React, useEffect() {}, useId: () => 'test', useRef: value => ({ current: value }),
      useState: () => [initialStates[state++], () => {}] },
    'react-native': { View: 'View', AccessibilityInfo: {}, Easing: {},
      Animated: { View: 'AnimatedView', Value: class { interpolate() { return 0; } } } },
    'react-native-svg': { __esModule: true, default: 'Svg', Defs: 'Defs', Path: 'Path', Pattern: 'Pattern', Rect: 'Rect' },
    '../api/recordSyncActivity.mjs': { recordSyncPresentation, recordSyncActivity: { snapshot: () => activity } },
    '../theme/ThemeProvider': { useAppTheme: () => ({ colors }) },
  });
  const tree = Indicator({ item, scope: 'test', animate });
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
