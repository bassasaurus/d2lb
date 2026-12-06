import { toggleFlightRole } from '../forms/flightRoles.mjs';
export function lessonEntryTitle(record) {
  return record?.has_signed_lesson || record?.lesson_signature_pending ? 'View Lesson Details' : 'Add Lesson Details';
}
export function lessonFlightReady(record) {
  return Number.isSafeInteger(record?.id) && record.id > 0 && record.sync_state === 'synced';
}
export function lessonFormValues(schema) {
  return {submission_id:schema.submission_id,...Object.fromEntries(schema.fields.map(field=>[field.name,String(field.value ?? '')]))};
}
export function lessonCanSend(values, preview, busy) {
  return !busy && preview?.valid === true && preview.valuesKey === JSON.stringify(values);
}
export function lessonError(error) {
  const data=error.response?.data;
  return typeof data?.detail === 'string' ? data.detail : 'Could Not Load Lesson Details. Check Your Connection and Retry.';
}

// Keep each person's entries separate when changing the draft's direction.
export function lessonRoleValues(values, nextIssuing, drafts) {
  const saved=drafts[String(nextIssuing)];
  return {...values,pilot_name:saved?.pilot_name || '',pilot_email:saved?.pilot_email || ''};
}


export function flightLessonRequired(record) {
  if (record?.has_signed_lesson === true) return false;
  if (record?.sync_state === 'synced' && typeof record.lesson_required === 'boolean') return record.lesson_required;
  // Offline presentation only; Django verifies the saved flight and signature.
  return record?.dual === true;
}

export function lessonSaveValues(values, enterLesson) {
  return enterLesson && !values.dual ? toggleFlightRole(values, 'dual') : values;
}
