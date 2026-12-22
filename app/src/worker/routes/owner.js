import { json, body, fail, rid, token, sha256, now, DAY } from '../lib/util.js';
import { requireUser } from '../lib/auth.js';
import { aiStatus } from '../ai/providers.js';

const DB_LIMIT = 500 * 1024 * 1024;          // Cloudflare D1 free plan: 500 MB per database
const TABLES = ['users', 'sessions', 'lessons', 'lesson_text', 'questions', 'messages', 'know', 'mastery', 'served', 'answers', 'rounds', 'test_sessions', 'test_results', 'feedback', 'invites', 'insight_cache', 'auth_tokens', 'rate_limits'];
const dbBytes = async env => { const r = await env.DB.prepare('SELECT 1').run(); return (r.meta && r.meta.size_after) || null; };

const state = i => (i.cancelled_at ? 'cancelled' : i.used_at ? 'used' : i.expires_at < now() ? 'expired' : 'open');

export const routes = [
  // The owner makes a one-time link. The link itself is shown only now. The database keeps only its hash.
  ['POST', '/api/owner/invites', async ({ env, req }) => {
    const u = await requireUser(env, req, ['owner']), t = token(24), id = rid('i'), exp = now() + 2 * DAY;
    await env.DB.prepare('INSERT INTO invites (id, token_hash, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').bind(id, await sha256(t), u.id, now(), exp).run();
    return json({ id, token: t, expiresAt: exp });
  }],
  ['GET', '/api/owner/invites', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const r = await env.DB.prepare('SELECT i.*, u.email AS used_email FROM invites i LEFT JOIN users u ON u.id = i.used_by ORDER BY i.created_at DESC LIMIT 100').all();
    return json(r.results.map(i => ({ id: i.id, createdAt: i.created_at, expiresAt: i.expires_at, usedAt: i.used_at, usedBy: i.used_email || null, cancelledAt: i.cancelled_at, state: state(i) })));
  }],
  ['POST', '/api/owner/invites/:id/cancel', async ({ env, req, params }) => {
    await requireUser(env, req, ['owner']);
    const r = await env.DB.prepare('UPDATE invites SET cancelled_at = ? WHERE id = ? AND used_at IS NULL AND cancelled_at IS NULL').bind(now(), params.id).run();
    if (!r.meta.changes) fail(409, 'cannot_cancel');
    return json({ ok: true });
  }],
  ['GET', '/api/owner/teachers', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const r = await env.DB.prepare(`SELECT u.id, u.email, u.first_name, u.last_name, u.created_at, u.teacher_profile,
        (SELECT COUNT(*) FROM lessons l WHERE l.teacher_id = u.id) AS lessons FROM users u WHERE u.role = 'teacher' ORDER BY u.created_at DESC`).all();
    return json(r.results.map(t => ({ id: t.id, email: t.email, name: ((t.first_name || '') + ' ' + (t.last_name || '')).trim(), joinedAt: t.created_at, lessons: t.lessons, profile: JSON.parse(t.teacher_profile || 'null') })));
  }],

  // ---- the numbers on the owner's first screen
  ['GET', '/api/owner/overview', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const one = async sql => (await env.DB.prepare(sql).first());
    const week = now() - 7 * DAY, day = now() - DAY;
    const [u, l, q, a, rep, act] = await Promise.all([
      one(`SELECT SUM(role = 'student') AS students, SUM(role = 'student' AND provider = 'guest') AS guests, SUM(role = 'teacher') AS teachers FROM users`),
      one(`SELECT COUNT(*) AS total, SUM(status = 'published') AS published, SUM(status = 'review') AS review, SUM(status = 'generating') AS generating, SUM(status = 'failed') AS failed FROM lessons`),
      one(`SELECT SUM(twin_of IS NULL AND extra = 0) AS questions, SUM(twin_of IS NOT NULL OR extra = 1) AS twins FROM questions`),
      one(`SELECT COUNT(*) AS answers, (SELECT COUNT(*) FROM rounds) AS rounds, (SELECT COUNT(*) FROM test_results) AS tests FROM answers`),
      one(`SELECT SUM(status = 'new') AS fresh, COUNT(*) AS total FROM feedback`),
      one(`SELECT SUM(last_seen > ${day} AND role = 'student') AS s1, SUM(last_seen > ${week} AND role = 'student') AS s7, SUM(last_seen > ${day} AND role = 'teacher') AS t1, SUM(last_seen > ${week} AND role = 'teacher') AS t7 FROM users`)
    ]);
    const bytes = await dbBytes(env);
    return json({ students: u.students || 0, guests: u.guests || 0, teachers: u.teachers || 0, active: { students1: act.s1 || 0, students7: act.s7 || 0, teachers1: act.t1 || 0, teachers7: act.t7 || 0 },
      lessons: { total: l.total || 0, published: l.published || 0, review: l.review || 0, generating: l.generating || 0, failed: l.failed || 0 },
      questions: q.questions || 0, twins: q.twins || 0, answers: a.answers || 0, rounds: a.rounds || 0, tests: a.tests || 0,
      reports: { fresh: rep.fresh || 0, total: rep.total || 0 }, db: { bytes, limit: DB_LIMIT }, ai: aiStatus(env) });
  }],

  // ---- storage: how full the database is, what takes the space, and the biggest lessons
  ['GET', '/api/owner/storage', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const tables = await Promise.all(TABLES.map(async t => ({ name: t, rows: (await env.DB.prepare('SELECT COUNT(*) AS n FROM ' + t).first()).n })));
    const lessons = (await env.DB.prepare(`SELECT l.id, l.title, l.status, l.created_at, l.file_name, l.file_size, u.first_name, u.last_name, u.email,
        (SELECT COALESCE(SUM(LENGTH(chunk)), 0) FROM lesson_text t WHERE t.lesson_id = l.id) AS text_bytes,
        (SELECT COUNT(*) FROM questions q WHERE q.lesson_id = l.id) AS questions,
        (SELECT COUNT(*) FROM answers a WHERE a.lesson_id = l.id) AS answers
      FROM lessons l JOIN users u ON u.id = l.teacher_id ORDER BY text_bytes + answers * 120 + questions * 900 DESC LIMIT 30`).all()).results;
    return json({ db: { bytes: await dbBytes(env), limit: DB_LIMIT }, tables,
      lessons: lessons.map(l => ({ id: l.id, title: l.title || l.file_name || 'Untitled', status: l.status, createdAt: l.created_at, teacher: ((l.first_name || '') + ' ' + (l.last_name || '')).trim() || l.email, questions: l.questions, answers: l.answers, textBytes: l.text_bytes })) });
  }],
  // the owner removes a lesson (file text, questions, answers, meters) to free space
  ['DELETE', '/api/owner/lessons/:id', async ({ env, req, params }) => {
    await requireUser(env, req, ['owner']);
    const r = await env.DB.prepare('DELETE FROM lessons WHERE id = ?').bind(params.id).run();
    if (!r.meta.changes) fail(404, 'missing');
    return json({ ok: true });
  }],
  // old throw-away rows (expired sessions and links, finished-round records, cached insight text, old rate limits)
  ['POST', '/api/owner/cleanup', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const t = now(), runs = [
      ['sessions', 'DELETE FROM sessions WHERE expires_at < ?', t], ['auth_tokens', 'DELETE FROM auth_tokens WHERE expires_at < ?', t],
      ['served', 'DELETE FROM served WHERE at < ?', t - DAY], ['rate_limits', 'DELETE FROM rate_limits WHERE at < ?', t - DAY],
      ['insight_cache', 'DELETE FROM insight_cache WHERE at < ?', t - 30 * DAY]];
    const out = {}; for (const [k, sql, v] of runs) { try { out[k] = (await env.DB.prepare(sql).bind(v).run()).meta.changes || 0; } catch (e) { out[k] = 0; } }
    return json({ removed: out });
  }],

  // ---- people (students and teachers), newest first, with a search box
  ['GET', '/api/owner/users', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const url = new URL(req.url), role = url.searchParams.get('role') === 'teacher' ? 'teacher' : 'student', q = '%' + (url.searchParams.get('q') || '').trim().toLowerCase() + '%';
    const r = await env.DB.prepare(`SELECT id, email, provider, guest_code, first_name, last_name, grade, stream, section, created_at, last_seen,
        (SELECT COUNT(*) FROM rounds x WHERE x.user_id = users.id) AS rounds FROM users WHERE role = ?
        AND (LOWER(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')) LIKE ? OR LOWER(COALESCE(email, '')) LIKE ? OR LOWER(COALESCE(guest_code, '')) LIKE ?)
        ORDER BY created_at DESC LIMIT 100`).bind(role, q, q, q).all();
    const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE role = ?').bind(role).first()).n;
    return json({ total, users: r.results.map(x => ({ id: x.id, name: ((x.first_name || '') + ' ' + (x.last_name || '')).trim(), email: x.email, code: x.guest_code, provider: x.provider, grade: x.grade, stream: x.stream, section: x.section, joinedAt: x.created_at, lastSeen: x.last_seen, rounds: x.rounds })) });
  }],

  // ---- reports sent by students and teachers
  ['GET', '/api/owner/reports', async ({ env, req }) => {
    await requireUser(env, req, ['owner']);
    const st = new URL(req.url).searchParams.get('status');
    const r = await env.DB.prepare(`SELECT f.*, u.first_name, u.last_name, u.email, u.role AS urole, u.grade, u.section, u.guest_code FROM feedback f LEFT JOIN users u ON u.id = f.user_id
        ${st === 'new' || st === 'seen' || st === 'fixed' ? 'WHERE f.status = ?' : ''} ORDER BY f.at DESC LIMIT 200`).bind(...(st === 'new' || st === 'seen' || st === 'fixed' ? [st] : [])).all();
    return json(r.results.map(f => ({ id: f.id, message: f.message, page: f.page, at: f.at, status: f.status, kind: f.kind || 'other', ua: f.ua, role: f.role || f.urole || 'visitor',
      from: ((f.first_name || '') + ' ' + (f.last_name || '')).trim() || f.email || f.guest_code || 'Not logged in', email: f.email, grade: f.grade, section: f.section })));
  }],
  ['PATCH', '/api/owner/reports/:id', async ({ env, req, params }) => {
    await requireUser(env, req, ['owner']);
    const b = await body(req); if (!['new', 'seen', 'fixed'].includes(b.status)) fail(400, 'bad_status');
    const r = await env.DB.prepare('UPDATE feedback SET status = ? WHERE id = ?').bind(b.status, params.id).run();
    if (!r.meta.changes) fail(404, 'missing');
    return json({ ok: true });
  }],
  ['DELETE', '/api/owner/reports/:id', async ({ env, req, params }) => {
    await requireUser(env, req, ['owner']);
    await env.DB.prepare('DELETE FROM feedback WHERE id = ?').bind(params.id).run();
    return json({ ok: true });
  }]
];
