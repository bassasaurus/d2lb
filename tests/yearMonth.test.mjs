import test from 'node:test';
import assert from 'node:assert/strict';
import {yearMonth,yearMonthLabel} from '../app/formatting/yearMonth.mjs';
import {invitationRequest,invitationErrors} from '../app/endorsements/capture.mjs';
const flight={id:42,sync_state:'synced',date:'2026-11-15'};
const values={kind:'BFR',pilot_name:'Pilot',pilot_certificate:'123',pilot_email:'pilot@example.test',aircraft_model:'C172',
 instructor_name:'Instructor',instructor_certificate:'456',instructor_email:'instructor@example.test',instructor_date_type:'RE',instructor_end_date:'2028-02'};
test('month-only display and legacy full-date display use the same month and year',()=>{
 assert.equal(yearMonth('2028-02'),'2028-02');assert.equal(yearMonth('2028-02-29'),'2028-02');
 assert.equal(yearMonthLabel('2028-02'),'Feb 2028');assert.equal(yearMonthLabel('2028-02-29'),'Feb 2028');
 for(const invalid of ['','2026-00','2026-13','0000-01','2026-2'])assert.equal(yearMonth(invalid),'');
});
test('invitations send the chosen month for server normalization and retain the flight day',()=>{
 assert.deepEqual(invitationErrors(values,flight),{});
 const request=invitationRequest(values,flight,'id');
 assert.equal(request.instructor_end_date,'2028-02');assert.equal(flight.date,'2026-11-15');
 assert.ok(invitationErrors({...values,instructor_end_date:'2026-13'},flight).instructor_end_date);
 assert.ok(invitationErrors({...values,instructor_end_date:'2026-02-30'},flight).instructor_end_date);
});
