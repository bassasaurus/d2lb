import test from 'node:test';
import assert from 'node:assert/strict';
import { createRevocations } from '../app/auth/revocations.mjs';

function fixture(send) {
  let value;
  const secure = { get: async () => value, set: async (key, data) => { value = data; }, remove: async () => { value = null; } };
  return { queue: createRevocations({ secure, send }), read: () => value };
}

test('offline revocation survives retry and keeps the original account and origin', async () => {
  let online = false;
  const sent = [];
  const { queue, read } = fixture(async item => {
    sent.push(item);
    if (!online) throw new Error('Offline');
    return { status: 204 };
  });
  await queue.enqueue('https://one.example', 'old-token');
  assert.equal(await queue.flush(), false);
  assert.ok(read());
  await queue.enqueue('https://two.example', 'other-token');
  online = true;
  assert.equal(await queue.flush(), true);
  assert.equal(read(), null);
  assert.deepEqual(sent, [{ origin: 'https://one.example', token: 'old-token' },
    { origin: 'https://one.example', token: 'old-token' }, { origin: 'https://two.example', token: 'other-token' }]);
});

test('duplicate logout and simultaneous flush never lose or repeat queued credentials', async () => {
  let calls = 0;
  const { queue } = fixture(async () => { calls++; return { status: 204 }; });
  await Promise.all([queue.enqueue('https://one.example', 'old'), queue.enqueue('https://one.example', 'old')]);
  await Promise.all([queue.flush(), queue.flush()]);
  assert.equal(calls, 1);
});

test('already invalid credentials are removed; server failures remain retryable', async () => {
  let status = 500;
  const { queue, read } = fixture(async () => { throw { response: { status } }; });
  await queue.enqueue('https://one.example', 'old');
  assert.equal(await queue.flush(), false);
  assert.ok(read());
  status = 401;
  assert.equal(await queue.flush(), true);
  assert.equal(read(), null);
});
