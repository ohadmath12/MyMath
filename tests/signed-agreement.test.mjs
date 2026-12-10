import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
assert.equal(read('public/enrollment-agreement.js'),read('AgreementView.gs'));
const ctx=vm.createContext({console});
for(const file of ['Code.gs','AgreementView.gs','SignedAgreement.gs']) vm.runInContext(read(file),ctx,{filename:file});
const hash=string=>createHash('sha256').update(string).digest('hex');
const input={client_submission_id:'synthetic-submission',parent_name:'הורה לדוגמה',student_first_name:'תלמיד',student_last_name:'לדוגמה',signature_data_url:'synthetic-png-bytes',lead_token:'fixture'};
const terms={initial_agorot:16000,monthly_agorot:65000,monthly_method:'recurring',service_month:'2026-11-01',payment_flow:'separate',recurring_starts_on:'2026-12-10'};
ctx.checkoutHash_=hash;
const view=t=>ctx.EnrollmentAgreement.view(t,input.parent_name,input.student_first_name+' '+input.student_last_name);
const expected=view(terms);
assert.equal(expected.sections.length,6);
assert.equal(expected.sections[1][1][0],'יתרת דמי הלימוד לחודש נובמבר 2026 היא 160 ש״ח.');
assert.equal(expected.sections[1][1][1],'דמי הלימוד החודשיים להמשך התוכנית הם 650 ש״ח וישולמו בהוראת קבע. מועד החיוב החודשי הראשון הוא 10/12/2026.');
for(const t of [{...terms,deferred_recurring_start:true,initial_agorot:0},
  {...terms,monthly_method:'cash',unpaid_trial_agorot:15000},
  {...terms,new_siblings:true,monthly_agorot:120000},
  {...terms,family_enrollment:true,monthly_agorot:60000,family_monthly_agorot:120000}]) {
  const v=view(t);
  assert.deepEqual(ctx.signedAgreementAtSubmission_(v,input,t).view,v);
}
const snapshot=ctx.signedAgreementAtSubmission_(expected,input,terms);
assert.throws(()=>ctx.signedAgreementAtSubmission_({...expected,sections:[]},input,terms),/changed/);
assert.throws(()=>ctx.signedAgreementAtSubmission_(expected,input,{...terms,initial_agorot:17000}),/changed/);
assert.throws(()=>ctx.storeSignedAgreement_('reg',snapshot,{...input,parent_name:'other'},{}),/identity/);
let finalTrashed=0,saved=0,index,lookup='',exportFailed=false,convertedHtml='',missingImage=false;
let fileId='pdf-id';
const blob={setName(n){this.name=n;return this;},getBytes(){return [1,2,3];},getDataAsString(){return '%PDF-1.4 '+(missingImage?'':'/Subtype /Image');}};
const pdf={getId:()=>fileId,setTrashed:()=>finalTrashed++};
Object.assign(ctx,{
  PropertiesService:{getScriptProperties:()=>({getProperty:()=>'private-test-folder'})},
  DriveApp:{getFolderById:()=>({createFile(b){assert.equal(b.name,'reg.pdf');saved++;return pdf;}})},
  MimeType:{PDF:'application/pdf'},Utilities:{formatDate:()=> '29/11/2026 11:00',getUuid:()=> 'reg',
    base64Encode:bytes=>Buffer.from(bytes).toString('base64'),
    newBlob(html,type) {assert.equal(type,'text/html');convertedHtml=html;return {getAs(mime){assert.equal(mime,'application/pdf');if(exportFailed)throw Error('conversion');return blob;}};}},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},validateRequiredFields_(){},
  normalizePayload_:p=>p,validateNormalizedPayload_(){},decodeSignature_:()=>blob,
  reserveLeadRegistration_:()=>'',findRegistrationByClientSubmissionId_:()=>lookup,
  saveSignature_:()=>({getId:()=>'png-id',getName:()=>'reg.png',setTrashed(){}}),
  appendRegistration_(r){index=r;lookup=r.registration_id;return 2;},
  syncRegistrationToCrm_(){},checkoutRpc_:()=>({terms})
});
function checkOutput(){
  assert.equal(index.signed_agreement_file_id,'pdf-id');
  assert.equal(index.signature_file_id,'png-id');
  assert.equal(blob.name,'reg.pdf');
  assert.match(convertedHtml,/data:image\/png;base64,AQID/);
  assert.ok(convertedHtml.indexOf(snapshot.view.sections[5][1][0])<convertedHtml.indexOf('<img'));
  assert.equal(JSON.parse(index.signed_agreement_snapshot_json).view.sections.length,6);
}
assert.equal(ctx.saveRegistration({...input,agreement_view:expected}).ok,true);checkOutput();
assert.equal(ctx.saveRegistration({...input,agreement_view:expected}).ok,true);
assert.equal(saved,1);
lookup='';ctx.persistRegistration_(input,snapshot,true);checkOutput();
lookup='';ctx.saveRegistration(input);assert.equal(index.signed_agreement_file_id,'');assert.equal(saved,2);
lookup='';exportFailed=true;assert.throws(()=>ctx.persistRegistration_(input,snapshot,true));assert.equal(lookup,'');
exportFailed=false;ctx.persistRegistration_(input,snapshot,true);assert.equal(lookup,'reg');
lookup='';ctx.appendRegistration_=function(r){lookup=r.registration_id;throw Error('lost response');};
assert.throws(()=>ctx.persistRegistration_(input,snapshot,true));assert.equal(finalTrashed,0);
console.log('PASS signed agreement: exact clauses/privacy; payment methods, identity/quote changes, signature placed last, PDF index and legacy fallback, retry after failed export or ambiguous append. Google services simulated.');

missingImage=true;assert.throws(()=>ctx.renderSignedAgreementPdf_(snapshot,blob),/signature_missing/);

for (const first of ['cash','card']) {
 const mixed={...terms,payment_flow:'separate',initial_method:first,monthly_method:first==='cash'?'recurring':'cash'};
 const shown=view(mixed);
 assert.match(shown.sections[1][1][0],first==='cash'?/תשולם במזומן/:/חד־פעמי באשראי/);
 assert.match(shown.sections[1][1][1],first==='cash'?/בהוראת קבע/:/במזומן/);
 assert.deepEqual(ctx.signedAgreementAtSubmission_(shown,input,mixed).view,shown);
 assert.throws(()=>ctx.signedAgreementAtSubmission_(expected,input,mixed),/changed/);
}
