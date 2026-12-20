// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
// The teacher's side: upload, watch the AI work, check the questions, talk to the AI, publish.
import { json, body, fail, str, int, rid, now, allow, HOUR, waitLeft, touch, direct } from '../lib/util.js';
import { requireUser, requireVerified } from '../lib/auth.js';
import { SUBJECT_NAMES, SECTIONS } from '../lib/school.js';
import { teacherName } from '../lib/people.js';
import { sniff, extractText, chunks, MAX_FILE } from '../ai/extract.js';
import { imagesReady } from '../ai/providers.js';
const MAX_IMAGES = 10, MAX_IMAGE = 2_500_000;
import { newJob, clearTries, advance, addQuestions, rewriteQuestion, renumber, lessonText, lessonContext, refreshTwins, refreshDerived, resetTwin } from '../ai/pipeline.js';
import { refreshNote, noteRow, noteView, resetNote } from '../ai/notes.js';
import { askJson, AiError, aiStatus, aiLimit } from '../ai/providers.js';
import * as P from '../ai/prompts.js';
import { recalcLesson } from './student.js';

export const groupKey = l => String(l.grade) + (l.stream ? '-' + l.stream : '');
const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };

export function questionView(q) {
  return { id: q.id, text: q.text, options: jparse(q.options, []), answer: q.answer, why: direct(q.why), quote: q.quote, concept: q.concept || '', hints: (jparse(q.hints, null) || []).length ? jparse(q.hints, []).map(h => h && direct(h)) : null, state: q.state, edited: !!q.edited };
}
export async function lessonView(env, l, teacher) {
  const qs = (await env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0 ORDER BY pos').bind(l.id).all()).results;
  const ms = (await env.DB.prepare('SELECT who, text, acts, at FROM messages WHERE lesson_id = ? ORDER BY at').bind(l.id).all()).results;
  const t = teacher || await env.DB.prepare('SELECT first_name, last_name FROM users WHERE id = ?').bind(l.teacher_id).first();
  // what the AI still has to write. A question it already tried three times is let go, so this number can reach zero.
  const job = jparse(l.job, {}), tried = (m, id) => ((m || {})[id] || 0) >= 3;
  const set1 = (await env.DB.prepare('SELECT q.id, q.extra, EXISTS (SELECT 1 FROM questions x WHERE x.extra_of = q.id) AS hx, EXISTS (SELECT 1 FROM questions t WHERE t.twin_of = q.id) AS ht FROM questions q WHERE q.lesson_id = ? AND q.twin_of IS NULL').bind(l.id).all()).results;
  const extras = { total: qs.length, pending: set1.filter(q => !q.extra && !q.hx && !tried(job.extraTry, q.id)).length };
  const twins = { total: set1.length, pending: set1.filter(q => !q.ht && !tried(job.twinTry, q.id)).length };
  const studyNote = noteView(await noteRow(env, l.id));
  return { twins, extras, studyNote, id: l.id, title: l.title, aiTitle: !!l.ai_title, group: groupKey(l), subject: { k: l.subject_k, name: SUBJECT_NAMES[l.subject_k] || l.subject_k },
    sections: jparse(l.sections, []), note: l.note || '', count: l.count_asked, short: !!l.short, status: l.status, failure: l.failure,
    file: { name: l.file_name, size: l.file_size, type: l.file_type }, job: jparse(l.job, null), questions: qs.map(questionView),
    messages: ms.map(m => ({ from: m.who, text: m.text, acts: jparse(m.acts, []), at: m.at })), test: l.test_size ? { size: l.test_size, at: l.test_at } : null,
    createdAt: l.created_at, startedAt: l.created_at, publishedAt: l.published_at, teacherName: teacherName(t || {}) };
}
async function capped(req, cap) {
  const parts = []; let n = 0; const rd = req.body && req.body.getReader();
  while (rd) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > cap) { rd.cancel(); fail(413, 'too_big'); } parts.push(value); }
  return new Request(req.url, { method: req.method, headers: req.headers, body: new Blob(parts) });
}
async function mine(env, u, id) {
  const l = await env.DB.prepare('SELECT * FROM lessons WHERE id = ? AND teacher_id = ?').bind(id, u.id).first();
  if (!l) fail(404, 'missing');
  return l;
}
const teacher = async (env, req) => { const u = await requireUser(env, req, ['teacher']); requireVerified(u); return u; };
const reply = async (env, l, u) => json(await lessonView(env, await env.DB.prepare('SELECT * FROM lessons WHERE id = ?').bind(l.id).first(), u));

