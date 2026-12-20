import test from 'node:test';
import assert from 'node:assert/strict';
import {loadJsxModule, nodes} from './helpers/jsxModule.mjs';

for (const platform of ['android', 'ios']) {
  test(`${platform}: screen title is centered between matching action slots`, () => {
    const Header = loadJsxModule(new URL('../app/components/PlatformChrome.js', import.meta.url), {
      'react-native': {Platform: {OS: platform}, View: 'View', Text: 'Text',
        StyleSheet: {create: styles => styles}},
      './GlassSurface': 'Glass',
      './ThemeToggle': 'ThemeToggle',
      '@react-navigation/elements': {getHeaderTitle: () => 'Flight Details'},
      'react-native-safe-area-context': {useSafeAreaInsets: () => ({top: 24})},
      '../theme/ThemeProvider': {useAppTheme: () => ({colors: {heading: '#fff', chromeSurface: '#123'}})},
    }, {}, 'PlatformHeaderBar');
    const flatten = style => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
    for (const right of [undefined, 'Close']) {
      const tree = nodes(Header({title: 'Flight Details', left: 'Back', right}));
      const title = tree.find(n => n.type === 'Text');
      assert.equal(flatten(title.props.style).textAlign, 'center');
      const slots = tree.filter(n => n.type === 'View' && flatten(n.props.style).minWidth === 48);
      assert.equal(slots.length, 2);
      assert.deepEqual(flatten(slots[0].props.style), flatten(slots[1].props.style));
      assert.equal(title.props.numberOfLines, 1);
      assert.equal(title.props.maxFontSizeMultiplier, 1.4);
    }
  });
}
