// One command to run the whole app on your own computer, with demo accounts and demo data.
//   npm run demo           start (your data is kept between runs)
//   npm run demo:reset     start from a clean slate
// Options: --no-open (do not open the browser)   --lan (also reachable from phones on your Wi-Fi)
import { rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import readline from 'node:readline';
import { root, preflight, migrateAsync, startServer, waitUp, stopServer, killNow } from './wr.mjs';
import { c, isTTY, gradient, LOGO, bar, Tasks, panel, screen, cols, pad, clip } from './ui.mjs';

preflight();
const args = new Set(process.argv.slice(2));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const STATE = join(root, '.wrangler', 'demo-state');
const OWNER = { email: 'owner@tibeb.demo', password: 'Demo-Owner-2026!' };
const TEACHER = { email: 'teacher@tibeb.demo', password: 'Demo-Teacher-2026!' };
const LESSONS = [
  { file: 'Cell_Division.txt', title: 'Cell Division', subject: 'biology' },
  { file: 'Newtons_Laws_of_Motion.txt', title: "Newton's Laws of Motion", subject: 'physics' },
  { file: 'Acids_and_Bases.txt', title: 'Acids and Bases', subject: 'chemistry' },
];
const STUDENTS = [['Abel', 'Male', 'A', 0.9], ['Hana', 'Female', 'A', 0.7], ['Dawit', 'Male', 'A', 0.45], ['Selam', 'Female', 'B', 0.8], ['Yonas', 'Male', 'B', 0.3], ['Meron', 'Female', 'B', 0.6]];

const devVars = existsSync(join(root, '.dev.vars')) ? readFileSync(join(root, '.dev.vars'), 'utf8') : '';
const realAI = /^\s*(GROQ_API_KEY|GEMINI_API_KEY)\s*=\s*\S+/m.test(devVars);
const lanIp = () => Object.values(os.networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal)?.address;

const lanHosts = () => Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address).join(',');

let PORT = Number(process.env.PORT || 8787), BASE = '', srv = null, tasks = null, phase = 'boot', view = 'activity', note = '';
let events = [], rawLog = [], requests = 0, upAt = Date.now(), resetAsked = 0, quitting = false, dataNote = '';

const freePort = start => new Promise(resolve => {
  const try1 = p => { const s = net.createServer(); s.once('error', () => try1(p + 1)); s.once('listening', () => s.close(() => resolve(p))); s.listen(p, '127.0.0.1'); };
  try1(start);
});
const url = () => `http://localhost:${PORT}`;
function openBrowser() {
  const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url()]] : process.platform === 'darwin' ? ['open', [url()]] : ['xdg-open', [url()]];
  try { spawn(cmd, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* no browser: fine */ }
}

// ---------- drawing ----------
function header() { return ['', '  ' + gradient(LOGO[0]), '  ' + gradient(LOGO[1]) + c.gray('    self-hosted demo  ·  v' + pkg.version), '  ' + gradient(LOGO[2]), '']; }
function render() {
  if (!isTTY) return;
  const w = cols() - 4, out = header(), narrow = w < 78;
  if (phase === 'boot') {
    out.push(...tasks.lines(w), '', c.gray('  First start takes up to a minute. Nothing leaves your computer.'));
  } else {
    const up = Math.floor((Date.now() - upAt) / 1000), clock = [Math.floor(up / 3600), Math.floor(up / 60) % 60, up % 60].map(n => String(n).padStart(2, '0')).join(':');
    const row = (k, v) => c.gray(pad(k, 10)) + v;
    const lan = args.has('--lan') && lanIp() ? [row('Phone', c.cyan(`http://${lanIp()}:${PORT}`) + c.gray('  (same Wi-Fi)'))] : [];
    const feed = view === 'log'
      ? rawLog.slice(-9).map(l => c.gray(clip(l, w - 8)))
      : events.slice(-9).map(e => {
        const st = e.status >= 500 ? c.red(e.status) : e.status >= 400 ? c.yellow(e.status) : c.green(e.status);
        return c.gray(e.time) + '  ' + pad(c.bold(e.method), 6) + pad(clip(e.path, w - 40), w - 40) + st + c.gray('  ' + String(e.ms).padStart(4) + 'ms');
      });
    while (feed.length < 9) feed.push('');
    out.push(...panel([
      { title: 'Open', lines: [row('Website', c.cyan(c.under(url())) + c.gray('   press O to open')), ...lan] },
      { title: 'Try these accounts', lines: [
        row('Student', narrow ? 'no account: ' + c.bold('Continue as a guest') + ', Grade 9' : 'no account needed: tap ' + c.bold('Continue as a guest') + ', then pick Grade 9'),
        row('Teacher', c.bold(TEACHER.email) + c.gray(narrow ? '  ' : '   password  ') + c.bold(TEACHER.password)),
        row('Owner', c.bold(OWNER.email) + c.gray(narrow ? '    ' : '     password  ') + c.bold(OWNER.password)) ] },
      { title: 'Demo data', lines: [row('Data', dataNote || ''), row('AI', realAI ? 'real AI (key found in .dev.vars)' : 'built-in sample questions, no keys needed')] },
      { title: view === 'log' ? 'Server log' : 'Live activity', lines: feed },
      { lines: [c.gray(`running ${clock}   ·   ${requests} requests   ·   port ${PORT}`), '', c.bold('[O]') + ' open   ' + c.bold('[L]') + ' ' + (view === 'log' ? 'activity' : 'server log') + '   ' + c.bold('[R]') + ' reset data   ' + c.bold('[Q]') + ' quit'] },
    ], w));
    if (note) out.push('', '  ' + note);
  }
  screen.draw(out);
}

