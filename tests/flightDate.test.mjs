import test from 'node:test';
import assert from 'node:assert/strict';
import { futureFlightDate, deviceTimeZone } from '../app/forms/flightDate.mjs';
import { flightFormAction } from '../app/drafts/flightFormAction.mjs';

test('today is the device calendar date, including ISO date-only values', () => {
  const today = new Date(2026, 11, 1, 23, 59);
  for (const value of ['12/1/2026', '2026-12-01', '11/30/2026']) assert.equal(futureFlightDate(value, today), false);
  for (const value of ['12/2/2026', '2026-12-02']) assert.equal(futureFlightDate(value, today), true);
});
test('future dates remain eligible for an unsynced draft', () => {
  assert.equal(flightFormAction({valid: false, date:'12/2/2026', allowDraft:true}), 'draft');
  assert.equal(flightFormAction({valid: false, date:'12/2/2026', allowDraft:false}), 'disabled');
});
test('requests identify a valid IANA device zone', () => {
  const zone = deviceTimeZone();
  assert.doesNotThrow(() => new Intl.DateTimeFormat('en', {timeZone:zone}));
});
