import test from 'node:test';
import assert from 'node:assert/strict';
import { instructorCertificateError } from '../app/settings/instructorSettings.mjs';
const flight = {cfi_features_enabled:true,instructor_kind:'flight_instructor',instructor_certificate_number:'1234567'};
test('mobile requires an explicitly entered CFI suffix and does not modify the value', () => {
  assert.equal(instructorCertificateError(flight),'Append CFI to Certificate Number');
  assert.equal(flight.instructor_certificate_number,'1234567');
  assert.equal(instructorCertificateError({...flight,instructor_certificate_number:'1234567CFI'}),'');
});
test('ground instructor certificate is numeric without CFI', () => {
  const ground = {...flight,instructor_kind:'ground_instructor'};
  assert.equal(instructorCertificateError(ground),'');
  assert.ok(instructorCertificateError({...ground,instructor_certificate_number:'1234567CFI'}));
});
test('enabled instructor features require a number and reject malformed numbers', () => {
  assert.ok(instructorCertificateError({...flight,instructor_certificate_number:''}));
  assert.equal(instructorCertificateError({...flight,cfi_features_enabled:false,instructor_certificate_number:''}),'');
  for(const value of ['1234567890CFI','abcCFI','１２３CFI','123CFICFI']) assert.ok(instructorCertificateError({...flight,instructor_certificate_number:value}));
});
