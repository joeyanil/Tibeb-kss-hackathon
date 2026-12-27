// THE ASSISTANT: answers questions about the site. It runs on Cloudflare's AI and reads only what is written in ai/assistant.js.
import { json, body, fail, allow, HOUR, DAY } from '../lib/util.js';
const ip = req => req.headers.get('cf-connecting-ip') || 'local';
import { requireUser } from '../lib/auth.js';
import { systemPrompt, parseReply, chat } from '../ai/assistant.js';

const clean = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
// names stay on our server: they are not put in the instructions, and are cut out of the chat before it goes to the AI
const noName = (history, names) => {
  const list = names.map(n => clean(n, 60)).filter(n => n.length >= 2).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!list.length) return history;
  const re = new RegExp('(?<![\\p{L}\\p{N}])(' + list.join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  return history.map(m => ({ ...m, content: m.content.replace(re, 'friend') }));
};

export const routes = [
  // before login (first page): the person told the chat their name and whether they are a student or a teacher
  ['POST', '/api/assistant/visitor', async ({ env, req }) => {
    const b = await body(req);
    if (!(await allow(env.DB, 'av:h:' + ip(req), 25, HOUR)) || !(await allow(env.DB, 'av:d:' + ip(req), 80, DAY))) fail(429, 'slow_down');
    const history = (Array.isArray(b.messages) ? b.messages : []).slice(-10)
      .map(m => ({ role: m && m.role === 'assistant' ? 'assistant' : 'user', content: clean(m && m.text, 600) })).filter(m => m.content);
    if (!history.length || history[history.length - 1].role !== 'user') fail(400, 'bad_messages');
    const system = systemPrompt({ role: 'visitor', who: b.who === 'teacher' ? 'teacher' : 'student', page: clean(b.page, 80).replace(/[^\w\/\-]/g, '') });
    let raw;
    try { raw = await chat(env, system, noName(history, [b.name])); } catch (e) { fail(503, 'assistant_unavailable'); }
    const r = parseReply(raw, 'visitor');
    if (!r.text) fail(503, 'assistant_unavailable');
    return json(r);
  }],
  ['POST', '/api/assistant', async ({ env, req }) => {
    const u = await requireUser(env, req, ['student', 'teacher', 'owner']), b = await body(req);
    if (!(await allow(env.DB, 'as:h:' + u.id, 30, HOUR)) || !(await allow(env.DB, 'as:d:' + u.id, 120, DAY))) fail(429, 'slow_down');
    const history = (Array.isArray(b.messages) ? b.messages : []).slice(-10)
      .map(m => ({ role: m && m.role === 'assistant' ? 'assistant' : 'user', content: clean(m && m.text, 600) })).filter(m => m.content);
    if (!history.length || history[history.length - 1].role !== 'user') fail(400, 'bad_messages');
    const page = clean(b.page, 80).replace(/[^\w\/\-]/g, '');
    const system = systemPrompt({ role: u.role, page, grade: u.grade, section: u.section, stream: u.stream });
    let raw;
    try { raw = await chat(env, system, noName(history, [u.first_name, u.last_name])); } catch (e) { fail(503, 'assistant_unavailable'); }
    const r = parseReply(raw, u.role);
    if (!r.text) fail(503, 'assistant_unavailable');
    return json(r);
  }]
];
