// INSIGHTS: what students got right and wrong, counted from real answers. Teachers only see their own lessons.
import { json, body, fail, now, sha256, HttpError } from '../lib/util.js';
import { LIMITS as L } from '../ai/brief.js';
import { requireUser, requireVerified } from '../lib/auth.js';
import { askJson, AiError } from '../ai/providers.js';
import * as P from '../ai/prompts.js';

const who = (r, alias) => ({ id: alias[r.uid], name: (r.first_name || 'Student') + (r.last_name ? ' ' + r.last_name.charAt(0) + '.' : ''), section: r.section || '', grade: r.grade || null, stream: r.stream || null });
const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };

// The browser sends the counts. Every word that goes to the AI is replaced by the matching text from this teacher's own
// lessons in the database, and anything that does not match is dropped, so no other text (such as a student's name) can get in.
async function fromDatabase(env, teacherId, facts) {
  const rows = (await env.DB.prepare(`SELECT l.title, q.concept, q.text, q.options, q.answer FROM lessons l JOIN questions q ON q.lesson_id = l.id WHERE l.teacher_id = ?`).bind(teacherId).all()).results;
  const cut = (x, n) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, n);
  facts.lessons = facts.lessons.filter(l => {
    const mine = rows.filter(r => cut(r.title, 80) === l.lesson);
    if (!mine.length) return false;
    const concepts = new Set(mine.map(r => cut(r.concept, 60)).filter(Boolean).concat('Other questions'));
    l.concepts = l.concepts.filter(c => concepts.has(c.name));
    l.mostMissedQuestions = l.mostMissedQuestions.flatMap(m => {
      const r = mine.find(x => cut(x.text, 160) === m.question); if (!r) return [];
      const opts = jparse(r.options, []).map(o => cut(o, 80));
      return [{ ...m, concept: cut(r.concept, 60), rightAnswer: opts[r.answer] || '', commonWrongAnswer: opts.includes(m.commonWrongAnswer) ? m.commonWrongAnswer : '' }];
    });
    return true;
  });
}

