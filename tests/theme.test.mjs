import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES, effectiveScheme, ACCENT_OPTIONS, paletteFor, appearanceOnlyPalette } from '../app/theme/palettes.mjs';
import { createPreferenceStore, THEME_KEY, ACCENT_KEY, createAccentPreferenceStore } from '../app/theme/preferenceStore.mjs';
import { normalizeHex, rgbChannels, rgbHex, hexToHsv, hsvHex, wheelSelection, alphaPercent, withAlpha, hasCustomColorChanges } from '../app/theme/customColor.mjs';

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
    assert.equal(blue.drawerSelected, blue.selected);
    assert.equal(blue.drawerSelectedText, blue.selectedText);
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
  assert.equal(normalizeHex('#12abcd80'), '#12ABCD80');
  for (const value of ['', '#12', '#12345', '#1234567', '#123456789', '#GG0000', 'red', null, {}]) assert.equal(normalizeHex(value), null);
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
  for (const value of ['#00FF80', '#00FF8080', '#FF000000', 'teal', '#FFFFFF', 'default']) {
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


test('alpha slider clamps, round-trips, and keeps both theme modes readable', () => {
  assert.equal(withAlpha('#FF0000', 50), '#FF000080');
  assert.equal(withAlpha('#FF0000', -5), '#FF000000');
  assert.equal(withAlpha('#FF000080', 110), '#FF0000');
  assert.equal(alphaPercent('#FF000080'), 50);
  assert.equal(alphaPercent('#FF0000'), 100);
  for (const hex of ['#FF000000', '#00FF0010', '#0000FF80', '#FFFFFF00', '#00000080']) {
    for (const mode of ['light', 'dark']) {
      const colors = paletteFor(mode, hex);
      for (const background of [colors.surface, colors.background]) assert.ok(contrast(colors.primary, background) >= 4.5);
      assert.ok(contrast(colors.selected, colors.selectedText) >= 4.5);
      assert.ok(contrast(colors.actionBlue, colors.onAction) >= 4.5);
    }
  }
  assert.notEqual(paletteFor('light', '#FF000080').selected, paletteFor('light', '#FF0000').selected);
});


test('theme presets and custom alpha colors never change action button colors', () => {
  for (const mode of ['light', 'dark']) {
    for (const accent of [...ACCENT_OPTIONS.map(option => option.id), '#FF0000', '#00FF0080', '#00000000']) {
      const colors = paletteFor(mode, accent);
      for (const role of ['actionBlue', 'actionText', 'actionGreen', 'actionDanger', 'onAction', 'actionContainer', 'onActionContainer']) {
        assert.equal(colors[role], PALETTES[mode][role], `${accent} ${mode} ${role}`);
      }
    }
  }
});


test('custom selected-item preview follows the active light or dark appearance', () => {
  for (const accent of ['#FF0000', '#00FF0080', '#0000FF', '#FFFFFF', '#000000', '#FF000000']) {
    const light = paletteFor('light', accent), dark = paletteFor('dark', accent);
    assert.notEqual(light.selected, dark.selected);
    const brightness = hex => rgbChannels(hex).reduce((sum, channel) => sum + channel, 0);
    assert.ok(brightness(dark.selected) < brightness(light.selected));
    for (const colors of [light, dark]) assert.ok(contrast(colors.selected, colors.selectedText) >= 4.5);
  }
});


test('dark sync indicators are muted, distinguishable, and independent of the accent', () => {
  const roles = ['syncIndicatorSynced', 'syncIndicatorPending', 'syncIndicatorFailed'];
  assert.equal(new Set(roles.map(role => PALETTES.dark[role])).size, 3);
  assert.ok(PALETTES.dark.syncStripeOpacity < PALETTES.light.syncStripeOpacity);
  for (const role of roles) {
    assert.ok(contrast(PALETTES.dark[role], PALETTES.dark.surface) >= 3);
    assert.equal(paletteFor('dark', '#FF00FF80')[role], PALETTES.dark[role]);
  }
  assert.notEqual(PALETTES.dark.syncIndicatorSynced, PALETTES.dark.success);
  assert.notEqual(PALETTES.dark.syncIndicatorFailed, PALETTES.dark.danger);
});


test('preset swatches retain distinct accent colors when action buttons stay blue', () => {
  for (const scheme of ['light', 'dark']) {
    const swatches = ACCENT_OPTIONS.map(({ id }) => paletteFor(scheme, id));
    assert.equal(new Set(swatches.map(colors => colors.primary)).size, ACCENT_OPTIONS.length);
    for (const colors of swatches) {
      assert.ok(contrast(colors.primary, colors.surface) >= 4.5);
      assert.equal(colors.actionBlue, PALETTES[scheme].actionBlue);
    }
  }
});


test('custom themes preserve Default neutral text roles and recolor only accent roles', () => {
  for (const scheme of ['light', 'dark']) {
    for (const accent of [...ACCENT_OPTIONS.map(option => option.id), '#FF0000', '#00FF0080', '#FFFFFF', '#000000']) {
      const colors = paletteFor(scheme, accent);
      assert.equal(colors.text, PALETTES[scheme].text);
      assert.equal(colors.muted, PALETTES[scheme].muted);
      for (const background of [colors.background, colors.surface, colors.chromeSurface]) {
        assert.ok(contrast(colors.text, background) >= 4.5, `${scheme} ${accent} text`);
      }
      assert.equal(colors.appearanceText, PALETTES[scheme].text);
      assert.equal(colors.actionDisabled, PALETTES[scheme].muted);
    }
  }
});

test('Flight Detail appearance-only scope retains ordinary text regardless of the accent', () => {
  for (const scheme of ['light', 'dark']) {
    const normal = appearanceOnlyPalette(scheme);
    assert.equal(normal, PALETTES[scheme]);
    assert.equal(normal.text, paletteFor(scheme, '#FF0000').text);
    assert.notEqual(normal.primary, paletteFor(scheme, '#FF0000').primary);
    assert.equal(normal.text, normal.appearanceText);
    assert.ok(contrast(normal.text, normal.surface) >= 4.5);
    assert.ok(contrast(normal.muted, normal.surface) >= 4.5);
  }
});


test('alpha affects tinted backgrounds without fading the selected text color', () => {
  for (const scheme of ['light', 'dark']) {
    for (const hex of ['#FF0000', '#00FF00', '#0000FF', '#FFFFFF', '#000000']) {
      const solid = paletteFor(scheme, hex);
      for (const alpha of [0, 25, 50, 75, 100]) {
        const faded = paletteFor(scheme, withAlpha(hex, alpha));
        for (const role of ['text', 'muted', 'primary']) assert.equal(faded[role], solid[role]);
        if (alpha < 100 && solid.selected.toUpperCase() !== PALETTES[scheme].surface.toUpperCase()) assert.notEqual(faded.selected, solid.selected);
        if (alpha === 0) assert.equal(faded.selected.toUpperCase(), PALETTES[scheme].surface.toUpperCase());
        assert.ok(contrast(faded.selected, faded.selectedText) >= 4.5);
      }
    }
  }
});


test('custom save stays hidden for unchanged presets, Default, and saved custom colors', () => {
  for (const mode of ['light', 'dark']) {
    for (const accent of ['default', ...ACCENT_OPTIONS.map(option => option.id)]) {
      const initial = paletteFor(mode, accent).primary;
      assert.equal(hasCustomColorChanges(initial, initial.toLowerCase()), false);
      assert.equal(hasCustomColorChanges(initial, initial + 'FF'), false);
      assert.equal(hasCustomColorChanges(initial, withAlpha(initial, 50)), true);
    }
  }
  assert.equal(hasCustomColorChanges('#FF000080', '#ff000080'), false);
  assert.equal(hasCustomColorChanges('#FF000080', '#00FF0080'), true);
  assert.equal(hasCustomColorChanges('#FF0000', 'invalid'), true);
});


test('all accent aliases resolve through shared text and background Alpha tokens', () => {
  for (const scheme of ['light', 'dark']) {
    for (const opacity of [0, 25, 50, 100]) {
      const colors = paletteFor(scheme, withAlpha('#FF0000', opacity));
      assert.equal(colors.primary, colors.accentText);
      assert.equal(colors.selected, colors.accentBackground);
      assert.equal(colors.drawerSelected, colors.accentBackground);
      assert.equal(colors.selectedText, colors.accentOnBackground);
      assert.equal(colors.selectedBorder, colors.accentOnBackground);
      assert.equal(colors.drawerSelectedText, colors.accentOnBackground);
      assert.equal(Math.round(colors.accentAlpha * 100), opacity);
      assert.equal(colors.text, PALETTES[scheme].text);
      assert.equal(colors.actionText, PALETTES[scheme].actionText);
      if (opacity === 0) assert.equal(colors.accentBackground.toUpperCase(), colors.surface.toUpperCase());
    }
  }
});
