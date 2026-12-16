import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest } from '../src/worker.mjs';

function env(overrides) {
  return Object.assign({
    TURNSTILE_SITE_KEY: 'site-key',
    TURNSTILE_SECRET: 'turnstile-secret',
    TURNSTILE_EXPECTED_HOSTNAMES: 'form.example.test',
    APPS_SCRIPT_URL: 'https://script.example.test/exec',
    APPS_SCRIPT_SHARED_SECRET: 'gateway-secret',
    REGISTRATION_RATE_LIMITER: { limit: async function () { return { success: true }; } },
    ASSETS: { fetch: async function () { return new Response('asset'); } }
  }, overrides || {});
}

function registrationRequest(body) {
  return new Request('https://form.example.test/api/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.10'
    },
    body: JSON.stringify(body)
  });
}

test('serves public Turnstile configuration without caching', async function () {
  var response = await handleRequest(new Request('https://form.example.test/config.js'), env());
  assert.equal(response.status, 200);
  assert.match(await response.text(), /site-key/);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

test('allows the GitHub Pages form to post without a preflight', async function () {
  var request = new Request('https://form.example.test/api/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      'Origin': 'https://ohadmath12.github.io'
    },
    body: JSON.stringify({ turnstile_token: 'invalid' })
  });
  var response = await handleRequest(request, env(), async function () {
    return Response.json({ success: false });
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://ohadmath12.github.io');
});

test('does not grant CORS access to other origins', async function () {
  var request = new Request('https://form.example.test/api/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      'Origin': 'https://example.test'
    },
    body: JSON.stringify({ turnstile_token: 'invalid' })
  });
  var response = await handleRequest(request, env(), async function () {
    return Response.json({ success: false });
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
});

test('rejects malformed JSON generically', async function () {
  var request = new Request('https://form.example.test/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad'
  });
  var response = await handleRequest(request, env());
  assert.equal(response.status, 400);
  assert.doesNotMatch(await response.text(), /JSON|position|Unexpected/i);
});

test('rate limits before external verification', async function () {
  var calls = 0;
  var limitedEnv = env({
    REGISTRATION_RATE_LIMITER: { limit: async function () { return { success: false }; } }
  });
  var response = await handleRequest(registrationRequest({ turnstile_token: 'token' }), limitedEnv, async function () {
    calls += 1;
    return new Response('{}');
  });
  assert.equal(response.status, 429);
  assert.equal(calls, 0);
});

test('requires successful Turnstile action and hostname', async function () {
  var response = await handleRequest(
    registrationRequest({ turnstile_token: 'token', client_submission_id: '12345678-1234-1234-1234-123456789012' }),
    env(),
    async function () {
      return Response.json({ success: true, action: 'other', hostname: 'form.example.test' });
    }
  );
  assert.equal(response.status, 403);
});

test('forwards only verified payload with gateway secret', async function () {
  var calls = [];
  var fetchMock = async function (url, options) {
    calls.push({ url: url, options: options });
    if (url.includes('siteverify')) {
      return Response.json({ success: true, action: 'registration', hostname: 'form.example.test' });
    }
    return Response.json({ ok: true, registrationId: 'registration-1' });
  };
  var response = await handleRequest(
    registrationRequest({
      turnstile_token: 'token',
      client_submission_id: '12345678-1234-1234-1234-123456789012',
      student_first_name: 'בדיקה'
    }),
    env(),
    fetchMock
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).registrationId, 'registration-1');
  var envelope = JSON.parse(calls[1].options.body);
  assert.equal(envelope.gateway_secret, 'gateway-secret');
  assert.equal(envelope.payload.student_first_name, 'בדיקה');
  assert.equal(Object.hasOwn(envelope.payload, 'turnstile_token'), false);
});

test('trial route uses trial challenge, trusted operation and allowlisted fields',async()=>{
 const calls=[];
 const response=await handleRequest(new Request('https://form.example.test/api/trial',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({turnstile_token:'token',client_submission_id:'12345678-1234-1234-1234-123456789012',student_first_name:'Test',operation:'import_registration',price:1,trial_conversion_receipt:'forged'})}),env({CRM_INTAKE_URL:'https://crm.example.test',CRM_INTAKE_SECRET:'test-secret'}),async(url,options)=>{calls.push([url,options]);return calls.length===1?Response.json({success:true,action:'trial',hostname:'form.example.test'}):Response.json({ok:true,request_id:'request-1'})});
 assert.equal(response.status,200);assert.equal(calls[1][0],'https://script.example.test/exec');const envelope=JSON.parse(calls[1][1].body);assert.equal(envelope.gateway_secret,'gateway-secret');const payload=envelope.payload;assert.equal(payload.operation,'trial_intake');assert.equal(payload.price,undefined);assert.equal(payload.trial_conversion_receipt,undefined);assert.deepEqual(await response.json(),{ok:true,requestId:'request-1'});
});
test('trial relay failure is generic and does not expose infrastructure',async()=>{
 let calls=0;const response=await handleRequest(new Request('https://form.example.test/api/trial',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({turnstile_token:'token'})}),env(),async()=>{calls++;return calls===1?Response.json({success:true,action:'trial',hostname:'form.example.test'}):Response.json({ok:false,error:'internal'}, {status:500})});assert.equal(response.status,502);assert.equal(calls,2);assert.doesNotMatch(await response.text(),/internal/);
});
test('null payload returns controlled error',async()=>{const response=await handleRequest(registrationRequest(null),env());assert.equal(response.status,400)});

