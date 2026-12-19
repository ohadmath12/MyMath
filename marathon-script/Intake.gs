// Marathon-only endpoint. Public access is through the authenticated Cloudflare gateway.
var MW_BOOK='1QEgeUA2bXlBFs2sl5QoZUxgBzvRlvxcbVJb0ptGgdG4';
var MW_LOG='קליטת טופס מרתונים';
var MW_SCHOOLS=['חטיבת הביניים הראשונים, גני תקווה','חטיבת בראשית, גני תקווה','תיכון מיתר, גני תקווה','חטיבת בן צבי, קריית אונו','תיכון בן צבי, קריית אונו','קציר, קריית אונו','חטיבת שמעון פרס, קריית אונו','חטיבת שז"ר, קריית אונו'];
var MW_CLASSES=['ז','ח','ט','י','י״א','י״ב'];
var MW_LEVELS=['לא רלוונטי','הקבצה א','הקבצה א׳ חדשה','הקבצה ב','3 יח״ל','4 יח״ל','5 יח״ל','לא ידוע עדיין'];
function mwText_(v,max){if(typeof v!=='string')throw Error('invalid_field');v=v.normalize('NFKC').trim().replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ');if(v.length>max)throw Error('invalid_field');return v;}
function mwPhone_(v,optional){v=mwText_(v||'',40).replace(/[\s().-]/g,'').replace(/^(?:\+972|00972)/,'0');if(optional&&!v)return '';if(!/^05\d{8}$/.test(v))throw Error('invalid_phone');return v;}
function mwSafe_(s){return /^[=+@-]/.test(String(s))?"'"+s:s;}
function mwName_(s){return String(s).normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[׳״'"\u200e\u200f]/g,'').toLowerCase();}
function mwNormalize_(a){
 if(!a||typeof a!=='object'||Array.isArray(a))throw Error('invalid_payload');
 if(a.parent_first_name!==undefined||a.parent_last_name!==undefined||a.parent_name_version!==undefined)a.parent_name=ParentNameContract.normalize(a);
 var interest=a.request_kind==='interest',v2=interest&&a.form_version===2;if(a.request_kind&&!interest)throw Error('invalid_kind');if(a.form_version!==undefined&&!v2)throw Error('invalid_version');
 var p={id:mwText_(a.client_submission_id,64),event:interest?'':mwText_(a.event_id,80),first:mwText_(a.student_first_name,60),last:mwText_(a.student_last_name,60),school:mwText_(a.school_name,120),grade:mwText_(a.class_name,20),level:mwText_(a.units,40),parent:mwText_(a.parent_name,100),phone:mwPhone_(a.parent_phone,false),studentPhone:mwPhone_(a.student_phone,true),email:mwText_(a.parent_email||'',150),notes:mwText_(a.notes||'',1000),price:interest?'':a.quoted_price};
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.id)||(!interest&&!p.event)||!p.first||!p.last||!p.parent)throw Error('invalid_required');
 if(p.school==='אחר'){p.school=mwText_(a.school_other,120);if(!p.school)throw Error('invalid_school');}else if(!(v2&&!p.school)&&MW_SCHOOLS.indexOf(p.school)<0)throw Error('invalid_school');
 if(MW_CLASSES.indexOf(p.grade)<0||MW_LEVELS.indexOf(p.level)<0)throw Error('invalid_study');
 if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))throw Error('invalid_email');
 if(interest){
  p.kind='interest';p.city=a.school_name==='אחר'?mwText_(a.school_city||'',80):p.school.split(', ').slice(1).join(', ');
  if(!v2&&!p.city)throw Error('invalid_city');p.examDate=mwText_(a.exam_date||'',10);if(v2)p.version=2;
  if(p.examDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(p.examDate)||!isFinite(Date.parse(p.examDate+'T12:00:00Z'))||new Date(p.examDate+'T12:00:00Z').toISOString().slice(0,10)!==p.examDate))throw Error('invalid_exam_date');
 }else if(typeof p.price!=='number'||!isFinite(p.price)||p.price<0)throw Error('invalid_price');
 if(a.registration_event_id){if(!v2)throw Error('invalid_version');p.registrationEventId=mwCommandId_(a.registration_event_id);}
 return p;
}
function mwEvents_(ss){var today=Utilities.formatDate(new Date(),'Asia/Jerusalem','yyyy-MM-dd');return ss.getSheetByName('מרתונים').getRange('A5:I1000').getValues().filter(function(r){return r[7]&&r[0]&&r[1] instanceof Date&&Utilities.formatDate(r[1],'Asia/Jerusalem','yyyy-MM-dd')>=today&&r[5]==='הרשמה פתוחה'&&typeof r[4]==='number'&&isFinite(r[4])&&r[4]>=0;});}
function mwCatalog_(ss){return mwCampaignRows_(ss).map(function(r){return{id:String(r[7]),name:String(r[0]),price:r[4]};});}
function mwEnsureLog_(ss){
 var log=ss.getSheetByName(MW_LOG);if(log&&log.getLastRow()>0){if(log.getRange(1,1).getValue()!=='מזהה בקשה')throw Error('intake_schema_mismatch');return log;}
 if(!log)log=ss.insertSheet(MW_LOG);log.setRightToLeft(true);log.setFrozenRows(1);log.setHiddenGridlines(true);
 log.getRange(1,1,1,19).setValues([['מזהה בקשה','נשלח בתאריך','מרתון שנבחר','שם פרטי','שם משפחה','בית ספר','כיתה','רמה','שם הורה','טלפון הורה','טלפון תלמיד','דוא״ל הורה','הערות','מצב קליטה','פירוט בקרה','שורה במשתתפים','מזהה משתתף','מזהה מרתון','נתוני מקור לשחזור']]);
 log.getRange('A1:S1').setBackground('#1e293a').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);log.setRowHeight(1,42);log.setColumnWidths(1,19,150);log.setColumnWidth(3,300);log.setColumnWidth(15,320);log.getRange('B2:B1000').setNumberFormat('dd/MM/yyyy HH:mm');log.getRange('J2:L1000').setNumberFormat('@');log.hideColumns(19);return log;
}
function installMarathonWebIntake(){mwRequireOwner_();var ss=SpreadsheetApp.openById(MW_BOOK);mwEnsureLog_(ss);if(!ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='retryMarathonIntake';}))ScriptApp.newTrigger('retryMarathonIntake').timeBased().everyMinutes(5).create();console.log('Marathon intake ready; open events: '+mwCatalog_(ss).length);}
function doGet(){try{return mwManagerPage_();}catch(error){return ContentService.createTextOutput(JSON.stringify({ok:false})).setMimeType(ContentService.MimeType.JSON);}}
function doPost(e){
 var result;
 try{
  if(!e||!e.postData||typeof e.postData.contents!=='string'||e.postData.contents.length>12000)throw Error('invalid_body');
  var body=JSON.parse(e.postData.contents),secret=PropertiesService.getScriptProperties().getProperty('MARATHON_GATEWAY_SECRET');
  if(body&&body.payload&&body.payload.operation==='marathon_personal_links')return ContentService.createTextOutput(JSON.stringify(mwCrmPersonalLinks_(body.payload))).setMimeType(ContentService.MimeType.JSON);
  if(!secret||!body||body.gateway_secret!==secret||!body.payload)throw Error('unauthorized');
  var a=body.payload;
  if(a.operation==='marathon_returning_context')return ContentService.createTextOutput(JSON.stringify({ok:true,context:mwReturningContext_(a.invitation_token)})).setMimeType(ContentService.MimeType.JSON);
  if(a.operation==='marathon_returning_resume')return ContentService.createTextOutput(JSON.stringify(mwReturningResume_(a.invitation_token))).setMimeType(ContentService.MimeType.JSON);
  var ss=SpreadsheetApp.openById(MW_BOOK);
  if(a.operation==='marathon_catalog')result={ok:true,events:mwCatalog_(ss)};
  else if(a.operation==='marathon_intake'){
   var p=mwNormalize_(a),lock=LockService.getScriptLock();lock.waitLock(20000);
   try{if(a.invitation_token)p=mwBindInvitation_(p,a.invitation_token);result=mwIntake_(ss,p,a);}finally{lock.releaseLock();}
  }else throw Error('invalid_operation');
 }catch(error){console.error('Marathon intake: '+String(error.message));result={ok:false,code:['event_changed','study_mismatch','invalid_invitation','invitation_identity'].indexOf(error.message)>=0?error.message:'intake_failed'};}
 if(result&&result.ok&&typeof mwCrmSyncSafely_==='function')mwCrmSyncSafely_();
 return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
function mwIntake_(ss,p,a){
 if(p.registrationEventId){var eventResult=mwEventIntake_(ss,p,a);return Object.assign(eventResult,{eventTitle:mwRegistrationTitleFromReceipt_(ss,p.id)});}
 var log=mwEnsureLog_(ss),records=log.getLastRow()>1?log.getRange(2,1,log.getLastRow()-1,19).getValues():[],old=records.findIndex(function(r){return r[0]===p.id;});
 if(old>=0){
  var saved=JSON.parse(records[old][18]);if(mwRequestIdentity_(saved)!==JSON.stringify(p))throw Error('receipt_mismatch');
  if(['נקלט','כבר רשום','נדרש בירור'].indexOf(records[old][13])<0)mwProcess_(ss,log,old+2,saved);
  return mwIntakeResponse_(ss,log,old+2,saved);
 }
 ParentNameContract.normalize({parent_name:p.parent}); // New receipt only; historical exact replay remains untouched.
 var interest=p.kind==='interest',events=interest?[]:mwCampaignRows_(ss).filter(function(r){return String(r[7])===p.event;});
 if(!interest&&events.length===1&&(events[0][2]!==p.grade||(events[0][6]&&events[0][6]!==p.school)))throw Error('study_mismatch');
 if(!interest&&(events.length!==1||events[0][4]!==p.price))throw Error('event_changed');
 // Freeze server-owned terms in the durable receipt before writing participants.
 if(p.version===2)p=Object.assign({},p,{checkout:p.invitationId?mwInvitationTerms_(p.invitationId):mwCheckout_()});
 var lr=Math.max(2,log.getLastRow()+1);if(lr>log.getMaxRows())log.insertRowsAfter(log.getMaxRows(),500);
 log.getRange(lr,1,1,19).setValues([[p.id,new Date(),mwSafe_(interest?'בקשה כללית — ממתינה לשיבוץ':events[0][0]),mwSafe_(p.first),mwSafe_(p.last),mwSafe_(p.school),p.grade,p.level,mwSafe_(p.parent),p.phone,p.studentPhone,mwSafe_(p.email),mwSafe_(mwRequestNotes_(p)),'ממתין','','','',p.event,JSON.stringify(p)]]);
 mwProcess_(ss,log,lr,p);return mwIntakeResponse_(ss,log,lr,p);
}
function mwResult_(log,row,status,detail,participantRow,uid,event){log.getRange(row,14,1,5).setValues([[status,mwSafe_(detail),participantRow,uid,event]]);}
function mwReview_(message){var e=Error(message);e.review=true;throw e;}
function mwProcess_(ss,log,lr,p){
 if(p.registrationEventId)return mwEventProcess_(log,lr,p);
 if(mwPersonalCredit_(p)||p.checkout&&p.checkout.meeting){
  // The intake log is durable before this RPC. A failed import is retried by the existing intake trigger.
  try{
   // A legacy importer would add an unpaid participant to the placement queue.
   var credit=mwPersonalCredit_(p);
   if(credit){
    var before=mwEventRpc_('marathon_price_status',{invitation_id:p.id});
    if(!before||['missing','pending','review','paid'].indexOf(before.state)<0)return;
   }
   var draft={
   source_key:'receipt:'+p.id,student_first_name:p.first,student_last_name:p.last,parent_name:p.parent,
   parent_phone:p.phone,school_name:p.school,grade:p.grade,study_level:p.level,quoted_agorot:Math.round(p.checkout.amount*100),
   agreed_method:p.checkout.method,received_agorot:0,status:'pending',attendance:'pending',notes:mwRequestNotes_(p)
   };
   if(credit)draft.price_invitation=true;
   if(p.checkout.meeting){
    draft.selected_target_kind=p.checkout.meeting.kind;draft.selected_target_id=p.checkout.meeting.id;
   }
   var result=mwEventRpc_('import_marathon_registration',{p:draft});
   if(!result||!result.id)return;
  }catch(e){return;}
  mwResult_(log,lr,'נקלט','פרטים נשמרו לבדיקת תשלום','',result.id,'');
  return;
 }
 try{
  var sh=ss.getSheetByName('משתתפי מרתונים'),rows=sh.getRange('A5:X1000').getValues();
  var receipt=rows.findIndex(function(r){return String(r[16]).indexOf('טופס מרתון: '+p.id)>=0;});
  if(receipt>=0){mwResult_(log,lr,'נקלט','',receipt+5,rows[receipt][19],rows[receipt][23]);return;}
  var interest=p.kind==='interest',sources=interest?mwSources_(ss):{};
  var duplicate=rows.findIndex(function(r){return (interest?mwSamePendingInterest_(r,p,sources):String(r[23])===p.event)&&mwName_(r[3])===mwName_(p.first+' '+p.last)&&String(r[4]).replace(/\D/g,'')===p.phone;});
  if(duplicate>=0){mwResult_(log,lr,rows[duplicate][17]==='בוטל'?'נדרש בירור':'כבר רשום','קיימת הרשמה לתלמיד; אין חיוב נוסף. פרטי הפנייה נשמרו לבדיקה.',duplicate+5,rows[duplicate][19],p.event);return;}
  if(!interest&&rows.some(function(r){return (interest?mwSamePendingInterest_(r,p,sources):String(r[23])===p.event)&&mwName_(r[3])===mwName_(p.first+' '+p.last);}))mwReview_('שם זה כבר מופיע במרתון עם טלפון אחר; יש לבדוק לפני הוספת חיוב');
  var events=interest?[]:mwCampaignRows_(ss).filter(function(r){return String(r[7])===p.event;});
  if(!interest&&(events.length!==1||events[0][4]!==p.price))mwReview_('האירוע נסגר או מחירו השתנה בזמן הקליטה; לבדוק מול ההורה');
  var ev=interest?['','','','',p.checkout?p.checkout.amount:'','','','']:events[0],index=rows.findIndex(function(r){return!r[1]&&!r[2]&&!r[17]&&!r[18]&&!r[19];});if(index<0)mwReview_('טבלת המשתתפים מלאה; יש להרחיב אותה');
  var r=index+5,uid='MF-'+Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,p.phone+'|'+mwName_(p.first+' '+p.last)).map(function(b){return('0'+((b+256)%256).toString(16)).slice(-2);}).join('').slice(0,24);
  var values=[`=IF(S${r}="","",IFERROR(XLOOKUP(S${r},'מרתונים'!H$5:H$1000,'מרתונים'!B$5:B$1000),""))`,'',uid+' | '+p.first+' '+p.last,mwSafe_(p.first+' '+p.last),p.phone,mwSafe_(p.school),mwSafe_(p.grade+' / '+p.level),'',ev[4],`=IF(C${r}="","",IF(R${r}="ממתין לשיבוץ",0,IF(ISNUMBER(U${r}),U${r},IF(R${r}="נרשם",IF(ISNUMBER(I${r}),I${r},""),IF(R${r}="רשימת המתנה",0,"")))))`,`=IF(C${r}="","",IF(R${r}="ממתין לשיבוץ","לא",IF(J${r}="","טרם נקבע",IF(L${r}>=J${r},"כן","לא"))))`,'','','',`=IF(J${r}="","",J${r}-L${r})`,`=IF(C${r}="","",IF(R${r}="ממתין לשיבוץ","ממתין לשיבוץ",IF(J${r}="","חיוב טרם נקבע",IF(O${r}<0,"זכות / החזר לבדיקה",IF(O${r}=0,"שולם",IF(L${r}>0,"שולם חלקית","ממתין לתשלום"))))))`,mwSafe_('טופס מרתון: '+p.id+(mwRequestNotes_(p)?' | '+mwRequestNotes_(p):'')),'ממתין לשיבוץ','',uid,'',`=IF(C${r}="","",IF(AND(X${r}<>"",COUNTIFS(X$5:X$1000,X${r},T$5:T$1000,T${r},R$5:R$1000,"<>בוטל")>1),"הרשמה כפולה",IF(J${r}="","יש לקבוע חיוב",IF(AND(L${r}<>0,M${r}=""),"חסר תאריך תשלום",""))))`,'',ev[7]];
  sh.getRange(r,3).clearDataValidations();sh.getRange(r,5).setNumberFormat('@');sh.getRange(r,1,1,24).setValues([values]);sh.getRange(r,23).setNote('מקור: טופס המרתונים. פרטי ההורה בלשונית '+MW_LOG+'.');SpreadsheetApp.flush();mwResult_(log,lr,'נקלט','',r,uid,ev[7]);
 }catch(error){mwResult_(log,lr,error.review?'נדרש בירור':'ממתין',error.review?error.message:'תקלה טכנית; ניסיון אוטומטי נוסף מתבצע כל 5 דקות','','',p.event);if(!error.review)throw error;}
}
function retryMarathonIntake(){var lock=LockService.getScriptLock();if(!lock.tryLock(20000))return;try{var ss=SpreadsheetApp.openById(MW_BOOK),log=ss.getSheetByName(MW_LOG);if(!log||log.getLastRow()<2)return;var rows=log.getRange(2,1,log.getLastRow()-1,19).getValues(),count=0;rows.forEach(function(r,i){if(r[13]==='ממתין'&&r[18]&&count++<30)mwProcess_(ss,log,i+2,JSON.parse(r[18]));});}finally{lock.releaseLock();if(typeof mwCrmSyncSafely_==='function')mwCrmSyncSafely_();}}

