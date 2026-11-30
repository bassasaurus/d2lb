import test from 'node:test';
import assert from 'node:assert/strict';
import { tailnumberSchema } from '../app/forms/tailnumberValidation.mjs';
const valid = { aircraft: 'C172', registration: 'N1234' };
test('tailnumbers require aircraft and registration, without operating rules', () => {
  assert.equal(tailnumberSchema.isValidSync(valid), true);
  for (const registration of ['', 'N1', 'N12345678']) assert.equal(tailnumberSchema.isValidSync({ ...valid, registration }), false);
  assert.equal(tailnumberSchema.isValidSync({ ...valid, aircraft: '' }), false);
});
test('legacy tail rule flags do not become flight preferences or block tail editing', () => {
  assert.equal(tailnumberSchema.isValidSync({ ...valid, is_91: true, is_135: true }), true);
});
