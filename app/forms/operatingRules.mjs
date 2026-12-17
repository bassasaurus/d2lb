export const OPERATING_RULES = [['91', 'FAR 91'], ['121', 'FAR 121'], ['125', 'FAR 125'], ['135', 'FAR 135'], ['137', 'FAR 137']];
export function operatingRuleErrors(values, existing = false) {
  if (values.simulator) return {};
  if (OPERATING_RULES.some(([code]) => code === values.operating_rule)) return {};
  // An older cached record is preserved until the server supplies its snapshot.
  if (existing && (!Object.hasOwn(values, 'operating_rule') || !values.operating_rule && Array.isArray(values.legacy_operating_rules))) return {};
  return { operating_rule: 'Choose one operating rule.' };
}
