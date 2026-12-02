import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {adapter} from './helpers/sqlite.mjs';
import {createFlightStore} from '../app/storage/flightStore.mjs';
import {createDraftStore,draftKey} from '../app/drafts/draftStore.mjs';
import {persistenceFixture,review,drawing} from './helpers/signingPersistence.mjs';

const flight={date:'11/04/2026',route:'IAH-LAS',duration:'3.0',pilot_in_command:true,approaches:[]};
// Version-4 on-disk schema, not a current database relabeled as old.
function legacy(filename){
  const db=new DatabaseSync(filename);
  db.exec(`CREATE TABLE mobile_flights(scope TEXT NOT NULL,local_id TEXT NOT NULL,payload TEXT NOT NULL,
    state TEXT NOT NULL,generation INTEGER NOT NULL DEFAULT 0,sync_error TEXT,PRIMARY KEY(scope,local_id));
    CREATE TABLE mobile_operations(scope TEXT NOT NULL,local_id TEXT NOT NULL,operation_id TEXT NOT NULL,
    request TEXT NOT NULL,generation INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,retry_at INTEGER NOT NULL DEFAULT 0,
    blocked INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(scope,local_id),UNIQUE(scope,operation_id)); PRAGMA user_version=4;`);
  for(const [id,state,payload,blocked] of [
    ['new','pending_create',flight,0],
    ['update','pending_update',{...flight,id:9,revision:'r9',remarks:'Local correction'},0],
    ['delete','pending_delete',{...flight,id:10,revision:'r10'},0],
    ['conflict','pending_update',{...flight,id:11,revision:'r11'},1],
  ]){
    db.prepare('INSERT INTO mobile_flights VALUES (?,?,?,?,?,?)').run('a',id,JSON.stringify(payload),state,1,null);
    const request=JSON.stringify({operation_id:'stable-'+id,action:state.slice(8),data:payload,...(payload.id?{flight_id:payload.id,base_revision:payload.revision}:{})});
    db.prepare('INSERT INTO mobile_operations VALUES (?,?,?,?,?,?,?,?)').run('a',id,'stable-'+id,request,1,2,0,blocked);
  }
  db.prepare('INSERT INTO mobile_flights VALUES (?,?,?,?,?,?)').run('b','other-account',JSON.stringify(flight),'pending_create',1,null);
  return db;
}

test('cold upgrade preserves creates, edits, deletes, conflicts, drafts, signatures and retry identity',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'d2lb-upgrade-'));let db;
  try{
    const filename=join(dir,'logbook.db');db=legacy(filename);
    const requests=db.prepare('SELECT * FROM mobile_operations ORDER BY local_id').all();db.close();
    const persistence=persistenceFixture(),drafts=new Map(),key=draftKey('a','flight','new');
    const draftStorage={getItem:async k=>drafts.get(k),setItem:async(k,v)=>drafts.set(k,v),removeItem:async k=>drafts.delete(k)};
    await createDraftStore(draftStorage).save(key,{}, {duration:'',route:'',dual:true});
    await persistence.store().cache(7,review);await persistence.store().enqueue(7,drawing);
    const encrypted=persistence.bytes.get('offline-signing:a');
    db=new DatabaseSync(filename);let store=await createFlightStore(adapter(db));
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,6);
    assert.deepEqual(db.prepare('SELECT * FROM mobile_operations ORDER BY local_id').all(),requests);
    assert.equal((await store.list('a')).find(row=>row.local_id==='update').remarks,'Local correction');
    assert.equal((await store.list('a')).find(row=>row.local_id==='new').night_full_stop_count,null);
    assert.equal((await store.list('b')).length,1);
    assert.equal((await createDraftStore(draftStorage).load(key)).values.duration,'');
    assert.deepEqual((await persistence.store().review(7)).signature,drawing);
    assert.equal(persistence.bytes.get('offline-signing:a'),encrypted);
    db.close();db=new DatabaseSync(filename);store=await createFlightStore(adapter(db));
    const retry=await store.nextOperation('a','do-not-replace');
    assert.equal(retry.operation_id,'stable-new');assert.equal(retry.request,requests.find(row=>row.local_id==='new').request);
    await store.acknowledge('a',retry,{operation_id:'stable-new',flight:{...flight,id:12,revision:'r12',logbook_number:27}});
    assert.equal((await store.list('a')).filter(row=>row.id===12).length,1);
    assert.equal((await store.nextOperation('a','another-id')).operation_id,'stable-update');
    assert.equal(db.prepare("SELECT blocked FROM mobile_operations WHERE local_id='conflict'").get().blocked,1);
  }finally{db?.close();rmSync(dir,{recursive:true,force:true});}
});

