import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareDataForValidation } from 'formik';
import { createFlightSchema } from '../app/forms/flightSchema.mjs';
import { clearApproachRow } from '../app/forms/approachLocations.mjs';

const airplane = {aircraft_category: 'A', aircraft_type: 'B737'};
const glider = {aircraft_category: 'GL', aircraft_type: 'ASK21', self_launch_capable: false};
const base = (patch = {}) => ({date:'11/30/2026',route:'IAH-MEM',aircraft_type:'B737',registration:'N12345',
  duration:'2.0',pilot_in_command:true,operating_rule:'121',landings_day:'1',landings_night:'',
  night:'',instrument:'',simulated_instrument:'',simulator:false,device_type:'',device_id:'',
  training_program:'',launch_method:'',night_full_stop_count:null,remarks:'',...patch});
function schema({initialValues = {}, airportCheck = {current:null}, aircraft = airplane} = {}) {
  return createFlightSchema({initialValues,airportCheck,selectedAircraft:() => aircraft});
}
async function errors(values, options) {
  try { await schema(options).validate(prepareDataForValidation(values),{abortEarly:false}); return {}; }
  catch (error) { return Object.fromEntries(error.inner.map(item => [item.path,item.message])); }
}

test('ordinary flights retain required fields and tenth-hour duration boundaries', async () => {
  assert.deepEqual(await errors(base()),{});
  for (const duration of ['0.1','30.0','30.1','59.9','60.0']) assert.deepEqual(await errors(base({duration})),{});
  for (const duration of ['','0','-1','60.1','99.9','1.25','abc']) {
    assert.ok((await errors(base({duration}))).duration,duration);
  }
  assert.equal((await errors(base({duration:'60.1'}))).duration,'Duration Cannot Exceed 60.0 Hours.');
  for (const field of ['date','route','registration','aircraft_type']) {
    assert.ok((await errors(base({[field]:''})))[field],field);
  }
});

test('actual night and solo landing checks keep their field-specific errors', async () => {
  assert.equal((await errors(base({night:'2.1'}))).night,'Night cannot exceed Duration.');
  assert.deepEqual(await errors(base({night:'2.0',landings_night:'1',night_full_stop_count:1})),{});
  assert.ok((await errors(base({night:'1',landings_night:'1',night_full_stop_count:2}))).night_full_stop_count);
  assert.ok((await errors(base({solo:true,landings_day:'',landings_night:''}))).solo_landings);
  assert.ok((await errors(base({pilot_in_command:false}))).flight_role);
});

test('simulators keep device/ATD/credit checks and do not require a route or tailnumber', async () => {
  const sim=base({simulator:true,route:'',registration:'',device_type:'ATD',atd_type:'AATD',device_id:'TRAINER-1'});
  assert.deepEqual(await errors(sim),{});
  assert.deepEqual(await errors({...sim,duration:'60.0'}),{});
  for (const duration of ['',null,'0','-0.1','60.1'])
    assert.ok((await errors({...sim,duration})).duration);
  for (const [field,value] of [['device_type',''],['atd_type',''],['device_id','']]) {
    assert.ok((await errors({...sim,[field]:value}))[field],field);
  }
  assert.ok((await errors({...sim,instrument_credit_eligible:true})).dual);
  assert.deepEqual(await errors({...sim,instrument_credit_eligible:true,dual:true,simulated_instrument:'1.5'}),{});
  assert.ok((await errors({...sim,simulated_instrument:'2.1'})).simulated_instrument);
  for (const training_program of ['','121','141','142']) assert.deepEqual(await errors({...sim,training_program}),{});
});

test('glider requirements follow the selected aircraft and its launch capability', async () => {
  assert.ok((await errors(base(),{aircraft:glider})).launch_method);
  assert.deepEqual(await errors(base({launch_method:'AEROTOW'}),{aircraft:glider}),{});
  assert.ok((await errors(base({launch_method:'SELF'}),{aircraft:glider})).launch_method);
  assert.deepEqual(await errors(base({launch_method:'SELF'}),{aircraft:{...glider,self_launch_capable:true}}),{});
});

