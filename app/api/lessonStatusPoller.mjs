// Polling is UI lifecycle management, never signature/expiration business logic.
export function validateLessonStatuses(data, ids) {
  if (data?.schema_version !== 1 || !Array.isArray(data.flights)) throw new Error('Invalid lesson status response.');
  const allowed = new Set(ids), seen = new Set();
  for (const row of data.flights) {
    if (!row || !allowed.has(row.id) || seen.has(row.id)
      || !Number.isSafeInteger(row.logbook_number) || row.logbook_number < 1
      || typeof row.has_signed_lesson !== 'boolean' || typeof row.lesson_signature_pending !== 'boolean') {
      throw new Error('Invalid lesson status response.');
    }
    seen.add(row.id);
  }
  return data.flights;
}

export function createLessonStatusPoller({ read, fetch, apply, isActive, canRequest,
  onChange = () => {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let disposed = false, running = null, timer, delay = 5000, unavailable = false;
  const current = () => !disposed && isActive();
  function refresh() {
    if (disposed || unavailable) return Promise.resolve();
    if (running) return running;
    clearTimer(timer);
    running = (async () => {
      try {
        if (!current() || !await canRequest() || !current()) return;
        const context = await read();
        if (!context.ids.length || !current()) return;
        const data = await fetch(context);
        if (!current() || !await context.isCurrent()) return;
        const rows = validateLessonStatuses(data, context.ids);
        const changed = await apply(context, rows);
        delay = 5000;
        if (changed && current() && await context.isCurrent()) await onChange(context);
      } catch (error) {
        // Older deployments may lack this endpoint. Keep their cached state.
        if ([404,405].includes(error.response?.status)) unavailable = true;
        delay = Math.min(60000, delay * 2);
      }
    })().finally(() => {
      running = null;
      if (!disposed && !unavailable) timer = setTimer(refresh, delay);
    });
    return running;
  }
  return { refresh, dispose() { disposed = true; clearTimer(timer); } };
}
