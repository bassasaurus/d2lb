import { ACCENT_OPTIONS } from './palettes.mjs';
import { isCustomAccent } from './customColor.mjs';

export const THEME_KEY = 'appearance-preference';
export const ACCENT_KEY = 'appearance-accent';
const valid = value => ['system', 'light', 'dark'].includes(value);
export function createPreferenceStore(storage) {
  return createStore(storage, THEME_KEY, valid, 'system');
}
export function createAccentPreferenceStore(storage) {
  return createStore(storage, ACCENT_KEY, value => value === 'default' || isCustomAccent(value) || ACCENT_OPTIONS.some(option => option.id === value), 'default');
}
function createStore(storage, key, isValid, fallback) {
  let queued = Promise.resolve();
  return {
    async load() {
      const preference = await storage.getItem(key);
      return isValid(preference) ? preference : fallback;
    },
    save(preference) {
      if (!isValid(preference)) return Promise.reject(new Error('Unknown appearance preference.'));
      const write = queued.catch(() => {}).then(async () => {
        await storage.setItem(key, preference);
        return preference;
      });
      queued = write;
      return write;
    },
  };
}
