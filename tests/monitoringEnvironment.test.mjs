import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { monitoringRuntime } from '../app/monitoring/environment.mjs';
import { safeEvent } from '../app/monitoring/policy.mjs';
import { loadJsxModule } from './helpers/jsxModule.mjs';

test('release simulators and emulators never inherit production or beta labels', () => {
  for (const platform of ['ios', 'android']) {
    for (const buildProfile of [undefined, 'production', 'testflight', 'beta', 'preview']) {
      assert.deepEqual(monitoringRuntime({ platform, isDevice: false, buildProfile }),
        { enabled: true, environment: 'simulator' });
    }
  }
});

test('physical releases keep monitoring enabled and explicit test builds are separated', () => {
  for (const buildProfile of [undefined, 'production']) {
    assert.deepEqual(monitoringRuntime({ platform: 'ios', isDevice: true, buildProfile }),
      { enabled: true, environment: 'production' });
  }
  for (const key of ['buildProfile', 'channel']) {
    for (const value of ['development', 'preview', 'test', 'testing', 'staging']) {
      assert.deepEqual(monitoringRuntime({ platform: 'android', isDevice: true, [key]: value }),
        { enabled: true, environment: 'test' });
    }
    for (const value of ['beta', 'testflight']) {
      assert.deepEqual(monitoringRuntime({ platform: 'ios', isDevice: true, [key]: value }),
        { enabled: true, environment: 'beta' });
    }
  }
});

test('development and Expo Go retain disabled monitoring, including on real devices', () => {
  for (const flags of [{ development: true }, { expoGo: true }]) {
    assert.deepEqual(monitoringRuntime({ platform: 'ios', isDevice: true, ...flags }),
      { enabled: false, environment: 'development' });
  }
});

test('unknown metadata does not disable production or mistake web for an emulator', () => {
  for (const args of [{}, { platform: 'android', isDevice: undefined },
    { platform: 'web', isDevice: false }, { channel: 'customer-channel' }]) {
    assert.deepEqual(monitoringRuntime(args), { enabled: true, environment: 'production' });
  }
});

test('SDK initialization applies labels to native monitoring and preserves production reporting', () => {
  for (const [platform, isDevice, buildProfile, environment] of [
    ['ios', false, 'production', 'simulator'], ['android', false, 'production', 'simulator'],
    ['ios', true, 'production', 'production'], ['android', true, 'production', 'production'],
    ['ios', true, 'testflight', 'beta'], ['android', true, 'preview', 'test'],
  ]) {
    let options;
    let sent = 0;
    const sdk = { init: value => { options = value; }, setTags() {},
      mobileReplayIntegration: () => ({}), captureException: () => { sent++; return 'event'; } };
    const monitor = loadJsxModule(new URL('../app/monitoring/index.js', import.meta.url), {
      '@sentry/react-native': sdk,
      'expo-constants': { expoConfig: { extra: { monitoringBuildProfile: buildProfile } } },
      'expo-application': { nativeApplicationVersion: '1.0.0', nativeBuildVersion: '1' },
      'expo-device': { isDevice }, 'expo-updates': { channel: null },
      'react-native': { Platform: { OS: platform } }, 'expo': { isRunningInExpoGo: () => false },
    }, { __DEV__: false, process: { env: {} } }, null);
    monitor.initializeMonitoring();
    assert.equal(options.environment, environment);
    assert.equal(options.enabled, true);
    assert.equal(options.enableNativeCrashHandling, true);
    if (platform === 'android') assert.equal(options.enableNdk, true);
    assert.equal(monitor.monitoring.report(new Error('Synthetic failure'), { resource: 'flight', action: 'sync' }), 'event');
    assert.equal(sent, 1);
    assert.equal(safeEvent({ level: 'error', environment: options.environment }).environment, environment);
    assert.equal(options.release, undefined);
    assert.equal(options.dist, undefined);
  }
});

test('build configuration embeds the EAS profile even when OTA updates are disabled', () => {
  const require = createRequire(import.meta.url);
  const configure = require('../app.config.js');
  const previous = process.env.EAS_BUILD_PROFILE;
  try {
    for (const profile of ['production', 'testflight', 'beta', 'preview', 'development']) {
      process.env.EAS_BUILD_PROFILE = profile;
      const config = configure({ config: { extra: { existing: 'preserved' } } });
      assert.equal(config.extra.monitoringBuildProfile, profile);
      assert.equal(config.extra.existing, 'preserved');
    }
    process.env.EAS_BUILD_PROFILE = 'unrecognized-or-private-value';
    assert.equal(configure({ config: {} }).extra.monitoringBuildProfile, null);
    delete process.env.EAS_BUILD_PROFILE;
    assert.equal(configure({ config: {} }).extra.monitoringBuildProfile, null);
  } finally {
    if (previous === undefined) delete process.env.EAS_BUILD_PROFILE;
    else process.env.EAS_BUILD_PROFILE = previous;
  }
});
