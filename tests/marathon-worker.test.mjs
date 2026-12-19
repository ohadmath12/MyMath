import {test} from 'node:test';import assert from 'node:assert/strict';import {handleRequest} from '../src/worker.mjs';
const env={MARATHON_SCRIPT_URL:'https://example.test/marathon',MARATHON_GATEWAY_SECRET:'secret',TURNSTILE_SECRET:'ts',TURNSTILE_EXPECTED_HOSTNAMES:'ohadmath12.github.io',REGISTRATION_RATE_LIMITER:{limit:async()=>({success:true})}};
test('event ID passes but private grant and server snapshots cannot be forged',async()=>{
 const r=await handleRequest(req({turnstile_token:'t',form_version:2,registration_event_id:'event',registration_event_grant_id:'forged',registrationEventGrantId:'forged',eventSnapshot:{},received_agorot:10000}),env,async(url,opts)=>{
  if(url.includes('siteverify'))return Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'});
  const p=JSON.parse(opts.body).payload;assert.equal(p.registration_event_id,'event');
  for(const field of ['registration_event_grant_id','registrationEventGrantId','eventSnapshot','received_agorot'])assert.equal(p[field],undefined);
  return Response.json({ok:true,paymentStatus:'pending'});
 });assert.equal(r.status,200);
});
function req(body){return new Request('https://worker.test/api/marathon',{method:'POST',headers:{Origin:'https://ohadmath12.github.io','Content-Type':'text/plain'},body:JSON.stringify(body)});}
test('catalog only returns public event fields',async()=>{const r=await handleRequest(new Request('https://worker.test/api/marathons'),env,async(url,opts)=>{assert.equal(JSON.parse(opts.body).payload.operation,'marathon_catalog');return Response.json({ok:true,events:[{id:'m1',name:'אירוע',price:80,phone:'private',notes:'private'}]});});assert.deepEqual(await r.json(),{ok:true,events:[{id:'m1',name:'אירוע',price:80}]});});
test('marathon route verifies correct challenge and strips forged operations',async()=>{let calls=0;const r=await handleRequest(req({turnstile_token:'token',client_submission_id:'test',event_id:'m1',quoted_price:80,operation:'privileged',gateway_secret:'forged',status:'paid'}),env,async(url,opts)=>{calls++;if(url.includes('siteverify'))return Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'});const data=JSON.parse(opts.body);assert.equal(data.gateway_secret,'secret');assert.equal(data.payload.operation,'marathon_intake');assert.equal(data.payload.status,undefined);assert.equal(data.payload.gateway_secret,undefined);return Response.json({ok:true,student_id:'private'});});assert.equal(calls,2);assert.deepEqual(await r.json(),{ok:true});});
test('wrong challenge does not reach storage',async()=>{let calls=0;const r=await handleRequest(req({turnstile_token:'t'}),env,async()=>{calls++;return Response.json({success:true,hostname:'ohadmath12.github.io',action:'registration'});});assert.equal(r.status,403);assert.equal(calls,1);});
test('honeypot is verified then discarded',async()=>{let calls=0;const r=await handleRequest(req({turnstile_token:'t',honeypot:'bot'}),env,async()=>{calls++;return Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'});});assert.equal(calls,1);assert.deepEqual(await r.json(),{ok:true});});
test('errors are generic; expired quote is explicit',async()=>{const r=await handleRequest(req({turnstile_token:'t'}),env,async(url)=>url.includes('siteverify')?Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'}):Response.json({ok:false,code:'event_changed',private:'secret'}));assert.equal(r.status,409);assert.equal((await r.json()).code,'event_changed');});
test('null, oversized, foreign-origin and missing secret requests fail closed',async()=>{const noFetch=()=>{throw Error('must not fetch');};assert.equal((await handleRequest(req(null),env,noFetch)).status,400);assert.equal((await handleRequest(req({x:'x'.repeat(9000)}),env,noFetch)).status,413);assert.equal((await handleRequest(new Request('https://worker.test/api/marathons',{headers:{Origin:'https://evil.test'}}),env,noFetch)).status,403);assert.equal((await handleRequest(req({}),{...env,MARATHON_GATEWAY_SECRET:''},noFetch)).status,503);});
test('general request fields pass through while administrative fields cannot be forged',async()=>{const r=await handleRequest(req({turnstile_token:'t',request_kind:'interest',exam_date:'2099-02-20',school_city:'עיר',campaign:'fake',participantId:'fake',price:1}),env,async(url,opts)=>{if(url.includes('siteverify'))return Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'});const p=JSON.parse(opts.body).payload;assert.equal(p.request_kind,'interest');assert.equal(p.exam_date,'2099-02-20');assert.equal(p.school_city,'עיר');assert.equal(p.campaign,undefined);assert.equal(p.participantId,undefined);assert.equal(p.price,undefined);return Response.json({ok:true});});assert.equal(r.status,200);});

test('v2 exposes only validated server checkout; forged input quote is stripped',async()=>{
 const r=await handleRequest(req({turnstile_token:'t',form_version:2,checkout:{amount:1,url:'https://evil.test'}}),env,async(url,opts)=>{if(url.includes('siteverify'))return Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'});assert.equal(JSON.parse(opts.body).payload.checkout,undefined);return Response.json({ok:true,paymentStatus:'ready',payment:{amount:100,url:'https://pay.grow.link/test',secret:'private'},student:'private'});});
 assert.deepEqual(await r.json(),{ok:true,paymentStatus:'ready',payment:{amount:100,url:'https://pay.grow.link/test'}});
});
for(const url of ['https://pay.grow.link.evil.test/x','javascript:alert(1)','https://user:password@pay.grow.link/x'])test('invalid checkout is withheld: '+url,async()=>{
 const r=await handleRequest(req({turnstile_token:'t',form_version:2}),env,async(u)=>u.includes('siteverify')?Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'}):Response.json({ok:true,paymentStatus:'ready',payment:{amount:100,url}}));assert.equal(r.status,502);assert.equal((await r.json()).payment,undefined);
});
test('cash response has amount but never exposes a checkout URL',async()=>{const r=await handleRequest(req({turnstile_token:'t',form_version:2,invitation_token:'a'.repeat(64)}),env,async(url,opts)=>{if(url.includes('siteverify'))return Response.json({success:true,hostname:'ohadmath12.github.io',action:'marathon'});assert.equal(JSON.parse(opts.body).payload.invitation_token,'a'.repeat(64));return Response.json({ok:true,paymentStatus:'cash',amount:75,payment:{amount:100,url:'https://pay.grow.link/stale'}});});assert.deepEqual(await r.json(),{ok:true,paymentStatus:'cash',amount:75});});
test('a personal credit invitation resumes with only its validated status and payment',async()=>{
 const read=async context=>{
  const response=await handleRequest(req({operation:'marathon_returning_context',invitation_token:'a'.repeat(64)}),env,
   async()=>Response.json({ok:true,context}));
  return {status:response.status,body:await response.json()};
 };
 for(const paymentStatus of ['pending','review','recorded','paid_unassigned','ready']){
  const payment={amount:120,url:'https://ohad-lavon.com/forms/pay/#'+'c'.repeat(64)};
  const {body}=await read({personal_credit:true,submitted:true,student:'private',checkout:{paymentStatus,payment,source:'secret'}});
  assert.deepEqual(body.context,{personal_credit:true,submitted:true,checkout:{paymentStatus,...(paymentStatus==='ready'?{payment}:{})}});
 }
 assert.equal((await read({personal_credit:true,submitted:true,checkout:{paymentStatus:'ready',payment:{amount:120,url:'https://untrusted.invalid'}}})).status,502);
});
