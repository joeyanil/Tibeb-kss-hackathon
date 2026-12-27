// THE AI JOB: what happens between "Upload" and "Needs your review".
// The server works through these steps and saves its place after every unit of work, so a closed page or a
// restart picks up where it stopped. The page reads the job from GET /api/lessons/:id.
//   upload    (done by the upload request)  the file is stored and its text is read
//   read      counts of paragraphs and words
//   concepts  one AI call: the key ideas of the lesson and a title
//   write     AI calls of up to 5 questions each; each valid question is saved as soon as it arrives
//   check     no AI: every question's source sentence must be in the file word for word, or it is dropped
//   extras    AI calls of 4 questions each: a hidden extra for every question (same idea, another angle, a little deeper). Set 1 = questions + extras
//   twins     AI calls of 4 questions each: a hidden twin for every Set 1 question (same fact, new wording, new choices). Set 2 = the twins
//   hints     AI calls of 4 questions each: a hint for every wrong option
import { askJson, AiError, readImageText, aiLimit } from './providers.js';
import * as P from './prompts.js';
import { LIMITS as L } from './brief.js';
import { norm, sourceFound, paragraphs } from './extract.js';
import { now, rid, str, allow, direct } from '../lib/util.js';
import { SUBJECT_NAMES, STREAMS } from '../lib/school.js';
import { recalcLesson } from '../routes/student.js';
import { refreshNote } from './notes.js';

export const STEPS = ['upload', 'read', 'concepts', 'write', 'check', 'extras', 'twins', 'hints'];
export const newJob = () => ({ steps: Object.fromEntries(STEPS.map(k => [k, { state: 'wait', done: 0, total: 0, note: '' }])), log: [], error: null, retries: {}, concepts: [], dry: 0, title: '', twinTry: {}, extraTry: {} });
const say = (job, text) => { job.log.push({ at: now(), text }); if (job.log.length > 30) job.log.shift(); };
// share `n` questions between ideas by weight (largest remainder); with fewer questions than ideas the heaviest ideas win
function allocate(n, w) {
  const tot = w.reduce((a, b) => a + b, 0), raw = w.map(x => (x / tot) * n), out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), w[i], i]).sort((a, b) => b[0] - a[0] || b[1] - a[1] || a[2] - b[2]).forEach(([, , i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

// ---- context the AI is told about every lesson
export async function lessonContext(env, l) {
  const t = await env.DB.prepare('SELECT first_name, last_name FROM users WHERE id = ?').bind(l.teacher_id).first();
  let ins = []; const m = await env.DB.prepare("SELECT text FROM messages WHERE lesson_id = ? AND who = 'teacher' ORDER BY at").bind(l.id).all(); ins = m.results.map(x => x.text);
  return { school: env.SCHOOL_NAME, grade: l.grade, stream: l.stream ? ({ natural: 'Natural Science', social: 'Social Science' })[l.stream] : null,
    key: l.subject_k, subject: SUBJECT_NAMES[l.subject_k] || l.subject_k, teacherNote: l.note || '', instructions: ins, teacher: ((t?.first_name || '') + ' ' + (t?.last_name || '')).trim() };
}
export async function lessonText(env, id) {
  const r = await env.DB.prepare('SELECT chunk FROM lesson_text WHERE lesson_id = ? ORDER BY idx').bind(id).all();
  return r.results.map(x => x.chunk).join('');
}
// The AI sees at most ~24,000 characters at once. For long lessons we pick the paragraphs that fit the idea.
const WINDOW = 24000;
export function windowFor(text, focus) {
  if (text.length <= WINDOW) return text;
  const ps = paragraphs(text), want = new Set(norm(focus || '').split(' ').filter(w => w.length > 3));
  const scored = ps.map((p, i) => ({ i, p, s: want.size ? norm(p).split(' ').filter(w => want.has(w)).length : 0 }));
  const keep = new Set(); let size = 0;
  for (const x of [...scored].sort((a, b) => b.s - a.s || a.i - b.i)) { if (size + x.p.length > WINDOW) continue; keep.add(x.i); size += x.p.length + 1; }
  return ps.filter((_, i) => keep.has(i)).join('\n');
}

// ---- checks on what the AI returns (anything that does not pass is thrown away)
// plain text only: no markdown, no tags, no "A)" in front of options
export const plain = x => String(x == null ? '' : x).replace(/<[^>]*>/g, '').replace(/\*\*|`|^#+\s*|^[-*•]\s+/g, '').replace(/\s+/g, ' ').trim();
const noPrefix = x => x.replace(/^(?:\(?[A-Da-d]\)|[A-Da-d][.):]|\d{1,2}[.)])\s+/, '');
const BAD_OPTION = /\b(all|none) of (the|these) (above|options|answers)\b|\bboth (a|b|c|d)\b|\b(a|b|c|d) and (a|b|c|d)\b|\bnot given\b/i;
const BAD_TEXT = /\b(option|choice|answer) [a-d]\b|\bthe (above|previous|following) (question|passage|text)\b|\bas (above|mentioned above)\b/i;
// our school writes direct and exam-style questions only: no made-up stories
const BAD_STORY = /^(imagine|suppose|a (farmer|student|teacher|scientist|doctor|boy|girl|man|woman|child|lizard|hen)\b)|\bwhat would happen (if|when)\b/i;
export function cleanQuestion(q) {
  try {
    const text = plain(q.text), why = direct(plain(q.why)), quote = String(q.quote || '').replace(/\s+/g, ' ').trim();
    if (text.length < 8 || text.length > L.question || why.length < 5 || why.length > L.why || quote.length < 12 || quote.length > L.quote) return null;
    if (BAD_TEXT.test(text) || BAD_STORY.test(text) || (text.match(/\b(not|except|never|no|cannot)\b/gi) || []).length > 1) return null;
    if (!Array.isArray(q.options) || q.options.length !== 4) return null;
    const options = q.options.map(o => noPrefix(plain(o)));
    if (options.some(o => !o || o.length > L.option || BAD_OPTION.test(o))) return null;
    if (new Set(options.map(norm)).size !== 4) return null;
    const answer = Number.isInteger(q.answer) ? q.answer : parseInt(q.answer, 10);
    if (!(answer >= 0 && answer <= 3)) return null;
    return { concept: plain(q.concept).slice(0, L.concept), text, options, answer, why, quote };
  } catch (e) { return null; }
}
const teacherAsked = ctx => [ctx.teacherNote, ...ctx.instructions.slice(-5)].filter(Boolean).join(' | ');
const askQuestions = (env, ctx, prompt) => askJson(env, { system: P.system(ctx), user: prompt, max: 3500, writing: true,
  check: j => { const a = Array.isArray(j.questions) ? j.questions : j.question ? [j.question] : []; const c = a.map(cleanQuestion).filter(Boolean); if (!c.length) throw new Error('no valid question'); return c; } });

// ---- a second look at every new question: the AI is NOT told the marked answer and works it out from the sentences around the quote.
// A question is kept only when it picks the same option. "None" or "more than one" throws the question away.
// If this call cannot run, nothing is saved and the step is tried again later.
function evidence(text, list) {
  // found by position, not by line: PDF sentences often wrap over several lines
  const flat = text.replace(/\s+/g, ' '), low = flat.toLowerCase().replace(/[‘’‛`´]/g, "'").replace(/[“”„]/g, '"').replace(/[–—‑]/g, '-'), spans = [];
  for (const q of list) {
    const k = norm(q.quote), i = low.indexOf(k);
    if (i < 0) return windowFor(text, list.map(x => x.text + ' ' + x.quote).join(' '));
    spans.push([Math.max(0, i - 700), Math.min(flat.length, i + k.length + 700)]);
  }
  const merged = [];
  for (const x of spans.sort((a, b) => a[0] - b[0])) { const last = merged[merged.length - 1]; if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]); else merged.push(x); }
  return merged.map(([a, b]) => flat.slice(a, b)).join('\n');
}
export async function answersHold(env, ctx, text, list) {
  if (!list.length) return [];
  const { data } = await askJson(env, { system: P.system(ctx), user: P.verify(evidence(text, list), list), max: 1500,
    check: j => { if (!Array.isArray(j.answers)) throw new Error('no answers'); return j.answers; } });
  const got = new Map(data.filter(x => x && Number.isInteger(x.i)).map(x => [x.i, Number(x.answer)]));
  return list.map((q, i) => got.get(i) === q.answer);
}

