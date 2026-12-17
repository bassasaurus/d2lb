export const socialCanceled = error => ['ERR_REQUEST_CANCELED', 'CANCELED', 'SIGN_IN_CANCELLED', 'SIGN_IN_CANCELED'].includes(error?.code);
export function socialError(error) {
  if (error?.code === 'PROVIDER_TIMEOUT') return 'Sign-in timed out. Please try again.';
  if (error?.response?.data?.code === 'account_exists') return 'An account already uses this email. Sign in with your existing method, then connect this provider on the website.';
  if (error?.response?.status === 429) return 'Too many attempts. Please wait before trying again.';
  if (error?.response?.status === 503) return 'This sign-in option is not configured yet. Please use email sign-in.';
  if (!error?.response && error?.request) return 'Cannot reach the server. Check your connection and try again.';
  return 'Sign-in could not be completed. Please start again.';
}
export function createSocialFlow({ api, native, session, device, accept, onProviderWaiting = () => {}, providerTimeoutMs = 240000 }) {
  let pending = null;
  let working = false;
  let cancelProvider = null;
  async function authenticate(challenge) {
    let timer;
    onProviderWaiting(true);
    try {
      // Native account-add/cancel activities do not always return a callback.
      // Bound the wait below the server nonce lifetime and ignore late proofs.
      return await Promise.race([
        Promise.resolve().then(() => native.authenticate(challenge)),
        new Promise((resolve, reject) => {
          cancelProvider = () => reject(Object.assign(new Error('Sign-in canceled.'), { code: 'CANCELED' }));
          timer = setTimeout(() => reject(Object.assign(new Error('Sign-in timed out.'), { code: 'PROVIDER_TIMEOUT' })), providerTimeoutMs);
        }),
      ]);
    } finally {
      clearTimeout(timer); cancelProvider = null; onProviderWaiting(false);
    }
  }
  async function send(payload, expected) {
    const { data } = await api.post('/api/mobile/auth/provider/', { ...payload, device: device() }, { skipAuth: true });
    if (data.needs_signup) {
      pending = { payload, expected };
      return { signup: { email: data.email, first_name: data.first_name || payload.first_name || '', last_name: data.last_name || payload.last_name || '' } };
    }
    pending = null;
    const installed = await accept(data, expected);
    return { signedIn: installed !== false };
  }
  return {
    async start() {
      if (working) return null;
      working = true; pending = null;
      try {
        const expected = session.snapshot();
        const { data: challenge } = await api.post('/api/mobile/auth/challenge/', { provider: native.provider }, { skipAuth: true });
        const proof = await authenticate(challenge);
        return await send({ challenge_id: challenge.challenge_id, ...proof }, expected);
      } finally { working = false; }
    },
    async signup({ first_name, last_name, accept_terms }) {
      if (working || !pending) return null;
      if (!first_name?.trim() || !last_name?.trim() || accept_terms !== true) throw new Error('Complete your name and accept the Terms of Service.');
      working = true;
      try { return await send({ ...pending.payload, first_name: first_name.trim(), last_name: last_name.trim(), accept_terms: true }, pending.expected); }
      finally { working = false; }
    },
    cancel() { pending = null; cancelProvider?.(); },
  };
}
