// These buttons navigate static examples. No personal form or payment service runs here.
(() => {
  const step = Number(document.body.dataset.demoStep);
  const progress = document.querySelector('.form-progress');
  const count = progress.children.length;
  function go(to, replace = false) {
    if (!Number.isInteger(to) || to < 1 || to > count) return;
    const path = to === 1 ? './' : './step-' + to + '.html';
    const destination = path + '#registration-section';
    if (replace) location.replace(destination);
    else location.assign(destination);
  }
  const oldLink = /^#step-(\d+)$/.exec(location.hash);
  if (oldLink && Number(oldLink[1]) !== step) go(Number(oldLink[1]), true);
  document.querySelector('.step-next').addEventListener('click', () => go(step + 1));
  document.querySelector('.step-back').addEventListener('click', () => go(step - 1));
  document.querySelector('form').addEventListener('submit', event => event.preventDefault());
  document.querySelector('#submit-btn').addEventListener('click', () => {
    let note = document.getElementById('demo-end');
    if (!note) {
      note = document.createElement('p');
      note.id = 'demo-end';
      note.setAttribute('role', 'status');
      document.querySelector('#submit-btn').after(note);
    }
    note.textContent = 'זהו סוף ההדגמה. לא נשלחה הרשמה ולא בוצע תשלום.';
    note.scrollIntoView({block:'nearest'});
  });
})();
