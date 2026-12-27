// Helpers shared by the demo and test scripts. Plain Node: works on Windows, macOS and Linux.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const wranglerBin = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', FORCE_COLOR: '0' };

export function die(msg) { console.error('\n  ' + msg + '\n'); process.exit(1); }

export function preflight() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12)) die(`Node.js 22.12 or newer is needed (you have ${process.versions.node}). Get it at https://nodejs.org`);
  if (!existsSync(wranglerBin)) die('The dependencies are not installed yet. Run:  npm install');
}

// Creates the local database (a file on your disk) from migrations/*.sql
export function migrate(state) {
  const r = spawnSync(process.execPath,
    [wranglerBin, 'd1', 'migrations', 'apply', 'tibeb-kss', '--local', '-c', 'wrangler.demo.jsonc', '--persist-to', state],
    { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (r.status !== 0) die('Could not create the local database.\n' + (r.stdout + r.stderr).split('\n').slice(-15).join('\n'));
}

// Starts the app (website + API) on this computer
export function startServer({ port, state, vars, ip = '127.0.0.1', onLine }) {
  const a = [wranglerBin, 'dev', '-c', 'wrangler.demo.jsonc', '--port', String(port), '--ip', ip, '--persist-to', state];
  for (const [k, v] of Object.entries(vars)) a.push('--var', `${k}:${v}`);
  const proc = spawn(process.execPath, a, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', windowsHide: true });
  const log = [];
  let rest = '';
  const keep = d => {
    const t = String(d); log.push(t); if (log.length > 300) log.shift();
    if (onLine) { const parts = (rest + t).split('\n'); rest = parts.pop(); parts.forEach(l => onLine(l)); }
  };
  proc.stdout.on('data', keep); proc.stderr.on('data', keep);
  return { proc, tail: () => log.join('').split('\n').slice(-20).join('\n') };
}

export async function waitUp(base, srv, ms = 150000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (srv.proc.exitCode !== null) die('The local server stopped.\n' + srv.tail());
    try { const r = await fetch(base + '/api/config'); if (r.ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 800));
  }
  die('The local server did not start in time.\n' + srv.tail());
}

// Same as migrate(), but does not block the terminal animation
export function migrateAsync(state) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [wranglerBin, 'd1', 'migrations', 'apply', 'tibeb-kss', '--local', '-c', 'wrangler.demo.jsonc', '--persist-to', state],
      { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = ''; p.stdout.on('data', d => (text += d)); p.stderr.on('data', d => (text += d));
    p.on('exit', code => (code === 0 ? resolve() : reject(new Error('Could not create the local database.\n' + text.split('\n').slice(-12).join('\n')))));
  });
}

// Stops the server and everything it started, and waits until it is really gone (also on Windows)
function signalTree(proc, sig) {
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-proc.pid, sig);
  } catch { /* already gone */ }
}
export async function stopServer(proc) {
  if (!proc || proc.pid == null) return;
  const gone = () => proc.exitCode !== null || proc.signalCode !== null;
  if (!gone()) signalTree(proc, 'SIGTERM');
  const t0 = Date.now();
  while (!gone() && Date.now() - t0 < 4000) await new Promise(r => setTimeout(r, 80));
  signalTree(proc, 'SIGKILL'); // anything left in the group (workerd, esbuild)
}
// Last resort, synchronous: used when this process is exiting
export function killNow(proc) { if (proc && proc.pid != null) signalTree(proc, 'SIGKILL'); }
