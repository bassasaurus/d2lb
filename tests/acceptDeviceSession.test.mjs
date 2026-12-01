import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptDeviceSession } from '../app/auth/acceptDeviceSession.mjs';

test('old offline account data is bound before the replacement credential is published', async () => {
  const events = [];
  const expected = { token: 'old', version: 1 };
  const result = await acceptDeviceSession({ token: 'new', account_id: 42 }, expected, {
    bind: async (token, account) => events.push(['bind', token, account]),
    save: async (token, original) => { events.push(['save', token, original.version]); return true; },
    revoke: () => assert.fail('accepted session must remain valid'),
  });
  assert.equal(result, true);
  assert.deepEqual(events, [['bind', 'old', 42], ['bind', 'new', 42], ['save', 'new', 1]]);
});

test('failed storage or superseded login queues revocation of only the unused bearer', async () => {
  for (const failed of [false, true]) {
    const revoked = [];
    const task = acceptDeviceSession({ token: 'unused', account_id: 42 }, { token: 'old', version: 1 }, {
      bind: async () => {}, save: async () => { if (failed) throw new Error('Storage failed'); return false; },
      revoke: async token => revoked.push(token),
    });
    if (failed) await assert.rejects(task, /Storage failed/);
    else assert.equal(await task, false);
    assert.deepEqual(revoked, ['unused']);
  }
});
