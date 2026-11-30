import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {createEndorsementStore,drainEndorsements} from '../app/endorsements/store.mjs';
import {signedRequest,endorsementText,captureErrors,invitationErrors,invitationRequest} from '../app/endorsements/capture.mjs';
const flight={local_id:'local-flight',date:'11/01/2026',aircraft_type:'C172'};
const values={kind:'BFR',pilot_name:'Pat Pilot',pilot_grade:'Private Pilot',pilot_certificate:'12345',pilot_email:'pilot@example.test',aircraft_model:'Cessna 172',instructor_name:'Indy Instructor',instructor_certificate:'67890CFI',instructor_email:'instructor@example.test',instructor_date_type:'RE',instructor_end_date:'2027-11-30'};
const strokes=[[[.1,.2],[.3,.4],[.7,.2]]];
const request=(id='operation-1')=>signedRequest(values,flight,strokes,true,()=>id,()=> '2026-11-02T00:00:00Z');
function fixture(){
 const saved=new Map(),key=randomBytes(32);
 const storage={getItem:async k=>saved.get(k) || null,setItem:async(k,v)=>saved.set(k,v),removeItem:async k=>saved.delete(k),getAllKeys:async()=>[...saved.keys()]};
 const seal=async(scope,value)=>{const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(scope));const body=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64');};
 const open=async(scope,value)=>{const bytes=Buffer.from(value,'base64'),cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));cipher.setAAD(Buffer.from(scope));cipher.setAuthTag(bytes.subarray(12,28));return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString());};
 return {saved,store:createEndorsementStore(storage,seal,open)};
}
const response=(capture)=>({endorsement:{id:17,flight_index:42,submission_id:capture.submission_id,fingerprint:'a'.repeat(64),kind:capture.kind,signed_at:capture.signed_at}});

test('BFR and IPC text matches FAA template and excludes the correlation index',()=>{
 assert.equal(endorsementText(values,flight),'I certify that Pat Pilot, Private Pilot, 12345, has satisfactorily completed a flight review of 14 CFR § 61.56(a) on Nov 1, 2026.');
 assert.match(endorsementText({...values,kind:'IPC'},flight),/in a Cessna 172 aircraft on Nov 1, 2026/);
 assert.match(endorsementText({...values,kind:'IPC'},{...flight,simulator:true,device_type:'FFS'}),/full flight simulator/);
 assert.doesNotMatch(endorsementText(values,{...flight,id:987654}),/987654/);
 assert.ok(captureErrors(values,flight,strokes,false).consent);
 assert.ok(captureErrors(values,flight,[],true).signature);
 assert.ok(captureErrors({...values,instructor_end_date:'2026-02-30'},flight,strokes,true).instructor_end_date);
});

test('offline signed records persist encrypted and are isolated by account',async()=>{
 const {saved,store}=fixture();await store.save('one',flight,request());
 assert.equal((await store.list('one'))[0].request.expected_body,request().expected_body);
 assert.deepEqual(await store.list('two'),[]);
 for(const value of saved.values()){assert.ok(!value.includes('Pat Pilot'));assert.ok(!value.includes('strokes'));}
 await assert.rejects(store.save('one',flight,request()),/already saved/);
});

test('endorsement waits for its flight and preserves the signed request across lost responses',async()=>{
 const {store}=fixture();await store.save('one',flight,request());const sent=[];
 const options={store,scope:'one',isCurrent:async()=>true,send:async(id,data)=>{sent.push({id,data});if(sent.length===1)throw new Error('connection lost');return response(data);}};
 await drainEndorsements({...options,flights:[{...flight,sync_state:'pending_create'}]});assert.equal(sent.length,0);
 await assert.rejects(drainEndorsements({...options,flights:[{...flight,id:42,sync_state:'synced'}]}));
 await drainEndorsements({...options,flights:[{...flight,id:42,sync_state:'synced'}]});
 assert.deepEqual(sent[0],sent[1]);assert.equal(sent[1].id,42);assert.equal((await store.list('one'))[0].state,'synced');
});

test('account changes prevent sending or acknowledging another accounts capture',async()=>{
 const {store}=fixture();await store.save('one',flight,request());let sends=0;
 await assert.rejects(drainEndorsements({store,scope:'one',flights:[{...flight,id:42,sync_state:'synced'}],isCurrent:async()=>false,send:async()=>{sends++;}}),/Account changed/);
 assert.equal(sends,0);assert.equal((await store.list('one'))[0].state,'pending');
});

test('temporary token scope migrates without losing the immutable capture',async()=>{
 const {store}=fixture();await store.save('temporary',flight,request());await store.moveScope('temporary','account');
 assert.deepEqual(await store.list('temporary'),[]);assert.deepEqual((await store.list('account'))[0].request,request());
});

test('bad acknowledgements keep the original local capture and validation errors stop automatic retries',async()=>{
 const {store}=fixture();await store.save('one',flight,request());
 await assert.rejects(store.acknowledge('one','operation-1',{id:17,submission_id:'other',fingerprint:'a'.repeat(64)}));
 await drainEndorsements({store,scope:'one',flights:[{...flight,id:42,sync_state:'synced'}],isCurrent:async()=>true,send:async()=>{throw {response:{status:400}};}});
 const row=(await store.list('one'))[0];assert.equal(row.state,'needs_review');assert.deepEqual(row.request,request());
 let sends=0;await drainEndorsements({store,scope:'one',flights:[{...flight,id:42,sync_state:'synced'}],isCurrent:async()=>true,send:async()=>{sends++;}});assert.equal(sends,0);
});


test('instructor invitations omit pilot-device signatures, consent and certificate-level selection',()=>{
 const details={...values};delete details.pilot_grade;
 assert.deepEqual(invitationErrors(details,{...flight,id:42,sync_state:'synced'}),{});
 const invitation=invitationRequest(details,{...flight,id:42,sync_state:'synced'},'request-id');
 assert.equal(invitation.submission_id,'request-id');
 for(const key of ['strokes','consent','signed_at','pilot_grade','verification_code']) assert.equal(Object.hasOwn(invitation,key),false);
 assert.equal(invitation.pilot_certificate,values.pilot_certificate);
 assert.match(endorsementText(details,flight),/Pat Pilot, 12345,/);
});
test('instructor invitations require a saved synced training record and valid details',()=>{
 assert.match(invitationErrors(values,{...flight,id:null}).flight,/Sync this flight/);
 assert.match(invitationErrors(values,{...flight,sync_state:'pending'}).flight,/Sync this flight/);
 assert.throws(()=>invitationRequest({...values,instructor_email:''},flight,'id'));
});
