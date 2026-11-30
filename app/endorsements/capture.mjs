import {yearMonth} from '../formatting/yearMonth.mjs';
import { formatDate } from '../formatting/dates.mjs';
export const GRADES = ['Student Pilot', 'Sport Pilot', 'Recreational Pilot', 'Private Pilot', 'Commercial Pilot', 'Airline Transport Pilot'];
export const RESPONSIBILITY = 'The pilot and instructor are responsible for reviewing, retaining, and presenting their endorsement records. Download and keep a copy of each signed endorsement.';
export const CONSENT = 'I am the instructor named above. I have reviewed this endorsement and sign it to certify the stated completion. Send a copy to the pilot and me.';
export const REQUIRED = ['kind', 'pilot_name', 'pilot_certificate', 'pilot_email', 'aircraft_model', 'instructor_name', 'instructor_certificate', 'instructor_email', 'instructor_date_type', 'instructor_end_date'];
export function isoDay(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return value;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(value));
  if (match) return `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`;
  return '';
}
export const previewDetail = (value, label) => String(value || '').trim() || `<${label}>`;
export function endorsementText(values, flight) {
  const date = formatDate(isoDay(flight.date));
  const base = `I certify that ${previewDetail(values.pilot_name, 'Pilot Name')}, ${values.pilot_grade ? values.pilot_grade + ', ' : ''}${previewDetail(values.pilot_certificate, 'Pilot Certificate Number')}, has satisfactorily completed `;
  if (values.kind === 'BFR') return base + `a flight review of 14 CFR § 61.56(a) on ${date}.`;
  const platform = flight.simulator ? {
    FFS: 'full flight simulator',
    FTD: 'flight training device'
  }[flight.device_type] : 'aircraft';
  return base + `the instrument proficiency check of 14 CFR § 61.57(d) in a ${previewDetail(values.aircraft_model, 'Aircraft Type')} ${platform} on ${date}.`;
}
export function captureErrors(values, flight, strokes, consent) {
  const errors = {};
  for (const field of REQUIRED) if (!String(values[field] || '').trim()) errors[field] = 'Required';
  if (!['BFR', 'IPC'].includes(values.kind)) errors.kind = 'Choose BFR or IPC.';
  if (values.pilot_grade && !GRADES.includes(values.pilot_grade)) errors.pilot_grade = 'Choose a pilot certificate.';
  for (const field of ['pilot_email', 'instructor_email']) if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values[field] || '')) errors[field] = 'Enter a valid email.';
  const day = isoDay(values.instructor_end_date);
  const monthOnly = /^\d{4}-\d{2}$/.test(String(values.instructor_end_date || '')) && !!yearMonth(values.instructor_end_date);
  if (!monthOnly && (!day || !Number.isFinite(Date.parse(day)) || new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) !== day)) errors.instructor_end_date = 'Choose a month and year.';
  if (flight.simulator && !['FFS', 'FTD'].includes(flight.device_type)) errors.flight = 'Use an aircraft, approved FFS or FTD for a BFR or IPC.';
  if (!isoDay(flight.date) || isoDay(flight.date) > new Date().toISOString().slice(0, 10)) errors.flight = 'Choose a completed flight.';
  if (!Array.isArray(strokes) || !strokes.length || !strokes.some(stroke => stroke.length > 1 && Math.max(...stroke.map(p => p[0])) - Math.min(...stroke.map(p => p[0])) >= .01)) errors.signature = 'Draw the instructor signature.';
  if (!consent) errors.consent = 'Instructor confirmation required.';
  return errors;
}
export function signedRequest(values, flight, strokes, consent, uuid, now = () => new Date().toISOString()) {
  const errors = captureErrors(values, flight, strokes, consent);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  return {
    ...Object.fromEntries(REQUIRED.map(key => [key, String(values[key]).trim()])),
    instructor_end_date: isoDay(values.instructor_end_date),
    submission_id: uuid(),
    expected_body: endorsementText(values, flight),
    strokes,
    stroke_aspect_ratio: 3,
    consent: true,
    signed_at: now()
  };
}

// Manual capture now prepares an invitation; only the instructor's emailed form signs.
export function invitationErrors(values, flight) {
  const errors = captureErrors(values, flight, [[[0, 0], [0.5, 0.5]]], true);
  if (!flight.id || (flight.sync_state && flight.sync_state !== 'synced')) errors.flight = 'Sync this flight before inviting the instructor.';
  return errors;
}
export function invitationRequest(values, flight, submissionId) {
  const errors = invitationErrors(values, flight);
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0]);
  return {...Object.fromEntries(REQUIRED.map(key => [key, String(values[key]).trim()])),
    instructor_end_date: yearMonth(values.instructor_end_date), submission_id: submissionId};
}
