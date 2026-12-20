// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
// THE STUDY NOTE: written by the AI for the students (not the teacher's file). One section per idea of the lesson, then a short
// opening, key points and word list. It is written in the background after the questions are done and it never blocks publishing.
// Every block is checked here: plain text only, sensible sizes, and any big number or year must be in the teacher's file.
import { askJson, AiError } from './providers.js';
import * as P from './prompts.js';
import { norm } from './extract.js';
import { now, direct } from '../lib/util.js';
import { lessonContext, lessonText, windowFor, plain } from './pipeline.js';

const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
const t = (x, max) => direct(plain(x)).slice(0, max);
const words = s => (String(s).match(/\S+/g) || []).length;
const LOCK = id => 'notelock:' + id;

// numbers of 3 or more digits (years, quantities) must come from the file; calculations in worked examples are allowed to make new numbers
const bigNumbers = s => (String(s).match(/\d[\d,.]*\d/g) || []).map(x => x.replace(/[,.]/g, '')).filter(x => x.length >= 3);
const fromFile = (s, textNorm) => bigNumbers(s).every(n => textNorm.includes(n));

export function cleanBlocks(blocks, text) {
  const tn = String(text).replace(/[,.](?=\d)/g, '').replace(/\s+/g, ' '), out = [];
  for (const b of Array.isArray(blocks) ? blocks : []) {
    if (!b || typeof b !== 'object') continue;
    let r = null;
    if (b.t === 'p') { const x = t(b.text, 800); if (x.length >= 20) r = { t: 'p', text: x }; }
    else if (b.t === 'tip') { const x = t(b.text, 400); if (x.length >= 10) r = { t: 'tip', text: x }; }
    else if (b.t === 'list' || b.t === 'steps') { const items = (Array.isArray(b.items) ? b.items : []).map(i => t(i, 320)).filter(i => i.length >= 3).slice(0, 10); if (items.length >= 2) r = { t: b.t, items }; }
    else if (b.t === 'terms') { const items = (Array.isArray(b.items) ? b.items : []).map(i => ({ term: t(i && i.term, 60), meaning: t(i && i.meaning, 300) })).filter(i => i.term && i.meaning).slice(0, 8); if (items.length) r = { t: 'terms', items }; }
    else if (b.t === 'formula') { const x = t(b.text, 200); if (x.length >= 3) r = { t: 'formula', text: x, note: t(b.note, 320) }; }
    else if (b.t === 'example') {
      const problem = t(b.problem, 500), steps = (Array.isArray(b.steps) ? b.steps : []).map(i => t(i, 300)).filter(Boolean).slice(0, 12), answer = t(b.answer, 240);
      if (problem && steps.length && answer) { r = { t: 'example', title: t(b.title, 80), problem, steps, answer }; out.push(r); continue; }      // worked examples make their own numbers
    }
    else if (b.t === 'table') {
      const head = (Array.isArray(b.head) ? b.head : []).map(x => t(x, 60)).slice(0, 4), cols = head.length;
      const rows = (Array.isArray(b.rows) ? b.rows : []).filter(Array.isArray).map(row => row.slice(0, cols).map(x => t(x, 140))).filter(row => row.length === cols && row.some(Boolean)).slice(0, 8);
      if (cols >= 2 && head.every(Boolean) && rows.length) r = { t: 'table', head, rows };
    }
    if (!r) continue;
    const flat = JSON.stringify(r).replace(/"[a-z]+":/g, ' ');
    if (r.t !== 'formula' && !fromFile(flat, tn)) continue;
    out.push(r);
  }
  return out;
}
const sectionWords = bl => words(JSON.stringify(bl).replace(/"[a-z]+":/g, ' '));

export async function noteRow(env, id) { return env.DB.prepare('SELECT * FROM notes WHERE lesson_id = ?').bind(id).first(); }
export function noteView(n) {
  if (!n) return { state: 'none' };
  const sections = jparse(n.sections, []), plan = jparse(n.plan, []);
  return { state: n.state, done: n.state === 'ready' ? plan.length : sections.length, total: plan.length };
}
export const resetNote = (env, id, keep) => keep
  ? env.DB.prepare("UPDATE notes SET state = 'writing', tries = 0, body = NULL, updated_at = ? WHERE lesson_id = ?").bind(now(), id).run()
  : env.DB.prepare('DELETE FROM notes WHERE lesson_id = ?').bind(id).run();

