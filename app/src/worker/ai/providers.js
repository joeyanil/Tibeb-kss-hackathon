// The AI providers. Writing questions goes to the STRONGEST model first (CHAIN below), and moves down only if that one cannot answer.
// Every other task skips the two strongest (STRONG): their free allowance is tiny, so it is kept for writing.
// If one is out of free usage, busy, too slow, or returns something unusable, the next one is tried.
// A provider with no key is skipped. Nothing here knows about lessons.

export class AiError extends Error { constructor(msg, tried) { super(msg); this.tried = tried || []; } }

function extractJson(text) {
  if (typeof text !== 'string') return text;
  const t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(t); } catch (e) {}
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  throw new Error('not json');
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

// Keys: GROQ_API_KEY, GROQ_API_KEY_2, GROQ_API_KEY_3 ... and GEMINI_API_KEY, GEMINI_API_KEY_2 ... Any that are set are used; missing ones are skipped.
export function keysOf(env, base) {
  return Object.keys(env).filter(k => new RegExp('^' + base + '(_\\d+)?$').test(k) && typeof env[k] === 'string' && env[k].trim())
    .sort().map(k => env[k].trim());
}
// What the screens may know about the AI setup (counts only, never the keys).
export function aiStatus(env) {
  const groq = keysOf(env, 'GROQ_API_KEY').length, gemini = keysOf(env, 'GEMINI_API_KEY').length, cloudflare = !!env.AI, stub = env.AI_STUB === '1';
  return { groq, gemini, cloudflare, ready: stub || groq > 0 || gemini > 0 || cloudflare, main: stub || groq > 0 || gemini > 0 };
}
// Spread the load: start from a different key each minute so two keys share the free usage.
function ring(list) { const n = list.length, o = n ? Math.floor(Date.now() / 60000) % n : 0; return list.map((_, i) => list[(i + o) % n]); }

// Strongest first, across all providers. Each model has its OWN free limit, so when one is used up the next one still works.
// Change the order with the AI_CHAIN variable ("provider:model, ..."). See docs/AI.md for why this order.
const CHAIN = 'gemini:gemini-4-hydrogen,gemini:gemini-3.8-flash,groq:openai/gpt-oss-120b,gemini:gemini-3.5-flash-lite,groq:openai/gpt-oss-20b,cloudflare:@cf/meta/llama-3.3-70b-instruct-fp8-fast';
export const chainOf = env => String(env.AI_CHAIN || CHAIN).split(',').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(':'); return { name: x.slice(0, i), model: x.slice(i + 1) }; });
const STRONG = /hydrogen|3\.8-flash/;
export const chainFor = (env, writing) => writing ? chainOf(env) : chainOf(env).filter(x => !STRONG.test(x.model));
// photos: the everyday Gemini models first, a strong one only if they all fail (nothing else can read pictures). GEMINI_MODELS can replace them.
const geminiModels = env => env.GEMINI_MODELS ? String(env.GEMINI_MODELS).split(',').map(x => x.trim()).filter(Boolean)
  : chainOf(env).filter(x => x.name === 'gemini').map(x => x.model).sort((a, b) => STRONG.test(a) - STRONG.test(b));

async function groq(env, { system, user, max }, key, model) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ model, temperature: 0.3, max_tokens: /gpt-oss/.test(model) ? max * 2 : max, response_format: { type: 'json_object' }, ...(/gpt-oss/.test(model) ? { reasoning_effort: 'medium' } : {}),
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] })
  });
  if (!r.ok) throw new Error('groq ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 300));
  return (await r.json()).choices[0].message.content;
}
async function gemini(env, { system, user, max }, key, model) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: Math.max(8000, max * 4), responseMimeType: 'application/json' } })
  });
  if (!r.ok) throw new Error('gemini ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 300));
  const j = await r.json(); return j.candidates[0].content.parts.map(p => p.text).join('');
}
async function cloudflare(env, { system, user, max }, _key, model) {
  const out = await env.AI.run(model, {
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: max, temperature: 0.3, response_format: { type: 'json_object' } });
  return out.response && typeof out.response === 'object' ? JSON.stringify(out.response) : out.response;
}

