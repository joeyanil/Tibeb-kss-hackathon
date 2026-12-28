import { aiStatus } from '../ai/providers.js';
import { HttpError, fail, json, body, str, int, email as vEmail, password as vPass, now, MIN, HOUR, DAY, rid, token, guestCode, sha256,
  hashPassword, safeEqual, claim, lockLeft, countTry, clearMiss, clearMissPrefix, allow } from '../lib/util.js';
import { startSession, endSession, setCookie, clearCookie, requireUser, currentUser } from '../lib/auth.js';
import { meView } from '../lib/people.js';
import { sendMail, mailOn, emailLogo } from '../lib/mail.js';
import { codeEmail, linkEmail } from '../lib/mailtpl.js';
import { GRADES, STREAM_KEYS, SECTIONS, validateTeacherGroups } from '../lib/school.js';

import { KINDS } from '../ai/assistant.js';
const KIND_KEYS = Object.keys(KINDS);
const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA==';
const ip = req => req.headers.get('cf-connecting-ip') || 'local';

async function withSession(env, req, user, data, days = 30) {
  const s = await startSession(env, user.id, days);
  const me = data || await meView(env, user);
  return json(me, 200, { 'set-cookie': setCookie(s.value, s.maxAge) });
}
// "sign out everywhere": every session of this account ends. The caller then starts one fresh session for the browser in use.
const revokeAll = (env, userId) => env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId);
const link = (req, path) => new URL(req.url).origin + '/' + path;

