import test from 'node:test';
import assert from 'node:assert/strict';
import {endorsementModeValues} from '../app/lessons/endorsementMode.mjs';
const schema={submission_id:'fresh',fields:[{name:'pilot_name',section:'pilot',value:''},{name:'instructor_name',section:'instructor',value:'Own Instructor'},{name:'instructor_certificate',section:'instructor',value:'1234567CFI'},{name:'instructor_end_date',section:'instructor',value:'2027-12-31'},{name:'completed_date',section:'training',value:''},{name:'detail_1',section:'pilot',value:''}]};
test('issuing mode uses server person prefills while preserving common training fields',()=>{
 const other={pilot_name:'Own Student',instructor_name:'Other Instructor',completed_date:'2026-12-01',detail_1:'Weather'};
 const values=endorsementModeValues(schema,{'false':other},true);
 assert.equal(values.pilot_name,'');assert.equal(values.instructor_name,'Own Instructor');
 assert.equal(values.completed_date,other.completed_date);assert.equal(values.detail_1,'Weather');
});
test('mode buffers retain entered people and retry identity when restoring a request',()=>{
 const saved={submission_id:'same-retry',pilot_name:'Sample Student',detail_1:'Stalls'};
 assert.equal(endorsementModeValues(schema,{'true':saved},true).submission_id,'same-retry');
 assert.equal(endorsementModeValues(schema,{'true':saved},true).pilot_name,'Sample Student');
});
test('returning from Settings refreshes own credentials without discarding the student or nonce',()=>{
 const saved={submission_id:'same-retry',pilot_name:'Sample Student',instructor_certificate:'old',detail_1:'Stalls'};
 const result=endorsementModeValues(schema,{'true':saved},true,true);
 assert.equal(result.instructor_certificate,'1234567CFI');assert.equal(result.pilot_name,'Sample Student');
 assert.equal(result.submission_id,'same-retry');assert.equal(result.detail_1,'Stalls');
});