test('airport validation reads the latest check and ignores stale results for another route', async () => {
  const airportCheck={current:null};
  const checked=schema({airportCheck});
  const validate=() => checked.isValid(prepareDataForValidation(base()));
  assert.equal(await validate(),true);
  airportCheck.current={route:'IAH-MEM',entries:[{status:'unknown',code:'IAH'}]};
  assert.equal(await validate(),false);
  airportCheck.current={route:'SEA-MEM',entries:[{status:'unknown',code:'SEA'}]};
  assert.equal(await validate(),true);
});

test('new operating-rule requirements and historical blank support remain unchanged', async () => {
  assert.ok((await errors(base({operating_rule:''}))).operating_rule);
  const historical=base(); delete historical.operating_rule;
  assert.deepEqual(await errors(historical,{initialValues:{id:123}}),{});
});

test('actual and simulated instrument each stay within aircraft Duration and revalidate when it changes', async () => {
  for (const field of ['instrument','simulated_instrument']) {
    for (const value of ['', '0.5', '2.0']) assert.deepEqual(await errors(base({[field]:value})),{});
    assert.equal((await errors(base({[field]:'2.1'})))[field],'Cannot exceed duration.');
    assert.equal((await errors(base({duration:'1.0',[field]:'1.2'})))[field],'Cannot exceed duration.');
  }
});

test('Remarks reject comma and tab separators before sync, preserve clean text and allow five hundred characters', async () => {
  for (const remarks of [',note','one,two','note,'])
    assert.equal((await errors(base({remarks}))).remarks,'Remove commas to prevent export corruption.');
  for (const remarks of ['\tnote','one\ttwo','note\t'])
    assert.equal((await errors(base({remarks}))).remarks,'Remove tabs to prevent export corruption.');
  assert.equal((await errors(base({remarks:'one,two\tthree'}))).remarks,
    'Remove commas to prevent export corruption. Remove tabs to prevent export corruption.');
  for (const remarks of ['', 'Clean lesson notes.', 'X'.repeat(500)]) assert.deepEqual(await errors(base({remarks})),{});
  assert.ok((await errors(base({remarks:'X'.repeat(501)}))).remarks);
});

test('combined aircraft instrument time stays within Duration without decimal rounding errors', async () => {
  assert.deepEqual(await errors(base({duration:'0.3',instrument:'0.1',simulated_instrument:'0.2'})),{});
  const over=base({instrument:'1.2',simulated_instrument:'0.9'});
  assert.equal((await errors(over)).instrument,'Combined instrument time cannot exceed Duration.');
  assert.equal((await errors(over)).simulated_instrument,'Combined instrument time cannot exceed Duration.');
  assert.deepEqual(await errors({...over,simulator:true,device_type:'FFS',device_id:'TEST'}),{});
});


test('landing counts allow blank zero and more than twenty while requiring whole nonnegative counts', async () => {
  for (const field of ['landings_day','landings_night']) {
    for (const value of ['',null,'0','21','100']) assert.deepEqual(await errors(base({[field]:value})),{});
    for (const value of ['-1','1.5','abc','2147483648']) assert.ok((await errors(base({[field]:value})))[field]);
  }
  assert.deepEqual(await errors(base({night:'0.5',landings_night:'4',night_full_stop_count:'3'})),{});
  assert.ok((await errors(base({landings_night:'4',night_full_stop_count:'3'}))).night);
});

test('each approach row requires a supported type and positive whole count before completed offline save', async () => {
  assert.deepEqual(await errors(base({instrument:'0.1',approaches:[{approach_type:'',number:''}]})),{});
  for (const number of ['',null,'0','-1','1.5','abc','2147483648']) {
    const result=await errors(base({instrument:'0.1',approaches:[{approach_type:'ILS',number:'1'},{approach_type:'LPV',number}]}));
    assert.ok(result['approaches[1].number'],String(number));
  }
  for (const approach_type of ['','MADE UP'])
    assert.ok((await errors(base({instrument:'0.1',approaches:[{approach_type,number:'2'}]})))['approaches[0].approach_type']);
  assert.deepEqual(await errors(base({instrument:'0.1',approaches:[{approach_type:'ILS',number:'2'},{approach_type:'LPV',number:'1'}],hold:true,intercepting_tracking:true})),{});
  const approaches=[{approach_type:'',number:3}];
  assert.deepEqual(await errors(base({instrument:'0.1',approaches}),{initialValues:{id:1,approaches}}),{});
  assert.ok((await errors(base({instrument:'0.1',approaches:[{approach_type:'',number:4}]}),{initialValues:{id:1,approaches}}))['approaches[0].approach_type']);
});

