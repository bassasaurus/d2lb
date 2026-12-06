import test from 'node:test';
import assert from 'node:assert/strict';
import { currencyPresentation } from '../app/stats/currencyPresentation.mjs';

test('current currency has a matching green status label', () => {
  assert.deepEqual(currencyPresentation(true), { label: 'Current', tone: 'success' });
});

test('non-current and unknown currency never display a green status', () => {
  for (const flag of [false, undefined, null, 'false', 'true', 0, 1]) {
    assert.deepEqual(currencyPresentation(flag), { label: 'Not Current', tone: 'danger' });
  }
});
