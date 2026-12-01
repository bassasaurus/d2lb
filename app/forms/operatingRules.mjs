export const OPERATING_RULES = [['91', 'Part 91'], ['121', 'Part 121'], ['125', 'Part 125'], ['135', 'Part 135'], ['137', 'Part 137']];
export function operatingRuleErrors(values, existing = false) {
  if (values.simulator) return {};
  if (OPERATING_RULES.some(([code]) => code === values.operating_rule)) return {};
  // An older cached record is preserved until the server supplies its snapshot.
  if (existing && (!Object.hasOwn(values, 'operating_rule') || !values.operating_rule && Array.isArray(values.legacy_operating_rules))) return {};
  return { operating_rule: 'Choose one operating rule.' };
}
