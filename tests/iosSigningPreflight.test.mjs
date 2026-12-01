import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { probeSigningKeychain, checkLocalIosTools } from '../scripts/ios-signing-preflight.mjs';

test('successful probe creates and removes only its own empty temporary keychain', () => {
  const calls = [];
  probeSigningKeychain({ run(command, args) { calls.push([command, args]); return {status:0}; } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], '/usr/bin/security');
  assert.equal(calls[0][1][0], 'create-keychain');
  assert.ok(calls[0][1][2].length >= 32);
  const path = calls[0][1][3];
  assert.deepEqual(calls[1], ['/usr/bin/security', ['delete-keychain', path]]);
  assert.equal(existsSync(dirname(path)), false);
});

test('denied creation fails clearly, redacts its password, and removes its temporary directory', () => {
  let password, path;
  let message;
  try {
    probeSigningKeychain({ run(_command, args) {
      assert.equal(args[0], 'create-keychain');
      password=args[2];path=args[3];
      return {status:50,stderr:`Denied ${password}`};
    } });
  } catch(error) {message=error.message;}
  assert.match(message,/Mac Terminal/);
  assert.ok(!message.includes(password));
  assert.equal(existsSync(dirname(path)), false);
});

test('failed deletion preserves the empty test keychain path and requests explicit cleanup', () => {
  let path;
  try {
    assert.throws(() => probeSigningKeychain({run(_command,args) {
      if (args[0] === 'create-keychain') {path=args[3];return {status:0};}
      return {status:1,stderr:'denied'};
    }}), /cleanup failed/);
    assert.equal(existsSync(dirname(path)), true);
  } finally {if(path)rmSync(dirname(path),{recursive:true,force:true});}
});

test('missing tools and unsupported hosts fail before an EAS build is started', () => {
  assert.throws(() => checkLocalIosTools({platform:'linux'}),/require macOS/);
  const calls=[];
  assert.throws(() => checkLocalIosTools({platform:'darwin',run(command) {
    calls.push(command);return {status:command==='fastlane'?1:0};
  }}),/--setup/);
  assert.deepEqual(calls,['xcodebuild','fastlane']);
});
