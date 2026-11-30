// Input feedback only; Django validates and stores the account preferences.
export function instructorCertificateError(values) {
  const value = values.instructor_certificate_number.trim().toUpperCase();
  if (!value) return values.cfi_features_enabled ? 'Enter Certificate Number.' : '';
  if (values.instructor_kind === 'ground_instructor') return /^[0-9]{1,9}$/.test(value) ? '' : 'Enter 1–9 digits without CFI.';
  if (/^[0-9]{1,9}$/.test(value)) return 'Append CFI to Certificate Number';
  return /^[0-9]{1,9}\s*CFI$/.test(value) ? '' : 'Enter 1–9 digits followed by CFI.';
}
