// Exercise the published gallery controls and its sandbox at both viewport sizes.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(__dirname,'../../public');
const base=process.env.REVIEW_LIVE_URL||'https://gallery.invalid/review/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.REVIEW_CHROME||'/usr/bin/google-chrome',headless:true});
 try{
  for(const w of [390,1440]){
   const ctx=await browser.newContext({viewport:{width:w,height:880}});
   const issues=[];
   await ctx.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==new URL(base).origin||r.request().method()!=='GET'){issues.push(u.pathname);return r.abort();}
    if(process.env.REVIEW_LIVE_URL)return r.continue();
    const file=path.resolve(root,'.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    assert(file.startsWith(root+path.sep));return r.fulfill({path:file,headers:{'access-control-allow-origin':'*'}});
   });
   const page=await ctx.newPage();page.setDefaultTimeout(5000);
   page.on('pageerror',e=>issues.push(e.message));
   page.on('console',m=>{if(m.type()==='error'&&/content security policy/i.test(m.text()))issues.push(m.text())});
   await page.goto(base);
   const manifest=await page.evaluate(async ()=>await (await fetch('rendered/manifest.json')).json());
   for(const form of manifest.forms){
    await page.selectOption('#form',form.id);
    for(const variant of form.variants){
     if(form.variants.length>1)await page.selectOption('#route',variant.key);
     for(const [i,step] of variant.steps.entries()){
      if(i!==0)await page.locator('#steps button').nth(i).click();
      const element=await page.locator('#preview').elementHandle(),frame=await element.contentFrame();
      await frame.waitForURL(url=>url.pathname.endsWith('/'+step.file));
      await frame.waitForLoadState('load');
      assert.deepEqual(await frame.locator('script,a[href],form[action]').count(),0,step.file);
      assert.equal(await page.locator('#position').innerText(),(i+1)+' / '+variant.steps.length);
      if(i===0){
       const heading=frame.locator('h1').first();await heading.waitFor({state:'visible'});
       if(form.id==='family'){const child=frame.locator('iframe').first();const inner=await (await child.elementHandle()).contentFrame();await inner.locator('form').waitFor();}
       if(form.id==='inquiry'){
        await frame.waitForFunction(()=>getComputedStyle(document.querySelector('h1')).fontSize!=='32px');
        assert.equal(await frame.locator('[name=parent_first_name]:visible,[name=parent_last_name]:visible').count(),2);
       }
      }
     }
    }
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.goto(new URL('../registration-demo/',base).href);
   for(let step=1;step<=5;step++){
    await page.locator('body[data-demo-step="'+step+'"]').waitFor();
    assert.equal(await page.locator('.wizard-page:visible').count(),1);
    assert.equal(await page.locator('[required]').count(),0);
    assert(!(await page.locator('body').innerText()).includes('*'));
    if(step<5)await page.locator('.step-next').click();
   }
   await page.locator('#submit-btn').click();await page.locator('#demo-end').waitFor();
   await page.locator('.step-back').click();await page.locator('body[data-demo-step="4"]').waitFor();
   assert.deepEqual(issues,[]);console.log('PASS gallery',w,manifest.forms.length,'forms');await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
