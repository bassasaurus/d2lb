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

test('list and detail headers place the index and lock below the date with other text at the top', () => {
  for (const wrapRoute of [false,true]) {
    const tree = Header({...props,wrapRoute,locked:true});
    assert.equal(tree.props.style[0].alignItems,'flex-start');
    const dateColumn = tree.props.children[0];
    assert.equal(dateColumn.props.style[0].alignSelf,'stretch');
    const indexRow = dateColumn.props.children.at(-1);
    assert.equal(indexRow.props.style.marginTop,'auto');
    assert.equal(nodes(indexRow).find(node=>node.type==='AppText').props.children,123);
    assert.equal(nodes(indexRow).find(node=>node.type==='LessonLock').props.size,11);
    const texts = nodes(dateColumn).filter(node=>node.type==='AppText');
    assert.ok(texts.slice(0,-1).every(node=>node.props.weight==='bold'));
  }
});

test('sync badge replaces plain index in its existing position and keeps the lesson lock', () => {
  const badge={type:'SyncBadge',props:{}};
  const tree=Header({...props,locked:true,syncIndicator:badge});
  assert.ok(nodes(tree).includes(badge));
  assert.ok(!nodes(tree).some(node=>node.type==='AppText' && node.props.children===123));
  assert.ok(nodes(tree).some(node=>node.type==='LessonLock'));
  const date=nodes(tree).find(node=>node.props?.accessibilityLabel?.startsWith('Index'));
  assert.equal(date.props.accessible,false);
});

test('sync badge width stays consistent across short and long dates', () => {
  for (const date of ['2026-05-01','2026-11-13','2026-09-30']) {
    const badge={type:'SyncBadge',props:{}};
    const tree=Header({...props,date,syncIndicator:badge});
    const wrapper=nodes(tree).find(node=>node.props?.children===badge);
    assert.equal(wrapper.props.style.width,56);
  }
});