async function takeLock(env, id, ms) {
  const r = await env.DB.prepare('INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?, 1, ?, ?) ON CONFLICT(k) DO UPDATE SET locked_until = excluded.locked_until, at = excluded.at WHERE rate_limits.locked_until < ?')
    .bind(LOCK(id), now() + ms, now(), now()).run();
  return r.meta.changes > 0;
}

// Writes as many sections as the time allows. Safe to call again and again (page poll, cron): it carries on where it stopped.
export async function refreshNote(env, l, budgetMs = 20_000) {
  if (!(await takeLock(env, l.id, 70_000))) return;
  const t0 = now();
  try {
    let n = await noteRow(env, l.id);
    const job = jparse(l.job, {}), concepts = (job.concepts || []).filter(c => c && c.name).slice(0, 10);
    if (!n) {
      const plan = concepts.length ? concepts.map(c => ({ name: c.name, summary: c.summary || '' })) : [{ name: l.title || 'The lesson', summary: '' }];
      await env.DB.prepare('INSERT OR IGNORE INTO notes (lesson_id, state, plan, sections, tries, updated_at) VALUES (?, \'writing\', ?, \'[]\', 0, ?)').bind(l.id, JSON.stringify(plan), now()).run();
      n = await noteRow(env, l.id);
    }
    if (!n || n.state !== 'writing') return;
    const plan = jparse(n.plan, []), sections = jparse(n.sections, []), text = await lessonText(env, l.id), ctx = await lessonContext(env, l);
    let tries = n.tries;
    while (now() - t0 < budgetMs && tries < 6) {
      const idx = sections.length;
      try {
        if (idx < plan.length) {
          const c = plan[idx];
          const { data } = await askJson(env, { system: P.system(ctx), user: P.noteSection(windowFor(text, c.name + ' ' + c.summary), c, l.subject_k, idx + 1, plan.length), max: 3000,
            check: j => { const blocks = cleanBlocks(j.blocks, text); if (blocks.length < 3 || sectionWords(blocks) < 50) throw new Error('section too thin'); return { heading: t(j.heading, 80) || c.name, blocks }; } });
          sections.push(data);
          await env.DB.prepare('UPDATE notes SET sections = ?, tries = 0, updated_at = ? WHERE lesson_id = ?').bind(JSON.stringify(sections), now(), l.id).run(); tries = 0;
        } else {
          const { data } = await askJson(env, { system: P.system(ctx), user: P.noteOverview(sections, l.title), max: 1800,
            check: j => { const intro = t(j.intro, 500), keyPoints = (Array.isArray(j.keyPoints) ? j.keyPoints : []).map(x => t(x, 260)).filter(x => x.length > 8).slice(0, 10);
              if (intro.length < 20 || keyPoints.length < 3) throw new Error('overview too thin');
              const glossary = (Array.isArray(j.glossary) ? j.glossary : []).map(g => ({ term: t(g && g.term, 60), meaning: t(g && g.meaning, 300) })).filter(g => g.term && g.meaning).slice(0, 12);
              return { intro, keyPoints, glossary }; } });
          const body = { title: l.title, subject: l.subject_k, intro: data.intro, sections, keyPoints: data.keyPoints, glossary: data.glossary };
          await env.DB.prepare("UPDATE notes SET state = 'ready', body = ?, updated_at = ? WHERE lesson_id = ?").bind(JSON.stringify(body), now(), l.id).run();
          return;
        }
      } catch (e) {
        tries++; await env.DB.prepare('UPDATE notes SET tries = ?, updated_at = ? WHERE lesson_id = ?').bind(tries, now(), l.id).run();
        if (e instanceof AiError) break;                          // the AI is busy: the cron tries again in a minute
      }
    }
    if (tries >= 6) await env.DB.prepare("UPDATE notes SET state = 'failed', updated_at = ? WHERE lesson_id = ?").bind(now(), l.id).run();
  } catch (e) { /* the cron tries again */ }
  finally { await env.DB.prepare('DELETE FROM rate_limits WHERE k = ?').bind(LOCK(l.id)).run(); }
}
