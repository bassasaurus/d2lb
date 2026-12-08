import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFlightStore } from '../app/storage/flightStore.mjs';

import { adapter } from './helpers/sqlite.mjs';

const flight = { date: '11/04/2026', route: 'IAH-LAS', duration: '3.0', approaches: [] };

test('version-4 flight payload upgrade preserves queued operations and full-duration role selections', async () => {
  const db=new DatabaseSync(':memory:');
  const old=await createFlightStore(adapter(db));
  await old.save('account-a','legacy',{...flight,pilot_in_command:true});
  const operation=await old.nextOperation('account-a','unchanged-request');
  db.exec('PRAGMA user_version=4');
  const upgraded=await createFlightStore(adapter(db));
  assert.equal((await upgraded.list('account-a'))[0].pilot_in_command,true);
  assert.equal((await upgraded.list('account-a'))[0].duration,'3.0');
  assert.equal(Object.hasOwn((await upgraded.list('account-a'))[0], 'pilot_in_command_hours'),false);
  assert.equal((await upgraded.list('account-a'))[0].night_landings_full_stop,null);
  assert.equal((await upgraded.nextOperation('account-a','must-not-change')).request,operation.request);
  db.close();
});

test('pending flight survives database close and reopen with its stable ID', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'd2lb-sqlite-'));
  try {
    let db = new DatabaseSync(join(directory, 'logbook.db'));
    let store = await createFlightStore(adapter(db));
    await store.save('account-a', 'uuid-one', flight);
    db.close();
    db = new DatabaseSync(join(directory, 'logbook.db'));
    store = await createFlightStore(adapter(db));
    assert.equal((await store.list('account-a'))[0].local_id, 'uuid-one');
    assert.equal(await store.pendingCount('account-a'), 1);
    db.close();
  } finally { rmSync(directory, { recursive: true }); }
});

test('download refresh preserves local edits and deletion tombstones', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.cacheSnapshot('a', [{ ...flight, id: 1 }, { ...flight, id: 2 }]);
  await store.save('a', 'server:1', { ...flight, id: 1, remarks: 'local edit' });
  await store.remove('a', 'server:2');
  await store.cacheSnapshot('a', [{ ...flight, id: 1, remarks: 'server edit' }, { ...flight, id: 2 }]);
  const rows = await store.list('a');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].remarks, 'local edit');
  assert.equal(await store.pendingCount('a'), 2);
  db.close();
});

test('invalid download preserves cached records; references and flights are account-isolated', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.cacheSnapshot('a', [{ ...flight, id: 1 }]);
  await assert.rejects(store.cacheSnapshot('a', [{ route: 'invalid' }]));
  assert.equal((await store.list('a')).length, 1);
  assert.deepEqual(await store.list('b'), []);
  await store.cacheReference('a', 'tailnumbers', [{ registration: 'N1234' }]);
  assert.deepEqual(await store.reference('b', 'tailnumbers'), []);
  await assert.rejects(store.list(''));
  db.close();
});

test('failed snapshot transaction rolls back deletion of previous cache', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.cacheSnapshot('a', [{ ...flight, id: 1 }]);
  db.exec("CREATE TRIGGER fail_insert BEFORE INSERT ON mobile_flights WHEN NEW.local_id='server:2' BEGIN SELECT RAISE(ABORT,'disk error'); END;");
  await assert.rejects(store.cacheSnapshot('a', [{ ...flight, id: 2 }]));
  assert.equal((await store.list('a'))[0].id, 1);
  db.close();
});

test('editing a new local flight reuses its queue entry; deleting it cancels the pending create', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a', 'uuid-one', flight);
  await store.save('a', 'uuid-one', { ...flight, remarks: 'corrected' });
  assert.equal(await store.pendingCount('a'), 1);
  assert.equal((await store.list('a'))[0].remarks, 'corrected');
  await store.remove('a', 'uuid-one');
  assert.equal(await store.pendingCount('a'), 0);
  db.close();
});

test('newer database schemas are rejected without changing their version', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA user_version=7');
  await assert.rejects(createFlightStore(adapter(db)), /newer app/);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 7);
  db.close();
});

