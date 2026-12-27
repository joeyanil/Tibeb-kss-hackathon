#!/usr/bin/env node
// Tibeb KSS installer. Downloads (or updates) the self-hosted demo, installs it, and starts it.
// Zero dependencies. Needs Node.js 22.12+.   Options: --dir <folder>  --reset  --no-open  --lan  --no-launch
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir, platform } from 'node:os';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

const REPO = process.env.TIBEB_REPO || 'joeyanil/Tibeb-kss-hackathon';
const BRANCH = process.env.TIBEB_BRANCH || 'main';
const API = process.env.TIBEB_API || 'https://api.github.com';
const RAW = process.env.TIBEB_RAW || 'https://raw.githubusercontent.com';
const TOKEN = process.env.TIBEB_TOKEN || '';
const args = process.argv.slice(2);
const di = args.indexOf('--dir');
const DIR = resolve((di >= 0 && args[di + 1]) || process.env.TIBEB_DIR || join(homedir(), 'tibeb-kss'));
const MANIFEST = join(DIR, '.tibeb-install.json');

// ---------- a little styling ----------
const tty = !!process.stdout.isTTY && process.env.TERM !== 'dumb';
const color = tty && !process.env.NO_COLOR;
const tc = /truecolor|24bit/i.test(process.env.COLORTERM || '') || !!process.env.WT_SESSION;
const sg = (n, s) => (color ? `\x1b[${n}m${s}\x1b[0m` : s);
const bold = s => sg('1', s), gray = s => sg('90', s), green = s => sg('32', s), red = s => sg('31', s), cyan = s => sg('36', s), yellow = s => sg('33', s);
const grad = text => !color ? text : [...text].map((ch, i, a) => {
  if (ch === ' ') return ch; const t = i / Math.max(1, a.length - 1);
  return tc ? `\x1b[38;2;${Math.round(56 + 83 * t)};${Math.round(189 - 97 * t)};${Math.round(248 - 2 * t)}m${ch}\x1b[0m` : sg(t < 0.5 ? '36' : '35', ch);
}).join('');
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const bar = (p, w = 22) => cyan('█'.repeat(Math.round(p * w))) + gray('░'.repeat(w - Math.round(p * w))) + ' ' + String(Math.round(p * 100)).padStart(3) + '%';
const dur = ms => (ms < 1000 ? ms + 'ms' : (ms / 1000).toFixed(1) + 's');
const mb = n => (n / 1048576).toFixed(1) + ' MB';

class Fail extends Error { constructor(msg, hint) { super(msg); this.hint = hint; } }

async function step(title, fn) {
  const t0 = Date.now(); let note = '', p = null, i = 0;
  const draw = () => tty && process.stdout.write(`\r\x1b[2K  ${cyan(SPIN[i++ % SPIN.length])} ${bold(title)}  ${p != null ? bar(p) + ' ' : ''}${gray(note)}`);
  const timer = tty ? setInterval(draw, 90) : null; draw();
  try {
    const r = await fn({ set: o => { if (o.note !== undefined) note = o.note; if (o.p !== undefined) p = o.p; } });
    clearInterval(timer);
    process.stdout.write(`${tty ? '\r\x1b[2K' : ''}  ${green('✔')} ${title}  ${gray((note ? note + '  ' : '') + dur(Date.now() - t0))}\n`);
    return r;
  } catch (e) { clearInterval(timer); process.stdout.write(`${tty ? '\r\x1b[2K' : ''}  ${red('✖')} ${title}\n`); throw e; }
}

