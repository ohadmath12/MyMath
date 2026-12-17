(function () {
  'use strict';
  var terms = null, ready = true, box, saved = false, verified = false, resuming = false;
  var edited = new Set();
  var confirmation=null,checkControls=[];
  function message(text) { if (box) { box.textContent = text; box.hidden = false; } }
  function safeLink(value) {
    try { var u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && /(^|\.)(grow\.link|meshulam\.co\.il|grow\.business)$/.test(u.hostname); } catch (e) { return false; }
  }
  function cashFirst(terms) {
    return terms.initial_method == null ? terms.monthly_method === 'cash' : terms.initial_method === 'cash';
  }
  function render(target, paymentButton) {
    target.textContent = '';
    if (paymentButton && verified) { var confirmation=document.createElement('p'); confirmation.textContent='קבלת התשלום אושרה על ידי המרכז. אין צורך לשלם שוב.'; target.appendChild(confirmation); return; }
    if(terms.deferred_recurring_start===true){
      var title=document.createElement('h3');title.textContent='יתרת חודש — 0 ₪';target.appendChild(title);
      var note=document.createElement('p');note.textContent='אין תשלום במעמד ההרשמה. מחיר חודשי להמשך — '+(terms.monthly_agorot/100).toLocaleString('he-IL')+' ₪, החל מ־'+terms.recurring_starts_on.split('-').reverse().join('/')+'. קישור אישי יישלח במועד החיוב.';target.appendChild(note);
      if(terms.unpaid_trial_agorot>0){var trial=document.createElement('p');trial.textContent='שיעור ניסיון שטרם שולם — '+(terms.unpaid_trial_agorot/100).toLocaleString('he-IL')+' ₪, בנפרד מההרשמה.';target.appendChild(trial);}
      return;
    }
    var family = terms.family_enrollment === true;
    var recurringInitial = terms.monthly_method === 'recurring' && terms.payment_flow === 'recurring_initial';
    if (!paymentButton && !family && !terms.new_siblings) {
      var balance = document.createElement('h3'); balance.className='checkout-first-amount';
      balance.textContent=(terms.initial_agorot===100 && recurringInitial ? 'חיוב ראשון — ' : 'יתרת חודש — ')+(terms.initial_agorot/100).toLocaleString('he-IL')+' ₪'; target.appendChild(balance);
      if (terms.initial_lesson_agorot != null && !(terms.initial_agorot===100 && recurringInitial)) { var calculation=document.createElement('p'); calculation.textContent='מחושב בהתאם למספר השיעורים שנותרו בחודש.'; target.appendChild(calculation); }
      if (terms.monthly_agorot) { var continuation=document.createElement('p'); continuation.textContent='מהחודש הבא — '+(terms.monthly_agorot/100).toLocaleString('he-IL')+' ₪ בחודש'+(terms.monthly_method==='cash'?' במזומן':' בהוראת קבע')+(terms.recurring_starts_on?', החל מ־'+terms.recurring_starts_on.split('-').reverse().join('/'):'')+'.'; target.appendChild(continuation); }
      if (cashFirst(terms)) { var cashNote=document.createElement('p');cashNote.textContent='יתרת חודש ההצטרפות תשולם במזומן.';target.appendChild(cashNote);if(terms.unpaid_trial_agorot>0){var trialNote=document.createElement('p');trialNote.textContent='ניסיון שטרם שולם — '+(terms.unpaid_trial_agorot/100).toLocaleString('he-IL')+' ₪. סה״כ לתשלום — '+((terms.initial_agorot+terms.unpaid_trial_agorot)/100).toLocaleString('he-IL')+' ₪.';target.appendChild(trialNote);}}
      if (terms.initial_method==='card') { var cardNote=document.createElement('p');cardNote.textContent='יתרת חודש ההצטרפות תשולם באשראי בתשלום חד־פעמי.';target.appendChild(cardNote); }
      return;
    }

    var title = document.createElement('h3'); title.textContent = terms.new_siblings ? 'תשלום משפחתי משותף לשני הילדים' : family ? 'הרשמה משפחתית — הצטרפות אח או אחות' : 'תנאי התשלום שסוכמו עבורכם'; target.appendChild(title);
    if (family) {
      var sibling = document.createElement('p'); sibling.textContent = 'אח או אחות שכבר במסגרת: ' + terms.existing_sibling_name + '. הפרטים והחתימה בטופס זה מיועדים לילד המצטרף בלבד; אין צורך לרשום מחדש את האח הקיים.'; target.appendChild(sibling);
    }
    var line = document.createElement('p'); line.className='checkout-first-amount';
    var amount = (terms.initial_agorot / 100).toLocaleString('he-IL', {style:'currency',currency:'ILS'});
    line.textContent = (family ? 'תשלום חד־פעמי לילד המצטרף — יתרת חודש ' : 'תשלום עבור חודש ') + terms.service_month.slice(0,7).split('-').reverse().join('/') + ': ' + amount + '. הסכום לפי תנאי ההרשמה שסוכמו.';
    target.appendChild(line);
    if (cashFirst(terms)) {
      var trial = terms.unpaid_trial_agorot || 0;
      if (trial > 0) {
        var trialLine = document.createElement('p'); trialLine.textContent = 'שיעור ניסיון שטרם שולם: ' + (trial / 100).toLocaleString('he-IL', {style:'currency',currency:'ILS'}) + '.'; target.appendChild(trialLine);
      }
      var total = document.createElement('p');
      var totalText = document.createElement('strong'); totalText.textContent = 'סה״כ לתשלום במזומן: ' + ((terms.initial_agorot + trial) / 100).toLocaleString('he-IL', {style:'currency',currency:'ILS'}) + '.'; total.appendChild(totalText); target.appendChild(total);
    }
    if (terms.initial_lesson_agorot != null) {
      var breakdown = document.createElement('p');
      breakdown.textContent = family ? 'מחושב בהתאם למספר השיעורים שנותרו בחודש.' : 'מחיר מיוחד לחודש הראשון בלבד: ' + terms.initial_lesson_count + ' שיעורים × ' + (terms.initial_lesson_agorot/100).toLocaleString('he-IL') + ' ₪ = ' + amount + '. הסכום לפי תנאי ההרשמה שסוכמו.';
      target.appendChild(breakdown);
    }
    if (family) {
      var familyMonthly = document.createElement('p'); familyMonthly.textContent = 'מהחודש הבא המחיר החודשי לשני הילדים יחד יתעדכן ל־1,200 ₪, החל מ־' + terms.recurring_starts_on.split('-').reverse().join('/') + '. התשלום כעת הוא חד־פעמי עבור האח המצטרף.'; target.appendChild(familyMonthly);
    }
    if (terms.monthly_agorot && !family) {
      var monthly = document.createElement('p');
      monthly.textContent = 'המחיר החודשי להמשך: ' + (terms.monthly_agorot / 100).toLocaleString('he-IL', {style:'currency',currency:'ILS'}) + (terms.sibling_discount ? ' · מחיר אחים' : '') + '.';
      var personalRecurring = terms.monthly_agorot !== 65000 && terms.monthly_method === 'recurring' && /^\d{4}-\d{2}-\d{2}$/.test(terms.recurring_starts_on || '');
      if (personalRecurring) {
        monthly.textContent = 'המחיר החודשי שסוכם עבורכם: ' + (terms.monthly_agorot / 100).toLocaleString('he-IL') + ' ש״ח ב־' + Number(terms.recurring_starts_on.slice(8,10)) + ' בכל חודש, החל מ־' + terms.recurring_starts_on.split('-').reverse().join('/') + (recurringInitial ? '. לאחר התשלום הראשון המרכז יעדכן את הוראת הקבע לסכום ולמועד אלה.' : '. הוראת הקבע תוסדר בנפרד.');
      }
      target.appendChild(monthly);
      if (!personalRecurring && terms.monthly_method === 'recurring' && terms.recurring_starts_on) {
        var start = document.createElement('p'); start.textContent = 'מועד החיוב הבא שסוכם: ' + terms.recurring_starts_on.split('-').reverse().join('/') + (recurringInitial ? '. לאחר התשלום הראשון המרכז יעדכן את הוראת הקבע למועד זה ולמחיר החודשי שסוכם.' : '. הקמתה תאושר בנפרד.'); target.appendChild(start);
      }
    }
    var method = document.createElement('p');
    method.textContent = terms.initial_method === 'cash' ? 'יתרת חודש ההצטרפות תשולם במזומן. הוראת הקבע לחודשים הבאים תוסדר בנפרד.' : terms.initial_method === 'card' ? 'יתרת חודש ההצטרפות תשולם באשראי בקישור חד־פעמי. מהחודש הבא התשלום במזומן.' : terms.monthly_method === 'cash' ? 'סוכם על תשלום הסכומים המפורטים לעיל והתשלום החודשי במזומן. אין צורך להזין אשראי או להקים הוראת קבע. השלמת הטופס אינה אישור קבלת תשלום.' : recurringInitial ? 'עברו ל־Grow להזנת אשראי ולהקמת הוראת קבע. החיוב הראשון יבוצע מיד בסכום התשלום המוצג כאן. לאחריו המרכז יעדכן את הסכום והתאריך לחיובים הבאים כפי שסוכם לעיל.' : 'הוראת הקבע לחודשים הבאים תוסדר בנפרד. הקישור כאן מיועד לתשלום חד־פעמי ליתרת החודש בלבד.';
    target.appendChild(method);
    if (paymentButton && terms.new_siblings) {
      var familyLink=document.createElement('a');familyLink.href=terms.family_url;familyLink.target='_top';familyLink.className='btn btn-primary';familyLink.textContent='להמשך ההרשמה המשפחתית והתשלום המשותף';target.appendChild(familyLink);return;
    }
    if (paymentButton && terms.initial_agorot > 0 && !cashFirst(terms) && safeLink(terms.payment_url)) {
      if(!savedLinkReady){
        var hold=document.createElement('p');hold.textContent='ההרשמה שמורה. נדרשת בדיקת המרכז לפני התשלום.';target.appendChild(hold);return;
      }
      var a = document.createElement('a'); a.href = terms.payment_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'btn btn-primary'; a.textContent = (recurringInitial ? 'לתשלום הראשון ולהקמת הוראת קבע · ' : 'לתשלום מאובטח ב־Grow · ') + amount; target.appendChild(a);
      var note = document.createElement('p'); note.textContent = 'אם כבר שילמתם, אין לשלם שוב. פתיחת הקישור או השלמת ההרשמה אינן אישור שהתקבל תשלום.'; target.appendChild(note);
    }
  }
  var signedView = null;
  var savedLinkReady = false;
  function prepareAgreement(terms) {
    var target = document.getElementById('agreement-quote');
    if (!target) return; // An older cached HTML document can still finish its original form.
    function value(id) { var node=document.getElementById(id); return node ? node.value.trim() : ''; }
    var parent = (value('parent_first_name') + ' ' + value('parent_last_name')).trim();
    var student = (value('student_first_name') + ' ' + value('student_last_name')).trim();
    var view = EnrollmentAgreement.view(terms, parent, student);
    if (JSON.stringify(signedView) === JSON.stringify(view)) return;
    target.replaceChildren();
    function add(tag, text) {
      var element = document.createElement(tag); element.textContent=text; target.appendChild(element);
    }
    add('h4','הסכם הרשמה לתוכנית הלימודים');
    add('p','גרסת התקנון ' + view.version);
    view.sections.forEach(function(section, index) {
      add('h5', (index + 1) + '. ' + section[0]);
      section[1].forEach(function(clause, n) { add('p', (index + 1) + '.' + (n + 1) + ' ' + clause); });
    });
    var priorTerms = document.getElementById('terms');
    if (priorTerms) priorTerms.hidden = true;
    signedView = view;
  }
  document.addEventListener('form-step-shown', function() { if (terms) prepareAgreement(terms); });
  document.addEventListener('input', function(event) {
    if (terms && /^(parent|student)_(first|last)_name$/.test(event.target.id)) prepareAgreement(terms);
  });
  window.EnrollmentPayment = {
    agreement: function () { return signedView; },
    isDeferred: function(){return ready&&terms&&terms.deferred_recurring_start===true;},
    init: function (kind, token) {
      if (!token) { var unavailable=document.querySelector('form'); if(unavailable){unavailable.hidden=true;unavailable.insertAdjacentHTML('beforebegin','<p>להרשמה לתוכנית נדרש קישור אישי מהמרכז. התשלום מופיע בשלב האחרון של ההרשמה.</p>');} return; }
      ready = false;
      var form = document.querySelector('form');
      form.hidden = true; form.inert = true;
      form.addEventListener('input', function(e){ edited.add(e.target.id); });
      form.addEventListener('change', function(e){ edited.add(e.target.id); });
      box = document.createElement('section'); box.className = 'enrollment-payment-terms'; box.id='enrollment-checkout'; box.setAttribute('aria-live','polite');
      // Outside the step containers so the agreed terms remain visible before submission.
      form.parentNode.insertBefore(box, form);
      message('טוענים את תנאי התשלום האישיים…');
      form.addEventListener('submit', function (e) { if (!ready) { e.preventDefault(); e.stopImmediatePropagation(); message('תנאי התשלום טרם נטענו. רעננו לפני השלמת ההרשמה.'); } }, true);
      var c = window.ENROLLMENT_PAYMENT_CONFIG;
      fetch(c.url + '/rest/v1/rpc/registration_payment_terms', {method:'POST',headers:{'Content-Type':'application/json',apikey:c.key},body:JSON.stringify({kind:kind,token:token})})
        .then(function (r) { if (!r.ok) throw Error('terms_failed'); return r.json(); })
        .then(async function (r) {
          if (!r.ok) throw Error('invalid_link');
          terms = r.terms; verified = r.payment_verified === true;
          if (terms && (!Number.isInteger(terms.initial_agorot) || terms.initial_agorot<0 || !/^\d{4}-\d{2}-01$/.test(terms.service_month) || ['cash','recurring'].indexOf(terms.monthly_method)<0 || (!cashFirst(terms)&&terms.initial_agorot>0&&!safeLink(terms.payment_url)))) throw Error('invalid_terms');
          if (terms && terms.initial_method != null && (['cash','card'].indexOf(terms.initial_method)<0 || terms.payment_flow!=='separate' || terms.initial_agorot<=0 || (cashFirst(terms) && terms.payment_url))) throw Error('invalid_initial_method');
          if(terms&&terms.deferred_recurring_start!==undefined&&(terms.deferred_recurring_start!==true||terms.initial_agorot!==0||terms.monthly_method!=='recurring'||terms.payment_flow!=='separate'||!Number.isInteger(terms.monthly_agorot)||terms.monthly_agorot<=0||!/^\d{4}-\d{2}-10$/.test(terms.recurring_starts_on||'')||terms.payment_url||terms.family_enrollment||terms.new_siblings))throw Error('invalid_deferred_terms');
          if (kind === 'trial' && r.prefill) {
            ['parent_name','parent_phone','student_first_name','student_last_name','class_name','school_name'].forEach(function(key){
              var field = document.getElementById(key), value = r.prefill[key];
              if (!field || edited.has(key) || field.value || typeof value !== 'string' || !value) return;
              if (field.tagName === 'SELECT' && !Array.from(field.options).some(function(o){ return o.value === value; })) {
                if (key !== 'school_name') return;
                field.add(new Option(value, value));
              }
              field.value = value;
            });
          }
          if (terms && terms.family_enrollment && (terms.family_enrollment !== true || terms.monthly_method !== 'recurring' || terms.payment_flow !== 'separate' || terms.monthly_agorot !== 60000 || terms.family_monthly_agorot !== 120000 || terms.initial_lesson_agorot !== 15000 || typeof terms.existing_sibling_name !== 'string' || !terms.existing_sibling_name.trim() || !/^\d{4}-\d{2}-10$/.test(terms.recurring_starts_on || ''))) throw Error('invalid_family_terms');
          if (terms && terms.new_siblings) { var familyNote=document.querySelector('.payment-note'); if(familyNote) familyNote.textContent='שני אחים חדשים מצטרפים יחד: 150 ₪ לכל שיעור שנותר לכל ילד. לאחר הפרטים והחתימות של שני הילדים, יוצג תשלום משותף אחד בשלב האחרון. מהחודש הבא: 600 ₪ לילד — 1,200 ₪ למשפחה; המרכז יעדכן את הסכום ומועד החיוב ב־Grow.'; }
          if (terms && terms.monthly_agorot) {
            var price = document.querySelector('.payment-price');
            if (price) price.textContent = terms.family_enrollment ? '1,200 ₪ / לחודש לשני הילדים — מהחודש הבא' : (terms.monthly_agorot/100).toLocaleString('he-IL') + ' ₪ / לחודש — המחיר שסוכם עבורכם';
          }
          if (terms && terms.initial_lesson_agorot != null && (!Number.isInteger(terms.initial_lesson_agorot) || terms.initial_lesson_agorot<=0 || !Number.isInteger(terms.initial_lesson_count) || terms.initial_lesson_count<(terms.deferred_recurring_start===true?0:1) || terms.initial_lesson_agorot*terms.initial_lesson_count!==terms.initial_agorot)) throw Error('invalid_breakdown');
          if (terms && terms.unpaid_trial_agorot != null && (!Number.isInteger(terms.unpaid_trial_agorot) || terms.unpaid_trial_agorot < 0 || terms.unpaid_trial_agorot > 10000000 || (terms.unpaid_trial_agorot > 0 && !cashFirst(terms) && terms.deferred_recurring_start!==true))) throw Error('invalid_unpaid_trial');
          if (terms && terms.new_siblings && (terms.new_siblings !== true || terms.monthly_agorot !== 120000 || terms.payment_flow !== 'recurring_initial' || !/^https:\/\/ohadmath12\.github\.io\/MyMath\/family\.html#family=[a-f0-9]{64}$/.test(terms.family_url || ''))) throw Error('invalid_family_terms');
          var programPayment=document.getElementById('payment');if(programPayment)programPayment.hidden=true;
          ready = true;
          if (window.FormPaymentStep) window.FormPaymentStep.configure(false);
          if (!terms) throw Error('missing_terms');
          prepareAgreement(terms);
          resuming = r.registration_saved === true;
          var embedded = terms.new_siblings && window.parent !== window && new URLSearchParams(location.search).get('family_embed') === '1';
          if(resuming&&!verified&&!embedded&&!terms.new_siblings&&terms.payment_url){
            try{
              var statusResponse=await fetch(c.url+'/rest/v1/rpc/registration_grow_status',{
                method:'POST',headers:{'Content-Type':'application/json',apikey:c.key},
                body:JSON.stringify({kind:kind,token:token,refresh:true}),signal:window.CheckoutFlow.timeoutSignal(12000)
              });
              var status=await statusResponse.json();
              if(statusResponse.ok&&status.ok===true){
                if(status.paid===true)verified=true;
                savedLinkReady=status.state==='pending'&&status.paid===false&&status.can_complete===false;
              }
            }catch(e){savedLinkReady=false;}
          }
          if (embedded) { box.hidden=true; } else {
            render(box,resuming);

          }
          if(!resuming&&!embedded){box.querySelectorAll('p').forEach(function(p){p.textContent=p.textContent.replace(/לאחר התשלום הראשון המרכז יעדכן את הוראת הקבע למועד זה ולמחיר החודשי שסוכם\./,'').replace(/לאחריו המרכז יעדכן את הסכום והתאריך לחיובים הבאים כפי שסוכם לעיל\./,'');});}
          if (!embedded) {
            var submitButton=document.getElementById('submit-btn');if(submitButton)submitButton.disabled=false;var label=document.getElementById('submit-btn-label');if(label&&(cashFirst(terms)||terms.deferred_recurring_start===true))label.textContent='אישור והשלמת ההרשמה';
          }
          if (!resuming) { form.hidden=false;form.inert=false; }
          if(!embedded&&!resuming&&window.CheckoutFlow)window.CheckoutFlow.resume(kind,token);
          if (r.registration_saved === true) document.dispatchEvent(new CustomEvent('registration-payment-resume',{detail:{registrationId:r.registration_id}}));
        }).catch(function () { message('לא הצלחנו לטעון את תנאי ההרשמה האישיים. רעננו את העמוד או בקשו קישור אישי חדש מהמרכז.'); });
    },
    completed: function () {
      if (saved || !terms || !ready) return;
      saved = true; box.hidden = true;
      if (terms.new_siblings && window.parent !== window && new URLSearchParams(location.search).get('family_embed') === '1') return;
      var result = document.createElement('section'); result.className='enrollment-payment-terms'; if(resuming) {render(result,true);checkControls.forEach(function(n){result.appendChild(n);});box=result;} else { var note=document.createElement('p');note.textContent='ההרשמה נשלחה. המרכז יבדוק את קבלת התשלום וישלים את הטיפול.';result.appendChild(note); } document.getElementById('success-card').appendChild(result);
      if (window.FormPaymentStep) window.FormPaymentStep.show(result);
    }
  };
})();