test('interrupted migration rolls back payload changes and version, then retries safely',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'d2lb-upgrade-fault-'));let db;
  try{
    db=legacy(join(dir,'logbook.db'));
    const before=db.prepare('SELECT * FROM mobile_flights ORDER BY scope,local_id').all();
    db.exec("CREATE TRIGGER fail_migration BEFORE UPDATE ON mobile_flights WHEN NEW.local_id='update' BEGIN SELECT RAISE(ABORT,'TEST ONLY storage full'); END;");
    await assert.rejects(createFlightStore(adapter(db)),/storage full/);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,4);
    assert.deepEqual(db.prepare('SELECT * FROM mobile_flights ORDER BY scope,local_id').all(),before);
    db.exec('DROP TRIGGER fail_migration');await createFlightStore(adapter(db));
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,6);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM mobile_operations').get().n,4);
  }finally{db?.close();rmSync(dir,{recursive:true,force:true});}
});

test('a fresh app process upgrades the database and a second restart retains immutable retries',()=>{
  const dir=mkdtempSync(join(tmpdir(),'d2lb-process-upgrade-'));
  try{
    const filename=join(dir,'logbook.db');const db=legacy(filename);db.close();
    const script=`
      import {DatabaseSync} from 'node:sqlite';
      const {createFlightStore}=await import(process.env.D2LB_TEST_STORE_MODULE);
      const {adapter}=await import(process.env.D2LB_TEST_ADAPTER_MODULE);
      const db=new DatabaseSync(process.argv[1]);const store=await createFlightStore(adapter(db));
      const operation=await store.nextOperation('a','never-replace');
      const row=(await store.list('a')).find(row=>row.local_id==='new');
      await store.save('a','new',{...row,remarks:'Edited after upgrade'});
      console.log(JSON.stringify({version:db.prepare('PRAGMA user_version').get().user_version,
        operation:operation.operation_id,request:operation.request,rows:(await store.list('a')).length}));db.close();`;
    const env={...process.env,D2LB_TEST_STORE_MODULE:new URL('../app/storage/flightStore.mjs',import.meta.url).href,
      D2LB_TEST_ADAPTER_MODULE:new URL('./helpers/sqlite.mjs',import.meta.url).href};
    const launch=()=>{
      const result=spawnSync(process.execPath,['--input-type=module','-e',script,filename],{env,encoding:'utf8',timeout:15000});
      assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
    };
    const first=launch(),second=launch();
    assert.equal(first.version,6);assert.equal(first.operation,'stable-new');
    assert.equal(second.operation,first.operation);assert.equal(second.request,first.request);assert.equal(second.rows,first.rows);
    const reopened=new DatabaseSync(filename);
    try{assert.equal(JSON.parse(reopened.prepare("SELECT payload FROM mobile_flights WHERE scope='a' AND local_id='new'").get().payload).remarks,'Edited after upgrade');}
    finally{reopened.close();}
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('real SQLite SQLITE_FULL cannot replace a saved flight or its queued operation',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const storage=adapter(db),run=storage.runAsync;let failureCode;
    storage.runAsync=async(...args)=>{try{return await run(...args);}catch(error){failureCode=error.errcode;throw error;}};
    const store=await createFlightStore(storage);await store.save('a','one',flight);
    const operation=await store.nextOperation('a','same-operation');
    const pages=db.prepare('PRAGMA page_count').get().page_count;
    db.exec('PRAGMA max_page_count='+pages);
    // SQLITE_FULL can auto-abort the transaction before the driver's ROLLBACK.
    await assert.rejects(store.save('a','one',{...flight,remarks:'x'.repeat(1024*1024)}));
    assert.equal(failureCode,13); // Real SQLite SQLITE_FULL, not a simulated exception.
    assert.equal((await store.list('a'))[0].remarks,undefined);
    assert.equal((await store.nextOperation('a','different-operation')).request,operation.request);
    db.exec('PRAGMA max_page_count=100000');await store.save('a','one',{...flight,remarks:'Recovered'});
    assert.equal((await store.list('a'))[0].remarks,'Recovered');
  }finally{db.close();}
});

test('failed draft autosave preserves the last recoverable draft and later writes recover',async()=>{
  const values=new Map();let full=false;
  const storage={getItem:async key=>values.get(key),setItem:async(key,value)=>{if(full)throw Error('Storage full');values.set(key,value);},removeItem:async key=>values.delete(key)};
  const key=draftKey('a','flight','new'),store=createDraftStore(storage);
  await store.save(key,{}, {duration:'',dual:true});full=true;
  await assert.rejects(store.save(key,{}, {duration:'1.2',dual:true}));
  assert.equal((await createDraftStore(storage).load(key)).values.duration,'');
  full=false;await store.save(key,{}, {duration:'1.2',dual:true});
  assert.equal((await createDraftStore(storage).load(key)).values.duration,'1.2');
  assert.equal(await store.load(draftKey('b','flight','new')),null);
});
