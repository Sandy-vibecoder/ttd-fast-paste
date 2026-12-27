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

const chrome = ownPage(true);
// Copies how TTD's boxes behave: only real typing/clicks count, Age refuses Ctrl+V, ID number unlocks after ID type.
(() => {
  const $ = id => document.getElementById(id);
  let t0 = 0;
  function box(parent, name, label, id, o = {}) {
    const w = document.createElement('div'), l = document.createElement('label'), i = document.createElement('input'); let val = '';
    w.className = 'f'; l.textContent = label; i.name = name; if (id != null) i.id = id; i.type = o.type || 'text'; i.autocomplete = 'off'; i.maxLength = o.max || 80; i.setAttribute('aria-label', label);
    if (o.disabled) i.disabled = true; if (o.list) i.readOnly = true;
    i.addEventListener('input', e => { if (!e.isTrusted || (o.allow && !o.allow.test(i.value))) i.value = val; else { val = o.upper ? i.value.replace(/ /g, '').toUpperCase() : i.value; if (i.value !== val) i.value = val; t0 ||= Date.now(); o.change?.(val); } });
    if (o.type === 'number') i.addEventListener('keydown', e => { const k = e.keyCode; if (![8, 9, 13, 27, 46].includes(k) && !(k === 65 && e.ctrlKey) && !(k >= 35 && k <= 40) && !(k >= 48 && k <= 57 && !e.shiftKey) && !(k >= 96 && k <= 105)) e.preventDefault(); });
    w.append(l, i);
    if (o.list) {
      let ul; const close = () => { ul?.remove(); ul = null; };
      i.addEventListener('click', e => { if (!e.isTrusted || ul) return; ul = document.createElement('ul'); for (const x of o.list) { const li = document.createElement('li'); li.textContent = x; li.addEventListener('click', e => { if (!e.isTrusted) return; i.value = val = x; t0 ||= Date.now(); close(); o.change?.(x); }); ul.append(li); } w.append(ul); });
      document.addEventListener('mousedown', e => { if (ul && !ul.contains(e.target)) close(); });
    }
    parent.append(w); return { i, set: v => { i.value = val = v; } };
  }
  function popup(id, idNo, row) {
    const p = document.createElement('div'), d = document.createElement('div'); p.id = 'pop'; p.append(d); document.body.append(p);
    const names = [['passportNumber', 'Passport Number'], ['country', 'Country'], ['visaNumber', 'Visa/OCS Number'], ['visaType', 'Type of Visa'], ['visaValidityDate', 'Visa Validity Date (DD/MM/YYYY)']], b = document.createElement('button');
    const v = {}; b.textContent = 'Submit'; b.disabled = true;
    for (const [n, l] of names) box(d, n, l, null, { max: 60, change: x => { v[n] = x; b.disabled = !names.every(([k]) => v[k]?.length > 2); } });
    b.addEventListener('click', () => { p.remove(); idNo.set(v.passportNumber); const r = document.createElement('div'); r.className = 'row'; row.after(r); names.slice(1).forEach(([n, l]) => box(r, n, l, id).set(v[n])); });
    d.append(b);
  }
  function build() {
    $('rows').replaceChildren(); $('gen').replaceChildren(); $('res').textContent = $('time').textContent = ''; t0 = 0;
    for (let k = 0; k < +$('n').value; k++) {
      const r = document.createElement('div'); r.className = 'row'; $('rows').append(r);
      box(r, 'fname', 'Name', k, { allow: /^[a-zA-Z ]*$/ }); box(r, 'age', 'Age', k, { type: 'number' }); box(r, 'gender', 'Gender', k, { list: ['Female', 'Male', 'Transgender'] });
      let no; box(r, 'photoIdType', 'Photo ID Proof', k, { list: ['Aadhaar Card', 'Passport'], change: x => { setTimeout(() => { no.i.disabled = false; }, 40); if (x === 'Passport') popup(k, no, r); } });
      no = box(r, 'idProofNumber', 'Photo Id Number', k, { max: 12, disabled: true, upper: true });
    }
    box($('gen'), 'emailId', 'Email', 0); for (const [n, l] of [['city', 'City'], ['state', 'State'], ['country', 'Country']]) box($('gen'), n, l, 0, { allow: /^[a-zA-Z ]*$/, max: 50 });
    box($('gen'), 'pincode', 'Pincode', 0, { allow: /^\d*$/, max: 6 });
  }
  for (let k = 1; k <= 9; k++) $('n').add(new Option(k, k)); $('n').value = 3; $('n').addEventListener('change', build); build();
  $('go').addEventListener('click', () => { const empty = [...document.querySelectorAll('main input')].filter(i => !i.value).length; $('res').textContent = empty ? `${empty} boxes are still empty.` : `All filled in ${Math.round((Date.now() - t0) / 1000)} seconds. On the real site this would go to the review page.`; });
})();

