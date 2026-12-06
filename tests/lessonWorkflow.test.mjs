import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonEntryTitle,lessonFlightReady,lessonFormValues,lessonCanSend,flightLessonRequired,lessonSaveValues} from '../app/lessons/lessonWorkflow.mjs';
test('lesson entry points reflect Django state without inferring signature validity',()=>{
  assert.equal(lessonEntryTitle({has_signed_lesson:true}),'View Lesson Details');
  assert.equal(lessonEntryTitle({lesson_signature_pending:true}),'View Lesson Details');
  assert.equal(lessonEntryTitle({}),'Add Lesson Details');
});
test('new and changed offline flights must sync before a lesson request',()=>{
  assert.equal(lessonFlightReady({local_id:'offline',sync_state:'pending_create'}),false);
  assert.equal(lessonFlightReady({id:12,sync_state:'pending_update'}),false);
  assert.equal(lessonFlightReady({id:12,sync_state:'synced'}),true);
});
test('only a matching current server preview enables sending',()=>{
  const values=lessonFormValues({submission_id:'same-id-on-retry',fields:[{name:'detail_1',value:'Stalls'}]});
  assert.equal(values.submission_id,'same-id-on-retry');
  const preview={valid:true,valuesKey:JSON.stringify(values)};
  assert.equal(lessonCanSend(values,preview,false),true);
  assert.equal(lessonCanSend({...values,detail_1:'Changed'},preview,false),false);
  assert.equal(lessonCanSend(values,{...preview,valid:false},false),false);
  assert.equal(lessonCanSend(values,preview,true),false);
  assert.equal(lessonCanSend(values,null,false),false);
});

test('lesson save selects Dual Received using the normal role exclusions',()=>{
  const source={dual:false,solo:true,second_in_command:true,instructor:true,pilot_in_command:true};
  assert.deepEqual(lessonSaveValues(source,true),{dual:true,solo:false,second_in_command:false,instructor:false,pilot_in_command:true});
  assert.equal(source.dual,false);
  assert.equal(lessonSaveValues(source,false),source);
});
test('offline Dual flights retain the lesson requirement until Django confirms a signed lesson',()=>{
  assert.equal(flightLessonRequired({dual:true,sync_state:'pending_create'}),true);
  assert.equal(flightLessonRequired({dual:true,sync_state:'pending_update',lesson_required:false}),true);
  assert.equal(flightLessonRequired({dual:true,sync_state:'synced',lesson_required:true}),true);
  assert.equal(flightLessonRequired({dual:true,has_signed_lesson:true}),false);
  assert.equal(flightLessonRequired({dual:false}),false);
  assert.equal(flightLessonRequired({dual:true,sync_state:'synced',lesson_required:false}),false);
});

test('changing to instructor mode clears the account owner from the student fields and preserves lesson text',async()=>{
  const {lessonRoleValues}=await import('../app/lessons/lessonWorkflow.mjs');
  const original={pilot_name:'Account Owner',pilot_email:'owner@example.test',detail_1:'Stalls',instructor_email:'cfi@example.test'};
  const next=lessonRoleValues(original,true,{});
  assert.equal(next.pilot_name,'');assert.equal(next.pilot_email,'');assert.equal(next.detail_1,'Stalls');
  assert.equal(original.pilot_name,'Account Owner');
  assert.equal(lessonRoleValues(next,true,{'true':{pilot_name:'Student',pilot_email:'student@example.test'}}).pilot_name,'Student');
  assert.equal(lessonRoleValues(next,false,{'false':original}).pilot_name,'Account Owner');
});
