import {routeCodes} from '../airports/routeCheck.mjs';
export const approachAirports = route => [...new Set(routeCodes(route))];
export function clearApproachRow(rows, index) {
  return rows.map((row, position) => position === index
    ? {approach_type: '', number: '', airport: '', runway: ''} : row);
}
export function approachLocationErrors(values) {
  const airports=approachAirports(values.route),errors={};
  for(const [index,row] of (values.approaches || []).entries()) {
    if(row.airport && !airports.includes(row.airport))errors[`approaches[${index}].airport`]='Choose an airport from the route.';
    if(row.runway && !/^(0?[1-9]|[12][0-9]|3[0-6])[LRC]?$/i.test(row.runway))errors[`approaches[${index}].runway`]='Use runway 01–36 with optional L, R, or C.';
  }
  return errors;
}
export function approachDescription(row) {
  return `${row.approach_type || 'Unspecified'}${row.runway?` RWY ${row.runway}`:''}${row.airport?` — ${row.airport}`:''}`;
}
