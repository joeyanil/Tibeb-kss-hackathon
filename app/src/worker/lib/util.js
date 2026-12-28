// Small helpers used everywhere. No business rules here.

export const now = () => Date.now();
export const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;

const enc = new TextEncoder();

export function rid(prefix = '') {            // short random id, safe in URLs
  const b = crypto.getRandomValues(new Uint8Array(9));
  return prefix + [...b].map(x => (x % 36).toString(36)).join('');
}
export function token(bytes = 32) {           // long random secret (cookies, links)
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function guestCode() {                  // TB-XXXXXX (no confusing letters)
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(6));
  return 'TB-' + [...b].map(x => A[x % A.length]).join('');
}
export async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export function shuffle(a) {                    // Fisher-Yates with crypto randomness
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function safeEqual(a, b) {
  a = String(a); b = String(b); if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0;
}

// ---- passwords: PBKDF2-SHA256, 100k rounds (the most Workers allows), random salt per user
export async function hashPassword(pw, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), c => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 }, key, 256);
  return { hash: btoa(String.fromCharCode(...new Uint8Array(bits))), salt: btoa(String.fromCharCode(...salt)) };
}

// ---- responses
export class HttpError extends Error {
  constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra || null; }
}
export const fail = (status, code, extra) => { throw new HttpError(status, code, extra); };
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}

