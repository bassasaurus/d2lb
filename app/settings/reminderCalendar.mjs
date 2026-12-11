import {isMilestone} from './reminderPresentation.mjs';

export function reminderCalendarEvent(reminder) {
  const date=reminder?.due_date;
  if(!reminder || isMilestone(reminder) || !/^\d{4}-\d{2}-\d{2}$/.test(date || ''))return null;
  const start=new Date(`${date}T00:00:00.000Z`);
  if(!Number.isFinite(start.getTime()) || start.toISOString().slice(0,10)!==date)return null;
  const end=new Date(start);end.setUTCDate(end.getUTCDate()+1);
  return {
    title:String(reminder.title || (reminder.medical?'Medical Certificate':'Direct2Logbook Reminder')).replace(/[\r\n]+/g,' ').slice(0,200),
    startDate:start.toISOString(),endDate:end.toISOString(),allDay:true,timeZone:'UTC',
    notes:'Created from Direct2Logbook. Changes to the reminder do not update this calendar event.',
  };
}
