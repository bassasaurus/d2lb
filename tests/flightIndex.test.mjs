import test from 'node:test';
import assert from 'node:assert/strict';
import { flightIndex, flightHasSignedLesson, flightLessonAction } from '../app/forms/flightIndex.mjs';
test('uses the server account-local number, never the database ID',()=>{
  assert.equal(flightIndex({id:14854,logbook_number:3222}),3222);
  assert.equal(flightIndex({id:14854}),null);
  assert.equal(flightIndex({local_id:'offline'}),null);
});
test('does not invent an index for invalid or missing server metadata',()=>{
  for(const value of [null,undefined,0,-1,1.5,'32',Number.MAX_SAFE_INTEGER+1]) assert.equal(flightIndex({id:99,logbook_number:value}),null);
});

test('lock state comes only from an explicit server signed-lesson flag',()=>{
  assert.equal(flightHasSignedLesson({has_signed_lesson:true}),true);
  for(const value of [false,null,undefined,'true',1]) assert.equal(flightHasSignedLesson({has_signed_lesson:value}),false);
  assert.equal(flightHasSignedLesson({id:12,logbook_number:3}),false);
});

test('pending is presentation-only and a current signed lesson takes priority',()=>{
  assert.equal(flightLessonAction({lesson_signature_pending:true}),'pending');
  assert.equal(flightLessonAction({lesson_signature_pending:true,has_signed_lesson:true}),'locked');
  assert.equal(flightLessonAction({lesson_signature_pending:false,has_signed_lesson:false}),'update');
  assert.equal(flightLessonAction({lesson_signature_pending:'true'}),'update');
});
