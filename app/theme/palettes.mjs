export const PALETTES = {
  light: {
    chromeSurface: '#edf1f7', actionContainer: '#d3e4ff', onActionContainer: '#18314d',
    background: '#f5f6f8', surface: '#ffffff', text: '#14181f', muted: '#565e6b',
    border: '#c9ced6', primary: '#0000cd', selected: '#dfe7f0', selectedText: '#243d57', selectedBorder: '#243d57', highlight: '#dddddd',
    danger: '#ba1a2c', success: '#18743b', warning: '#805600', syncPending: '#b45309', placeholder: '#687281',
    actionBlue: '#0000cd', actionDanger: '#b42332', actionGreen: '#008000',
    onAction: '#ffffff', shadow: '#000000',
    drawerSelected: '#dfe7f0', drawerSelectedText: '#243d57',
  },
  dark: {
    chromeSurface: '#1d2634', actionContainer: '#c5dcfa', onActionContainer: '#18314d',
    background: '#0f131a', surface: '#191f29', text: '#edf1f7', muted: '#b1bbca',
    border: '#465263', primary: '#a8c7ff', selected: '#dfe7f0', selectedText: '#243d57', selectedBorder: '#243d57', highlight: '#26303e',
    danger: '#ffb1b8', success: '#85d6a1', warning: '#ffca63', syncPending: '#ffad66', placeholder: '#a0acbd',
    actionBlue: '#234ba5', actionDanger: '#a42636', actionGreen: '#176b37',
    onAction: '#ffffff', shadow: '#000000',
    drawerSelected: '#dfe7f0', drawerSelectedText: '#243d57',
  },
};
export function effectiveScheme(preference, systemScheme) {
  return preference === 'dark' || preference === 'light' ? preference : systemScheme === 'dark' ? 'dark' : 'light';
}
