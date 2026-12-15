const fs = require('node:fs/promises');
const path = require('node:path');

// Capture the public monthly form after the normal renderer loads its example
// offer. Only styling and same-document icons carry over to the parent demo.
module.exports = async function saveParentStep(page, step, destination) {
  const document = await page.evaluate(step => {
    const copy = document.documentElement.cloneNode(true);
    copy.querySelectorAll('script,iframe,object,embed,base,template,meta,style,link:not([rel="stylesheet"]):not([rel="icon"]),#form-loading-screen').forEach(el => el.remove());
    copy.classList.remove('form-loading', 'form-loading-complete');
    for (const el of copy.querySelectorAll('*')) {
      for (const attr of [...el.attributes]) {
        if (/^on/i.test(attr.name) || ['action','formaction','target','srcdoc','srcset','poster','ping','background','style','required','aria-required'].includes(attr.name)) {
          el.removeAttribute(attr.name);
        } else if (['href','src','xlink:href'].includes(attr.name)) {
          if (attr.value.startsWith('#')) continue;
          const url = new URL(attr.value, location.href);
          if (url.origin === location.origin && (el.matches('link[rel="stylesheet"], link[rel="icon"], img'))) {
            el.setAttribute(attr.name, '..' + url.pathname + url.search);
          } else el.removeAttribute(attr.name);
        }
      }
    }
    copy.querySelectorAll('.required-mark').forEach(el => el.remove());
    const walker = document.createTreeWalker(copy.querySelector('form'), NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) walker.currentNode.data = walker.currentNode.data.replace(/\s*\*/g, '');
    for (const el of copy.querySelectorAll('input,select,textarea,canvas')) {
      el.setAttribute('inert', '');
      el.removeAttribute('value');
      el.removeAttribute('checked');
      el.removeAttribute('name');
    }
    copy.querySelectorAll('button').forEach(el => el.type = 'button');
    copy.querySelector('form').setAttribute('autocomplete', 'off');
    copy.querySelector('#registration-section .section-heading p').textContent = 'טופס לדוגמה. אפשר לדפדף בלי למלא פרטים. הסכומים להמחשה בלבד.';
    copy.querySelector('title').textContent = 'MyTheMatix — דוגמה להרשמה חודשית';
    const head = copy.querySelector('head');
    head.insertAdjacentHTML('afterbegin', '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\'; img-src \'self\' data:; font-src \'self\'; form-action \'none\'; base-uri \'none\'">');
    const script = document.createElement('script');
    script.src = './navigation.js';
    script.defer = true;
    head.append(script);
    copy.querySelector('body').dataset.demoStep = String(step);
    return '<!doctype html>' + copy.outerHTML;
  }, step);
  await fs.writeFile(path.join(destination, step === 1 ? 'index.html' : 'step-' + step + '.html'), document);
};
