// Django owns participant permissions. Mobile must isolate cached requests and
// survive interrupted delivery for every kind of instructor signing request.
import test from 'node:test';
import assert from 'node:assert/strict';
import {persistenceFixture, review, drawing} from './helpers/signingPersistence.mjs';
import {createTrainingListPoller} from '../app/training/trainingListPoller.mjs';

for (const kind of ['endorsement', 'flight lesson', 'ground lesson']) {
  test(`${kind}: account switch and lost response preserve one queued drawing`, async () => {
    const f = persistenceFixture();
    const instructor = f.store('instructor'), student = f.store('student');
    await instructor.cache(17, {...review, title: `TEST ONLY ${kind}`});
    await instructor.enqueue(17, drawing);
    assert.deepEqual(await student.list(), []);
    assert.equal(await student.review(17), null);
    let accepted, attempts = 0;
    await assert.rejects(instructor.drain(async (id, signature) => {
      attempts++;
      accepted = {id, signature};
      throw new Error('Response lost after server accepted signature');
    }), /Response lost/);
    // App restarts. Requeueing must not replace the original signature capture.
    const restarted = f.store('instructor');
    await restarted.enqueue(17, {...drawing, signed_at: 'later retry'});
    assert.equal((await restarted.list()).length, 1);
    await restarted.drain(async (id, signature) => {
      attempts++;
      assert.deepEqual({id, signature}, accepted);
      return {signed: true}; // Existing Django receipt, not a second signature.
    });
    assert.equal(attempts, 2);
    assert.deepEqual(await restarted.list(), []);
    assert.deepEqual(await student.list(), []);
  });
}

for (const scope of ['received', 'issued']) {
  for (const kind of ['endorsements', 'lessons', 'ground']) {
    const section = `${scope}_${kind}`;
    test(`${section}: pending then signed revisions refresh once each; account switch ignores response`, async () => {
      let revision = 'a', changes = 0, current = true, release;
      const poller = createTrainingListPoller({
        section,
        read: async () => ({current: async () => current}),
        fetchRevision: async () => ({schema_version: 1, section, revision: revision.repeat(64)}),
        onChange: async () => {changes++;},
        setTimer: () => 1, clearTimer: () => {},
      });
      try {
        await poller.refresh();
        await poller.refresh();
        assert.equal(changes, 1);
        revision = 'b'; // Request received.
        await poller.refresh();
        revision = 'c'; // Instructor signed.
        await poller.refresh();
        await poller.refresh();
        assert.equal(changes, 3);
      } finally {poller.dispose();}
      const switched = createTrainingListPoller({
        section, read: async () => ({current: async () => current}),
        fetchRevision: () => new Promise(resolve => {release = resolve;}),
        onChange: async () => {changes++;}, setTimer: () => 1, clearTimer: () => {},
      });
      try {
        const pending = switched.refresh();
        await new Promise(resolve => setImmediate(resolve));
        current = false;
        release({schema_version: 1, section, revision: 'd'.repeat(64)});
        await pending;
        assert.equal(changes, 3);
      } finally {switched.dispose();}
    });
  }
}
