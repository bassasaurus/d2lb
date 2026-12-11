import { availableRelease } from './releasePolicy.mjs';

const versionPattern = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
export function updatePushClient({ platform, development, configured, version, build }) {
  if (platform !== 'android' || development || configured !== 'google_play' ||
      typeof version !== 'string' || !versionPattern.test(version) || !/^\d{1,12}$/.test(String(build))) return null;
  const number = Number(build);
  return number > 0 && Number.isSafeInteger(number) ? { channel: 'google_play', version, build: number } : null;
}

export function updatePushRelease(data, client) {
  if (!client || data?.type !== 'app_update' || typeof data.version !== 'string' || typeof data.download_url !== 'string') return null;
  const release = availableRelease({ ...data, available: true }, 'google_play');
  if (!release) return null;
  const url = new URL(release.download_url);
  const beta = ['/apps/internaltest/4701642067587273040', '/apps/testing/com.direct2lobook.mobile'];
  if (url.hash || !(beta.includes(url.pathname.replace(/\/$/, '')) ||
      (url.pathname === '/store/apps/details' && url.searchParams.get('id') === 'com.direct2lobook.mobile'))) return null;
  const latest = release.version.split('.').map(Number), installed = client.version.split('.').map(Number);
  const different = latest.findIndex((part, index) => part !== installed[index]);
  if (different >= 0 ? latest[different] < installed[different] : release.build <= client.build) return null;
  return release;
}

export function createUpdatePushOpener({ client, current, open, consumed, unavailable }) {
  const opened = new Set();
  let pending = null, running = false, disposed = false;
  async function flush() {
    if (disposed || running || !pending || !current()) return;
    const release = pending;
    running = true;
    try {
      await open(release.download_url);
      if (!disposed && current()) {
        opened.add(release.dismissalKey);
        pending = null;
        consumed(release);
      }
    } catch {
      if (!disposed && current()) { pending = null; unavailable(); }
    } finally { running = false; }
  }
  return {
    accept(data) {
      const release = updatePushRelease(data, client);
      if (!release || disposed || !current()) return false;
      if (!opened.has(release.dismissalKey) && !running) { pending = release; void flush(); }
      return true;
    },
    flush,
    dispose() { disposed = true; pending = null; },
  };
}
