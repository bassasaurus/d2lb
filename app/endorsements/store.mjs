// Capture records are encrypted by the supplied account-bound storage adapter.
export function createEndorsementStore(storage, seal, open) {
  let writing = Promise.resolve();
  const prefix = scope => `endorsement:${scope}:`;
  const key = (scope, id) => prefix(scope) + id;
  const write = action => {
    const next = writing.catch(() => {}).then(action);
    writing = next;
    return next;
  };
  async function read(scope, id) {
    const value = await storage.getItem(key(scope, id));
    return value ? open(scope, value) : null;
  }
  async function put(scope, row) {
    await storage.setItem(key(scope, row.request.submission_id), await seal(scope, row));
  }
  const store = {
    async list(scope) {
      await writing.catch(() => {});
      const keys = (await storage.getAllKeys()).filter(item => item.startsWith(prefix(scope)));
      const rows = await Promise.all(keys.map(async item => open(scope, await storage.getItem(item))));
      return rows.sort((a, b) => b.request.signed_at.localeCompare(a.request.signed_at));
    },
    save(scope, flight, request) {
      return write(async () => {
        if (await read(scope, request.submission_id)) throw new Error('This endorsement is already saved.');
        const row = {
          request,
          flight_local_id: flight.local_id || `server:${flight.id}`,
          flight_id: flight.id || null,
          state: 'pending',
          server: null,
          error: null
        };
        await put(scope, row);
        return row;
      });
    },
    acknowledge(scope, id, server) {
      return write(async () => {
        const row = await read(scope, id);
        if (!row || server.submission_id !== id || !Number.isInteger(server.id) || !/^[a-f0-9]{64}$/.test(server.fingerprint)) throw new Error('Invalid endorsement acknowledgement.');
        await put(scope, {
          ...row,
          state: 'synced',
          server,
          error: null
        });
      });
    },
    fail(scope, id, error, blocked = false) {
      return write(async () => {
        const row = await read(scope, id);
        if (row) await put(scope, {
          ...row,
          error,
          state: blocked ? 'needs_review' : row.state
        });
      });
    },
    cache(scope, flight, server) {
      return write(async () => {
        for (const item of server) {
          if (!Number.isInteger(item.id) || typeof item.submission_id !== 'string' || !/^[a-f0-9]{64}$/.test(item.fingerprint) || item.flight_index !== flight.id) throw new Error('Invalid endorsement snapshot.');
          const existing = await read(scope, item.submission_id);
          if (existing && existing.state !== 'synced') continue;
          await put(scope, {
            request: existing?.request || {
              submission_id: item.submission_id,
              signed_at: item.signed_at
            },
            flight_local_id: flight.local_id || `server:${flight.id}`,
            flight_id: flight.id,
            state: 'synced',
            server: item,
            error: null
          });
        }
      });
    },
    async moveScope(from, to) {
      if (from === to) return;
      const rows = await store.list(from);
      await write(async () => {
        for (const row of rows) {
          if (!(await read(to, row.request.submission_id))) await put(to, row);
          await storage.removeItem(key(from, row.request.submission_id));
        }
      });
    }
  };
  return store;
}
export async function drainEndorsements({
  store,
  scope,
  flights,
  isCurrent,
  send,
  onSynced = () => {}
}) {
  for (const row of await store.list(scope)) {
    if (row.state !== 'pending') continue;
    if (!(await isCurrent())) throw new Error('Account changed during sync.');
    const flight = flights.find(item => item.local_id === row.flight_local_id || !item.local_id && item.id === row.flight_id);
    if (!flight?.id || flight.sync_state !== 'synced') continue;
    try {
      const response = await send(flight.id, row.request);
      if (!(await isCurrent())) throw new Error('Account changed during sync.');
      await store.acknowledge(scope, row.request.submission_id, response.endorsement);
      await onSynced();
    } catch (error) {
      if (!(await isCurrent())) throw error;
      const blocked = [400, 409].includes(error.response?.status);
      await store.fail(scope, row.request.submission_id, blocked ? 'Details need review. Keep this signed copy and create a corrected endorsement.' : 'Saved. Will sync when connected.', blocked);
      if (!blocked) throw error;
    }
  }
}
