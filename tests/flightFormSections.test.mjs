import test from 'node:test';
import assert from 'node:assert/strict';
import {loadJsxModule,nodes} from './helpers/jsxModule.mjs';
import {createFlightSchema} from '../app/forms/flightSchema.mjs';

const section = name => loadJsxModule(new URL(`../app/components/flightForm/${name}.js`,import.meta.url));
const ApproachFields=section('ApproachFields');
const DurationFields=section('DurationFields');
const SimulatorFields=section('SimulatorFields');
const ExperienceFields=section('ExperienceFields');
const NightFields=section('NightFields');
const styles=new Proxy({}, {get:(_target,name) => String(name)});
const theme={danger:'red',success:'green',black:'black',blue:'blue',grey:'gray'};
const base={styles,theme,fontScale:1};
const approaches=() => Array.from({length:5},(_,i) => ({approach_type:'ILS',number:String(i+1)}));

function find(tree, predicate) { return nodes(tree).find(predicate); }
const control=(tree,id) => find(tree,node => node.props?.testID === id);
const button=(tree,label) => find(tree,node => node.type === 'TouchableOpacity' && nodes(node.props.children).some(child => child.props?.children === label));

test('approaches retain their field paths, saved values, last-row removal and four-row cap', () => {
  for (const formCount of [0,1,2,3,4]) {
    const writes=[];let nextCount;
    const tree=ApproachFields({...base,values:{approaches:approaches()},errors:{},formCount,
      setFormCount:value => {nextCount=value;},setFieldValue:(...args) => writes.push(args)});
    const pickers=nodes(tree).filter(node => node.type === 'ApproachPicker');
    assert.equal(pickers.length,Math.min(formCount+1,4));
    pickers.forEach((picker,index) => {
      assert.equal(picker.props.approachKey,`approaches[${index}].approach_type`);
      assert.equal(picker.props.numberValue,String(index+1));
    });
    const remove=button(tree,'Remove');
    {
      const lastRow=Math.min(3,formCount);
      remove.props.onPress();
      const expected=approaches();
      expected[lastRow]={approach_type:'',number:'',airport:'',runway:''};
      assert.deepEqual(writes,[['approaches',expected]]);
      assert.equal(nextCount,Math.max(0,lastRow-1));
    }
    const add=button(tree,'Add Approach');
    assert.equal(Boolean(add),formCount<3);
    if (add) {add.props.onPress();assert.equal(nextCount,formCount+1);}
  }
});

function durationForm() {
  const values={duration:'1.1',simulator:false};
  const state={addedDuration:'2.2',legEntryVisible:true,history:[]};
  const schema=createFlightSchema({initialValues:{},airportCheck:{current:null},selectedAircraft:()=>null});
  const update=key => value => {state[key]=typeof value === 'function' ? value(state[key]) : value;};
  function render() {
    const legs={...state,setAddedDuration:update('addedDuration'),setLegEntryVisible:update('legEntryVisible'),
      setLegAdditions:update('history'),lastLegAddition:state.history.at(-1),canAddLeg:duration =>
        schema.fields.duration.isValidSync(duration) && schema.fields.duration.isValidSync(state.addedDuration)
        && Math.round(Number(duration)*10)+Math.round(Number(state.addedDuration)*10)<=600};
    return DurationFields({...base,values,errors:{},legs,handleBlur:()=>{},setFieldValue:(field,value) => {values[field]=value;}});
  }
  return {values,state,render};
}

test('leg additions and most-recent-first undo retain tenth-hour arithmetic', () => {
  const form=durationForm();
  control(form.render(),'flight-leg-equals').props.onPress();
  assert.equal(form.values.duration,'3.3');
  assert.equal(form.state.addedDuration,'');
  assert.equal(form.state.legEntryVisible,false);
  form.state.addedDuration='1.2';form.state.legEntryVisible=true;
  control(form.render(),'flight-leg-equals').props.onPress();
  assert.equal(form.values.duration,'4.5');
  control(form.render(),'flight-leg-undo').props.onPress();
  assert.equal(form.values.duration,'3.3');
  control(form.render(),'flight-leg-undo').props.onPress();
  assert.equal(form.values.duration,'1.1');
  assert.equal(control(form.render(),'flight-leg-undo'),undefined);
});

test('manual duration edits clear undo, hidden leg controls keep layout and Sim hides legs', () => {
  const form=durationForm();
  control(form.render(),'flight-leg-equals').props.onPress();
  control(form.render(),'flight-duration').props.onChangeText('8.0');
  assert.equal(form.state.history.length,0);
  assert.equal(control(form.render(),'flight-leg-undo'),undefined);
  const hidden=control(form.render(),'flight-leg-duration');
  assert.equal(hidden.props.editable,false);
  form.values.simulator=true;
  assert.equal(control(form.render(),'flight-leg-duration'),undefined);
  assert.equal(control(form.render(),'flight-leg-plus'),undefined);
  assert.ok(control(form.render(),'flight-duration'));
});

test('leg controls reject invalid times and totals above sixty hours', () => {
  const form=durationForm();
  for (const [duration,next] of [['59.9','0.2'],['','1.0'],['2.0','abc'],['2.0','0'],['2.0','1.25']]) {
    form.values.duration=duration;form.state.addedDuration=next;
    assert.equal(control(form.render(),'flight-leg-equals'),undefined);
  }
});

