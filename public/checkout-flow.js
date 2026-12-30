(function(){
 'use strict';
 var active=false,timer=null,receipts=[],panel=null,paymentUrl='',busy=false;
 function timeoutSignal(ms){
  if(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function')return AbortSignal.timeout(ms);
  if(typeof AbortController==='undefined')return undefined;
  var controller=new AbortController();setTimeout(function(){controller.abort();},ms);return controller.signal;
 }
 function api(path,data){var endpoint=(window.MYTHEMATIX_CONFIG&&window.MYTHEMATIX_CONFIG.apiEndpoint)||'https://mythematix-registration.mythematix-ohad.workers.dev/api/register';return fetch(endpoint.replace(/\/api\/register$/,'/api/'+path),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(data),signal:timeoutSignal(30000)}).then(function(r){if(!r.ok)throw Error('unavailable');return r.json();}).then(function(d){if(!d.ok)throw Error('unavailable');return d;});}
 function safe(url){try{var u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&/(^|\.)(grow\.link|meshulam\.co\.il|grow\.business)$/.test(u.hostname);}catch(e){return false;}}
 function makePanel(){if(panel)return;panel=document.createElement('section');panel.className='checkout-result';panel.setAttribute('aria-live','polite');var main=document.querySelector('main'),header=main.querySelector('header');if(header)header.after(panel);else main.prepend(panel);}
 function draw(state,paid,noPayment){makePanel();panel.textContent='';var icon=document.createElement('div');icon.className='checkout-result-icon';icon.textContent=state==='completed'?'✓':'…';panel.appendChild(icon);var h=document.createElement('h2');h.textContent=state==='completed'?'תודה, הרשמתכם התקבלה בהצלחה!':(safe(paymentUrl)?'הפרטים נשמרו. נשאר רק התשלום':'הפרטים נשמרו. משלימים את ההרשמה');panel.appendChild(h);var p=document.createElement('p');p.textContent=state==='completed'?(noPayment?'ההרשמה הושלמה ללא תשלום כעת. נמשיך בתיאום השיבוץ; קישור אישי יישלח במועד החיוב שסוכם.':paid?'התשלום התקבל וההרשמה הושלמה. נתראה בשיעור!':'ההרשמה נשמרה במסלול המזומן שסוכם. המרכז ישלים את אישור קבלת התשלום.'):(safe(paymentUrl)?'לאחר התשלום ההרשמה תושלם אוטומטית — אין צורך למלא או לשלוח שוב. הבדיקה עשויה להימשך כדקה.':'הפרטים שמורים. ממתינים לאישור השלמת ההרשמה — אין צורך לשלוח שוב.');panel.appendChild(p);
 if(state!=='completed'&&safe(paymentUrl)){var a=document.createElement('a');a.href=paymentUrl;a.target='_blank';a.rel='noopener noreferrer';a.className='btn btn-primary checkout-resume-payment';a.textContent='להמשך התשלום המאובטח';panel.appendChild(a);var note=document.createElement('p');note.className='checkout-small checkout-payment-note';note.textContent='כבר שילמתם? אין לשלם שוב. אנו ממתינים לאישור התשלום.';panel.appendChild(note);}
 var status=document.createElement('p');status.id='checkout-live-status';status.className='checkout-small';panel.appendChild(status);
 }
 function schedule(){clearTimeout(timer);if(active)timer=setTimeout(poll,20000);}
 async function poll(){if(!active||busy)return;busy=true;try{var states=await Promise.all(receipts.map(function(t){return api('checkout-status',{checkout_token:t});}));if(!active)return;if(states.every(function(s){return s.state==='completed';})){active=false;draw('completed',states.every(function(s){return s.payment_confirmed===true;}),states.every(function(s){return s.no_payment_required===true&&s.deferred_recurring_start===true;}));return;}var el=document.getElementById('checkout-live-status');if(states.some(function(s){return s.payment_confirmed===true;})){var pay=panel.querySelector('.checkout-resume-payment');if(pay)pay.hidden=true;panel.querySelector('h2').textContent='התשלום התקבל. משלימים את ההרשמה…';panel.querySelector('p').textContent='התשלום התקבל בהצלחה. אנחנו שומרים את ההרשמה — אין צורך בפעולה נוספת.';var note=panel.querySelector('.checkout-payment-note');if(note)note.hidden=true;}
 if(states.some(function(s){return ['terms_changed','expired'].indexOf(s.state)>=0;})){active=false;el.textContent='נדרש טיפול של המרכז להשלמת ההרשמה. אם שילמתם, אין לשלם שוב.';return;}el.textContent=states.some(function(s){return s.payment_confirmed===true;})?'הפרטים שמורים והתשלום התקבל. ההשלמה מתבצעת אוטומטית; אין צורך בפעולה נוספת.':'ההרשמה ממתינה לאישור התשלום. הבדיקה מתבצעת אוטומטית.';}catch(e){if(!active)return;document.getElementById('checkout-live-status').textContent='החיבור מתעכב. הפרטים שמורים ונמשיך לבדוק אוטומטית. אין לשלם שוב אם כבר שילמתם.';}finally{busy=false;schedule();}}
 function start(items,url){receipts=items.map(function(x){return typeof x==='string'?x:x.checkout_token;});paymentUrl=url||'';active=true;if(panel)panel.hidden=false;document.querySelectorAll('#registration-section,#family-terms,#child-step,#family-payment').forEach(function(n){n.hidden=true;});draw('pending');panel.scrollIntoView({block:'start'});poll();}
 window.addEventListener('focus',function(){if(active)poll();});
 // Recover personal invitations by reading the durable draft. This path never submits the form.
 var singleGeneration=0,singleTimer=null,pageEvents=null;
 function showSinglePanel(title,body){
  makePanel();panel.hidden=false;panel.replaceChildren();
  var h=document.createElement('h2');h.textContent=title;panel.appendChild(h);
  var p=document.createElement('p');p.textContent=body;panel.appendChild(p);
  document.getElementById('registration-section').hidden=true;
 }
 async function recover(kind,token,options){
  var generation=++singleGeneration;
  if(pageEvents)pageEvents.abort();
  clearTimeout(singleTimer);
  if(options.attempted)showSinglePanel('בודקים את ההרשמה','בודקים אם הפרטים והחתימה נשמרו.');
  var inFlight=false,known=!!options.receipt,first=true,paidObserved=false,emptyReads=0;
  function retry(manualOnly){
   var button=document.createElement('button');button.type='button';button.className='btn';button.textContent='בדיקה חוזרת';
   button.onclick=function(){button.disabled=true;void check();};panel.appendChild(button);
   if(!manualOnly)singleTimer=setTimeout(check,20000);
  }
  async function check(){
   if(inFlight||generation!==singleGeneration)return;
   inFlight=true;clearTimeout(singleTimer);
   var previousLink=panel&&panel.querySelector('.checkout-resume-payment');
   if(previousLink)previousLink.hidden=true;
   try{
    var result=await api('checkout-resume',{kind:kind,token:token});
    if(generation!==singleGeneration)return;
    if(!result.complete_set||!Array.isArray(result.checkouts)||result.checkouts.length!==1){
     if(first&&!options.attempted&&!known)return;
     if(!known&&result.complete_set===false&&Array.isArray(result.checkouts)&&!result.checkouts.length){
      if(options.attempted&&emptyReads<2){
       singleTimer=setTimeout(check,[1500,4500][emptyReads++]);
       return;
      }
      if(panel)panel.hidden=true;
      document.getElementById('registration-section').hidden=false;
      if(options.onMissing)options.onMissing();
      return;
     }
     throw Error('unconfirmed draft');
    }
    var item=result.checkouts[0];
    if(!item.armed||(options.receipt&&item.checkout_token!==options.receipt))throw Error('unconfirmed draft');
    known=true;options.receipt=item.checkout_token;
    if(item.state==='completed'){
     showSinglePanel('תודה, הרשמתכם התקבלה בהצלחה!',item.payment_confirmed?'התשלום התקבל. נתראה בשיעור!':'ההרשמה נשמרה. נמשיך בתיאום השיבוץ.');return;
    }
    if(['terms_changed','expired'].includes(item.state)||item.payment_state==='terms_changed'){
     showSinglePanel('נדרש טיפול של המרכז','יש לפנות למרכז להמשך ההרשמה. אם שילמתם, אין לשלם שוב.');return;
    }
    paidObserved=paidObserved||item.state==='paid'||item.payment_confirmed===true;
    if(paidObserved){
     showSinglePanel('התשלום התקבל','משלימים את ההרשמה. אין צורך בפעולה נוספת.');
    }else if(item.payment_state==='review'){
     showSinglePanel('הפרטים והחתימה נשמרו','נדרשת בדיקת המרכז לפני התשלום. אין צורך למלא שוב.');
     retry(true);return;
    }else if(item.state==='pending'&&item.payment_state==='ready'&&safe(item.payment_url)){
     showSinglePanel('הפרטים נשמרו. נשאר רק התשלום','כבר שילמתם? המתינו לאישור התשלום.');
     var a=document.createElement('a');a.href=item.payment_url;a.target=kind==='lead'?'_self':'_blank';a.rel='noopener noreferrer';
     a.className='btn btn-primary checkout-resume-payment';a.textContent='להמשך התשלום המאובטח';panel.appendChild(a);
     if(kind==='lead'){
      if(pageEvents)pageEvents.abort();
      pageEvents=new AbortController();
      // Never restore a previously exposed payment link from the back-forward cache.
      window.addEventListener('pagehide', function(){
       if(generation!==singleGeneration)return;
       a.hidden=true;cancelRecovery();
       window.addEventListener('pageshow',function(e){
        if(e.persisted)void recover(kind,token,{attempted:true,receipt:item.checkout_token});
       },{once:true});
      },{once:true,signal:pageEvents.signal});
     }
     a.addEventListener('click',function(){
      if(kind==='lead')return;
      // Keep the browser's normal link navigation, then switch this page to status tracking.
      setTimeout(function(){if(generation===singleGeneration){cancelRecovery();trackOpened(kind,token,item.checkout_token);}},0);
     });
    }else{
     showSinglePanel('הפרטים והחתימה נשמרו','בודקים את מצב התשלום. אפשר להישאר בעמוד הזה.');
    }
    retry();
   }catch(e){
    if(generation!==singleGeneration||(!known&&!options.attempted&&first))return;
    showSinglePanel(known?'הפרטים והחתימה נשמרו':'בודקים אם ההרשמה נשמרה','הבדיקה מתעכבת. נבדוק שוב מכאן. אם שילמתם, אין לשלם שוב.');
    retry();
   }finally{
    if(first&&(options.attempted||known)&&panel&&!panel.hidden)panel.scrollIntoView({block:'start'});
    inFlight=false;first=false;
   }
  }
  await check();
 }
 function cancelRecovery(){++singleGeneration;clearTimeout(singleTimer);}
 function trackOpened(kind,token,receipt){
  start([receipt],'');
  var button=document.createElement('button');button.type='button';button.className='btn';button.textContent='בדיקת מצב התשלום';
  button.onclick=function(){active=false;clearTimeout(timer);void recover(kind,token,{receipt:receipt,attempted:true});};
  panel.appendChild(button);
 }
 window.CheckoutFlow={api:api,timeoutSignal:timeoutSignal,start:start,trackOpened:trackOpened,recover:recover,cancelRecovery:cancelRecovery,resume:function(kind,token){return recover(kind,token,{});}};
})();
