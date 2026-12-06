import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfflineLessonQueue,prepareOfflineLesson} from '../app/lessons/offlineLessonQueue.mjs';
const flight={local_id:'phone:1',date:'2026-12-05',logbook_number:3224,aircraft_type:'C172'};
const synced={...flight,id:80,sync_state:'synced'};
function fixture(){let raw=null,ids=0;const adapter={read:async()=>raw,write:async value=>{raw=value;},seal:async value=>'encrypted:'+value,open:async value=>value.slice(10),uuid:()=>`submission-${++ids}`};return {store:()=>createOfflineLessonQueue(adapter),raw:()=>raw};}
const fields={detail_1:'Slow flight and landings',instructor_email:'instructor@example.test'};
async function queued(){const f=fixture(),store=f.store();await store.save(flight.local_id,flight,fields);await store.enqueue(flight.local_id);return {...f,queue:store};}
const transport=(overrides={})=>({resolve:async()=>synced,prepare:async row=>({flightId:80,fields:{...row.fields,submission_id:row.submission_id}}),send:async()=>({invitation_id:6}),...overrides});
test('lesson details persist through restart without a connection or server flight ID',async()=>{
 const f=fixture(),store=f.store();await store.save(flight.local_id,flight,fields);
 const row=await f.store().get(flight.local_id);assert.deepEqual(row.fields,fields);assert.equal(row.state,'draft');assert.ok(f.raw().startsWith('encrypted:'));
 assert.equal(row.flight.id,undefined);
});
test('saving a draft never sends; queueing twice preserves the operation ID',async()=>{
 const f=fixture(),store=f.store();const first=await store.save(flight.local_id,flight,fields);
 await store.save(flight.local_id,flight,{...fields,detail_1:'Updated'});
 let sends=0;await store.drain(transport({send:async()=>{sends++;}}));assert.equal(sends,0);
 await store.enqueue(flight.local_id);await store.enqueue(flight.local_id);
 assert.equal((await store.get(flight.local_id)).submission_id,first.submission_id);
});
test('waits for the matching flight to finish syncing before requesting any schema or signature',async()=>{
 const {queue}=await queued();let prepared=0;
 for(const record of [null,{...flight,sync_state:'pending_create'},{...synced,sync_state:'pending_update'},{...synced,sync_state:'pending_delete'}])await queue.drain(transport({resolve:async()=>record,prepare:async()=>{prepared++;}}));
 assert.equal(prepared,0);assert.equal((await queue.list())[0].state,'pending');
 await queue.drain(transport());assert.equal((await queue.list())[0].state,'sent');
});
test('interrupted response reuses the exact frozen request after restart and creates one invitation',async()=>{
 const f=await queued();let prepared=0,created=0,receipt=null;const requests=[];
 const send=async request=>{requests.push(request);if(receipt)return receipt;created++;receipt={invitation_id:10};throw new Error('Response lost');};
 await assert.rejects(f.queue.drain(transport({prepare:async row=>{prepared++;return {fields:row.fields,submission_id:row.submission_id};},send})));
 await f.store().drain(transport({prepare:async()=>{throw new Error('Must not rebuild using new defaults');},send}));
 assert.equal(created,1);assert.equal(prepared,1);assert.deepEqual(requests[0],requests[1]);assert.equal((await f.store().list())[0].state,'sent');
});
test('concurrent sync and repeated taps cannot create multiple requests',async()=>{
 const {queue}=await queued();let count=0;
 const work=transport({send:async()=>{count++;return {invitation_id:3};}});
 await Promise.all([queue.drain(work),queue.drain(work)]);await queue.drain(work);assert.equal(count,1);
 await assert.rejects(queue.save(flight.local_id,flight,fields));
});
test('Django field errors are kept for review and do not retry indefinitely',async()=>{
 const {queue}=await queued();const error={beforeSend:true,response:{status:400,data:{errors:{instructor_email:[{message:'Enter a valid email address.'}]}}}};
 await queue.drain(transport({prepare:async()=>{throw error;}}));
 const row=(await queue.list())[0];assert.equal(row.state,'review');assert.deepEqual(row.errors,error.response.data.errors);
 let called=false;await queue.drain(transport({send:async()=>{called=true;}}));assert.equal(called,false);
 await queue.save(flight.local_id,flight,{...fields,instructor_email:'fixed@example.test'});await queue.enqueue(flight.local_id);await queue.drain(transport());assert.equal((await queue.list())[0].state,'sent');
});
test('authentication, rate limit and service outages preserve the frozen request for retry',async()=>{
 for(const status of [401,408,429,503]){const {queue}=await queued();await assert.rejects(queue.drain(transport({send:async()=>{throw {response:{status}};}})));assert.equal((await queue.list())[0].state,'pending');}
});
test('account change prevents sending or recording a receipt in the wrong account',async()=>{
 const {queue}=await queued();let active=false,sends=0;
 await queue.drain(transport({current:async()=>active,send:async()=>{sends++;}}));assert.equal(sends,0);
 active=true;await queue.drain(transport({current:async()=>active,send:async()=>{active=false;return {invitation_id:8};}}));assert.equal((await queue.list())[0].state,'pending');
});
test('Django chooses the saved flight details and identity defaults; local input cannot override them',async()=>{
 const row={fields:{...fields,completed_date:'2099-01-01',pilot_name:'Spoof',pilot_email:'',instructor_certificate:'fake'},submission_id:'uuid',issuing:false};
 let posted;const client={load:async()=>({can_add:true}),form:async()=>({fields:[{name:'completed_date',value:'2026-12-05'},{name:'pilot_name',value:'Real Pilot'},{name:'pilot_email',value:'pilot@example.test'}]}),preview:async(id,context,value)=>{posted=value;return {valid:true};}};
 const request=await prepareOfflineLesson(client,row,synced);
 assert.equal(posted.completed_date,'2026-12-05');assert.equal(posted.pilot_name,'Real Pilot');assert.equal(posted.pilot_email,'pilot@example.test');assert.equal(posted.instructor_certificate,undefined);assert.equal(request.fields.submission_id,'uuid');
});
test('instructor-issued draft keeps student fields but uses Django instructor prefills',async()=>{
 const row={fields:{...fields,pilot_name:'Student',pilot_email:'student@example.test',instructor_name:'Fake'},submission_id:'uuid',issuing:true};
 const result=await prepareOfflineLesson({load:async()=>({can_add:true}),form:async()=>({fields:[{name:'instructor_name',value:'Signed-in Instructor'}]}),preview:async()=>({valid:true})},row,synced);
 assert.equal(result.context.issuing_instructor,true);assert.equal(result.fields.pilot_name,'Student');assert.equal(result.fields.instructor_name,'Signed-in Instructor');assert.equal(result.fields.instructor_email,undefined);
});
test('server preview must validate before any invitation can be queued for delivery',async()=>{
 await assert.rejects(prepareOfflineLesson({load:async()=>({can_add:true}),form:async()=>({fields:[]}),preview:async()=>({valid:false,errors:{detail_1:[{message:'Required'}]}})}, {fields,submission_id:'id',issuing:false},synced),error=>error.beforeSend && error.response.status===400);
});
test('storage failure does not acknowledge a lesson as queued or sent',async()=>{
 const store=createOfflineLessonQueue({read:async()=>null,write:async()=>{throw new Error('Disk full');},seal:async x=>x,open:async x=>x,uuid:()=> 'id'});
 await assert.rejects(store.save(flight.local_id,flight,fields),/Disk full/);
});
test('a flight deleted or no longer accessible stops for review',async()=>{
 const {queue}=await queued();await queue.drain(transport({resolve:async()=>{throw {response:{status:404,data:{detail:'Flight unavailable'}}};}}));
 assert.equal((await queue.list())[0].state,'review');
});
test('a lesson created elsewhere while offline is reviewed instead of issuing a second request',async()=>{
 let called=false;
 await assert.rejects(prepareOfflineLesson({load:async()=>({can_add:false}),form:async()=>{called=true;}},{fields,submission_id:'id'},synced),error=>error.response.status===409);
 assert.equal(called,false);
});
test('successful receipts retain duplicate protection without retaining lesson text or contact details',async()=>{
 const {queue}=await queued();await queue.drain(transport());const row=(await queue.list())[0];
 assert.equal(row.fields,undefined);assert.equal(row.request,undefined);assert.equal(row.invitation_id,6);
 await assert.rejects(queue.save(flight.local_id,flight,fields));
});
test('instructor-issued lessons retain device signing through queueing and reconnect',async()=>{
 const f=fixture(),queue=f.store();await queue.save(flight.local_id,flight,{detail_1:'Stalls',pilot_name:'Student',pilot_email:'student@example.test'},true);
 await queue.enqueue(flight.local_id);assert.equal((await queue.get(flight.local_id)).signing_method,'account');
 assert.equal((await queue.get(flight.local_id)).message,'Lesson Pending Sync Before Signing');
 const client={load:async()=>({can_add:true}),form:async()=>({fields:[{name:'instructor_email',value:'instructor@example.test'}]}),preview:async()=>({valid:true})};
 let posted;await queue.drain(transport({prepare:(row,record)=>prepareOfflineLesson(client,row,record),send:async request=>{posted=request;return {invitation_id:32};}}));
 assert.equal(posted.signing_method,'account');assert.equal(posted.context.issuing_instructor,true);
 const receipt=await f.store().get(flight.local_id);assert.equal(receipt.signing_method,'account');assert.equal(receipt.message,'Ready to Sign');assert.equal(receipt.invitation_id,32);
});
test('student requests always use the instructor email-link flow',async()=>{
 const f=await queued(),row=await f.queue.get(flight.local_id);assert.equal(row.signing_method,'email');
 const request=await prepareOfflineLesson({load:async()=>({can_add:true}),form:async()=>({fields:[]}),preview:async()=>({valid:true})},row,synced);
 assert.equal(request.signing_method,'email');assert.equal(request.context.issuing_instructor,false);
});
test('editing an unsigned instructor lesson uses a separate operation and preserves the target invitation',async()=>{
 const {offlineLessonKey}=await import('../app/lessons/offlineLessonQueue.mjs');
 const f=fixture(),store=f.store(),key=offlineLessonKey(flight.local_id,42);
 await store.save(key,synced,{detail_1:'Corrected lesson',pilot_name:'Student',pilot_email:'student@example.test'},true,{edit_invitation_id:42});await store.enqueue(key);
 const row=await store.get(key);assert.equal(row.flight.local_id,flight.local_id);assert.equal(row.signing_method,'account');
 let context;
 const client={load:async()=>({can_add:false}),form:async(id,value)=>{context=value;return {fields:[]};},preview:async()=>({valid:true})};
 const request=await prepareOfflineLesson(client,row,synced);
 assert.equal(context.edit_invitation_id,42);assert.equal(request.context.issuing_instructor,true);assert.equal(request.signing_method,'account');
 assert.equal(await store.get(flight.local_id),null);
 await assert.rejects(store.save(flight.local_id,synced,{},true,{edit_invitation_id:42}));
});