test('simulator controls keep device selections, ATD options and field feedback', () => {
  const values={simulator:true,device_type:'ATD',atd_type:'AATD',device_id:'E2E-ATD'};
  const writes=[];
  const props={...base,values,errors:{device_id:'Device ID required.'},initialValues:{},
    handleChange:()=>()=>{},handleBlur:()=>()=>{},setFieldValue:(...args)=>writes.push(args)};
  const tree=SimulatorFields(props);
  control(tree,'device-type-FFS').props.onPress();
  assert.deepEqual(writes,[['device_type','FFS']]);
  const radios=nodes(tree).filter(node => node.props?.accessibilityRole === 'radio');
  assert.ok(radios.some(node => node.props.accessibilityLabel === 'AATD' && node.props.accessibilityState.checked));
  assert.equal(control(tree,'flight-device-id').props.value,'E2E-ATD');
  assert.equal(control(tree,'flight-device-id').props.isValid,false);
  assert.ok(radios.some(node => node.props.accessibilityLabel === 'FAR 121'));
  assert.equal(nodes(SimulatorFields({...props,values:{simulator:false}})).some(node=>node.type==='View'),false);
});

test('role shortcuts and recorded night full-stop counts keep their existing field behavior', () => {
  let values={pilot_in_command:false,second_in_command:true,solo:false,dual:false,instructor:false,
    simulator:false,cross_country:false,landings_day:'1',landings_night:'3',night_full_stop_count:1,
    instrument:'',simulated_instrument:'',night:'1.0'};
  const writes=[];
  const tree=ExperienceFields({...base,values,errors:{},roleColumns:4,onRoleLayout:()=>{},
    setValues:change => {values=change(values);},setFieldValue:(...args)=>writes.push(args)});
  find(tree,node => node.type==='Checkbox' && node.props.label==='Solo').props.onPress();
  assert.equal(values.solo,true);assert.equal(values.pilot_in_command,true);assert.equal(values.second_in_command,false);
  const night=NightFields({...base,values,errors:{},setFieldValue:(...args)=>writes.push(args)});
  const fullStops=find(night,node => node.props?.accessibilityLabel==='Night Full Stops');
  assert.equal(fullStops.props.value,'1');
  fullStops.props.onChangeText('2');
  assert.deepEqual(writes,[['night_full_stop_count','2']]);
});


test('long Duration shows nonblocking review feedback and leg addition accepts sixty', () => {
  const form=durationForm();
  form.values.duration='59.9';form.state.addedDuration='0.1';
  assert.ok(control(form.render(),'flight-duration-review'));
  control(form.render(),'flight-leg-equals').props.onPress();
  assert.equal(form.values.duration,'60.0');
  form.values.duration='30.0';
  assert.equal(control(form.render(),'flight-duration-review'),undefined);
});

test('mobile groups Night landings full stops and Duration while keeping Day outside', () => {
  const values={pilot_in_command:true,landings_day:'0',landings_night:'4',night_full_stop_count:'3',night:'0.5',instrument:'',simulated_instrument:''};
  const writes=[];
  const tree=ExperienceFields({...base,values,errors:{},roleColumns:4,onRoleLayout:()=>{},setValues:()=>{},setFieldValue:(...args)=>writes.push(args)});
  const night=NightFields({...base,values,errors:{},setFieldValue:(...args)=>writes.push(args)});
  const group=control(night,'flight-night-landings-section');
  assert.ok(group);
  assert.equal(group.props.legend,'Night');
  const row=control(tree,'flight-landings-row');
  assert.equal(row.props.style.flexDirection,'row');
  assert.ok(control(row,'flight-landings-day'));
  assert.equal(control(row,'flight-landings-night'),undefined);
  assert.equal(control(group,'flight-landings-day'),undefined);
  assert.ok(control(group,'flight-landings-night'));
  assert.ok(control(group,'flight-night-full-stops'));
  assert.ok(control(group,'flight-night'));
  assert.equal(nodes(night).filter(node => node.props?.testID === 'flight-night').length,1);
  control(group,'flight-night-full-stops').props.onChangeText('2');
  assert.deepEqual(writes,[['night_full_stop_count','2']]);
});

test('inline Day Landings keeps its label, validation, value and editing callback', () => {
  const writes=[];
  const tree=ExperienceFields({...base,values:{pilot_in_command:true,landings_day:'2'},errors:{landings_day:'Check landings'},
    roleColumns:3,onRoleLayout:()=>{},setValues:()=>{},setFieldValue:(...args)=>writes.push(args)});
  const day=control(tree,'flight-landings-day');
  assert.equal(day.props.labelPosition,'left');
  assert.equal(day.props.label,'Day Landings');
  assert.equal(day.props.value,'2');
  assert.equal(day.props.error,'Check landings');
  day.props.onChangeText('3'); assert.deepEqual(writes,[['landings_day','3']]);
});

test('FormField supports inline labels without duplicating the input or dropping validation', () => {
  const FormField=loadJsxModule(new URL('../app/components/FormField.js',import.meta.url),{'./AppText':'AppText','./AppTextInput':'AppTextInput'});
  for(const labelPosition of ['left','below']) {
    const onChangeText=()=>{};
    const tree=FormField({label:'Day Landings',labelPosition,error:'Check landings',value:'2',onChangeText});
    const inputs=nodes(tree).filter(node=>node.type==='AppTextInput');
    assert.equal(inputs.length,1); assert.equal(inputs[0].props.value,'2'); assert.equal(inputs[0].props.isValid,false);
    assert.equal(inputs[0].props.onChangeText,onChangeText);
    if (labelPosition==='left') assert.equal(inputs[0].props.style[0].marginTop,0);
    assert.equal(nodes(tree).filter(node=>node.props?.children==='Day Landings').length,1);
    assert.equal(nodes(tree).filter(node=>node.props?.children==='Check landings').length,1);
  }
});