// Keep original receipts intact; new fields live in their versioned source payload.
function mwRequestNotes_(p){return [p.kind==='interest'?'בקשת השתתפות כללית':'',p.city?'עיר: '+p.city:'',p.examDate?'מועד מבחן: '+p.examDate:'',p.notes].filter(Boolean).join(' | ');}
function mwReceipt_(r){var match=String(r[16]||'').match(/טופס מרתון: ([0-9a-f-]{36})/i);return match?match[1]:'';}
function mwSources_(ss){var log=ss.getSheetByName(MW_LOG),out={};if(!log||log.getLastRow()<2)return out;log.getRange(2,1,log.getLastRow()-1,19).getValues().forEach(function(r){try{var p=JSON.parse(r[18]);out[r[0]]={payload:p,received:r[1] instanceof Date?Utilities.formatDate(r[1],'Asia/Jerusalem','dd/MM/yyyy'):''};}catch(e){}});return out;}
function mwSamePendingInterest_(r,p,sources){var source=sources[mwReceipt_(r)],old=source&&source.payload;return !r[23]&&!r[18]&&r[17]==='ממתין לשיבוץ'&&old&&old.kind==='interest'&&old.school===p.school&&old.grade===p.grade&&old.level===p.level&&old.examDate===p.examDate;}

