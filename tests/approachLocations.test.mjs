import test from 'node:test';
import assert from 'node:assert/strict';
import {approachAirports, approachLocationErrors, approachDescription} from '../app/forms/approachLocations.mjs';

test('airport choices are unique route airports in entered order', () => {
  assert.deepEqual(approachAirports('iah-mem-iah'), ['IAH', 'MEM']);
  assert.deepEqual(approachAirports(''), []);
  assert.deepEqual(approachAirports('AXH-AXH'), ['AXH']);
});
test('optional approach locations accept route airports and manual runway suffixes', () => {
  assert.deepEqual(approachLocationErrors({route:'IAH-MEM', approaches:[{airport:'MEM', runway:'18R'}, {}]}), {});
  const errors=approachLocationErrors({route:'IAH-MEM', approaches:[{airport:'AXH', runway:'37'}]});
  assert.ok(errors['approaches[0].airport']);
  assert.ok(errors['approaches[0].runway']);
  assert.equal(approachDescription({approach_type:'ILS',airport:'MEM',runway:'18R'}), 'ILS RWY 18R — MEM');
});
