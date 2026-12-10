import {approachLocationErrors} from './approachLocations.mjs';
import { futureFlightDate, FUTURE_FLIGHT_DATE } from './flightDate.mjs';
import * as yup from 'yup';
import { flightRelationErrors } from './flightRelations.mjs';
import { normalizeRoute, routeErrors } from '../airports/routeCheck.mjs';
import { simulatorEntryErrors } from './simulatorEntry.mjs';
import { launchMethodErrors } from './launchMethods.mjs';
import { operatingRuleErrors } from './operatingRules.mjs';
import { nightLandingErrors } from './nightLandings.mjs';
import { nightDurationRule } from './nightHours.mjs';
import { APPROACH_CHOICES, LEGACY_APPROACH_CHOICES } from './approachChoices.mjs';
import { hasRequiredFlightRole } from './flightRoles.mjs';
import { hasRequiredSoloLandings } from './landingRequirements.mjs';

export function createFlightSchema({ initialValues, airportCheck, selectedAircraft, references = () => null }) {
  const required = "Required";
  const number = "Numbers only";

  const landingCount = yup.number().nullable().typeError(number)
    .min(0, 'Use a whole number of zero or more.')
    .integer('Integers only, no decimals.').max(2147483647, 'Count is too large.');
  return yup.object().shape({
    date: yup.string().required(required).test('not-future', FUTURE_FLIGHT_DATE, value => !futureFlightDate(value)),
    route: yup.string().transform(value => normalizeRoute(value)).max(50).when('simulator', { is: true, then: schema => schema, otherwise: schema => schema.min(3).required(required) }).test('known-airports', 'Check the route airports.', function(value) {
      if (this.parent.simulator) return true;
      const current = airportCheck.current;
      const messages = current?.route === normalizeRoute(value) ? routeErrors(current.entries) : [];
      return messages.length ? this.createError({ message: messages.join(' ') }) : true;
    }),
    aircraft_type: yup.string().required(required),
    registration: yup.string().nullable().when('simulator', { is: true, then: schema => schema, otherwise: schema => schema.required(required) }),
    device_type: yup.string().nullable(),
    training_program: yup.string().nullable().oneOf(['', '121', '141', '142']),
    launch_method: yup.string().nullable(),
    device_id: yup.string().nullable().max(100, '100 Character Maximum'),
    duration: yup
      .number()
      .typeError(number)
      .required(required)
      .min(0.1, "Duration Must Be Greater Than Zero.")
      .max(60.0, "Duration Cannot Exceed 60.0 Hours.")
      .test("maxDigitsAfterDecimal", "max 1 decimal place", (number) =>
        /^\d+(\.\d{1,1})?$/.test(number)
      ),
    landings_day: landingCount,
    landings_night: landingCount,
    night_full_stop_count: landingCount,
    night: yup.number().typeError(number).moreThan(0, ({ value }) => value < 0 ? "Hours cannot be negative." : "Leave blank for 0").test(nightDurationRule),
    instrument: yup.number().typeError(number).moreThan(0, ({ value }) => value < 0 ? "Hours cannot be negative." : "Leave blank for 0").test({...nightDurationRule, name:"instrument-duration", message:"Cannot exceed duration."}),
    simulated_instrument: yup
      .number()
      .typeError(number)
      .moreThan(0, ({ value }) => value < 0 ? "Hours cannot be negative." : "Leave blank for 0")
      .test({...nightDurationRule, name:"simulated-instrument-duration", message:"Cannot exceed duration."}),
    remarks: yup.string().max(500, "500 Character Maximum").test('export-separators', function(value) {
      const messages = [];
      if (value?.includes(',')) messages.push('Remove commas to prevent export corruption.');
      if (value?.includes('\t')) messages.push('Remove tabs to prevent export corruption.');
      return !messages.length || this.createError({message: messages.join(' ')});
    }),
    hold: yup.boolean().typeError('Choose Holding or leave it unchecked.'),
    intercepting_tracking: yup.boolean().typeError('Choose Tracking or leave it unchecked.'),
    approaches: yup.array().of(yup.object().test('approach-row', function(row) {
      const kind = row?.approach_type || '';
      const count = row?.number;
      if (!kind && !row?.airport && !row?.runway && (count === undefined || count === null || count === '')) return true;
      const errors = [];
      const historicalUntyped = !kind && initialValues.approaches?.some(item => !item.approach_type
        && Number(item.number) === Number(count) && Number(count) > 0);
      if (!kind && !historicalUntyped) errors.push(this.createError({path:`${this.path}.approach_type`,message:'Choose approach type.'}));
      else if (kind && ![...APPROACH_CHOICES,...LEGACY_APPROACH_CHOICES].some(([code]) => code === kind))
        errors.push(this.createError({path:`${this.path}.approach_type`,message:'Choose a supported approach type.'}));
      if (count === undefined || count === null || count === '')
        errors.push(this.createError({path:`${this.path}.number`,message:'Enter approach count.'}));
      else if (!Number.isInteger(Number(count)) || Number(count) < 1 || Number(count) > 2147483647)
        errors.push(this.createError({path:`${this.path}.number`,message:'Use a positive whole number.'}));
      return errors.length ? new yup.ValidationError(errors) : true;
    })),
  }).test('approach-instrument', function(values) {
    if (!(values.approaches || []).some(row => row?.approach_type !== 'VISUAL' && ['approach_type', 'airport', 'runway', 'number']
        .some(field => String(row?.[field] ?? '').trim() !== ''))
        || Number(values.instrument) > 0 || Number(values.simulated_instrument) > 0) return true;
    return new yup.ValidationError(['instrument', 'simulated_instrument'].map(path =>
      this.createError({path, message:'Actual or Simulated Instrument time required for approaches.'})));
  }).test('approach-locations', function(values) {
    const entries=Object.entries(approachLocationErrors(values));
    return entries.length?new yup.ValidationError(entries.map(([path,message])=>this.createError({path,message}))):true;
}).test('flight-relations', function(values) {
    const entries = Object.entries(flightRelationErrors(values, references()));
    return entries.length ? new yup.ValidationError(entries.map(([path,message]) => this.createError({path,message}))) : true;
  }).test('combined-instrument', function(values) {
    if (values.simulator) return true;
    const total = Number(values.duration);
    const actual = Number(values.instrument || 0);
    const simulated = Number(values.simulated_instrument || 0);
    if (![total,actual,simulated].every(Number.isFinite) || total <= 0 || actual < 0 || simulated < 0
        || actual > total || simulated > total) return true;
    if (Math.round(actual * 10) + Math.round(simulated * 10) <= Math.round(total * 10)) return true;
    return new yup.ValidationError(['instrument','simulated_instrument'].map(path =>
      this.createError({path,message:'Combined instrument time cannot exceed Duration.'})));
  }).test('operating-rule', 'Choose one operating rule.', function(values) {
    const error = operatingRuleErrors(values, Boolean(initialValues.id || initialValues.local_id)).operating_rule;
    return !error || this.createError({ path: 'operating_rule', message: error });
  }).test('night-full-stop', 'Check Night landings.', function(values) {
    const error = Object.entries(nightLandingErrors(values))[0];
    return !error || this.createError({path:error[0],message:error[1]});
  }).test('launch-method', 'Choose a launch method.', function(values) {
    const error = Object.entries(launchMethodErrors(values, selectedAircraft(values)))[0];
    return !error || this.createError({path: error[0], message: error[1]});
  }).test('simulator-device', 'Check the training device.', function(values) {
    const errors = simulatorEntryErrors(values, {aircraftCategory: selectedAircraft(values)?.aircraft_category});
    if (!Object.keys(errors).length) return true;
    return new yup.ValidationError(Object.entries(errors).map(([path, message]) => this.createError({ path, message })));
  }).test('flight-role', 'Required', function(values) {
    return hasRequiredFlightRole(values) || this.createError({ path: 'flight_role', message: 'Required' });
  }).test('solo-landings', 'Enter Day or Night landings for Solo.', function(values) {
    return hasRequiredSoloLandings(values) || this.createError({ path: 'solo_landings', message: 'Enter Day or Night landings for Solo.' });
  });

}
