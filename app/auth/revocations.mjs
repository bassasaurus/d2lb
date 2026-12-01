// Credentials awaiting revocation stay in OS-backed secure storage, never AsyncStorage.
export function createRevocations({ secure, send, key = 'session-revocations' }) {
  let serial = Promise.resolve();
  let flushing;
  const lock = work => {
    const result = serial.then(work);
    serial = result.catch(() => {});
    return result;
  };
  async function read() {
    const raw = await secure.get(key);
    return raw ? JSON.parse(raw) : [];
  }
  async function write(rows) {
    if (rows.length) await secure.set(key, JSON.stringify(rows));
    else await secure.remove(key);
  }
  return {
    enqueue(origin, token) {
      if (!token) return Promise.resolve();
      return lock(async () => {
        const rows = await read();
        if (!rows.some(row => row.origin === origin && row.token === token)) {
          rows.push({ origin, token });
          await write(rows);
        }
      });
    },
    flush() {
      if (flushing) return flushing;
      flushing = (async () => {
        while (true) {
          const item = await lock(async () => (await read())[0]);
          if (!item) return true;
          let confirmed = false;
          try {
            const result = await send(item);
            confirmed = result.status === 204;
          } catch (error) {
            confirmed = error.response?.status === 401
              || (error.response?.status === 409 && error.response?.data?.code === 'device_session_required');
          }
          if (!confirmed) return false;
          await lock(async () => write((await read()).filter(row => row.token !== item.token || row.origin !== item.origin)));
        }
      })().finally(() => { flushing = undefined; });
      return flushing;
    },
  };
}
