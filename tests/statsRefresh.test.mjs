import test from 'node:test';
import assert from 'node:assert/strict';
import { statsRecordState, refreshStats } from '../app/stats/statsRefresh.mjs';
function fixture() {
  const data = { rows: [{ id: 1, local_id: 'server:1', revision: 'a', sync_state: 'synced' }], pending: 0, saves: [], synced: 0, fetched: 0 };
  const store = {
    list: async () => data.rows, deletedRecords: async () => [], pendingCount: async () => data.pending,
    cacheReference: async (...args) => data.saves.push(args),
  };
  const args = { store, scope: 'owner', referenceScopes: () => [], isCurrent: async () => true,
    validate: value => value, onPhase: () => {}, sync: async () => { data.synced++; return 'owner'; },
    fetchSnapshot: async () => { data.fetched++; return { totals: [] }; } };
  return { data, store, args };
}
test('unchanged records fetch API totals without unnecessarily draining queues', async () => {
  const { data, store, args } = fixture();
  args.cached = { records_fingerprint: (await statsRecordState(store, 'owner', () => [])).fingerprint };
  const result = await refreshStats(args);
  assert.equal(data.synced, 0);
  assert.equal(data.fetched, 1);
  assert.equal(result.pending, 0);
  assert.equal(data.saves.length, 1);
});
test('changed records sync before fetching totals; unresolved queue stays pending', async () => {
  const { data, args } = fixture();
  args.cached = { records_fingerprint: 'previous' };
  data.pending = 1;
  args.fetchSnapshot = async () => { assert.equal(data.synced, 1); return { totals: [] }; };
  const result = await refreshStats(args);
  assert.equal(result.pending, 1);
});
test('sync failure and account change preserve the last cached totals', async () => {
  const { data, args } = fixture();
  args.sync = async () => { throw new Error('Offline'); };
  await assert.rejects(refreshStats(args), /Offline/);
  assert.equal(data.saves.length, 0);
  args.isCurrent = async () => false;
  assert.equal(await refreshStats(args), null);
  assert.equal(data.saves.length, 0);
});
test('concurrent edits during download cannot mark old totals current', async () => {
  const { data, args } = fixture();
  args.fetchSnapshot = async () => { data.rows = [{ ...data.rows[0], revision: 'changed' }]; return { totals: [] }; };
  await assert.rejects(refreshStats(args), /Records changed/);
  assert.equal(data.saves.length, 0);
});
test('fingerprints ignore record order but detect changed revisions and deletions', async () => {
  const { data, store } = fixture();
  data.rows.push({ id: 2, revision: 'b' });
  const before = await statsRecordState(store, 'owner', () => []);
  data.rows.reverse();
  assert.equal((await statsRecordState(store, 'owner', () => [])).fingerprint, before.fingerprint);
  data.rows.pop();
  assert.notEqual((await statsRecordState(store, 'owner', () => [])).fingerprint, before.fingerprint);
});

test('summary rejection reports a safe diagnostic and preserves the previous cache', async () => {
  const { createMonitoring } = await import('../app/monitoring/core.mjs');
  const { safeEvent } = await import('../app/monitoring/policy.mjs');
  const { validateSummary } = await import('../app/stats/summary.mjs');
  const events = [];
  const monitor = createMonitoring({ enabled: true, sdk: { captureException(error, context) {
    events.push(safeEvent({ ...context, exception: { values: [{ type: 'Error', value: error.message }] } }));
  } } });
  const { data, args } = fixture();
  args.validate = validateSummary;
  args.fetchSnapshot = async () => ({ schema_version: 1, downloaded_at: '2026-12-04T12:00:00Z',
    totals: [], aircraft: [], simulator_program_totals: [{ program: '999', label: 'private student name' }] });
  args.reportFailure = monitor.report;
  await assert.rejects(refreshStats(args), /Invalid simulator program totals/);
  assert.equal(data.saves.length, 0);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].contexts.diagnostic, { resource: 'stats', phase: 'failed', action: 'sync' });
  assert.equal(events[0].tags.feature, 'stats');
  assert.equal(events[0].exception.values[0].value, 'Mobile totals refresh failed');
  assert.equal(JSON.stringify(events).includes('private'), false);
});

test('reporting failures do not mask the original totals failure', async () => {
  const { args, data } = fixture();
  const failure = new Error('Bad summary');
  args.fetchSnapshot = async () => { throw failure; };
  args.reportFailure = () => { throw new Error('Diagnostics unavailable'); };
  await assert.rejects(refreshStats(args), error => error === failure);
  assert.equal(data.saves.length, 0);
});

test('offline and cancelled totals refreshes do not generate Sentry errors', async () => {
  const { createMonitoring } = await import('../app/monitoring/core.mjs');
  const events = [];
  const monitor = createMonitoring({ enabled: true, sdk: { captureException: error => events.push(error) } });
  for (const failure of [new Error('Offline'), { code: 'ERR_CANCELED' }, { response: { status: 401 } }]) {
    const { args } = fixture();
    args.fetchSnapshot = async () => { throw failure; };
    args.reportFailure = monitor.report;
    await assert.rejects(refreshStats(args), error => error === failure);
  }
  assert.equal(events.length, 0);
});

test('a full Part 121 API summary replaces stale cached totals without changing server values', async () => {
  const { validateSummary } = await import('../app/stats/summary.mjs');
  const { data, args } = fixture();
  const snapshot = { schema_version: 1, downloaded_at: '2026-12-04T12:00:00Z',
    totals: [{ total: 'All', total_time: '123.4', second_in_command: '100.2' }],
    aircraft: [{ aircraft_type: 'B737', total_time: '100.2' }],
    simulator_program_totals: [{ program: '121', label: 'Part 121', total: '4.5',
      ffs: '4.5', ftd: '0.0', atd: '0.0', unclassified: '0.0' }] };
  args.cached = { records_fingerprint: 'outdated' };
  args.fetchSnapshot = async () => snapshot;
  args.validate = validateSummary;
  args.reportFailure = () => assert.fail('valid totals must not report an error');
  const result = await refreshStats(args);
  assert.deepEqual(result.snapshot.totals, snapshot.totals);
  assert.deepEqual(result.snapshot.aircraft, snapshot.aircraft);
  assert.deepEqual(result.snapshot.simulator_program_totals, snapshot.simulator_program_totals);
  assert.equal(result.pending, 0);
  assert.deepEqual(data.saves, [['owner', 'totals-stats', [result.snapshot]]]);
});
