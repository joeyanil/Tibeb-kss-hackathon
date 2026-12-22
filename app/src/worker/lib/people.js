// How a user row looks to the browser. One place, so nothing secret ever leaks.
import { now } from './util.js';

export const studentProfile = u => (u.first_name ? { firstName: u.first_name, lastName: u.last_name || '', gender: u.gender || '', grade: u.grade, stream: u.stream || undefined, section: u.section, avatar: u.avatar || undefined } : null);
export function teacherProfile(u) {
  let p = {}; try { p = JSON.parse(u.teacher_profile || '{}'); } catch (e) {}
  return { first: u.first_name || '', last: u.last_name || '', gender: u.gender || '', groups: p.groups || {} , done: !!(u.first_name && Object.keys(p.groups || {}).length) };
}

// {account, profile, guestId, mastery, runs, tests}  - what the app needs at start and after sign in
export async function meView(env, u) {
  if (!u) return { account: null, profile: null, guestId: null };
  const isGuest = u.provider === 'guest';
  const account = isGuest ? null : {
    email: u.email, verified: !!u.email_verified, provider: u.provider, role: u.role, hasPassword: !!u.pass_hash,
    profile: u.role === 'student' ? studentProfile(u) : teacherProfile(u)
  };
  const out = { account, profile: u.role === 'student' ? studentProfile(u) : null, guestId: u.guest_code || null, role: u.role, bestStreak: u.best_streak || 0 };
  if (u.role === 'student') {
    const m = await env.DB.prepare('SELECT lesson_id, pct, sessions, best FROM mastery WHERE user_id = ?').bind(u.id).all();
    out.mastery = {}; out.runs = {};
    for (const r of m.results) { out.mastery[r.lesson_id] = r.pct; out.runs[r.lesson_id] = { sessions: r.sessions, best: r.best }; }
    const t = await env.DB.prepare('SELECT lesson_id, result FROM test_results WHERE user_id = ?').bind(u.id).all();
    out.tests = {};
    for (const r of t.results) out.tests[r.lesson_id] = { done: JSON.parse(r.result) };
  }
  return out;
}
export const teacherName = u => ((u.first_name || '') + ' ' + (u.last_name || '')).trim();
