// Transport and draft persistence only. Django owns lesson validation and issuance.
export function offlineLessonKey(localId,editId){
  return editId?`${localId}:invitation:${editId}`:localId;
}
export function createOfflineLessonQueue({read,write,seal,open,uuid,now=()=>new Date().toISOString()}) {
  let serial=Promise.resolve(),flushing=null;
  const edit=work=>{
    const next=serial.then(async()=>{
      const raw=await read(),state=raw?JSON.parse(await open(raw)):{version:1,rows:{}};
      if(state.version!==1 || !state.rows || typeof state.rows!=='object' || Array.isArray(state.rows))throw new Error('Could Not Read Saved Lessons.');
      const result=await work(state);
      if(result.save){const value=JSON.stringify(state);if(value.length>1024*1024)throw new Error('Sync Saved Lessons Before Adding More.');await write(await seal(value));}
      return result.value;
    });serial=next.catch(()=>{});return next;
  };
  const copy=value=>JSON.parse(JSON.stringify(value));
  return {
    get:key=>edit(state=>({value:copy(state.rows[key] || null)})),
    list:()=>edit(state=>({value:copy(Object.values(state.rows))})),
    save:(key,flight,fields,issuing=false,context={})=>edit(state=>{
      const editId=context.edit_invitation_id;
      if(Object.keys(context).some(name=>name!=='edit_invitation_id') || (editId!==undefined && (!Number.isSafeInteger(editId) || editId<1)))throw new Error('Reopen Lesson Details Before Editing.');
      if(!key || !flight?.local_id || key!==offlineLessonKey(flight.local_id,editId))throw new Error('Reopen the Flight Before Entering Lesson Details.');
      const old=state.rows[key];
      if(old && !['draft','review'].includes(old.state))throw new Error('This Lesson Request Is Already Queued or Sent.');
      if(old?.request)throw new Error('Review This Request While Connected Before Changing It.');
      const row={...old,key,context:copy(context),flight:{local_id:flight.local_id,id:flight.id,index:flight.logbook_number,date:flight.date,aircraft_type:flight.aircraft_type},
        submission_id:old?.submission_id || uuid(),fields:copy(fields),issuing:!!issuing,signing_method:issuing?'account':'email',state:'draft',message:'Draft Saved on This Device',errors:null,updated_at:now()};
      if(!old && Object.values(state.rows).filter(row=>row.state!=='sent').length>=100)throw new Error('Review Saved Lessons Before Adding More.');
      state.rows[key]=row;return {save:true,value:copy(row)};
    }),
    enqueue:key=>edit(state=>{
      const row=state.rows[key];if(!row)throw new Error('Save Lesson Details First.');
      if(row.state==='sent' || row.state==='pending')return {value:copy(row)};
      row.state='pending';row.message=row.signing_method==='account'?'Lesson Pending Sync Before Signing':'Signature Request Pending Sync';row.errors=null;
      return {save:true,value:copy(row)};
    }),
    drain({resolve,prepare,send,current=async()=>true}){
      if(flushing)return flushing;
      flushing=(async()=>{
        const rows=await edit(state=>({value:copy(Object.values(state.rows).filter(row=>row.state==='pending'))}));
        for(const row of rows){
          if(!await current())return;
          try{
            const flight=await resolve(row);
            if(!await current())return;
            if(!flight || flight.sync_state!=='synced' || !Number.isSafeInteger(flight.id) || flight.id<1)continue;
            // Freeze the exact request before POST, including the stable submission ID.
            // A lost response must never rebuild a request using changed defaults.
            const request=row.request || await prepare(row,flight);
            if(!await current())return;
            await edit(state=>{state.rows[row.key].request=request;return {save:true};});
            const result=await send(request);
            if(!await current())return;
            if(!Number.isSafeInteger(result?.invitation_id) || result.invitation_id<1)throw new Error('Could Not Confirm the Lesson Request.');
            await edit(state=>{
              state.rows[row.key]={key:row.key,context:row.context,flight:row.flight,submission_id:row.submission_id,issuing:row.issuing,
                signing_method:request.signing_method || 'email',state:'sent',
                message:request.signing_method==='account'?'Ready to Sign':'Awaiting Instructor Signature',invitation_id:result.invitation_id,updated_at:now()};
              const receipts=Object.values(state.rows).filter(item=>item.state==='sent').sort((a,b)=>a.updated_at.localeCompare(b.updated_at));
              while(receipts.length>100)delete state.rows[receipts.shift().key];
              return {save:true};
            });
          }catch(error){
            if(!await current())return;
            const status=error.response?.status;
            if(status>=400 && status<500 && ![401,408,429].includes(status)){
              await edit(state=>{const saved=state.rows[row.key];saved.state='review';
                saved.message=typeof error.response?.data?.detail==='string'?error.response.data.detail:'Lesson Details Need Review Before Sending.';
                saved.errors=error.response?.data?.errors || null;
                // Only preflight validation failures are known to have no side effects.
                if(error.beforeSend)delete saved.request;
                return {save:true};});
            }else throw error;
          }
        }
      })().finally(()=>{flushing=null;});return flushing;
    },
  };
}

export async function prepareOfflineLesson(client,row,flight){
  const context={...row.context,issuing_instructor:row.issuing};
  const snapshot=await client.load(flight.id);
  if(snapshot.can_add!==true && !context.edit_invitation_id){
    const error=new Error('Review Existing Lesson Details.');error.beforeSend=true;
    error.response={status:409,data:{detail:'This Flight Already Has a Lesson or Signature Request. Review Lesson Details While Connected.'}};throw error;
  }
  const schema=await client.form(flight.id,context);
  const editable=row.issuing?['detail_1','pilot_name','pilot_email']:['detail_1','instructor_email'];
  const fields={...Object.fromEntries(schema.fields.map(field=>[field.name,String(field.value ?? '')])),
    ...Object.fromEntries(editable.filter(name=>Object.hasOwn(row.fields,name)).map(name=>[name,row.fields[name]])),submission_id:row.submission_id};
  const preview=await client.preview(flight.id,context,fields);
  if(preview.valid!==true){
    const error=new Error('Lesson Details Need Review.');error.beforeSend=true;
    error.response={status:400,data:{detail:'Lesson Details Need Review Before Sending.',errors:preview.errors}};throw error;
  }
  return {flightId:flight.id,context,fields,signing_method:row.signing_method || 'email'};
}
