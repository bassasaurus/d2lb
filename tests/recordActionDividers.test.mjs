import test from 'node:test';
import assert from 'node:assert/strict';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';

const Actions = loadJsxModule(new URL('../app/components/RecordActions.js', import.meta.url), {
  'react-native': { View: 'View', StyleSheet: { create: value => value } },
  './PlatformActionButton': 'Button', './LessonLock': 'Lock', './AppText': 'Text',
  '../theme/ThemeProvider': { useAppTheme: () => ({ colors: { border: '#888888', muted: '#777777' } }) },
});

test('optional divider retains delete/update callbacks and theme border styling', () => {
  let deleted = 0, updated = 0;
  const tree = Actions({ divided: true, compact: true, recordName: 'flight',
    onDelete: () => deleted++, onUpdate: () => updated++ });
  const all = nodes(tree);
  const divider = all.find(node => node.props.style?.width === 1);
  assert.equal(divider.props.style.backgroundColor, '#888888');
  assert.equal(divider.props.accessible, false);
  all.find(node => node.type === 'Button' && node.props.title === 'Delete').props.onPress();
  all.find(node => node.type === 'Button' && node.props.title === 'Update').props.onPress();
  assert.equal(deleted, 1);
  assert.equal(updated, 1);
  assert.equal(nodes(Actions({ onUpdate() {}, divided: true })).some(node => node.props.style?.width === 1), false);
});

test('signed and pending lessons keep delete available without enabling update', () => {
  for (const state of [{ locked: true }, { pending: true }]) {
    const all = nodes(Actions({ divided: true, onDelete() {}, onUpdate() {}, ...state }));
    assert.ok(all.some(node => node.type === 'Button' && node.props.title === 'Delete'));
    assert.equal(all.some(node => node.type === 'Button' && node.props.title === 'Update'), false);
    assert.ok(all.some(node => state.locked ? node.type === 'Lock' : node.props.children === 'Pending Signoff'));
  }
});
