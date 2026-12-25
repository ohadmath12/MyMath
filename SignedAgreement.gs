/** Versioned evidence from a new registration. Never creates a document for an old signature. */
function signedAgreementAtSubmission_(shown, normalized, terms) {
  var expected = EnrollmentAgreement.view(terms, normalized.parent_name, normalized.student_first_name + ' ' + normalized.student_last_name);
  // Compare field values independently; transport need not preserve JSON property order.
  if (!shown || Object.keys(expected).some(function (key) {
    return JSON.stringify(expected[key]) !== JSON.stringify(shown[key]);
  })) throw Error('agreement_changed_reload_before_signing');
  return {
    view: expected,
    receivedAt: new Date().toISOString(),
    submissionId: normalized.client_submission_id,
    parent: normalized.parent_name,
    student: normalized.student_first_name + ' ' + normalized.student_last_name,
    signatureSha256: checkoutHash_(normalized.signature_data_url)
  };
}

function storeSignedAgreement_(registrationId, snapshot, normalized, signatureBlob) {
  if (snapshot.submissionId !== normalized.client_submission_id ||
      snapshot.parent !== normalized.parent_name ||
      snapshot.student !== normalized.student_first_name + ' ' + normalized.student_last_name ||
      snapshot.signatureSha256 !== checkoutHash_(normalized.signature_data_url)) throw Error('agreement_identity_changed');
  var folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('SIGNATURE_FOLDER_ID'));
  return folder.createFile(renderSignedAgreementPdf_(snapshot, signatureBlob).setName(registrationId + '.pdf'));
}