export const routes = [
  ['GET', '/api/ai/limit', async ({ env, req }) => { await teacher(env, req); return json(await aiLimit(env)); }],
  ['GET', '/api/lessons', async ({ env, req }) => {
    const u = await teacher(env, req);
    const rows = (await env.DB.prepare('SELECT * FROM lessons WHERE teacher_id = ? ORDER BY created_at DESC LIMIT 200').bind(u.id).all()).results;
    return json(await Promise.all(rows.map(l => lessonView(env, l, u))));
  }],

  // multipart: file + meta (JSON)
  ['POST', '/api/lessons', async ({ env, req: rq, ctx }) => {
    let req = rq;
    const u = await teacher(env, req);
    if (!aiStatus(env).ready) fail(503, 'ai_off');
    if (!(await allow(env.DB, 'up:' + u.id, 20, HOUR))) fail(429, 'slow_down');
    const clen = +req.headers.get('content-length'), CAP = MAX_FILE + 12_000_000; if (clen > CAP) fail(413, 'too_big');
    if (!clen) req = await capped(req, CAP);                   // no length announced: read it ourselves, and stop at the limit
    let fd; try { fd = await req.formData(); } catch (e) { fail(400, 'bad_input', { field: 'file' }); }
    let f = fd.get('file'); if (typeof f === 'string' || (f && !f.size)) f = null;
    const imgs = fd.getAll('images').filter(x => x && typeof x !== 'string');
    if (!f && !imgs.length) fail(400, 'bad_input', { field: 'file' });
    if (imgs.length > MAX_IMAGES) fail(413, 'too_many');
    if (imgs.length && !imagesReady(env)) fail(503, 'images_off');
    if (f && f.size > MAX_FILE) fail(413, 'too_big'); if (f && f.size < 20) fail(422, 'unreadable');
    const pics = [];                                                      // photos: checked by their first bytes, kept only until the AI has read them
    for (const im of imgs) {
      if (im.size > MAX_IMAGE) fail(413, 'too_big');
      const b = new Uint8Array(await im.arrayBuffer()), mime = b[0] === 0xFF && b[1] === 0xD8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[8] === 0x57 && b[9] === 0x45 ? 'image/webp' : null;
      if (!mime) fail(415, 'bad_type');
      let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      pics.push({ mime, data: btoa(bin) });
    }
    let m; try { m = JSON.parse(String(fd.get('meta') || '{}')); } catch (e) { fail(400, 'bad_input', { field: 'meta' }); }
    // what the teacher may teach comes from their own profile
    const group = str(m.group, { max: 12, name: 'group' }), gp = (JSON.parse(u.teacher_profile || '{}').groups || {})[group];
    if (!gp) fail(403, 'not_your_class');
    const k = str(m.subject, { max: 30, name: 'subject' }); if (!gp.subjects.some(s => s.k === k)) fail(403, 'not_your_class');
    const sections = [...new Set((m.sections || []).map(x => String(x).toUpperCase()))].filter(x => SECTIONS.includes(x));
    if (!sections.length || sections.some(x => !gp.sections.includes(x))) fail(403, 'not_your_class');
    const count = int(m.count ?? 10, { min: 3, max: 30, name: 'count' });
    const title = m.title ? str(m.title, { max: 120, name: 'title' }) : '', note = m.note ? str(m.note, { max: 500, name: 'note' }) : '';
    let type = 'images', text = '';
    if (f) {
      const bytes = new Uint8Array(await f.arrayBuffer()); type = sniff(bytes, f.name);
      if (!type) fail(415, 'bad_type');
      try { text = await extractText(bytes, type); } catch (e) { if (e.status) throw e; fail(422, 'unreadable'); }
    }
    const fileName = f ? f.name : (pics.length === 1 ? 'Photo' : 'Photos (' + pics.length + ')'), fileSize = f ? f.size : imgs.reduce((a, x) => a + x.size, 0);
    const [g, s] = group.split('-'), id = rid('l'), job = newJob();
    job.steps.upload = { state: 'done', done: 1, total: 1, note: Math.max(1, Math.round(fileSize / 1024)) + ' KB uploaded' };
    job.log.push({ at: now(), text: 'Uploaded ' + fileName.slice(0, 80) + '.' });
    if (pics.length) job.images = pics.length;
    const parts = chunks(text);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO lessons (id, teacher_id, title, ai_title, grade, stream, subject_k, sections, note, file_name, file_size, file_type, status, count_asked, job, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'generating\', ?, ?, ?)')
        .bind(id, u.id, title, title ? 0 : 1, +g, s || null, k, JSON.stringify(sections.sort()), note, fileName.slice(0, 120), fileSize, type, count, JSON.stringify(job), now()),
      ...parts.map((c, i) => env.DB.prepare('INSERT INTO lesson_text (lesson_id, idx, chunk) VALUES (?, ?, ?)').bind(id, i, c)),
      ...pics.map((p, i) => env.DB.prepare('INSERT INTO lesson_images (lesson_id, idx, mime, data) VALUES (?, ?, ?, ?)').bind(id, i, p.mime, p.data))
    ]);
    ctx.waitUntil(advance(env, id));
    return reply(env, { id }, u);
  }],

  ['GET', '/api/lessons/:id', async ({ env, req, params, ctx }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    if (l.status === 'generating') ctx.waitUntil(advance(env, l.id));           // this poll also moves the job along
    else if (['review', 'published'].includes(l.status)) { const n = await noteRow(env, l.id); if (!n || n.state === 'writing') ctx.waitUntil(refreshNote(env, l, 20_000)); }
    return json(await lessonView(env, l, u));
  }],

  ['PATCH', '/api/lessons/:id', async ({ env, req, params }) => {                  // rename
    const u = await teacher(env, req), l = await mine(env, u, params.id), b = await body(req);
    if (b.sections !== undefined) {                                            // change which sections can practise it (also after publishing)
      const gp = (JSON.parse(u.teacher_profile || '{}').groups || {})[groupKey(l)] || { sections: [] };
      const sections = [...new Set((Array.isArray(b.sections) ? b.sections : []).map(x => String(x).toUpperCase()))].filter(x => SECTIONS.includes(x));
      if (!sections.length) fail(400, 'bad_input', { field: 'sections' });
      if (sections.some(x => !gp.sections.includes(x))) fail(403, 'not_your_class');
      await env.DB.prepare('UPDATE lessons SET sections = ? WHERE id = ?').bind(JSON.stringify(sections.sort()), l.id).run();
    }
    if (b.title !== undefined) await env.DB.prepare('UPDATE lessons SET title = ?, ai_title = 0 WHERE id = ?').bind(str(b.title, { min: 1, max: 120, name: 'title' }), l.id).run();
    return reply(env, l, u);
  }],
  ['DELETE', '/api/lessons/:id', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    await env.DB.prepare('DELETE FROM lessons WHERE id = ?').bind(l.id).run(); return json({ ok: true });
  }],
  ['POST', '/api/lessons/:id/retry', async ({ env, req, params, ctx }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    if (l.status !== 'failed') fail(409, 'not_failed');
    const old = JSON.parse(l.job || '{}'), job = newJob(); job.steps.upload = old.steps?.upload || job.steps.upload; job.log.push({ at: now(), text: 'Trying again.' });
    await env.DB.batch([env.DB.prepare('DELETE FROM questions WHERE lesson_id = ?').bind(l.id), env.DB.prepare('DELETE FROM notes WHERE lesson_id = ?').bind(l.id), env.DB.prepare('UPDATE lessons SET status = \'generating\', failure = NULL, job = ? WHERE id = ?').bind(JSON.stringify(job), l.id)]);
    ctx.waitUntil(advance(env, l.id)); return reply(env, l, u);
  }],

  ['PATCH', '/api/lessons/:id/questions/:qid', async ({ env, req, params, ctx }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id), b = await body(req);
    const q = await env.DB.prepare('SELECT * FROM questions WHERE id = ? AND lesson_id = ?').bind(params.qid, l.id).first(); if (!q) fail(404, 'missing');
    const text = b.text !== undefined ? str(b.text, { min: 5, max: 400, name: 'text' }) : q.text;
    const why = b.why !== undefined ? str(b.why, { min: 3, max: 600, name: 'why' }) : q.why;
    let options = JSON.parse(q.options), answer = q.answer, hints = q.hints;
    if (b.options !== undefined) {
      if (!Array.isArray(b.options) || b.options.length !== 4) fail(400, 'bad_input', { field: 'options' });
      options = b.options.map(o => str(String(o), { min: 1, max: 240, name: 'options' }));
      if (new Set(options.map(o => o.toLowerCase())).size !== 4) fail(400, 'bad_input', { field: 'options' });
    }
    if (b.answer !== undefined) answer = int(b.answer, { min: 0, max: 3, name: 'answer' });
    if (answer !== q.answer) hints = null;                                          // hints belong to the old right answer
    const edited = (b.text !== undefined || b.options !== undefined || b.why !== undefined) ? 1 : q.edited;
    await env.DB.prepare('UPDATE questions SET text=?, options=?, answer=?, why=?, hints=?, edited=?, state=? WHERE id=?')
      .bind(text, JSON.stringify(options), answer, why, hints, edited, (b.state === 'ok' || edited) ? 'ok' : q.state, q.id).run();
    if (b.options !== undefined && b.hintsKeep !== true && JSON.stringify(options) !== q.options) await env.DB.prepare('UPDATE questions SET hints = NULL WHERE id = ?').bind(q.id).run();
    if (text !== q.text || JSON.stringify(options) !== q.options || answer !== q.answer || why !== q.why) {   // the twin is out of date: the AI writes a new one from the changed question
      await resetTwin(env, q.id); if (l.status === 'published') await recalcLesson(env, l.id);
      ctx.waitUntil(refreshDerived(env, l));
    }
    return reply(env, l, u);
  }],
  ['DELETE', '/api/lessons/:id/questions/:qid', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    if (!(await env.DB.prepare('SELECT 1 FROM questions WHERE id = ? AND lesson_id = ?').bind(params.qid, l.id).first())) fail(404, 'missing');
    await resetTwin(env, params.qid); await env.DB.prepare('DELETE FROM questions WHERE id = ? AND lesson_id = ?').bind(params.qid, l.id).run(); await renumber(env, l.id);
    if (l.status === 'published') await recalcLesson(env, l.id);
    return reply(env, l, u);
  }],
  ['POST', '/api/lessons/:id/approve', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    const b = (req.headers.get('content-type') || '').includes('json') ? await body(req) : {};
    const ids = Array.isArray(b.ids) ? b.ids.slice(0, 200).map(String) : null;      // a few approvals sent together
    if (ids) { if (ids.length) await env.DB.prepare('UPDATE questions SET state = \'ok\' WHERE lesson_id = ? AND id IN (' + ids.map(() => '?').join(',') + ')').bind(l.id, ...ids).run(); }
    else await env.DB.prepare('UPDATE questions SET state = \'ok\' WHERE lesson_id = ?').bind(l.id).run();
    return reply(env, l, u);
  }],
  // the AI is asked again to write the practice versions that are still missing
  ['POST', '/api/lessons/:id/twins', async ({ env, req, params, ctx }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    if (l.status === 'generating') fail(409, 'busy');
    const running = (await env.DB.prepare('SELECT 1 AS x FROM rate_limits WHERE k = ? AND locked_until > ?').bind('twinlock:' + l.id, now()).first());
    if (!running) ctx.waitUntil(clearTries(env, l.id).then(() => refreshDerived(env, l)));       // pressing it again while the AI works does nothing
    return json({ ok: true, running: !!running });
  }],
  // the study note the AI writes for students: the teacher can read it and ask for it again
  ['GET', '/api/lessons/:id/note', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id), n = await noteRow(env, l.id);
    return json({ ...noteView(n), body: n && n.state === 'ready' ? jparse(n.body, null) : null });
  }],
  ['POST', '/api/lessons/:id/note', async ({ env, req, params, ctx }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id), n = await noteRow(env, l.id);
    if (!['review', 'published'].includes(l.status)) fail(409, 'not_ready');
    if (n && n.state !== 'failed') return json(noteView(n));
    if (n) await resetNote(env, l.id, true);
    ctx.waitUntil(refreshNote(env, l, 20_000)); return json({ state: 'writing' });
  }],
  ['POST', '/api/lessons/:id/publish', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    if (!['review', 'published'].includes(l.status)) fail(409, 'not_ready');
    const c = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(state = \'ok\') AS ok FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).first();
    if (!c.n || c.ok !== c.n) fail(409, 'unchecked');
    if (l.status === 'review' && now() - (l.finished_at || 0) < 20 * 60_000) {          // the AI is still writing the extra and second-version questions; after 20 minutes it is let go with what it has
      const job = jparse(l.job, {}), tried = (m, id) => ((m || {})[id] || 0) >= 3;          // a question the AI already tried three times is let go
      const w = (await env.DB.prepare('SELECT q.id, q.extra, EXISTS (SELECT 1 FROM questions x WHERE x.extra_of = q.id) AS hx, EXISTS (SELECT 1 FROM questions t WHERE t.twin_of = q.id) AS ht FROM questions q WHERE q.lesson_id = ? AND q.twin_of IS NULL').bind(l.id).all()).results
        .filter(q => (!q.extra && !q.hx && !tried(job.extraTry, q.id)) || (!q.ht && !tried(job.twinTry, q.id)));
      if (w.length) fail(409, 'ai_busy');
    }                                // the server re-checks: every question must be checked
    await env.DB.prepare('UPDATE lessons SET status = \'published\', published_at = ? WHERE id = ?').bind(now(), l.id).run(); return reply(env, l, u);
  }],
  ['POST', '/api/lessons/:id/unpublish', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id);
    await env.DB.prepare('UPDATE lessons SET status = \'review\' WHERE id = ? AND status = \'published\'').bind(l.id).run(); return reply(env, l, u);
  }],
  ['PATCH', '/api/lessons/:id/test', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id), size = int((await body(req)).size, { min: 0, max: 20, name: 'size' });
    if (![0, 10, 20].includes(size)) fail(400, 'bad_input', { field: 'size' });
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0').bind(l.id).first()).n;
    if (size && n < size) fail(409, 'few');
    await env.DB.prepare('UPDATE lessons SET test_size = ?, test_at = ? WHERE id = ?').bind(size, size ? now() : null, l.id).run(); return reply(env, l, u);
  }],

  // ---- the chat. The AI answers in words and may ask for actions. The server checks and runs each action,
  // and the reply lists only what really changed.
  ['POST', '/api/lessons/:id/messages', async ({ env, req, params }) => {
    const u = await teacher(env, req), l = await mine(env, u, params.id), text = str((await body(req)).text, { min: 1, max: 500, name: 'text' });
    if (l.status === 'generating') fail(409, 'busy');
    if (!(await allow(env.DB, 'chat:' + u.id, 40, HOUR))) fail(429, 'slow_down');
    const qs = (await env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0 ORDER BY pos').bind(l.id).all()).results;
    const past = (await env.DB.prepare('SELECT who, text FROM messages WHERE lesson_id = ? ORDER BY at DESC LIMIT 8').bind(l.id).all()).results.reverse().filter((m, i) => !(i === 0 && /^Questions: /m.test(m.text)));   // the last few lines of this chat
    await env.DB.prepare('INSERT INTO messages (id, lesson_id, who, text, at) VALUES (?, ?, \'teacher\', ?, ?)').bind(rid('m'), l.id, text, now()).run();
    const ctx = await lessonContext(env, l), file = await lessonText(env, l.id);
    let say = '', acts = [];
    try {
      const { data } = await askJson(env, { system: P.system(ctx), user: P.chat(file.slice(0, 12000), qs, text, l.title, l.status, past), max: 800,
        check: j => ({ reply: String(j.reply || '').slice(0, 500), actions: (Array.isArray(j.actions) ? j.actions : []).slice(0, 5) }) });
      say = data.reply;
      for (const a of data.actions) {
        const done = await runAction(env, l, a, u).catch(() => null);
        if (done) acts.push(done);
      }
      if (data.actions.length && !acts.length) say += ' (I could not do that one. Check the question number, or the file may not have more material, or I could not make a question that fits what you asked.)';
    } catch (e) { say = e instanceof AiError && e.message === 'ai_limit' ? 'I have used today\u2019s resource. I work again around ' + ((await aiLimit(env)).time || 'tomorrow morning') + '.' : e instanceof AiError ? 'I am busy right now. Try again in a few minutes.' : 'Something went wrong. Please try again.'; }
    await env.DB.prepare('INSERT INTO messages (id, lesson_id, who, text, acts, at) VALUES (?, ?, \'ai\', ?, ?, ?)').bind(rid('m'), l.id, say || 'Done.', JSON.stringify(acts), now() + 1).run();
    return reply(env, l, u);
  }]
];

