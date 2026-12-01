// A late response must never replace a more recent login. Failed local installs
// revoke the newly issued bearer rather than leaving an unused session behind.
export async function acceptDeviceSession(data, expected, { bind, save, revoke }) {
  try {
    if (typeof data?.token !== 'string' || !data.token.trim()) throw new Error('Invalid sign-in response.');
    if (data.token.startsWith('d2l_') && (!Number.isInteger(data.account_id) || data.account_id <= 0)) {
      throw new Error('Invalid account in sign-in response.');
    }
    if (expected?.token) await bind(expected.token, data.account_id);
    await bind(data.token, data.account_id);
    const result = await save(data.token, expected);
    if (!result) await revoke(data.token);
    return Boolean(result);
  } catch (error) {
    if (typeof data?.token === 'string') await revoke(data.token);
    throw error;
  }
}
