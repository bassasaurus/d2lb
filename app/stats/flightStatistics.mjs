// Validate/cache server analytics. Flight-time and visit calculations live in Django.
export function validateFlightStatistics(data) {
  const numeric = value => value !== null && value !== '' && typeof value !== 'boolean' && Number.isFinite(Number(value));
  const positive = value => numeric(value) && Number(value) >= 0;
  const count = value => positive(value) && Number.isInteger(Number(value));
  const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
  const flight = value => value === null || (count(value?.pk) && value.pk > 0 && count(value.logbook_number) && date(value.date) && typeof value.route === 'string' && positive(value.duration));
  if (data?.schema_version !== 1 || !Number.isFinite(Date.parse(data.downloaded_at)) || !count(data.year)
    || !Array.isArray(data.years) || !data.years.every(count) || !data.years.includes(data.year)
    || !count(data.summary?.flights) || !positive(data.summary?.hours) || !(data.summary.average === null || positive(data.summary.average))
    || !flight(data.longest) || !flight(data.shortest)) throw new Error('Invalid flight statistics');
  if (!Array.isArray(data.months) || data.months.length !== 12 || !Array.isArray(data.aircraft)
    || [...data.months, ...data.aircraft].some(row => typeof row?.label !== 'string' || !positive(row.hours) || !count(row.flights))
    || data.aircraft.some(row => !positive(row.percent))) throw new Error('Invalid statistics bars');
  if (!date(data.comparison?.cutoff) || !date(data.comparison?.previous_cutoff) || !count(data.comparison?.previous_year)
    || !Array.isArray(data.comparison.rows) || data.comparison.rows.length !== 2 || data.comparison.rows.some(row => typeof row?.label !== 'string'
      || typeof row.unit !== 'string' || !positive(row.current) || !positive(row.previous) || !numeric(row.difference) || !(row.percent === null || numeric(row.percent)))) throw new Error('Invalid year comparison');
  const career = data.career;
  if (!count(career?.airport_count) || !(career.highest_month === null || (date(career.highest_month?.month) && positive(career.highest_month.hours) && count(career.highest_month.flights)))
    || !(career.busiest_year === null || (count(career.busiest_year?.year) && positive(career.busiest_year.hours) && count(career.busiest_year.flights)))) throw new Error('Invalid career milestones');
  if (![data.airport_count, data.new_airports, data.unresolved_routes].every(count)
    || ![data.top_airports, data.new_airport_list].every(rows => Array.isArray(rows) && rows.every(row => count(row?.id) && typeof row.code === 'string'
      && typeof row.name === 'string' && count(row.visits) && count(row.first_flight_pk)))) throw new Error('Invalid airport statistics');
  if (data.distance && (typeof data.distance.formatted !== 'string'
    || !['nm','km','earth_laps','moon_percent','sun_percent','banana_length_cm'].every(key=>positive(data.distance[key]))
    || !['flights','unavailable','bananas','average_bananas'].every(key=>count(data.distance[key])))) throw new Error('Invalid distance statistics');
  if (data.distance?.lifetime_nm !== undefined && (!positive(data.distance.lifetime_nm) || typeof data.distance.lifetime_formatted !== 'string')) throw new Error('Invalid lifetime distance');
  if (data.distance?.lifetime_values && (!['nm','mi','km'].includes(data.distance.unit) || !['nm','mi','km'].every(key=>typeof data.distance.lifetime_values[key]==='string'))) throw new Error('Invalid lifetime distance units');
  if (data.distance?.values && !['nm','mi','km'].every(key=>typeof data.distance.values[key]==='string')) throw new Error('Invalid distance units');
  return data;
}
export async function fetchFlightStatistics({store, scope, year, fetchSnapshot, isCurrent, onCached}) {
  const key = `flight-statistics:${year || 'current'}`;
  const cached = await store.reference(scope, key);
  if (!await isCurrent()) return null;
  if (cached[0]) {
    try { const data = validateFlightStatistics(cached[0]); if (!year || data.year === year) onCached(data); }
    catch { /* Replace incompatible snapshots with a fresh server response. */ }
  }
  const data = validateFlightStatistics(await fetchSnapshot());
  if (year && data.year !== year) throw new Error('Unexpected statistics year');
  if (!await isCurrent()) return null;
  await store.cacheReference(scope, key, [data]);
  if (!await isCurrent()) return null;
  return data;
}
