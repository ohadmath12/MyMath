// Shared verbatim between the enrollment form and Apps Script.
var EnrollmentAgreement = (function () {
  var version = '2026-11-29.1';
  var clauses = [
  [
    "הצדדים וההרשמה",
    [
      "מרכז הלמידה MyTheMatix (להלן ״המרכז״) ו{parent} (להלן ״ההורה״) מסכימים על הרשמת {student} לתוכנית הלימודים בגני תקווה לשנת תשפ״ז, בתנאים המפורטים להלן."
    ]
  ],
  [
    "דמי הלימוד ואופן התשלום",
    [
      null,
      null,
      "דמי המנוי החודשי מחושבים לפי ממוצע של ארבעה שיעורים בחודש. הסכום החודשי קבוע גם כאשר מספר השבועות בחודש הקלנדרי משתנה."
    ]
  ],
  [
    "השתתפות בשיעורים והשלמת שיעור",
    [
      "על התלמיד להגיע לשיעור במועד ולהצטייד במחברת, בכלי כתיבה ובמחשבון. במהלך השיעור יש להשתיק את הטלפון הנייד.",
      "היעדרות מתוכננת טעונה תיאום מראש. האפשרות להשלים שיעור שהוחסר כפופה לזמינות ומחייבת תיאום."
    ]
  ],
  [
    "לוח הלימודים וביטול השתתפות",
    [
      "בחגים ובמועדים לא יתקיימו שיעורים. לוח הלימודים השנתי עשוי להשתנות בהתאם ללוח החגים.",
      "בעת הצורך, לרבות במצב חירום, ניתן יהיה לקיים את השיעורים באופן זמני בלמידה מרחוק.",
      "ביטול ההשתתפות בתוכנית מחייב הודעה מוקדמת לצורך תיאום סיום ההתקשרות."
    ]
  ],
  [
    "שימוש בפרטי ההרשמה",
    [
      null
    ]
  ],
  [
    "הצהרת ההורה וחתימתו",
    [
      "קראתי את תנאי ההרשמה ואת תקנון התוכנית המפורטים במסמך זה ואני מאשר/ת אותם."
    ]
  ]
];
  var privacy = 'הפרטים ישמשו את MyTheMatix לצורך הרשמה, יצירת קשר וניהול התוכנית. המידע נשמר ומעובד במערכות Google ובמערכת ה־CRM של העסק, והגישה אליו מוגבלת למורשי העסק.';
  var months = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
  function money(value) {
    if (!Number.isSafeInteger(value) || value < 0) throw Error('invalid_agreement_amount');
    return String(Math.floor(value/100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') +
      (value % 100 ? '.' + String(value % 100).padStart(2, '0') : '') + ' ש״ח';
  }
  function identity(name) { return String(name || '').trim().replace(/\s+/g, ' '); }
  function view(terms, parent, student) {
    if (!terms || !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(terms.service_month) ||
        ['cash','recurring'].indexOf(terms.monthly_method) < 0) throw Error('invalid_agreement_terms');
    var yearMonth = terms.service_month.split('-');
    var month = months[Number(yearMonth[1])-1] + ' ' + yearMonth[0];
    var first = terms.new_siblings ? 'יתרת דמי הלימוד לשני הילדים יחד לחודש ' :
      terms.family_enrollment ? 'יתרת דמי הלימוד לילד המצטרף לחודש ' : 'יתרת דמי הלימוד לחודש ';
    var lines = [first + month + ' היא ' + money(terms.initial_agorot) + '.'];
    if (terms.initial_agorot === 100 && terms.payment_flow === 'recurring_initial')
      lines[0] = 'החיוב הראשון לחודש ' + month + ' הוא ' + money(terms.initial_agorot) + '.';
    var recurring = terms.monthly_method === 'recurring';
    if (terms.initial_method != null) {
      if (terms.payment_flow !== 'separate' || ['cash','card'].indexOf(terms.initial_method) < 0) throw Error('invalid_initial_method');
      lines[0] += terms.initial_method === 'cash' ? ' יתרה זו תשולם במזומן.' : ' יתרה זו תשולם בתשלום חד־פעמי באשראי.';
    }
    if (terms.monthly_agorot > 0) {
      var family = terms.new_siblings || terms.family_enrollment;
      var monthlyLine = (family ? 'דמי הלימוד החודשיים לשני הילדים יחד הם ' : 'דמי הלימוד החודשיים להמשך התוכנית הם ') +
        money(terms.family_enrollment ? terms.family_monthly_agorot : terms.monthly_agorot) +
        (recurring ? ' וישולמו בהוראת קבע.' : ' וישולמו במזומן.');
      if (recurring && terms.recurring_starts_on) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(terms.recurring_starts_on)) throw Error('invalid_agreement_date');
        monthlyLine += ' מועד החיוב החודשי הראשון הוא ' + terms.recurring_starts_on.split('-').reverse().join('/') + '.';
      }
      lines.push(monthlyLine);
    }
    if (terms.deferred_recurring_start) lines.push('אין תשלום במעמד ההרשמה. קישור אישי יישלח במועד החיוב.');
    if (terms.unpaid_trial_agorot > 0) {
      lines.push('הסכום עבור שיעור ניסיון שטרם שולם הוא ' + money(terms.unpaid_trial_agorot) + '.');
      if (terms.initial_method === 'cash' || (!terms.initial_method && !recurring)) lines.push('סך התשלום במזומן הוא ' + money(terms.initial_agorot + terms.unpaid_trial_agorot) + '.');
    }
    lines.push(clauses[1][1][2]);
    var party = clauses[0][1][0].replace(/\{parent\}|\{student\}/g,function(placeholder){return placeholder === '{parent}' ? identity(parent) || 'ההורה' : identity(student) || 'התלמיד/ה';});
    var sections = [[clauses[0][0],[party]],[clauses[1][0],lines],clauses[2],clauses[3],[clauses[4][0],[privacy]],clauses[5]];
    return {version:version, sections:sections};
  }
  return {version:version,view:view};
})();