test('manual retry bypasses backoff for the current account and keeps review blocks', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  for (const [scope, blocked] of [['a', false], ['a:aircraft', true], ['b', false]]) {
    await store.save(scope, 'local-one', flight);
    const operation = await store.nextOperation(scope, `op-${scope}`, 100);
    await store.failOperation(scope, operation, 'Sync failed', blocked, 100);
  }
  await store.retryPendingOperations(['a', 'a:aircraft', 'a:tailnumbers']);
  assert.equal((await store.nextOperation('a', 'replacement', 101)).operation_id, 'op-a');
  assert.equal(await store.nextOperation('a:aircraft', 'replacement', 6000), undefined);
  assert.equal(await store.nextOperation('b', 'replacement', 101), undefined);
  db.close();
});

test('an unacknowledged operation is immutable across local edits and survives retries', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a', 'local-one', flight);
  const operation = await store.nextOperation('a', 'op-one', 100);
  await store.save('a', 'local-one', { ...flight, remarks: 'edited during upload' });
  await store.failOperation('a', operation, 'timeout', false, 100);
  assert.equal(await store.nextOperation('a', 'different-id', 101), undefined);
  const retry = await store.nextOperation('a', 'different-id', 6000);
  assert.equal(retry.operation_id, 'op-one');
  assert.equal(retry.request, operation.request);
  await store.acknowledge('a', retry, { operation_id: 'op-one', flight: { ...flight, id: 9, logbook_number: 37, revision: 'rev-one' } });
  const row = (await store.list('a'))[0];
  assert.equal(row.remarks, 'edited during upload');
  assert.equal(row.id, 9);
  assert.equal(row.logbook_number, 37);
  assert.equal(row.sync_state, 'pending_update');
  const update = await store.nextOperation('a', 'op-two', 7000);
  assert.equal(JSON.parse(update.request).action, 'update');
  assert.equal(JSON.parse(update.request).base_revision, 'rev-one');
  db.close();
});

test('deleting a create in flight waits for its acknowledgement then queues a server delete', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a', 'one', flight);
  const create = await store.nextOperation('a', 'op-one');
  await store.remove('a', 'one');
  assert.equal(await store.pendingCount('a'), 1);
  assert.deepEqual(await store.list('a'), []);
  await store.acknowledge('a', create, { operation_id: 'op-one', flight: { ...flight, id: 9, revision: 'rev' } });
  const deletion = await store.nextOperation('a', 'op-two');
  assert.equal(JSON.parse(deletion.request).action, 'delete');
  await store.acknowledge('a', deletion, { operation_id: 'op-two', deleted_id: 9 });
  assert.equal(await store.pendingCount('a'), 0);
  db.close();
});

test('invalid acknowledgement preserves the queue; stable account transition retains pending records', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('token-scope', 'one', flight);
  const operation = await store.nextOperation('token-scope', 'op-one');
  await assert.rejects(store.acknowledge('token-scope', operation, { operation_id: 'wrong' }));
  await store.moveScope('token-scope', 'account-scope');
  assert.equal(await store.pendingCount('account-scope'), 1);
  assert.equal(await store.pendingCount('token-scope'), 0);
  assert.equal((await store.nextOperation('account-scope', 'new-id')).operation_id, 'op-one');
  db.close();
});

test('queued operation survives closing the database after an uncertain upload', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'd2lb-retry-'));
  try {
    const filename = join(directory, 'logbook.db');
    let db = new DatabaseSync(filename);
    let store = await createFlightStore(adapter(db));
    await store.save('a', 'one', flight);
    const operation = await store.nextOperation('a', 'permanent-operation', 0);
    await store.failOperation('a', operation, 'response lost', false, 0);
    db.close();
    db = new DatabaseSync(filename);
    store = await createFlightStore(adapter(db));
    const retry = await store.nextOperation('a', 'must-not-replace-id', 6000);
    assert.equal(retry.operation_id, 'permanent-operation');
    assert.equal(retry.request, operation.request);
    db.close();
  } finally { rmSync(directory, { recursive: true }); }
});

test('aircraft cache and pending changes remain separate from flight snapshots', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('account:aircraft', 'aircraft-one', { aircraft_type: 'C172' });
  await store.cacheSnapshot('account', [{ ...flight, id: 1 }]);
  await store.cacheSnapshot('account:aircraft', [{ id: 2, aircraft_type: 'C182', revision: 'revision' }]);
  assert.equal((await store.list('account')).length, 1);
  assert.equal((await store.list('account:aircraft')).length, 2);
  assert.equal(await store.pendingCount('account:aircraft'), 1);
  assert.deepEqual(await store.list('another-account:aircraft'), []);
  db.close();
});