// Reads the text off a photo of a lesson page (Gemini only: the other providers here cannot look at pictures).
const IMAGE_PROMPT = 'This is a photo or screenshot of a page from a school lesson. Write out ALL the text on it exactly as printed, in reading order: each heading on its own line, each bullet or numbered point on its own line. Describe every diagram, picture, chart, table or formula in plain words so a student could study from your description (for a table, list its rows). Do not add anything that is not on the page. Do not explain or comment. If the picture is too blurry to read, or has no lesson content, reply with exactly: UNREADABLE';
export const imagesReady = env => env.AI_STUB === '1' || keysOf(env, 'GEMINI_API_KEY').length > 0;   // photos are read by Gemini only
async function geminiImage(env, { mime, data }, tried) {
  for (const key of ring(keysOf(env, 'GEMINI_API_KEY'))) for (const model of geminiModels(env)) {
    try {
      const r = await withTimeout(fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: IMAGE_PROMPT }, { inlineData: { mimeType: mime, data } }] }], generationConfig: { temperature: 0, maxOutputTokens: 4000 } })
      }), 40_000);
      if (!r.ok) throw new Error('gemini ' + r.status);
      const j = await r.json(); const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (t) return t; throw new Error('gemini empty');
    } catch (e) { tried.push('gemini ' + model + ': ' + String(e.message || e).slice(0, 50)); }
  }
  return null;
}
export async function readImageText(env, img) {
  if (env.AI_STUB === '1') return (await import('./stub.js')).stubImage();
  if (!imagesReady(env)) throw new AiError('images_off');
  const tried = [];
  const t = await geminiImage(env, img, tried);
  if (t != null) return t;
  throw new AiError('ai_unavailable', tried);
}

// each provider lists the keys it can use; one attempt per key
const PROVIDERS = {
  groq: { keys: e => ring(keysOf(e, 'GROQ_API_KEY')), run: groq },
  gemini: { keys: e => ring(keysOf(e, 'GEMINI_API_KEY')), run: gemini },
  cloudflare: { keys: e => (e.AI ? [''] : []), run: cloudflare },
  // for local tests only (needs AI_STUB=1 in .dev.vars; never set in production)
  stub: { keys: e => (e.AI_STUB === '1' ? [''] : []), run: (e, p) => import('./stub.js').then(m => m.stub(p)) }
};

// ---- daily limit: when a provider says "you used today's free amount" we remember it until it resets (00:00 UTC; Gemini 08:00 UTC)
const LIMIT_RE = /per.?day|\bTPD\b|\bRPD\b|daily|allocation|\b4006\b|PerDay/i;      // the whole day is used (a busy minute is not this)
const resetAt = name => { const d = new Date(); const h = name === 'gemini' ? 8 : 0; let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h); if (t <= Date.now()) t += 86400000; return t; };
async function markLimit(env, name) { try { await env.DB.prepare('INSERT INTO rate_limits (k, n, locked_until, at) VALUES (?, 1, ?, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1, locked_until = excluded.locked_until, at = excluded.at').bind('ailimit:' + name, resetAt(name), Date.now()).run(); } catch (e) {} }
const eatTime = ms => { const d = new Date(ms + 3 * 3600000), h = d.getUTCHours(); return (h % 12 || 12) + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };   // school time, UTC+3
// 'none' | 'near' (one of the AIs used its day) | 'out' (all of them did), and when the first one works again
export async function aiLimit(env) {
  const st = aiStatus(env); if (env.AI_STUB === '1') return { state: 'none' };
  const names = [st.groq && 'groq', st.gemini && 'gemini', st.cloudflare && 'cloudflare'].filter(Boolean);
  let rows = []; try { rows = (await env.DB.prepare("SELECT k, locked_until FROM rate_limits WHERE substr(k, 1, 8) = 'ailimit:' AND locked_until > ?").bind(Date.now()).all()).results; } catch (e) {}
  const hit = rows.filter(r => names.includes(r.k.slice(8)));
  if (!hit.length) return { state: 'none' };
  const at = Math.min(...hit.map(r => r.locked_until));
  return { state: hit.length >= names.length ? 'out' : 'near', at, time: eatTime(at) };
}

// Ask for JSON. `check(json)` must return the cleaned result or throw. Returns {data, provider}. `writing`: this call writes questions.
export async function askJson(env, { system, user, max = 3000, check, writing = false }) {
  const chain = env.AI_STUB === '1' ? [{ name: 'stub', model: '' }] : chainFor(env, writing);
  const tried = [], worked = new Set(), limited = new Set();
  for (const { name, model } of chain) {
    const p = PROVIDERS[name]; if (!p) continue;
    let n = 0;
    for (const key of p.keys(env)) {
      n++;
      try {
        // the strong models think before they answer, so they get more time
        const raw = await withTimeout(p.run(env, { system, user, max }, key, model), STRONG.test(model) ? 60_000 : 40_000);
        const data = check ? check(extractJson(raw)) : extractJson(raw);
        return { data, provider: name + (model ? ':' + model.split('/').pop() : '') };
      } catch (e) {
        const msg = String(e.message || e);
        if (LIMIT_RE.test(msg)) limited.add(name); else if (!/ 404 /.test(msg)) worked.add(name);
        tried.push(name + '#' + n + ' ' + model.split('/').pop() + ': ' + msg.slice(0, 60));
      }
    }
  }
  for (const name of limited) if (!worked.has(name)) await markLimit(env, name);   // only when none of that provider's models could be used
  throw new AiError(!tried.length ? 'ai_off' : (await aiLimit(env)).state === 'out' ? 'ai_limit' : 'ai_unavailable', tried);
}
