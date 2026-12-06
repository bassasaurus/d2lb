import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadJsxModule,nodes} from './helpers/jsxModule.mjs';
function fixture({current=true,issuing=true}={}){
 const calls=[];
 const Component=loadJsxModule(new URL('../app/training/PendingEndorsement.js',import.meta.url),{
  react:{...React,useRef:()=>({current:false}),useState:value=>[value,()=>{}]},
  '../components/Card':'Card','../components/AppText':'Text','../components/PlatformActionButton':'Button','./EndorsementTitle':'Title',
  '../lessons/lessonApi':{lessonApi:async()=>({scope:'account',current:async()=>current})},
  '../storage/flights':{flightStore:async()=>({list:async()=>[{id:80,local_id:'phone-generated-flight-id'}]})},
 });
 const tree=Component({row:{id:55,kind:'LES',flight_id:80,can_edit:true},issuing,navigation:{navigate:(...args)=>calls.push(args)}});
 return {calls,press:()=>nodes(tree).find(node=>node.props?.title==='Edit Flight Lesson').props.onPress()};
}
test('Instructor Records edit reopens the same lesson editor with its actual local flight identity',async()=>{
 const f=fixture();await f.press();assert.deepEqual(JSON.parse(JSON.stringify(f.calls)),[['OfflineLesson',{localId:'phone-generated-flight-id',editInvitationId:55}]]);
});
test('an account change prevents opening another account’s editable lesson',async()=>{
 const f=fixture({current:false});await f.press();assert.deepEqual(f.calls,[]);
});
test('student request editing retains the student workflow',async()=>{
 const f=fixture({issuing:false});await f.press();assert.equal(f.calls[0][0],'LessonForm');assert.equal(f.calls[0][1].issuing,false);assert.equal(f.calls[0][1].context.edit_invitation_id,55);
});
