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
