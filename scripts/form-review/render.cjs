// Run during Pages publication. All browser requests are answered from the local
// release or deterministic fixtures. No route passes through to a real service.
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {forms,fixtures,token,examplePay}=require('./scenarios.cjs');
const root=path.resolve(__dirname,'../../public'),output=path.join(root,'review/rendered');
const saveParentStep=require('./parent-demo.cjs');
const origin='https://forms.invalid',snapshotFiles=new Set();
const widget="window.turnstile={render:(el,o)=>{window.reviewWidget=o;setTimeout(()=>o.callback('example'),0);return 1},reset:()=>setTimeout(()=>window.reviewWidget?.callback('example'),0)};";
function fragment(kind,route){
 if(route==='public')return '';
 if(route==='from-trial')return '#trial='+token;
 if(kind==='family')return '#family='+token;
 if(kind==='individual'||kind==='sibling')return '#lead='+token;
 if(kind==='lead')return '#token='+token;
 return kind==='inquiry'||route==='public'?'':'#invite='+token;
}
async function save(frame,file,childFile){
 // Keep the actual document hierarchy and styling. Strip active content and
 // link destinations from the serialized result, including inert templates.
 const html=await frame.evaluate(({childFile})=>{
  const copy=document.documentElement.cloneNode(true);
  copy.querySelectorAll('script,base,meta,template,object,embed,style,link:not([rel=stylesheet]),#form-loading-screen,.trap,[hidden]').forEach(el=>el.remove());
  copy.classList.remove('form-loading','form-loading-complete');
  for(const el of copy.querySelectorAll('*')){
   if(el.style?.display==='none')el.hidden=true;
   for(const {name} of Array.from(el.attributes)){
    if(/^on/i.test(name)||['href','src','action','formaction','srcdoc','srcset','target','style','nonce','integrity','data-token','ping','poster','background'].includes(name)){
     if((name==='href'&&el.matches('link[rel=stylesheet]'))||(name==='src'&&el.matches('img'))){
      const u=new URL(el.getAttribute(name),location.href);
      if(u.origin===location.origin){el.setAttribute(name,'../../'+u.pathname.slice(1)+u.search);continue;}
     }
     el.removeAttribute(name);
    }
   }
   if(el.matches('iframe')){
    if(childFile&&el.id.startsWith('child-form')){el.src=childFile;el.setAttribute('sandbox','');el.setAttribute('height','850');}
    else el.remove();
   }
   if(el.matches('input,textarea')){el.removeAttribute('value');el.removeAttribute('checked');if(el.matches('textarea'))el.textContent='';}
   if(el.matches('input,textarea,form'))el.setAttribute('autocomplete','off');
   if(el.matches('button'))el.type='button';
  }
  return '<!doctype html>'+copy.outerHTML;
 },{childFile});
 assert(!/<script\b|https:\/\/pay\.grow\.link|#invite=[a-f0-9]{64}/i.test(html),'active content in '+file);
 const document=html.replace('<head>', '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'self\'; img-src \'self\' data:; font-src \'self\'; frame-src \'self\'; form-action \'none\'; base-uri \'none\'">');
 await fs.writeFile(path.join(output,file),document);
 snapshotFiles.add(file);
}
async function scenario(browser,kind,route,entry){
 const f=fixtures(kind,route),steps=[],unexpected=[];
 const ctx=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});let completed=false;
 await ctx.route('**/*',async req=>{
  const u=new URL(req.request().url()),method=req.request().method();
  if(u.origin===origin&&method==='GET'){
   const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   assert(file.startsWith(root+path.sep));return req.fulfill({path:file});
  }
  if(u.hostname==='challenges.cloudflare.com'&&u.pathname.endsWith('/api.js')){
   const cb=u.searchParams.get('onload');return req.fulfill({contentType:'application/javascript',body:widget+(cb?'window['+JSON.stringify(cb)+']?.();':'')});
  }
  const key=u.pathname.split('/').pop(),payload=req.request().postDataJSON?.bind(req.request());
  const responses={registration_payment_terms:{ok:true,terms:f.terms,registration_saved:route==='saved-paid',payment_verified:route==='saved-paid',registration_id:'דוגמה'},'registration-prefill':{ok:true,fields:{}},family_registration_public:{ok:true,children:f.children,monthly_agorot:120000,initial_agorot:30000,payment_url:examplePay,recurring_starts_on:'2027-01-10'},'checkout-resume':{ok:true,checkouts:[],complete_set:false},read_trial_invitation:f.trial,submit_trial_invitation:f.trial,'checkout-status':{ok:true,state:completed?'completed':'pending',payment_confirmed:completed&&!f.cash&&!f.deferred,no_payment_required:f.deferred,deferred_recurring_start:f.deferred},lead:{ok:true},trial:{ok:true}};
  if(method==='POST' && key==='lead-public'){
   const id=payload().client_submission_id;
   assert.match(id,/^[0-9a-f-]{36}$/i);
   responses[key]={ok:true,saved_submission_id:id};
  }
  if(key==='marathon'){
   const data=payload();
   const meeting={title:f.event.title,starts_at:f.event.starts_at,amount:f.event.quoted_agorot/100,method:f.cash?'cash':'grow'};
   responses.marathon=data.operation==='marathon_returning_context'?{ok:true,context:['returning','recorded'].includes(route)?{event:f.event,student:{first:'תלמיד',last:'לדוגמה',parent_phone:'0500000000',school_name:'',parent_name:''},payment_status:route==='recorded'?'recorded':'unregistered',can_submit:route!=='recorded'}:route==='paid-unassigned'?{personal_credit:true,submitted:true,checkout:{paymentStatus:'paid_unassigned'}}:route==='grow'?{personal_credit:true,submitted:false,meeting}:route==='cash'?{legacy:true,meeting}:{legacy:true}}:{ok:true,amount:100,paymentStatus:f.cash?'cash':'ready',payment:{amount:100,url:examplePay}};
  }
  if(method==='POST'&&Object.hasOwn(responses,key))return req.fulfill({json:responses[key]});
  unexpected.push(method+' '+u.pathname);return req.abort();
 });
 const page=await ctx.newPage();page.setDefaultTimeout(4500);const failures=[];
 page.on('pageerror',e=>failures.push(e.message));
 const capture=async(title,frame=page,outer=null)=>{
  const file=kind+'-'+route+'-'+(steps.length+1)+'.html';
  if(outer){await save(frame,'child-'+file);await save(outer,file,'child-'+file);}else await save(frame,file);
  steps.push({title,file});
 };
 const wizard=async(frame,prefix='',outer=null)=>{
  const pages=frame.locator('.wizard-page');assert(await pages.count()>0);
  for(let i=0;i<await pages.count();i++){
   const section=pages.nth(i);
   await section.evaluate(el=>document.dispatchEvent(new CustomEvent('reveal-form-field',{detail:el})));
   await section.waitFor({state:'visible'});
   if(kind==='individual' && route==='recurring') await saveParentStep(frame,i+1,path.join(root,'registration-demo'));
   await capture(prefix+await section.getAttribute('aria-label'),frame,outer);
  }
 };
 try{
  await page.goto(origin+'/'+entry+fragment(kind,route),{waitUntil:'networkidle'});
  const registration=['individual','family','sibling'].includes(kind);
  if(kind==='individual'&&route==='public'){
   await page.getByText('להרשמה לתוכנית נדרש קישור אישי', {exact:false}).first().waitFor();
   await capture('פתיחת הטופס');
  }else if(route==='saved-paid'){
   await page.locator('#success-card').waitFor();await page.getByText('קבלת התשלום אושרה על ידי המרכז.',{exact:false}).last().waitFor();
   await capture('הרשמה שמורה ותשלום מאומת');
  }else if(route==='paid-unassigned'){
   await page.locator('#success-card').getByText('התשלום התקבל',{exact:true}).waitFor();
   if(await page.locator('#payment-link').isVisible())throw Error('Unexpected second payment');
   await capture('תשלום התקבל · ממתין לשיוך למרתון');
  }else if(route==='recorded'){
   await page.locator('#success-card').getByText('התשלום התקבל וההרשמה למרתון הושלמה',{exact:true}).waitFor();
   await capture('תשלום שתועד');
  }else if(kind==='family'){
   for(let i=0;i<2;i++){
    const child=await page.locator('#child-form-'+i).elementHandle();const frame=await child.contentFrame();
    await frame.locator('#registration-form').waitFor({state:'visible'});
    await wizard(frame,'ילד '+(i+1)+' · ',page);
    await frame.evaluate(({i,token})=>parent.postMessage({type:'mythematix-family-child-draft',token,checkout_token:'d'.repeat(64)},location.origin),{i,token:f.children[i].token});
    await page.locator('#family-next').click();
   }
   await page.locator('#family-terms').waitFor();await capture('תשלום משפחתי');
  }else if(registration){
   await page.locator('#registration-form').waitFor();await wizard(page);
   const text=await page.locator('#enrollment-checkout').innerText();
   assert(text.includes(f.deferred?'0 ₪':kind==='sibling'?'1,200':route==='advance'?'1 ₪':'480'),kind+' '+route+' checkout');
  }else{
   const form=page.locator('form');await form.waitFor();
   const prefilled=kind==='trial-sibling'||route.startsWith('lead-');
   if(kind==='lead'||prefilled)await capture(prefilled?'בדיקת פרטים ואישור':'השלמת פרטים');
   else await wizard(page);
   // Simulate a successful intake inside the offline browser only.
   await form.evaluate(el=>{
    for(const input of el.elements){
     if(input.tagName==='SELECT'&&!input.value)input.selectedIndex=1;
     if(input.matches('input:not([type=hidden])')&&!input.value){
      input.value=input.name.includes('phone')?'0500000000':input.name.includes('email')?'review@example.invalid':'דוגמה';
     }
    }
    el.querySelector('[name=honeypot]')?.setAttribute('value','');
    const trap=el.elements.namedItem('honeypot');if(trap)trap.value='';
    el.querySelector('[name=parent_first_name]')?.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   });
   await form.waitFor({state:'hidden'});
   await capture(kind==='inquiry'||kind==='lead'||f.cash?'אישור קליטה':'המשך לתשלום');
  }
  if(registration&&route!=='public'&&route!=='saved-paid'){
   const hasCheckout=!f.cash&&!f.deferred;
   await page.evaluate(({url})=>window.CheckoutFlow.start(['review'],url),{url:hasCheckout?examplePay:''});
   await page.locator('#checkout-live-status:not(:empty)').waitFor();
   if(hasCheckout)await capture('ממתינים לתשלום');
   completed=true;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await page.waitForFunction(()=>document.querySelector('.checkout-result-icon')?.textContent==='✓');
   await capture('הרשמה הושלמה');
  }
  assert.deepEqual(failures,[]);assert.deepEqual(unexpected,[]);assert(steps.length>0);
  console.log(kind,route,steps.length);return steps;
 }finally{await ctx.close();}
}
async function verifyCoverage(dir=root){
  const entries=[];
  for(const file of await fs.readdir(dir,{withFileTypes:true})){
    if(file.name==='review'||(dir===root&&file.name==='registration-demo'))continue;
    const full=path.join(dir,file.name);
    if(file.isDirectory())entries.push(...await verifyCoverage(full));
    else if(file.name.endsWith('.html')&&/<form\b|id="child-form"/i.test(await fs.readFile(full,'utf8')))entries.push(path.relative(root,full));
  }
  return entries;
}
async function main(){
 assert.deepEqual((await verifyCoverage()).sort(),[...new Set(forms.map(f=>f[2]))].sort(),'A public form has no review scenario');
 await fs.mkdir(output,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.REVIEW_CHROME||'/usr/bin/google-chrome',headless:true});
 try{
  const manifest={revision:process.env.GITHUB_SHA||'local',forms:[]};
  for(const [id,label,entry,routes] of forms){
   const variants=[];
   for(const [key,name] of routes)variants.push({key,name,steps:await scenario(browser,id,key,entry)});
   manifest.forms.push({id,label,variants});
  }
  for(const name of await fs.readdir(output))if(name.endsWith('.html')&&!snapshotFiles.has(name))await fs.unlink(path.join(output,name));
  await fs.writeFile(path.join(output,'manifest.json'),JSON.stringify(manifest));
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
