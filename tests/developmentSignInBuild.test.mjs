import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const appConfig = require('../app.config.js');
const eas = require('../eas.json');

test('local network policy belongs only to development builds', () => {
  const previous = process.env.EAS_BUILD_PROFILE;
  try {
    for (const profile of ['development', 'production', 'testflight', 'beta']) {
      process.env.EAS_BUILD_PROFILE = profile;
      const config = appConfig({ config: { plugins: [] } });
      assert.equal(config.plugins.includes('./plugins/withLocalDevelopmentNetwork'), profile === 'development');
    }
  } finally {
    if (previous === undefined) delete process.env.EAS_BUILD_PROFILE;
    else process.env.EAS_BUILD_PROFILE = previous;
  }
  assert.equal(eas.build.development.android.gradleCommand, undefined);
  assert.equal(eas.build.development.developmentClient, true);
  assert.equal(eas.build.development.ios.simulator, true);
});

test('development HTTP exceptions are limited to loopback and the Android emulator host', async () => {
  const plugin = await readFile(new URL('../plugins/withLocalDevelopmentNetwork.js', import.meta.url), 'utf8');
  assert.match(plugin, /base-config cleartextTrafficPermitted="false"/);
  assert.deepEqual([...plugin.matchAll(/<domain includeSubdomains="false">([^<]+)<\/domain>/g)].map(match => match[1]), ['localhost', '127.0.0.1', '10.0.2.2']);
});

test('store builds always use the public API and cannot inherit local dotenv URLs', () => {
  assert.equal(eas.build.production.env.EXPO_PUBLIC_API_URL, 'https://direct2logbook.com');
  assert.equal(eas.build.production.env.EXPO_NO_DOTENV, '1');
  assert.equal(eas.build.testflight.extends, 'production');
});
