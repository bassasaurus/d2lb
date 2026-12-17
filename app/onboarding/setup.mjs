export const SETUP_CHOICES = Object.freeze([
  { key: 'fresh', title: 'Start Fresh', text: 'Add your aircraft, set optional defaults, and log your first flight.' },
  { key: 'import', title: 'Import a Logbook', text: 'Import your existing logbook from a computer.' },
  { key: 'balances', title: 'Previous Aircraft Totals', text: 'Bring forward totals from your earlier records.' },
  { key: 'instructor', title: 'Instructor Tools', text: 'Set up your instructor details and sign training records.' },
]);
export const IMPORT_INSTRUCTIONS = 'Sign in to direct2logbook.com from a computer using the same account to import your logbook. Your records will sync to this app.';
export const WEBSITE = 'https://direct2logbook.com';
export function setupDestination(kind) {
  if (kind === 'aircraft') return ['MainDrawer', { screen: 'Aircraft', params: { screen: 'AircraftForm' } }];
  if (kind === 'registration') return ['MainDrawer', { screen: 'Aircraft', params: { screen: 'AircraftTailnumberCreate' } }];
  if (kind === 'flight') return ['MainDrawer', { screen: 'Logbook', params: { screen: 'FlightCreate' } }];
  if (kind === 'training') return ['MainDrawer', { screen: 'Instructor Records' }];
  return ['MainDrawer', { screen: 'Settings' }];
}
// Pin requests to their account. Never display a late response under another login.
export function createSetupClient({ transport, scope, token, cache }) {
  async function request(action, show = false) {
    const owner = await scope();
    const credential = await token();
    if (!owner || !credential || await scope() !== owner) throw new Error('Account changed. Please try again.');
    const key = show ? 'onboarding-guide' : 'onboarding';
    try {
      const response = action
        ? await transport.post('/api/mobile/onboarding/', action, { pinnedToken: credential })
        : await transport.get(`/api/mobile/onboarding/${show ? '?show=1' : ''}`, { pinnedToken: credential });
      if (await scope() !== owner) throw new Error('Account changed. Please try again.');
      await cache.set(owner, key, response.data);
      if (await scope() !== owner) throw new Error('Account changed. Please try again.');
      return { data: response.data, offline: false };
    } catch (error) {
      if (!action && await scope() === owner) {
        const data = await cache.get(owner, key);
        if (data && await scope() === owner) return { data, offline: true };
      }
      throw error;
    }
  }
  return { load: show => request(null, show), update: (action, show) => request(action, show) };
}