test('lead route forwards only details and strips forged identities and receipts',async()=>{
 const calls=[];
 const request=new Request('https://form.example.test/api/lead',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({turnstile_token:'token',lead_token:'a'.repeat(64),client_submission_id:'12345678-1234-1234-1234-123456789012',student_first_name:'Test',lead_id:'forged',student_id:'forged',status:'enrolled',operation:'lead_sheet_export',lead_conversion_receipt:'forged'})});
 const response=await handleRequest(request,env(),async(url,options)=>{calls.push([url,options]);return calls.length===1?Response.json({success:true,action:'lead',hostname:'form.example.test'}):Response.json({ok:true,private:'not public'})});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});
 const p=JSON.parse(calls[1][1].body).payload;
 assert.equal(p.operation,'lead_details');assert.equal(p.lead_token,'a'.repeat(64));
 for(const key of ['lead_id','student_id','status','lead_conversion_receipt'])assert.equal(p[key],undefined);
});
test('registration cannot inject a lead receipt or sync operation',async()=>{
 let forwarded;
 await handleRequest(registrationRequest({turnstile_token:'token',operation:'lead_sheet_ack',lead_conversion_receipt:'forged'}),env(),async(url,options)=>{
  if(url.includes('siteverify'))return Response.json({success:true,action:'registration',hostname:'form.example.test'});
  forwarded=JSON.parse(options.body).payload;return Response.json({ok:true,registrationId:'test'});
 });
 assert.equal(forwarded.operation,undefined);assert.equal(forwarded.lead_conversion_receipt,undefined);
});

test('public lead route uses challenge, allowlist and does not expose lead ids',async()=>{
 const calls=[];
 const request=new Request('https://form.example.test/api/lead-public',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({turnstile_token:'token',parent_name:'Parent',client_submission_id:'12345678-1234-1234-1234-123456789012',parent_phone:'\u200f050–000–0099',operation:'lead_sheet_export',status:'enrolled',lead_id:'forged'})});
 const response=await handleRequest(request,env(),async(url,options)=>{calls.push([url,options]);return calls.length===1?Response.json({success:true,action:'lead',hostname:'form.example.test'}):Response.json({ok:true,lead_id:'private'})});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true,saved_submission_id:'12345678-1234-1234-1234-123456789012'});
 const p=JSON.parse(calls[1][1].body).payload;assert.equal(p.operation,'public_lead_intake');assert.equal(p.parent_name,'Parent');assert.equal(p.parent_phone,'0500000099');assert.equal(p.status,undefined);assert.equal(p.lead_id,undefined);
});

test('prefill validates challenge, pins operation/token and exposes only form fields without caching', async () => {
  const req = body => new Request('https://form.example.test/api/registration-prefill',{method:'POST',headers:{'Content-Type':'text/plain','Origin':'https://ohadmath12.github.io'},body:JSON.stringify(body)});
  let calls=0;
  const fetcher=async(url,options)=>{
    calls++;
    if(url.includes('siteverify'))return Response.json({success:true,action:'registration',hostname:'form.example.test'});
    const body=JSON.parse(options.body);
    assert.deepEqual(body.payload,{operation:'lead_registration_prefill',lead_token:'a'.repeat(64)});
    return Response.json({ok:true,fields:{parent_name:'Example',student_first_name:'Student',internal_id:'private'},receipt:'private'});
  };
  const response=await handleRequest(req({lead_token:'a'.repeat(64),turnstile_token:'challenge',operation:'lead_sheet_export',lead_id:'forged'}),env(),fetcher);
  assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
  const data=await response.json();assert.equal(data.fields.parent_name,'Example');assert.equal(data.fields.internal_id,undefined);assert.equal(data.receipt,undefined);assert.equal(calls,2);
  const invalid=await handleRequest(req({lead_token:'bad',turnstile_token:'challenge'}),env(),fetcher);assert.equal(invalid.status,400);
  const denied=await handleRequest(req({lead_token:'a'.repeat(64),turnstile_token:'challenge'}),env(),async()=>Response.json({success:false}));assert.equal(denied.status,403);
});

test('public inquiry accepts pasted Israeli mobiles and rejects malformed digits', async () => {
 const {normalizeInquiryMobile} = await import('../public/inquiry/mobile.mjs');
 for (const number of ['050-000-0099', '\u2067+972 (50) 000–0099\u2069', '00972 50־000־0099', '972 50\u200f000\u200e0099']) {
   assert.equal(normalizeInquiryMobile(number), '0500000099');
 }
 for (const number of [null, '050000009', '05000000999', '050a0000099', '03-000-0099', '++972500000099']) {
   assert.equal(normalizeInquiryMobile(number), null);
 }
});
test('public inquiry issues no save confirmation for a rejected, filtered or unconfirmed request', async () => {
 for (const [input,upstream,status,callCount] of [
   [{parent_phone:'050abc'},null,422,1],
   [{parent_phone:'0500000099',honeypot:'autofilled'},null,502,1],
   [{parent_phone:'0500000099'},{ok:false},502,2],
   [{parent_phone:'0500000099'},{ok:'true'},502,2],
 ]) {
   let calls=0;
   const req=new Request('https://form.example.test/api/lead-public',{method:'POST',body:JSON.stringify({...input,turnstile_token:'test'})});
   const res=await handleRequest(req,env(),async()=>++calls===1?Response.json({success:true,action:'lead',hostname:'form.example.test'}):Response.json(upstream));
   assert.equal(res.status,status);assert.equal(calls,callCount);
   const body=await res.json();assert.equal(body.ok,false);assert.equal(body.saved_submission_id,undefined);
 }
});