test('completed entries validate aircraft and tailnumber references while accepting pending offline records', async () => {
  let refs={status:'ready',aircraft:[{aircraft_type:'B737',local_id:'new-aircraft',sync_state:'pending_create'}],
    tailnumbers:[{registration:'N12345',aircraft:'B737',local_id:'new-tail',sync_state:'pending_create'}]};
  const checked=createFlightSchema({initialValues:{},airportCheck:{current:null},selectedAircraft:()=>airplane,references:()=>refs});
  const validate=values => checked.isValid(prepareDataForValidation(values));
  assert.equal(await validate(base()),true);
  assert.equal(await validate(base({registration:'NUNKNOWN'})),false);
  refs.tailnumbers[0].aircraft='C172';
  assert.equal(await validate(base()),false);
  assert.equal(await validate(base({simulator:true,registration:'',device_type:'FFS',device_id:'SIM-1'})),true);
  refs={...refs,aircraft:[]};
  assert.equal(await validate(base()),false);
  for (const status of ['loading','error']) {
    refs.status=status;
    assert.equal(await validate(base()),false);
  }
});

test('CFI alone satisfies required role without adding PIC', async () => {
  assert.deepEqual(await errors(base({pilot_in_command:false,instructor:true})), {});
});

test('approaches require nonzero Actual or Simulated Instrument before completed save', async () => {
  const values=base({approaches:[{approach_type:'ILS',number:1}]});
  const missing=await errors(values);
  assert.ok(missing.instrument);
  assert.ok(missing.simulated_instrument);
  for (const field of ['instrument','simulated_instrument'])
    assert.deepEqual(await errors({...values,[field]:'0.1'}),{});
  assert.deepEqual(await errors(base({approaches:[{approach_type:'',number:''}]})),{});
});

test('removing the last approach permits clearing Actual Instrument on an existing flight', async () => {
  const original=base({id:123,instrument:'0.3',approaches:[
    {id:567,flight_object:123,approach_type:'RNP AR',number:1,airport:'MEM',runway:'02'},
    {approach_type:'',number:''},
  ]});
  const cleared={...original,instrument:'',approaches:clearApproachRow(original.approaches,0)};
  assert.deepEqual(await errors(cleared,{initialValues:original}),{});
  assert.equal(original.approaches[0].number,1);
  assert.equal(cleared.approaches[0].id,undefined);
  assert.deepEqual(cleared.approaches[0],{approach_type:'',number:'',airport:'',runway:''});
  const retained={...cleared,approaches:[original.approaches[0]]};
  assert.ok((await errors(retained,{initialValues:original})).instrument);
});

test('partially filled approach rows immediately require instrument time', async () => {
  for (const row of [{approach_type:'ILS'}, {airport:'IAH'}, {runway:'18R'}, {number:'1'}]) {
    const result=await errors(base({approaches:[row]}));
    assert.ok(result.instrument,JSON.stringify(row));
    assert.ok(result.simulated_instrument,JSON.stringify(row));
    for (const field of ['instrument','simulated_instrument']) {
      const corrected=await errors(base({approaches:[row],[field]:'0.1'}));
      assert.equal(corrected.instrument,undefined);
      assert.equal(corrected.simulated_instrument,undefined);
    }
  }
});


test('Visual alone saves without instrument time; mixed approaches require it', async () => {
  const visual={approach_type:'VISUAL',number:1};
  assert.deepEqual(await errors(base({approaches:[visual]})),{});
  const mixed=await errors(base({approaches:[visual,{approach_type:'ILS',number:1}]}));
  assert.ok(mixed.instrument);
  assert.ok(mixed.simulated_instrument);
});
