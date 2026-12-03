import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const loader=source.slice(source.indexOf('  async function loadLeadPrefill'),source.indexOf('  function createClientSubmissionId'));
function setup(response,edited=[]) {
 const fields={};for(const key of ['parent_name','parent_phone','parent_email','student_first_name','student_last_name','class_name','school_name'])fields[key]={value:'',tagName:'INPUT'};
 fields.school_name={value:'',tagName:'SELECT',options:[],add(option){this.options.push(option);}};
 let resets=0,request,widget;
 const timers=new Map(), requests=[];
 const init=source.slice(source.indexOf('  function initializeTurnstile'),source.indexOf("  window.addEventListener('load', initializeTurnstile)"));
 const retryConfig=source.slice(source.indexOf('  var prefillRetries'),source.indexOf('  var prefillNotice'));
 const ctx=vm.createContext({document:{getElementById:key=>fields[key]},editedPrefillFields:new Set(edited),prefillNotice:{},prefillState:'pending',turnstileToken:'old',leadToken:'a'.repeat(64),ENDPOINT:'https://example.test/api/register',AbortController,
   setTimeout(fn,ms){const id=Symbol();timers.set(id,{fn,ms});return id;},
   clearTimeout(id){timers.delete(id);},
   formError:{textContent:'',classList:new Set()},
   window:{MYTHEMATIX_CONFIG:{turnstileSiteKey:'fixture'},turnstile:{render(selector,config){widget=config;return 0;},reset(){resets++;}}},
   clearFieldError(){},familyAwaitingSecurity:false,
   Option:function(text,value){this.text=text;this.value=value;},fetch:async(url,options)=>{request={url,options};requests.push(JSON.parse(options.body));return typeof response==='function'?response(requests.length):response;},resetTurnstile:()=>resets++});
 ctx.formError.classList.contains=ctx.formError.classList.has;
 ctx.formError.classList.remove=ctx.formError.classList.delete;
 vm.runInContext(retryConfig+loader+init+'; initializeTurnstile();',ctx);
 return {ctx,fields,requests,token:value=>widget.callback(value),timer:()=>{assert.equal(timers.size,1);const [id,t]=[...timers][0];timers.delete(id);t.fn();return t.ms;},run:()=>vm.runInContext("loadLeadPrefill('challenge')",ctx),resets:()=>resets,request:()=>request};
}
test('fills stored fields, preserves edits, supports free-text schools, never fills consent',async()=>{
 const t=setup({ok:true,json:async()=>({ok:true,fields:{student_first_name:'בן',student_last_name:'בהיר',school_name:'בית ספר אחר',parent_phone:'0500000000',signature:'forged'}})},['parent_phone']);
 t.fields.student_last_name.value='User edit';await t.run();assert.equal(t.fields.student_first_name.value,'בן');assert.equal(t.fields.student_last_name.value,'User edit');assert.equal(t.fields.parent_phone.value,'');assert.equal(t.fields.school_name.value,'בית ספר אחר');assert.equal(t.fields.school_name.options.length,1);assert.equal(t.ctx.prefillState,'ready');assert.equal(t.resets(),1);assert.equal(t.request().url,'https://example.test/api/registration-prefill');assert.equal(t.request().options.cache,'no-store');assert.equal(t.fields.signature,undefined);
});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('temporary failure retries with a new challenge and preserves edits without submitting',async()=>{
 const t=setup(n=>n===1?Promise.reject(new Error('network')):{status:200,ok:true,json:async()=>({ok:true,fields:{student_first_name:'fixture',parent_phone:'fixture'}})});
 t.token('first');t.token('duplicate');await flush();
 assert.equal(t.ctx.prefillState,'waiting');assert.equal(t.requests.length,1);t.token('stale');
 t.fields.parent_phone.value='edited';t.ctx.formError.textContent=t.ctx.prefillNotice.textContent;t.ctx.formError.classList.add('visible');
 assert.equal(t.timer(),1500);assert.equal(t.resets(),1);t.token('fresh');await flush();
 assert.equal(t.ctx.prefillState,'ready');assert.equal(t.ctx.formError.textContent,'');
 assert.deepEqual(t.requests.map(r=>r.turnstile_token),['first','fresh']);
 assert.equal(t.fields.parent_phone.value,'edited');assert.equal(t.fields.student_first_name.value,'fixture');
 assert.equal(t.resets(),2);t.token('for-submit');assert.equal(t.ctx.turnstileToken,'for-submit');assert.equal(t.requests.length,2);
});
test('rate limit waits a minute and persistent failure stops after three attempts',async()=>{
 const t=setup({status:429,ok:false,json:async()=>({ok:false})});
 for(let i=0;i<3;i++){t.token('token'+i);await flush();if(i<2)assert.equal(t.timer(),60000);}
 assert.equal(t.ctx.prefillState,'failed');assert.equal(t.resets(),2);t.token('extra');assert.equal(t.requests.length,3);
 assert.match(source,/leadToken && prefillState !== 'ready'/);
});
test('invalid request is terminal',async()=>{
 const t=setup({status:400,ok:false,json:async()=>({ok:false})});await t.run();
 assert.equal(t.ctx.prefillState,'failed');assert.equal(t.resets(),0);
});
