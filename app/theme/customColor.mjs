export function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  let hex = value.trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(hex)) hex = [...hex].map(channel => channel + channel).join('');
  return /^(?:[\da-f]{6}|[\da-f]{8})$/i.test(hex) ? `#${hex.toUpperCase()}` : null;
}
export function hasCustomColorChanges(initial, candidate) {
  const comparable = value => {
    const hex = normalizeHex(value);
    return hex?.length === 9 && hex.endsWith('FF') ? hex.slice(0, 7) : hex;
  };
  return comparable(initial) !== comparable(candidate);
}
export const isCustomAccent = value => typeof value === 'string' && /^#(?:[\da-f]{6}|[\da-f]{8})$/i.test(value);
export const alphaPercent = hex => hex?.length === 9 ? Math.round(parseInt(hex.slice(7), 16) / 255 * 100) : 100;
export function withAlpha(hex, percent) {
  const rgb = normalizeHex(hex)?.slice(0, 7);
  if (!rgb) return null;
  const alpha = Math.round(Math.max(0, Math.min(100, percent)) / 100 * 255);
  return alpha === 255 ? rgb : rgb + alpha.toString(16).padStart(2, '0').toUpperCase();
}
export const rgbChannels = hex => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
export const rgbHex = channels => `#${channels.map(value => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
export function hexToHsv(hex) {
  const [r, g, b] = rgbChannels(hex).map(value => value / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  const hue = !delta ? 0 : max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return { h: (hue * 60 + 360) % 360, s: max ? delta / max : 0, v: max };
}
export function hsvHex({ h, s, v }) {
  const hue = ((h % 360) + 360) % 360 / 60;
  const saturation = Math.max(0, Math.min(1, s)), value = Math.max(0, Math.min(1, v));
  const chroma = value * saturation, x = chroma * (1 - Math.abs(hue % 2 - 1)), m = value - chroma;
  const parts = [[chroma,x,0],[x,chroma,0],[0,chroma,x],[0,x,chroma],[x,0,chroma],[chroma,0,x]][Math.floor(hue)];
  return rgbHex(parts.map(part => (part + m) * 255));
}
export function wheelSelection(x, y, size) {
  const dx = x - size / 2, dy = size / 2 - y;
  return { h: (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360,
    s: Math.min(1, Math.hypot(dx, dy) / (size * 112 / 240)) };
}
function mix(hex, target, amount) {
  const other = rgbChannels(target);
  return rgbHex(rgbChannels(hex).map((value, index) => value + (other[index] - value) * amount));
}
function luminance(hex) {
  return rgbChannels(hex).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
}
function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + .05) / (low + .05);
}
function readableTone(hex, backgrounds, toward) {
  for (let step = 0; step <= 100; step++) {
    const candidate = mix(hex, toward, step / 100);
    if (backgrounds.every(background => contrast(candidate, background) >= 4.6)) return candidate;
  }
  return toward;
}
export function customAccent(hex, scheme = 'light') {
  const alpha = hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1;
  const isDark = scheme === 'dark';
  const container = mix(hex, isDark ? '#191f29' : '#FFFFFF', 1 - (isDark ? .22 : .18) * alpha);
  return {
    light: readableTone(hex, ['#FFFFFF', '#f5f6f8', '#edf1f7'], '#000000'),
    dark: readableTone(hex, ['#191f29', '#0f131a', '#1d2634'], '#FFFFFF'),
    action: readableTone(hex, ['#FFFFFF'], '#000000'),
    alpha, container, onContainer: readableTone(hex, [container], isDark ? '#FFFFFF' : '#000000'),
  };
}
