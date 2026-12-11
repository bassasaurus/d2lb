import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';
import { paletteFor, ACCENT_OPTIONS } from '../app/theme/palettes.mjs';

const flatten = style => Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : style || {};

test('headings and checkbox labels follow the theme while body text and status overrides retain their roles', () => {
  for (const scheme of ['light','dark']) for (const accent of ['default',...ACCENT_OPTIONS.map(row=>row.id),'#FF000000','#00FF0080']) {
    const colors=paletteFor(scheme,accent);
    const native={Text:'Text',View:'View',Pressable:'Pressable',StyleSheet:{flatten},useWindowDimensions:()=>({fontScale:1})};
    const Text=loadJsxModule(new URL('../app/components/AppText.js',import.meta.url),{
      'react-native':native,'../theme/ThemeProvider':{useAppTheme:()=>({colors})},
    });
    const color=props=>flatten(Text({children:'Example',...props}).props.style).color;
    assert.equal(color({weight:'600'}),colors.accentText);
    assert.equal(color({accessibilityRole:'header'}),colors.accentText);
    assert.equal(color({style:{fontWeight:'bold'}}),colors.accentText);
    assert.equal(color({}),colors.text);
    assert.equal(color({weight:'600',color:colors.danger}),colors.danger);
    assert.equal(color({weight:'600',style:{color:colors.muted}}),colors.muted);
    const Checkbox=loadJsxModule(new URL('../app/components/Checkbox.js',import.meta.url),{
      'react-native':native,'./AppText':'AppText','../theme/ThemeProvider':{useAppTheme:()=>({colors})},
    });
    const labels=nodes(Checkbox({label:'PIC',isChecked:true})).filter(node=>node.type==='AppText');
    assert.equal(labels.find(node=>node.props.children==='PIC').props.color,colors.selectionText);
    assert.equal(labels.find(node=>node.props.children==='✓').props.color,colors.selectedText);
    const neutral={...colors,heading:colors.appearanceText,selectionText:colors.appearanceText};
    const NeutralText=loadJsxModule(new URL('../app/components/AppText.js',import.meta.url),{
      'react-native':native,'../theme/ThemeProvider':{useAppTheme:()=>({colors:neutral})},
    });
    assert.equal(flatten(NeutralText({weight:'600',children:'Flight Details'}).props.style).color,colors.appearanceText);
  }
});

for (const platform of ['ios', 'android']) {
  test(`${platform}: real action buttons, links, and field values use distinct color roles`, () => {
    for (const scheme of ['light', 'dark']) {
      const colors = paletteFor(scheme, '#FF000080');
      const native = { Pressable: 'Pressable', Text: 'Text', Platform: { OS: platform },
        StyleSheet: { create: value => value, absoluteFill: {} } };
      const Button = loadJsxModule(new URL('../app/components/AppButton.js', import.meta.url), {
        'react-native': native, './GlassSurface': 'GlassSurface',
        '../theme/ThemeProvider': { useAppTheme: () => ({ colors }) },
      });
      const label = tree => nodes(tree).find(node => node.type === 'Text');
      assert.equal(label(Button({ title: 'Save', variant: 'text' })).props.style[1].color, colors.actionText);
      assert.equal(label(Button({ title: 'Delete', variant: 'text', tone: 'danger' })).props.style[1].color, colors.danger);
      const link = Button({ title: 'Privacy Policy', variant: 'link' });
      assert.equal(link.props.accessibilityRole, 'link');
      assert.equal(label(link).props.style[1].color, colors.selectionText);
      assert.equal(label(Button({ title: 'Saved', state: 'saved', disabled: true })).props.style[1].color, colors.actionDisabled);
      const Field = loadJsxModule(new URL('../app/components/FieldValueButton.js', import.meta.url), {
        'react-native': native, './AppText': 'AppText',
        '../theme/ThemeProvider': { useAppTheme: () => ({ colors }) },
      });
      const value = nodes(Field({ title: 'Feb 2027' })).find(node => node.type === 'AppText');
      assert.equal(value.props.color, colors.selectionText);
    }
  });
}

test('real custom-color picker has no save action for unchanged presets or saved custom colors', () => {
  for (const accent of ['default', ...ACCENT_OPTIONS.map(option => option.id), '#FF000080']) {
    const colors = paletteFor('dark', accent);
    const Picker = loadJsxModule(new URL('../app/settings/CustomThemeColor.js', import.meta.url), {
      react: { ...React, useEffect: () => {}, useId: () => 'test',
        useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}] },
      'react-native': { Alert: {}, TextInput: 'TextInput', View: 'View' },
      'react-native-svg': { default: 'Svg', Defs: 'Defs', LinearGradient: 'LinearGradient', Rect: 'Rect', Stop: 'Stop', Pattern: 'Pattern' },
      '../components/AppText': 'AppText', '../components/PlatformActionButton': 'ActionButton',
      '../theme/ThemeProvider': { useAppTheme: () => ({ accent, scheme: 'dark', colors, saving: false }) },
    });
    const buttons = nodes(Picker({ onInteractionChange: () => {} })).filter(node => node.type === 'ActionButton');
    assert.equal(buttons.length, 0, accent);
  }
});

for (const platform of ['ios', 'android']) {
  test(`${platform}: Saved uses the same neutral gray for every accent`, () => {
    for (const scheme of ['light', 'dark']) {
      for (const accent of ['default', ...ACCENT_OPTIONS.map(option => option.id), '#FF000000', '#00FF00']) {
        const colors = paletteFor(scheme, accent);
        const Button = loadJsxModule(new URL('../app/components/AppButton.js', import.meta.url), {
          'react-native': { Pressable: 'Pressable', Text: 'Text', Platform: { OS: platform }, StyleSheet: { create: value => value, absoluteFill: {} } },
          './GlassSurface': 'GlassSurface', '../theme/ThemeProvider': { useAppTheme: () => ({ colors }) },
        });
        const tree = Button({ title: 'Saved', state: 'saved', disabled: true });
        const renamed = Button({ title: 'Already Stored', state: 'saved', disabled: true });
        const ordinary = Button({ title: 'Saved', state: 'idle', disabled: true });
        const expected = scheme === 'dark' ? '#343b45' : '#e2e5e9';
        assert.equal(tree.props.accessibilityState.disabled, true);
        assert.equal(nodes(tree).find(node => node.type === 'Text').props.style[1].color, colors.actionDisabled);
        if (platform === 'ios') {
          const glass = nodes(tree).find(node => node.type === 'GlassSurface');
          assert.equal(glass.props.tintColor, expected);
          assert.equal(glass.props.fallbackColor, expected);
          assert.equal(nodes(renamed).find(node=>node.type==='GlassSurface').props.tintColor,expected);
          assert.notEqual(nodes(ordinary).find(node=>node.type==='GlassSurface').props.tintColor,expected);
        } else {
          assert.equal(tree.props.style({pressed:false})[1].backgroundColor,expected);
          assert.equal(renamed.props.style({pressed:false})[1].backgroundColor,expected);
          assert.notEqual(ordinary.props.style({pressed:false})[1].backgroundColor,expected);
        }
      }
    }
  });
}
