// Match the Israeli mobile formats accepted by the CRM's new-parent screen.
export function normalizeInquiryMobile(input) {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/[\s()\u00ad\u05be\u061c\u200b\u200e\u200f\u2010-\u2015\u202a-\u202e\u2066-\u2069\u2212-]/g, '')
                      .replace(/^(?:\+|00)?972/, '0');
  return /^05[0-9]{8}$/.test(digits) ? digits : null;
}
