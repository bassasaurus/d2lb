// Instructions only. Account access, billing, and validation remain server-owned.
export const GETTING_STARTED = Object.freeze([
  { title: 'Create and Verify Your Account', text: 'Create your account with Apple on iOS or Google on Android, or use the website. Provider email verification is checked before account creation. Your 30-day trial needs no card. Use the same account on web and mobile.' },
  { title: 'Set Your Defaults', text: 'In Settings, choose your aircraft, operating rule, and usual command role. Add aircraft and registrations before logging flights. Instructor Features enables instructor records and saved signing details.' },
  { title: 'Import Existing Records', text: 'Sign in to direct2logbook.com from a computer using the same account to import CSV, Excel, or Numbers files. Your records will sync to this app. Review aircraft, registrations, flagged rows, duplicates, and totals before confirming. Keep your original file.' },
  { title: 'Log, Save Drafts, and Sync', text: 'New Flight records a flight. Save Draft keeps an unfinished entry on this device; it is not a synced flight. Supported completed entries can queue offline. After reconnecting, check Settings → Sync & Offline. Review both versions of a conflict before choosing which to keep.' },
  { title: 'Training and Signatures', text: 'Dual flights continue to Lesson Details. Use Training for endorsements and ground training. Students request a signature; eligible instructors can sign on their device or send a link. Queued or pending records are not signed until confirmed. Signed lessons lock the linked flight, and corrections require a new signature.' },
  { title: 'Review and Export', text: 'Review server-calculated totals, currency, and Certificate Progress against your records. Use Print PDF in the web Logbook to choose sections and remarks. Keep your own copies of important signed records.' },
  { title: 'Billing and Support', text: 'Profile shows your subscription status. Manage or cancel your subscription on the website; uninstalling the app does not cancel it. Contact Support prepares an email with app details. Never include passwords or private signing links.' },
]);
export const PUBLIC_DOCUMENTS = Object.freeze({
  terms: { title: 'Terms of Service', path: '/terms/mobile/' },
  privacy: { title: 'Privacy Policy', path: '/privacy/mobile/' },
  guide: { title: 'Getting Started', path: '/getting-started/' },
  faq: { title: 'FAQ and Support', path: '/faq/' },
});
export function publicDocumentURL(baseURL, document, isDark = false) {
  const entry = Object.hasOwn(PUBLIC_DOCUMENTS, document) && PUBLIC_DOCUMENTS[document];
  if (!entry) throw new Error('Unknown public document');
  return `${baseURL.replace(/\/$/, '')}${entry.path}?appearance=${isDark ? 'dark' : 'light'}`;
}
