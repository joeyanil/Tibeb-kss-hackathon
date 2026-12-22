// School data that the server must know to check what the browser says. It matches public/js/config.js.
import { fail } from './util.js';

export const SECTIONS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export const GRADES = { 9: SECTIONS, 10: SECTIONS, 11: SECTIONS, 12: SECTIONS };
export const SUBJECT_NAMES = {
  biology: 'Biology', physics: 'Physics', chemistry: 'Chemistry', math: 'Mathematics', ict: 'ICT', english: 'English', amharic: 'Amharic', afaan: 'Afaan Oromo',
  geography: 'Geography', history: 'History', civics: 'Citizenship Education', economics: 'Economics', hpe: 'Sport (HPE)', cte: 'CTE', agriculture: 'Agriculture'
};
const LOWER = ['amharic', 'english', 'afaan', 'math', 'physics', 'chemistry', 'biology', 'geography', 'history', 'civics', 'economics', 'ict', 'hpe'];
export const STREAMS = {
  natural: ['english', 'math', 'ict', 'cte', 'physics', 'chemistry', 'agriculture', 'biology'],
  social: ['english', 'math', 'ict', 'cte', 'geography', 'history', 'economics']
};
export const STREAM_KEYS = Object.keys(STREAMS);
export const subjectsFor = (grade, stream) => (grade >= 11 ? STREAMS[stream] || null : LOWER);

// teacher groups: { "9": {subjects:[{k}], sections:["A","B"]}, "11-natural": {...} }
export function validateTeacherGroups(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) fail(400, 'bad_input', { field: 'groups' });
  const out = {}, keys = Object.keys(g);
  if (!keys.length || keys.length > 8) fail(400, 'bad_input', { field: 'groups' });
  for (const key of keys) {
    const m = /^(9|10|11|12)(?:-(natural|social))?$/.exec(key);
    if (!m || (+m[1] >= 11) !== !!m[2]) fail(400, 'bad_input', { field: 'groups' });
    const allowed = subjectsFor(+m[1], m[2]) || [];
    const subs = (g[key].subjects || []).map(s => s && s.k).filter(k => allowed.includes(k));
    const secs = (g[key].sections || []).map(x => String(x).toUpperCase()).filter(x => SECTIONS.includes(x));
    if (!subs.length || !secs.length) fail(400, 'bad_input', { field: 'groups' });
    out[key] = { subjects: [...new Set(subs)].map(k => ({ k })), sections: [...new Set(secs)].sort() };
  }
  return out;
}
