const $ = id => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const say = (t, c) => { $('msg').textContent = t; $('msg').className = c || ''; };

const KEYS = ['email', 'city', 'state', 'country', 'pincode', 'gothram'];
function showGeneral(general, errors) {
  KEYS.forEach(k => { $('gen').elements[k].value = general[k] || ''; });
  $('gmsg').replaceChildren(...(errors.length ? errors.map(x => el('div', x, 'bad')) : [el('div', 'Contact details OK', 'ok')]));
}
function show({ people, general, generalErrors }) {
  const t = el('table'), h = el('tr'); ['', 'Name', 'Age', 'Gender', 'ID type', 'ID number', 'Check'].forEach(x => h.append(el('th', x))); t.append(h);
  people.forEach((p, i) => {
    const r = el('tr'); [i + 1, p.name, p.age, p.gender, p.idType, p.idNumber ? '•••• ' + p.idNumber.slice(-4) : ''].forEach(x => r.append(el('td', x)));
    const c = el('td'); p.errors.forEach(x => c.append(el('div', x, 'bad'))); p.warnings.forEach(x => c.append(el('div', x, 'warn')));
    if (!p.errors.length && !p.warnings.length) c.append(el('div', 'OK', 'ok')); r.append(c); t.append(r);
  });
  $('out').replaceChildren(el('h2', 'People'), t);
  showGeneral(general, generalErrors);
}
async function take(file) {
  if (!file) return;
  try {
    say('Reading…');
    const raw = TTDXlsx.extract(await TTDXlsx[/\.csv$/i.test(file.name) ? 'readCsv' : 'read'](await file.arrayBuffer()));
    const people = TTDRules.checkPeople(raw.people.map(TTDRules.cleanPerson)), saved = (await chrome.storage.local.get('general')).general || {},
      general = { ...TTDRules.cleanGeneral(saved), ...Object.fromEntries(Object.entries(TTDRules.cleanGeneral(raw.general)).filter(([, v]) => v)) }, generalErrors = TTDRules.checkGeneral(general);
    await chrome.storage.local.set({ people, general, generalErrors, chosen: [], order: [] });
    show({ people, general, generalErrors });
    const bad = people.filter(p => p.errors.length).length;
    if (bad) say(`${people.length - bad} of ${people.length} people are ready. Fix the red rows in Excel and load it again.`, 'bad');
    else if (generalErrors.length) say(`${people.length} people loaded and checked. Now fill in the contact details below.`, 'warn');
    else say(`${people.length} people loaded and checked. You are ready.`, 'ok');
  } catch (e) { say(e.message || 'Could not read that file.', 'bad'); $('out').replaceChildren(); }
}
$('file').addEventListener('change', e => { take(e.target.files[0]); e.target.value = ''; });
$('drop').addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
$('drop').addEventListener('dragleave', () => $('drop').classList.remove('over'));
$('drop').addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); take(e.dataTransfer.files[0]); });
$('gen').addEventListener('submit', async e => {
  e.preventDefault();
  const general = TTDRules.cleanGeneral(Object.fromEntries(new FormData($('gen')))), generalErrors = TTDRules.checkGeneral(general);
  await chrome.storage.local.set({ general, generalErrors }); showGeneral(general, generalErrors);
});
$('clear').addEventListener('click', async () => { await chrome.storage.local.clear(); $('out').replaceChildren(); $('gen').reset(); $('gmsg').replaceChildren(); say('Saved details deleted from the extension. Your Excel file was not touched.'); });
chrome.storage.local.get(['people', 'general', 'generalErrors']).then(d => { if (d.general && !d.people) showGeneral(d.general, d.generalErrors || []);
  if (d.people) { show(d); say('This sheet is currently loaded.'); } });
