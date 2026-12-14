'use strict';
window.trialInviteToken=new URLSearchParams(location.hash.slice(1)).get('invite');
window.trialInviteReady=false;
window.trialInviteTerms=null;
function trialInvitationLabel(terms){
 if(terms.duration_minutes===120)return 'שיעור ניסיון · שעתיים';
 if(terms.duration_minutes===60)return 'שיעור ניסיון · שעה';
 return 'שיעור הניסיון שסוכם';
}
window.trialInviteRpc=async function(name,args){
 const c=window.ENROLLMENT_PAYMENT_CONFIG;
 const response=await fetch(`${c.url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json'},body:JSON.stringify(args)});
 if(!response.ok)throw new Error('invitation_failed');
 const data=await response.json();if(!data?.ok)throw new Error('invitation_invalid');return data;
};
window.showPersonalTrialPayment=function(data){
 const container=document.getElementById('trial-payment');container.replaceChildren();container.hidden=false;
 const note=document.createElement('p');
 const cash=data.payment_method==='cash';
 const price=new Intl.NumberFormat('he-IL',{style:'currency',currency:'ILS'}).format(data.amount_agorot/100);
 note.textContent=data.paid?'התשלום כבר תועד במערכת. אין לשלם שוב.':data.needs_review?'הפרטים נקלטו לבדיקה כדי למנוע כפילות. ניצור איתכם קשר לפני המשך התשלום.':`${trialInvitationLabel(data)} · ${price}. התשלום חד־פעמי, בנפרד מההרשמה למסגרת קבועה. אם כבר שילמתם, אין לשלם שוב — פנו אלינו לאישור.`;
 if(cash&&!data.paid&&!data.needs_review)note.textContent=`הפרטים נקלטו. ${trialInvitationLabel(data)} · ${price}, לתשלום במזומן מול המרכז. אין צורך להזין אשראי. מילוי הטופס אינו אישור שהתקבל תשלום או שיבוץ קבוע.`;
 container.append(note);
 if(!cash&&data.payment_url&&!data.paid&&!data.needs_review){
  let u;
  try { u=new URL(data.payment_url); } catch { /* Show the same recovery text as an unavailable link. */ }
  const provider=u&&['grow.link','meshulam.co.il','grow.business'].some(h=>u.hostname===h||u.hostname.endsWith('.'+h));
  const personalCheckout=/^https:\/\/ohad-lavon\.com\/forms\/pay\/#[a-f0-9]{64}$/.test(data.payment_url);
  if(!u||u.protocol!=='https:'||u.username||u.password||(!provider&&!personalCheckout)){
    note.textContent+=' הקישור לתשלום אינו זמין כרגע. פנו אלינו להשלמת הטיפול.';
    return;
  }
  const link=document.createElement('a');link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=`לתשלום מאובטח ב־Grow · ${price}`;container.append(link);
  if(window.FormPaymentStep){window.FormPaymentStep.configure(true);window.FormPaymentStep.show(container);}
 }else if(!cash&&!data.paid&&!data.needs_review){note.textContent+=' הקישור לתשלום אינו זמין כרגע. פנו אלינו להשלמת הטיפול.';}
};
if(window.trialInviteToken){
 const releaseLoading=window.FormLoading?window.FormLoading.hold():()=>{};
 const f=document.getElementById('trial-form'),msg=document.getElementById('message');
 f.hidden=true;msg.textContent='טוענים את תנאי הניסיון האישיים…';
 const priceNote=document.getElementById('trial-price') || f.querySelector('.submit-price, .note:not([hidden])');priceNote.textContent='טוענים את המחיר שסוכם…';
 window.trialInviteRpc('read_trial_invitation',{token:window.trialInviteToken}).then(data=>{
  window.trialInviteTerms=data;window.trialInviteReady=true;
  if(window.FormPaymentStep)window.FormPaymentStep.configure(data.payment_method!=='cash'&&!data.paid&&!data.needs_review);
  const cash=data.payment_method==='cash';
 const price=new Intl.NumberFormat('he-IL',{style:'currency',currency:'ILS'}).format(data.amount_agorot/100);
  priceNote.textContent=`${trialInvitationLabel(data)} · ${price}, בתשלום חד־פעמי. לאחר אישור הפרטים תעברו לשלב התשלום המאובטח. מילוי הטופס אינו אישור שיבוץ או תשלום.`;
  if(cash)priceNote.textContent=`${trialInvitationLabel(data)} · ${price}, לתשלום במזומן. אין צורך באשראי. אישור הפרטים אינו אישור שהתקבל תשלום או שיבוץ.`;
  const badge=document.createElement('p');badge.className='note';badge.textContent=`${trialInvitationLabel(data)} · ${price} · ${cash?'מזומן':'אשראי'} · תשלום חד־פעמי`;f.before(badge);
  if(data.submitted){msg.textContent='הפרטים כבר נקלטו. אין צורך לשלוח טופס נוסף.';window.showPersonalTrialPayment(data);return;}
  if(data.prefill){for(const [name,value] of Object.entries(data.prefill)){if(!value)continue;const input=f.elements.namedItem(name);if(!input)continue;
   if(name==='school_name'&&!Array.from(input.options).some(o=>o.value===value)){input.value='__other__';const other=document.getElementById('school_other');other.value=value;input.dispatchEvent(new Event('change'));}
   else input.value=value;
  }}
  if(data.prefill){
   document.getElementById('submit').textContent=cash?'אישור הפרטים לניסיון במזומן':'אישור הפרטים והמשך לתשלום';
   window.trialInvitePrefilled=true;document.dispatchEvent(new Event('trial-invitation-prefilled'));
   msg.textContent=cash?'הפרטים שהשארתם כבר מופיעים כאן. אשרו אותם; התשלום שסוכם יתבצע במזומן מול המרכז.':'הפרטים שהשארתם כבר מופיעים כאן. בדקו אותם ואשרו להמשך לתשלום; אין צורך למלא טופס נוסף.';
  }else msg.textContent='';
  f.hidden=false;
 }).catch(()=>{msg.textContent='הקישור אינו זמין או שפג תוקפו. פנו אלינו לקבלת קישור אישי חדש. לא בוצע חיוב.';f.hidden=true}).finally(releaseLoading);
}
