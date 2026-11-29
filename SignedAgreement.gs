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
