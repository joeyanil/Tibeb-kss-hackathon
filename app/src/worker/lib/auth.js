// Sessions. The browser holds a random cookie. The database holds only its hash.
import { token, sha256, now, DAY, fail } from './util.js';

const COOKIE = 'tb_session';

export function cookieOf(req) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]+)'));
  return m ? m[1] : null;
}
// Always Secure. Browsers still accept it on http://localhost for local work, and the site itself is HTTPS-only.
export function setCookie(value, maxAgeSec) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}; Secure`;
}
export const clearCookie = () => setCookie('', 0);

export async function startSession(env, userId, days = 30) {
  const t = token(32);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(t), userId, now(), now() + days * DAY).run();
  return { value: t, maxAge: days * 86400 };
}
export async function endSession(env, req) {
  const t = cookieOf(req); if (t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(t)).run();
}
// returns the user row or null
export async function currentUser(env, req) {
  const t = cookieOf(req); if (!t) return null;
  const h = await sha256(t);
  const row = await env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').bind(h, now()).first();
  if (!row) return null;
  if (!row.last_seen || now() - row.last_seen > 10 * 60_000) await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now(), row.id).run();
  return row;
}
export async function requireUser(env, req, roles) {
  const u = await currentUser(env, req);
  if (!u) fail(401, 'signed_out');
  if (roles && !roles.includes(u.role)) fail(403, 'forbidden');
  return u;
}
// A teacher cannot use teacher pages until the email is confirmed (Google emails count as confirmed).
export function requireVerified(u) { if (u.role !== 'student' && !u.email_verified) fail(403, 'unverified'); }