// ---------- the demo data ----------
class Client {
  cookie = '';
  async call(method, path, data, form) {
    const h = { 'x-tibeb': '1', cookie: this.cookie };
    let body; if (form) body = form; else if (data !== undefined) { h['content-type'] = 'application/json'; body = JSON.stringify(data); }
    const r = await fetch(BASE + path, { method, headers: h, body });
    const sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
    return { s: r.status, j: await r.json().catch(() => ({})) };
  }
}
const need = (r, what) => { if (r.s !== 200) throw new Error(`${what} failed (${r.s} ${JSON.stringify(r.j.error || r.j)})`); return r.j; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function play(st, lid, skill) {
  const learned = {};
  for (let round = 0; round < (skill > 0.7 ? 3 : 2); round++) {
    const g = (await st.call('GET', `/api/topics/${lid}/practice?set=a`)).j;
    if (!g.questions || !g.questions.length) break;
    for (const q of g.questions) {
      let idx = Math.floor(Math.random() * q.options.length);
      if (q.text in learned && Math.random() < skill) idx = q.options.indexOf(learned[q.text]);
      const r = (await st.call('POST', '/api/practice/check', { questionId: q.id, choice: idx })).j;
      if (typeof r.answer === 'number') learned[q.text] = q.options[r.answer];
    }
    await st.call('POST', `/api/topics/${lid}/finish`, { answers: [{ questionId: g.questions[0].id }] });
  }
}

async function seed(report) {
  const units = 2 + LESSONS.length + STUDENTS.length; let done = 0;
  const tick = text => report(++done / units, text);
  const teacher = new Client();
  let have = [];
  report(0, 'signing in');
  if ((await teacher.call('POST', '/api/auth/login', TEACHER)).s === 200) {
    have = (await teacher.call('GET', '/api/lessons')).j.map(l => l.title);
    done += 2;
  } else {
    const owner = new Client();
    need(await owner.call('POST', '/api/auth/login', OWNER), 'owner sign-in'); tick('owner signed in');
    const inv = need(await owner.call('POST', '/api/owner/invites'), 'teacher invite');
    need(await teacher.call('POST', '/api/auth/teacher/signup', { token: inv.token, ...TEACHER }), 'teacher sign-up');
    need(await teacher.call('PATCH', '/api/me/teacher-profile', { first: 'Demo', last: 'Teacher', gender: 'Female', groups: { '9': { subjects: LESSONS.map(l => ({ k: l.subject })), sections: ['A', 'B'] } } }), 'teacher profile');
    tick('teacher account ready');
  }
  const ids = [];
  for (const les of LESSONS) {
    if (have.includes(les.title)) { done++; continue; }
    const f = new FormData();
    f.append('file', new Blob([readFileSync(join(root, 'demo-files', les.file))], { type: 'text/plain' }), les.file);
    f.append('meta', JSON.stringify({ group: '9', subject: les.subject, sections: ['A', 'B'], count: 15, title: les.title }));
    const made = need(await teacher.call('POST', '/api/lessons', undefined, f), 'uploading ' + les.title);
    let L = made;
    for (let i = 0; i < 120 && L.status === 'generating'; i++) {
      await sleep(600); L = (await teacher.call('GET', '/api/lessons/' + made.id)).j;
      const steps = Object.values((L.job && L.job.steps) || {});
      if (steps.length) report((done + steps.filter(s => s.state === 'done').length / steps.length) / units, `"${les.title}": writing questions`);
    }
    need(await teacher.call('POST', '/api/lessons/' + made.id + '/approve'), 'approving ' + les.title);
    need(await teacher.call('POST', '/api/lessons/' + made.id + '/publish'), 'publishing ' + les.title);
    ids.push(made.id); tick(`"${les.title}" is live`);
  }
  if (!ids.length) return 'Your demo lessons and students are ready (kept from last time).';
  for (const [i, [first, gender, section, skill]] of STUDENTS.entries()) {
    const st = new Client();
    need(await st.call('POST', '/api/guests', { firstName: first, lastName: 'Demo', gender, grade: 9, section }), 'demo student');
    for (const lid of ids.slice(0, (i % 3) + 1)) await play(st, lid, skill);
    tick(`${first} practised`);
  }
  return `${ids.length} lessons published  ·  ${STUDENTS.length} demo students with practice history`;
}

// ---------- start-up ----------
async function boot() {
  phase = 'boot'; events = []; rawLog = []; requests = 0;
  tasks = new Tasks(['Checking your computer', 'Building the local database', 'Starting the local server', 'Creating demo data']);
  const plain = (i, t) => { if (!isTTY) console.log(`  ✔ ${tasks.items[i].title}${t ? '  ' + t : ''}`); };
  tasks.start(0); PORT = await freePort(PORT); BASE = `http://127.0.0.1:${PORT}`;
  tasks.done(0, `Node ${process.versions.node}  ·  ${process.platform}  ·  port ${PORT}`); plain(0, '');
  tasks.start(1, 'applying migrations'); await migrateAsync(STATE); tasks.done(1, 'ready'); plain(1, '');
  tasks.start(2, 'starting the local runtime');
  srv = startServer({
    port: PORT, state: STATE, ip: args.has('--lan') ? '0.0.0.0' : '127.0.0.1',
    vars: { OWNER_EMAIL: OWNER.email, OWNER_PASSWORD: OWNER.password, ...(realAI ? {} : { AI_STUB: '1' }), ...(args.has('--lan') ? { DEMO_LAN_HOSTS: lanHosts() } : {}) },
    onLine: l => {
      const t = l.replace(/\x1b\[[0-9;]*m/g, '').trim(); if (!t) return;
      rawLog.push(t); if (rawLog.length > 80) rawLog.shift();
      const m = /\b(GET|POST|PATCH|PUT|DELETE)\s+(\/\S*)\s+(\d{3})\b.*?\((\d+)ms\)/.exec(t);
      if (m) { requests++; if (!/^\/(css|js|img|fonts)\//.test(m[2]) && !/\.(png|svg|ico|webp|woff2?|webmanifest|jpg)(\?|$)/.test(m[2])) events.push({ time: new Date().toTimeString().slice(0, 8), method: m[1], path: m[2], status: +m[3], ms: +m[4] }); if (events.length > 60) events.shift(); }
    },
  });
  srv.proc.on('exit', code => { if (!quitting) { screen.leave(); console.error('\n  The server stopped unexpectedly.\n' + srv.tail() + '\n'); process.exit(code || 1); } });
  await waitUp(BASE, srv); tasks.done(2, 'ready'); plain(2, '');
  tasks.start(3, 'starting');
  try { dataNote = await seed((p, t) => tasks.set(3, { p, note: t })); tasks.done(3, 'ready'); plain(3, dataNote); }
  catch (e) { dataNote = c.yellow('Demo data was not fully created: ' + e.message); tasks.done(3, 'partly'); }
  events = []; requests = 0; upAt = Date.now(); phase = 'dash';
}

async function quit() {
  if (quitting) return; quitting = true;
  if (isTTY && phase === 'dash') { note = c.yellow('Stopping the server...'); render(); }
  await stopServer(srv && srv.proc); screen.leave();
  console.log('\n  ' + gradient('Tibeb KSS') + ' demo stopped. Your demo data is kept.\n  Start it again with:  ' + c.bold('npm run demo') + c.gray('   (clean slate: npm run demo:reset)') + '\n');
  process.exit(0);
}
process.on('SIGINT', quit); process.on('SIGTERM', quit); process.on('SIGHUP', quit); process.on('exit', () => killNow(srv && srv.proc));

if (args.has('--reset')) rmSync(STATE, { recursive: true, force: true });
if (isTTY) { screen.enter(); setInterval(render, 90); process.stdout.on('resize', render); } else console.log('\n  Tibeb KSS demo: getting ready...');
if (isTTY && process.stdin.isTTY) {
  readline.emitKeypressEvents(process.stdin); process.stdin.setRawMode(true);
  process.stdin.on('keypress', async (_s, k) => {
    if (!k) return;
    if ((k.ctrl && k.name === 'c') || k.name === 'q') return quit();
    if (phase !== 'dash') return;
    if (k.name === 'o') { openBrowser(); note = c.green('Opening your browser...'); setTimeout(() => (note = ''), 2500); }
    else if (k.name === 'l') view = view === 'log' ? 'activity' : 'log';
    else if (k.name === 'r') {
      if (Date.now() - resetAsked < 4000) {
        resetAsked = 0; note = ''; quitting = true; await stopServer(srv.proc); quitting = false;
        rmSync(STATE, { recursive: true, force: true }); await boot();
      } else { resetAsked = Date.now(); note = c.yellow('This deletes all demo data. Press R again to confirm.'); setTimeout(() => { if (Date.now() - resetAsked >= 3900) note = ''; }, 4100); }
    }
  });
}
try { await boot(); } catch (e) { screen.leave(); console.error('\n  ' + e.message + '\n'); process.exit(1); }
if (!isTTY) {
  console.log(`\n  Tibeb KSS is running:  ${url()}\n  Student  no account needed: tap Continue as a guest, then pick Grade 9\n  Teacher  ${TEACHER.email}  ${TEACHER.password}\n  Owner    ${OWNER.email}  ${OWNER.password}\n  Stop     press Ctrl+C\n`);
}
if (!args.has('--no-open')) openBrowser();
