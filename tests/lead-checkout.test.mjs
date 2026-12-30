import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const script = name => readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const app=script('app.js'),flow=script('checkout-flow.js');
const submit=app.slice(app.indexOf("  form.addEventListener('submit', function (evt)"),app.lastIndexOf('})();'));
const url='https://pay.grow.link/example-no-network', id='d'.repeat(64);
const flush=()=>new Promise(r=>setImmediate(r));
async function test(which){
 let handler,log=[],timers=[],nodes={},anchors=[],listeners={},h2s=[],returned=false;
 const node=(tag)=>({value:'',textContent:'',setAttribute(){},replaceChildren(){},addEventListener(){},querySelector(){return null},appendChild(v){if(v.href)anchors.push(v);if(v.tag==='h2')h2s.push(v.textContent)},prepend(){},scrollIntoView(){},tag});
 const document={createElement:node, querySelector:()=>node(),querySelectorAll:()=>[],getElementById:k=>nodes[k]??=node()};
 const response=body=>({ok:body.ok,json:async()=>body});
 const fetch=async endpoint=>{
   const op=endpoint.split('/').pop();log.push(op);
   if(op==='checkout'){
    if(which==='reject')return response({ok:false});
    if(which==='lost')throw Error('lost');
    return response({ok:true,state:which==='waiting'?'checking_payment':'pending',checkout_token:id,payment_url:which==='waiting'?null:url});
   }
   if(op==='checkout-resume'){
    let entry={state:'pending',armed:true,payment_state:'ready',payment_url:url,checkout_token:id};
    if(which==='waiting')entry.payment_state='waiting';
    if(which==='wrongReceipt')entry.checkout_token='e'.repeat(64);
    if(which==='wrongHost')entry.payment_url='https://example.invalid/blocked';
    if(which==='review')entry.payment_state='review';
    if(which==='paid'||returned)Object.assign(entry,{payment_confirmed:true,state:'completed'});
    if(which==='termsChanged')entry.payment_state='terms_changed';
    return response({ok:true,complete_set:which!=='reject',checkouts:which==='reject'?[]:[entry]});
   }
   if(op==='checkout-status')return response({ok:true,state:'pending',payment_confirmed:false});
   throw Error(op);
 };
 const ctx={form:{addEventListener(name,fn){if(name==='submit')handler=fn}},document,addEventListener(evt,fn,opts){listeners[evt]={fn,opts}},fetch,URL,URLSearchParams,
   sessionStorage:{setItem(){}},setTimeout(fn,ms){if(ms<10000)timers.push(fn)},clearTimeout(){},crypto:{randomUUID},clientSubmissionId:randomUUID(),AbortController,formError:node(),
   open(u){log.push('open:'+u);return {location:{set href(dest){assert.equal(dest,url);log.push('navigate')}},close(){log.push('close')}}},
   isSubmitting:false,leadToken:which==='trial'?null:'a'.repeat(64),trialToken:which==='trial'?'b'.repeat(64):null,prefillState:'ready',familyEmbedded:which==='family',turnstileToken:'dummy',validateForm:()=>true,
   canvas:{toDataURL:()=>''},clearAllErrors(){},resetTurnstile(){},setLoadingState(){},showFormError(msg){log.push(msg)},
   normalizeIsraeliId:()=>'',normalizeIsraeliMobilePhone:()=>'',getRadioValue:()=>'',
   EnrollmentPayment:{agreement:()=>({})},ENDPOINT:'https://offline.invalid/api/register'};
 ctx.parent={postMessage(){log.push('family')}};ctx.location={search:'',origin:'https://offline.invalid'};ctx.familyChildToken='demo';
 ctx.window=ctx;
 vm.createContext(ctx);vm.runInContext(flow,ctx);vm.runInContext(submit,ctx);
 handler({preventDefault(){}});
 await flush();while(timers.length) await timers.shift()();
 if(which==='trial')assert.ok(log.includes('navigate'));
 else assert.ok(!log.some(x=>x.startsWith('open:')));
 if(which==='family')assert.deepEqual(log,['checkout','family']);
 if(which==='reject')assert.ok(log.at(-1).includes('שמירת הטופס לא אושרה'));
 if(['lost','success'].includes(which)){
   assert.equal(anchors.length,1);assert.equal(anchors[0].target,'_self');assert.equal(anchors[0].href,url);
   listeners.pagehide.fn();assert.equal(anchors[0].hidden,true);returned=true;
   listeners.pageshow.fn({persisted:true});await flush();assert.equal(anchors.length,1);
   assert.ok(h2s.at(-1).includes('בהצלחה'));
 }else assert.equal(anchors.length,0);
 assert.equal(log.filter(e=>e==='checkout').length,1);
 console.log('PASS',which);
}
for(const name of ['success','lost','reject','waiting','termsChanged','paid','review','wrongReceipt','wrongHost','family','trial'])await test(name);
