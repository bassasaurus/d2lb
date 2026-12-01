import * as yup from 'yup';
import { ENGINE_CHOICES, WEIGHT_CHOICES } from './fields.mjs';
import { classificationChanged, classificationErrors } from './classification.mjs';
import { engineRequired } from './characteristics.mjs';

// Match web/API behavior: preserve untouched historical selections, but require
// one valid choice on creation or when that choice/classification changes.
export function aircraftSelectionErrors(values, original) {
  const errors = {};
  for (const [name, choices] of [['engine', ENGINE_CHOICES], ['weight_category', WEIGHT_CHOICES]]) {
    if (name === 'engine' && !engineRequired(values)) continue;
    const changed = !original?.id || choices.some(([key]) => Boolean(values[key]) !== Boolean(original[key]))
      || name === 'engine' && classificationChanged(values, original);
    if (!changed) continue;
    const count = choices.filter(([key]) => values[key] === true).length;
    if (count !== 1) errors[name] = count ? (name === 'engine' ? 'Choose one engine.' : 'Choose one weight category.') : 'Required';
  }
  return errors;
}

export function createAircraftSchema(original) {
  return yup.object({
  aircraft_type: yup.string().matches(/^[A-Za-z0-9-]{1,15}$/, { message: 'Use 1–15 letters, numbers or hyphens.', excludeEmptyString: true }).required('Required'),
  aircraft_category: yup.string(),
  aircraft_class: yup.string(),
}).test('category-class', 'Choose an aircraft class.', function(values) {
    const error = Object.entries(classificationErrors(values, original))[0];
    return !error || this.createError({ path: error[0], message: error[1] });
  })
  .test('aircraft-selections', 'Required', function(values) {
    const errors = Object.entries(aircraftSelectionErrors(values, original));
    return errors.length ? new yup.ValidationError(errors.map(([path, message]) => this.createError({path, message}))) : true;
  });
}
export const aircraftSchema = createAircraftSchema();