export const routes = [
  // the answers to this teacher's lessons, in the shape the Insights page reads
  ['GET', '/api/insights/events', async ({ env, req }) => {
    const u = await requireUser(env, req, ['teacher']); requireVerified(u);
    const cols = 'u.id AS uid, u.first_name, u.last_name, u.section, u.grade, u.stream';
    const a = (await env.DB.prepare(`SELECT a.lesson_id, a.question_id, a.correct, a.choice, a.at, a.kind, a.attempt, ${cols} FROM answers a JOIN lessons l ON l.id = a.lesson_id JOIN users u ON u.id = a.user_id
      WHERE l.teacher_id = ? AND a.kind = 'practice' ORDER BY a.at DESC LIMIT 15000`).bind(u.id).all()).results;
    const r = (await env.DB.prepare(`SELECT r.*, ${cols} FROM rounds r JOIN lessons l ON l.id = r.lesson_id JOIN users u ON u.id = r.user_id WHERE l.teacher_id = ? ORDER BY r.at DESC LIMIT 5000`).bind(u.id).all()).results;
    const t = (await env.DB.prepare(`SELECT tr.result, tr.lesson_id, tr.at, ${cols}, (SELECT events FROM test_sessions s WHERE s.user_id = tr.user_id AND s.lesson_id = tr.lesson_id ORDER BY s.started_at DESC LIMIT 1) AS ev
      FROM test_results tr JOIN lessons l ON l.id = tr.lesson_id JOIN users u ON u.id = tr.user_id WHERE l.teacher_id = ? ORDER BY tr.at DESC LIMIT 3000`).bind(u.id).all()).results;
    // the screen only needs a stable key per student, not the real internal id: a different, private key per teacher
    const alias = {};
    await Promise.all([...new Set([...a, ...r, ...t].map(x => x.uid))].map(async x => { alias[x] = (await sha256(u.id + ':' + x)).slice(0, 12); }));
    const events = [
      ...a.map(x => ({ type: 'answer', lesson: x.lesson_id, q: x.question_id, correct: !!x.correct, choice: x.choice, att: x.attempt || 1, who: who(x, alias), at: x.at })),
      ...r.map(x => ({ type: 'round', lesson: x.lesson_id, correct: x.correct, n: x.n, before: x.before_pct, after: x.after_pct, who: who(x, alias), at: x.at })),
      ...t.map(x => { const res = jparse(x.result, {}); return { type: 'test', lesson: x.lesson_id, correct: res.correct, n: res.total, secs: res.secsUsed, left: res.left || 0, who: who(x, alias), at: x.at,
        qs: (res.review || []).map(q => ({ id: q.src, ok: q.correct, ch: q.yours })) }; })
    ].sort((p, q) => p.at - q.at);
    return json(events);
  }],

  // The AI writes one short paragraph about COUNTED facts only (see ai/prompts.js analyze, docs/AI.md).
  // Made when the teacher opens Insights with at least 10 answers; the same counts are answered from the cache.
  ['POST', '/api/insights/analyze', async ({ env, req }) => {
    const u = await requireUser(env, req, ['teacher']); requireVerified(u);
    const f = (await body(req)).facts, num = (x, max = 1e6) => (Number.isFinite(+x) ? Math.max(0, Math.min(max, Math.round(+x))) : 0), str = (x, n) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, n);
    if (!f || typeof f !== 'object' || !Array.isArray(f.lessons)) fail(400, 'bad_input', { field: 'facts' });
    const facts = { answers: num(f.answers), wrongAnswers: num(f.wrong), students: num(f.students),
      lessons: f.lessons.slice(0, 8).map(l => ({ lesson: str(l.lesson, 80), answers: num(l.answers), wrongAnswers: num(l.wrong), studentsWhoMissedSomething: num(l.studentsMissed),
        concepts: (Array.isArray(l.concepts) ? l.concepts : []).slice(0, 8).map(c => ({ name: str(c.name, 60), answers: num(c.answers), wrongAnswers: num(c.wrong), studentsWhoMissedIt: num(c.studentsMissed) })).filter(c => c.name),
        mostMissedQuestions: (Array.isArray(l.mostMissed) ? l.mostMissed : []).slice(0, 4).map(q => ({ question: str(q.question, 160), concept: str(q.concept, 60), wrongAnswers: num(q.wrong), answers: num(q.answers), commonWrongAnswer: str(q.commonWrongAnswer, 80), rightAnswer: str(q.rightAnswer, 80) })) })).filter(l => l.lesson) };
    await fromDatabase(env, u.id, facts);
    if (facts.answers < 10 || !facts.lessons.length) fail(422, 'not_enough');
    const key = await sha256(u.id + JSON.stringify(facts)), hit = await env.DB.prepare('SELECT result FROM insight_cache WHERE key = ?').bind(key).first();
    if (hit) return json(JSON.parse(hit.result));
    const noNumbers = o => { const all = [o.overall, o.summary].concat(o.lessons.map(x => x.overall + ' ' + x.note)).join(' '); if (/\d|%|percent/i.test(all)) throw new Error('numbers in the analysis'); return o; };
    const titles = new Set(facts.lessons.map(l => l.lesson));
    try {
      const { data } = await askJson(env, { system: P.insightSystem, user: P.analyze(facts), max: 900,
        check: j => noNumbers({ overall: str(j.overall, 160), summary: str(j.summary, 560),
          lessons: (Array.isArray(j.lessons) ? j.lessons : []).filter(x => titles.has(x.lesson)).slice(0, 8).map(x => ({ lesson: x.lesson, overall: str(x.overall, 160), note: str(x.note, 480) })) }) });
      if (!data.summary) fail(503, 'ai_unavailable');
      await env.DB.batch([
        env.DB.prepare('INSERT OR REPLACE INTO insight_cache (key, teacher_id, result, at) VALUES (?, ?, ?, ?)').bind(key, u.id, JSON.stringify(data), now()),
        env.DB.prepare('DELETE FROM insight_cache WHERE teacher_id = ? AND key NOT IN (SELECT key FROM insight_cache WHERE teacher_id = ? ORDER BY at DESC LIMIT 30)').bind(u.id, u.id)]);
      return json(data);
    } catch (e) { if (e instanceof HttpError) throw e; fail(e instanceof AiError ? 503 : 500, 'ai_unavailable'); }
  }]
];