function agreementHtml_(snapshot, signatureBlob) {
  function escape(value) {
    return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  var v = snapshot.view;
  var signature = 'data:image/png;base64,' + Utilities.base64Encode(signatureBlob.getBytes());
  var timestamp = Utilities.formatDate(new Date(snapshot.receivedAt),'Asia/Jerusalem','dd/MM/yyyy HH:mm');
  var sections = v.sections.map(function(section, index) {
    var start = index+1;
    return '<section><h2><span>' + start + '</span>' + escape(section[0]) + '</h2>' +
      section[1].map(function(clause,n) {
        return '<p><span>' + start + '.' + (n+1) + '</span>' + escape(clause) + '</p>';
      }).join('') + '</section>';
  }).join('');
  return '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>' +
    '@page{size:A4;margin:14mm 17mm}body{direction:rtl;text-align:right;font:13pt/1.28 "Times New Roman",serif;color:#191919}' +
    'header{text-align:center;margin:0 0 5mm}h1{font-size:21pt;margin:0 0 1mm}h2{font-size:14pt;margin:3mm 0 1.5mm}' +
    'section p{position:relative;padding-right:9mm;margin:0 0 1.4mm}h2{position:relative;padding-right:9mm}' +
    'section span{position:absolute;right:0;top:0;direction:ltr}footer{margin-top:4mm;page-break-inside:avoid}' +
    'footer p{margin:1mm 0}img{display:block;max-height:17mm;max-width:62mm;border-bottom:1px solid #777}' +
    '</style></head><body><header><h1>הסכם הרשמה לתוכנית הלימודים</h1>' +
    'מרכז הלמידה MyTheMatix &nbsp; | &nbsp; גני תקווה &nbsp; | &nbsp; שנת הלימודים תשפ״ז</header>' +
    sections + '<footer><p><b>חתימת ההורה</b> &nbsp; ' + escape(snapshot.parent) + '</p>' +
    '<img alt="חתימת ההורה" src="' + signature + '"><p>מועד קבלת החתימה &nbsp; <bdi dir="ltr">' +
    escape(timestamp) + '</bdi> (שעון ישראל) &nbsp; | &nbsp; גרסת התקנון ' + escape(v.version) +
    '</p></footer></body></html>';
}

function renderSignedAgreementPdf_(snapshot, signatureBlob) {
  var pdf = Utilities.newBlob(agreementHtml_(snapshot,signatureBlob), 'text/html', 'registration.html').getAs(MimeType.PDF);
  var pdfData = pdf.getDataAsString('ISO-8859-1');
  if (!pdfData.startsWith('%PDF-') || !/\/Subtype\s*\/Image\b/.test(pdfData)) throw Error('agreement_pdf_signature_missing');
  return pdf;
}

// Owner-only editor smoke test. Creates no registration, Drive object, or payment.
function verifySignedAgreementExport_() {
  var terms = {initial_agorot:16000,monthly_agorot:65000,monthly_method:'recurring',
    service_month:'2026-11-01',recurring_starts_on:'2026-12-10'};
  var view = EnrollmentAgreement.view(terms,'בדיקת מערכת','הדגמה');
  var blob = Utilities.newBlob(Utilities.base64Decode('iVBORw0KGgoAAAANSUhEUgAAAHgAAAAjCAIAAADQT1mxAAABBUlEQVR4nO2a0Q6DIAxFZdmv9av5OH0wW8hQBoxeynrPkz5Ik+OlNWrY930j+jwANQhF46BoEM/0JISAquuCdP4x0TMSfcLnkN/JewMTDYKiQfgVLSLIciHtyGdn+e8eLS1+Y4x9VXKTXkRL4rdSX80tuVsqN3nx1OFZbsrXS5o2x5xEi0j3rqxZ/H2sV8V665CrFAzRYcGvidYhLxG5hQ/7TZpM+S2gnuhWEVIh3b5caOsoRLieu4Fj0y9a9BDF4BG6mGglxcuhOAypuMwA0VSsK9r+6F9eNCOsLpqKcYmm4j68vCYFk5v0+4UFDEXP69H8jUYDJnrGMCR6MNEgKBoERW8YDpLqqzRuaQQOAAAAAElFTkSuQmCC'),'image/png');
  var pdf = renderSignedAgreementPdf_({view:view,parent:'בדיקת מערכת',receivedAt:'2026-11-29T10:30:00Z'},blob);
  var data = pdf.getDataAsString('ISO-8859-1');
  var pages = (data.match(/\/Type\s*\/Page\b/g)||[]).length;
  if (pages !== 1) throw Error('agreement_fixture_page_count_' + pages);
  console.log('signed_agreement_google_pdf_valid pages=' + pages + ' image=true');
}

// Keep the existing links valid before and after moving the original folder.
// Resolve only the two allowed paths, and reject ambiguous matches.
function personalAgreementFolder_() {
  var home = DriveApp.getRootFolder();
  var systems = home.getFoldersByName('04 - מערכות ואוטומציות');
  var parents = [home];
  if (systems.hasNext()) parents.push(systems.next());
  if (systems.hasNext()) throw Error('invalid_request');
  var folder = null;
  parents.forEach(function (parent) {
    var matches = parent.getFoldersByName('MyTheMatix - מסמכים לחתימה אישית');
    if (!matches.hasNext()) return;
    var current = matches.next();
    if (matches.hasNext() || (folder && current.getId() !== folder.getId())) throw Error('invalid_request');
    folder = current;
  });
  if (!folder || folder.isTrashed()) throw Error('invalid_request');
  return folder;
}

// Independently issued invitations for existing families. No enrollment or billing write.
function manualAgreementRequest_(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) throw Error('invalid_request');
  var root = personalAgreementFolder_();
  var configs = root.getFilesByName('request-' + checkoutHash_(token) + '.json');
  if (!configs.hasNext()) throw Error('invalid_request');
  var config = JSON.parse(configs.next().getBlob().getDataAsString('UTF-8'));
  if (configs.hasNext() || !(Date.parse(config.expiresAt) > Date.now())) throw Error('invalid_request');
  var file = DriveApp.getFileById(config.pdfId);
  var parents = file.getParents();
  if (file.isTrashed() || file.getMimeType() !== MimeType.PDF || !parents.hasNext() ||
      parents.next().getId() !== root.getId() || parents.hasNext()) throw Error('invalid_request');
  var marker = file.getDescription() || '';
  if (marker && marker.indexOf('manual-agreement-signed:') !== 0) throw Error('invalid_request');
  return {config:config, file:file, signed:!!marker, revision:checkoutHash_(JSON.stringify(config))};
}

function readManualAgreement(token) {
  var r = manualAgreementRequest_(token);
  return r.signed ? {signed:true} : {signed:false, view:r.config.view, revision:r.revision, parent:r.config.parent};
}

function signManualAgreement(token, revision, signer, consent, image) {
  var initial = manualAgreementRequest_(token);
  if (initial.signed) return {signed:true};
  if (consent !== true || String(signer || '').trim().replace(/\s+/g,' ') !== initial.config.parent ||
      revision !== initial.revision || typeof image !== 'string' || image.length > 320000) throw Error('invalid_signature');
  var png = decodeSignature_(image);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var r = manualAgreementRequest_(token);
    if (r.signed) return {signed:true};
    if (revision !== r.revision) throw Error('document_changed');
    var received = new Date().toISOString();
    var pdf = renderSignedAgreementPdf_({view:r.config.view, parent:r.config.parent, receivedAt:received}, png);
    // A single Drive update commits signature, timestamp and PDF to the same private file ID.
    var boundary = 'manual_' + Utilities.getUuid();
    var marker = 'manual-agreement-signed:' + received + ':' + revision + ':' + checkoutHash_(image);
    var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify({description:marker}) + '\r\n--' + boundary + '\r\nContent-Type: application/pdf\r\n' +
      'Content-Transfer-Encoding: base64\r\n\r\n' + Utilities.base64Encode(pdf.getBytes()) + '\r\n--' + boundary + '--';
    var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(r.file.getId()) +
      '?uploadType=multipart&fields=id,description', {
      method:'patch', contentType:'multipart/related; boundary=' + boundary, payload:body,
      headers:{Authorization:'Bearer ' + ScriptApp.getOAuthToken()},muteHttpExceptions:true
    });
    if (res.getResponseCode() !== 200 || JSON.parse(res.getContentText()).description !== marker) throw Error('save_unconfirmed');
    return {signed:true};
  } finally {lock.releaseLock();}
}

