// Coordinates execution only. Queue engines retain ownership of persistence,
// operation IDs, retries and server conflict handling.
export function createSyncCoordinator({context, stages, notify = () => {}}) {
  const running = new Map();
  const order = ['logbook', 'lessons', 'signatures'];
  return async function request({include = ['logbook'], retry = false} = {}) {
    const owner = await context();
    const check = async () => {
      if (!await owner.current()) throw new Error('Account changed during sync.');
    };
    await check();
    let job = running.get(owner.key);
    if (retry && job && !job.retry) {
      try { await job.promise; } catch { /* Explicit retry must survive a failed normal run. */ }
      await check();
      job = running.get(owner.key);
    }
    const requested = new Set(include);
    for (const name of requested) if (!order.includes(name)) throw new Error(`Unknown sync stage: ${name}`);
    if (job) {
      for (const name of requested) if (job.active !== name) job.pending.add(name);
      return job.promise;
    }
    job = {pending: requested, active: null, retry, promise: null};
    running.set(owner.key, job);
    // Defer execution until the shared promise has been installed.
    job.promise = Promise.resolve().then(async () => {
      let scope;
      notify('started');
      try {
        while (job.pending.size) {
          await check();
          const name = order.find(value => job.pending.has(value));
          job.pending.delete(name);
          job.active = name;
          const result = await stages[name](name === 'logbook' ? {retry: job.retry} : undefined);
          if (name === 'logbook') scope = result;
          job.active = null;
          await check();
        }
        running.delete(owner.key);
        notify('completed');
        return scope;
      } catch (error) {
        running.delete(owner.key);
        if (await owner.current()) notify('failed', error);
        throw error;
      }
    });
    return job.promise;
  };
}
