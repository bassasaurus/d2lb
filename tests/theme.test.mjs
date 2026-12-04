import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES, effectiveScheme, ACCENT_OPTIONS, paletteFor } from '../app/theme/palettes.mjs';
import { createPreferenceStore, THEME_KEY, ACCENT_KEY, createAccentPreferenceStore } from '../app/theme/preferenceStore.mjs';
import { normalizeHex, rgbChannels, rgbHex, hexToHsv, hsvHex, wheelSelection } from '../app/theme/customColor.mjs';

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('system preference follows changes; explicit preferences remain stable', () => {
  assert.equal(effectiveScheme('system', 'dark'), 'dark');
  assert.equal(effectiveScheme('system', 'light'), 'light');
  assert.equal(effectiveScheme('system', null), 'light');
  assert.equal(effectiveScheme('dark', 'light'), 'dark');
  assert.equal(effectiveScheme('light', 'dark'), 'light');
});

test('saved preference survives creating a new preference store and invalid data falls back safely', async () => {
  const rows = new Map();
  const storage = { getItem: async key => rows.get(key), setItem: async (key, value) => { rows.set(key, value); } };
  const first = createPreferenceStore(storage);
  assert.equal(await first.load(), 'system');
  await first.save('dark');
  assert.equal(await createPreferenceStore(storage).load(), 'dark');
  await assert.rejects(first.save('invalid'));
  assert.equal(rows.get(THEME_KEY), 'dark');
  rows.set(THEME_KEY, 'invalid');
  assert.equal(await first.load(), 'system');
});

test('rapid choices persist in order and a failed write does not prevent the next choice', async () => {
  let stored = 'system';
  let first = true;
  const storage = {
    getItem: async () => stored,
    setItem: async (key, value) => {
      if (first) { first = false; throw new Error('storage unavailable'); }
      stored = value;
    },
  };
  const preferences = createPreferenceStore(storage);
  await assert.rejects(preferences.save('dark'));
  assert.equal(await preferences.load(), 'system');
  await Promise.all([preferences.save('light'), preferences.save('dark'), preferences.save('system')]);
  assert.equal(await createPreferenceStore(storage).load(), 'system');
});

for (const [name, colors] of Object.entries(PALETTES)) {
  test(`${name} palette keeps text, links, status colors and button labels readable`, () => {
    for (const background of ['background', 'surface']) {
      for (const foreground of ['text', 'muted', 'primary', 'danger', 'success']) {
        assert.ok(contrast(colors[background], colors[foreground]) >= 4.5, `${foreground} on ${background}`);
      }
    }
    assert.ok(contrast(colors.chromeSurface, colors.text) >= 4.5, 'Header title contrast');
    assert.ok(contrast(colors.actionContainer, colors.onActionContainer) >= 4.5, 'Material action contrast');
    assert.equal(colors.selected, colors.drawerSelected);
    assert.equal(colors.selectedText, colors.drawerSelectedText);
    assert.ok(contrast(colors.selected, colors.selectedText) >= 4.5, 'Selected option contrast');
    for (const action of ['actionBlue', 'actionDanger', 'actionGreen']) {
      assert.ok(contrast(colors[action], colors.onAction) >= 4.5, `White icons on ${action}`);
    }
  });
}

test('theme color persists independently of light/dark and invalid data restores Default', async () => {
  const rows = new Map();
  const storage = { getItem: async key => rows.get(key), setItem: async (key, value) => { rows.set(key, value); } };
  const accent = createAccentPreferenceStore(storage);
  assert.equal(await accent.load(), 'default');
  await createPreferenceStore(storage).save('dark');
  await accent.save('teal');
  assert.equal(await createAccentPreferenceStore(storage).load(), 'teal');
  assert.equal(rows.get(THEME_KEY), 'dark');
  await assert.rejects(accent.save('invalid'));
  assert.equal(rows.get(ACCENT_KEY), 'teal');
  rows.set(ACCENT_KEY, 'invalid');
  assert.equal(await accent.load(), 'default');
  assert.equal(paletteFor('light', '__proto__'), PALETTES.light);
  await accent.save('default');
  assert.equal(await createAccentPreferenceStore(storage).load(), 'default');
});

test('Default preserves the original palette and Blue tints the drawer like other accents', () => {
  for (const scheme of ['light', 'dark']) {
    assert.equal(paletteFor(scheme, 'default'), PALETTES[scheme]);
    assert.equal(paletteFor(scheme), PALETTES[scheme]);
    const blue = paletteFor(scheme, 'blue');
    assert.notEqual(blue.drawerSelected, PALETTES[scheme].drawerSelected);
    assert.equal(blue.drawerSelected, blue.actionContainer);
    assert.equal(blue.drawerSelectedText, blue.onActionContainer);
  }
});

