import test from 'node:test';
import assert from 'node:assert/strict';
import {pdfFilename,pdfBytes,prepareEndorsementPdf} from '../app/training/endorsementPdf.mjs';
const response=()=>({headers:{'content-type':'application/pdf','content-disposition':'attachment; filename="Private Pilot - Student - Signed.pdf"'},data:new TextEncoder().encode('%PDF-1.4\nfixture')});

test('uses Django filenames including Unicode without permitting local path traversal',()=>{
  assert.equal(pdfFilename(response().headers['content-disposition']),'Private Pilot - Student - Signed.pdf');
  assert.equal(pdfFilename("attachment; filename*=UTF-8''Solo%20-%20Jos%C3%A9%20-%20VOID.pdf"),'Solo - José - VOID.pdf');
  const unsafe=pdfFilename('attachment; filename="../../x\\bad\u0000.pdf"');
  assert.doesNotMatch(unsafe,/[\/\\\x00-\x1f]/);
  assert.ok(!unsafe.startsWith('.'));
  assert.equal(pdfFilename(''),'Endorsement.pdf');
  assert.equal(pdfFilename("attachment; filename*=UTF-8''%XX"),'Endorsement.pdf');
  assert.ok(new TextEncoder().encode(pdfFilename('attachment; filename="'+'😀'.repeat(200)+'.pdf"')).length<=204);
});

test('rejects HTML, non-PDF bytes, empty or oversized payloads before writing files',()=>{
  const good=response();assert.equal(pdfBytes(good)[0],37);
  assert.throws(()=>pdfBytes({...good,headers:{'content-type':'text/html'}}));
  assert.throws(()=>pdfBytes({...good,data:new TextEncoder().encode('<html>error</html>')}));
  assert.throws(()=>pdfBytes({...good,data:new Uint8Array()}));
  assert.throws(()=>pdfBytes({...good,data:new Uint8Array(21*1024*1024)}));
});

test('downloads a fresh authenticated response and checks the account around file creation',async()=>{
  let reads=0,writes=0,checks=0;
  const doc=await prepareEndorsementPdf({current:async()=>{checks++;return true;},download:async()=>{reads++;return response();},
    write:async(name,bytes)=>{writes++;assert.ok(name.endsWith('Signed.pdf'));assert.equal(bytes[0],37);return {uri:'file:///cache/test.pdf',dispose:()=>{}};}});
  assert.equal(reads,1);assert.equal(writes,1);assert.equal(checks,3);await doc.assertCurrent();assert.equal(checks,4);
});

test('an account change never opens, writes or retains a previous account PDF',async()=>{
  let writes=0,disposed=0;
  await assert.rejects(prepareEndorsementPdf({current:async()=>false,download:async()=>{assert.fail('No request after logout');},write:async()=>{writes++;}}));
  let checks=0;
  await assert.rejects(prepareEndorsementPdf({current:async()=>++checks===1,download:async()=>response(),write:async()=>{writes++;}}));
  checks=0;
  await assert.rejects(prepareEndorsementPdf({current:async()=>++checks<3,download:async()=>response(),write:async()=>{writes++;return {dispose:()=>{disposed++;}};}}));
  assert.equal(writes,1);assert.equal(disposed,1);
});

test('failed or expired downloads do not create shareable files',async()=>{
  await assert.rejects(prepareEndorsementPdf({current:async()=>true,download:async()=>{throw new Error('Expired');},write:()=>assert.fail('No file should be written')}),/Expired/);
});

test('binary PDF bytes survive temporary-file encoding without corruption',async()=>{
  const {bytesToBase64}=await import('../app/training/endorsementPdf.mjs');
  for(const size of [0,1,2,3,4,256,4097]){
    const bytes=Uint8Array.from({length:size},(_,index)=>index%256);
    assert.equal(bytesToBase64(bytes),Buffer.from(bytes).toString('base64'));
  }
});

test('the viewer only loads its own file and cannot follow network or other-file links',async()=>{
  const {allowedPdfNavigation}=await import('../app/training/endorsementPdf.mjs');
  const uri='file:///cache/private/My Endorsement.pdf';
  assert.equal(allowedPdfNavigation('file:///cache/private/My%20Endorsement.pdf#page=1',uri),true);
  assert.equal(allowedPdfNavigation('about:blank',uri),true);
  for(const target of ['https://example.test/','file:///cache/other.pdf','file:///cache/private/../other.pdf','javascript:alert(1)','file:///cache/private/My%20Endorsement.pdf?upload=1']){
    assert.equal(allowedPdfNavigation(target,uri),false);
  }
});
