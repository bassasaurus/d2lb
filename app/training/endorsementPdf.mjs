// File transport and presentation only. Django owns PDF content and availability.
export function pdfFilename(disposition) {
  const header=String(disposition || '');
  const encoded=/filename\*=UTF-8''([^;]+)/i.exec(header);
  const plain=/filename="([^"]*)"|filename=([^;]+)/i.exec(header);
  let name=plain?.[1] || plain?.[2] || 'Endorsement.pdf';
  if(encoded){try{name=decodeURIComponent(encoded[1].trim());}catch{/* Use the safe fallback. */}}
  name=name.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'-').trim().replace(/[ .]+$/,'').replace(/\.pdf$/i,'');
  let safe='',bytes=0;
  for(const char of name){const point=char.codePointAt(0),size=point<128?1:point<2048?2:point<65536?3:4;if(bytes+size>200)break;safe+=char;bytes+=size;}
  return `${safe.replace(/^[ .]+|[ .]+$/g,'') || 'Endorsement'}.pdf`;
}

export function pdfBytes(response) {
  const type=String(response.headers?.['content-type'] || '').split(';')[0].trim().toLowerCase();
  const value=response.data;
  const bytes=value instanceof ArrayBuffer?new Uint8Array(value):ArrayBuffer.isView(value)?new Uint8Array(value.buffer,value.byteOffset,value.byteLength):null;
  if(type!=='application/pdf' || !bytes || bytes.length<5 || bytes.length>20*1024*1024 ||
    ![37,80,68,70,45].every((value,index)=>bytes[index]===value))throw new Error('The Server Did Not Return a Valid PDF. Please Retry.');
  return bytes;
}

export async function prepareEndorsementPdf({current,download,write}) {
  const assertCurrent=async()=>{if(!await current())throw new Error('Account Changed. Reopen the Endorsement.');};
  await assertCurrent();
  const response=await download();
  await assertCurrent();
  const bytes=pdfBytes(response),name=pdfFilename(response.headers?.['content-disposition']);
  const document=await write(name,bytes);
  try{await assertCurrent();return {...document,name,assertCurrent};}
  catch(error){await document.dispose();throw error;}
}

export function bytesToBase64(bytes){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result='';
  for(let i=0;i<bytes.length;i+=3){
    const a=bytes[i],b=bytes[i+1],c=bytes[i+2];
    result+=alphabet[a>>2]+alphabet[((a&3)<<4)|((b ?? 0)>>4)]+(b===undefined?'=':alphabet[((b&15)<<2)|((c ?? 0)>>6)])+(c===undefined?'=':alphabet[c&63]);
  }
  return result;
}

export function allowedPdfNavigation(url,uri){
  if(url==='about:blank')return true;
  try{const target=new URL(url),own=new URL(uri);return target.protocol==='file:' && own.protocol==='file:' && target.host===own.host && target.pathname===own.pathname && !target.search;}
  catch{return false;}
}
