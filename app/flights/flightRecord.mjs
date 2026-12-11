import {flightHasSignedLesson, flightLessonPending} from '../forms/flightIndex.mjs';

export function flightRouteParams(record) {
  const flightId = Number.isSafeInteger(record?.id) && record.id > 0 ? record.id : undefined;
  const localId = typeof record?.local_id === 'string' && record.local_id ? record.local_id : flightId ? `server:${flightId}` : undefined;
  return {...(localId ? {localId} : {}), ...(flightId ? {flightId} : {})};
}

export function flightRouteIdentity(params = {}) {
  // Previously persisted navigation state may contain an item; only use its IDs.
  if (Object.hasOwn(params, 'localId') || Object.hasOwn(params, 'flightId'))
    return {localId: params.localId, flightId: params.flightId};
  return flightRouteParams(params.item);
}

export async function readFlightRecord(store, scope, {localId, flightId}) {
  const records = await store.list(scope);
  return records.find(row => localId && row.local_id === localId)
    || records.find(row => Number.isSafeInteger(flightId) && row.id === flightId)
    || null;
}

export function flightEditError(message) {
  const error = new Error(message);
  error.response = {status: 400, data: {non_field_errors: [message]}};
  return error;
}

export function requireEditableFlight(record) {
  if (!record) throw flightEditError('This Flight Is No Longer Available on This Device.');
  if (flightHasSignedLesson(record)) throw flightEditError('This Flight Has Signed Lesson Details and Cannot Be Edited.');
  if (flightLessonPending(record)) throw flightEditError('Awaiting Instructor Signature.');
}

export function flightInitialValues(record) {
  const values = JSON.parse(JSON.stringify(record));
  for (const key of Object.keys(values)) {
    if (values[key] === null && key !== 'legacy_operating_rules') values[key] = '';
  }
  values.approaches = Array.isArray(values.approaches) ? values.approaches : [];
  while (values.approaches.length < 4) values.approaches.push({approach_type: '', number: ''});
  return values;
}
