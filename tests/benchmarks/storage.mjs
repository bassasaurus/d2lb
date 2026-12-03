// Run with Node 24; real SQLite, synthetic data, no network or device state.
import {DatabaseSync} from 'node:sqlite';
import {performance} from 'node:perf_hooks';
import {createFlightStore} from '../../app/storage/flightStore.mjs';
import {adapter} from '../helpers/sqlite.mjs';

for (const size of [100, 5000]) {
  const database = new DatabaseSync(':memory:'), storage = adapter(database);
  let queries = 0;
  for (const method of ['getAllAsync', 'getFirstAsync']) {
    const original = storage[method];
    storage[method] = async (...args) => { queries++; return original(...args); };
  }
  try {
    const store = await createFlightStore(storage);
    await store.cacheSnapshot('benchmark', Array.from({length:size}, (_,index)=>({
      id:index+1, revision:'r'+index, date:'11/04/2026', aircraft_type:'C172', registration:'N123TEST',
      route:'IAH-MCO', duration:'1.0', pilot_in_command:true,
      approaches:[{approach_type:'ILS',number:1}], app_markers:[],
    })));
    const coldStart = performance.now(); queries = 0;
    await store.list('benchmark');
    const cold = {ms: Number((performance.now()-coldStart).toFixed(3)), queries};
    const samples = [];
    queries = 0;
    for (let index=0; index<10; index++) {
      const start = performance.now(); await store.list('benchmark'); samples.push(performance.now()-start);
    }
    samples.sort((a,b)=>a-b);
    console.log(JSON.stringify({records:size,cold,warm:{median_ms:Number(samples[5].toFixed(3)),queries_per_read:queries/10}}));
  } finally { database.close(); }
}
