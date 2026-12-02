// Presentation buffers only. Django chooses valid fields and validates every request.
export function endorsementModeValues(schema,drafts,issuing,refreshSettings=false) {
  const fresh={submission_id:schema.submission_id,...Object.fromEntries(schema.fields.map(field=>[field.name,String(field.value ?? '')]))};
  const saved=drafts[String(issuing)],other=drafts[String(!issuing)];
  const result=saved?{...fresh,...saved}:fresh;
  if(!saved && other)for(const field of schema.fields){
    if(!field.name.startsWith('pilot_') && !field.name.startsWith('instructor_') && field.name!=='issuer_role' && field.name in other)result[field.name]=other[field.name];
  }
  if(issuing && refreshSettings)for(const name of ['instructor_certificate','instructor_date_type','instructor_end_date','issuer_role']){
    if(name in fresh)result[name]=fresh[name];
  }
  return result;
}
