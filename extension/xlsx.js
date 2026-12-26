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