function mwRequestIdentity_(p){var copy=Object.assign({},p);delete copy.checkout;return JSON.stringify(copy);}
function mwGrowUrl_(value){var url=mwText_(value,2048);if(/^https:\/\/ohad-lavon\.com\/forms\/pay\/#[a-f0-9]{64}$/.test(url))return url;if(!/^https:\/\/(?:[a-z0-9-]+\.)*(?:grow\.link|meshulam\.co\.il|grow\.business)\/[^\s<>"\\]+$/i.test(url))throw Error('יש להזין קישור תשלום מאובטח של Grow');return url;}
function mwPaymentSettings_(){var raw=PropertiesService.getScriptProperties().getProperty('MW_PAYMENT_SETTINGS_V1');return raw?JSON.parse(raw):{amount:100,url:'',revision:''};}
function mwCheckout_(){var s=mwPaymentSettings_();if(!s.url)return null;if(typeof s.amount!=='number'||!isFinite(s.amount)||s.amount<=0)throw Error('invalid_payment_settings');return{amount:s.amount,url:mwGrowUrl_(s.url),revision:s.revision};}
function mwIntakeResponse_(ss,log,row,p){
 if(p.version!==2)return{ok:true};
 var receipt=log.getRange(row,1,1,19).getValues()[0];
 if(p.checkout&&p.checkout.meeting&&p.checkout.method==='cash'){
  if(receipt[13]==='נקלט')return{ok:true,paymentStatus:'cash',amount:p.checkout.amount};
  return{ok:true,paymentStatus:receipt[13]==='ממתין'?'pending':'review'};
 }
 if(mwPersonalCredit_(p)){
  if(receipt[13]==='ממתין')return{ok:true,paymentStatus:'pending'};
  if(receipt[13]==='נקלט')return mwPriceResponse_(p.invitationId,p.checkout);
 }
 if(receipt[13]!=='נקלט')return{ok:true,paymentStatus:'review'};
 var person=ss.getSheetByName('משתתפי מרתונים').getRange(Number(receipt[15]),1,1,24).getValues()[0];
 if(mwReceipt_(person)!==p.id||person[17]==='בוטל')return{ok:true,paymentStatus:'review'};
 if(Number(person[11])>0)return{ok:true,paymentStatus:'recorded'};
 if(!p.checkout)return{ok:true,paymentStatus:'pending'};
 if(person[8]!==p.checkout.amount||person[20]!=='')return{ok:true,paymentStatus:'review'};
 if(typeof mwCrmEnabled_==='function'&&mwCrmEnabled_()){var crm=mwCrmCheckout_(ss,p);if(crm!=='ready')return{ok:true,paymentStatus:crm};}
 if(p.checkout.method==='cash')return{ok:true,paymentStatus:'cash',amount:p.checkout.amount};
 return{ok:true,paymentStatus:'ready',payment:{amount:p.checkout.amount,url:mwGrowUrl_(p.checkout.url)}};
}

function mwInvitation_(token){if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))throw Error('invalid_invitation');var props=PropertiesService.getScriptProperties(),key=mwTokenHash_(token),raw=props.getProperty('MW_INV_TOKEN_'+key);if(!raw)throw Error('invalid_invitation');var p=JSON.parse(props.getProperty('MW_INV_'+raw)||'null');if(!p||p.revoked||Date.now()>p.expires)throw Error('invalid_invitation');return p;}
function mwTokenHash_(token){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,token).map(function(b){return('0'+((b+256)%256).toString(16)).slice(-2);}).join('');}
function mwInvitationTerms_(id){var p=JSON.parse(PropertiesService.getScriptProperties().getProperty('MW_INV_'+id)||'null');if(!p||p.revoked||Date.now()>p.expires)throw Error('invalid_invitation');return Object.assign({amount:p.amount,url:p.url,method:p.method,revision:p.id},p.meeting?{meeting:p.meeting}:{});}

