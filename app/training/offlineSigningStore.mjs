// Basic input-shape validation mirrors Django; final signing authority stays there.
export function signatureDrawingValid(strokes) {
  if(!Array.isArray(strokes) || !strokes.length || strokes.length>200)return false;
  let count=0,min=1,max=0;
  for(const stroke of strokes){
    if(!Array.isArray(stroke) || !stroke.length || stroke.length>4000)return false;
    for(const point of stroke){
      if(!Array.isArray(point) || point.length!==2 || point.some(value=>typeof value!=='number' || !Number.isFinite(value) || value<0 || value>1))return false;
      count++;min=Math.min(min,point[0]);max=Math.max(max,point[0]);
    }
  }
  return count>=2 && count<=20000 && max-min>=.01;
}

// Durable transport state only. Django decides whether a signature is valid.
export function createOfflineSigningStore({read,write,seal,open,now=Date.now}) {
  let serial=Promise.resolve(),flushing=null;
  const edit=work=>{const job=serial.then(async()=>{
    const raw=await read();const state=raw?JSON.parse(await open(raw)):{version:1,requests:{}};
    if(!state || state.version!==1 || !state.requests || typeof state.requests!=='object' || Array.isArray(state.requests)
      || Object.values(state.requests).some(row=>!row || typeof row!=='object' || !row.review || typeof row.review!=='object')){
      throw new Error('Could Not Read Saved Signing Requests.');
    }
    const result=await work(state);if(result?.save){
      const plaintext=JSON.stringify(state);
      if(plaintext.length>1024*1024)throw new Error('Sync Saved Signatures Before Adding More.');
      await write(await seal(plaintext));
    }
    return result?.value;
  });serial=job.catch(()=>{});return job;};
  return {
    review:id=>edit(state=>({value:state.requests[id] || null})),
    list:()=>edit(state=>({value:Object.entries(state.requests).map(([id,row])=>({id:Number(id),title:row.review.display_title || row.review.title,state:row.signature?row.state:'ready',message:row.message || ''}))})),
    async reconcile(fetchReview,current=async()=>true){
      const ready=await edit(state=>({value:Object.keys(state.requests).filter(id=>!state.requests[id].signature)}));
      let offline=false;
      for(let start=0;start<ready.length;start+=4)await Promise.all(ready.slice(start,start+4).map(async id=>{
        if(!await current())return;
        let review,remove=false;
        try{review=await fetchReview(Number(id));remove=review.signed || review.needs_instructor_details;}
        catch(error){
          const status=error.response?.status;
          if([400,403,404,410].includes(status))remove=true;
          else {if(!status || status>=500 || status===408 || status===429)offline=true;return;}
        }
        if(!await current())return;
        await edit(state=>{
          const row=state.requests[id];
          // A signature captured while this check was in flight must survive.
          if(!row || row.signature)return {};
          if(remove)delete state.requests[id];
          else if(review?.body && review?.consent)state.requests[id]={review,loaded:now()};
          return {save:true};
        });
      }));
      return {offline};
    },
    cache:(id,review)=>edit(state=>{
      if(!Number.isSafeInteger(id)||id<1||review.signed || !review.body || !review.consent)throw new Error('Invalid Signing Request.');
      if(!state.requests[id]?.signature)state.requests[id]={review,loaded:now()};
      const unused=Object.keys(state.requests).filter(key=>!state.requests[key].signature).sort((a,b)=>state.requests[a].loaded-state.requests[b].loaded);
      while(unused.length>30)delete state.requests[unused.shift()];
      return {save:true};
    }),
    enqueue:(id,signature)=>edit(state=>{
      const row=state.requests[id];if(!row)throw new Error('Load the Signing Request While Connected First.');
      if(row.signature)return {value:row};
      if(signature.consent!==true || !signatureDrawingValid(signature.strokes) || !signature.signed_at)throw new Error('Draw Your Signature and Confirm.');
      if(JSON.stringify(signature).length>1024*1024)throw new Error('Signature Is Too Large. Clear and Try Again.');
      row.signature=signature;row.state='pending';row.message='Signature Pending Sync';
      return {save:true,value:row};
    }),
    forget:id=>edit(state=>{delete state.requests[id];return {save:true};}),
    drain(send,current=async()=>true){
      if(flushing)return flushing;
      flushing=(async()=>{
        const entries=await edit(state=>({value:Object.entries(state.requests).filter(([,row])=>row.signature && row.state==='pending')}));
        for(const [id,row] of entries){
          if(!await current())return;
          try{
            const result=await send(Number(id),row.signature,row.review);
            if(!await current())return;
            if(result?.signed!==true)throw new Error('Signature Not Confirmed.');
            await edit(state=>{delete state.requests[id];return {save:true};});
          }catch(error){
            if(!await current())return;
            const status=error.response?.status;
            if(status>=400 && status<500 && ![401,408,429].includes(status)){
              await edit(state=>{const active=state.requests[id];if(active){active.state='review';active.message=typeof error.response?.data?.detail==='string'?error.response.data.detail:'Signature Needs Review. Open the Request While Connected.';}return {save:true};});
            }else throw error;
          }
        }
      })().finally(()=>{flushing=null;});return flushing;
    },
  };
}
