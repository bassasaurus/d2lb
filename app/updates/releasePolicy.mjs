const hosts = { testflight: 'testflight.apple.com', app_store: 'apps.apple.com', google_play: 'play.google.com' };

export function releaseChannel({ platform, development, releaseType, storeEnvironment, configured }) {
  if (development) return null;
  if (platform === 'ios') {
    // Sandbox alone also includes development/ad-hoc builds. Require store signing too.
    if (releaseType !== 5) return null;
    return storeEnvironment === 'production' ? 'app_store' : storeEnvironment === 'sandbox' ? 'testflight' : null;
  }
  return platform === 'android' && configured === 'google_play' ? 'google_play' : null;
}

export function availableRelease(data, channel) {
  if (!data?.available || data.channel !== channel || !hosts[channel] ||
      !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(data.version) || !Number.isSafeInteger(data.build) || data.build < 1) return null;
  try {
    const url = new URL(data.download_url);
    if (url.protocol !== 'https:' || url.hostname !== hosts[channel] || url.port || url.username || url.password) return null;
  } catch { return null; }
  return { ...data, dismissalKey: `mobile-update:${channel}:${data.version}:${data.build}` };
}
