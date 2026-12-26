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