function mwBindInvitation_(p,token){var invitation=mwInvitation_(token);if(p.version!==2||(!invitation.priceOnly&&(mwName_(p.first)!==mwName_(invitation.first)||mwName_(p.last)!==mwName_(invitation.last)||p.phone!==invitation.phone)))throw Error("invitation_identity");
 if(invitation.registrationEventId){if(p.registrationEventId&&p.registrationEventId!==invitation.registrationEventId)throw Error('invitation_identity');p.registrationEventId=invitation.registrationEventId;p.registrationEventGrantId=invitation.registrationEventGrantId||null;}
 else if(p.registrationEventId)throw Error('invalid_invitation');
 p.id=invitation.id;p.invitationId=invitation.id;return p;}

(function(root){
 function clean(v){return typeof v==='string'?v.normalize('NFC').trim().replace(/\s+/g,' '):'';}
 function part(v){var s=clean(v);if(!s||s.length>60||!/[\p{L}]/u.test(s)||/[\p{Cc}\p{Cf}<>]/u.test(s))throw Error('invalid_parent_name');return s;}
 function normalize(p){
  var split=p.parent_name_version===2||p.parent_first_name!==undefined||p.parent_last_name!==undefined;
  var full;
  if(split){var first=part(p.parent_first_name),last=part(p.parent_last_name);full=first+' '+last;}
  else {full=clean(p.parent_name);if(!full||full.length>80||!/^\S+\s+\S/.test(full)||/[\p{Cc}\p{Cf}<>]/u.test(full))throw Error('parent_full_name_required');}
  if(full.length>80)throw Error('invalid_parent_name');
  return full;
 }
 root.ParentNameContract={normalize:normalize};
})(typeof module==='object'?module.exports:globalThis);

