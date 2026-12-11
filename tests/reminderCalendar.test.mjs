import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {reminderCalendarEvent} from '../app/settings/reminderCalendar.mjs';
import {loadJsxModule} from './helpers/jsxModule.mjs';

test('calendar export uses the server due date as an all-day event through the next date',()=>{
  for(const [due,end] of [['2026-12-31','2027-01-01'],['2028-02-29','2028-03-01'],['2027-03-14','2027-03-15']]) {
    const event=reminderCalendarEvent({kind:'expiration',title:'Medical Certificate',due_date:due,certificate_number:'PRIVATE'});
    assert.equal(event.startDate,`${due}T00:00:00.000Z`);
    assert.equal(event.endDate,`${end}T00:00:00.000Z`);
    assert.equal(event.allDay,true);
    assert.equal(event.timeZone,'UTC');
    assert.equal(event.title,'Medical Certificate');
    assert.ok(!JSON.stringify(event).includes('PRIVATE'));
  }
});

test('milestones, missing dates, and invalid calendar dates have no calendar action',()=>{
  for(const row of [null,{}, {due_date:'2027-02-29'}, {due_date:'2026-02-31'},
    {due_date:'12/10/2026'}, {kind:'flight_time',due_date:'2027-01-01'},
    {kind:'category_class',due_date:'2027-01-01'}])assert.equal(reminderCalendarEvent(row),null);
});

test('calendar opens once for review and does not request calendar access or claim a canceled event was saved',async()=>{
  let calls=0,release;
  const alerts=[];
  const CalendarLink=loadJsxModule(new URL('../app/components/AddToCalendar.js',import.meta.url),{
    react:{...React,useState:value=>[value,()=>{}],useRef:value=>({current:value})},
    'react-native':{Alert:{alert:(...args)=>alerts.push(args)}},
    './PlatformActionButton':'ActionButton',
    'expo-calendar/legacy':{createEventInCalendarAsync:event=>{
      calls++;assert.equal(event.startDate,'2027-01-01T00:00:00.000Z');
      return new Promise(resolve=>{release=resolve;});
    },requestCalendarPermissionsAsync:()=>assert.fail('No calendar access is needed')},
  });
  const tree=CalendarLink({reminder:{title:'Flight Review',due_date:'2027-01-01'}});
  assert.equal(tree.props.title,'Add to Calendar');
  assert.equal(tree.props.variant,'text');
  const first=tree.props.onPress();await tree.props.onPress();
  assert.equal(calls,1);
  release({action:'canceled',id:null});await first;
  assert.deepEqual(alerts,[]);
  assert.equal(CalendarLink({reminder:{title:'No Date'}}),null);
});

test('unavailable calendar support is handled without breaking reminders',async()=>{
  const alerts=[];
  const CalendarLink=loadJsxModule(new URL('../app/components/AddToCalendar.js',import.meta.url),{
    react:{...React,useState:value=>[value,()=>{}],useRef:value=>({current:value})},
    'react-native':{Alert:{alert:(...args)=>alerts.push(args)}},
    './PlatformActionButton':'ActionButton',
    'expo-calendar/legacy':{createEventInCalendarAsync:async()=>{throw new Error('Native module unavailable');}},
  });
  await CalendarLink({reminder:{title:'IPC',due_date:'2027-01-01'}}).props.onPress();
  assert.equal(alerts[0][0],'Could Not Open Calendar');
});