// ---------- GitHub access ----------
const headers = () => ({ 'user-agent': 'tibeb-installer', accept: 'application/vnd.github+json', ...(TOKEN ? { authorization: 'Bearer ' + TOKEN } : {}) });
async function get(url) {
  let r; try { r = await fetch(url, { headers: headers() }); } catch (e) { throw new Fail('Could not reach the internet (' + (e.cause?.code || e.message) + ').', 'Check your connection, then run the command again.'); }
  if (r.status === 404 || r.status === 401) throw new Fail(`GitHub could not find the project (HTTP ${r.status}).`, 'The repository may still be private. Ask Joey for access, or try again after the deadline.');
  if (r.status === 403 || r.status === 429) throw new Fail('GitHub is limiting requests from this network (HTTP ' + r.status + ').', 'Wait a few minutes and run the command again.');
  if (!r.ok) throw new Fail('GitHub answered with HTTP ' + r.status + '.', 'Try again in a minute.');
  return r;
}
const gitBlobSha = buf => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
const localPath = repoPath => join(DIR, repoPath.replace(/^app\//, ''));
const wanted = p => p.startsWith('app/') || p === 'LICENSE';
const safe = p => !p.includes('..') && !p.startsWith('/');

async function pool(items, n, fn) {
  let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

function runNpm(cwd, ctx) {
  return new Promise((resolveP, reject) => {
    const lock = JSON.parse(readFileSync(join(cwd, 'package-lock.json'), 'utf8')).packages || {};
    const expected = Object.keys(lock).filter(k => /^node_modules\/(@[^/]+\/)?[^/]+$/.test(k)).length || 80;
    const count = () => { try { return readdirSync(join(cwd, 'node_modules')).reduce((n, d) => n + (d.startsWith('@') ? readdirSync(join(cwd, 'node_modules', d)).length : d.startsWith('.') ? 0 : 1), 0); } catch { return 0; } };
    const t = setInterval(() => { const c = count(); ctx.set({ p: Math.min(0.97, c / expected), note: `${c} of about ${expected} packages` }); }, 350);
    let err = '';
    const p = spawn('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', '--progress=false'], { cwd, shell: true, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, npm_config_update_notifier: 'false' } });
    p.stderr.on('data', d => (err += d));
    p.on('error', e => { clearInterval(t); reject(new Fail('Could not run npm: ' + e.message, 'Reinstall Node.js from https://nodejs.org (npm comes with it).')); });
    p.on('exit', code => { clearInterval(t); code === 0 ? resolveP() : reject(new Fail('npm could not install the packages.', err.trim().split('\n').slice(-6).join('\n'))); });
  });
}

async function main() {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`\n  Tibeb KSS installer\n\n  Options:\n    --dir <folder>   where to install (default: ${DIR})\n    --reset          start with fresh demo data\n    --no-open        do not open the browser\n    --lan            also allow phones on your Wi-Fi\n    --no-launch      install only\n`); return;
  }
  console.log('\n  ' + grad('╔╦╗╦╔╗ ╔═╗╔╗   ╦╔═╔═╗╔═╗') + '\n  ' + grad(' ║ ║╠╩╗║╣ ╠╩╗  ╠╩╗╚═╗╚═╗') + gray('    installer') + '\n  ' + grad(' ╩ ╩╚═╝╚═╝╚═╝  ╩ ╩╚═╝╚═╝') + '\n');

  await step('Checking your computer', async ctx => {
    const [major, minor] = process.versions.node.split('.').map(Number);
    if (major < 22 || (major === 22 && minor < 12)) throw new Fail(`Node.js 22.12 or newer is needed (you have ${process.versions.node}).`, 'Install the LTS version from https://nodejs.org and run this command again.');
    try { mkdirSync(DIR, { recursive: true }); writeFileSync(join(DIR, '.write-test'), 'x'); rmSync(join(DIR, '.write-test')); }
    catch (e) { throw new Fail('Cannot write to ' + DIR + '.', 'Pick another folder with  --dir <folder>.'); }
    ctx.set({ note: `Node ${process.versions.node}  ·  ${platform()}  ·  ${DIR}` });
  });

  const old = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
  const plan = await step('Finding the latest version', async ctx => {
    const r = await get(`${API}/repos/${REPO}/git/trees/${BRANCH}?recursive=1`);
    const j = await r.json();
    if (j.truncated) throw new Fail('The project is larger than expected.', 'Please contact Joey.');
    const files = j.tree.filter(t => t.type === 'blob' && wanted(t.path) && safe(t.path));
    if (!files.some(f => f.path === 'app/package.json')) throw new Fail('The app folder was not found in the project.', 'Please contact Joey.');
    ctx.set({ note: `version ${j.sha.slice(0, 7)}  ·  ${files.length} files` + (old ? (old.tree === j.sha ? '  ·  already up to date' : '  ·  update available') : '') });
    return { tree: j.sha, files };
  });

  const have = old ? old.files : {};
  const todo = plan.files.filter(f => have[f.path] !== f.sha || !existsSync(localPath(f.path)));
  const removed = Object.keys(have).filter(p => !plan.files.some(f => f.path === p));
  await step(todo.length ? (old ? 'Updating the app' : 'Downloading the app') : 'App files', async ctx => {
    if (!todo.length) { ctx.set({ note: 'nothing to download' }); return; }
    let done = 0, bytes = 0;
    await pool(todo, 10, async f => {
      const r = await get(`${RAW}/${REPO}/${BRANCH}/${f.path.split('/').map(encodeURIComponent).join('/')}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (gitBlobSha(buf) !== f.sha) throw new Fail('A downloaded file failed its checksum: ' + f.path, 'Run the command again. If it keeps happening, contact Joey.');
      const dest = localPath(f.path); mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, buf);
      done++; bytes += buf.length; ctx.set({ p: done / todo.length, note: `${done}/${todo.length} files  ·  ${mb(bytes)}` });
    });
    for (const p of removed) rmSync(localPath(p), { force: true });
    ctx.set({ p: null, note: `${todo.length} files  ·  ${mb(bytes)}  ·  checksums verified` });
  });
  writeFileSync(MANIFEST, JSON.stringify({ tree: plan.tree, files: Object.fromEntries(plan.files.map(f => [f.path, f.sha])) }));

  const lockChanged = !old || old.files['app/package-lock.json'] !== (plan.files.find(f => f.path === 'app/package-lock.json') || {}).sha;
  const needInstall = lockChanged || !existsSync(join(DIR, 'node_modules', 'wrangler'));
  await step(needInstall ? 'Installing dependencies' : 'Dependencies', async ctx => {
    if (!needInstall) { ctx.set({ note: 'already installed' }); return; }
    await runNpm(DIR, ctx); ctx.set({ p: null, note: 'done' });
  });

  if (args.includes('--no-launch')) { console.log(`\n  Installed in ${DIR}\n  Start it with:  cd "${DIR}" && npm run demo\n`); return; }
  console.log('\n  ' + green('Starting Tibeb KSS...') + gray('  (press Q inside the app to stop)\n'));
  await new Promise(res => setTimeout(res, 600));
  const pass = args.filter(a => ['--reset', '--no-open', '--lan'].includes(a));
  const child = spawn(process.execPath, ['scripts/demo.mjs', ...pass], { cwd: DIR, stdio: 'inherit' });
  process.on('SIGINT', () => {});
  child.on('exit', code => process.exit(code ?? 0));
}

main().catch(e => {
  console.error('\n  ' + red(bold(e instanceof Fail ? e.message : 'Something went wrong: ' + e.message)));
  if (e.hint) console.error('  ' + yellow(e.hint));
  console.error(gray('\n  Need help? Open an issue at https://github.com/' + REPO + '/issues\n'));
  process.exit(1);
});
