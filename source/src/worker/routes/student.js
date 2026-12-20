// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
// The student's side: home, topics, practice rounds, the mastery meter, progress.
//
// HOW PRACTICE WORKS (the server decides everything; the screen only shows it)
//  - SET 1 = the questions the teacher reviewed (N of them) + N hidden "extra" questions that go deeper into the same ideas.
//    SET 2 = a second version (twin) of every Set 1 question: same fact, new wording, new choices. Students may start either set.
//  - A question is FRESH (never asked), MISSED (asked and answered wrong) or MASTERED (answered right when asked in a round).
//  - A ROUND = every question that is currently MISSED + up to N FRESH ones (N = how many questions the teacher asked for).
//    Fresh ones come from the teacher-reviewed questions first, then the extras. No question is asked twice in one round.
//  - Every answer counts the moment it is checked: right = mastered for good (it never comes back), wrong = missed (it comes back next round).
//    Leaving a round half way keeps the right answers; questions not reached stay as they were.
//  - A set's % = mastered / questions in the set (rounded down, 100 only when every one is mastered). The TOPIC meter is Set 1 + Set 2 together (Set 1 alone = 50%).
//  - TIMER: a round has 3 minutes for every question in it. When time is up the round ends and the questions not answered count as missed.
//  - BEST TIME = the fastest finish of a full-size round (at least N questions) in a set. STREAK = right answers in a row (best is kept).
//  - Tests never move the meter. Answer options are shuffled on every try; the server remembers the right option, never a letter.
import { json, body, fail, str, int, rid, now, shuffle, DAY, allow, MIN, direct } from '../lib/util.js';
import { requireUser } from '../lib/auth.js';
import { SUBJECT_NAMES } from '../lib/school.js';

const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
export const SECS_PER_QUESTION = 180;
const GRACE = 5000;          // ms of slack for slow phones before a round is called over
// A served question's id is  <round>.<number>  so the server always knows which questions belong to one round.
const ROUND_ID = /^(r[a-z0-9]{9})\.\d{1,3}$/;
export const pctOf = (m, n) => (!n ? 0 : m >= n ? 100 : Math.min(99, Math.floor(m * 100 / n)));

// the lessons this student may see: published, their grade and stream, their section
export const VISIBLE = `l.status = 'published' AND l.grade = ? AND (l.stream IS NULL OR l.stream = ?)
  AND EXISTS (SELECT 1 FROM json_each(l.sections) WHERE value = ?)`;
const vis = u => [u.grade || 0, u.stream || '', u.section || ''];

function needProfile(u) { if (!u.first_name || !u.grade) fail(409, 'no_profile'); }

