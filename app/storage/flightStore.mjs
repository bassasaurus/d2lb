import { flightLessonMetadata } from '../forms/flightIndex.mjs';
import { createReviewStore } from './reviewStore.mjs';
import { localChanges } from './localChanges.mjs';
import { flightListSnapshot } from './flightListSnapshot.mjs';

// Database-only repository: also exercised against real SQLite in Node tests.
export async function createFlightStore(db) {
  const version = await db.getFirstAsync('PRAGMA user_version');
  if (version.user_version > 6) throw new Error('This local database requires a newer app.');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS mobile_flights (
      scope TEXT NOT NULL, local_id TEXT NOT NULL, payload TEXT NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('synced','pending_create','pending_update','pending_delete')),
      PRIMARY KEY(scope, local_id)
    );
    CREATE TABLE IF NOT EXISTS mobile_reference (
      scope TEXT NOT NULL, name TEXT NOT NULL, payload TEXT NOT NULL,
      PRIMARY KEY(scope,name)
    );
    CREATE TABLE IF NOT EXISTS mobile_review_data (
      scope TEXT NOT NULL, local_id TEXT NOT NULL, server_payload TEXT,
      server_known INTEGER NOT NULL DEFAULT 0, response TEXT,
      PRIMARY KEY(scope,local_id)
    );
    CREATE TABLE IF NOT EXISTS mobile_review_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL,
      local_id TEXT NOT NULL, local_payload TEXT NOT NULL, server_payload TEXT,
      previous_state TEXT NOT NULL, resolution TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS mobile_operations (
      scope TEXT NOT NULL, local_id TEXT NOT NULL, operation_id TEXT NOT NULL,
      request TEXT NOT NULL, generation INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, retry_at INTEGER NOT NULL DEFAULT 0,
      blocked INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(scope,local_id), UNIQUE(scope,operation_id)
    );
  `);
  if (version.user_version < 2) {
    await db.withExclusiveTransactionAsync(async tx => {
      await tx.execAsync(`ALTER TABLE mobile_flights ADD COLUMN generation INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE mobile_flights ADD COLUMN sync_error TEXT;
        PRAGMA user_version = 2;`);
    });
  }
  if (version.user_version < 3) await db.execAsync('PRAGMA user_version = 3;');
  if (version.user_version < 4) {
    await db.withExclusiveTransactionAsync(async tx => {
      // One authoritative preference per account/namespace. Aircraft is_default
      // flags are downloaded snapshots; the queued preference overrides them.
      await tx.execAsync(`CREATE UNIQUE INDEX IF NOT EXISTS mobile_one_default_preference
        ON mobile_flights(scope) WHERE json_extract(payload, '$._default_preference') = 1;
        PRAGMA user_version = 4;`);
    });
  }
  if (version.user_version < 5) {
    await db.withExclusiveTransactionAsync(async tx => {
      for (const row of await tx.getAllAsync('SELECT scope,local_id,payload FROM mobile_flights')) {
        const old = JSON.parse(row.payload);
        if (!Object.hasOwn(old,'date')) continue;
        const next = {...old,night_landings_full_stop:old.night_landings_full_stop ?? null};
        await tx.runAsync('UPDATE mobile_flights SET payload=? WHERE scope=? AND local_id=?',JSON.stringify(next),row.scope,row.local_id);
      }
      // Queued operation requests remain immutable, preserving retry receipts.
      await tx.execAsync('PRAGMA user_version = 5;');
    });
  }
  if (version.user_version < 6) {
    await db.withExclusiveTransactionAsync(async tx => {
      for (const row of await tx.getAllAsync('SELECT scope,local_id,payload FROM mobile_flights')) {
        const old = JSON.parse(row.payload);
        if (!Object.hasOwn(old, 'date')) continue;
        // An old all-or-none flag cannot establish an exact qualifying count.
        const next = {...old, night_full_stop_count: old.night_full_stop_count ?? null};
        await tx.runAsync('UPDATE mobile_flights SET payload=? WHERE scope=? AND local_id=?', JSON.stringify(next), row.scope, row.local_id);
      }
      // Preserve already queued operation requests for idempotent retries.
      await tx.execAsync('PRAGMA user_version = 6;');
    });
  }
  // Expo opens a separate connection for exclusive transactions. Queue writes
  // across the store so a refresh cannot collide with another local write.
  let pendingWrite = Promise.resolve();
  let writeVersion = 0;
  const lists = new Map();
  const write = action => {
    writeVersion++;
    const result = pendingWrite.then(action).finally(() => { writeVersion++; });
    pendingWrite = result.catch(() => {});
    return result;
  };
  const writeTransaction = action => write(() => db.withExclusiveTransactionAsync(action));

  const requireScope = scope => {
    if (!scope) throw new Error('Sign in before accessing local flights.');
  };
  return {
    ...createReviewStore(db, requireScope, writeTransaction),
    async moveScope(from, to) {
      requireScope(from); requireScope(to);
      if (from === to) return;
      await writeTransaction(async tx => {
        const source = await tx.getFirstAsync('SELECT COUNT(*) AS count FROM mobile_flights WHERE scope=?', from);
        const target = await tx.getFirstAsync('SELECT COUNT(*) AS count FROM mobile_flights WHERE scope=?', to);
        if (source.count && target.count) {
          const pending = await tx.getFirstAsync(
            "SELECT 1 FROM mobile_flights WHERE scope=? AND state!='synced' LIMIT 1", from);
          const queued = await tx.getFirstAsync('SELECT 1 FROM mobile_operations WHERE scope=? LIMIT 1', from);
          if (pending || queued) throw new Error('Two local account caches need review before they can be combined.');
          // The account cache takes precedence over an older downloaded copy.
        }
        if (!target.count) {
          for (const table of ['mobile_flights', 'mobile_operations', 'mobile_review_data']) {
            await tx.runAsync(`UPDATE ${table} SET scope=? WHERE scope=?`, to, from);
          }
          await tx.runAsync('DELETE FROM mobile_reference WHERE scope=?', to);
          await tx.runAsync('UPDATE mobile_reference SET scope=? WHERE scope=?', to, from);
        }
        await tx.runAsync('UPDATE mobile_review_history SET scope=? WHERE scope=?', to, from);
      });
    },
    async applyLessonStatuses(scope, statuses) {
      requireScope(scope);
      let changed = 0;
      await writeTransaction(async tx => {
        const rows = await tx.getAllAsync('SELECT local_id,payload,state FROM mobile_flights WHERE scope=?', scope);
        const byId = new Map(statuses.map(row => [row.id, row]));
        for (const row of rows) {
          const payload = JSON.parse(row.payload);
          const status = byId.get(payload.id);
          if (!status) continue;
          const patch = flightLessonMetadata(status);
          if (row.state === 'synced') {
            for (const field of ['dual', 'second_in_command', 'solo', 'instructor']) {
              if (typeof status[field] === 'boolean') patch[field] = status[field];
            }
          }
          if (Object.entries(patch).every(([key,value]) => payload[key] === value)) continue;
          // Merge server-owned metadata only. Queued edits, revisions, operation IDs,
          // generations, deletions and conflict-review data must remain untouched.
          await tx.runAsync('UPDATE mobile_flights SET payload=? WHERE scope=? AND local_id=?',
            JSON.stringify({...payload,...patch}), scope, row.local_id);
          changed += 1;
        }
      });
      return changed;
    },
    async nextOperation(scope, operationId, now = Date.now(), filter) {
      requireScope(scope);
      let operation;
      const selection = filter === 'aircraft-records' ? " AND local_id!='server:-1'"
        : filter === 'aircraft-default' ? " AND local_id='server:-1'" : '';
      const recordSelection = filter === 'aircraft-records' ? " AND f.local_id!='server:-1'"
        : filter === 'aircraft-default' ? " AND f.local_id='server:-1'" : '';
      await writeTransaction(async tx => {
        const existing = await tx.getFirstAsync(`SELECT * FROM mobile_operations WHERE scope=? AND blocked=0 AND retry_at<=?${selection} ORDER BY rowid LIMIT 1`, scope, now);
        if (existing) { operation = existing; return; }
        const row = await tx.getFirstAsync(`SELECT f.* FROM mobile_flights f WHERE f.scope=? AND f.state!='synced' AND f.sync_error IS NULL
          AND NOT EXISTS(SELECT 1 FROM mobile_operations o WHERE o.scope=f.scope AND o.local_id=f.local_id)${recordSelection}
          ORDER BY f.rowid LIMIT 1`, scope);
        if (!row) return;
        const payload = JSON.parse(row.payload);
        const action = row.state === 'pending_create' ? 'create' : row.state === 'pending_update' ? 'update' : 'delete';
        const request = { operation_id: operationId, action };
        if (action === 'create') {
          request.review_duplicates = true;
          if (payload._duplicate_review_token) request.duplicate_review_token = payload._duplicate_review_token;
        }
        if (action !== 'create') {
          if (!payload.id || !payload.revision) {
            await tx.runAsync('UPDATE mobile_flights SET sync_error=? WHERE scope=? AND local_id=?', 'This older local edit needs review before upload.', scope, row.local_id);
            return;
          }
          request.flight_id = payload.id;
          request.base_revision = payload.revision;
        }
        if (action !== 'delete') {
          request.data = { ...payload };
          delete request.data._duplicate_review_token;
          for (const key of ['night_full_stop_count', 'landings_day', 'landings_night', 'night', 'instrument', 'simulated_instrument']) {
            if (request.data[key] === '') request.data[key] = null;
          }
        }
        await tx.runAsync('INSERT INTO mobile_operations(scope,local_id,operation_id,request,generation) VALUES(?,?,?,?,?)',
          scope, row.local_id, operationId, JSON.stringify(request), row.generation);
        operation = { scope, local_id: row.local_id, operation_id: operationId, request: JSON.stringify(request), generation: row.generation, attempts: 0 };
      });
      return operation;
    },
    async acknowledge(scope, operation, response) {
      requireScope(scope);
      if (response.operation_id !== operation.operation_id || (!response.flight && !response.deleted_id)) {
        throw new Error('Server acknowledgement did not match the pending operation.');
      }
      const request = JSON.parse(operation.request);
      if ((request.action === 'delete' && !response.deleted_id) || (request.action !== 'delete' && !response.flight)) {
        throw new Error('Acknowledgement action did not match the pending operation.');
      }
      if (response.flight && (!Number.isInteger(response.flight.id) || typeof response.flight.revision !== 'string'
          || (request.action !== 'create' && response.flight.id !== request.flight_id))) {
        throw new Error('Invalid flight acknowledgement.');
      }
      if (response.deleted_id && (request.action !== 'delete' || response.deleted_id !== request.flight_id)) {
        throw new Error('Invalid deletion acknowledgement.');
      }
      await writeTransaction(async tx => {
        const row = await tx.getFirstAsync('SELECT * FROM mobile_flights WHERE scope=? AND local_id=?', scope, operation.local_id);
        if (!row) throw new Error('Pending flight is missing.');
        if (response.deleted_id) {
          await tx.runAsync('DELETE FROM mobile_flights WHERE scope=? AND local_id=?', scope, operation.local_id);
        } else {
          const unchanged = row.generation === operation.generation;
          const payload = unchanged ? response.flight : { ...JSON.parse(row.payload), id: response.flight.id, revision: response.flight.revision,
            ...flightLessonMetadata(response.flight) };
          const state = unchanged ? 'synced' : row.state === 'pending_delete' ? 'pending_delete' : 'pending_update';
          await tx.runAsync('UPDATE mobile_flights SET payload=?,state=?,sync_error=NULL WHERE scope=? AND local_id=?',
            JSON.stringify(payload), state, scope, operation.local_id);
        }
        await tx.runAsync('DELETE FROM mobile_operations WHERE scope=? AND operation_id=?', scope, operation.operation_id);
      });
    },
    async failOperation(scope, operation, message, blocked, now = Date.now(), response = null) {
      const attempts = operation.attempts + 1;
      const delay = Math.min(300000, 5000 * 2 ** Math.min(attempts - 1, 6));
      await writeTransaction(async tx => {
        await tx.runAsync('UPDATE mobile_operations SET attempts=?,retry_at=?,blocked=? WHERE scope=? AND operation_id=?',
          attempts, now + delay, blocked ? 1 : 0, scope, operation.operation_id);
        await tx.runAsync('UPDATE mobile_flights SET sync_error=? WHERE scope=? AND local_id=?', message, scope, operation.local_id);
        if (blocked) {
          const server = response?.server_flight || response?.server_record;
          await tx.runAsync(`INSERT INTO mobile_review_data(scope,local_id,server_payload,server_known,response)
            VALUES(?,?,?,?,?) ON CONFLICT(scope,local_id) DO UPDATE SET
            server_payload=excluded.server_payload,server_known=excluded.server_known,response=excluded.response`,
          scope, operation.local_id, server ? JSON.stringify(server) : null, server ? 1 : 0, JSON.stringify(response));
        }
      });
    },
    async reference(scope, name) {
      requireScope(scope);
      const row = await db.getFirstAsync('SELECT payload FROM mobile_reference WHERE scope=? AND name=?', scope, name);
      return row ? JSON.parse(row.payload) : [];
    },
    async cacheReference(scope, name, rows) {
      requireScope(scope);
      if (!Array.isArray(rows)) throw new Error('Invalid reference response.');
      await write(() => db.runAsync(`INSERT INTO mobile_reference(scope,name,payload) VALUES(?,?,?)
        ON CONFLICT(scope,name) DO UPDATE SET payload=excluded.payload`, scope, name, JSON.stringify(rows)));
    },
    async list(scope) {
      requireScope(scope);
      for (;;) {
        await pendingWrite;
        const epoch = writeVersion;
        // Detect writes from Expo's other SQLite connection or another store.
        const version = (await db.getFirstAsync('PRAGMA data_version')).data_version;
        const previous = lists.get(scope);
        if (epoch === writeVersion && previous?.epoch === epoch && previous.version === version) return previous.snapshot.items;
        const rows = await db.getAllAsync(`SELECT f.*,COALESCE(o.blocked,0) AS needs_attention
          FROM mobile_flights f LEFT JOIN mobile_operations o ON o.scope=f.scope AND o.local_id=f.local_id
          WHERE f.scope=? AND f.state!='pending_delete' ORDER BY f.rowid DESC`, scope);
        const after = (await db.getFirstAsync('PRAGMA data_version')).data_version;
        if (epoch !== writeVersion || version !== after) continue;
        const snapshot = flightListSnapshot(rows, previous?.snapshot);
        lists.delete(scope);
        lists.set(scope,{epoch,version,snapshot});
        // Bound memory across account switches and reference namespaces.
        while (lists.size > 4) lists.delete(lists.keys().next().value);
        return snapshot.items;
      }
    },
    async deletedRecords(scope) {
      requireScope(scope);
      const rows = await db.getAllAsync("SELECT * FROM mobile_flights WHERE scope=? AND state='pending_delete'", scope);
      const blocked = new Set((await db.getAllAsync('SELECT local_id FROM mobile_operations WHERE scope=? AND blocked=1', scope)).map(row => row.local_id));
      return rows.map(row => ({ ...JSON.parse(row.payload), local_id: row.local_id, sync_state: row.state, sync_generation: row.generation, sync_error: row.sync_error, needs_attention: blocked.has(row.local_id) }));
    },
    async cancelDeletion(scope, localId) {
      requireScope(scope);
      await writeTransaction(async tx => {
        const operation = await tx.getFirstAsync('SELECT blocked FROM mobile_operations WHERE scope=? AND local_id=?', scope, localId);
        if (operation && !operation.blocked) throw new Error('Deletion has been attempted. Reconnect to confirm the result before changing it.');
        await tx.runAsync('DELETE FROM mobile_operations WHERE scope=? AND local_id=?', scope, localId);
        await tx.runAsync("UPDATE mobile_flights SET state='pending_update',sync_error=NULL,generation=generation+1 WHERE scope=? AND local_id=? AND state='pending_delete'", scope, localId);
      });
    },
    async errors(scope) {
      requireScope(scope);
      const rows = await db.getAllAsync('SELECT payload,sync_error FROM mobile_flights WHERE scope=? AND sync_error IS NOT NULL', scope);
      return rows.map(row => ({ route: JSON.parse(row.payload).route || JSON.parse(row.payload).registration || JSON.parse(row.payload).aircraft_type, message: row.sync_error }));
    },
    async pendingCount(scope) {
      requireScope(scope);
      return (await db.getFirstAsync("SELECT COUNT(*) AS count FROM mobile_flights WHERE scope=? AND state!='synced'", scope)).count;
    },
    async retryableCount(scope, now = Date.now()) {
      requireScope(scope);
      return (await db.getFirstAsync(`SELECT COUNT(*) AS count FROM mobile_flights f
        WHERE f.scope=? AND f.state!='synced' AND (
          EXISTS (SELECT 1 FROM mobile_operations o WHERE o.scope=f.scope AND o.local_id=f.local_id
                  AND o.blocked=0 AND o.retry_at<=?)
          OR (f.sync_error IS NULL AND NOT EXISTS (
            SELECT 1 FROM mobile_operations o WHERE o.scope=f.scope AND o.local_id=f.local_id)))`, scope, now)).count;
    },
    async retryPendingOperations(scopes) {
      for (const scope of scopes) requireScope(scope);
      const placeholders = scopes.map(() => '?').join(', ');
      await write(() => db.runAsync(`UPDATE mobile_operations SET retry_at=0 WHERE scope IN (${placeholders}) AND blocked=0`, ...scopes));
    },
    async save(scope, localId, flight, options = {}) {
      requireScope(scope);
      if (flight._default_preference && (flight._default_preference !== true || localId !== 'server:-1' || flight.id !== -1)) {
        throw new Error('Default aircraft must use the account preference record.');
      }
      let generation;
      // One durable row is both the local record and its outbox entry.
      const { local_id, sync_state, sync_error, needs_attention, sync_generation, ...payload } = flight;
      await writeTransaction(async tx => {
        const existing = await tx.getFirstAsync('SELECT payload,state FROM mobile_flights WHERE scope=? AND local_id=?', scope, localId);
        if (options.unattemptedCreateOnly) {
          const tails = await tx.getAllAsync('SELECT local_id,payload FROM mobile_flights WHERE scope=?', scope);
          if (tails.some(row => row.local_id !== localId && JSON.parse(row.payload).registration?.toUpperCase() === payload.registration?.toUpperCase())) {
            throw new Error('This registration already exists in your account.');
          }
          const operation = await tx.getFirstAsync('SELECT blocked FROM mobile_operations WHERE scope=? AND local_id=?', scope, localId);
          if (JSON.parse(existing?.payload || '{}').id || payload.id || (operation && !operation.blocked)) {
            throw new Error('This tailnumber may already be uploaded. Reconnect and confirm its result before editing it.');
          }
        }
        if (existing?.state === 'pending_delete') throw new Error('This flight is pending deletion.');
        if (existing) {
          const saved = JSON.parse(existing.payload);
          if (saved.id) payload.id = saved.id;
          if (saved.revision) payload.revision = saved.revision;
        }
        const state = payload.id ? 'pending_update' : 'pending_create';
        await tx.runAsync('DELETE FROM mobile_operations WHERE scope=? AND local_id=? AND blocked=1', scope, localId);
        await tx.runAsync(`INSERT INTO mobile_flights(scope,local_id,payload,state) VALUES(?,?,?,?)
          ON CONFLICT(scope,local_id) DO UPDATE SET payload=excluded.payload,state=excluded.state,
          generation=mobile_flights.generation+1,sync_error=NULL`, scope, localId, JSON.stringify(payload), state);
        generation = (await tx.getFirstAsync('SELECT generation FROM mobile_flights WHERE scope=? AND local_id=?', scope, localId)).generation;
      });
      localChanges.notify(scope);
      return generation;
    },
    async remove(scope, localId, fallback) {
      requireScope(scope);
      await writeTransaction(async tx => {
        const row = await tx.getFirstAsync('SELECT state FROM mobile_flights WHERE scope=? AND local_id=?', scope, localId);
        if (!row && Number.isSafeInteger(fallback?.id) && fallback.id > 0) {
          // The recent-window refresh can evict a historical detail record while
          // it is open. Preserve the user's explicit deletion as a durable outbox
          // operation instead of requiring that cache row to remain present.
          const {local_id,sync_state,sync_error,needs_attention,sync_generation,...payload}=fallback;
          await tx.runAsync("INSERT INTO mobile_flights(scope,local_id,payload,state) VALUES(?,?,?,'pending_delete')", scope, localId, JSON.stringify(payload));
          return;
        }
        if (!row) throw new Error('Flight not found on this device.');
        const operation = await tx.getFirstAsync('SELECT operation_id,blocked FROM mobile_operations WHERE scope=? AND local_id=?', scope, localId);
        if (operation?.blocked) {
          await tx.runAsync('DELETE FROM mobile_operations WHERE scope=? AND local_id=?', scope, localId);
        }
        if (row.state === 'pending_create' && (!operation || operation.blocked)) {
          await tx.runAsync('DELETE FROM mobile_flights WHERE scope=? AND local_id=?', scope, localId);
          await tx.runAsync('DELETE FROM mobile_review_data WHERE scope=? AND local_id=?', scope, localId);
        } else {
          await tx.runAsync("UPDATE mobile_flights SET state='pending_delete',generation=generation+1,sync_error=NULL WHERE scope=? AND local_id=?", scope, localId);
        }
      });
      localChanges.notify(scope);
    },
    // A progress link can open a historical flight outside the downloaded window.
    // Cache that one row without replacing the account snapshot or its outbox.
    async cacheFlight(scope, flight) {
      requireScope(scope);
      if (!Number.isSafeInteger(flight?.id) || flight.id <= 0) throw new Error('Invalid flight response.');
      let changed = false;
      await writeTransaction(async tx => {
        const existing = await tx.getFirstAsync("SELECT local_id,state FROM mobile_flights WHERE scope=? AND json_extract(payload,'$.id')=?", scope, flight.id);
        if (existing?.state === 'pending_delete') throw new Error('This flight is pending deletion on this device.');
        if (existing && existing.state !== 'synced') return;
        if (existing) {
          await tx.runAsync('UPDATE mobile_flights SET payload=? WHERE scope=? AND local_id=?', JSON.stringify(flight), scope, existing.local_id);
        } else {
          await tx.runAsync("INSERT INTO mobile_flights(scope,local_id,payload,state) VALUES(?,?,?,'synced')", scope, `server:${flight.id}`, JSON.stringify(flight));
        }
        changed = true;
      });
      if (changed) localChanges.notify(scope);
    },
    async cacheSnapshot(scope, flights) {
      requireScope(scope);
      if (!Array.isArray(flights) || flights.some(flight => !Number.isInteger(flight.id))) {
        throw new Error('Invalid flight response; local records were preserved.');
      }
      const defaults = flights.filter(row => row._default_preference);
      if (defaults.length > 1 || defaults.some(row => row._default_preference !== true || row.id !== -1)
          || (scope.endsWith(':aircraft') && flights.filter(row => !row._default_preference && row.is_default).length > 1)) {
        throw new Error('More than one default aircraft returned; saved records were preserved.');
      }
      await writeTransaction(async tx => {
        // Acknowledged creates keep their original local key so refreshes do not
        // remount cards (or invalidate record/draft navigation) after uploading.
        const before = await tx.getAllAsync('SELECT local_id,payload FROM mobile_flights WHERE scope=?', scope);
        const localKeys = new Map(before.map(row => [JSON.parse(row.payload).id, row.local_id]));
        await tx.runAsync("DELETE FROM mobile_flights WHERE scope=? AND state='synced'", scope);
        const existing = await tx.getAllAsync('SELECT local_id,payload,state FROM mobile_flights WHERE scope=?', scope);
        const retainedIds = new Set(existing.map(row => JSON.parse(row.payload).id));
        for (const flight of flights) {
          if (retainedIds.has(flight.id)) continue;
          await tx.runAsync(`INSERT INTO mobile_flights(scope,local_id,payload,state) VALUES(?,?,?,'synced')
            ON CONFLICT(scope,local_id) DO NOTHING`, scope, localKeys.get(flight.id) || `server:${flight.id}`, JSON.stringify(flight));
        }
      });
    },
  };
}
