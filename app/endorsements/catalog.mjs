// The server owns template wording, qualifications and expiry calculations.
export const catalogURL = flight => `/api/mobile/endorsements/catalog/${flight?.id ? `?flight_id=${flight.id}` : ''}`;
export const invitationURL = flight => flight?.id ? `/api/mobile/flights/${flight.id}/endorsements/invite/` : '/api/mobile/endorsements/invite/';
export function applyFieldRules(values, entry, previous=values) {
  const next={...values};
  for(const field of entry?.fields || []) {
    if(field.derived_from)next[field.name]=field.derived_from.values[next[field.derived_from.field]] || '';
    const rule=field.visible_when;if(!rule)continue;
    if(!rule.values.includes(next[rule.field]))next[field.name]='';
    else if(!rule.values.includes(previous[rule.field]))next[field.name]=String(field.initial ?? '');
  }
  return next;
}
export function selectKind(values, entry) {
  const next = Object.fromEntries(Object.entries(values).filter(([key]) => !key.startsWith('detail_') && !['authorization_days','weather_limitations','issuer_role'].includes(key)));
  next.kind = entry.kind;
  if(entry.endorsement_date_default)next.completed_date=entry.endorsement_date_default;
  for (const field of entry.fields) next[field.name] = field.initial != null ? String(field.initial) : field.name==='issuer_role' ? field.choices[0][0] : '';
  return applyFieldRules(next,entry);
}
export function catalogRequest(values, flight, submission) {
  return {...values, submission_id:submission, ...(flight?.id ? {origin_flight_id:flight.id, flight_index:flight.id} : {})};
}
export function readableErrors(data) {
  return Object.values(data?.errors || {}).flat().map(item=>item.message).filter((value,index,all)=>all.indexOf(value)===index).join(' ');
}
