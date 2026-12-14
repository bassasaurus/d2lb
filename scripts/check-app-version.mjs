import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');
const lock = require('../package-lock.json');
const manifest = require('../.release-please-manifest.json');
const app = require('../app.json');
const configure = require('../app.config.js');
const eas = require('../eas.json');

assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'Use a stable major.minor.patch app version');
assert.equal(lock.version, pkg.version, 'The lockfile version must match package.json');
assert.equal(lock.packages[''].version, pkg.version, 'The root lockfile package version must match');
assert.equal(manifest['.'], pkg.version, 'Release Please must track the current app version');
assert.equal(app.expo.version, undefined, 'Keep the app version in package.json only');
const resolved = configure({ config: app.expo });
const startup = require('../app/startup/startupConfig.json');
const { plugins, extra, android, ...stable } = resolved;
const { plugins: sourcePlugins, extra: sourceExtra, android: sourceAndroid, ...sourceStable } = app.expo;
assert.deepEqual(stable, { ...sourceStable, version: pkg.version }, 'Unrelated Expo settings must be preserved');
const monitoringBuildProfile = ['production', 'testflight', 'beta', 'preview', 'development', 'test', 'testing', 'staging']
  .includes(process.env.EAS_BUILD_PROFILE) ? process.env.EAS_BUILD_PROFILE : null;
assert.deepEqual(extra, { ...sourceExtra, monitoringBuildProfile, updateChannel: process.env.EXPO_PUBLIC_UPDATE_CHANNEL ||
  (process.env.EAS_BUILD_PROFILE === 'production' ? 'google_play' : null) });
assert.deepEqual(android, { ...sourceAndroid, ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}) });
assert.equal(plugins.length, sourcePlugins.length);
for (let index = 0; index < sourcePlugins.length; index += 1) {
  const source = sourcePlugins[index];
  if (!Array.isArray(source) || source[0] !== 'expo-splash-screen') {
    assert.deepEqual(plugins[index], source);
    continue;
  }
  const splash = plugins[index][1];
  assert.deepEqual(splash, { ...source[1], image: startup.light.image, backgroundColor: startup.light.background,
    imageWidth: startup.androidImageWidth,
    dark: { image: startup.dark.image, backgroundColor: startup.dark.background },
    ios: { ...source[1].ios, imageWidth: startup.iosImageWidth },
    android: { ...source[1].android, imageWidth: startup.androidImageWidth },
  });
}
assert.equal(eas.cli.appVersionSource, 'remote', 'EAS manages native build numbers');
assert.equal(eas.build.production.autoIncrement, true, 'Production builds must increment their build number');
console.log(`App version ${pkg.version}: Expo config, lockfile, release manifest and EAS settings agree.`);
