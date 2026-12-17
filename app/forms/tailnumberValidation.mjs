import * as yup from 'yup';

export const OPERATING_RULES = [['is_91', 'FAR 91'], ['is_121', 'FAR 121'], ['is_125', 'FAR 125'], ['is_135', 'FAR 135'], ['is_137', 'FAR 137']];
export function selectOperatingRule(values, selected) {
  return { ...values, ...Object.fromEntries(OPERATING_RULES.map(([key]) => [key, key === selected])) };
}
export const tailnumberSchema = yup.object({
  aircraft: yup.string().required('Required'),
  registration: yup.string().required('Required').min(3, 'Use 3–8 characters.').max(8, 'Use 3–8 characters.'),
});
