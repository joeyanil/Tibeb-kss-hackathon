// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
// TESTS: a test measures, practice teaches.
//  1. A test is made only from the questions the teacher checked and published, when the teacher switched it on (10 or 20).
//  2. Time is for the whole test: 10 questions = 20 min, 20 = 30 min. The clock is the SERVER's clock.
//     When it ends the test closes with the answers saved so far (3 seconds of grace for the network).
//  3. Every student gets their own draw and their own order, with the options shuffled. The right answers
//     never leave the server until the test is over.
//  4. One try per student per lesson. One open test at a time. A refresh or a closed page does not stop the clock.
//  5. "Left the page" events are stored and the teacher sees how many.
//  6. Tests do not move the practice meter.
import { json, body, fail, str, int, rid, now, shuffle, allow, MIN, direct } from '../lib/util.js';
import { requireUser } from '../lib/auth.js';
import { VISIBLE } from './student.js';
import { SUBJECT_NAMES } from '../lib/school.js';

const GRACE = 3000;
const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
export const testMinutes = n => (n >= 20 ? 30 : n >= 10 ? 20 : Math.max(5, Math.round(n * 1.5)));

async function testLesson(env, u, id) {
  if (!u.grade) fail(409, 'no_profile');
  const l = await env.DB.prepare(`SELECT l.*, (SELECT COUNT(*) FROM questions q WHERE q.lesson_id = l.id AND q.twin_of IS NULL AND q.extra = 0) AS qn, t.first_name AS tf, t.last_name AS tl
    FROM lessons l JOIN users t ON t.id = l.teacher_id WHERE l.id = ? AND l.test_size > 0 AND ${VISIBLE}`).bind(id, u.grade, u.stream || '', u.section || '').first();
  if (!l) fail(404, 'missing'); return l;
}
const size = l => Math.min(l.test_size, l.qn);

async function openSession(env, uid) { return env.DB.prepare('SELECT * FROM test_sessions WHERE user_id = ? AND finished_at IS NULL').bind(uid).first(); }

// closes a session: counts the score from what the server saved
async function finishSession(env, s) {
  const claim = await env.DB.prepare('UPDATE test_sessions SET finished_at = ? WHERE id = ? AND finished_at IS NULL').bind(now(), s.id).run();
  if (!claim.meta.changes) { const r = await env.DB.prepare('SELECT result FROM test_results WHERE user_id = ? AND lesson_id = ?').bind(s.user_id, s.lesson_id).first(); return r ? JSON.parse(r.result) : null; }
  const qs = jparse(s.qs, []), ans = jparse(s.answers, {}), ev = jparse(s.events, []);
  const rows = (await env.DB.prepare(`SELECT * FROM questions WHERE id IN (${qs.map(() => '?').join(',')})`).bind(...qs.map(q => q.id)).all()).results, byId = Object.fromEntries(rows.map(r => [r.id, r]));
  const review = qs.map(q => {
    const r = byId[q.id]; if (!r) return null;
    const opts = jparse(r.options, []), pos = ans[q.id], has = Number.isInteger(pos), picked = has ? q.order[pos] : null;
    return { src: q.id, text: r.text, yours: has ? opts[picked] : null, answer: opts[r.answer], correct: has && picked === r.answer, why: direct(r.why) };
  }).filter(Boolean);
  const c = review.filter(r => r.correct).length, n = review.length, t = now();
  const res = { correct: c, total: n, pct: n ? Math.round(c / n * 100) : 0, secsUsed: Math.min(s.secs, Math.round((t - s.started_at) / 1000)), left: ev.length, at: t, review };
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO test_results (user_id, lesson_id, result, at) VALUES (?, ?, ?, ?)').bind(s.user_id, s.lesson_id, JSON.stringify(res), t),
    ...review.map(r => env.DB.prepare('INSERT INTO answers (user_id, lesson_id, question_id, kind, correct, choice, at) VALUES (?, ?, ?, \'test\', ?, ?, ?)').bind(s.user_id, s.lesson_id, r.src, r.correct ? 1 : 0, r.yours, t))
  ]);
  return res;
}
const settle = async (env, s) => (s && now() > s.deadline + GRACE ? finishSession(env, s) : null);

