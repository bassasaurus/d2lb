export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export function yearMonth(value) {
  const match = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(String(value || ''));
  return match && Number(match[1]) >= 1 && Number(match[2]) >= 1 && Number(match[2]) <= 12 ? `${match[1]}-${match[2]}` : '';
}
export function yearMonthLabel(value) {
  const normalized = yearMonth(value);
  if (!normalized) return '';
  const [year, month] = normalized.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}