async function insertQuestions(env, lessonId, list, twinOf, extraOf) {
  const pos = (await env.DB.prepare('SELECT COALESCE(MAX(pos), 0) AS m FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(lessonId).first()).m;
  const ids = [];
  await env.DB.batch(list.map((q, i) => { const id = rid('q'); ids.push(id);
    return env.DB.prepare('INSERT INTO questions (id, lesson_id, pos, concept, text, options, answer, why, quote, state, created_at, twin_of, extra, extra_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, \'new\', ?, ?, ?, ?)')
      .bind(id, lessonId, twinOf || extraOf ? 0 : pos + i + 1, q.concept, q.text, JSON.stringify(q.options), q.answer, q.why, q.quote, now(), twinOf ? twinOf[i] : null, extraOf ? 1 : 0, extraOf ? extraOf[i] : null); }));
  return ids;
}

// ---- ask for hints for these question rows. Returns how many got hints.
export async function writeHints(env, ctx, rows) {
  const qs = rows.map(r => ({ text: r.text, options: JSON.parse(r.options), answer: r.answer, quote: r.quote }));
  const { data } = await askJson(env, { system: P.system(ctx), user: P.hints(qs), max: 3000,
    check: j => { if (!Array.isArray(j.hints)) throw new Error('no hints'); return j.hints; } });
  let n = 0;
  for (const h of data) {
    const row = rows[h.i]; if (!row || !Array.isArray(h.hints) || h.hints.length !== 4) continue;
    const right = norm(JSON.parse(row.options)[row.answer]);
    // a hint may not be longer than the limit, and may not give the right option away
    const hints = h.hints.map((x, k) => { if (k === row.answer || typeof x !== 'string') return null; const t = direct(plain(x)); if (!t || t.length > L.hint + 40) return null; if (right.length >= 4 && norm(t).includes(right)) return null; if (/correct answer is|the answer is/i.test(t)) return null; return t; });
    await env.DB.prepare('UPDATE questions SET hints = ? WHERE id = ?').bind(JSON.stringify(hints), row.id).run(); n++;
  }
  return n;
}

// how many times the AI has tried a question's extra / twin. After 3 tries it is let go, so one hard question cannot hold up publishing.
export async function bumpTry(env, lessonId, kind, ids) {
  const l = await env.DB.prepare('SELECT job FROM lessons WHERE id = ?').bind(lessonId).first(); if (!l) return;
  const job = l.job ? JSON.parse(l.job) : newJob(); job[kind] = job[kind] || {};
  for (const id of ids) job[kind][id] = (job[kind][id] || 0) + 1;
  await env.DB.prepare('UPDATE lessons SET job = ? WHERE id = ?').bind(JSON.stringify(job), lessonId).run();
}
export async function clearTries(env, lessonId) {
  const l = await env.DB.prepare('SELECT job FROM lessons WHERE id = ?').bind(lessonId).first(); if (!l || !l.job) return;
  const job = JSON.parse(l.job); job.extraTry = {}; job.twinTry = {}; await env.DB.prepare('UPDATE lessons SET job = ? WHERE id = ?').bind(JSON.stringify(job), lessonId).run();
}
const untried = async (env, lessonId, kind) => { const l = await env.DB.prepare('SELECT job FROM lessons WHERE id = ?').bind(lessonId).first(); const m = (l && l.job ? JSON.parse(l.job)[kind] : null) || {}; return r => (m[r.id] || 0) < 3; };

// ---- extras: for every question the teacher reviews, one hidden extra that goes deeper into the same idea (Set 1 = questions + extras)
export const needExtra = (env, lessonId, limit) => env.DB.prepare('SELECT * FROM questions q WHERE q.lesson_id = ? AND q.twin_of IS NULL AND q.extra = 0 AND NOT EXISTS (SELECT 1 FROM questions x WHERE x.extra_of = q.id) ORDER BY q.pos LIMIT ?').bind(lessonId, limit).all().then(r => r.results);
export async function makeExtras(env, l, ctx, text, rows) {
  if (!rows.length) return 0;
  const orig = rows.map(r => ({ id: r.id, concept: r.concept, text: r.text, options: JSON.parse(r.options), answer: r.answer, quote: r.quote }));
  const { data } = await askJson(env, { system: P.system(ctx), user: P.extras(windowFor(text, orig.map(o => o.text).join(' ')), orig), max: 3500, writing: true,
    check: j => { if (!Array.isArray(j.extras)) throw new Error('no extras'); return j.extras; } });
  const taken = new Set((await env.DB.prepare('SELECT text FROM questions WHERE lesson_id = ?').bind(l.id).all()).results.map(r => norm(r.text)));
  const good = [], of = [];
  for (const t of data) {
    const o = t && orig[t.i]; if (!o || of.includes(o.id)) continue;
    const c = cleanQuestion(t); if (!c || !sourceFound(c.quote, text)) continue;
    if (taken.has(norm(c.text)) || sameOptions(c.options, o.options)) continue;          // must be a real new question
    taken.add(norm(c.text)); good.push({ ...c, concept: o.concept || c.concept }); of.push(o.id);
  }
  for (let i = of.length - 1; i >= 0; i--) { const has = await env.DB.prepare('SELECT 1 AS x FROM questions WHERE extra_of = ?').bind(of[i]).first(); const still = await env.DB.prepare('SELECT 1 AS x FROM questions WHERE id = ?').bind(of[i]).first(); if (has || !still) { of.splice(i, 1); good.splice(i, 1); } }
  const holds = await answersHold(env, ctx, text, good), kept = good.filter((q, i) => holds[i]), keptOf = of.filter((x, i) => holds[i]);
  if (kept.length) await insertQuestions(env, l.id, kept, null, keptOf);
  return kept.length;
}
export async function refreshExtras(env, l) {
  if (!(await takeLock(env, 'x' + l.id, 90_000))) return false;
  try {
    const ctx = await lessonContext(env, l), text = await lessonText(env, l.id);
    for (let i = 0; i < 4; i++) { const ok = await untried(env, l.id, 'extraTry'); const rows = (await needExtra(env, l.id, 40)).filter(ok).slice(0, 4); if (!rows.length) break; await bumpTry(env, l.id, 'extraTry', rows.map(r => r.id)); if (!(await makeExtras(env, l, ctx, text, rows))) break; }
    const nh = (await env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ? AND extra = 1 AND hints IS NULL LIMIT 4').bind(l.id).all()).results;
    if (nh.length) { try { await writeHints(env, ctx, nh); } catch (e) {} }
  } catch (e) { /* the cron tries again */ }
  await env.DB.prepare('DELETE FROM rate_limits WHERE k = ?').bind(lockKey('x' + l.id)).run();
}

// ---- twins: one hidden twin for every question that has none. Returns how many were made.
const sameOptions = (a, b) => { const x = new Set(a.map(norm)); return b.filter(o => x.has(norm(o))).length > 2; };
export async function makeTwins(env, l, ctx, text, rows) {
  if (!rows.length) return 0;
  const orig = rows.map(r => ({ id: r.id, concept: r.concept, text: r.text, options: JSON.parse(r.options), answer: r.answer, quote: r.quote }));
  const { data } = await askJson(env, { system: P.system(ctx), user: P.twins(windowFor(text, orig.map(o => o.text).join(' ')), orig), max: 3500, writing: true,
    check: j => { if (!Array.isArray(j.twins)) throw new Error('no twins'); return j.twins; } });
  const good = [], of = [];
  for (const t of data) {
    const o = t && orig[t.i]; if (!o || of.includes(o.id)) continue;
    const c = cleanQuestion(t); if (!c || !sourceFound(c.quote, text)) continue;
    if (norm(c.text) === norm(o.text) || sameOptions(c.options, o.options)) continue;     // must be a real new question, not the same one reshuffled
    good.push({ ...c, concept: o.concept || c.concept }); of.push(o.id);
  }
  // a question that got a twin while the AI was thinking (another run, or a teacher edit) is not given a second one
  for (let i = of.length - 1; i >= 0; i--) { const has = await env.DB.prepare('SELECT 1 AS x FROM questions WHERE twin_of = ?').bind(of[i]).first(); const still = await env.DB.prepare('SELECT 1 AS x FROM questions WHERE id = ?').bind(of[i]).first(); if (has || !still) { of.splice(i, 1); good.splice(i, 1); } }
  const holds = await answersHold(env, ctx, text, good), kept = good.filter((q, i) => holds[i]), keptOf = of.filter((x, i) => holds[i]);
  if (kept.length) await insertQuestions(env, l.id, kept, keptOf);
  return kept.length;
}
// originals that have no twin yet (new, changed, or the AI has not got to them)
export const needTwin = (env, lessonId, limit) => env.DB.prepare('SELECT * FROM questions q WHERE q.lesson_id = ? AND q.twin_of IS NULL AND NOT EXISTS (SELECT 1 FROM questions t WHERE t.twin_of = q.id) ORDER BY q.pos LIMIT ?').bind(lessonId, limit).all().then(r => r.results);
// only one run per lesson at a time: pressing "Try again" many times, a teacher edit and the cron cannot write the same twins twice
const lockKey = id => 'twinlock:' + id;
async function takeLock(env, id, ms) {
  const r = await env.DB.prepare('INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?, 1, ?, ?) ON CONFLICT(k) DO UPDATE SET locked_until = excluded.locked_until, at = excluded.at WHERE rate_limits.locked_until < ?')
    .bind(lockKey(id), now() + ms, now(), now()).run();
  return r.meta.changes > 0;
}
export async function refreshTwins(env, l) {
  if (!(await takeLock(env, l.id, 300_000))) return false;      // someone is already writing them: that run will finish the job
  try {
    const ctx = await lessonContext(env, l), text = await lessonText(env, l.id);
    for (let i = 0; i < 4; i++) {
      const ok = await untried(env, l.id, 'twinTry'); const rows = (await needTwin(env, l.id, 40)).filter(ok).slice(0, 4); if (!rows.length) break;
      await bumpTry(env, l.id, 'twinTry', rows.map(r => r.id));
      const made = await makeTwins(env, l, ctx, text, rows);
      const tw = await env.DB.prepare(`SELECT * FROM questions WHERE twin_of IN (${rows.map(() => '?').join(',')}) AND hints IS NULL`).bind(...rows.map(r => r.id)).all();
      if (tw.results.length) { try { await writeHints(env, ctx, tw.results); } catch (e) {} }
      if (!made) break;
    }
  } catch (e) { /* the cron tries again */ }
  await env.DB.prepare('DELETE FROM rate_limits WHERE k = ?').bind(lockKey(l.id)).run();
  const cur = await env.DB.prepare('SELECT status FROM lessons WHERE id = ?').bind(l.id).first();
  if (cur && cur.status === 'published') await recalcLesson(env, l.id);    // a new twin is new to every student, so their meters are worked out again
}
// extras first (Set 1), then the twins of everything in Set 1
export async function refreshDerived(env, l) { await refreshExtras(env, l); await refreshTwins(env, l); }
// a question changed: its twin is out of date, so it is removed and the AI writes a new one from the new version
// (it also removes the extra question written from it, and that extra's twin: they were written from the old version)
export const resetTwin = (env, qid) => env.DB.batch([
  env.DB.prepare('DELETE FROM questions WHERE twin_of IN (SELECT id FROM questions WHERE extra_of = ?)').bind(qid),
  env.DB.prepare('DELETE FROM questions WHERE extra_of = ?').bind(qid),
  env.DB.prepare('DELETE FROM questions WHERE twin_of = ?').bind(qid)
]);

// ---- add questions after the job (teacher asks in the chat). Uses the same rules.
export async function addQuestions(env, l, count, about) {
  const text = await lessonText(env, l.id), ctx = await lessonContext(env, l);
  const have = (await env.DB.prepare('SELECT text FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).all()).results.map(r => r.text);
  const { data } = await askQuestions(env, ctx, P.write(windowFor(text, about), about || 'the whole lesson', count, have, teacherAsked(ctx)));
  const found = data.filter(q => sourceFound(q.quote, text)).slice(0, count), holds = await answersHold(env, ctx, text, found), ok = found.filter((q, i) => holds[i]);
  if (!ok.length) return 0;
  const ids = await insertQuestions(env, l.id, ok);
  try { const rows = (await env.DB.prepare(`SELECT * FROM questions WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results; await writeHints(env, ctx, rows); } catch (e) {}
  await refreshDerived(env, l);
  return ok.length;
}
export async function rewriteQuestion(env, l, row, instruction) {
  const text = await lessonText(env, l.id), ctx = await lessonContext(env, l);
  const q0 = { text: row.text, options: JSON.parse(row.options), answer: row.answer, quote: row.quote, why: row.why, concept: row.concept };
  let q = null, problem = '';
  for (let k = 0; k < 2 && !q; k++) {                         // write it, then check it against what the teacher asked; one more try if it does not fit
    const { data } = await askQuestions(env, ctx, P.rewrite(windowFor(text, row.text), q0, instruction + (problem ? ' (Your last try was rejected: ' + problem + ')' : '')));
    const c = data[0]; if (!c || !sourceFound(c.quote, text)) { problem = 'the quote must be copied exactly from the lesson text'; continue; }
    try {
      const { data: v } = await askJson(env, { system: P.system(ctx), user: P.judge(windowFor(text, c.quote), c, instruction), max: 200, check: j => ({ ok: j.ok === true, problem: String(j.problem || '').slice(0, 200) }) });
      if (v.ok) q = c; else problem = v.problem || 'it does not do what the teacher asked';
    } catch (e) { if (e instanceof AiError) q = c; else throw e; }            // if the second look cannot run, the checked question is still used
  }
  if (!q) return false;
  await env.DB.prepare('UPDATE questions SET text=?, options=?, answer=?, why=?, quote=?, hints=NULL, state=\'new\', edited=0 WHERE id=?').bind(q.text, JSON.stringify(q.options), q.answer, q.why, q.quote, row.id).run();
  try { await writeHints(env, ctx, [{ id: row.id, ...q, options: JSON.stringify(q.options) }]); } catch (e) {}
  await resetTwin(env, row.id); await refreshDerived(env, l);
  return true;
}

// ---- the lock: only one worker moves a job at a time
async function lock(env, id) {
  const r = await env.DB.prepare('INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?, 0, ?, ?) ON CONFLICT(k) DO UPDATE SET locked_until = excluded.locked_until WHERE rate_limits.locked_until < ?')
    .bind('job:' + id, now() + 180_000, now(), now()).run();
  return r.meta.changes > 0;
}
const unlock = (env, id) => env.DB.prepare('DELETE FROM rate_limits WHERE k = ?').bind('job:' + id).run();
const save = (env, id, job) => env.DB.prepare('UPDATE lessons SET job = ? WHERE id = ?').bind(JSON.stringify(job), id).run();

const UNITS = {
  async read(env, l, job, text) {
    if (job.images) {                                              // photos: read them one at a time, then delete each one
      const rows = (await env.DB.prepare('SELECT idx, mime, data FROM lesson_images WHERE lesson_id = ? ORDER BY idx LIMIT 4').bind(l.id).all()).results || [];
      if (rows.length) {                                           // up to 4 photos at the same time
        const s = job.steps.read; s.state = 'run'; s.total = job.images;
        const rs = await Promise.allSettled(rows.map(async row => {
          const t = await readImageText(env, row), ok = t && !/^UNREADABLE\b/i.test(t) && t.length > 15;
          await env.DB.batch([
            ...(ok ? [env.DB.prepare('INSERT OR REPLACE INTO lesson_text (lesson_id, idx, chunk) VALUES (?, ?, ?)').bind(l.id, 1000 + row.idx, (row.idx ? '\n\n' : '') + t + '\n\n')] : []),
            env.DB.prepare('DELETE FROM lesson_images WHERE lesson_id = ? AND idx = ?').bind(l.id, row.idx)]);
          return ok;
        }));
        const bad = rs.find(r => r.status === 'rejected');
        let okN = 0; rs.forEach((r, i) => { if (r.status !== 'fulfilled') return; if (r.value) okN++; else job.skipped = (job.skipped || []).concat(rows[i].idx + 1); });
        const left = (await env.DB.prepare('SELECT COUNT(*) AS n FROM lesson_images WHERE lesson_id = ?').bind(l.id).first()).n;
        s.done = job.images - left; s.note = '';
        if (okN) say(job, s.done + ' of ' + job.images + ' photos read.');
        if (bad && rs.every(r => r.status === 'rejected')) throw bad.reason;
        return;
      }
      text = await lessonText(env, l.id);
      if (!text.trim()) throw Object.assign(new Error('unreadable'), { unreadable: true });
    }
    const ps = paragraphs(text), w = (text.match(/\S+/g) || []).length;
    Object.assign(job.steps.read, { state: 'done', done: ps.length, total: ps.length, note: plural(w, 'word', 'words') + (job.images ? ' from ' + plural(job.images - (job.skipped || []).length, 'photo', 'photos') : ' in ' + plural(ps.length, 'paragraph', 'paragraphs')) });
    say(job, 'Read ' + job.steps.read.note + '.');
  },
  async concepts(env, l, job, text, ctx) {
    const s = job.steps.concepts; s.state = 'run';
    const { data, provider } = await askJson(env, { system: P.system(ctx), user: P.concepts(windowFor(text, '')), max: 1800,
      check: j => {
        if (j.usable === false) return { usable: false, reason: plain(j.reason).slice(0, 200), concepts: [], title: '' };
        const c = (Array.isArray(j.concepts) ? j.concepts : []).map(x => ({ name: plain(x.name).slice(0, L.concept), summary: plain(x.summary).slice(0, 240), weight: Math.min(3, Math.max(1, parseInt(x.weight, 10) || 2)) })).filter(x => x.name).slice(0, 10);
        if (c.length < 1) throw new Error('no concepts');
        return { usable: true, concepts: c, title: plain(j.title).slice(0, L.title) };
      } });
    if (!data.usable) { const e = new Error('not_lesson'); e.notLesson = data.reason; throw e; }
    job.concepts = data.concepts; job.title = data.title; job.plan = allocate(l.count_asked, data.concepts.map(c => c.weight));
    Object.assign(s, { state: 'done', done: data.concepts.length, total: data.concepts.length, note: plural(data.concepts.length, 'idea', 'ideas') + ': ' + data.concepts.map(c => c.name).join(', ') });
    say(job, 'Found ' + s.note + '. (' + provider + ')');
  },
  async write(env, l, job, text, ctx) {
    const s = job.steps.write, asked = l.count_asked, done = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).first()).n;
    s.total = asked; s.done = done; s.state = 'run';
    if (done >= asked || job.dry >= 3) { s.state = 'done'; s.note = plural(done, 'question', 'questions') + ' written'; if (done < asked) { l.short = 1; say(job, 'Your file had enough material for ' + done + ' of the ' + asked + ' questions you asked for.'); } return; }
    const cs = job.concepts.length ? job.concepts : [{ name: 'the whole lesson', summary: '' }], plan = job.plan && job.plan.length === cs.length ? job.plan : cs.map(() => Math.ceil(asked / cs.length));
    let cum = 0, idx = cs.length - 1; for (let i = 0; i < cs.length; i++) { cum += plan[i]; if (done < cum) { idx = i; break; } }
    const upTo = plan.slice(0, idx + 1).reduce((a, b) => a + b, 0), n = Math.max(1, Math.min(upTo - done, asked - done, 5)), c = cs[idx];
    const have = (await env.DB.prepare('SELECT text FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).all()).results.map(r => r.text);
    try {
      const { data, provider } = await askQuestions(env, ctx, P.write(windowFor(text, c.name + ' ' + c.summary), c.name, n, have, teacherAsked(ctx)));
      const first = data.slice(0, n).filter(q => sourceFound(q.quote, text)), holds = await answersHold(env, ctx, text, first), ok = first.filter((q, i) => holds[i]);
      if (ok.length < n) say(job, 'Left out ' + plural(n - ok.length, 'question', 'questions') + ' that could not be confirmed from your file.');
      if (!ok.length) { job.dry++; return; }
      const ids = await insertQuestions(env, l.id, ok);
      job.dry = 0; s.done = done + ids.length; s.note = c.name; say(job, 'Wrote ' + plural(ids.length, 'question', 'questions') + ' on “' + c.name + '”. (' + provider + ')');
    } catch (e) {
      // an AI that answers with no usable question has run out of material: keep what is already written instead of failing the lesson
      if (!(e instanceof AiError) || (done > 0 && (e.tried || []).some(t => t.includes('no valid question')))) { job.dry++; return; }
      throw e;
    }
  },
  async check(env, l, job, text) {
    const s = job.steps.check, rows = (await env.DB.prepare('SELECT id, text, quote FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0 ORDER BY pos').bind(l.id).all()).results;
    const seen = new Set(), drop = [];
    for (const r of rows) { const k = norm(r.text); if (seen.has(k) || !sourceFound(r.quote, text)) drop.push(r); seen.add(k); }
    for (const d of drop) { await env.DB.prepare('DELETE FROM questions WHERE id = ?').bind(d.id).run(); }
    if (drop.length) say(job, 'Dropped ' + plural(drop.length, 'question', 'questions') + ': the source sentence is not in your file, or the question repeats another.');
    const kept = rows.length - drop.length; await renumber(env, l.id);
    Object.assign(s, { state: 'done', done: rows.length, total: rows.length, note: kept === rows.length ? 'All ' + kept + ' found in your file' : kept + ' of ' + rows.length + ' found in your file' });
    say(job, kept + ' of ' + rows.length + ' questions have their source sentence in your file.');
  },
  async extras(env, l, job, text, ctx) {
    const s = job.steps.extras, total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).first()).n;
    s.state = 'run'; s.total = total; job.extraTry = job.extraTry || {};
    const rows = (await needExtra(env, l.id, 60)).filter(r => (job.extraTry[r.id] || 0) < 3).slice(0, 4);
    const left = async () => total - (await needExtra(env, l.id, 500)).length;
    if (!rows.length) { s.done = await left(); Object.assign(s, { state: 'done', note: s.done + ' of ' + total + ' have an extra' }); say(job, 'Wrote the extra questions.'); if (s.done < total) say(job, 'Tibeb could not write an extra for ' + plural(total - s.done, 'question', 'questions') + '.'); return; }
    for (const r of rows) job.extraTry[r.id] = (job.extraTry[r.id] || 0) + 1;
    try { await makeExtras(env, l, ctx, text, rows); } catch (e) { say(job, 'Tibeb did not answer while writing extra questions.'); }
    s.done = await left(); s.note = s.done + ' of ' + total + ' done';
  },
  async twins(env, l, job, text, ctx) {
    const s = job.steps.twins, total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ? AND twin_of IS NULL').bind(l.id).first()).n;
    s.state = 'run'; s.total = total; job.twinTry = job.twinTry || {};
    const rows = (await needTwin(env, l.id, 40)).filter(r => (job.twinTry[r.id] || 0) < 3).slice(0, 4);
    const left = async () => total - (await needTwin(env, l.id, 500)).length;
    if (!rows.length) { s.done = await left(); Object.assign(s, { state: 'done', note: s.done + ' of ' + total + ' have a twin' }); say(job, 'Wrote the twin questions.'); return; }
    for (const r of rows) job.twinTry[r.id] = (job.twinTry[r.id] || 0) + 1;
    try { await makeTwins(env, l, ctx, text, rows); } catch (e) { say(job, 'Tibeb did not answer while writing twins.'); }
    s.done = await left(); s.note = s.done + ' of ' + total + ' done';
  },
  async hints(env, l, job, text, ctx) {
    const s = job.steps.hints, total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ?').bind(l.id).first()).n;
    const rows = (await env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ? AND hints IS NULL ORDER BY pos LIMIT 4').bind(l.id).all()).results;
    s.state = 'run'; s.total = total;
    if (!rows.length) { Object.assign(s, { state: 'done', done: total, note: 'Hints written' }); say(job, 'Wrote hints for wrong answers.'); return; }
    try { await writeHints(env, ctx, rows); job.hintFail = 0; }
    catch (e) { if (!(e instanceof AiError)) throw e; job.hintFail = (job.hintFail || 0) + 1; if (job.hintFail >= 3) { for (const r of rows) await env.DB.prepare('UPDATE questions SET hints = ? WHERE id = ?').bind('[null,null,null,null]', r.id).run(); say(job, 'Could not write hints for ' + plural(rows.length, 'question', 'questions') + '.'); } else throw e; }
    s.done = total - (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ? AND hints IS NULL').bind(l.id).first()).n; s.note = s.done + ' of ' + total + ' done';
  }
};
export async function renumber(env, lessonId) {
  const rows = (await env.DB.prepare('SELECT id FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0 ORDER BY pos, created_at').bind(lessonId).all()).results;
  if (rows.length) await env.DB.batch(rows.map((r, i) => env.DB.prepare('UPDATE questions SET pos = ? WHERE id = ?').bind(i + 1, r.id)));
}

async function failJob(env, l, job, step, code, note) {
  job.steps[step].state = 'fail'; job.steps[step].note = note; job.error = { step, code };
  await env.DB.prepare('UPDATE lessons SET status = \'failed\', failure = ?, job = ? WHERE id = ?').bind(code, JSON.stringify(job), l.id).run();
}
async function finish(env, l, job) {
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).first()).n;
  if (!n) return failJob(env, l, job, 'check', 'nothing', 'None of the questions could be matched to your file, so none were kept.');
  const title = !l.title || l.ai_title ? job.title || l.file_name : l.title;
  const short = n < l.count_asked ? ' Your file only had enough material for ' + n + ' of the ' + l.count_asked + ' you asked for.' : '';
  const per = (await env.DB.prepare('SELECT concept, COUNT(*) AS n FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0 GROUP BY concept').bind(l.id).all()).results.filter(r => r.concept);
  const facts = '\n\nQuestions: ' + n + (per.length ? '\nCovers: ' + per.map(r => r.concept).slice(0, 6).join(', ') : '') + (n < l.count_asked ? '\nCheck first: you asked for ' + l.count_asked + ', but ' + (job.images ? 'the photos' : 'the file') + ' only had enough for ' + n + '.' : (per.filter(r => r.n === 1).length && per.length > 2 ? '\nCheck first: only 1 question on ' + per.filter(r => r.n === 1).slice(0, 2).map(r => r.concept).join(' and ') + '.' : '')) + '\n\nSwipe through and tell me what to change.';
  const tn = ((await env.DB.prepare('SELECT first_name FROM users WHERE id = ?').bind(l.teacher_id).first()) || {}).first_name || '';
  const hi = 'Hi' + (tn ? ' ' + tn : '') + '! ';
  let hello = hi + 'I wrote ' + plural(n, 'question', 'questions') + ' from your file.' + short + ' Tell me here if you want anything changed.';
  try {                                                         // Tibeb's own short note to the teacher (falls back to the plain line above)
    const ctx = await lessonContext(env, l), names = ((job.concepts || []).map(c => c.name)).slice(0, 6);
    const { data } = await Promise.race([
      askJson(env, { system: P.system(ctx), user: P.hello(title, names, n, l.count_asked, !!job.images), max: 300, check: j => { const r = String(j.reply || '').trim(); if (r.length < 20) throw new Error('short'); return { reply: r.slice(0, 480) }; } }),
      new Promise((_, no) => setTimeout(() => no(new Error('slow')), 9000))]);
    hello = hi + data.reply.replace(/\s+/g, ' ');
  } catch (e) {}
  hello += facts;
  await env.DB.batch([
    env.DB.prepare('UPDATE lessons SET status = \'review\', failure = NULL, title = ?, ai_title = ?, short = ?, finished_at = ?, job = ? WHERE id = ?').bind(title, !l.title || l.ai_title ? 1 : 0, short ? 1 : 0, now(), JSON.stringify(job), l.id),
    env.DB.prepare('INSERT INTO messages (id, lesson_id, who, text, at) VALUES (?, ?, \'ai\', ?, ?)').bind(rid('m'), l.id, hello, now())
  ]);
}

// Moves a job forward for up to `budgetMs`. Safe to call many times, from the page or from the cron.
export async function advance(env, id, budgetMs = 22_000) {
  if (!(await lock(env, id))) return;
  const t0 = now(); let l, job;
  try {
    l = await env.DB.prepare('SELECT * FROM lessons WHERE id = ?').bind(id).first();
    if (!l || l.status !== 'generating') return;
    job = l.job ? JSON.parse(l.job) : newJob();
    for (const k of STEPS) job.steps[k] = job.steps[k] || { state: 'wait', done: 0, total: 0, note: '' };      // a job started before a step existed
    let text = await lessonText(env, id), ctx = await lessonContext(env, l);
    if (!text.trim() && !job.images) return failJob(env, l, job, 'read', 'unreadable', 'We could not find any text in this file. If it is a scan or a photo, upload a version with real text.');
    while (now() - t0 < budgetMs) {
      const next = STEPS.find(k => job.steps[k].state !== 'done');
      if (!next) { await finish(env, l, job); return; }
      try {
        await UNITS[next](env, l, job, text, ctx);
        if (next === 'read' && job.steps.read.state === 'done') text = await lessonText(env, id);
        job.retries[next] = 0; await save(env, id, job);
        if (l.short) await env.DB.prepare('UPDATE lessons SET short = 1 WHERE id = ?').bind(id).run();
      } catch (e) {
        if (e.unreadable) return failJob(env, l, job, 'read', 'unreadable', 'We could not read any text from these photos. Take them straight-on in good light, one page per photo, and try again.');
        if (e.notLesson !== undefined) return failJob(env, l, job, 'concepts', 'not_lesson', 'This file does not look like lesson material' + (e.notLesson ? ' (' + e.notLesson.replace(/\.$/, '') + ')' : '') + '. Upload the notes or chapter you teach from.');
        job.retries[next] = (job.retries[next] || 0) + 1; say(job, 'Tibeb got no answer, trying again.');
        if (e instanceof AiError && e.message === 'ai_limit') { const lim = await aiLimit(env); return failJob(env, l, job, next, 'ai_limit', 'Tibeb has used today\u2019s resource. It works again around ' + (lim.time || 'tomorrow morning') + '.'); }
        if (job.retries[next] >= 3) {
          const note = e instanceof AiError && e.message === 'ai_off' ? 'Tibeb is not set up yet. Ask the school owner to add the keys.' : e instanceof AiError ? 'Tibeb is busy right now. Try again in a few minutes.' : 'Something went wrong while Tibeb was working.';
          return failJob(env, l, job, next, e instanceof AiError ? 'ai_unavailable' : 'error', note);
        }
        await save(env, id, job); return;                     // the next poll or the cron tries again
      }
    }
  } finally { await unlock(env, id); }
}
export async function advanceStuck(env) {
  await env.DB.prepare("DELETE FROM lesson_images WHERE lesson_id IN (SELECT id FROM lessons WHERE status != 'generating')").run();       // photos are never kept

  const r = await env.DB.prepare('SELECT id FROM lessons WHERE status = \'generating\' ORDER BY created_at LIMIT 3').all();
  for (const x of r.results) await advance(env, x.id, 20_000);
  // lessons that are checked or live but have questions without a twin (a teacher edit, or the AI was busy)
  const t = await env.DB.prepare(`SELECT DISTINCT l.* FROM lessons l JOIN questions q ON q.lesson_id = l.id AND q.twin_of IS NULL
    WHERE l.status IN ('review', 'published') AND NOT EXISTS (SELECT 1 FROM questions x WHERE x.twin_of = q.id) LIMIT 2`).all();
  for (const l of t.results) if (await allow(env.DB, 'twin:' + l.id, 6, 3_600_000)) await refreshDerived(env, l);
  const x = await env.DB.prepare(`SELECT l.* FROM lessons l WHERE l.status IN ('review', 'published') AND EXISTS (SELECT 1 FROM questions q WHERE q.lesson_id = l.id AND q.twin_of IS NULL AND q.extra = 0 AND NOT EXISTS (SELECT 1 FROM questions e WHERE e.extra_of = q.id)) LIMIT 2`).all();
  for (const l of x.results) if (await allow(env.DB, 'extra:' + l.id, 6, 3_600_000)) await refreshDerived(env, l);
  // study notes: start them for finished lessons, and carry on the ones that are still being written
  const nn = await env.DB.prepare(`SELECT l.* FROM lessons l LEFT JOIN notes n ON n.lesson_id = l.id WHERE l.status IN ('review', 'published') AND (n.lesson_id IS NULL OR n.state = 'writing') ORDER BY l.created_at LIMIT 2`).all();
  for (const l of nn.results) await refreshNote(env, l, 20_000);
}
