// Field validation against this account's merged server and offline records.
export function flightRelationErrors(values, references) {
  if (!references) return {}; // Non-UI callers may validate against the server instead.
  if (references.status !== 'ready') return {aircraft_type: references.status === 'error'
    ? 'Reopen this form to load your aircraft and tailnumbers.' : 'Loading aircraft and tailnumbers…'};
  const errors = {};
  if (values.aircraft_type && !references.aircraft.some(row => row.aircraft_type === values.aircraft_type && !row._default_preference))
    errors.aircraft_type = 'Choose a saved aircraft.';
  if (!values.simulator && values.registration) {
    const tail = references.tailnumbers.find(row => row.registration === values.registration);
    if (!tail) errors.registration = 'Choose a saved tailnumber.';
    else if (tail.aircraft !== values.aircraft_type) errors.registration = 'Choose a tailnumber for this aircraft.';
  }
  return errors;
}
