// Presentation only: Django supplies the authoritative currency flag.
export function currencyPresentation(current) {
  return current === true
    ? { label: 'Current', tone: 'success' }
    : { label: 'Not Current', tone: 'danger' };
}