async function makeToken(env, userId, kind, ms) {
  await env.DB.prepare('DELETE FROM auth_tokens WHERE user_id = ? AND kind = ?').bind(userId, kind).run();   // a new link cancels the older ones
  const t = token(24);
  await env.DB.prepare('INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(t), userId, kind, now() + ms).run();
  return t;
}
async function useToken(env, t, kind, consume) {
  const h = await sha256(String(t || ''));
  const r = await env.DB.prepare('SELECT * FROM auth_tokens WHERE token_hash = ? AND kind = ? AND expires_at > ?').bind(h, kind, now()).first();
  if (!r) fail(410, 'expired');
  if (consume) await env.DB.prepare('DELETE FROM auth_tokens WHERE token_hash = ?').bind(h).run();
  return r;
}
// a new password must differ from the current one and from the last 3 before it
async function passwordNotUsed(env, userId, cur, pw) {
  const olds = [cur, ...(await env.DB.prepare('SELECT pass_hash, pass_salt FROM password_history WHERE user_id = ? ORDER BY id DESC LIMIT 3').bind(userId).all()).results];
  for (const o of olds) if (o && o.pass_hash && o.pass_salt && safeEqual((await hashPassword(pw, o.pass_salt)).hash, o.pass_hash)) fail(400, 'password_reused');
}
async function passwordRemember(env, userId, cur) {
  if (cur && cur.pass_hash) await env.DB.prepare('INSERT INTO password_history (user_id, pass_hash, pass_salt, at) VALUES (?, ?, ?, ?)').bind(userId, cur.pass_hash, cur.pass_salt, now()).run();
}
async function sendVerify(env, req, u) {
  if (!mailOn(env)) return;
  const t = await makeToken(env, u.id, 'verify', DAY);
  await sendMail(env, { to: u.email, ...linkEmail(env, new URL(req.url).origin, { logo: await emailLogo(env, new URL(req.url).origin), kind: 'verify', url: link(req, 'confirm/' + t), name: u.first_name, role: u.role }) });
}


// ---- 6-digit email codes (sign-up and password reset from the chat)
const codeNew = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
const codeHash = (e, c) => sha256('code:' + e + ':' + c);
// At most 4 code emails per address per day until the code is used. After that nothing is sent and nothing is shown:
// the page behaves as before, and the last code that was sent keeps working.
async function codeQuota(env, email) {
  const t = now(), r = await env.DB.prepare(`INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?1, 1, ?3, ?2)
    ON CONFLICT(k) DO UPDATE SET n = CASE WHEN locked_until > ?2 THEN n + 1 ELSE 1 END, locked_until = CASE WHEN locked_until > ?2 THEN locked_until ELSE ?3 END, at = CASE WHEN locked_until > ?2 THEN at ELSE ?2 END
    WHERE locked_until <= ?2 OR n < 4`).bind('codemail:' + email, t, t + DAY).run();
  return r.meta.changes > 0;
}
async function sendCode(env, req, email, purpose, extra = {}) {
  if (!(await codeQuota(env, email))) return undefined;
  const code = codeNew();
  await env.DB.prepare('INSERT INTO email_codes (email, purpose, code_hash, pass_hash, pass_salt, tries, expires_at) VALUES (?, ?, ?, ?, ?, 0, ?) ON CONFLICT(email, purpose) DO UPDATE SET code_hash = excluded.code_hash, pass_hash = excluded.pass_hash, pass_salt = excluded.pass_salt, tries = 0, expires_at = excluded.expires_at')
    .bind(email, purpose, await codeHash(email, code), extra.hash || null, extra.salt || null, now() + DAY).run();
  await sendMail(env, { to: email, ...codeEmail(env, new URL(req.url).origin, { logo: await emailLogo(env, new URL(req.url).origin), kind: purpose, code, name: extra.name, role: extra.role }) });
  return env.MAIL_STUB === '1' ? code : undefined;                // local tests only (the variable is never set on the live site)
}
async function checkCode(env, email, purpose, given) {
  const r = await env.DB.prepare('SELECT * FROM email_codes WHERE email = ? AND purpose = ?').bind(email, purpose).first();
  if (!r || r.expires_at < now()) fail(410, 'expired');
  // the guess is counted before it is compared: at most 5 are ever compared, even if they all arrive together
  const counted = await env.DB.prepare('UPDATE email_codes SET tries = tries + 1 WHERE email = ? AND purpose = ? AND tries < 5').bind(email, purpose).run();
  if (!counted.meta.changes) { await env.DB.prepare('DELETE FROM email_codes WHERE email = ? AND purpose = ?').bind(email, purpose).run(); fail(429, 'too_many'); }
  if (!safeEqual(await codeHash(email, String(given || '').replace(/\D/g, '').slice(0, 6)), r.code_hash)) fail(400, 'bad_code');
  const used = await env.DB.prepare('DELETE FROM email_codes WHERE email = ? AND purpose = ? AND code_hash = ?').bind(email, purpose, r.code_hash).run();
  if (!used.meta.changes) fail(410, 'expired');                   // another request used this code a moment earlier
  await clearMiss(env.DB, 'codemail:' + email);
  return r;
}
const newStudent = async (env, e, hash, salt) => {
  const id = rid('u');
  await env.DB.prepare('INSERT INTO users (id, role, email, email_verified, provider, pass_hash, pass_salt, guest_code, created_at, last_seen) VALUES (?, \'student\', ?, 1, \'password\', ?, ?, ?, ?, ?)').bind(id, e, hash, salt, guestCode(), now(), now()).run();
  return env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
};

export function studentFields(b) {
  const grade = int(b.grade, { min: 9, max: 12, name: 'grade' });
  const section = str(b.section, { min: 1, max: 1, name: 'section' }).toUpperCase();
  if (!SECTIONS.includes(section)) fail(400, 'bad_input', { field: 'section' });
  const stream = grade >= 11 ? str(b.stream || '', { max: 20, name: 'stream' }) : '';
  if (grade >= 11 && !STREAM_KEYS.includes(stream)) fail(400, 'bad_input', { field: 'stream' });
  const gender = ['Female', 'Male'].includes(b.gender) ? b.gender : fail(400, 'bad_input', { field: 'gender' });
  return { first: str(b.firstName, { min: 1, max: 40, name: 'firstName' }), last: str(b.lastName || '', { max: 40, name: 'lastName' }), gender, grade, stream, section,
    avatar: b.avatar ? str(b.avatar, { max: 20, name: 'avatar' }) : null };
}

export const routes = [
  ['GET', '/api/me', async ({ env, req }) => json(await meView(env, await currentUser(env, req)))],

  ['GET', '/api/config', async ({ env }) => json({ school: { name: env.SCHOOL_NAME, short: env.SCHOOL_SHORT }, grades: GRADES, googleClientId: env.GOOGLE_CLIENT_ID || null, mail: mailOn(env) || env.MAIL_STUB === '1', ai: (a => ({ ready: a.ready, main: a.main }))(aiStatus(env)) })],

  // ---- a student starts as a guest: the server makes the record and the TB- code
  ['POST', '/api/guests', async ({ env, req }) => {
    const b = await body(req), f = studentFields(b), u = await currentUser(env, req);
    if (u && u.role === 'student') {                         // already a student on this phone: update the profile
      await env.DB.prepare('UPDATE users SET first_name=?, last_name=?, gender=?, grade=?, stream=?, section=?, avatar=? WHERE id=?')
        .bind(f.first, f.last, f.gender, f.grade, f.stream || null, f.section, f.avatar, u.id).run();
      return json({ guestId: u.guest_code });
    }
    if (!(await allow(env.DB, 'guest:' + ip(req), 300, HOUR))) fail(429, 'slow_down');
    const id = rid('u'), code = guestCode();
    await env.DB.prepare('INSERT INTO users (id, role, provider, guest_code, first_name, last_name, gender, grade, stream, section, avatar, created_at, last_seen) VALUES (?, \'student\', \'guest\', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, code, f.first, f.last, f.gender, f.grade, f.stream || null, f.section, f.avatar, now(), now()).run();
    const s = await startSession(env, id, 365), resume = token(24);
    await env.DB.prepare('UPDATE users SET resume_hash = ? WHERE id = ?').bind(await sha256(resume), id).run();
    return json({ guestId: code, resume }, 200, { 'set-cookie': setCookie(s.value, s.maxAge) });
  }],

  // the same phone comes back as a guest: the secret it kept proves it is the same student
  ['POST', '/api/guests/resume', async ({ env, req }) => {
    const b = await body(req), code = str(b.code, { min: 4, max: 12, name: 'code' }), sec = str(b.resume, { min: 10, max: 80, name: 'resume' });
    const u = await env.DB.prepare('SELECT * FROM users WHERE guest_code = ? AND provider = \'guest\' AND resume_hash IS NOT NULL').bind(code).first();
    if (!u || !safeEqual(await sha256(sec), u.resume_hash)) fail(404, 'gone');
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now(), u.id).run();
    return withSession(env, req, u, undefined, 365);
  }],

  ['PATCH', '/api/me/profile', async ({ env, req }) => {
    const u = await requireUser(env, req, ['student']), f = studentFields(await body(req));
    await env.DB.prepare('UPDATE users SET first_name=?, last_name=?, gender=?, grade=?, stream=?, section=?, avatar=? WHERE id=?')
      .bind(f.first, f.last, f.gender, f.grade, f.stream || null, f.section, f.avatar || u.avatar, u.id).run();
    return json({ ok: true });
  }],

  // ---- make this guest a full account (keeps all progress: it is the same record)
  ['POST', '/api/auth/signup', async ({ env, req }) => {
    const b = await body(req), e = vEmail(b.email), pw = vPass(b.password);
    const u = await requireUser(env, req, ['student']);
    if (u.provider !== 'guest') fail(409, 'already_account');
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(e).first()) {
      // "this address is taken" is useful to the student but also tells a stranger who has an account: only a few of those answers per address per hour
      if (!(await allow(env.DB, 'sux:' + ip(req), 10, HOUR))) fail(429, 'slow_down');
      fail(409, 'exists');
    }
    const h = await hashPassword(pw), auto = !mailOn(env);
    await env.DB.prepare('UPDATE users SET email=?, pass_hash=?, pass_salt=?, provider=\'password\', email_verified=? WHERE id=?').bind(e, h.hash, h.salt, auto ? 1 : 0, u.id).run();
    const nu = { ...u, email: e }; await sendVerify(env, req, nu);
    return json(await meView(env, await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first()));
  }],

  ['POST', '/api/auth/login', async ({ env, req }) => {
    // The lock belongs to (this email, this address). Somebody far away typing wrong passwords for a teacher's email cannot lock the teacher out.
    // A second, looser counter per address slows down someone trying many different emails.
    const b = await body(req), e = vEmail(b.email), key = 'login:' + e + ':' + ip(req), ipKey = 'loginip:' + ip(req);
    const left = Math.max(await lockLeft(env.DB, key), await lockLeft(env.DB, ipKey)); if (left) fail(429, 'locked', { wait: left });
    if (!(await countTry(env.DB, key)) || !(await countTry(env.DB, ipKey, 60, 5 * MIN))) fail(429, 'locked', { wait: Math.max(1, await lockLeft(env.DB, key), await lockLeft(env.DB, ipKey)) });
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(e).first();
    // the same work is done whether or not the email exists, so the time taken tells nothing
    const given = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
    const calc = (await hashPassword(given, u && u.pass_salt ? u.pass_salt : DUMMY_SALT)).hash;
    const ok = u && u.pass_hash && safeEqual(calc, u.pass_hash);
    // unknown email, Google-only account and wrong password all look the same from outside (same answer, same work, same time)
    if (!ok) fail(401, 'bad');
    await clearMiss(env.DB, key); await clearMiss(env.DB, ipKey);
    return withSession(env, req, u);
  }],

  ['POST', '/api/auth/logout', async ({ env, req }) => { await endSession(env, req); return json({ ok: true }, 200, { 'set-cookie': clearCookie() }); }],

  // ---- Google. The browser sends the Google ID token. We check it with Google.
  ['POST', '/api/auth/google', async ({ env, req }) => {
    const b = await body(req), g = await googleUser(env, b.credential);
    let u = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ? OR email = ?').bind(g.sub, g.email).first();
    if (u && u.role !== 'student') fail(403, 'forbidden');
    let isNew = false;
    if (!u) {
      isNew = true;
      const cur = await currentUser(env, req);
      if (cur && cur.role === 'student' && cur.provider === 'guest') {                       // the guest becomes a Google account
        await env.DB.prepare('UPDATE users SET email=?, google_sub=?, provider=\'google\', email_verified=1 WHERE id=?').bind(g.email, g.sub, cur.id).run();
        u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(cur.id).first();
      } else {
        const id = rid('u');
        await env.DB.prepare('INSERT INTO users (id, role, email, email_verified, provider, google_sub, guest_code, created_at, last_seen) VALUES (?, \'student\', ?, 1, \'google\', ?, ?, ?, ?)').bind(id, g.email, g.sub, guestCode(), now(), now()).run();
        u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
      }
    } else if (!u.google_sub) {
      // Google proves who owns this email. If someone had already made a password account with it, that password is removed
      // (it may have been made by someone else), and every old sign-in is ended.
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET google_sub = ?, email_verified = 1, pass_hash = NULL, pass_salt = NULL, provider = \'google\' WHERE id = ?').bind(g.sub, u.id),
        env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id)
      ]);
    }
    // new = no name saved yet, so the app sends them to finish sign-up (the Google name is never used)
    const me = await meView(env, u);
    return withSession(env, req, u, { ...me, isNew: isNew || !u.first_name });
  }],

  // ---- email confirm
  ['POST', '/api/auth/verify', async ({ env, req }) => {
    const b = await body(req), t = await useToken(env, b.token, 'verify', true);
    await env.DB.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').bind(t.user_id).run();
    return json({ ok: true });
  }],
  ['POST', '/api/auth/verify/resend', async ({ env, req }) => {
    const u = await requireUser(env, req);
    if (!u.email || u.email_verified) return json({ ok: true });
    const left = await claim(env.DB, 'v:' + u.id, 45_000); if (left) fail(429, 'wait', { seconds: left }); await sendVerify(env, req, u); return json({ ok: true });
  }],

  // ---- forgot password: the same answer for everyone
  ['POST', '/api/auth/forgot', async ({ env, req }) => {
    const e = vEmail((await body(req)).email);
    const left = await claim(env.DB, 'r:' + e, 45_000); if (left) fail(429, 'wait', { seconds: left });
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(e).first();
    if (u && u.pass_hash && mailOn(env)) {
      const t = await makeToken(env, u.id, 'reset', DAY);
      await sendMail(env, { to: e, ...linkEmail(env, new URL(req.url).origin, { logo: await emailLogo(env, new URL(req.url).origin), kind: 'reset', url: link(req, 'reset/' + t), name: u.first_name, role: u.role }) });
    }
    return json({ ok: true });
  }],
  ['GET', '/api/auth/reset/:token', async ({ env, params }) => {
    const t = await useToken(env, params.token, 'reset', false);
    const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(t.user_id).first();
    return json({ email: u.email });
  }],
  ['POST', '/api/auth/reset', async ({ env, req }) => {
    const b = await body(req), pw = vPass(b.password), t = await useToken(env, b.token, 'reset', false);
    const who = await env.DB.prepare('SELECT email, pass_hash, pass_salt FROM users WHERE id = ?').bind(t.user_id).first();
    // the new password must be different from the current one and from the last 3 before it (the link stays usable after this refusal)
    await passwordNotUsed(env, t.user_id, who, pw);
    await useToken(env, b.token, 'reset', true);
    await passwordRemember(env, t.user_id, who);
    const h = await hashPassword(pw);
    await env.DB.prepare('UPDATE users SET pass_hash=?, pass_salt=?, email_verified=1 WHERE id=?').bind(h.hash, h.salt, t.user_id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(t.user_id).run();                // everyone is signed out
    await clearMissPrefix(env.DB, 'login:' + who.email + ':');
    return withSession(env, req, await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(t.user_id).first());
  }],


  // ---- a new student signs up with an email: password first, then a 6-digit code from the email. The account is only made once the code is right.
  ['POST', '/api/auth/join/start', async ({ env, req }) => {
    const b = await body(req), e = vEmail(b.email), pw = vPass(b.password);
    if (!(await allow(env.DB, 'join:' + ip(req), 12, HOUR))) fail(429, 'slow_down');
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(e).first()) fail(409, 'exists');
    const h = await hashPassword(pw);
    if (!mailOn(env) && env.MAIL_STUB !== '1') {                                  // email is off: no code can be sent, so the account is made at once (like the sign-up page)
      const u = await newStudent(env, e, h.hash, h.salt), me = await meView(env, u);
      return withSession(env, req, u, { ...me, isNew: true, done: true });
    }
    const left = await claim(env.DB, 'j:' + e, 45_000); if (left) fail(429, 'wait', { seconds: left });
    const dev = await sendCode(env, req, e, 'join', { hash: h.hash, salt: h.salt });
    return json({ sent: true, ...(dev ? { devCode: dev } : {}) });
  }],
  ['POST', '/api/auth/join/resend', async ({ env, req }) => {
    const e = vEmail((await body(req)).email);
    if (!(await allow(env.DB, 'join:' + ip(req), 12, HOUR))) fail(429, 'slow_down');
    const r = await env.DB.prepare('SELECT pass_hash, pass_salt FROM email_codes WHERE email = ? AND purpose = \'join\'').bind(e).first();
    if (!r) fail(410, 'expired');
    const left = await claim(env.DB, 'j:' + e, 45_000); if (left) fail(429, 'wait', { seconds: left });
    const dev = await sendCode(env, req, e, 'join', { hash: r.pass_hash, salt: r.pass_salt });
    return json({ sent: true, ...(dev ? { devCode: dev } : {}) });
  }],
  ['POST', '/api/auth/join/verify', async ({ env, req }) => {
    const b = await body(req), e = vEmail(b.email);
    if (!(await allow(env.DB, 'joinv:' + ip(req), 40, HOUR))) fail(429, 'slow_down');
    const r = await checkCode(env, e, 'join', b.code);
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(e).first()) fail(409, 'exists');
    const u = await newStudent(env, e, r.pass_hash, r.pass_salt), me = await meView(env, u);
    return withSession(env, req, u, { ...me, isNew: true });
  }],

  ['POST', '/api/auth/password', async ({ env, req }) => {
    const u = await requireUser(env, req), b = await body(req), nw = vPass(b.new);
    if (!(await allow(env.DB, 'pw:' + u.id, 10, 10 * MIN))) fail(429, 'slow_down');       // somebody on a stolen session cannot guess the current password all day
    if (!u.pass_hash || typeof b.current !== 'string' || !safeEqual((await hashPassword(b.current, u.pass_salt)).hash, u.pass_hash)) fail(400, 'bad');
    if (b.current === nw) fail(400, 'same');
    await passwordNotUsed(env, u.id, u, nw); await passwordRemember(env, u.id, u);
    const h = await hashPassword(nw);
    await env.DB.batch([env.DB.prepare('UPDATE users SET pass_hash=?, pass_salt=? WHERE id=?').bind(h.hash, h.salt, u.id), revokeAll(env, u.id)]);   // every other sign-in ends
    return withSession(env, req, u);                                                                                   // this browser gets a fresh one
  }],
  ['POST', '/api/auth/password/set', async ({ env, req }) => {          // a Google account adds a password
    const u = await requireUser(env, req), pw = vPass((await body(req)).password);
    if (u.pass_hash || !u.email) fail(400, 'bad');
    const h = await hashPassword(pw);
    await env.DB.batch([env.DB.prepare('UPDATE users SET pass_hash=?, pass_salt=? WHERE id=?').bind(h.hash, h.salt, u.id), revokeAll(env, u.id)]);
    return withSession(env, req, u);
  }],

  ['DELETE', '/api/me', async ({ env, req }) => {
    const u = await requireUser(env, req);
    if (u.role === 'owner') fail(403, 'forbidden');
    await env.DB.batch([env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id),            // sessions, progress and tokens go with it
      env.DB.prepare('DELETE FROM served WHERE user_id = ?').bind(u.id)]);                       // (this table has no link to users, so it is cleared here)
    return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
  }],

  ['POST', '/api/feedback', async ({ env, req }) => {
    const u = await currentUser(env, req), b = await body(req);
    if (!(await allow(env.DB, 'fb:' + (u ? u.id : ip(req)), 10, HOUR))) fail(429, 'slow_down');
    const kind = KIND_KEYS.includes(b.kind) ? b.kind : 'other';
    await env.DB.prepare('INSERT INTO feedback (id, user_id, message, page, at, ua, role, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(rid('f'), u ? u.id : null, str(b.message, { min: 1, max: 2000, name: 'message' }), str(b.page || '', { max: 200 }), now(), (req.headers.get('user-agent') || '').slice(0, 220), u ? u.role : 'visitor', kind).run();
    return json({ ok: true });
  }],

  // ---- teachers join only through an invite link made by the owner
  ['GET', '/api/invites/:token', async ({ env, params }) => {
    const i = await findInvite(env, params.token); return json({ expiresAt: i.expires_at, school: env.SCHOOL_NAME });
  }],
  // With email on, teachers join with a 6-digit code (teacher/start, resend, verify below), so a mistyped or fake address can never use up an invite.
  // This older route stays only for when email is off (the account is confirmed at once, as before).
  ['POST', '/api/auth/teacher/signup', async ({ env, req }) => {
    if (mailOn(env) || env.MAIL_STUB === '1') fail(400, 'use_code');
    const b = await body(req), e = vEmail(b.email), pw = vPass(b.password), inv = await findInvite(env, b.token);
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(e).first()) fail(409, 'exists');
    const h = await hashPassword(pw), id = rid('u'), auto = !mailOn(env);
    await claimInvite(env, b.token, inv, id, e, { verified: auto ? 1 : 0, provider: 'password', hash: h.hash, salt: h.salt, sub: null });
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first(); await sendVerify(env, req, u);
    return withSession(env, req, u);
  }],
  // ---- a teacher with an invite signs up with an email: password first, then a 6-digit code from the email.
  // The account is made, and the invite used up, only once the code is right.
  ['POST', '/api/auth/teacher/start', async ({ env, req }) => {
    const b = await body(req), e = vEmail(b.email), pw = vPass(b.password);
    if (!(await allow(env.DB, 'tjoin:' + ip(req), 12, HOUR))) fail(429, 'slow_down');
    const inv = await findInvite(env, b.token);
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(e).first()) fail(409, 'exists');
    const h = await hashPassword(pw);
    if (!mailOn(env) && env.MAIL_STUB !== '1') {                                  // email is off: no code can be sent, so the account is made at once
      const id = rid('u');
      await claimInvite(env, b.token, inv, id, e, { verified: 1, provider: 'password', hash: h.hash, salt: h.salt, sub: null });
      return withSession(env, req, await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first());
    }
    const left = await claim(env.DB, 'tj:' + e, 45_000); if (left) fail(429, 'wait', { seconds: left });
    const dev = await sendCode(env, req, e, 'teacher', { hash: h.hash, salt: h.salt });
    return json({ sent: true, ...(dev ? { devCode: dev } : {}) });
  }],
  ['POST', '/api/auth/teacher/resend', async ({ env, req }) => {
    const b = await body(req), e = vEmail(b.email);
    if (!(await allow(env.DB, 'tjoin:' + ip(req), 12, HOUR))) fail(429, 'slow_down');
    await findInvite(env, b.token);
    const r = await env.DB.prepare('SELECT pass_hash, pass_salt FROM email_codes WHERE email = ? AND purpose = \'teacher\'').bind(e).first();
    if (!r) fail(410, 'expired');
    const left = await claim(env.DB, 'tj:' + e, 45_000); if (left) fail(429, 'wait', { seconds: left });
    const dev = await sendCode(env, req, e, 'teacher', { hash: r.pass_hash, salt: r.pass_salt });
    return json({ sent: true, ...(dev ? { devCode: dev } : {}) });
  }],
  ['POST', '/api/auth/teacher/verify', async ({ env, req }) => {
    const b = await body(req), e = vEmail(b.email);
    if (!(await allow(env.DB, 'tjoinv:' + ip(req), 40, HOUR))) fail(429, 'slow_down');
    const inv = await findInvite(env, b.token);
    const r = await checkCode(env, e, 'teacher', b.code);
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(e).first()) fail(409, 'exists');
    const id = rid('u');
    await claimInvite(env, b.token, inv, id, e, { verified: 1, provider: 'password', hash: r.pass_hash, salt: r.pass_salt, sub: null });
    return withSession(env, req, await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first());
  }],
  ['POST', '/api/auth/teacher/google', async ({ env, req }) => {
    const b = await body(req), g = await googleUser(env, b.credential), inv = await findInvite(env, b.token);
    if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ? OR google_sub = ?').bind(g.email, g.sub).first()) fail(409, 'exists');
    const id = rid('u');
    await claimInvite(env, b.token, inv, id, g.email, { verified: 1, provider: 'google', hash: null, salt: null, sub: g.sub });
    return withSession(env, req, await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first());
  }],
  ['PATCH', '/api/me/teacher-profile', async ({ env, req }) => {
    const u = await requireUser(env, req, ['teacher']), b = await body(req);
    const first = str(b.first, { min: 1, max: 40, name: 'first' }), last = str(b.last || '', { max: 40 });
    const gender = ['Female', 'Male'].includes(b.gender) ? b.gender : fail(400, 'bad_input', { field: 'gender' });
    const groups = validateTeacherGroups(b.groups);
    await env.DB.prepare('UPDATE users SET first_name=?, last_name=?, gender=?, teacher_profile=? WHERE id=?').bind(first, last, gender, JSON.stringify({ groups }), u.id).run();
    return json(await meView(env, await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first()));
  }]
];

