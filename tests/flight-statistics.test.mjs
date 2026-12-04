import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateFlightStatistics,fetchFlightStatistics} from '../app/stats/flightStatistics.mjs';
function fixture(year=2026) { return {schema_version:1,downloaded_at:'2026-12-04T12:00:00Z',year,years:[2026,2025],
  summary:{flights:1,hours:'2.0',average:'2.0'},longest:{pk:1,logbook_number:1,date:'2026-01-01',route:'IAH-MEM',duration:'2.0'},shortest:null,
  months:Array.from({length:12},(_,i)=>({label:String(i),hours:0,flights:0})),aircraft:[{label:'C172',hours:'2.0',percent:100,flights:1}],
  comparison:{cutoff:`${year}-12-04`,previous_cutoff:`${year-1}-12-04`,previous_year:year-1,rows:[{label:'Flight Hours',unit:'hr',current:'2.0',previous:0,difference:'2.0',percent:null},{label:'Flights',unit:'',current:1,previous:0,difference:1,percent:null}]},
  career:{highest_month:{month:'2026-01-01',hours:'2.0',flights:1},busiest_year:{year:2026,hours:'2.0',flights:1},airport_count:2},
  airport_count:2,new_airports:2,unresolved_routes:0,top_airports:[{id:1,code:'IAH',name:'Houston',visits:1,first_flight_pk:1}],new_airport_list:[]}; }
test('accepts decimal server analytics, empty milestones, and negative year-over-year change',()=>{
  const data=fixture();assert.equal(validateFlightStatistics(data),data);
  data.career.highest_month=null;data.career.busiest_year=null;data.summary.average=null;
  data.comparison.rows[0].difference=-2;data.comparison.rows[0].percent=-50;
  assert.equal(validateFlightStatistics(data),data);
});
test('rejects malformed analytics rather than showing misleading cards',()=>{
  const invalid=[d=>d.schema_version=2,d=>d.months.pop(),d=>d.aircraft[0].hours='bad',d=>d.summary.hours=true,
    d=>d.top_airports[0].first_flight_pk=null,d=>d.comparison.rows[0].difference='bad',d=>d.career.airport_count=-1,d=>d.longest.date='bad'];
  for(const mutate of invalid){const data=fixture();mutate(data);assert.throws(()=>validateFlightStatistics(data));}
});
test('uses account and year scoped cache and preserves cached values if offline',async()=>{
  const data=fixture(2025),writes=[],cached=[];
  const store={reference:async(scope,key)=>{assert.equal(scope,'account-a');assert.equal(key,'flight-statistics:2025');return [data];},cacheReference:async(...args)=>writes.push(args)};
  await assert.rejects(fetchFlightStatistics({store,scope:'account-a',year:2025,isCurrent:async()=>true,onCached:value=>cached.push(value),fetchSnapshot:async()=>{throw new Error('offline');}}));
  assert.equal(cached[0],data);assert.equal(writes.length,0);
});
test('account switch prevents showing or caching another account response',async()=>{
  let current=true;const cached=[],writes=[];
  const result=await fetchFlightStatistics({store:{reference:async()=>[],cacheReference:async(...args)=>writes.push(args)},scope:'account-a',year:2026,
    isCurrent:async()=>current,onCached:value=>cached.push(value),fetchSnapshot:async()=>{current=false;return fixture();}});
  assert.equal(result,null);assert.deepEqual(writes,[]);assert.deepEqual(cached,[]);
});
test('saves validated snapshot under requested year and rejects wrong-year responses',async()=>{
  const writes=[],store={reference:async()=>[],cacheReference:async(...args)=>writes.push(args)};
  const options={store,scope:'account-a',year:2026,isCurrent:async()=>true,onCached:()=>{},fetchSnapshot:async()=>fixture()};
  await fetchFlightStatistics(options);assert.equal(writes[0][1],'flight-statistics:2026');
  await assert.rejects(fetchFlightStatistics({...options,year:2025}));assert.equal(writes.length,1);
});

test('validates server distance and banana comparisons without recalculating them',()=>{
  const data=fixture();
  data.distance={lifetime_nm:'750.0',lifetime_formatted:'750.0 NM',nm:'100.0',km:'185.2',formatted:'100.0 NM',flights:1,unavailable:0,local_flights:0,earth_laps:'0.0',moon_percent:'0.05',sun_percent:'0.0001',banana_length_cm:'19.05',bananas:972178,average_bananas:972178};
  assert.equal(validateFlightStatistics(data).distance.bananas,972178);
  data.distance.average_bananas='invalid';assert.throws(()=>validateFlightStatistics(data));
});
