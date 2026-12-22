import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkSentryBuild } from '../scripts/check-sentry-build.mjs';

const { build } = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url)));
const token = 'synthetic_private_build_token';
const valid = { EAS_BUILD_PROFILE: 'production', SENTRY_AUTH_TOKEN: token,
  SENTRY_DISABLE_AUTO_UPLOAD: 'false', SENTRY_ALLOW_FAILURE: 'false' };

test('all non-development EAS profiles require fresh native uploads', () => {
  for (const profile of Object.keys(build).filter(name => name !== 'development')) {
    assert.match(checkSentryBuild({ ...valid, EAS_BUILD_PROFILE: profile }, build), /upload is required/);
    assert.throws(() => checkSentryBuild({ ...valid, EAS_BUILD_PROFILE: profile, SENTRY_AUTH_TOKEN: '' }, build), /require SENTRY_AUTH_TOKEN/);
  }
});

test('development clients do not require native release credentials', () => {
  assert.match(checkSentryBuild({ EAS_BUILD_PROFILE: 'development' }, build), /Development client/);
  assert.match(checkSentryBuild({ EAS_BUILD_PROFILE: 'child' }, { ...build, child: { extends: 'development' } }), /Development client/);
});

test('missing or bypassed upload settings fail closed', () => {
  for (const key of ['SENTRY_DISABLE_AUTO_UPLOAD', 'SENTRY_ALLOW_FAILURE']) {
    for (const value of [undefined, '', 'true']) {
      assert.throws(() => checkSentryBuild({ ...valid, [key]: value }, build), /require SENTRY_DISABLE_AUTO_UPLOAD=false/);
    }
  }
});

test('public credentials, incorrect destinations, and stale build overrides are rejected', () => {
  for (const override of [{ EXPO_PUBLIC_SENTRY_AUTH_TOKEN: token }, { SENTRY_ORG: 'other' },
    { SENTRY_PROJECT: 'other' }, { SENTRY_RELEASE: 'old@1+1' }, { SENTRY_DIST: '1' }]) {
    assert.throws(() => checkSentryBuild({ ...valid, ...override }, build));
  }
  assert.match(checkSentryBuild({ ...valid, SENTRY_ORG: 'direct2logbook', SENTRY_PROJECT: 'd2lb_mobile' }, build), /required/);
});

test('unknown and cyclic profiles cannot skip release checks', () => {
  for (const EAS_BUILD_PROFILE of [undefined, 'unknown']) assert.throws(() => checkSentryBuild({ ...valid, EAS_BUILD_PROFILE }, build), /configured EAS/);
  assert.throws(() => checkSentryBuild({ ...valid, EAS_BUILD_PROFILE: 'a' }, { a: { extends: 'b' }, b: { extends: 'a' } }), /inheritance/);
});

test('EAS invokes the guard before install and failures return a nonzero exit without exposing credentials', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(pkg.scripts['eas-build-pre-install'], 'node scripts/check-sentry-build.mjs');
  const script = new URL('../scripts/check-sentry-build.mjs', import.meta.url);
  for (const [env, expected] of [[valid, 0], [{ ...valid, SENTRY_AUTH_TOKEN: '' }, 1],
    [{ ...valid, SENTRY_DIST: 'stale-build' }, 1]]) {
    const result = spawnSync(process.execPath, [script.pathname], { env, encoding: 'utf8' });
    assert.equal(result.status, expected);
    assert.equal((result.stdout + result.stderr).includes(token), false);
  }
});