test('uncertain deletions cannot be cancelled, but rejected deletions can be restored', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.cacheSnapshot('account:aircraft', [{ id: 2, aircraft_type: 'C172', revision: 'revision' }]);
  await store.remove('account:aircraft', 'server:2');
  const operation = await store.nextOperation('account:aircraft', 'delete-operation', 0);
  await assert.rejects(store.cancelDeletion('account:aircraft', 'server:2'), /Reconnect/);
  assert.equal((await store.deletedRecords('account:aircraft')).length, 1);
  await store.failOperation('account:aircraft', operation, 'Aircraft is in use', true, 0);
  await store.cancelDeletion('account:aircraft', 'server:2');
  assert.equal((await store.deletedRecords('account:aircraft')).length, 0);
  assert.equal((await store.list('account:aircraft'))[0].aircraft_type, 'C172');
  db.close();
});

test('snapshot keeps an uploaded flight local key so its pending-to-synced card can animate', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a', 'new-flight-uuid', flight);
  const pending = (await store.list('a'))[0];
  const operation = await store.nextOperation('a', 'create-operation', 100);
  const server = { ...flight, id: 99, revision: 'saved' };
  await store.acknowledge('a', operation, { operation_id: 'create-operation', flight: server });
  await store.cacheSnapshot('a', [server]);
  const synced = (await store.list('a'))[0];
  assert.equal(pending.sync_state, 'pending_create');
  assert.equal(synced.sync_state, 'synced');
  assert.equal(synced.local_id, pending.local_id);
  await store.cacheSnapshot('a', [{ ...server, revision: 'updated', remarks: 'Website change' }]);
  assert.equal((await store.list('a'))[0].local_id, 'new-flight-uuid');
  assert.equal((await store.list('a'))[0].remarks, 'Website change');
  await store.cacheSnapshot('b', [server]);
  assert.equal((await store.list('b'))[0].local_id, 'server:99');
  db.close();
});

test('concurrent cache refresh and flight save keep both records', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = await createFlightStore(adapter(db));
    await Promise.all([
      store.cacheSnapshot('a', [{ ...flight, id: 1 }]),
      store.save('a', 'offline-flight', flight),
      store.cacheReference('a', 'tailnumbers', [{ registration: 'N123AB' }]),
    ]);
    const rows = await store.list('a');
    assert.deepEqual(new Set(rows.map(row => row.local_id)), new Set(['server:1', 'offline-flight']));
    assert.equal(await store.pendingCount('a'), 1);
    assert.deepEqual(await store.reference('a', 'tailnumbers'), [{ registration: 'N123AB' }]);
  } finally {
    db.close();
  }
});

test('switching to an existing account cache preserves old downloads and blocks unsynced edits', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = await createFlightStore(adapter(db));
    await store.cacheSnapshot('old-token', [{ ...flight, id: 1 }]);
    await store.cacheSnapshot('account', [{ ...flight, id: 2 }]);
    await store.moveScope('old-token', 'account');
    assert.deepEqual((await store.list('account')).map(row => row.id), [2]);
    assert.deepEqual((await store.list('old-token')).map(row => row.id), [1]);

    await store.save('old-token', 'unsynced', flight);
    await assert.rejects(store.moveScope('old-token', 'account'), /caches need review/);
    assert.equal(await store.pendingCount('old-token'), 1);
  } finally {
    db.close();
  }
});

test('exact full-stop count survives offline storage and sync without deriving it from total landings', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a', 'mixed', {...flight, landings_night:3, night_full_stop_count:1});
  const reopened = await createFlightStore(adapter(db));
  assert.equal((await reopened.list('a'))[0].night_full_stop_count,1);
  const request = JSON.parse((await reopened.nextOperation('a','mixed-operation')).request);
  assert.equal(request.data.landings_night,3);
  assert.equal(request.data.night_full_stop_count,1);
  db.close();
});

test('legacy full-stop flag remains unknown rather than becoming an inferred count', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a','legacy',{...flight,landings_night:3,night_landings_full_stop:true});
  const before = await store.nextOperation('a','immutable-legacy');
  db.exec('PRAGMA user_version=5');
  const migrated = await createFlightStore(adapter(db));
  assert.equal((await migrated.list('a'))[0].night_full_stop_count,null);
  assert.equal((await migrated.nextOperation('a','do-not-replace')).request,before.request);
  db.close();
});