function manualAgreementPage_() {
  return String.raw`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><style>
*{box-sizing:border-box}body{color:#181b21;background:#fafafa;font:17px/1.55 Arial,sans-serif;margin:0}
main{max-width:680px;background:white;margin:auto;padding:24px clamp(18px,5vw,44px) 44px}
h1,h2,#terms{font-family:"Times New Roman",serif}h1{font-size:27px}h2{font-size:21px}#terms p{margin:.4em 0}
canvas{display:block;width:100%;height:140px;background:white;border:1px solid #657080;border-radius:5px;touch-action:none;margin:.5em 0}
input[type=text]{display:block;font:inherit;padding:8px;width:100%;margin:.3em 0 1em}
button{font:inherit;padding:9px 16px;cursor:pointer}button:disabled{opacity:.55}#send{color:white;background:#203b66;border:0;border-radius:4px}#status{font-weight:bold}
</style></head><body><main><h1>הסכם הרשמה לתוכנית הלימודים</h1><div id="terms"></div><form id="form" hidden>
<label>שם ההורה החותם/ת <input id="name" type="text" required autocomplete="name"></label>
<label><input id="consent" required type="checkbox"> קראתי את התנאים המפורטים לעיל ואני מאשר/ת אותם.</label>
<p>חתימה באצבע או בעכבר</p><canvas id="pad" width="800" height="250" aria-label="אזור חתימה"></canvas>
<button id="clear" type="button">ניקוי חתימה</button> <button id="send">חתימה ושמירה</button></form>
<p id="status" role="status">טוען את המסמך האישי…</p><button id="retry" type="button" hidden>טעינה מחדש</button></main>
<script>
'use strict';
const el=id=>document.getElementById(id), form=el('form'), pad=el('pad'), ctx=pad.getContext('2d');
let token, revision, parent, ink=false, pointer=null, busy=false;
function done(){form.hidden=true;el('terms').replaceChildren();el('retry').hidden=true;el('status').textContent='החתימה התקבלה והמסמך החתום נשמר. אפשר לסגור את הדף.'}
function load(){el('retry').hidden=true;google.script.run.withSuccessHandler(r=>{
 if(r.signed){done();return}revision=r.revision;parent=r.parent;
 const sections=r.view.sections.map(([title,lines],i)=>{const s=document.createElement('section'),h=document.createElement('h2');h.textContent=(i+1)+'. '+title;s.append(h);
 lines.forEach((line,j)=>{const p=document.createElement('p');p.textContent=(i+1)+'.'+(j+1)+'  '+line;s.append(p)});return s});
 el('terms').replaceChildren(...sections);form.hidden=false;el('status').textContent='';
}).withFailureHandler(()=>{el('status').textContent='המסמך לא נטען. אפשר לנסות שוב או לפנות לאוהד.';el('retry').hidden=false}).readManualAgreement(token)}
function point(e){let r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]}
function clearPad(){ctx.clearRect(0,0,pad.width,pad.height);ink=false}
el('clear').onclick=()=>{if(!busy)clearPad()};el('retry').onclick=load;
pad.onpointerdown=e=>{if(busy||pointer!==null)return;e.preventDefault();pointer=e.pointerId;pad.setPointerCapture(pointer);ctx.beginPath();ctx.moveTo(...point(e));ctx.lineWidth=3.5;ctx.lineCap='round';ctx.lineJoin='round'};
pad.onpointermove=e=>{if(e.pointerId!==pointer||busy)return;ctx.lineTo(...point(e));ctx.stroke();ink=true};
pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=()=>{pointer=null};
form.onsubmit=e=>{e.preventDefault();if(busy)return;
 if(el('name').value.trim().replace(/\s+/g,' ')!==parent){el('status').textContent='יש לרשום את שם ההורה כפי שהוא מופיע בסעיף הראשון.';return}
 if(!ink){el('status').textContent='נא להוסיף חתימה במסגרת.';return}
 busy=true;el('send').disabled=true;el('status').textContent='שומר את המסמך החתום…';
 google.script.run.withSuccessHandler(done).withFailureHandler(()=>{busy=false;el('send').disabled=false;el('status').textContent='טרם התקבל אישור שמירה. החתימה נשמרה על המסך ואפשר ללחוץ שוב.'})
 .signManualAgreement(token,revision,el('name').value,el('consent').checked,pad.toDataURL('image/png'))};
google.script.url.getLocation(loc=>{token=loc.parameter.sign;load()});
</script></body></html>
`;
}
