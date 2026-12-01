import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function probeSigningKeychain({ run = spawnSync } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'd2lb-signing-preflight-'));
  const keychain = join(directory, 'empty-test.keychain-db');
  const password = randomBytes(32).toString('base64url');
  let created = false;
  try {
    const result = run('/usr/bin/security', ['create-keychain', '-p', password, keychain], { encoding: 'utf8' });
    if (result.error || result.status !== 0) {
      const detail = String(result.stderr || result.error?.message || '').replaceAll(password, '[redacted]').trim();
      throw new Error(`macOS could not create a temporary signing keychain. Run this command in Mac Terminal. ${detail}`);
    }
    created = true;
    const cleanup = run('/usr/bin/security', ['delete-keychain', keychain], { encoding: 'utf8' });
    if (cleanup.error || cleanup.status !== 0) {
      throw new Error(`Temporary signing keychain cleanup failed: ${keychain}. Remove only this test keychain in Keychain Access before retrying.`);
    }
    created = false;
  } finally {
    // Keep the empty test keychain available for explicit cleanup if macOS
    // rejected deletion. Never change the login/default keychain or ACLs.
    if (!created) rmSync(directory, { recursive: true, force: true });
  }
}

export function checkLocalIosTools({ run = spawnSync, platform = process.platform } = {}) {
  if (platform !== 'darwin') throw new Error('Signed local iOS builds require macOS.');
  for (const [command, args] of [['xcodebuild', ['-version']], ['fastlane', ['--version']], ['pod', ['--version']]]) {
    const result = run(command, args, { encoding: 'utf8', env: { ...process.env, FASTLANE_OPT_OUT_USAGE: '1', FASTLANE_SKIP_UPDATE_CHECK: '1' } });
    if (result.error || result.status !== 0) {
      throw new Error(`${command} is unavailable. Run ./scripts/build-ios-local --setup in Mac Terminal, then retry.`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    // Fail before downloading credentials or reserving another EAS build number.
    probeSigningKeychain();
    checkLocalIosTools();
    console.log('Local iOS preflight passed: Keychain, Xcode, Fastlane and CocoaPods.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