// One invite = one teacher, even when many people use the link in the same instant.
// The teacher row is only created IF the invite is still open, and the invite is closed in the same all-or-nothing step
// (D1 runs a batch one statement after another with nothing in between), so the second person in a race gets nothing.
async function claimInvite(env, tok, inv, id, email, a) {
  const t = now();
  let res;
  try {
    res = await env.DB.batch([
      env.DB.prepare(`INSERT INTO users (id, role, email, email_verified, provider, pass_hash, pass_salt, google_sub, created_at, last_seen)
        SELECT ?, 'teacher', ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM invites WHERE id = ? AND used_at IS NULL AND cancelled_at IS NULL AND expires_at > ?)`)
        .bind(id, email, a.verified, a.provider, a.hash, a.salt, a.sub, t, t, inv.id, t),
      env.DB.prepare('UPDATE invites SET used_at = ?, used_by = ? WHERE id = ? AND used_at IS NULL AND EXISTS (SELECT 1 FROM users WHERE id = ?)').bind(t, id, inv.id, id)
    ]);
  } catch (e) {
    if (/UNIQUE|constraint/i.test(String(e && e.message))) fail(409, 'exists');
    throw e;
  }
  if (!res[0].meta.changes || !res[1].meta.changes) { await findInvite(env, tok); fail(410, 'invite_used'); }     // lost the race (or it just expired): say why
}
async function findInvite(env, tok) {
  const i = await env.DB.prepare('SELECT * FROM invites WHERE token_hash = ?').bind(await sha256(String(tok || ''))).first();
  if (!i) fail(404, 'invite_unknown');
  if (i.cancelled_at) fail(410, 'invite_cancelled');
  if (i.used_at) fail(410, 'invite_used');
  if (i.expires_at < now()) fail(410, 'invite_expired');
  return i;
}
async function googleUser(env, credential) {
  if (!env.GOOGLE_CLIENT_ID) fail(503, 'google_off');
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(credential || '')));
  if (!r.ok) fail(401, 'bad');
  const g = await r.json();
  if (g.aud !== env.GOOGLE_CLIENT_ID || g.email_verified !== 'true' || !g.email || !g.sub) fail(401, 'bad');
  return { email: g.email.toLowerCase(), sub: g.sub };
}
