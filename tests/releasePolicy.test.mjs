import test from 'node:test';
import assert from 'node:assert/strict';
import { availableRelease, releaseChannel } from '../app/updates/releasePolicy.mjs';

test('iOS distinguishes store and TestFlight and suppresses simulator/ad-hoc/unknown environments', () => {
  const ios = {platform:'ios', releaseType:5};
  assert.equal(releaseChannel({...ios, storeEnvironment:'production'}), 'app_store');
  assert.equal(releaseChannel({...ios, storeEnvironment:'sandbox'}), 'testflight');
  for (const releaseType of [0,1,2,3,4]) assert.equal(releaseChannel({...ios, releaseType, storeEnvironment:'sandbox'}), null);
  assert.equal(releaseChannel({...ios, storeEnvironment:null}), null);
  assert.equal(releaseChannel({...ios, storeEnvironment:'sandbox', development:true}), null);
});
test('only Android builds explicitly configured for Google Play show Play updates', () => {
  assert.equal(releaseChannel({platform:'android', configured:'google_play'}), 'google_play');
  assert.equal(releaseChannel({platform:'android', configured:null}), null);
  assert.equal(releaseChannel({platform:'android', configured:'google_play', development:true}), null);
});
test('only valid matching-channel releases link to the official store; dismissal is per build', () => {
  const data = {available:true, channel:'testflight', version:'0.32.0', build:70, download_url:'https://testflight.apple.com/join/example'};
  assert.equal(availableRelease(data, 'testflight').dismissalKey, 'mobile-update:testflight:0.32.0:70');
  assert.notEqual(availableRelease({...data, build:71}, 'testflight').dismissalKey, availableRelease(data, 'testflight').dismissalKey);
  assert.equal(availableRelease(data, 'google_play'), null);
  assert.equal(availableRelease({...data, available:false}, 'testflight'), null);
  for (const download_url of ['javascript:alert(1)', 'https://testflight.apple.com.evil.example/', 'https://user:secret@testflight.apple.com/', 'http://testflight.apple.com/']) {
    assert.equal(availableRelease({...data, download_url}, 'testflight'), null);
  }
});