test('failed theme-color writes preserve the saved color and subsequent choices work', async () => {
  let stored = 'violet', fail = true;
  const store = createAccentPreferenceStore({ getItem: async () => stored, setItem: async (key, value) => {
    if (fail) { fail = false; throw new Error('disk unavailable'); }
    stored = value;
  } });
  await assert.rejects(store.save('teal'));
  assert.equal(await store.load(), 'violet');
  await Promise.all([store.save('rose'), store.save('amber')]);
  assert.equal(await store.load(), 'amber');
});

test('custom hex entry normalizes complete colors and rejects malformed values', () => {
  assert.equal(normalizeHex(' #a3f '), '#AA33FF');
  assert.equal(normalizeHex('12abcd'), '#12ABCD');
  for (const value of ['', '#12', '#12345', '#12345678', '#GG0000', 'red', null, {}]) assert.equal(normalizeHex(value), null);
  assert.deepEqual(rgbChannels('#12ABCD'), [18, 171, 205]);
  assert.equal(rgbHex([-5, 127.8, 999]), '#0080FF');
});

test('color wheel preserves entered colors and handles center, rim and out-of-bounds touches', () => {
  for (const red of [0, 64, 128, 192, 255]) for (const green of [0, 64, 128, 192, 255]) for (const blue of [0, 64, 128, 192, 255]) {
    const hex = rgbHex([red, green, blue]);
    assert.equal(hsvHex(hexToHsv(hex)), hex);
  }
  assert.equal(wheelSelection(120, 120, 240).s, 0);
  assert.equal(hsvHex({ ...wheelSelection(232, 120, 240), v: 1 }), '#FF0000');
  assert.equal(wheelSelection(999, 120, 240).s, 1);
  assert.equal(hsvHex({ h: 360, s: 1, v: 1 }), '#FF0000');
  assert.equal(hsvHex({ h: 120, s: 1, v: 0 }), '#000000');
  assert.equal(hsvHex({ h: 120, s: 0, v: 1 }), '#FFFFFF');
  assert.deepEqual(wheelSelection(232, 120, 240), wheelSelection(464, 240, 480));
});

test('custom colors survive restart, switching presets, and Default restoration', async () => {
  const rows = new Map();
  const storage = { getItem: async key => rows.get(key), setItem: async (key, value) => { rows.set(key, value); } };
  const store = createAccentPreferenceStore(storage);
  for (const value of ['#00FF80', 'teal', '#FFFFFF', 'default']) {
    await store.save(value);
    assert.equal(await createAccentPreferenceStore(storage).load(), value);
  }
  await assert.rejects(store.save('#12345'));
  assert.equal(await store.load(), 'default');
});

test('custom RGB colors, including black and white, keep links and selections readable in both modes', () => {
  for (const red of [0, 64, 128, 192, 255]) for (const green of [0, 64, 128, 192, 255]) for (const blue of [0, 64, 128, 192, 255]) {
    const hex = rgbHex([red, green, blue]);
    for (const scheme of ['light', 'dark']) {
      const colors = paletteFor(scheme, hex);
      for (const background of [colors.surface, colors.background]) assert.ok(contrast(colors.primary, background) >= 4.5, `${hex} ${scheme} link`);
      assert.ok(contrast(colors.actionBlue, colors.onAction) >= 4.5, `${hex} button`);
      assert.ok(contrast(colors.selected, colors.selectedText) >= 4.5, `${hex} selection`);
      assert.ok(contrast(colors.actionContainer, colors.onActionContainer) >= 4.5, `${hex} Material action`);
      assert.equal(colors.drawerSelected, colors.selected);
      for (const key of ['danger', 'warning', 'success']) assert.equal(colors[key], PALETTES[scheme][key]);
    }
  }
});

for (const { id } of ACCENT_OPTIONS) {
  for (const scheme of ['light', 'dark']) {
    test(`${id} ${scheme} accent remains readable without changing status meanings`, () => {
      const colors = paletteFor(scheme, id), base = PALETTES[scheme];
      assert.ok(contrast(colors.primary, colors.surface) >= 4.5, 'Link contrast');
      assert.ok(contrast(colors.primary, colors.background) >= 4.5, 'Link background contrast');
      assert.ok(contrast(colors.actionBlue, colors.onAction) >= 4.5, 'Button contrast');
      assert.ok(contrast(colors.actionContainer, colors.onActionContainer) >= 4.5, 'Material action contrast');
      assert.ok(contrast(colors.selected, colors.selectedText) >= 4.5, 'Selected option contrast');
      assert.equal(colors.selected, colors.drawerSelected);
      for (const key of ['danger', 'success', 'warning', 'syncPending', 'actionDanger', 'actionGreen', 'surface', 'background']) {
        assert.equal(colors[key], base[key], key);
      }
    });
  }
}
