import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createFlightStore} from '../app/storage/flightStore.mjs';
import {adapter} from './helpers/sqlite.mjs';

const flight = {date:'11/04/2026',route:'IAH-MCO',duration:'1.0',pilot_in_command:true,
  approaches:[{approach_type:'ILS',number:1}]};
const row = id => ({...flight,id,revision:'r'+id});

test('unchanged reads reuse immutable rows; an edit replaces only its own card',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const storage=adapter(db);let reads=0;
    const read=storage.getAllAsync;storage.getAllAsync=async(...args)=>{reads++;return read(...args);};
    const store=await createFlightStore(storage);await store.cacheSnapshot('a',[row(1),row(2)]);
    const before=await store.list('a'),count=reads;
    assert.equal(await store.list('a'),before);assert.equal(reads,count);
    const original=before.find(item=>item.id===1),untouched=before.find(item=>item.id===2);
    assert.throws(()=>{original.approaches[0].number=99;},TypeError);
    await store.save('a',original.local_id,{...original,remarks:'Corrected'});
    const after=await store.list('a'),edited=after.find(item=>item.id===1);
    assert.notEqual(edited,original);assert.equal(after.find(item=>item.id===2),untouched);
    assert.equal(edited.remarks,'Corrected');assert.equal(original.remarks,undefined);
    assert.equal(edited.approaches[0].number,1);
  }finally{db.close();}
});

test('blocked receipts, acknowledgements and deletion invalidate cached status without changing retry identity',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const store=await createFlightStore(adapter(db));await store.save('a','local',flight);
    await store.list('a');const operation=await store.nextOperation('a','original-id');
    await store.failOperation('a',operation,'Review required',true,100);
    const blocked=(await store.list('a'))[0];assert.equal(blocked.needs_attention,true);
    assert.equal(db.prepare('SELECT request FROM mobile_operations').get().request,operation.request);
    await store.save('a','local',{...blocked,remarks:'Corrected'});
    const next=await store.nextOperation('a','corrected-id');
    await store.acknowledge('a',next,{operation_id:next.operation_id,flight:{...row(3),remarks:'Corrected'}});
    assert.equal((await store.list('a'))[0].sync_state,'synced');
    await store.remove('a','local');assert.deepEqual(await store.list('a'),[]);
  }finally{db.close();}
});

test('a failed transaction preserves the prior snapshot and a later retry updates it',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const store=await createFlightStore(adapter(db));await store.cacheSnapshot('a',[row(1)]);
    const before=await store.list('a');
    db.exec("CREATE TRIGGER fail_write BEFORE UPDATE ON mobile_flights BEGIN SELECT RAISE(ABORT,'TEST ONLY storage failure'); END;");
    await assert.rejects(store.save('a','server:1',{...before[0],remarks:'Unsaved'}));
    assert.equal((await store.list('a'))[0],before[0]);
    db.exec('DROP TRIGGER fail_write');await store.save('a','server:1',{...before[0],remarks:'Saved'});
    assert.equal((await store.list('a'))[0].remarks,'Saved');
  }finally{db.close();}
});

test('writes from a second SQLite connection invalidate the first store cache',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'d2lb-list-cache-'));let first,second;
  try{
    const path=join(directory,'logbook.db');first=new DatabaseSync(path);
    const one=await createFlightStore(adapter(first));await one.cacheSnapshot('a',[row(1)]);
    const old=await one.list('a');second=new DatabaseSync(path);
    const two=await createFlightStore(adapter(second));
    await two.save('a','server:1',{...row(1),remarks:'Another connection'});
    assert.equal((await one.list('a'))[0].remarks,'Another connection');
    assert.notEqual(await one.list('a'),old);
  }finally{second?.close();first?.close();rmSync(directory,{recursive:true,force:true});}
});

test('an in-flight read retries if a local write commits during it',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const storage=adapter(db),store=await createFlightStore(storage);await store.cacheSnapshot('a',[row(1)]);
    const original=storage.getAllAsync;let release,started;
    const held=new Promise(resolve=>{started=resolve;});
    storage.getAllAsync=async(...args)=>{
      const result=await original(...args);
      if(args[0].startsWith('SELECT f.*') && !release){
        await new Promise(resolve=>{release=resolve;started();});
      }
      return result;
    };
    const reading=store.list('a');await held;
    await store.save('a','server:1',{...row(1),remarks:'Newest'});release();
    assert.equal((await reading)[0].remarks,'Newest');
  }finally{db.close();}
});

test('cache entries stay account-isolated and safely reload after eviction or read failures',async()=>{
  const db=new DatabaseSync(':memory:');
  try{
    const storage=adapter(db),store=await createFlightStore(storage);
    for(let index=0;index<6;index++){
      await store.cacheSnapshot('account-'+index,[{...row(1),remarks:'Owner '+index}]);
      assert.equal((await store.list('account-'+index))[0].remarks,'Owner '+index);
    }
    assert.equal((await store.list('account-0'))[0].remarks,'Owner 0');
    const read=storage.getFirstAsync;let fail=true;
    storage.getFirstAsync=async(...args)=>{
      if(fail && args[0]==='PRAGMA data_version'){fail=false;throw Error('Storage unavailable');}
      return read(...args);
    };
    await assert.rejects(store.list('account-0'),/Storage unavailable/);
    assert.equal((await store.list('account-0'))[0].remarks,'Owner 0');
  }finally{db.close();}
});
