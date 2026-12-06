import api from '../api/axiosConfig';
import {flightLessonMetadata} from '../forms/flightIndex.mjs';
import { session } from '../auth/session';
import { flightStore, flightScope, tokenPartition } from '../storage/flights';

export async function lessonApi() {
  const partition=await tokenPartition(), token=await session.getToken(), scope=await flightScope();
  const version=session.snapshot().version;
  const current=async()=>{
    const activePartition=await tokenPartition(),snapshot=session.snapshot();
    return snapshot.version===version && snapshot.token===token && activePartition===partition;
  };
  const request=async(method,path,data,config={})=>{
    if (!await current()) throw new Error('Account changed.');
    const response=await api.request({...config,method,url:path,data,pinnedToken:token});
    if (!await current()) throw new Error('Account changed.');
    return response.data;
  };
  return {scope,current,
    certificateProgress:(selection,signal)=>request('get','/api/mobile/certificate-progress/',undefined,{params:selection,signal}),
    confirmRequirement:(fields)=>request('post','/api/mobile/certificate-progress/',fields),
    progressFlight:async(id)=>{
      const server=await request('get',`/api/flights/${id}/`),store=await flightStore();
      await store.cacheFlight(scope,server);
      await store.applyLessonStatuses(scope,[server]);
      const local=(await store.list(scope)).find(row=>row.id===id);
      if(!local)throw new Error('Flight Is No Longer Available on This Device. Retry When Connected.');
      return {...server,...local,...flightLessonMetadata(server)};
    },
    trainingUpdates:(section,signal)=>request('get','/api/mobile/training-updates/',undefined,{params:{section},signal}),
    groundTraining:(page,signal,scope='received')=>request('get','/api/mobile/ground-training/',undefined,{params:{page,scope},signal}),
    groundRecord:(id)=>request('get',`/api/mobile/ground-training/${id}/`),
    signingReview:(id)=>request('get',`/api/mobile/instructor/invitations/${id}/sign/`),
    completeInstructorDetails:(id,fields)=>request('post',`/api/mobile/instructor/invitations/${id}/sign/`,{action:'instructor_details',fields}),
    signHere:(id,fields)=>request('post',`/api/mobile/instructor/invitations/${id}/sign/`,fields),
    instructorLessons:(page,signal)=>request('get','/api/mobile/instructor/',undefined,{params:{section:'lessons',page},signal}),
    instructorAvailability:async()=>{
      const result=await request('get','/api/mobile/instructor/',undefined,{params:{availability:1}});
      if(await current())await (await flightStore()).cacheReference(scope,'instructor-availability',[{enabled:result.enabled===true}]);
      return result;
    },
    instructorResult:(id)=>request('get',`/api/mobile/instructor/${id}/result/`),
    resultPreview:(id,fields,signal)=>request('post',`/api/mobile/instructor/${id}/result/`,{action:'preview',fields},{signal}),
    resultSave:(id,fields)=>request('post',`/api/mobile/instructor/${id}/result/`,{action:'save',fields}),
    catalog:()=>request('get','/api/mobile/endorsements/catalog/'),
    endorsementForm:(kind,signal,issuing=false,context={})=>request('get','/api/mobile/endorsements/form/',undefined,{params:{kind,issuing_instructor:issuing?1:0,...context},signal}),
    endorsementPreview:(kind,fields,signal,issuing=false,context={})=>request('post','/api/mobile/endorsements/form/',{kind,action:'preview',fields,issuing_instructor:issuing,...context},{signal}),
    endorsementSend:(kind,fields,issuing=false,method='email',context={})=>request('post','/api/mobile/endorsements/form/',{kind,action:'invite',fields,issuing_instructor:issuing,signing_method:method,...context}),
    training:(tab,page,signal)=>request('get',tab==='instructor'?'/api/mobile/instructor/':tab==='lessons'?'/api/mobile/lessons/':'/api/mobile/endorsements/',undefined,{params:{page},signal}),
    lesson:(id)=>request('get',`/api/mobile/lessons/${id}/`),
    load:(id)=>request('get',`/api/mobile/flights/${id}/lessons/`),
    form:(id,context,signal)=>request('get',`/api/mobile/flights/${id}/lesson-form/`,undefined,{params:context,signal}),
    preview:(id,context,fields,signal)=>request('post',`/api/mobile/flights/${id}/lesson-form/`,{action:'preview',context,fields},{signal}),
    send:(id,context,fields,signing_method='email')=>request('post',`/api/mobile/flights/${id}/lesson-form/`,{action:'invite',context,fields,signing_method}),
    resend:(id)=>request('post',`/api/mobile/endorsements/invitations/${id}/resend/`,{}),
  };
}
