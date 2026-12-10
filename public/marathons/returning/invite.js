const api='https://kstdmsfalsqpomaoddoq.supabase.co/rest/v1/rpc/repeat_marathon_response';
const key='sb_publishable_V1975vBFl1SQ4xKowUfCtQ_3-jhmrza';
const cap=location.hash.slice(1);
const el=id=>document.getElementById(id);
const button=el('action');
const date=new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short'});
const money=new Intl.NumberFormat('he-IL',{style:'currency',currency:'ILS',maximumFractionDigits:2});
let next='view',busy=false;
function show(message,label,action){
 el('status').textContent=message;
 button.textContent=label??'';button.hidden=!label;next=action??'view';
}
async function run(action){
 if(busy)return;
 if(!/^[a-f0-9]{64}$/.test(cap)){show('קישור ההזמנה אינו תקין.');return;}
 busy=true;button.disabled=true;
 try{
  const response=await fetch(api,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
   headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify({cap,action})});
  const data=await response.json();
  if(!response.ok){
   if(['unavailable','target_unavailable'].includes(data.message)){el('details').hidden=true;show('ההזמנה אינה זמינה כעת. פנו לצוות לתיאום המפגש.');return;}
   throw Error();
  }
  el('student').textContent=data.student;
  el('meeting').textContent=data.meeting?data.meeting+' · '+date.format(new Date(data.starts_at)):'נתאם איתך את המועד לאחר ההרשמה';
  el('terms').textContent=money.format(data.amount/100)+' · '+(data.method==='cash'?'מזומן':'Grow');
  el('details').hidden=false;
  switch(data.state){
   case 'invited':show('נא לאשר את ההשתתפות במרתון.',data.method==='cash'?'אישור הרשמה במזומן':'אישור הרשמה והמשך לתשלום','confirm');break;
   case 'paid':show('ההרשמה אושרה והתשלום התקבל. תודה!');break;
   case 'cash':show('ההרשמה אושרה. סוכם תשלום במזומן.');break;
   case 'registered':show('ההרשמה אושרה. אפשר להמשיך לתשלום.','המשך לתשלום ב־Grow','pay');break;
   case 'pending':show('קישור התשלום בהכנה.','בדיקת קישור התשלום','pay');break;
   case 'ready':{
    const u=new URL(data.url);
    if(u.origin!=='https://pay.grow.link'||u.username||u.password)throw Error();
    location.assign(u.href);break;
   }
   case 'review':show('ההרשמה התקבלה. לבירור מצב התשלום פנו לצוות.');break;
   default:throw Error();
  }
 }catch{show('לא התקבלה תשובה. אפשר לבדוק מחדש את מצב ההזמנה.','בדיקה חוזרת','view');}
 finally{busy=false;button.disabled=false;}
 if(action==='confirm'&&next==='pay')await run('pay');
}
button.addEventListener('click',()=>void run(next));
void run('view');
