// Input feedback only; Django validates and stores the account preferences.
export function instructorCertificateError(values) {
  const value = values.instructor_certificate_number.trim().toUpperCase();
  if (!value) return values.cfi_features_enabled ? 'Enter Certificate Number.' : '';
  if (values.instructor_kind === 'ground_instructor') return /^[0-9]{1,9}$/.test(value) ? '' : 'Enter 1–9 digits without CFI.';
  if (/^[0-9]{1,9}$/.test(value)) return 'Append CFI to Certificate Number';
  return /^[0-9]{1,9}\s*CFI$/.test(value) ? '' : 'Enter 1–9 digits followed by CFI.';
}

export const INSTRUCTOR_SETTINGS_CONFIG = { headers: { 'X-Instructor-Settings-Version': '2' } };
export const INSTRUCTOR_ATTESTATION = 'I confirm that I hold the appropriate instructor certificate and will sign only records I am authorized to certify.';
export function instructorAttestationRequired(values, saved) {
  return Boolean(values?.cfi_features_enabled && !saved?.cfi_features_enabled);
}
export function instructorSettingsPayload(values, attested) {
  return Object.fromEntries([
    ...['cfi_features_enabled','instructor_kind','instructor_certificate_number','instructor_date_type','instructor_end_date']
      .map(key => [key,values[key]]),
    ['instructor_attestation',Boolean(attested)],
  ]);
}
export function certificateInput(value) { return value.toUpperCase(); }