// Explanations and hints speak straight to the student. Phrases that point at "the lesson" or "the notes" are removed.
const SRC = '(?:lesson|text|notes?|passage|file|document|material|reading|chapter|handout|source)';
export function direct(t) {
  let s = String(t == null ? '' : t).trim(); if (!s) return s;
  for (let i = 0; i < 3; i++) {
    s = s.replace(new RegExp('^(?:according to|based on|as (?:stated|said|mentioned|explained|described|shown) in|per|from|in)\\s+(?:the|this|your|our)\\s+' + SRC + '(?:\\s+provided)?\\s*,?\\s*', 'i'), '')
         .replace(new RegExp('^(?:the|this|your|our)\\s+' + SRC + '\\s+(?:states?|says?|mentions?|explains?|describes?|notes?|tells us|shows?|teaches|defines?|indicates?|highlights?|points out|covers?|talks about)\\s*(?:that\\s*)?[,:]?\\s*', 'i'), '');
  }
  s = s.replace(new RegExp(',?\\s*(?:as|according to)\\s+(?:stated |said |mentioned |explained |described )?(?:in )?(?:the|this|your|our)\\s+' + SRC + '\\b', 'gi'), '')
       .replace(new RegExp('\\b(?:the|this|your|our)\\s+' + SRC + '\\s+(?:states?|says?|mentions?|explains?|describes?)\\s+that\\s+', 'gi'), '');
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
// ---- input checks. Everything that comes from the browser passes through one of these.
export function str(v, { min = 0, max = 200, name = 'value' } = {}) {
  if (typeof v !== 'string') fail(400, 'bad_input', { field: name });
  v = v.trim();
  if (v.length < min || v.length > max) fail(400, 'bad_input', { field: name });
  return v;
}
export function int(v, { min = -1e9, max = 1e9, name = 'value' } = {}) {
  const n = typeof v === 'string' && /^-?\d+$/.test(v) ? parseInt(v, 10) : v;
  if (!Number.isInteger(n) || n < min || n > max) fail(400, 'bad_input', { field: name });
  return n;
}
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
export function email(v) {
  v = str(v, { min: 5, max: 254, name: 'email' }).toLowerCase();
  if (!EMAIL_RE.test(v)) fail(400, 'bad_email');
  return v;
}
const COMMON = new Set(['password','password1','password123','12345678','123456789','1234567890','qwertyui','qwerty123','11111111','iloveyou','abc12345','admin123','welcome1','letmein1','tibeb123','tibebkss','kilinto1','kilinto123']);
export function password(v) {
  if (typeof v !== 'string' || v.length < 8 || v.length > 200) fail(400, 'weak_password');
  if (COMMON.has(v.toLowerCase()) || /^(.)\1+$/.test(v)) fail(400, 'weak_password');
  return v;
}
export async function body(req) {
  const ct = req.headers.get('content-type') || '';
  if (!ct.includes('application/json')) fail(415, 'json_required');
  try { const t = await req.text(); if (t.length > 200_000) fail(413, 'too_big'); return JSON.parse(t || '{}'); }
  catch (e) { if (e instanceof HttpError) throw e; fail(400, 'bad_json'); }
}

// ---- rate limits in D1. wait(): "once every N seconds". Used for reset mails, uploads, AI chat.
// Every limit below checks AND counts in one database statement, so many requests arriving together cannot all slip past it.
// "Once every ms": returns 0 and starts the wait, or returns the seconds still to wait.
export async function claim(db, key, ms) {
  const t = now(), w = await db.prepare('INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?1, 0, 0, ?2) ON CONFLICT(k) DO UPDATE SET at = ?2 WHERE ?2 - at >= ?3').bind(key, t, ms).run();
  if (w.meta.changes > 0) return 0;
  const r = await db.prepare('SELECT at FROM rate_limits WHERE k = ?').bind(key).first();
  return Math.max(1, Math.ceil((ms - (t - (r ? r.at : t))) / 1000));
}
export async function lockLeft(db, key) {
  const r = await db.prepare('SELECT locked_until FROM rate_limits WHERE k = ?').bind(key).first();
  return r && r.locked_until > now() ? Math.ceil((r.locked_until - now()) / 1000) : 0;
}
// Tries in a row: the 5th locks for 1 minute, and every try after that doubles the lock (up to 15 minutes).
// The try is counted BEFORE the answer is checked; returns false when locked. A right answer (clearMiss) starts it over.
// The count is NOT reset when the lock starts, so a patient attacker cannot stay at 5 tries a minute.
export async function countTry(db, key, max = 5, lockMs = MIN) {
  const r = await db.prepare(`INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?1, 1, CASE WHEN ?2 <= 1 THEN ?3 + ?4 ELSE 0 END, ?3)
    ON CONFLICT(k) DO UPDATE SET n = n + 1, at = ?3, locked_until = CASE WHEN n + 1 >= ?2 THEN ?3 + MIN(?5, ?4 * (1 << MIN(10, n + 1 - ?2))) ELSE 0 END
    WHERE locked_until <= ?3`).bind(key, max, now(), lockMs, 15 * MIN).run();
  return r.meta.changes > 0;
}
export async function clearMiss(db, key) { await db.prepare('DELETE FROM rate_limits WHERE k = ?').bind(key).run(); }
export async function clearMissPrefix(db, prefix) { await db.prepare('DELETE FROM rate_limits WHERE substr(k, 1, ?) = ?').bind(prefix.length, prefix).run(); }
// A fixed window counter: allow() returns false when more than `max` calls were made in `windowMs`.
export async function allow(db, key, max, windowMs) {
  const r = await db.prepare(`INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?1, 1, 0, ?2)
    ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ?2 - at > ?3 THEN 1 ELSE n + 1 END, at = CASE WHEN ?2 - at > ?3 THEN ?2 ELSE at END
    WHERE ?2 - at > ?3 OR n < ?4`).bind(key, now(), windowMs, max).run();
  return r.meta.changes > 0;
}
// A lock for one job at a time. takeLock returns a stamp (0 = someone else has it); freeLock only removes the lock if it is still ours,
// so a slow run cannot remove the lock of the run that came after it.
export async function takeLock(db, key, ms) {
  const t = now(), until = t + ms;
  const r = await db.prepare('INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?1, 0, ?2, ?3) ON CONFLICT(k) DO UPDATE SET locked_until = ?2, at = ?3 WHERE locked_until < ?3').bind(key, until, t).run();
  return r.meta.changes > 0 ? until : 0;
}
export const freeLock = (db, key, stamp) => db.prepare('DELETE FROM rate_limits WHERE k = ? AND locked_until = ?').bind(key, stamp).run();