export async function topicsFor(env, u) {
  needProfile(u);
  const rows = (await env.DB.prepare(`SELECT l.id, l.title, l.subject_k, l.sections, l.stream, l.grade, l.published_at, t.first_name AS tf, t.last_name AS tl,
      (SELECT COUNT(*) FROM questions q WHERE q.lesson_id = l.id AND q.twin_of IS NULL AND q.extra = 0) AS qn,
      (SELECT COUNT(DISTINCT r.user_id) FROM rounds r WHERE r.lesson_id = l.id AND r.at > ?) AS uses,
      (SELECT state FROM notes WHERE lesson_id = l.id) AS note,
      m.pct AS pct, m.sessions AS sessions, m.best AS best, ps.best_streak AS bs
    FROM lessons l JOIN users t ON t.id = l.teacher_id LEFT JOIN mastery m ON m.lesson_id = l.id AND m.user_id = ?
    LEFT JOIN pstats ps ON ps.lesson_id = l.id AND ps.user_id = ?
    WHERE ${VISIBLE} ORDER BY l.published_at DESC`).bind(now() - 7 * DAY, u.id, u.id, ...vis(u)).all()).results;
  return rows.filter(r => r.qn > 0).map(r => ({ id: r.id, subject: r.subject_k, subjectName: SUBJECT_NAMES[r.subject_k] || r.subject_k, title: r.title, count: r.qn,
    teacher: (r.tf || 'Teacher') + (r.tl ? ' ' + r.tl.charAt(0) + '.' : ''), uses: r.uses, lesson: true, sections: jparse(r.sections, []), stream: r.stream,
    mastery: r.pct ?? undefined, sessions: r.sessions || 0, best: r.sessions ? r.best : null, bestStreak: r.bs || 0, hasNote: r.note === 'ready' }));
}
async function topic(env, u, id) {
  const l = await env.DB.prepare(`SELECT l.* FROM lessons l WHERE l.id = ? AND ${VISIBLE}`).bind(id, ...vis(u)).first();
  if (!l) fail(404, 'missing'); return l;
}
// where this student stands on a lesson. `rows` = every question with its state for this student.
export async function meter(env, uid, lessonId) {
  const rows = (await env.DB.prepare(`SELECT q.id, q.twin_of, q.extra, p.extra AS pextra, k.streak AS s FROM questions q
    LEFT JOIN questions p ON p.id = q.twin_of LEFT JOIN know k ON k.question_id = q.id AND k.user_id = ? WHERE q.lesson_id = ?`).bind(uid, lessonId).all()).results;
  const part = list => { const mastered = list.filter(q => q.s >= 2).length, missed = list.filter(q => q.s === 0).length, total = list.length;
    return { total, mastered, missed, fresh: total - mastered - missed, pct: pctOf(mastered, total) }; };
  const A = rows.filter(q => !q.twin_of), B = rows.filter(q => q.twin_of);
  return { n: A.filter(q => !q.extra).length, a: part(A), b: part(B), all: part(rows), rows, A, B };   // `all` = Set 1 + Set 2 together: the topic meter. Set 1 alone is half.
}
const stateOf = q => (q.s >= 2 ? 'mastered' : q.s === 0 ? 'missed' : 'fresh');
// the questions of one round for a set: all missed + up to n fresh (teacher-reviewed first, then the extras), shuffled
export function buildRound(m, set) {
  const list = set === 'b' ? m.B : m.A, n = m.n;
  const missed = list.filter(q => stateOf(q) === 'missed'), fresh = list.filter(q => stateOf(q) === 'fresh');
  const first = shuffle(fresh.filter(q => !(set === 'b' ? q.pextra : q.extra))), later = shuffle(fresh.filter(q => (set === 'b' ? q.pextra : q.extra)));
  return { missed: missed.length, fresh: Math.min(n, fresh.length), ids: shuffle([...missed, ...first.concat(later).slice(0, n)]).map(q => q.id) };
}

