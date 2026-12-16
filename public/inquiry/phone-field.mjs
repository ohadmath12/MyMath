import { normalizeInquiryMobile } from './mobile.mjs';

const phone = document.getElementById('parent_phone');
function validatePhone() {
  const invalid = phone.value && !normalizeInquiryMobile(phone.value);
  phone.setCustomValidity(invalid ? 'הזינו מספר נייד ישראלי תקין, למשל 050-1234567.' : '');
}
phone.addEventListener('input', validatePhone);
phone.addEventListener('change', validatePhone);
validatePhone();
