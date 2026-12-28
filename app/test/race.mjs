// Many requests at the same moment must not get past a limit. Needs a FRESH local server started with the test mail switch (--var MAIL_STUB:1).
const BASE = process.env.BASE || 'http://localhost:8787'; let bad = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) bad++; };
class C { constructor() { this.c = ''; }
  async call(method, path, body) { const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', 'x-tibeb': '1', cookie: this.c }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) this.c = sc.split(';')[0]; let j = {}; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; } }
const burst = (n, fn) => Promise.all(Array.from({ length: n }, (_, i) => fn(i)));
const count = (rs, s) => rs.filter(r => r.s === s).length;
const tally = rs => JSON.stringify(rs.reduce((m, r) => (m[r.s] = (m[r.s] || 0) + 1, m), {}));
const uniq = Date.now(), pass = 'correct-horse-77';
const signUp = async email => { const c = new C(); const s = await c.call('POST', '/api/auth/join/start', { email, password: pass });
  const v = await c.call('POST', '/api/auth/join/verify', { email, code: s.j.devCode }); return { c, v }; };
console.log('many requests at once');
const email = `race${uniq}@example.com`; const { c: me, v } = await signUp(email); ok(v.s === 200, 'an account is made with a code');

let rs = await burst(30, () => new C().call('POST', '/api/auth/login', { email, password: 'wrong-password-1' }));
ok(count(rs, 401) === 5 && count(rs, 429) === 25, '30 wrong passwords at once: only 5 are checked ' + tally(rs));
let r = await new C().call('POST', '/api/auth/login', { email, password: pass }); ok(r.s === 429, 'the lock holds even for the right password');

const e2 = `guess${uniq}@example.com`, g = new C(); r = await g.call('POST', '/api/auth/join/start', { email: e2, password: pass }); const code = r.j.devCode;
rs = await burst(30, i => new C().call('POST', '/api/auth/join/verify', { email: e2, code: String((+code + 1 + i) % 1000000).padStart(6, '0') }));
ok(count(rs, 400) === 5, '30 wrong codes at once: only 5 are checked ' + tally(rs));
r = await g.call('POST', '/api/auth/join/verify', { email: e2, code }); ok(r.s === 429 || r.s === 410, 'the code is then closed');

const e3 = `twice${uniq}@example.com`; r = await new C().call('POST', '/api/auth/join/start', { email: e3, password: pass }); const c3 = r.j.devCode;
rs = await burst(4, () => new C().call('POST', '/api/auth/join/verify', { email: e3, code: c3 }));
ok(count(rs, 200) === 1 && !rs.some(x => x.s >= 500), 'the right code sent 4 times at once works once ' + tally(rs));

rs = await burst(15, () => new C().call('POST', '/api/auth/forgot', { email: `mail${uniq}@example.com` }));
ok(count(rs, 200) === 1 && count(rs, 429) === 14, '15 reset emails asked at once: only 1 goes ' + tally(rs));
rs = await burst(10, () => new C().call('POST', '/api/auth/join/start', { email: `send${uniq}@example.com`, password: pass }));
ok(count(rs, 200) === 1, '10 sign-up codes asked at once: only 1 goes ' + tally(rs));

rs = await burst(30, () => me.call('POST', '/api/auth/password', { old: 'wrong-password-1', current: 'wrong-password-1', new: 'another-horse-88' }));
ok(count(rs, 429) === 20, '30 password changes at once: only 10 are checked ' + tally(rs));
console.log(bad ? `\n${bad} FAILED` : '\nALL PASSED'); process.exit(bad ? 1 : 0);