test('automatic work excludes conflicts but preserves review counts and retry backoff', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.save('a', 'review', flight);
  const conflict = await store.nextOperation('a', 'conflict-op', 0);
  await store.failOperation('a', conflict, 'Review this record', true, 0);
  assert.equal(await store.pendingCount('a'), 1);
  assert.equal(await store.retryableCount('a', 100000), 0);
  await store.save('a', 'network', flight);
  assert.equal(await store.retryableCount('a', 0), 1);
  const retry = await store.nextOperation('a', 'network-op', 0);
  await store.failOperation('a', retry, 'Offline', false, 0);
  assert.equal(await store.retryableCount('a', 4999), 0);
  assert.equal(await store.retryableCount('a', 5000), 1);
  // Correcting a reviewed row restores automatic work.
  await store.save('a', 'review', { ...flight, remarks: 'Corrected' });
  assert.equal(await store.retryableCount('a', 0), 1);
  db.close();
});


test('refresh updates server index and lesson lock without replacing local identities', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  await store.cacheSnapshot('a', [{...flight,id:109,logbook_number:3,has_signed_lesson:false}]);
  await store.cacheSnapshot('a', [{...flight,id:109,logbook_number:3,has_signed_lesson:true}]);
  const [row] = await store.list('a');
  assert.equal(row.local_id,'server:109');
  assert.equal(row.logbook_number,3);
  assert.equal(row.has_signed_lesson,true);
  await store.cacheSnapshot('a', [{...flight,id:109,logbook_number:3,has_signed_lesson:false}]);
  assert.equal((await store.list('a'))[0].has_signed_lesson,false);
  db.close();
});


test('lesson-status refresh preserves offline edits, operations and account isolation', async () => {
  const db = new DatabaseSync(':memory:');
  const store = await createFlightStore(adapter(db));
  const original = {...flight,id:109,revision:'old',logbook_number:3,has_signed_lesson:false,lesson_signature_pending:false};
  await store.cacheSnapshot('a',[original]);
  await store.cacheSnapshot('b',[original]);
  await store.save('a','server:109',{...original,remarks:'offline edit'});
  const operation = await store.nextOperation('a','unchanged-operation');
  assert.equal(await store.applyLessonStatuses('a',[{id:109,logbook_number:3,has_signed_lesson:false,lesson_signature_pending:true,remarks:'untrusted overwrite'}]),1);
  let [row] = await store.list('a');
  assert.equal(row.remarks,'offline edit');
  assert.equal(row.revision,'old');
  assert.equal(row.sync_state,'pending_update');
  assert.equal(row.lesson_signature_pending,true);
  assert.equal((await store.nextOperation('a','new-operation')).request,operation.request);
  assert.equal((await store.list('b'))[0].lesson_signature_pending,false);
  assert.equal(await store.applyLessonStatuses('a',[{id:109,logbook_number:3,has_signed_lesson:true,lesson_signature_pending:false}]),1);
  [row] = await store.list('a');
  assert.equal(row.has_signed_lesson,true);
  assert.equal(row.lesson_signature_pending,false);
  assert.equal(await store.applyLessonStatuses('a',[{id:109,logbook_number:3,has_signed_lesson:true,lesson_signature_pending:false}]),0);
  assert.equal(await store.applyLessonStatuses('a',[{id:999,logbook_number:9,has_signed_lesson:false,lesson_signature_pending:false}]),0);
  db.close();
});


test('same-day records follow web order regardless of download or SQLite insertion order',async()=>{
  const db=new DatabaseSync(':memory:');const store=await createFlightStore(adapter(db));
  const first={...flight,id:14854,logbook_number:3229,date:'12/01/2026'};
  const second={...flight,id:14853,logbook_number:3230,date:'12/01/2026'};
  const older={...flight,id:14855,logbook_number:3231,date:'11/30/2026'};
  for(const downloaded of [[first,second,older],[older,second,first]]){
    await store.cacheSnapshot('a',downloaded);
    assert.deepEqual((await store.list('a')).map(row=>row.logbook_number),[3230,3229,3231]);
  }
  await store.save('a','new-offline',{...flight,date:'12/01/2026'});
  assert.equal((await store.list('a'))[0].local_id,'new-offline');
  const operation=await store.nextOperation('a','same-day-upload');
  await store.acknowledge('a',operation,{operation_id:operation.operation_id,
    flight:{...flight,id:14850,logbook_number:3232,date:'12/01/2026',revision:'same-day-ack'}});
  assert.deepEqual((await store.list('a')).map(row=>row.logbook_number),[3232,3230,3229,3231]);
  db.close();
});

