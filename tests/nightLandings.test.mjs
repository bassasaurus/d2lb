import test from 'node:test';
import assert from 'node:assert/strict';
import { nightLandingErrors } from '../app/forms/nightLandings.mjs';
test('mobile does not infer qualifying landings from legacy all-or-none flags', () => {
  assert.deepEqual(nightLandingErrors({night_landings_full_stop:true,landings_night:3}), {night_full_stop_count:'Enter the number of night full stops.'});
  assert.deepEqual(nightLandingErrors({night_landings_full_stop:true,landings_night:3,night_full_stop_count:null}), {});
});
