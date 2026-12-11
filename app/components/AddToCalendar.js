import React,{useRef,useState} from 'react';
import {Alert} from 'react-native';
import PlatformActionButton from './PlatformActionButton';
import {reminderCalendarEvent} from '../settings/reminderCalendar.mjs';

export default function AddToCalendar({reminder,style}) {
  const [busy,setBusy]=useState(false),opening=useRef(false);
  const event=reminderCalendarEvent(reminder);
  if(!event)return null;
  return <PlatformActionButton title="Add to Calendar" variant="text"
    style={[style,{alignSelf:'flex-start',justifyContent:'flex-start',paddingLeft:0}]} disabled={busy}
    accessibilityLabel={`Add ${event.title} to Calendar`} onPress={async()=>{
      if(opening.current)return;
      opening.current=true;setBusy(true);
      try{
        // Load on demand so older development clients remain usable until rebuilt.
        const Calendar=require('expo-calendar/legacy');
        // System UI handles calendar selection and confirmation; no calendar reads.
        await Calendar.createEventInCalendarAsync(event);
      }catch{
        Alert.alert('Could Not Open Calendar','Check that a calendar app is available and Direct2Logbook is up to date.');
      }finally{opening.current=false;setBusy(false);}
    }} />;
}