test('lesson conversion refreshes synced roles but never overwrites queued role edits', async()=>{
  const db=new DatabaseSync(':memory:');const store=await createFlightStore(adapter(db));
  const original={...flight,id:109,dual:false,second_in_command:true,solo:false,instructor:false};
  await store.cacheSnapshot('a',[original]);
  const status={id:109,dual:true,second_in_command:false,solo:false,instructor:false,lesson_required:true};
  await store.applyLessonStatuses('a',[status]);
  let [row]=await store.list('a');
  assert.equal(row.dual,true);assert.equal(row.second_in_command,false);assert.equal(row.lesson_required,true);
  await store.save('a','server:109',{...row,dual:false,second_in_command:true});
  await store.applyLessonStatuses('a',[status]);
  [row]=await store.list('a');
  assert.equal(row.dual,false);assert.equal(row.second_in_command,true);assert.equal(row.sync_state,'pending_update');
  db.close();
});


test('opening a historical progress flight preserves the cache and makes Delete durable', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = await createFlightStore(adapter(db));
    await store.cacheSnapshot('a', [{...flight,id:1}]);
    await store.save('a','draft',flight);
    await store.cacheFlight('a',{...flight,id:3,revision:1});
    assert.equal((await store.list('a')).length,3);
    assert.equal((await store.list('a')).find(row=>row.id===3).sync_state,'synced');
    await store.remove('a','server:3');
    assert.equal((await store.deletedRecords('a'))[0].id,3);
    assert.equal((await store.list('a')).some(row=>row.id===1),true);
    assert.equal((await store.list('a')).some(row=>row.local_id==='draft'),true);
  } finally { db.close(); }
});

test('individual flight refresh retains offline edits, stable local identity and retry requests', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = await createFlightStore(adapter(db));
    await store.save('a','original-uuid',{...flight,id:7,revision:1,remarks:'Local edit'});
    const operation = await store.nextOperation('a','unchanged-request');
    await store.cacheFlight('a',{...flight,id:7,revision:2,remarks:'Server edit'});
    const rows=await store.list('a');
    assert.equal(rows.length,1);
    assert.equal(rows[0].local_id,'original-uuid');
    assert.equal(rows[0].remarks,'Local edit');
    assert.equal(rows[0].revision,1);
    assert.equal((await store.nextOperation('a','different-request')).request,operation.request);
    await store.cacheFlight('b',{...flight,id:7,remarks:'Other account'});
    assert.equal((await store.list('a'))[0].remarks,'Local edit');
  } finally { db.close(); }
});

test('individual flight refresh rejects invalid IDs and does not resurrect queued deletions', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = await createFlightStore(adapter(db));
    await store.cacheFlight('a',{...flight,id:9});
    await store.remove('a','server:9');
    await assert.rejects(store.cacheFlight('a',{...flight,id:9}),/pending deletion/);
    await assert.rejects(store.cacheFlight('a',{...flight,id:0}),/Invalid flight/);
    assert.equal((await store.list('a')).length,0);
    assert.equal((await store.deletedRecords('a')).length,1);
  } finally { db.close(); }
});


test('deleting an open historical flight survives a recent-window cache refresh', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = await createFlightStore(adapter(db));
    const historical={...flight,id:20,revision:4};
    await store.cacheFlight('a',historical);
    await store.cacheSnapshot('a',[{...flight,id:99}]);
    assert.equal((await store.list('a')).some(row=>row.id===20),false);
    await store.remove('a','server:20',{...historical,local_id:'server:20',sync_state:'synced'});
    const operation=await store.nextOperation('a','delete-historical');
    const request=JSON.parse(operation.request);
    assert.equal(request.action,'delete');
    assert.equal(request.flight_id,20);
    assert.equal(request.base_revision,4);
    assert.equal((await store.list('a'))[0].id,99);
  } finally { db.close(); }
});
