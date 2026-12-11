import { customAccent, isCustomAccent } from './customColor.mjs';

// Existing component names are aliases of these shared theme roles.
function colorRoles(tokens) {
  return { ...tokens,
    primary: tokens.accentText,
    heading: tokens.accentText,
    selectionText: tokens.accentText,
    selected: tokens.accentBackground,
    selectedText: tokens.accentOnBackground,
    selectedBorder: tokens.accentOnBackground,
    drawerSelected: tokens.accentBackground,
    drawerSelectedText: tokens.accentOnBackground,
    appearanceText: tokens.text, appearanceMuted: tokens.muted, actionDisabled: tokens.muted,
  };
}

export const PALETTES = {
  light: colorRoles({
    savedActionBackground: '#e2e5e9', chromeSurface: '#edf1f7', actionContainer: '#d3e4ff', onActionContainer: '#18314d',
    background: '#f5f6f8', surface: '#ffffff', text: '#14181f', muted: '#565e6b',
    border: '#c9ced6', accentText: '#0000cd', accentAlpha: 1, accentBackground: '#dfe7f0', accentOnBackground: '#243d57', highlight: '#dddddd',
    danger: '#ba1a2c', success: '#18743b', warning: '#805600', syncPending: '#b45309', placeholder: '#687281',
    syncIndicatorSynced: '#18743b', syncIndicatorPending: '#b45309', syncIndicatorFailed: '#ba1a2c', syncStripeOpacity: .8,
    actionText: '#0000cd', actionBlue: '#0000cd', actionDanger: '#b42332', actionGreen: '#008000',
    onAction: '#ffffff', shadow: '#000000',
  }),
  dark: colorRoles({
    savedActionBackground: '#343b45', chromeSurface: '#1d2634', actionContainer: '#c5dcfa', onActionContainer: '#18314d',
    background: '#0f131a', surface: '#191f29', text: '#edf1f7', muted: '#b1bbca',
    border: '#465263', accentText: '#a8c7ff', accentAlpha: 1, accentBackground: '#dfe7f0', accentOnBackground: '#243d57', highlight: '#26303e',
    danger: '#ffb1b8', success: '#85d6a1', warning: '#ffca63', syncPending: '#ffad66', placeholder: '#a0acbd',
    syncIndicatorSynced: '#54856b', syncIndicatorPending: '#a47d50', syncIndicatorFailed: '#aa6970', syncStripeOpacity: .3,
    actionText: '#a8c7ff', actionBlue: '#234ba5', actionDanger: '#a42636', actionGreen: '#176b37',
    onAction: '#ffffff', shadow: '#000000',
  }),
};
export function effectiveScheme(preference, systemScheme) {
  return preference === 'dark' || preference === 'light' ? preference : systemScheme === 'dark' ? 'dark' : 'light';
}

export const ACCENT_OPTIONS = [
  { id: 'blue', label: 'Blue' }, { id: 'teal', label: 'Teal' },
  { id: 'violet', label: 'Violet' }, { id: 'rose', label: 'Rose' },
  { id: 'amber', label: 'Amber' }, { id: 'slate', label: 'Slate' },
];
const ACCENTS = {
  blue: { light: '#0000cd', dark: '#a8c7ff', action: '#234ba5', container: '#d3e4ff', onContainer: '#18314d' },
  teal: { light: '#006b5f', dark: '#7bd7c8', action: '#00564c', container: '#c8eee8', onContainer: '#003b34' },
  violet: { light: '#6842a6', dark: '#d1b7ff', action: '#58358f', container: '#eadcff', onContainer: '#39205c' },
  rose: { light: '#9b365f', dark: '#ffb1cf', action: '#80264d', container: '#ffdaea', onContainer: '#5d1736' },
  amber: { light: '#825500', dark: '#f5c366', action: '#6b4700', container: '#ffdf9e', onContainer: '#493000' },
  slate: { light: '#425b76', dark: '#b7cce5', action: '#344b64', container: '#dfe7f0', onContainer: '#243d57' },
};
export function paletteFor(scheme, accent = 'default') {
  const base = PALETTES[scheme === 'dark' ? 'dark' : 'light'];
  const tint = isCustomAccent(accent) ? customAccent(accent, scheme) : Object.hasOwn(ACCENTS, accent) ? ACCENTS[accent] : null;
  if (!tint) return base;
  return colorRoles({ ...base,
    accentText: scheme === 'dark' ? tint.dark : tint.light,
    accentAlpha: tint.alpha ?? 1,
    accentBackground: tint.container,
    accentOnBackground: tint.onContainer,
  });
}

export function appearanceOnlyPalette(scheme) {
  return PALETTES[scheme === 'dark' ? 'dark' : 'light'];
}