// Shows which value goes where and keeps it ready on the clipboard.
// It never types, pastes or clicks in TTD's form: every entry is made by you.
(() => {
  if (window.__ttdHelper || document.querySelector('[data-ttd-helper]')) return; // never two bars on one page
  window.__ttdHelper = true;
  const web = !!chrome.ttdWeb; // the phone version, see web/
  const touch = matchMedia('(pointer: coarse)').matches; // phone or tablet: no Ctrl+V, so you tap Paste
  const practice = location.protocol === 'chrome-extension:' || !!chrome.ttdPractice;
  const SAMPLE = {
    people: [
      { name: 'Sample One', age: '45', gender: 'Male', idType: 'Aadhaar Card', idNumber: '999999990019' },
      { name: 'Sample Two', age: '41', gender: 'Female', idType: 'Aadhaar Card', idNumber: '999999990026' },
      { name: 'Sample Three', age: '19', gender: 'Female', idType: 'Passport', idNumber: 'A1234567', country: 'Canada', visaNumber: 'OCI12345', visaType: 'OCI', visaValidityDate: '31/12/2035' }
    ].map(p => ({ ...p, errors: [], warnings: [] })),
    general: { email: 'sample@example.com', city: 'Bengaluru', state: 'Karnataka', country: 'India', pincode: '560001', gothram: 'Sample' }
  };
  const TITLE = { name: 'Name', age: 'Age', gender: 'Gender', idType: 'Photo ID Proof', idNumber: 'ID number', country: 'Country', visaNumber: 'Visa/OCI number', visaType: 'Type of visa', visaValidityDate: 'Visa valid until', email: 'Email', city: 'City', state: 'State', pincode: 'Pincode', gothram: 'Gothram' };
  const MAP = { fname: 'name', name: 'name', age: 'age', gender: 'gender', photoIdType: 'idType', idType: 'idType', idProofNumber: 'idNumber', idNumber: 'idNumber', passportNumber: 'idNumber', visaNumber: 'visaNumber', visaType: 'visaType', visaValidityDate: 'visaValidityDate', country: 'country', emailId: 'email', email: 'email', city: 'city', state: 'state', pincode: 'pincode', gothram: 'gothram' };
  const PERSONAL = ['name', 'age', 'gender', 'idType', 'idNumber', 'visaNumber', 'visaType', 'visaValidityDate'];

  let people = [], general = {}, chosen = [], sample = false;
  let current = null, passportFor = 0, hadPopup = false, copied = null, note = '', timer = 0, armed = null, dead = false;
  let asking = false, startedOn = null, began = 0, ended = 0;

  // ---------- reading the form ----------
  const visible = e => e.getClientRects().length > 0;
  function fields() {
    const inputs = [...document.querySelectorAll('input[name]')].filter(e => MAP[e.name] && visible(e));
    if (!inputs.some(e => MAP[e.name] === 'age') || !inputs.some(e => MAP[e.name] === 'idNumber')) return [];
    const seen = {}; let row = 0, inPopup = false;
    const popup = inputs.some(e => e.name === 'passportNumber');
    return inputs.map((el, i) => {
      let key = MAP[el.name], who = null;
      if (el.name === 'passportNumber') inPopup = true;
      const isPassportCountry = key === 'country' && (inPopup || inputs[i + 1]?.name === 'visaNumber');
      if (inPopup) who = passportFor;
      else if (PERSONAL.includes(key) || isPassportCountry) {
        if (['name', 'age', 'gender', 'idType', 'idNumber'].includes(key)) {
          const nth = seen[el.name] = (seen[el.name] ?? -1) + 1;
          row = who = /^\d+$/.test(el.id) ? +el.id : nth;
        } else who = /^\d+$/.test(el.id) ? +el.id : row;
      }
      const src = who === null ? general : people[chosen[who]];
      const want = String(src?.[key] ?? '');
      const pick = key === 'gender' || key === 'idType';
      const calendar = key === 'visaValidityDate' && inPopup;
      return { el, key, who, want, pick, calendar, inPopup, popup, how: pick ? 'pick' : calendar ? 'calendar' : el.type === 'number' ? 'type' : 'paste' };
    });
  }
  const same = f => {
    const a = f.el.value.replace(/[\u200b-\u200f\u2066-\u2069]/g, '').trim(), b = f.want;
    if (f.key === 'idType') return /^aa?dh?aa?r/i.test(a) ? b === 'Aadhaar Card' : a.toLowerCase() === b.toLowerCase();
    if (f.key === 'idNumber' || f.pick) return a.replace(/\s/g, '').toUpperCase() === b.toUpperCase();
    return a === b;
  };
  const label = f => (f.who === null ? '' : `Pilgrim ${f.who + 1}: `) + TITLE[f.key];
  const todo = fs => fs.filter(f => f.want && !same(f) && (f.pick || f.calendar || !f.el.readOnly));

  // ---------- clipboard (write only) ----------
  function copy(text) {
    let ok = false;
    const h = e => { e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData('text/plain', text); ok = true; };
    window.addEventListener('copy', h, true);
    try { document.execCommand('copy'); } catch {}
    window.removeEventListener('copy', h, true);
    if (ok) copied = text;
    else if (web && navigator.clipboard) navigator.clipboard.writeText(text).then(() => { copied = text; if (note === 'retry') { note = ''; render(); } }, () => {});
    return ok;
  }
  function wipe() { if (copied !== null && copy(' ')) copied = null; }

  // ---------- moving to the next box, only after you complete one ----------
  function goNext(from, tries = 0) {
    clearTimeout(timer);
    const fs = fields(); if (!fs.length) return;
    // you already clicked another box: stay there, any order is fine
    const here = fs.find(f => f.el === document.activeElement);
    if (from && here && here.el !== from && here.want && !same(here)) return render();
    const pool = fs[0].popup ? fs.filter(f => f.inPopup) : fs;
    const left = todo(pool);
    if (!left.length) {
      current = null; document.activeElement?.blur?.();
      if (!todo(fs).length) {
        wipe();
        // everything matches: put the cursor on Continue, so you only press Enter
        if (!fs[0].popup && fs.every(f => f.want ? same(f) : f.el.value)) [...document.querySelectorAll('button')].find(b => visible(b) && !b.disabled && b.textContent.trim().toLowerCase() === 'continue')?.focus();
      }
      return render();
    }
    const at = from ? pool.findIndex(f => f.el === from) : -1;
    const next = left.find(f => pool.indexOf(f) > at) || left[0]; // left to right, row by row
    // the ID number box unlocks a moment after the ID type is picked
    if (next.el.disabled) { if (tries < 25) timer = setTimeout(() => goNext(from, tries + 1), 60); return; }
    next.el.scrollIntoView({ block: 'center' });
    if (document.activeElement === next.el) focusField(next.el); else next.el.focus({ preventScroll: true });
  }
  function focusField(el) {
    const f = fields().find(x => x.el === el);
    if (!f) return;
    clearTimeout(timer); current = el; note = '';
    if (f.key === 'idType') passportFor = f.who;
    armed = f.pick && (!same(f) || armed === el) ? el : null; // keep tracking if focus returns just after a pick
    if (!f.pick && f.want && !same(f)) { // Age and date too, so an old value can never be pasted by mistake
      if (el.value) el.select();
      if (!copy(f.want)) note = 'retry';
    }
    render();
  }

  window.addEventListener('focusin', e => { if (!dead && e.target !== host) focusField(e.target); }, true);
  window.addEventListener('keydown', e => {
    if (dead) return;
    const paste = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v';
    if (!paste && (e.key !== 'Control' || e.repeat)) return;
    const f = fields().find(x => x.el === document.activeElement);
    // TTD's Age box drops every key that is not a digit, your own Ctrl+V included. Let your key press through.
    if (f?.how === 'type') e.stopImmediatePropagation();
    if (paste) { if (f?.pick) { note = 'pick'; render(); } else if (f?.want && f.el.value) f.el.select(); return; } // replace, never add a second copy
    if (!f || f.pick || !f.want) return;
    if (f.el.value) f.el.select(); // so a second Ctrl+V replaces instead of doubling
    if (copy(f.want)) { note = ''; render(); }
  }, true);
  // on a phone, tapping the box you are already in gets its value ready again
  if (touch) window.addEventListener('click', e => { if (!dead && e.target === current && e.target !== armed) focusField(e.target); }, true);
  window.addEventListener('click', () => { if (armed) { setTimeout(tick, 0); setTimeout(tick, 40); } }, true); // notice a picked option right away
  window.addEventListener('input', e => {
    const el = e.target; if (dead || !MAP[el.name]) return;
    setTimeout(() => {
      const f = fields().find(x => x.el === el);
      if (f && !f.pick && f.want && same(f) && document.activeElement === el) goNext(el); else render();
    }, 0);
  }, true);

  function tick() {
    if (!chrome.runtime?.id) { dead = true; host.remove(); clearInterval(loop); return; } // extension was reloaded
    const fs = fields(), popup = !!fs[0]?.popup;
    if (armed) {
      const f = fs.find(x => x.el === armed);
      if (!f) armed = null;
      else if (same(f)) { const el = armed; armed = null; setTimeout(() => goNext(el), 80); }
      else for (const li of f.el.parentElement?.querySelectorAll('li') ?? []) {
        if (li.textContent.trim().toLowerCase() !== f.want.toLowerCase()) continue;
        // show the right option over the box itself, so your second click is in the same spot
        const r = f.el.getBoundingClientRect();
        Object.assign(li.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', boxSizing: 'border-box', zIndex: 9999, display: 'flex', alignItems: 'center', background: '#1d7a38', color: '#fff', borderRadius: '8px', cursor: 'pointer' });
      }
    }
    if (popup && !hadPopup) setTimeout(() => goNext(null), 80);
    if (!popup && hadPopup) setTimeout(() => goNext(null), 80);
    hadPopup = popup;
    // a new pilgrim form has opened: go to its first box by itself
    if (!fs.length) startedOn = null;
    else if (chosen.length && !asking && !popup && !(startedOn && startedOn.isConnected)) {
      startedOn = fs[0].el; began = ended = 0;
      if (!fs.some(f => f.el === document.activeElement)) goNext(null); else focusField(document.activeElement);
    }
    render();
  }

  // ---------- who is travelling (asked once per visit) + small bar at the bottom ----------
  const host = document.createElement('div');
  host.dataset.ttdHelper = '';
  host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647';
  const root = host.attachShadow({ mode: practice ? 'open' : 'closed' });
  root.innerHTML = `<style>
    *{box-sizing:border-box;font-family:system-ui,"Segoe UI",sans-serif} .hide{display:none!important}
    button{font:inherit;cursor:pointer;border:0;border-radius:8px} button:focus-visible,input:focus-visible{outline:3px solid #ffb400;outline-offset:1px}
    .x{background:none;color:inherit;width:26px;height:26px;font-size:15px;line-height:1;padding:0;flex:none} .x:hover{background:#8883}
    #ask{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(390px,94vw);max-height:86vh;display:flex;flex-direction:column;background:#fff;color:#222;border-radius:14px;box-shadow:0 10px 40px #0006;font-size:15px}
    #ask header{display:flex;justify-content:space-between;align-items:center;padding:10px 10px 10px 16px;background:#639;color:#fff;border-radius:14px 14px 0 0;font-weight:600}
    #list{padding:8px 16px;overflow:auto} #ask footer{display:flex;gap:8px;padding:10px 16px 14px}
    label{display:flex;gap:10px;align-items:center;padding:6px 0;cursor:pointer} label.bad{color:#a11;cursor:default}
    .person{display:flex;align-items:center;gap:4px;border-radius:8px;background:#fff;cursor:grab;user-select:none} .person label{flex:1;min-width:0} .person.drag{background:#efe6f8;box-shadow:0 2px 10px #0003;cursor:grabbing}
    .grip{color:#999;padding:6px 4px 6px 0;touch-action:none;flex:none} .mv{background:#eee;color:#444;width:26px;height:26px;padding:0;font-size:10px;flex:none} .mv:hover:not(:disabled){background:#ddd} .mv:disabled{opacity:.3;cursor:default}
    .no{min-width:22px;height:22px;border-radius:11px;background:#639;color:#fff;font-size:12.5px;display:grid;place-items:center} .no:empty{visibility:hidden} .no{flex:none} input{flex:none;margin:0} .nm{min-width:0;overflow-wrap:anywhere;line-height:1.3}
    #ok{flex:1;background:#639;color:#fff;font-weight:600;padding:9px} #ok:disabled{opacity:.4;cursor:default} #none,#load{background:#eee;color:#222;padding:9px 12px} #load.main{flex:1;background:#639;color:#fff;font-weight:600}
    #bar{position:fixed;left:12px;bottom:12px;width:250px;background:#fff;color:#222;border:1px solid #cbbfdc;border-radius:10px;box-shadow:0 3px 14px #0003;font-size:12.5px;padding:5px 5px 8px 10px}
    #row{display:flex;align-items:center;gap:2px} #stats{flex:1;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #track{height:4px;background:#e6def0;border-radius:2px;margin:3px 5px 5px 0} #fill{height:4px;width:0;background:#639;border-radius:2px;transition:width .15s} .done #fill{background:#1d7a38}
    #now{line-height:1.4;padding-right:5px} .warn #now{color:#8a5a00} .done #now{color:#1d7a38} #wrong{color:#a11}
    #dot{position:fixed;left:12px;bottom:12px;width:30px;height:30px;border-radius:15px;background:#639;color:#fff;font-weight:700;font-size:13px;padding:0;box-shadow:0 2px 8px #0005}
    kbd{background:#333;color:#fff;border-radius:4px;padding:0 5px;font-size:12px} .dim{color:#666;font-size:12.5px}
    .touch#bar{left:8px;right:8px;width:auto;font-size:15px;padding:6px 6px 9px 12px} .touch .x{width:40px;height:40px;font-size:18px} .touch#dot{width:44px;height:44px;border-radius:22px;font-size:17px}
    .touch #track{margin-top:0} .touch #line{display:flex;align-items:center;gap:8px} .touch #now{flex:1;min-width:0;overflow-wrap:anywhere} #next{display:none} .touch #next{display:block;background:#639;color:#fff;font-weight:600;font-size:15px;min-height:42px;padding:0 16px;flex:none} .touch #next.hide{display:none!important}
    .touch#ask{font-size:16px} .touch .mv{width:38px;height:38px;font-size:13px} .touch .grip{padding:10px 8px 10px 0;font-size:18px} .touch input{width:20px;height:20px} .touch footer button{min-height:44px}
    #tip{position:fixed;background:#1d7a38;color:#fff;font-size:11.5px;line-height:16px;padding:1px 6px;border-radius:5px;pointer-events:none;white-space:nowrap}
  </style>
  <div id="ask" class="hide" role="dialog" aria-label="Who is travelling?"><header><span>Who is travelling?</span><button id="askx" class="x" aria-label="Close" title="Close">✕</button></header>
    <div id="list"></div><footer><button id="ok">Done</button><button id="none">Clear</button><button id="load">Sheet</button></footer></div>
  <div id="bar" class="hide"><div id="row"><span id="stats"></span><button id="who" class="x" aria-label="Change travellers" title="Change travellers">✎</button><button id="hide" class="x" aria-label="Hide" title="Hide">✕</button></div>
    <div id="track"><div id="fill"></div></div><div id="line"><div id="now" role="status"></div><button id="next">Next</button></div><div id="wrong"></div></div>
  <button id="dot" class="hide" aria-label="Show TTD helper" title="Show TTD helper">T</button><div id="tip" class="hide"></div>`;
  const $ = id => root.getElementById(id);
  if (touch) {
    for (const id of ['ask', 'bar', 'dot']) $(id).classList.add('touch');
    // sit just above the on-screen keyboard
    const vv = window.visualViewport, place = () => { const gap = Math.max(0, innerHeight - vv.height - vv.offsetTop); $('bar').style.bottom = $('dot').style.bottom = 8 + gap + 'px'; };
    vv.addEventListener('resize', place); vv.addEventListener('scroll', place); place();
  }
  const KEYS = touch ? 'tap the value above the keyboard' : '<kbd>Ctrl</kbd> + <kbd>V</kbd>';
  const set = (el, html) => { if (el.__h !== html) { el.__h = html; el.innerHTML = html; } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const formRows = fs => new Set(fs.filter(f => f.key === 'idNumber' && !f.inPopup).map(f => f.who)).size;
  let hidden = false, order = [], drag = null, justDragged = false; // order = everyone, top to bottom; chosen = the ticked ones in that order

  function renderAsk() {
    const need = formRows(fields());
    set($('list'), (sample ? '<div class="dim">Made-up sample people, for practice.</div>' : '') + (need ? `<div class="dim">This booking is for ${need}. The first ${need} ticked are used.</div>` : '') + (people.length ? order.map((i, at) => {
      const p = people[i], n = chosen.indexOf(i), bad = p.errors.length;
      return `<div class="person${drag?.i === i && drag.on ? ' drag' : ''}" data-p="${i}"><span class="grip" title="Drag to move">⠿</span><label class="${bad ? 'bad' : ''}" title="${esc(p.errors.join('; '))}"><input type="checkbox" data-i="${i}" ${n >= 0 ? 'checked' : ''} ${bad ? 'disabled' : ''}><span class="no">${n >= 0 ? n + 1 : ''}</span><span class="nm">${esc(p.name || '(no name)')}, ${esc(p.age)}${bad ? ' (fix in sheet)' : ''}</span></label><button class="mv" data-mv="-1" ${at ? '' : 'disabled'} aria-label="Move ${esc(p.name)} up" title="Move up">▲</button><button class="mv" data-mv="1" ${at < order.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(p.name)} down" title="Move down">▼</button></div>`;
    }).join('') : (web ? '<p>Tap <b>Load my list</b>. It comes from the TTD Fast-Paste app on this phone.</p>' : '<p>No sheet loaded yet. Press <b>Sheet</b> to load your Excel file.</p>')));
    $('ok').disabled = !chosen.length; $('ok').classList.toggle('hide', web && !people.length);
    if (web) { $('load').textContent = people.length ? 'My list' : 'Load my list'; $('load').classList.toggle('main', !people.length); }
    $('ok').textContent = chosen.length ? `Done (${chosen.length})` : 'Done';
    $('none').classList.toggle('hide', !people.length);
  }
  function openAsk() { asking = true; hidden = false; renderAsk(); render(); $('ask').querySelector('input:not(:disabled)')?.focus(); }
  function closeAsk() {
    asking = false; try { sessionStorage.setItem('ttdHelperAsked', '1'); } catch {}
    startedOn = null; current = null; tick();
  }

  const action = f => ({ paste: KEYS, type: `${KEYS} &nbsp;(or type ${esc(f.want)})`, pick: `${touch ? 'Tap' : 'Click'} here twice: <b>${esc(f.want)}</b>`, calendar: `${KEYS}, or choose <b>${esc(f.want)}</b>` }[f.how]);
  function renderTip(fs) { // small tag on the box you are in
    const f = !asking && fs.find(x => x.el === current && x.want && !same(x)), tip = $('tip');
    tip.classList.toggle('hide', !f); if (!f) return;
    set(tip, f.pick ? `${note === 'pick' ? 'Needs a click' : touch ? '2 taps' : '2 clicks'}: <b>${esc(f.want)}</b>` : touch ? 'Tap to paste' : 'Ctrl + V');
    const r = f.el.getBoundingClientRect();
    // top right corner of this same box, so it never covers another row
    tip.style.left = Math.max(r.left, r.right - tip.offsetWidth) + 'px';
    tip.style.top = r.top - 6 + 'px';
  }
  function message(fs, rows, wrong) { // [style, text]
    if (!people.length) return ['warn', 'No sheet loaded. Press ✎.'];
    if (!chosen.length) return ['warn', 'Nobody ticked. Press ✎ to choose.'];
    if (!fs.length) return ['', 'Ready. Go on to the pilgrim details page.'];
    if (rows > chosen.length) return ['warn', `Booking is for ${rows}. Press ✎ and tick ${rows - chosen.length} more.`];
    if (!todo(fs).length) {
      const blank = fs.filter(x => !x.el.value && !x.want);
      if (blank.length) return ['warn', 'Not in your sheet, fill in yourself: ' + blank.map(x => esc(label(x))).join(', ')];
      return ['done', `All filled and matching: ${chosen.slice(0, rows).map(c => esc(people[c].name)).join(', ')}. Check, then ${touch ? 'tap <b>Continue</b>' : 'press <kbd>Enter</kbd>'}.`];
    }
    if (fs[0].popup && !todo(fs.filter(x => x.inPopup)).length) return ['', `Check that the visa date is <b>${esc(people[chosen[passportFor]]?.visaValidityDate)}</b>, then press <b>Submit</b>.`];
    const f = fs.find(x => x.el === current);
    if (!f || !f.want || same(f)) return ['', `${touch ? 'Tap' : 'Click'} any empty box, in any order.`];
    return ['', `${esc(label(f))}: ${action(f).replace(/(Click|Tap) here twice/, (_, w) => w.toLowerCase() + ' the box twice')}${note === 'retry' ? touch ? ' Not copied yet: tap Copy.' : ' Clipboard was busy: press Ctrl+V again.' : note === 'pick' ? ' (this one needs a click)' : ''}`];
  }
  function render() {
    const fs = fields(), rows = formRows(fs), bar = $('bar');
    renderTip(fs);
    $('ask').classList.toggle('hide', !asking); bar.classList.toggle('hide', asking || hidden); $('dot').classList.toggle('hide', asking || !hidden);
    const known = fs.filter(f => f.want), ok = known.filter(same).length;
    const wrong = known.filter(f => f.el.value && !same(f) && f.el !== document.activeElement);
    if (ok && !began) began = Date.now();
    const [style, text] = message(fs, rows, wrong);
    if (style === 'done') ended ||= Date.now(); else ended = 0;
    bar.className = [style, touch ? 'touch' : '', asking || hidden ? 'hide' : ''].join(' ');
    const used = rows ? Math.min(rows, chosen.length) : chosen.length;
    set($('stats'), `${used} traveller${used === 1 ? '' : 's'}` + (known.length ? ` · ${ok}/${known.length} filled` + (began ? ` · ${Math.round(((ended || Date.now()) - began) / 1000)}s` : '') : ''));
    $('fill').style.width = known.length ? `${100 * ok / known.length}%` : '0';
    set($('now'), text);
    $('next').textContent = note === 'retry' ? 'Copy' : 'Next'; $('next').classList.toggle('hide', !todo(fs).length);
    set($('wrong'), wrong.length ? 'Does not match your sheet: ' + wrong.map(f => esc(label(f))).join(', ') : '');
  }
  function choose(ticked) { // numbers follow the list from top to bottom
    chosen = order.filter(i => ticked.includes(i));
    if (!sample) chrome.storage.local.set({ chosen, order });
    renderAsk(); render();
  }
  function moveTo(i, to) {
    order = order.filter(x => x !== i); order.splice(to, 0, i); choose(chosen);
  }
  $('list').addEventListener('click', e => {
    if (justDragged) { justDragged = false; e.preventDefault(); return; } // the end of a drag is not a tick
    const b = e.target.closest('[data-mv]'); if (!b) return;
    const i = +b.closest('.person').dataset.p, d = b.dataset.mv;
    moveTo(i, order.indexOf(i) + +d);
    const row = $('list').querySelector(`[data-p="${i}"]`);
    (row.querySelector(`[data-mv="${d}"]:not(:disabled)`) || row.querySelector('.mv:not(:disabled)'))?.focus();
  }, true);
  $('list').addEventListener('pointerdown', e => {
    justDragged = false;
    const row = e.target.closest('.person');
    if (!row || e.button || e.target.closest('button,input') || (e.pointerType === 'touch' && !e.target.closest('.grip'))) return;
    drag = { i: +row.dataset.p, y: e.clientY, on: false };
  });
  $('list').addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.on) { if (Math.abs(e.clientY - drag.y) < 5) return; drag.on = true; $('list').setPointerCapture(e.pointerId); renderAsk(); }
    const box = $('list').getBoundingClientRect();
    if (e.clientY < box.top + 14) $('list').scrollTop -= 8; else if (e.clientY > box.bottom - 14) $('list').scrollTop += 8;
    const others = [...$('list').querySelectorAll('.person')].filter(r => +r.dataset.p !== drag.i);
    const to = others.filter(r => { const b = r.getBoundingClientRect(); return e.clientY > b.top + b.height / 2; }).length;
    if (to !== order.indexOf(drag.i)) moveTo(drag.i, to);
  });
  const drop = () => { if (drag?.on) { justDragged = true; setTimeout(() => { justDragged = false; }, 60); } drag = null; renderAsk(); };
  $('list').addEventListener('pointerup', drop);
  $('list').addEventListener('pointercancel', drop);
  $('list').addEventListener('change', e => {
    const i = +e.target.dataset.i;
    choose(e.target.checked ? [...chosen, i] : chosen.filter(x => x !== i));
    $('list').querySelector(`[data-i="${i}"]`)?.focus();
  });
  $('none').addEventListener('click', () => choose([]));
  $('ok').addEventListener('click', closeAsk);
  $('askx').addEventListener('click', closeAsk);
  $('ask').addEventListener('keydown', e => { if (e.key === 'Escape') closeAsk(); });
  $('next').addEventListener('pointerdown', e => e.preventDefault()); $('next').addEventListener('mousedown', e => e.preventDefault()); // keep the keyboard open
  $('next').addEventListener('click', () => { const f = note === 'retry' && fields().find(x => x.el === current); if (f) focusField(f.el); else goNext(current); });
  $('who').addEventListener('click', openAsk);
  $('hide').addEventListener('click', () => { hidden = true; render(); });
  $('dot').addEventListener('click', () => { hidden = false; render(); });
  $('load').addEventListener('click', () => chrome.runtime.sendMessage('open-setup'));

  async function load() {
    const d = await chrome.storage.local.get(['people', 'general', 'chosen', 'order']);
    sample = practice && !d.people?.length;
    people = sample ? SAMPLE.people : d.people || []; general = sample ? SAMPLE.general : d.general || {};
    const picked = sample ? (chosen.length ? chosen : [0, 1, 2]) : (d.chosen || []).filter(i => people[i] && !people[i].errors.length);
    const saved = (sample ? order : d.order?.length ? d.order : picked).filter(i => people[i]);
    order = [...new Set([...saved, ...people.keys()])];
    chosen = order.filter(i => picked.includes(i));
    renderAsk(); render();
  }
  chrome.storage.onChanged.addListener(c => { if (c.people || c.general) load(); });
  document.documentElement.append(host);
  const loop = setInterval(tick, 150);
  load().then(() => { let asked = false; try { asked = !practice && !!sessionStorage.getItem('ttdHelperAsked'); } catch {} if (!asked || (web && !people.length)) openAsk(); });
})();

})();
