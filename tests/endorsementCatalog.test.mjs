import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogRequest, catalogURL, invitationURL, selectKind, applyFieldRules, readableErrors} from '../app/endorsements/catalog.mjs';

test('Training and Flight Detail use distinct server catalog and invitation entry points',()=>{
  assert.equal(catalogURL(),'/api/mobile/endorsements/catalog/');
  assert.equal(catalogURL({id:42}),'/api/mobile/endorsements/catalog/?flight_id=42');
  assert.equal(invitationURL(),'/api/mobile/endorsements/invite/');
  assert.equal(invitationURL({id:42}),'/api/mobile/flights/42/endorsements/invite/');
});
test('changing template clears previous specific details and uses server defaults without calculating expiry',()=>{
  const result=selectKind({pilot_name:'Pilot',detail_1:'Old test',weather_limitations:'Old limits',authorization_days:'3',issuer_role:'old'},
    {kind:'A06',fields:[{name:'authorization_days',initial:90},{name:'weather_limitations'},{name:'issuer_role',choices:[['flight_instructor','Instructor']]}]});
  assert.equal(result.pilot_name,'Pilot');assert.equal(result.detail_1,undefined);
  assert.equal(result.authorization_days,'90');assert.equal(result.weather_limitations,'');
  assert.equal(result.issuer_role,'flight_instructor');assert.equal(result.authorization_expires,undefined);
});
test('request retains weather and automatically binds originating flight',()=>{
  const values={kind:'A06',authorization_days:'14',weather_limitations:'5 SM; 8 kt crosswind'};
  assert.deepEqual(catalogRequest(values,{id:42},'request-id'),{...values,submission_id:'request-id',origin_flight_id:42,flight_index:42});
  assert.equal(catalogRequest(values,null,'request-id').flight_index,undefined);
  assert.equal(values.flight_index,undefined);
});
test('server validation errors remain readable without duplicate messages',()=>{
  assert.equal(readableErrors({errors:{pilot_name:[{message:'Required'}],weather_limitations:[{message:'Required'}],authorization_days:[{message:'Maximum 90 days'}]}}),'Required Maximum 90 days');
});
test('conditional authorization fields follow server airspace rules without computing dates',()=>{
  const entry={kind:'A16',endorsement_date_default:'2026-11-28',fields:[
    {name:'detail_3',initial:'OTHER'},
    {name:'authorization_days',initial:90,visible_when:{field:'detail_3',values:['B','C','D']}}
  ]};
  const other=selectKind({},entry);
  assert.equal(other.authorization_days,'');
  assert.equal(other.completed_date,'2026-11-28');
  assert.equal(other.authorization_expires,undefined);
  entry.fields[0].initial='B';
  assert.equal(selectKind({},entry).authorization_days,'90');
});

test('server-derived labels and conditional issuer fields follow edits without mobile business calculations',()=>{
  const entry={fields:[{name:'detail_2',derived_from:{field:'detail_1',values:{'(2)':'Flight Instructor','(3)':'Instrument Instructor'}}},
    {name:'designation_expiration',visible_when:{field:'issuer_role',values:['designated_examiner']}}]};
  const old={detail_1:'(2)',detail_2:'Flight Instructor',issuer_role:'designated_examiner',designation_expiration:'2027-01-31'};
  const updated=applyFieldRules({...old,detail_1:'(3)',issuer_role:'faa_asi'},entry,old);
  assert.equal(updated.detail_2,'Instrument Instructor');
  assert.equal(updated.designation_expiration,'');
  assert.equal(old.designation_expiration,'2027-01-31');
  assert.equal(updated.authorization_expires,undefined);
});
