import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function checkSentryBuild(env, profiles) {
  const name = env.EAS_BUILD_PROFILE;
  if (!name || !Object.hasOwn(profiles, name)) throw new Error('Select a configured EAS build profile before building.');
  const visited = new Set();
  function resolve(profile) {
    if (visited.has(profile) || !Object.hasOwn(profiles, profile)) throw new Error('Invalid EAS build profile inheritance.');
    visited.add(profile);
    const value = profiles[profile];
    return { ...(value.extends ? resolve(value.extends) : {}), ...value };
  }
  if (resolve(name).developmentClient === true) return 'Development client: native release source maps are not required.';
  if (Object.keys(env).some(key => key.startsWith('EXPO_PUBLIC_') && /SENTRY.*TOKEN/.test(key))) {
    throw new Error('Remove the public Sentry token variable before building.');
  }
  if (!env.SENTRY_AUTH_TOKEN?.trim()) throw new Error('Release builds require SENTRY_AUTH_TOKEN in the private build environment.');
  if (env.SENTRY_DISABLE_AUTO_UPLOAD !== 'false' || env.SENTRY_ALLOW_FAILURE !== 'false') {
    throw new Error('Release builds require SENTRY_DISABLE_AUTO_UPLOAD=false and SENTRY_ALLOW_FAILURE=false.');
  }
  if ((env.SENTRY_ORG && env.SENTRY_ORG !== 'direct2logbook') || (env.SENTRY_PROJECT && env.SENTRY_PROJECT !== 'd2lb_mobile')) {
    throw new Error('Source maps must target the existing Direct2Logbook mobile Sentry project.');
  }
  if (env.SENTRY_RELEASE || env.SENTRY_DIST) {
    throw new Error('Remove SENTRY_RELEASE and SENTRY_DIST overrides; native build hooks derive the actual app version and build number.');
  }
  return 'Release source-map upload is required; native Sentry hooks derive this build’s release and distribution.';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { build } = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
    console.log(checkSentryBuild(process.env, build));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
