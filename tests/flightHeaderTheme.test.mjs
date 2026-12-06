import test from 'node:test';
import assert from 'node:assert/strict';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';
const colors = { primary: '#783abc', muted: '#777777', text: '#111111' };
const Header = loadJsxModule(new URL('../app/components/FlightHeader.js', import.meta.url), {
  'react-native': { View: 'View', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ fontScale: 1 }) },
  './AppText': 'AppText', './LessonLock': 'LessonLock',
  '../theme/ThemeProvider': { useAppTheme: () => ({ colors }) },
});
const props = { index: 123, date: '2026-12-05', type: 'C172', reg: 'N123', dur: '1.5',
  route: 'IAH-HOU', crew: 'PIC Dual', pendingSignoff: true };

test('all flight-list header text follows the selected accent, including index, route and roles', () => {
  const text = nodes(Header({ ...props, accentText: true })).filter(node => node.type === 'AppText');
  assert.ok(text.length >= 7);
  assert.ok(text.every(node => node.props.color === colors.primary));
  assert.ok(text.some(node => node.props.children === 123));
});

test('detail headers retain their existing text hierarchy unless accent text is requested', () => {
  const text = nodes(Header(props)).filter(node => node.type === 'AppText');
  assert.equal(text.find(node => node.props.children === 'IAH-HOU').props.color, colors.text);
  assert.equal(text.find(node => node.props.children === 123).props.color, colors.muted);
});