async function card(env, u, l, open) {
  const rec = await env.DB.prepare('SELECT result FROM test_results WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).first(), r = rec ? JSON.parse(rec.result) : null, n = size(l);
  return { id: l.id, title: l.title, subject: l.subject_k, subjectName: SUBJECT_NAMES[l.subject_k] || l.subject_k, size: n, minutes: testMinutes(n),
    teacher: (l.tf || 'Teacher') + (l.tl ? ' ' + l.tl.charAt(0) + '.' : ''), status: r ? 'done' : open ? 'open' : 'new', last: r ? { correct: r.correct, total: r.total, pct: r.pct, at: r.at } : null, result: r };
}

export const routes = [
  ['GET', '/api/tests', async ({ env, req }) => {
    const u = await requireUser(env, req, ['student']); if (!u.grade) return json([]);
    let s = await openSession(env, u.id); if (await settle(env, s)) s = null;
    const rows = (await env.DB.prepare(`SELECT l.*, (SELECT COUNT(*) FROM questions q WHERE q.lesson_id = l.id AND q.twin_of IS NULL AND q.extra = 0) AS qn, t.first_name AS tf, t.last_name AS tl
      FROM lessons l JOIN users t ON t.id = l.teacher_id WHERE l.test_size > 0 AND ${VISIBLE} ORDER BY l.test_at DESC`).bind(u.grade, u.stream || '', u.section || '').all()).results;
    return json(await Promise.all(rows.filter(l => l.qn > 0).map(l => card(env, u, l, !!(s && s.lesson_id === l.id)))));
  }],
  ['GET', '/api/tests/:id', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), l = await testLesson(env, u, params.id);
    let s = await openSession(env, u.id); if (await settle(env, s)) s = null;
    const c = await card(env, u, l, !!(s && s.lesson_id === l.id)); c.secs = testMinutes(size(l)) * 60; c.busy = !!(s && s.lesson_id !== l.id); return json(c);
  }],

  // start the test, or continue the open one. The questions come WITHOUT the right answers.
  ['POST', '/api/tests/:id/start', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), l = await testLesson(env, u, params.id);
    if (await env.DB.prepare('SELECT 1 FROM test_results WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).first()) fail(409, 'done');
    if (!(await allow(env.DB, 'ts:' + u.id, 20, 10 * MIN))) fail(429, 'slow_down');
    let s = await openSession(env, u.id), resumed = !!s;
    if (s && await settle(env, s)) { s = null; resumed = false; if (await env.DB.prepare('SELECT 1 FROM test_results WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).first()) fail(409, 'done'); }
    if (s && s.lesson_id !== l.id) fail(409, 'busy');
    const rows = (await env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).all()).results;
    if (!s) {
      const n = size(l), pool = shuffle(rows).slice(0, n), secs = testMinutes(n) * 60, t = now();
      const qs = pool.map(q => ({ id: q.id, order: shuffle(jparse(q.options, []).map((_, i) => i)) })), id = rid('ts');
      await env.DB.prepare('INSERT INTO test_sessions (id, user_id, lesson_id, qs, secs, started_at, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, u.id, l.id, JSON.stringify(qs), secs, t, t + secs * 1000).run();
      s = await env.DB.prepare('SELECT * FROM test_sessions WHERE id = ?').bind(id).first();
    }
    const qs = jparse(s.qs, []), byId = Object.fromEntries(rows.map(r => [r.id, r]));
    return json({ sessionId: s.id, secs: s.secs, remaining: Math.max(0, (s.deadline - now()) / 1000), resumed, answers: jparse(s.answers, {}), flags: jparse(s.flags, {}),
      questions: qs.map(q => { const r = byId[q.id], o = jparse(r.options, []); return { id: q.id, text: r.text, options: q.order.map(i => o[i]) }; }) });
  }],

  ['POST', '/api/test-sessions/:sid/answer', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), b = await body(req);
    const s = await env.DB.prepare('SELECT * FROM test_sessions WHERE id = ? AND user_id = ?').bind(params.sid, u.id).first(); if (!s || s.finished_at) fail(409, 'closed');
    const done = await settle(env, s); if (done) return json({ finished: true, result: done });
    const qs = jparse(s.qs, []), q = qs.find(x => x.id === b.questionId); if (!q) fail(409, 'closed');
    const ans = jparse(s.answers, {}), flags = jparse(s.flags, {});
    if (b.choice === null) delete ans[q.id]; else ans[q.id] = int(b.choice, { min: 0, max: 3, name: 'choice' });
    if (b.flag) flags[q.id] = true; else delete flags[q.id];
    await env.DB.prepare('UPDATE test_sessions SET answers = ?, flags = ? WHERE id = ? AND finished_at IS NULL').bind(JSON.stringify(ans), JSON.stringify(flags), s.id).run();
    return json({ remaining: Math.max(0, (s.deadline - now()) / 1000) });
  }],
  ['POST', '/api/test-sessions/:sid/submit', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']);
    const s = await env.DB.prepare('SELECT * FROM test_sessions WHERE id = ? AND user_id = ?').bind(params.sid, u.id).first(); if (!s) fail(404, 'closed');
    return json({ finished: true, result: await finishSession(env, s) });
  }],
  ['POST', '/api/test-sessions/:sid/events', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), b = await body(req);
    const s = await env.DB.prepare('SELECT * FROM test_sessions WHERE id = ? AND user_id = ? AND finished_at IS NULL').bind(params.sid, u.id).first();
    if (s && ['hidden', 'blur'].includes(b.type)) { const ev = jparse(s.events, []).slice(-200); ev.push({ type: b.type, at: now() }); await env.DB.prepare('UPDATE test_sessions SET events = ? WHERE id = ?').bind(JSON.stringify(ev), s.id).run(); }
    return json({ ok: true });
  }]
];