// Only per-invitation quick checkout links can be reconciled to this receipt ID.
function mwPersonalCredit_(p){
 return !!(p.invitationId&&!p.registrationEventId&&p.checkout&&p.checkout.method==='grow'&&
  p.checkout.revision===p.invitationId&&/^https:\/\/ohad-lavon\.com\/forms\/pay\/#[a-f0-9]{64}$/.test(p.checkout.url));
}
function mwPriceResponse_(id,terms,status){
 if(!status){
  try{status=mwEventRpc_('marathon_price_status',{invitation_id:id});}
  catch(e){return{ok:true,paymentStatus:'pending'};}
 }
 var state=status&&status.state;
 if(state==='paid')return{ok:true,paymentStatus:status.target_confirmed===true?'recorded':'paid_unassigned'};
 if(state==='pending')return{ok:true,paymentStatus:'ready',payment:{amount:terms.amount,url:mwGrowUrl_(terms.url)}};
 return{ok:true,paymentStatus:state==='missing'?'pending':'review'};
}
function mwPriceContext_(inv){
 var status=mwEventRpc_('marathon_price_status',{invitation_id:inv.id});
 var state=status&&status.state;
 var log=SpreadsheetApp.openById(MW_BOOK).getSheetByName(MW_LOG),row;
 if(log&&log.getLastRow()>1){
  var hit=log.getRange(2,1,log.getLastRow()-1,1).createTextFinder(inv.id).matchEntireCell(true).findNext();
  if(hit)row=log.getRange(hit.getRow(),1,1,19).getValues()[0];
 }
 if(!row&&state==='missing')return{personal_credit:true,submitted:false};
 if(!row)return{personal_credit:true,submitted:true,checkout:{paymentStatus:'review'}};
 var p=JSON.parse(row[18]);
 var exact=mwPersonalCredit_(p)&&p.id===inv.id&&p.invitationId===inv.id&&p.checkout.amount===inv.amount&&p.checkout.url===inv.url;
 var response=exact&&['נקלט','ממתין'].indexOf(row[13])>=0?mwPriceResponse_(inv.id,p.checkout,status):{paymentStatus:'review'};
 return{personal_credit:true,submitted:true,checkout:response};
}
// Read-only invitation context. Never syncs the queue or creates a checkout.
function mwReturningContext_(token){
 var inv=mwInvitation_(token);
 if(!inv.registrationEventId){
  var credit=mwPersonalCredit_({invitationId:inv.id,checkout:{method:inv.method,url:inv.url,revision:inv.id}});
  var context=credit?mwPriceContext_(inv):{legacy:true};
  if(inv.meeting)context.meeting={title:inv.meeting.title,starts_at:inv.meeting.starts_at,amount:inv.amount,method:inv.method};
  return context;
 }
 if(!inv.registrationEventGrantId)throw Error('invalid_invitation');
 var c=mwEventRpc_('marathon_returning_context',{event_id:inv.registrationEventId,grant_id:inv.registrationEventGrantId});
 if(!c||!c.event||!c.student||c.event.id!==inv.registrationEventId||mwName_(c.student.first)!==mwName_(inv.first)||mwName_(c.student.last)!==mwName_(inv.last)||mwPhone_(c.student.parent_phone,false)!==inv.phone)throw Error('invitation_identity');
 if(c.payment_status==='recorded'&&c.remaining_agorot!==0){c.payment_status='review';c.can_submit=false;c.can_resume=false;}
 return c;
}
function mwReturningSubmission_(a){
 var c=mwReturningContext_(a.invitation_token),e=c.event;
 if(c.can_submit!==true||c.payment_status!=='unregistered')throw Error('event_changed');
 if(a.registration_event_id!==e.id||a.expected_revision!==e.revision||a.expected_agorot!==e.quoted_agorot)throw Error('event_changed');
 if(mwName_(a.student_first_name)!==mwName_(c.student.first)||mwName_(a.student_last_name)!==mwName_(c.student.last)||mwPhone_(a.parent_phone,false)!==mwPhone_(c.student.parent_phone,false)||a.class_name!==e.grade||a.units!==e.study_level)throw Error('invitation_identity');
}

// Resume reads an existing immutable receipt; never creates a log/registration.
function mwReturningResume_(token){
 var c=mwReturningContext_(token);
 if(c.legacy)throw Error('invalid_invitation');
 if(c.payment_status==='recorded')return{ok:true,paymentStatus:'recorded',eventTitle:c.event.title};
 if(c.payment_status!=='pending'||c.can_resume!==true)return{ok:true,paymentStatus:'review',eventTitle:c.event.title};
 var inv=mwInvitation_(token),ss=SpreadsheetApp.openById(MW_BOOK),log=ss.getSheetByName(MW_LOG);
 if(!log||log.getLastRow()<2)return{ok:true,paymentStatus:'review',eventTitle:c.event.title};
 var rows=log.getRange(2,1,log.getLastRow()-1,19).getValues(),index=rows.findIndex(function(r){return r[0]===inv.id;});
 if(index<0)return{ok:true,paymentStatus:'review',eventTitle:c.event.title};
 var saved=JSON.parse(rows[index][18]);
 if(saved.invitationId!==inv.id||saved.registrationEventId!==c.event.id||saved.registrationEventGrantId!==inv.registrationEventGrantId||mwName_(saved.first)!==mwName_(inv.first)||mwName_(saved.last)!==mwName_(inv.last)||saved.phone!==inv.phone)throw Error('invitation_identity');
 return Object.assign(mwEventResponse_(log,index+2,saved),{eventTitle:c.event.title});
}
