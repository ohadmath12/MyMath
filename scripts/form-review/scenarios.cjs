// Only fixture inputs live here. Text and form stages come from the deployed renderers.
const token='a'.repeat(64),childTokens=['b'.repeat(64),'c'.repeat(64)];
const examplePay='https://pay.grow.link/review-only';
const start='2027-01-10',month='2026-12-01';
const forms=[
 ['individual','הרשמה ליחיד','index.html',[['recurring','הוראת קבע'],['deferred','יתרת חודש 0 ₪'],['cash','מזומן'],['from-trial','קישור הרשמה לאחר ניסיון'],['saved-paid','הרשמה שמורה ותשלום שאושר'],['public','פתיחה ללא קישור אישי'],['advance','הסדר קודם · חיוב פתיחה 1 ₪']]],
 ['family','הרשמה משפחתית — שני אחים','family.html',[['recurring','תשלום משפחתי משותף']]],
 ['sibling','הרשמה — אח מצטרף למסגרת','index.html',[['recurring','השלמה חד־פעמית']]],
 ['inquiry','השארת פרטים','inquiry/index.html',[['public','טופס ציבורי']]],
 ['lead','השלמת פרטי ליד','lead/index.html',[['personal','קישור אישי']]],
 ['trial','שיעור ניסיון','trial/index.html',[['public','קישור ציבורי'],['grow','שעה · אשראי'],['cash','שעה · מזומן'],['double-grow','שעתיים · אשראי'],['double-cash','שעתיים · מזומן'],['lead-grow','ליד קיים · אשראי'],['lead-cash','ליד קיים · מזומן'],['lead-double-grow','ליד קיים · שעתיים · אשראי'],['lead-double-cash','ליד קיים · שעתיים · מזומן']]],
 ['trial-sibling','שיעור ניסיון — אח נוסף','trial/index.html',[['grow','שעה · אשראי'],['cash','שעה · מזומן'],['double-grow','שעתיים · אשראי'],['double-cash','שעתיים · מזומן']]],
 ['marathon','מרתון','marathons/index.html',[['public','קישור ציבורי'],['grow','קישור אישי · אשראי'],['cash','קישור אישי · מזומן'],['paid-unassigned','תשלום שהתקבל · לפני בחירת מרתון'],['returning','תלמיד חוזר · מרתון נוסף'],['recorded','תלמיד חוזר · תשלום שתועד']]]
];
function fixtures(kind,route){
 const cash=route.includes('cash'),double=route.includes('double');
 const family=kind==='family',sibling=kind==='sibling',deferred=route==='deferred';
 const amount=family?30000:sibling?45000:deferred?0:route==='advance'?100:48000;
 const terms={initial_agorot:amount,monthly_agorot:family?120000:sibling?60000:65000,monthly_method:cash?'cash':'recurring',service_month:month,recurring_starts_on:start,payment_flow:sibling||deferred?'separate':'recurring_initial',payment_url:cash||deferred?null:examplePay};
 if(route==='recurring'&&!family&&!sibling)Object.assign(terms,{initial_lesson_agorot:16000,initial_lesson_count:3});
 if(deferred)terms.deferred_recurring_start=true;
 if(sibling)Object.assign(terms,{family_enrollment:true,existing_sibling_name:'האח לדוגמה',family_monthly_agorot:120000,initial_lesson_count:3,initial_lesson_agorot:15000});
 if(family)Object.assign(terms,{new_siblings:true,family_url:'https://ohadmath12.github.io/MyMath/family.html#family='+token});
 const trial={ok:true,duration_minutes:double?120:60,amount_agorot:double?30000:15000,payment_method:cash?'cash':'grow',payment_url:cash?null:examplePay};
 if(kind==='trial-sibling'||route.startsWith('lead-'))trial.prefill={parent_name:'הורה לדוגמה'};
 const children=childTokens.map((t,i)=>({name:['ילד א׳ לדוגמה','ילד ב׳ לדוגמה'][i],token:t,lessons:1,completed:false}));
 const event={id:'example',title:'מרתון לדוגמה',grade:'י',study_level:'4 יח״ל',starts_at:'2027-01-05T15:00:00Z',ends_at:'2027-01-05T17:00:00Z',timezone:'Asia/Jerusalem',quoted_agorot:10000,revision:1};
 return {terms,trial,children,event,cash,deferred};
}
module.exports={forms,fixtures,token,examplePay};
