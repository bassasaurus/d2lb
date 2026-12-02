export const FUTURE_FLIGHT_DATE = 'Flight date cannot be in the future.';

export function futureFlightDate(value, now = new Date()) {
  if (!value) return false;
  const text = String(value).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$2/$3/$1');
  const date = new Date(text);
  return Number.isFinite(date.getTime()) && date > new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function deviceTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }
  catch { return 'UTC'; }
}
