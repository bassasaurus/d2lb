// Display only server-assigned account-local numbers; IDs remain sync identities.
export function flightIndex(record) {
  return Number.isSafeInteger(record?.logbook_number) && record.logbook_number > 0 ? record.logbook_number : null;
}

// Lock state is supplied by the server; the app does not infer signature validity.
export function flightHasSignedLesson(record) {
  return record?.has_signed_lesson === true;
}

export function flightLessonPending(record) {
  return record?.lesson_signature_pending === true;
}

// Presentation priority only; all state is determined by Django.
export function flightLessonAction(record) {
  return flightHasSignedLesson(record) ? 'locked' : flightLessonPending(record) ? 'pending' : 'update';
}

export function flightLessonMetadata(record) {
  return {
    ...(flightIndex(record) ? {logbook_number: record.logbook_number} : {}),
    ...(typeof record?.lesson_required === 'boolean' ? {lesson_required: record.lesson_required} : {}),
    ...(typeof record?.has_signed_lesson === 'boolean' ? {has_signed_lesson: record.has_signed_lesson} : {}),
    ...(typeof record?.lesson_signature_pending === 'boolean' ? {lesson_signature_pending: record.lesson_signature_pending} : {}),
  };
}
