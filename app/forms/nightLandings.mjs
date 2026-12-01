// Entry feedback only. Django remains authoritative for qualifying currency.
export function nightLandingErrors(values) {
  const raw = values.night_full_stop_count;
  if (raw == null || String(raw).trim() === '') {
    return values.night_landings_full_stop && !Object.hasOwn(values,'night_full_stop_count')
      ? {night_full_stop_count:'Enter the number of night full stops.'} : {};
  }
  const count = Number(raw);
  const errors = {};
  if (!Number.isInteger(count) || count < 0) errors.night_full_stop_count = 'Use a whole number of zero or more.';
  else if (count > 2147483647) errors.night_full_stop_count = 'Count is too large.';
  else if (count > Number(values.landings_night || 0)) errors.night_full_stop_count = 'Full stops cannot exceed Night landings.';
  if (count > 0 && !(Number(values.night) > 0)) errors.night = 'Night time required for Full Stops.';
  return errors;
}