async function runAction(env, l, a, u) {
  const rows = () => env.DB.prepare('SELECT * FROM questions WHERE lesson_id = ? AND twin_of IS NULL AND extra = 0 ORDER BY pos').bind(l.id).all().then(r => r.results);
  if (a.type === 'remove_question') {
    const q = (await rows())[int(a.n, { min: 1, max: 500 }) - 1]; if (!q) return null;
    await resetTwin(env, q.id); await env.DB.prepare('DELETE FROM questions WHERE id = ?').bind(q.id).run(); await renumber(env, l.id); if (l.status === 'published') await recalcLesson(env, l.id); return 'Removed question ' + a.n;
  }
  if (a.type === 'add_questions') {
    const n = await addQuestions(env, l, int(a.count, { min: 1, max: 10 }), typeof a.about === 'string' ? a.about.slice(0, 80) : '');
    if (n && l.status === 'published') await recalcLesson(env, l.id);
    return n ? 'Added ' + n + (n === 1 ? ' question' : ' questions') : null;
  }
  if (a.type === 'rewrite_question') {
    const q = (await rows())[int(a.n, { min: 1, max: 500 }) - 1]; if (!q) return null;
    return (await rewriteQuestion(env, l, q, str(a.instruction, { min: 3, max: 200 }))) ? 'Rewrote question ' + a.n : null;
  }
  if (a.type === 'set_title') { await env.DB.prepare('UPDATE lessons SET title = ?, ai_title = 0 WHERE id = ?').bind(str(a.title, { min: 1, max: 120 }), l.id).run(); return 'Changed the title'; }
  return null;
}