export const routes = [
  ['GET', '/api/home', async ({ env, req }) => {
    const u = await requireUser(env, req, ['student']), list = await topicsFor(env, u), subs = {};
    for (const t of list) { const x = subs[t.subject] = subs[t.subject] || { id: t.subject, name: t.subjectName, count: 0, uses: 0, bestStreak: 0 }; x.count++; x.uses += t.uses; x.bestStreak = Math.max(x.bestStreak, t.bestStreak); }
    return json({ subjects: Object.values(subs).sort((a, b) => b.uses - a.uses), popular: list.slice().sort((a, b) => b.uses - a.uses).slice(0, 4), topics: list });
  }],
  ['GET', '/api/subjects/:id/topics', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']);
    return json((await topicsFor(env, u)).filter(t => t.subject === params.id).sort((a, b) => b.uses - a.uses));
  }],
  ['GET', '/api/progress', async ({ env, req }) => {
    const u = await requireUser(env, req, ['student']), list = await topicsFor(env, u);
    const r = await env.DB.prepare('SELECT COALESCE(SUM(sessions), 0) AS rounds, (SELECT COALESCE(SUM(n), 0) FROM rounds WHERE user_id = ?) AS answered FROM mastery WHERE user_id = ?').bind(u.id, u.id).first();
    return json({ topics: list, totals: { rounds: r.rounds, answered: r.answered }, bestStreak: u.best_streak || 0 });
  }],
  ['GET', '/api/topics/:id', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), l = await topic(env, u, params.id);
    const t = (await topicsFor(env, u)).find(x => x.id === l.id); if (!t) fail(404, 'missing');
    const m = await meter(env, u.id, l.id), tr = await env.DB.prepare('SELECT result FROM test_results WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).first();
    const ps = await env.DB.prepare('SELECT best_streak, a_ms, b_ms FROM pstats WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).first();
    const nextA = buildRound(m, 'a'), nextB = buildRound(m, 'b');
    return json({ ...t, ...(typeof t.mastery === 'number' ? { mastery: m.all.pct } : {}), ready: true, testReady: !!l.test_size, test: tr ? { done: JSON.parse(tr.result) } : null, perRound: m.n, secsPerQuestion: SECS_PER_QUESTION,
      sets: { a: { ...m.a, ms: ps ? ps.a_ms : null, next: nextA.ids.length }, b: { ...m.b, ms: ps ? ps.b_ms : null, next: nextB.ids.length } } });
  }],

  // the study note the AI wrote for this topic
  ['GET', '/api/topics/:id/note', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), l = await topic(env, u, params.id);
    const n = await env.DB.prepare("SELECT body FROM notes WHERE lesson_id = ? AND state = 'ready'").bind(l.id).first(); if (!n) fail(404, 'missing');
    return json({ ...jparse(n.body, {}), title: l.title });
  }],

  // one round of a set: every missed question + up to N fresh ones. The right answers are NOT sent.
  ['GET', '/api/topics/:id/practice', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), l = await topic(env, u, params.id);
    if (!(await allow(env.DB, 'pr:' + u.id, 120, 10 * MIN))) fail(429, 'slow_down');
    const m = await meter(env, u.id, l.id); if (!m.A.length) fail(409, 'notready');
    const asked = new URL(req.url).searchParams.get('set');
    const set = !m.B.length ? 'a' : asked === 'a' || asked === 'b' ? asked : m.b.pct < m.a.pct ? 'b' : 'a';
    const rnd = buildRound(m, set);
    if (!rnd.ids.length) return json({ done: true, set, sets: { a: m.a, b: m.b } });
    const byId = Object.fromEntries((await env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ?').bind(l.id).all()).results.map(q => [q.id, q]));
    // a new round replaces any half-finished one (the answers already given have been counted)
    await env.DB.prepare('DELETE FROM served WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).run();
    await env.DB.prepare('UPDATE pstats SET cur = 0 WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).run();
    const t0 = now(), secs = SECS_PER_QUESTION * rnd.ids.length, due = t0 + secs * 1000, roundId = rid('r'), qs = [], stmts = [];
    for (const [n, id] of rnd.ids.entries()) {
      const q = byId[id], opts = jparse(q.options, []), order = shuffle(opts.map((_, i) => i)), sid = roundId + '.' + n;
      stmts.push(env.DB.prepare('INSERT INTO served (id, user_id, lesson_id, question_id, opt_order, at, due, set_k) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(sid, u.id, l.id, q.id, JSON.stringify(order), t0, due, set));
      qs.push({ id: sid, text: q.text, options: order.map(i => opts[i]) });
    }
    for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
    return json({ topic: { id: l.id, title: l.title }, set, questions: qs, carried: rnd.missed, fresh: rnd.fresh, secs, now: t0, due, size: m.n, sets: { a: m.a, b: m.b } });
  }],

  // check one answer right after it is given. Only the FIRST check of a question counts, and it counts straight away.
  ['POST', '/api/practice/check', async ({ env, req }) => {
    const u = await requireUser(env, req, ['student']), b = await body(req), choice = int(b.choice, { min: 0, max: 3, name: 'choice' });
    const s = await env.DB.prepare('SELECT * FROM served WHERE id = ? AND user_id = ?').bind(str(b.questionId, { max: 30 }), u.id).first(); if (!s) fail(404, 'missing');
    const q = await env.DB.prepare('SELECT * FROM questions WHERE id = ?').bind(s.question_id).first(); if (!q) fail(404, 'missing');
    const order = jparse(s.opt_order, []), opts = jparse(q.options, []), picked = order[choice], right = order.indexOf(q.answer), ok = picked === q.answer;
    let streak = 0, best = 0;
    if (!s.logged) {
      if (s.due && now() > s.due + GRACE) fail(409, 'time_up');
      const claim = await env.DB.prepare('UPDATE served SET logged = 1, correct = ? WHERE id = ? AND logged = 0').bind(ok ? 1 : 0, s.id).run();
      if (claim.meta.changes) {
        const root = q.twin_of ? (await env.DB.prepare('SELECT id, extra_of FROM questions WHERE id = ?').bind(q.twin_of).first()) : q, rootId = root ? (root.extra_of || root.id) : q.id;
        const ps = await env.DB.prepare('SELECT cur, best_streak FROM pstats WHERE user_id = ? AND lesson_id = ?').bind(u.id, s.lesson_id).first();
        streak = ok ? (ps ? ps.cur : 0) + 1 : 0; best = Math.max(ps ? ps.best_streak : 0, streak);
        await env.DB.batch([
          env.DB.prepare('INSERT INTO answers (user_id, lesson_id, question_id, kind, correct, choice, at, qid, attempt) VALUES (?, ?, ?, \'practice\', ?, ?, ?, ?, 1 + (SELECT COUNT(*) FROM answers WHERE user_id = ? AND qid = ? AND kind = \'practice\'))').bind(u.id, s.lesson_id, rootId, ok ? 1 : 0, opts[picked], now(), q.id, u.id, q.id),
          env.DB.prepare('INSERT INTO know (user_id, question_id, streak, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, question_id) DO UPDATE SET streak = CASE WHEN know.streak >= 2 THEN 2 ELSE excluded.streak END, updated_at = excluded.updated_at')
            .bind(u.id, q.id, ok ? 2 : 0, now()),
          env.DB.prepare('INSERT INTO pstats (user_id, lesson_id, cur, best_streak) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET cur = excluded.cur, best_streak = MAX(pstats.best_streak, excluded.best_streak)').bind(u.id, s.lesson_id, streak, best),
          env.DB.prepare('UPDATE users SET best_streak = MAX(best_streak, ?) WHERE id = ?').bind(best, u.id)
        ]);
        await syncMastery(env, u.id, s.lesson_id);
      }
    } else { const ps = await env.DB.prepare('SELECT cur, best_streak FROM pstats WHERE user_id = ? AND lesson_id = ?').bind(u.id, s.lesson_id).first(); streak = ps ? ps.cur : 0; best = ps ? ps.best_streak : 0; }
    const hint = !ok ? (jparse(q.hints, null) || [])[picked] : null;
    return json({ correct: ok, answer: right, why: (hint ? direct(hint) + ' ' : '') + direct(q.why), streak, bestStreak: best });
  }],

  // the round is over (all answered, or time ran out): sum it up. Everything is counted from what the server recorded.
  ['POST', '/api/topics/:id/finish', async ({ env, req, params }) => {
    const u = await requireUser(env, req, ['student']), l = await topic(env, u, params.id), b = await body(req);
    const first = (Array.isArray(b.answers) ? b.answers : []).map(a => String((a && a.questionId) || '')).find(x => ROUND_ID.test(x)) || (ROUND_ID.test(String(b.round || '') + '.0') ? String(b.round) + '.0' : '');
    if (!first) fail(400, 'bad_input', { field: 'answers' });
    const round = ROUND_ID.exec(first)[1] + '.';
    // claim the round in one step, so two parallel "finish" calls cannot count it twice
    const rows = (await env.DB.prepare('UPDATE served SET applied = 1 WHERE user_id = ? AND lesson_id = ? AND applied = 0 AND substr(id, 1, ?) = ? RETURNING id, question_id, logged, correct, at, due, set_k')
      .bind(u.id, l.id, round.length, round).all()).results;
    if (!rows.length) fail(409, 'nothing_to_count');
    const set = rows[0].set_k || 'a', due = rows[0].due || 0, start = rows[0].at, t = now();
    const done = rows.filter(r => r.logged), c = done.filter(r => r.correct).length;
    const timeUp = !!due && t >= due - 2000 && (done.length < rows.length);
    // time is up: the questions not answered count as missed and come back next round (never touches a mastered one)
    if (timeUp) { const un = rows.filter(r => !r.logged); if (un.length) await env.DB.batch(un.map(r => env.DB.prepare('INSERT INTO know (user_id, question_id, streak, updated_at) VALUES (?, ?, 0, ?) ON CONFLICT(user_id, question_id) DO NOTHING').bind(u.id, r.question_id, now()))); }
    else if (done.length < rows.length) { /* the student left early: what was answered counts, the rest stays as it was */ }
    const m = await meter(env, u.id, l.id), part = set === 'b' ? m.b : m.a, other = set === 'b' ? m.a : m.b;
    const rightNow = done.filter(r => r.correct).length, before = pctOf(Math.max(0, part.mastered - rightNow), part.total), topicBefore = pctOf(Math.max(0, m.all.mastered - rightNow), m.all.total);
    const full = rows.length >= m.n && done.length === rows.length && (!due || t <= due + GRACE), ms = Math.max(1000, Math.min(t - start, SECS_PER_QUESTION * 1000 * rows.length));
    const col = set === 'b' ? 'b_ms' : 'a_ms';
    let ps = await env.DB.prepare('SELECT cur, best_streak, a_ms, b_ms FROM pstats WHERE user_id = ? AND lesson_id = ?').bind(u.id, l.id).first();
    const prev = ps ? ps[col] : null, newBest = full && (prev == null || ms < prev);
    if (newBest) await env.DB.prepare(`INSERT INTO pstats (user_id, lesson_id, cur, best_streak, ${col}) VALUES (?, ?, 0, 0, ?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET ${col} = excluded.${col}`).bind(u.id, l.id, ms).run();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO mastery (user_id, lesson_id, pct, sessions, best, last_at) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET pct = excluded.pct, sessions = mastery.sessions + 1, best = MAX(mastery.best, excluded.best), last_at = excluded.last_at')
        .bind(u.id, l.id, m.all.pct, c, now()),
      env.DB.prepare('INSERT INTO rounds (user_id, lesson_id, correct, n, before_pct, after_pct, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(u.id, l.id, c, rows.length, topicBefore, m.all.pct, now())
    ]);
    const nxt = buildRound(m, set);
    return json({ set, correct: c, answered: done.length, total: rows.length, timeUp, before, after: part.pct, mastered: part.mastered, setTotal: part.total, missed: part.missed, topicBefore, topicAfter: m.all.pct,
      mastery: m.all.pct, sets: { a: m.a, b: m.b }, ms: full ? ms : null, bestMs: newBest ? ms : prev, newBest, full, bestStreak: ps ? ps.best_streak : 0, left: nxt.ids.length, topicMastered: m.all.pct >= 100 });
  }]
];

// the topic meter (Set 1 + Set 2) is saved so the cards can show it without counting every time
async function syncMastery(env, uid, lessonId) {
  const r = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM questions WHERE lesson_id = ?) AS n, (SELECT COUNT(*) FROM know k JOIN questions q ON q.id = k.question_id WHERE k.user_id = ? AND q.lesson_id = ? AND k.streak >= 2) AS m').bind(lessonId, uid, lessonId).first();
  await env.DB.prepare('INSERT INTO mastery (user_id, lesson_id, pct, sessions, best, last_at) VALUES (?, ?, ?, 0, 0, ?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET pct = excluded.pct, last_at = excluded.last_at').bind(uid, lessonId, pctOf(r.m, r.n), now()).run();
}
// when a teacher changes the questions, every student's meter is worked out again from what they have mastered
export async function recalcLesson(env, lessonId) {
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ?').bind(lessonId).first()).n;
  const rows = (await env.DB.prepare(`SELECT m.user_id, (SELECT COUNT(*) FROM know k JOIN questions q ON q.id = k.question_id WHERE k.user_id = m.user_id AND q.lesson_id = m.lesson_id AND k.streak >= 2) AS mastered
    FROM mastery m WHERE m.lesson_id = ?`).bind(lessonId).all()).results;
  const upd = rows.map(r => env.DB.prepare('UPDATE mastery SET pct = ? WHERE user_id = ? AND lesson_id = ?').bind(pctOf(r.mastered, n), r.user_id, lessonId));
  for (let i = 0; i < upd.length; i += 50) await env.DB.batch(upd.slice(i, i + 50));
}
