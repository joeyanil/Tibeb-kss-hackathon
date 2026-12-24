// Tibeb^KSS API. The website itself is served from /public by Cloudflare. Everything under /api comes here.
import { HttpError, json, now, rid, hashPassword, allow, MIN } from './lib/util.js';
import { advanceStuck } from './ai/pipeline.js';
import * as auth from './routes/auth.js';
import * as owner from './routes/owner.js';
import * as lessons from './routes/lessons.js';
import * as student from './routes/student.js';
import * as tests from './routes/tests.js';
import * as insights from './routes/insights.js';
import * as assistant from './routes/assistant.js';

const table = [auth, owner, lessons, student, tests, insights, assistant].flatMap(m => m.routes).map(([method, path, fn]) => ({
  method, fn, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$')
}));

let ownerChecked = false;
async function ensureOwner(env) {                       // the first start makes the owner from two secrets
  if (ownerChecked || !env.OWNER_EMAIL || !env.OWNER_PASSWORD) return;
  const has = await env.DB.prepare('SELECT 1 FROM users WHERE role = \'owner\'').first();
  if (!has) {
    const h = await hashPassword(env.OWNER_PASSWORD);
    await env.DB.prepare('INSERT INTO users (id, role, email, email_verified, provider, pass_hash, pass_salt, first_name, created_at) VALUES (?, \'owner\', ?, 1, \'password\', ?, ?, \'Owner\', ?)')
      .bind(rid('u'), env.OWNER_EMAIL.toLowerCase(), h.hash, h.salt, now()).run();
  }
  ownerChecked = true;
}

const SAFE = new Set(['GET', 'HEAD']);
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
// `npm run demo -- --lan` lets phones on the same Wi-Fi open the demo by the computer's address, over plain http.
// Only the demo script sets DEMO_LAN_HOSTS, so a deployed site never takes this path.
const isLanDemo = (env, url) => url.protocol === 'http:' && String(env.DEMO_LAN_HOSTS || '').split(',').includes(url.hostname);
// Browsers drop Secure cookies on plain http, and upgrade-insecure-requests would send the CSS and scripts to https.
function forLanDemo(res) {
  const r = new Response(res.body, res);
  const cookie = r.headers.get('set-cookie'); if (cookie) r.headers.set('set-cookie', cookie.replace(/;\s*Secure/i, ''));
  const csp = r.headers.get('content-security-policy'); if (csp) r.headers.set('content-security-policy', csp.replace(/;\s*upgrade-insecure-requests/i, ''));
  return r;
}
function sameSiteOk(req) {                               // a form on another website must not be able to act for a signed-in user
  if (SAFE.has(req.method)) return true;
  if (req.headers.get('x-tibeb') !== '1') return false;
  const sf = req.headers.get('sec-fetch-site'); if (sf && sf !== 'same-origin' && sf !== 'none') return false;
  const o = req.headers.get('origin'); if (o === null) return true;
  try { return new URL(o).host === new URL(req.url).host; } catch (e) { return false; }   // "null", broken or doubled Origin headers: refuse, never crash
}

const HARD = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'same-origin',
  'cross-origin-opener-policy': 'same-origin-allow-popups', 'strict-transport-security': 'max-age=63072000; includeSubDomains', 'x-permitted-cross-domain-policies': 'none',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", 'cache-control': 'no-store' };
function hardened(res) { const r = new Response(res.body, res); for (const k in HARD) r.headers.set(k, HARD[k]); return r; }

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // The site is HTTPS only. Plain http is sent to https (pages) or refused (API calls), except on the developer's own computer.
    const lanDemo = isLanDemo(env, url);
    if (url.protocol !== 'https:' && !LOCAL.has(url.hostname) && !lanDemo) {
      if (SAFE.has(req.method) && !url.pathname.startsWith('/api/')) return Response.redirect('https://' + url.host + url.pathname + url.search, 308);
      return hardened(json({ error: { code: 'https_required' } }, 426));
    }
    const res = url.pathname.startsWith('/api/') ? hardened(await api(req, env, ctx, url)) : await env.ASSETS.fetch(req);
    return lanDemo ? forLanDemo(res) : res;
  },
  async scheduled(event, env, ctx) { return cron(event, env, ctx); }
};
async function api(req, env, ctx, url) {
    try {
      if (!sameSiteOk(req)) throw new HttpError(403, 'bad_origin');
      // sign-in, sign-up, reset and invite calls: at most 150 per 10 minutes from one address (a whole school can share one)
      if (req.method === 'POST' && (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/guests')) && !(await allow(env.DB, 'auth:' + (req.headers.get('cf-connecting-ip') || 'local'), 150, 10 * MIN))) throw new HttpError(429, 'slow_down');
      await ensureOwner(env);
      const route = table.find(r => r.method === req.method && r.re.test(url.pathname));
      if (!route) throw new HttpError(404, 'not_found');
      const params = route.re.exec(url.pathname).groups || {};
      return await route.fn({ env, req, params, ctx, url });
    } catch (e) {
      if (e instanceof HttpError) return json({ error: { code: e.code, ...(e.extra || {}) } }, e.status);
      console.error('API error', req.method, url.pathname, e && e.stack || e);
      return json({ error: { code: 'server_error' } }, 500);
    }
}
// every minute: move on AI jobs that nobody is watching, and clean old rows
function cron(event, env, ctx) {
    ctx.waitUntil((async () => {
      await advanceStuck(env);
      await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()).run();
      await env.DB.prepare('DELETE FROM auth_tokens WHERE expires_at < ?').bind(now()).run();
      await env.DB.prepare('DELETE FROM served WHERE at < ?').bind(now() - 86_400_000).run();
      await env.DB.prepare('DELETE FROM rate_limits WHERE at < ? AND locked_until < ?').bind(now() - 86_400_000, now()).run();
    })());
}
