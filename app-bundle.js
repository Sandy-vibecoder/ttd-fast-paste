// TTD Fast-Paste 2.2.0, built from github.com/Sandy-vibecoder/ttd-fast-paste
(() => {
// Stands in for the browser-extension features the shared code uses, so phone and laptop run the same content.js.
const local = {
  read: keys => Object.fromEntries((keys === null ? Object.keys(localStorage).filter(k => k.startsWith('ttd:')).map(k => k.slice(4)) : [keys].flat()).map(k => [k, localStorage.getItem('ttd:' + k)]).filter(([, v]) => v !== null).map(([k, v]) => [k, JSON.parse(v)])),
  write: d => { for (const [k, v] of Object.entries(d)) localStorage.setItem('ttd:' + k, JSON.stringify(v)); }
};
const listeners = [];
// On this app's own pages: kept in this browser.
const ownPage = practice => ({
  ttdWeb: true, ttdPractice: practice, runtime: { id: 'web', sendMessage: () => { location.href = './'; } },
  storage: { onChanged: { addListener: f => listeners.push(f) }, local: {
    get: async keys => local.read(keys), set: async d => { local.write(d); },
    clear: async () => { for (const k of Object.keys(localStorage)) if (k.startsWith('ttd:')) localStorage.removeItem(k); }
  } }
});
// On TTD's page: people are held in memory only and are gone when the page closes. Only the tick order (numbers, no names) is remembered.
const onTTD = base => {
  const mem = {}; let app = null;
  try { Object.assign(mem, JSON.parse(sessionStorage.getItem('ttdHelperOrder') || '{}')); } catch {}
  const set = async d => {
    Object.assign(mem, d); try { sessionStorage.setItem('ttdHelperOrder', JSON.stringify({ chosen: mem.chosen, order: mem.order })); } catch {}
    listeners.forEach(f => f(d));
  };
  addEventListener('message', e => {
    if (!app || e.source !== app || e.origin !== new URL(base).origin || !e.data?.ttdHelper) return;
    const { people, general } = e.data;
    if (mem.people && mem.people.length !== people.length) mem.chosen = mem.order = [];
    set({ people, general });
  });
  return {
    ttdWeb: true, runtime: { id: 'web', sendMessage: () => { app = window.open(base + '#send', 'ttdHelperList'); } },
    storage: { onChanged: { addListener: f => listeners.push(f) }, local: { get: async keys => Object.fromEntries([keys].flat().filter(k => mem[k] !== undefined).map(k => [k, mem[k]])), set } }
  };
};

const chrome = ownPage(false);
const HELPER = {"file":"helper-f52950993e.js","integrity":"sha384-9SlQmT74WU/FL9TIOpA01BAlCQrHlX5eWEjYNuDkDDFjJpzoHStfrRi4CiuettOh"};
// Shared rules: cleaning and checking the sheet, using the same limits as TTD's own form.
const TTDRules = (() => {
  const D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  const P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  const aadhaarOk = s => /^\d{12}$/.test(s) && [...s].reverse().reduce((c, n, i) => D[c][P[i % 8][+n]], 0) === 0;
  const squash = s => String(s ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

  // "1.23456789012E+11" or "35.0" as stored by Excel -> plain digits
  const plainNumber = s => /^\d+(\.\d+)?(e\+?\d+)?$/i.test(s) && /[.e]/i.test(s) && Number.isInteger(+s) ? (+s).toFixed(0) : s;

  function toDate(s) {
    s = squash(s);
    const two = n => String(n).padStart(2, '0');
    if (/^\d{5}(\.\d+)?$/.test(s)) { // Excel date serial
      const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
      return `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
    }
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${two(m[3])}/${two(m[2])}/${m[1]}`;
    m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    return m ? `${two(m[1])}/${two(m[2])}/${m[3]}` : s;
  }
  function realDate(s) {
    const m = s.match(/^(\d\d)\/(\d\d)\/(\d{4})$/); if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null;
  }

  function ageFrom(dob, today = new Date()) {
    const d = realDate(toDate(dob)); if (!d || d > today) return '';
    const before = today.getMonth() < d.getMonth() || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate());
    return String(today.getFullYear() - d.getFullYear() - (before ? 1 : 0));
  }

  function cleanPerson(r) {
    const g = squash(r.gender).toLowerCase(), t = squash(r.idType).toLowerCase();
    return {
      name: squash(r.name),
      age: (r.dob && ageFrom(r.dob)) || plainNumber(squash(r.age)), // date of birth wins: a saved age can be out of date
      gender: /^(m|male)$/.test(g) ? 'Male' : /^(f|female)$/.test(g) ? 'Female' : /^(t|transgender)$/.test(g) ? 'Transgender' : squash(r.gender),
      idType: /^aa?dh?aa?r/.test(t) ? 'Aadhaar Card' : /^passport/.test(t) ? 'Passport' : squash(r.idType),
      idNumber: plainNumber(squash(r.idNumber)).replace(/[\s-]/g, '').toUpperCase(),
      country: squash(r.country), visaNumber: plainNumber(squash(r.visaNumber)).replace(/\s/g, ''),
      visaType: squash(r.visaType).replace(/\s/g, '-'), visaValidityDate: r.visaValidityDate ? toDate(r.visaValidityDate) : ''
    };
  }

  function checkPeople(people) {
    const seen = new Map();
    people.forEach((p, i) => {
      const e = [], w = [];
      if (!p.name) e.push('Name is missing');
      else if (!/^[a-zA-Z][a-zA-Z ]{1,79}$/.test(p.name)) e.push('Name can only have letters and spaces (no dots), 2 to 80 long');
      if (!p.age) e.push('Age is missing: fill in Age or Date of Birth');
      else if (!/^\d{1,3}$/.test(p.age) || +p.age > 120) e.push('Age must be a whole number up to 120');
      else if (+p.age < 12) w.push('Under 12: the darshan and accommodation form only accepts ages 12 to 120');
      if (!['Male', 'Female', 'Transgender'].includes(p.gender)) e.push('Gender must be Male, Female or Transgender');
      if (p.idType === 'Aadhaar Card') {
        if (!/^\d{12}$/.test(p.idNumber)) e.push('Aadhaar number must be 12 digits');
        else if (!aadhaarOk(p.idNumber)) e.push('Aadhaar number has a wrong digit (check-digit test fails)');
      } else if (p.idType === 'Passport') {
        if (!/^[A-Z0-9]{7,10}$/.test(p.idNumber)) e.push('Passport number must be 7 to 10 letters/digits');
        if (!/^[A-Za-z ]{3,60}$/.test(p.country)) e.push('Passport: country is missing or not valid');
        if (!/^[A-Za-z0-9]{3,30}$/.test(p.visaNumber)) e.push('Passport: visa/OCI number is missing or not valid');
        if (!/^[A-Za-z0-9-]{3,30}$/.test(p.visaType)) e.push('Passport: visa type is missing or not valid');
        const d = realDate(p.visaValidityDate);
        if (!d) e.push('Passport: visa valid-until date must be DD/MM/YYYY');
        else if (d < new Date(new Date().toDateString())) e.push('Passport: visa has expired');
      } else e.push('ID type must be Aadhaar Card or Passport');
      if (p.idNumber) {
        if (seen.has(p.idNumber)) e.push(`Same ID number as row ${seen.get(p.idNumber)}`);
        else seen.set(p.idNumber, i + 1);
      }
      p.errors = e; p.warnings = w;
    });
    return people;
  }

  const cleanGeneral = g => ({
    email: squash(g.email).replace(/\s/g, ''), city: squash(g.city), state: squash(g.state),
    country: squash(g.country), pincode: plainNumber(squash(g.pincode)).replace(/\s/g, ''), gothram: squash(g.gothram)
  });
  function checkGeneral(g) {
    const e = [];
    if (!/^[A-Za-z0-9][A-Za-z0-9_\-.]+@[A-Za-z0-9_\-.]+\.[A-Za-z]{2,4}$/.test(g.email)) e.push('Email is missing or not valid');
    if (!/^[a-zA-Z ]{1,50}$/.test(g.city)) e.push('City can only have letters and spaces');
    for (const k of ['state', 'country']) if (!/^[a-zA-Z ]{3,50}$/.test(g[k])) e.push(`${k[0].toUpperCase() + k.slice(1)} must be 3 to 50 letters`);
    if (!/^[1-9]\d{5}$/.test(g.pincode)) e.push('Pincode must be 6 digits');
    return e;
  }
  return { squash, cleanPerson, checkPeople, cleanGeneral, checkGeneral, aadhaarOk, toDate, ageFrom };
})();
if (typeof module !== 'undefined') module.exports = TTDRules;

// Small .xlsx reader (no outside libraries). Returns [{name, rows:[[text,...],...]}]
const TTDXlsx = (() => {
  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), td = new TextDecoder(), files = new Map();
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This is not a normal .xlsx file. If it has a password, remove it; if it is .xls or .csv, use Save As > Excel Workbook (.xlsx).');
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('The Excel file looks damaged.');
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true);
      const x = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
      files.set(td.decode(u.subarray(p + 46, p + 46 + n)), { method, size, at });
      p += 46 + n + x + c;
    }
    return async name => {
      const f = files.get(name); if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = u.subarray(s, s + f.size);
      if (f.method === 0) return td.decode(raw);
      return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const text = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const col = ref => [...ref.replace(/\d+/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;

  async function read(buf) {
    const get = await unzip(buf), wb = await get('xl/workbook.xml'), rel = await get('xl/_rels/workbook.xml.rels');
    if (!wb || !rel) throw new Error('This is not an Excel workbook.');
    const targets = Object.fromEntries(all(xml(rel), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
    const ss = await get('xl/sharedStrings.xml'), shared = ss ? all(xml(ss), 'si').map(text) : [], out = [];
    for (const s of all(xml(wb), 'sheet')) {
      const id = [...s.attributes].find(a => a.localName === 'id' && a.name !== 'sheetId')?.value, t = targets[id];
      const src = t && await get(t.startsWith('/') ? t.slice(1) : 'xl/' + t);
      if (!src) continue;
      const rows = all(xml(src), 'row').map(r => {
        const cells = []; let next = 0;
        for (const c of all(r, 'c')) {
          const i = c.getAttribute('r') ? col(c.getAttribute('r')) : next, ty = c.getAttribute('t'); next = i + 1;
          const val = all(c, 'v')[0]?.textContent ?? '';
          cells[i] = ty === 's' ? shared[+val] ?? '' : ty === 'inlineStr' ? text(c) : ty === 'e' ? '' : val;
        }
        return Array.from(cells, x => x ?? '');
      });
      out.push({ name: s.getAttribute('name'), rows });
    }
    return out;
  }

  const norm = s => String(s).toLowerCase().replace(/[^a-z]/g, '');
  const PERSON = {
    name: ['name', 'fullname', 'pilgrimname', 'membername', 'nameasperaadhaar', 'nameasperid'], age: ['age'], dob: ['dateofbirth', 'dob', 'birthdate'], gender: ['gender', 'sex'],
    idType: ['idtype', 'idproof', 'photoidproof', 'idprooftype', 'photoidtype'],
    idNumber: ['idnumber', 'idno', 'photoidnumber', 'idcardnumber', 'idproofnumber', 'aadhaar', 'aadhar', 'aadhaarnumber', 'aadharnumber', 'aadhaarno', 'aadharno', 'aadhaarcardnumber', 'aadharcardnumber', 'aadharcard', 'aadhaarcard'],
    country: ['passportcountry'], visaNumber: ['visanumber', 'visaocinumber', 'visano'], visaType: ['visatype', 'typeofvisa'],
    visaValidityDate: ['visavaliduntil', 'visavalidity', 'visavaliditydate', 'visaexpiry']
  };
  const GENERAL = { email: ['email', 'emailid', 'emailaddress', 'mail'], city: ['city', 'town'], state: ['state'], country: ['country'], pincode: ['pincode', 'pin', 'zipcode', 'postalcode'], gothram: ['gothram', 'gotram'] };
  // header text without anything in brackets, e.g. "Visa Valid Until (DD/MM/YYYY)"
  const find = (map, h) => { const k = norm(String(h).replace(/\(.*?\)/g, '')); return Object.keys(map).find(f => map[f].includes(k)); };

  function extract(sheets) {
    let people = null; const general = {};
    for (const { rows } of sheets) {
      const hi = rows.findIndex(r => { const f = r.map(c => find(PERSON, c)); return f.includes('name') && (f.includes('age') || f.includes('dob')); });
      if (hi >= 0 && !people) {
        const head = rows[hi], pf = head.map(c => find(PERSON, c)), gf = head.map((c, i) => pf[i] ? undefined : find(GENERAL, c));
        const aadhaarOnly = !pf.includes('idType') && head.some(c => /^aa?dh?aa?r/.test(norm(c)));
        people = [];
        for (const r of rows.slice(hi + 1)) {
          const p = {};
          r.forEach((c, i) => {
            if (String(c).trim() === '') return;
            if (pf[i]) p[pf[i]] ??= c; else if (gf[i]) general[gf[i]] ??= c;
          });
          if (!p.name && !p.idNumber && !p.age) continue;
          if (aadhaarOnly) p.idType = 'Aadhaar Card';
          people.push(p);
        }
      } else for (const r of rows) { // label in one cell, value in the next
        const f = r.length > 1 && find(GENERAL, r[0]); if (f && String(r[1]).trim()) general[f] ??= r[1];
      }
    }
    if (!people) throw new Error('Could not find a heading row with "Name" and "Age". Please use the template.');
    if (!people.length) throw new Error('The sheet has headings but no people filled in yet.');
    return { people, general };
  }
  function readCsv(buf) {
    const s = new TextDecoder().decode(buf), first = s.split(/\r?\n/).find(l => /name/i.test(l)) || '';
    const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [[]]; let cell = '', quoted = false;
    const end = () => {
      if (/^\s*\d(\.\d+)?E\+\d+\s*$/i.test(cell)) throw new Error(`Excel shortened a long number to "${cell.trim()}" when saving the CSV, so its digits are lost. Please load the .xlsx file instead.`);
      rows[rows.length - 1].push(cell.replace(/^\s*[="']+(?=\d)/, '').replace(/"$/, '')); cell = '';
    };
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"' && !cell) quoted = true;
      else if (c === sep) end();
      else if (c === '\n') { end(); rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    end();
    return [{ name: 'csv', rows }];
  }
  return { read, readCsv, extract };
})();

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

// The phone app's own page: saves the list, hands out the bookmark, and sends the list to TTD's page when asked.
const TTD = 'https://ttdevasthanams.ap.gov.in';
const loader = `javascript:(()=>{const s=document.createElement('script');s.src='${new URL(HELPER.file, location.href)}';s.integrity='${HELPER.integrity}';s.crossOrigin='anonymous';s.onerror=()=>alert('TTD%20Fast-Paste:%20no%20internet,%20or%20the%20bookmark%20is%20old.%20Copy%20it%20again%20from%20the%20app.');document.body.append(s)})()`.replace(/ /g, '%20');
const flash = (id, text) => { $(id).textContent = text; };
$('copy').addEventListener('click', async () => {
  $('code').value = loader;
  let ok = false;
  try { await navigator.clipboard.writeText(loader); ok = true; } catch { $('code').hidden = false; $('code').select(); ok = document.execCommand('copy'); }
  flash('copied', ok ? 'Copied. Now follow the steps below.' : 'Select the text above and copy it.');
});
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$(ios ? 'ios' : 'android').open = true;

// Opened by the helper on TTD's page. The browser only delivers this to TTD's own address.
if (location.hash === '#send' && window.opener) {
  const send = async () => {
    const d = await chrome.storage.local.get(['people', 'general']);
    if (!d.people?.length) return false;
    window.opener.postMessage({ ttdHelper: 1, people: d.people, general: d.general || {} }, TTD);
    $('sent').hidden = false; setTimeout(() => window.close(), 150);
    return true;
  };
  send().then(ok => { if (!ok) { $('sendbar').hidden = false; $('send').addEventListener('click', async () => { if (!await send()) flash('sendmsg', 'Load your sheet first.'); }); } });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

})();
