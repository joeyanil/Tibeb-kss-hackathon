// End-to-end API test. Run it with:  npm test   (it starts its own local server with the built-in sample AI)
const BASE = process.env.BASE || 'http://localhost:8787';
const OWNER_EMAIL = process.env.OWNER_EMAIL || 'owner@kilinto.test', OWNER_PASS = process.env.OWNER_PASSWORD || 'owner-test-password';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };

class Client {
  constructor() { this.cookie = ''; }
  async call(method, path, data, raw) {
    const h = { 'x-tibeb': '1', cookie: this.cookie };
    let body; if (raw) body = raw; else if (data !== undefined) { h['content-type'] = 'application/json'; body = JSON.stringify(data); }
    const r = await fetch(BASE + path, { method, headers: h, body });
    const sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
    const j = await r.json().catch(() => ({})); return { s: r.status, j };
  }
}
const RUN = Date.now().toString(36);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LESSON = `Cell Division

Cells divide to make new cells. This is how living things grow and how the body repairs itself after an injury.

Mitosis

Mitosis is the kind of cell division that makes two identical cells from one cell. The chromosomes are copied before the cell divides, so each new cell has the same number of chromosomes as the first one.

Stages of Mitosis

The stages of mitosis are prophase, metaphase, anaphase and telophase, in that order. During prophase the chromosomes become thick and easy to see under a microscope.

Meiosis

Meiosis is the kind of cell division that makes the sex cells, which are the egg and the sperm. Each sex cell has half the number of chromosomes of a body cell.

Why It Matters

Without mitosis a wound could never heal, because the body would not be able to make new skin cells to replace the damaged ones.
`;

console.log('1. config and owner');
const owner = new Client(), teacher = new Client(), student = new Client(), anon = new Client();
let r = await anon.call('GET', '/api/config'); ok(r.s === 200 && r.j.school.short === 'KSS', 'config');
r = await anon.call('POST', '/api/auth/teacher/signup', { token: 'x', email: 'weak'+RUN+'@x.test', password: 'password123' }); ok(r.s === 400 && r.j.error.code === 'weak_password', 'a very common password is refused');
{ const gx = new Client(); let g = await gx.call('POST', '/api/guests', { firstName: 'Resu', lastName: 'Me', gender: 'Male', grade: 9, section: 'A' });
  ok(g.s === 200 && g.j.resume, 'a new guest gets a resume secret');
  await gx.call('POST', '/api/auth/logout'); const back = new Client();
  let rr = await back.call('POST', '/api/guests/resume', { code: g.j.guestId, resume: 'wrong-secret-value' }); ok(rr.s === 404, 'resume with a wrong secret is refused');
  rr = await back.call('POST', '/api/guests/resume', { code: g.j.guestId, resume: g.j.resume }); ok(rr.s === 200 && rr.j.guestId === g.j.guestId, 'the same guest comes back with the secret');
  rr = await back.call('DELETE', '/api/me'); ok(rr.s === 200, 'a guest can delete everything');
  rr = await new Client().call('POST', '/api/guests/resume', { code: g.j.guestId, resume: g.j.resume }); ok(rr.s === 404, 'a deleted guest cannot come back'); }
r = await anon.call('POST', '/api/auth/login', { email: OWNER_EMAIL, password: 'wrong-password' }); ok(r.s === 401 && r.j.error.code === 'bad', 'wrong password rejected');
r = await anon.call('POST', '/api/guests', {}); ok(r.s === 400, 'guest needs a body');
r = await fetch(BASE + '/api/auth/logout', { method: 'POST' }); ok(r.status === 403, 'POST without the x-tibeb header is refused (CSRF)');
r = await owner.call('POST', '/api/auth/login', { email: OWNER_EMAIL, password: OWNER_PASS }); ok(r.s === 200 && r.j.account.role === 'owner', 'owner signs in');

console.log('2. invites');
r = await anon.call('POST', '/api/owner/invites'); ok(r.s === 401, 'anonymous cannot make an invite');
r = await owner.call('POST', '/api/owner/invites'); ok(r.s === 200 && r.j.token, 'owner makes an invite'); const inv = r.j;
r = await anon.call('GET', '/api/invites/' + inv.token); ok(r.s === 200, 'invite is valid');
r = await anon.call('GET', '/api/invites/nonsense'); ok(r.s === 404, 'unknown invite is refused');
r = await teacher.call('POST', '/api/auth/teacher/signup', { token: inv.token, email: 'hana'+RUN+'@school.test', password: 'Correct-Horse-42' }); ok(r.s === 200 && r.j.account.role === 'teacher' && r.j.account.verified, 'teacher signs up with the invite');
r = await anon.call('GET', '/api/invites/' + inv.token); ok(r.s === 410 && r.j.error.code === 'invite_used', 'invite is used up');
r = await teacher.call('POST', '/api/owner/invites'); ok(r.s === 403, 'a teacher cannot make invites');
r = await teacher.call('PATCH', '/api/me/teacher-profile', { first: 'Hana', last: 'Tesfaye', gender: 'Female', groups: { '9': { subjects: [{ k: 'biology' }], sections: ['A', 'B'] } } }); ok(r.s === 200 && r.j.account.profile.done, 'teacher profile saved');
r = await teacher.call('PATCH', '/api/me/teacher-profile', { first: 'Hana', gender: 'Female', groups: { '9': { subjects: [{ k: 'calculus' }], sections: ['A'] } } }); ok(r.s === 400, 'a subject that is not allowed is refused');

console.log('3. upload and the AI job');

// a small real PDF built by hand, to prove PDF reading works in the Worker
const makePdf = text => {
  const lines = text.split('\n').filter(l => l.trim()), esc = l => l.replace(/[\\()]/g, '\\$&');
  const stream = 'BT /F1 11 Tf 14 TL 40 780 Td ' + lines.slice(0, 50).map(l => '(' + esc(l.slice(0, 95)) + ') Tj T*').join(' ') + ' ET';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n', offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const x = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF';
  return out;
};
const form = (meta, text = LESSON, name = 'Cell_Division.txt') => { const f = new FormData(); f.append('file', new Blob([text], { type: 'text/plain' }), name); f.append('meta', JSON.stringify(meta)); return f; };
r = await teacher.call('POST', '/api/lessons', undefined, form({ group: '10', subject: 'biology', sections: ['A'], count: 6 })); ok(r.s === 403, 'a class that is not in the teacher profile is refused');
r = await teacher.call('POST', '/api/lessons', undefined, form({ group: '9', subject: 'biology', sections: ['A'], count: 6 }, 'MZ this is not a lesson file at all, just text', 'bad.exe')); ok(r.s === 415, 'a file type that is not allowed is refused');
r = await teacher.call('POST', '/api/lessons', undefined, form({ group: '9', subject: 'biology', sections: ['A'], count: 6 }, makePdf(LESSON), 'Cell_Division.pdf')); ok(r.s === 200 && r.j.status === 'generating', 'a PDF lesson is read and its job starts');
r = await teacher.call('POST', '/api/lessons', undefined, form({ group: '9', subject: 'biology', sections: ['A'], count: 6 })); ok(r.s === 200 && r.j.status === 'generating', 'lesson is created and the job starts');
const lid = r.j.id; let L = r.j, seen = new Set();
for (let i = 0; i < 40 && L.status === 'generating'; i++) { await sleep(700); L = (await teacher.call('GET', '/api/lessons/' + lid)).j; Object.entries(L.job.steps).forEach(([k, v]) => v.state === 'run' && seen.add(k)); }
ok(L.status === 'review', 'job finished: ' + L.status + ' ' + (L.failure || ''));
ok(L.questions.length >= 3, 'questions written: ' + L.questions.length);
ok(L.questions.every(q => q.options.length === 4 && q.quote && q.hints), 'every question has 4 options, a quote and hints');
ok(Object.values(L.job.steps).every(s => s.state === 'done'), 'every job step is done');
ok(L.title && L.title !== '', 'the AI gave a title: ' + L.title);
{ // a short file cannot fill a big request: the lesson still arrives, with what could be written
  let q = await teacher.call('POST', '/api/lessons', undefined, form({ group: '9', subject: 'biology', sections: ['A'], count: 20 }));
  let S = q.j; for (let i = 0; i < 90 && S.status === 'generating'; i++) { await sleep(700); S = (await teacher.call('GET', '/api/lessons/' + q.j.id)).j; }
  ok(S.status === 'review' && S.questions.length > 0 && S.questions.length < 20 && S.short, 'a short file gives a shorter lesson, not a failed one: ' + S.status + ' ' + (S.failure || '') + ' ' + (S.questions || []).length);
  await teacher.call('DELETE', '/api/lessons/' + q.j.id);
}
{ // photos instead of a file: read one by one, then thrown away
  const jpg = () => new Blob([new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, ...Array(60).fill(7)])], { type: 'image/jpeg' });
  const pf = (n, meta) => { const f = new FormData(); for (let i = 0; i < n; i++) f.append('images', jpg(), 'p' + i + '.jpg'); f.append('meta', JSON.stringify(meta)); return f; };
  const meta = { group: '9', subject: 'biology', sections: ['A'], count: 6 };
  let q = await teacher.call('POST', '/api/lessons', undefined, pf(11, meta)); ok(q.s === 413 && q.j.error.code === 'too_many', 'more than 10 photos is refused');
  q = await teacher.call('POST', '/api/lessons', undefined, (() => { const f = new FormData(); f.append('images', new Blob(['not a picture at all'], { type: 'image/jpeg' }), 'x.jpg'); f.append('meta', JSON.stringify(meta)); return f; })()); ok(q.s === 415, 'a fake picture is refused');
  q = await teacher.call('POST', '/api/lessons', undefined, pf(2, meta)); ok(q.s === 200 && q.j.file.type === 'images', 'a lesson made only from photos starts: ' + JSON.stringify(q.j.file || q.j));
  let P = q.j; for (let i = 0; i < 50 && P.status === 'generating'; i++) { await sleep(700); P = (await teacher.call('GET', '/api/lessons/' + q.j.id)).j; }
  ok(P.job.steps.read.state === 'done' && /from 2 photos/.test(P.job.steps.read.note) && P.failure !== 'unreadable', 'photos were read into text: ' + P.status + ' ' + P.job.steps.read.note + ' ' + (P.failure || ''));
  await teacher.call('DELETE', '/api/lessons/' + q.j.id);
}
r = await teacher.call('POST', '/api/lessons/' + lid + '/publish'); ok(r.s === 409 && r.j.error.code === 'unchecked', 'cannot publish before checking');
r = await anon.call('GET', '/api/lessons/' + lid); ok(r.s === 401, 'anonymous cannot read a lesson');
r = await student.call('POST', '/api/guests', { firstName: 'Abel', lastName: 'Kebede', gender: 'Male', grade: 9, section: 'A' }); ok(r.s === 200 && /^TB-/.test(r.j.guestId), 'student starts as a guest: ' + r.j.guestId);
r = await student.call('GET', '/api/lessons/' + lid); ok(r.s === 403, 'a student cannot open the teacher side');
r = await teacher.call('PATCH', '/api/lessons/' + lid + '/questions/' + L.questions[0].id, { text: 'Which kind of cell division makes two identical cells?' }); ok(r.s === 200 && r.j.questions[0].edited, 'teacher edits a question');
r = await teacher.call('POST', '/api/lessons/' + lid + '/messages', { text: 'remove question 2' }); ok(r.s === 200 && r.j.messages.at(-1).acts.includes('Removed question 2'), 'chat: the AI removes question 2');
const afterChat = r.j.questions.length;
r = await teacher.call('POST', '/api/lessons/' + lid + '/messages', { text: 'add 1 questions' }); ok(r.s === 200, 'chat: add questions: ' + JSON.stringify(r.j.messages.at(-1).acts));
r = await teacher.call('POST', '/api/lessons/' + lid + '/approve'); ok(r.j.questions.every(q => q.state === 'ok'), 'all approved');
r = await teacher.call('PATCH', '/api/lessons/' + lid + '/test', { size: 10 }); ok(r.s === 409 && r.j.error.code === 'few', 'a test needs enough questions');
r = await student.call('GET', '/api/home'); ok(r.s === 200 && r.j.topics.length === 0, 'student sees nothing before publishing');
r = await teacher.call('POST', '/api/lessons/' + lid + '/publish'); ok(r.s === 200 && r.j.status === 'published', 'published ' + JSON.stringify(r.j.error || '') + ' ex=' + JSON.stringify((await teacher.call('GET', '/api/lessons/' + lid)).j.extras));
r = await teacher.call('PATCH', '/api/lessons/' + lid, { sections: ['C'] }); ok(r.s === 403, 'sections outside the teacher profile are refused after publishing');
r = await teacher.call('PATCH', '/api/lessons/' + lid, { sections: [] }); ok(r.s === 400, 'at least one section is needed');
r = await teacher.call('PATCH', '/api/lessons/' + lid, { sections: ['B'] }); ok(r.s === 200 && r.j.sections.join() === 'B' && r.j.status === 'published', 'sections can be changed on a published lesson'); r = await teacher.call('PATCH', '/api/lessons/' + lid, { sections: ['A'] }); ok(r.s === 200 && r.j.sections.join() === 'A' && r.j.status === 'published', 'sections can be saved on a published lesson');
const N = r.j.questions.length;

console.log('4. student: practice to mastery');
r = await student.call('GET', '/api/home'); ok(r.j.topics.length === 1 && r.j.topics[0].id === lid, 'student sees the lesson');
const other = new Client(); await other.call('POST', '/api/guests', { firstName: 'Sara', lastName: 'Y', gender: 'Female', grade: 9, section: 'C' });
r = await other.call('GET', '/api/home'); ok(r.j.topics.length === 0, 'a student of another section does not see it');
const g11 = new Client(); await g11.call('POST', '/api/guests', { firstName: 'Dawit', lastName: 'M', gender: 'Male', grade: 11, stream: 'natural', section: 'A' });
r = await g11.call('GET', '/api/topics/' + lid); ok(r.s === 404, 'a student of another grade cannot open it');
r = await student.call('GET', '/api/topics/' + lid); ok(r.s === 200 && r.j.count === N && !r.j.mastery, 'topic info, not started');
const SA = r.j.sets.a.total, SB = r.j.sets.b.total;
ok(SA > N && SA <= 2 * N, 'Set 1 = the ' + N + ' questions + their extras (' + SA + ' in all)');
ok(SB === SA, 'Set 2 has a second version of every Set 1 question (' + SB + ')');
ok(r.j.perRound === N && r.j.secsPerQuestion === 180, 'a round brings ' + N + ' new questions, 3 minutes per question');
r = await teacher.call('GET', '/api/lessons/' + lid); ok(r.j.questions.length === N, 'the teacher sees only the ' + N + ' reviewed questions, not the extras or twins');
ok(r.j.extras.total === N && r.j.extras.total - r.j.extras.pending >= 1 && r.j.twins.pending === 0, 'teacher view counts: extras ' + (r.j.extras.total - r.j.extras.pending) + ', twins ' + (r.j.twins.total - r.j.twins.pending));
// the study note is written in the background
let note = null; for (let i = 0; i < 30; i++) { r = await teacher.call('GET', '/api/lessons/' + lid + '/note'); note = r.j; if (note.state === 'ready') break; await sleep(700); await teacher.call('GET', '/api/lessons/' + lid); }
ok(note.state === 'ready' && note.body.sections.length >= 1 && note.body.keyPoints.length >= 3, 'the AI wrote a study note: ' + (note.body ? note.body.sections.length + ' sections' : note.state));
ok(note.body.sections.every(s => s.blocks.length >= 3), 'every note section has several blocks');
r = await student.call('GET', '/api/topics/' + lid + '/note'); ok(r.s === 200 && r.j.sections.length === note.body.sections.length, 'a student can read the study note');
r = await other.call('GET', '/api/topics/' + lid + '/note'); ok(r.s === 404, 'a student of another section cannot read it');
r = await anon.call('GET', '/api/topics/' + lid + '/note'); ok(r.s === 401, 'a signed-out visitor cannot read it');
r = await student.call('GET', '/api/home'); ok(r.j.topics[0].hasNote === true, 'the topic card knows the note is ready');

// a helper student ("scout") learns every right answer first, so the real scenario below can answer on purpose
const learned = {};
const truth = Object.fromEntries((await teacher.call('GET', '/api/lessons/' + lid)).j.questions.map(q => [q.text, q.options[q.answer]]));
async function play(c, set, { maxRounds = 40, knows = true } = {}) {
  const log = []; let sizes = [];
  for (let n = 0; n < maxRounds; n++) {
    const g = (await c.call('GET', '/api/topics/' + lid + '/practice?set=' + set)).j; if (g.done) return { log, done: true, sizes };
    sizes.push(g.questions.length); let f;
    for (const q of g.questions) {
      let idx = q.options.indexOf(truth[q.text] || learned[q.text]); if (!knows || idx < 0) idx = 0;
      const k = (await c.call('POST', '/api/practice/check', { questionId: q.id, choice: idx })).j; learned[q.text] = q.options[k.answer];
    }
    f = (await c.call('POST', '/api/topics/' + lid + '/finish', { answers: [{ questionId: g.questions[0].id }] })).j; log.push(f);
  }
  return { log, done: false, sizes };
}
const scout = new Client(); await scout.call('POST', '/api/guests', { firstName: 'Scout', lastName: 'S', gender: 'Male', grade: 9, section: 'A' });
await play(scout, 'a', { knows: false }); await play(scout, 'b', { knows: false });
ok(Object.keys(learned).length >= SA + SB - 2, 'the scout learned the right answers (' + Object.keys(learned).length + ')');

// ---- the real scenario
r = await student.call('GET', '/api/topics/' + lid + '/practice?set=a'); let g = r.j;
ok(g.questions.length === N && g.carried === 0 && g.fresh === N, 'round 1: ' + N + ' new questions (the teacher\'s)');
ok(g.secs === 180 * N && g.due > g.now, 'the round has a countdown of 3 minutes per question: ' + g.secs + ' s');
ok(!JSON.stringify(g).includes('"answer"'), 'a round has no right answers inside');
ok(g.questions.every(q => Object.values(truth).length && q.text in truth), 'round 1 uses the teacher-reviewed questions first');
let streaks = [], missedText = null;
for (const [i, q] of g.questions.entries()) {
  let idx = q.options.indexOf(truth[q.text]); if (i === 0) { idx = (idx + 1) % 4; missedText = q.text; }
  const c = (await student.call('POST', '/api/practice/check', { questionId: q.id, choice: idx })).j; streaks.push(c.streak);
  if (i === 0) { ok(c.correct === false && c.streak === 0, 'a wrong answer is marked wrong'); const again = (await student.call('POST', '/api/practice/check', { questionId: q.id, choice: q.options.indexOf(truth[q.text]) })).j; ok(again.correct === true, 'checking the same question again shows the right answer but the first answer is what counts'); }
}
ok(streaks.slice(1).every((x, i) => x === i + 1), 'the streak counts right answers in a row: ' + streaks.join(','));
r = await student.call('POST', '/api/topics/' + lid + '/finish', { answers: [{ questionId: g.questions[0].id }] }); let f = r.j;
ok(f.correct === N - 1 && f.total === N && f.mastered === N - 1, 'round 1 result: ' + f.correct + '/' + f.total + ', mastered ' + f.mastered + ' of ' + f.setTotal);
ok(f.after === Math.floor((N - 1) * 100 / SA) && f.before === 0, 'the meter is mastered / Set 1 size: ' + f.after + '%');
ok(f.full && f.ms > 0 && f.newBest, 'a full round saves a best time');
ok(f.bestStreak === N - 1, 'the best streak is saved: ' + f.bestStreak);
r = await student.call('POST', '/api/topics/' + lid + '/finish', { answers: [{ questionId: g.questions[0].id }] }); ok(r.s === 409, 'the same round cannot be counted twice');
r = await student.call('GET', '/api/topics/' + lid + '/practice?set=a'); g = r.j;
ok(g.carried === 1 && g.questions.some(q => q.text === missedText), 'round 2 brings back the missed question');
ok(g.questions.length === 1 + Math.min(N, SA - N), 'round 2 = the missed one + ' + Math.min(N, SA - N) + ' new questions (' + g.questions.length + ')');
// leaving half way: one right answer is kept, the rest stays as it was
{ const q = g.questions[0]; const c = (await student.call('POST', '/api/practice/check', { questionId: q.id, choice: q.options.indexOf(truth[q.text] || learned[q.text]) })).j; ok(c.correct, 'answered one question, then leaves');
  r = await student.call('GET', '/api/topics/' + lid); ok(r.j.sets.a.mastered + r.j.sets.a.missed + r.j.sets.a.fresh === SA, 'every question is exactly one of mastered / missed / fresh'); }
const left = await play(student, 'a');
ok(left.done, 'Set 1 finished in ' + left.log.length + ' more rounds');
ok(left.log.every(x => x.after >= x.before), 'the meter only goes up');
r = await student.call('GET', '/api/topics/' + lid); ok(r.j.sets.a.pct === 100 && r.j.mastery === 50, 'Set 1 fully mastered is half of the topic (' + r.j.mastery + '%)');
r = await student.call('GET', '/api/topics/' + lid + '/practice?set=a'); ok(r.j.done === true, 'a finished set has nothing more to ask');
ok(r.j.sets.b.mastered === 0, 'Set 2 is not touched');
{ const ev = (await teacher.call('GET', '/api/insights/events')).j.filter(e => e.type === 'answer' && e.lesson === lid && e.who.name.startsWith('Abel'));
  ok(ev.some(e => e.att === 1 && e.correct === false), 'Insights keep the first-try mistake even after the student fixes it');
  ok(ev.some(e => e.att === 2 && e.correct === true), 'Insights show the retry that fixed it (try number 2)');
  ok(ev.filter(e => e.att === 1).length > ev.filter(e => e.att > 1).length, 'most answers are first tries'); }
r = await student.call('GET', '/api/me'); ok(r.j.mastery[lid] === 50 && r.j.bestStreak >= N - 1, '/api/me shows the meter and the highest streak (' + r.j.bestStreak + ')');
r = await student.call('GET', '/api/home'); ok(r.j.subjects[0].bestStreak >= N - 1, 'the subject card shows the best streak of its topics');
// Set 2 and leaving early: finish with timeUp claimed too early is not trusted, and unanswered questions are not punished
r = await student.call('GET', '/api/topics/' + lid + '/practice?set=b'); g = r.j;
ok(g.questions.length === N && g.set === 'b', 'Set 2 round 1 has ' + N + ' questions');
{ const q = g.questions[0]; await student.call('POST', '/api/practice/check', { questionId: q.id, choice: q.options.indexOf(learned[q.text]) });
  r = await student.call('POST', '/api/topics/' + lid + '/finish', { answers: [{ questionId: q.id }], timeUp: true }); ok(r.j.timeUp === false && r.j.answered === 1 && r.j.full === false, 'a round ended early is not "time up" and does not save a best time');
  r = await student.call('GET', '/api/topics/' + lid); ok(r.j.sets.b.mastered === 1 && r.j.sets.b.missed === 0, 'questions not reached stay fresh, not missed'); }
const bd = await play(student, 'b'); ok(bd.done, 'Set 2 finished'); r = await student.call('GET', '/api/topics/' + lid); ok(r.j.sets.b.pct === 100 && r.j.sets.b.ms > 0, 'Set 2 has its own best time'); ok(r.j.mastery === 100, 'both sets mastered is 100%');
{ // the teacher changes a question: its extra and twins are written again, so the topic is no longer at 100% until the new ones are known
  const q0 = (await teacher.call('GET', '/api/lessons/' + lid)).j.questions[0];
  await teacher.call('PATCH', '/api/lessons/' + lid + '/questions/' + q0.id, { text: q0.text + ' (edited)' });
  let t2; for (let i = 0; i < 30; i++) { await sleep(500); t2 = (await student.call('GET', '/api/topics/' + lid)).j; if (t2.sets.a.total === SA && t2.sets.b.total === SB) break; }
  ok(t2.sets.a.total === SA && t2.sets.b.total === SB, 'after an edit the extra and twins are written again');
  ok(t2.sets.b.pct < 100 && t2.sets.b.fresh >= 1, 'the new second version is fresh, so Set 2 drops below 100% (' + t2.sets.b.pct + '%)');
  ok(t2.sets.a.mastered >= SA - 1 && t2.mastery >= 80, 'Set 1 keeps what the student already mastered (' + t2.mastery + '%)');
}

console.log('5. tests');
r = await teacher.call('PATCH', '/api/lessons/' + lid + '/test', { size: 10 }); ok(r.s === 200 || r.j.error.code === 'few', 'teacher switches the test on (needs 10 questions: ' + N + ' available)');
const testSize = N >= 10 ? 10 : null;
if (!testSize) { r = await teacher.call('POST', '/api/lessons/' + lid + '/messages', { text: 'add 6 questions' }); }
const L2 = (await teacher.call('GET', '/api/lessons/' + lid)).j;
if (L2.questions.length >= 10) {
  await teacher.call('POST', '/api/lessons/' + lid + '/approve'); r = await teacher.call('PATCH', '/api/lessons/' + lid + '/test', { size: 10 }); ok(r.s === 200, 'test on');
}
const meterBefore = (await student.call('GET', '/api/me')).j.mastery[lid];
r = await student.call('GET', '/api/tests'); console.log('     tests:', r.j.length);
if (r.j.length) {
  const tid = r.j[0].id; r = await student.call('POST', '/api/tests/' + tid + '/start'); const T = r.j;
  ok(T.questions.length > 0 && !JSON.stringify(T).includes('"why"') && T.remaining > 0, 'test starts without answers');
  const T2 = (await student.call('POST', '/api/tests/' + tid + '/start')).j; ok(T2.sessionId === T.sessionId && T2.resumed, 'a refresh continues the same test');
  const tt = Object.fromEntries((await teacher.call('GET', '/api/lessons/' + lid)).j.questions.map(q => [q.text, q.options[q.answer]]));
  let k = 0; for (const q of T.questions) { const idx = k++ % 3 === 2 ? (q.options.indexOf(tt[q.text]) + 1) % 4 : q.options.indexOf(tt[q.text]); await student.call('POST', '/api/test-sessions/' + T.sessionId + '/answer', { questionId: q.id, choice: idx }); }
  await student.call('POST', '/api/test-sessions/' + T.sessionId + '/events', { type: 'hidden' });
  r = await student.call('POST', '/api/test-sessions/' + T.sessionId + '/submit'); ok(r.j.finished && r.j.result.total === T.questions.length && r.j.result.left === 1, 'submit: ' + r.j.result.correct + '/' + r.j.result.total + ', left the page ' + r.j.result.left);
  ok(r.j.result.review.every(x => x.answer && x.why), 'the review shows right answers only after the test');
  r = await student.call('POST', '/api/tests/' + tid + '/start'); ok(r.s === 409 && r.j.error.code === 'done', 'one try only');
  r = await student.call('GET', '/api/me'); ok(r.j.tests[lid] && r.j.mastery[lid] === meterBefore, 'result saved and the meter did not move');
}

console.log('6. insights');
r = await teacher.call('GET', '/api/insights/events'); ok(r.s === 200 && r.j.some(e => e.type === 'answer') && r.j.some(e => e.type === 'round'), 'events: ' + r.j.length);
r = await student.call('GET', '/api/insights/events'); ok(r.s === 403, 'a student cannot read insights');
const t2 = new Client(); const inv2 = (await owner.call('POST', '/api/owner/invites')).j; await t2.call('POST', '/api/auth/teacher/signup', { token: inv2.token, email: 'other'+RUN+'@school.test', password: 'Correct-Horse-42' });
r = await t2.call('GET', '/api/insights/events'); ok(r.j.length === 0, 'another teacher sees none of these answers');
r = await t2.call('GET', '/api/lessons/' + lid); ok(r.s === 404, 'another teacher cannot open this lesson');
const real = (await teacher.call('GET', '/api/lessons/' + lid)).j, title = (real.lesson || real).title;
const facts = { answers: 20, wrong: 12, students: 3, lessons: [{ lesson: title, answers: 20, wrong: 12, studentsMissed: 3, concepts: [{ name: 'Mitosis', answers: 11, wrong: 8, studentsMissed: 3 }], mostMissed: [] }] };
r = await teacher.call('POST', '/api/insights/analyze', { facts }); ok(r.s === 200 && r.j.summary && r.j.lessons.every(l => l.lesson === title), 'AI analysis reads wrong answers per lesson: ' + (r.j.summary || JSON.stringify(r.j)));
const again = await teacher.call('POST', '/api/insights/analyze', { facts }); ok(JSON.stringify(again.j) === JSON.stringify(r.j), 'same counts are answered from the saved copy');
r = await teacher.call('POST', '/api/insights/analyze', { facts: { ...facts, lessons: [{ ...facts.lessons[0], lesson: 'Abel Bekele' }] } }); ok(r.s === 422, 'text that is not from the teacher\'s own lessons never reaches the AI');
r = await teacher.call('POST', '/api/insights/analyze', { facts: { ...facts, answers: 4 } }); ok(r.s === 422, 'too few answers: no AI call');

console.log('7. accounts');
r = await student.call('POST', '/api/auth/signup', { email: 'abel'+RUN+'@x.test', password: 'Correct-Horse-42' }); ok(r.s === 200 && r.j.account.email === 'abel'+RUN+'@x.test' && r.j.mastery[lid] > 0, 'guest signs up and keeps progress');
const s2 = new Client(); r = await s2.call('POST', '/api/auth/login', { email: 'abel'+RUN+'@x.test', password: 'Correct-Horse-42' }); ok(r.s === 200 && r.j.mastery[lid] > 0, 'logging in on another phone brings the progress');
for (let i = 0; i < 5; i++) await anon.call('POST', '/api/auth/login', { email: 'abel'+RUN+'@x.test', password: 'nope-nope' });
r = await anon.call('POST', '/api/auth/login', { email: 'abel'+RUN+'@x.test', password: 'Correct-Horse-42' }); ok(r.s === 429, 'locked after 5 wrong passwords');
r = await anon.call('POST', '/api/auth/forgot', { email: 'nobody@x.test' }); ok(r.s === 200, 'forgot password gives'+r.s+JSON.stringify(r.j)+' the same answer for unknown emails');
r = await s2.call('DELETE', '/api/me'); ok(r.s === 200, 'account deleted');
r = await s2.call('GET', '/api/me'); ok(!r.j.account, 'signed out after delete');
r = await owner.call('GET', '/api/owner/teachers'); ok(r.j.length >= 2, 'owner lists teachers');
r = await owner.call('GET', '/api/owner/invites'); ok(r.j.some(i => i.state === 'used'), 'owner sees used invites');
console.log('9. owner dashboard');
const s3 = new Client(); await s3.call('POST', '/api/guests', { firstName: 'Abel', lastName: 'Tester', gender: 'Male', grade: 9, section: 'A' });
r = await s3.call('GET', '/api/owner/overview'); ok(r.s === 403, 'a student cannot open the owner numbers');
r = await anon.call('GET', '/api/owner/reports'); ok(r.s === 401, 'anonymous cannot read reports');
r = await owner.call('GET', '/api/owner/overview'); ok(r.s === 200 && r.j.students >= 1 && r.j.teachers >= 2 && r.j.lessons.total >= 1 && r.j.twins > 0 && r.j.ai, 'overview counts students, teachers, lessons and twins');
r = await s3.call('POST', '/api/feedback', { message: 'The next button does not work on my phone', page: '/practice/x' }); ok(r.s === 200, 'a student sends a report');
await teacher.call('POST', '/api/feedback', { message: 'Upload is slow', page: '/t/new', kind: 'improve' });
r = await anon.call('POST', '/api/assistant', { messages: [{ role: 'user', text: 'hi' }], page: '/' }); ok(r.s === 401, 'the assistant needs a login');
r = await s3.call('POST', '/api/assistant', { messages: [{ role: 'user', text: 'How do I change my password?' }], page: '/account' }); ok(r.s === 200 && r.j.text && r.j.actions.some(a => a.type === 'go' && a.path === '/account') && r.j.actions.some(a => a.type === 'report' && a.kind === 'idea') && !/\[\[/.test(r.j.text), 'the assistant answers and turns tags into buttons');
r = await teacher.call('POST', '/api/assistant', { messages: [{ role: 'user', text: 'x' }], page: '/t/' }); ok(r.s === 200 && !r.j.actions.some(a => a.path === '/account'), 'a teacher cannot be sent to a student page');
r = await anon.call('POST', '/api/assistant/visitor', { messages: [{ role: 'user', text: 'I am new here, sign up please' }], who: 'student', name: 'Abel', page: '/' }); ok(r.s === 200 && r.j.actions.some(a => a.type === 'flow' && a.flow === 'signup') && r.j.actions.some(a => a.type === 'go' && a.path === '/setup'), 'a visitor chat can offer sign-up and the guest button');
r = await anon.call('POST', '/api/assistant/visitor', { messages: [{ role: 'user', text: 'x' }], who: 'teacher', name: 'Dibora', page: '/' }); ok(r.s === 200 && !r.j.actions.some(a => a.path === '/account'), 'a visitor is never sent to account pages');
r = await anon.call('POST', '/api/feedback', { message: 'I cannot sign up at all', page: '/', kind: 'account' }); ok(r.s === 200, 'a visitor sends a report');
r = await s3.call('POST', '/api/assistant', { messages: [{ role: 'assistant', text: 'hello' }] }); ok(r.s === 400, 'the last chat message must be the person');
r = await owner.call('GET', '/api/owner/reports?status=new'); ok(r.j.length >= 2 && r.j.some(f => f.role === 'student' && /next button/.test(f.message) && f.kind === 'other') && r.j.some(f => f.role === 'teacher' && f.kind === 'improve'), 'owner reads reports with the sender role and kind');
const rep = r.j.find(f => /next button/.test(f.message));
r = await owner.call('PATCH', '/api/owner/reports/' + rep.id, { status: 'fixed' }); ok(r.s === 200, 'owner marks a report fixed');
r = await owner.call('GET', '/api/owner/reports?status=fixed'); ok(r.j.some(f => f.id === rep.id), 'fixed reports are listed under Fixed');
r = await owner.call('PATCH', '/api/owner/reports/' + rep.id, { status: 'nonsense' }); ok(r.s === 400, 'a bad status is refused');
r = await owner.call('DELETE', '/api/owner/reports/' + rep.id); ok(r.s === 200, 'owner deletes a report');
r = await owner.call('GET', '/api/owner/users?role=student&q=abel'); ok(r.j.users.some(u => /Abel/.test(u.name)), 'owner finds a student by name');
r = await owner.call('GET', '/api/owner/users?role=teacher'); ok(r.j.total >= 2 && r.j.users.every(u => u.email), 'owner lists teachers');
r = await owner.call('GET', '/api/owner/storage'); ok(r.s === 200 && r.j.tables.some(t => t.name === 'questions' && t.rows > 0) && r.j.lessons.length >= 1, 'storage lists tables and the biggest lessons');
r = await owner.call('POST', '/api/owner/cleanup'); ok(r.s === 200 && r.j.removed, 'cleanup runs');
r = await teacher.call('GET', '/api/owner/storage'); ok(r.s === 403, 'a teacher cannot see storage');


console.log('10. attacks from the pentest report');
{ const raw = (method, path, headers = {}, data) => fetch(BASE + path, { method, headers: { 'x-tibeb': '1', 'content-type': 'application/json', ...headers }, body: data === undefined ? undefined : JSON.stringify(data) });
  let x = await raw('POST', '/api/auth/logout', { origin: 'null' }); ok(x.status === 403, 'Origin: null is refused, not a 500 (' + x.status + ')');
  x = await raw('POST', '/api/auth/logout', { origin: 'https://' }); ok(x.status === 403, 'a broken Origin is refused (' + x.status + ')');
  x = await raw('POST', '/api/auth/logout', { origin: BASE + ', https://evil.example' }); ok(x.status === 403, 'two Origin values are refused (' + x.status + ')');
  x = await raw('POST', '/api/auth/logout', { origin: 'https://evil.example' }); ok(x.status === 403, 'a foreign Origin is refused');
  x = await raw('POST', '/api/auth/logout', {}); ok(x.status === 200, 'no Origin (same-origin) still works');
  x = await fetch(BASE + '/api/guests', { method: 'POST', headers: { 'x-tibeb': '1', 'content-type': 'application/json' }, body: JSON.stringify({ firstName: 'Sec', lastName: 'Cookie', gender: 'Male', grade: 9, section: 'A' }) });
  ok(/;\s*Secure/i.test(x.headers.get('set-cookie') || ''), 'the session cookie is always Secure');
  ok(x.headers.get('strict-transport-security') && !/preload/.test(x.headers.get('strict-transport-security')), 'HSTS has no inert preload');

  // one invite, many people at the same moment: exactly one teacher account
  const invR = (await owner.call('POST', '/api/owner/invites')).j;
  const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => raw('POST', '/api/auth/teacher/signup', {}, { token: invR.token, email: 'race' + i + RUN + '@lab.test', password: 'Correct-Horse-42' }).then(async r => ({ s: r.status, j: await r.json().catch(() => ({})) }))));
  ok(rs.filter(q => q.s === 200).length === 1, 'invite race: exactly one of 8 parallel signups wins (' + rs.map(q => q.s).join(',') + ')');
  ok(rs.every(q => q.s === 200 || q.s === 410), 'invite race: the others get "invite used", never a 500');
  const tl = (await owner.call('GET', '/api/owner/teachers')).j.filter(t => t.email.startsWith('race') && t.email.endsWith(RUN + '@lab.test'));
  ok(tl.length === 1, 'invite race: only ' + tl.length + ' teacher row exists');

  // a stranger cannot lock someone else out
  const vic = new Client(); await vic.call('POST', '/api/guests', { firstName: 'Vic', lastName: 'Tim', gender: 'Male', grade: 9, section: 'A' });
  await vic.call('POST', '/api/auth/signup', { email: 'victim' + RUN + '@x.test', password: 'Correct-Horse-42' });
  for (let i = 0; i < 6; i++) await raw('POST', '/api/auth/login', { 'cf-connecting-ip': '203.0.113.9' }, { email: 'victim' + RUN + '@x.test', password: 'wrong-wrong-' + i });
  x = await raw('POST', '/api/auth/login', { 'cf-connecting-ip': '203.0.113.9' }, { email: 'victim' + RUN + '@x.test', password: 'Correct-Horse-42' }); ok(x.status === 429, 'the attacker\'s own address is locked');
  x = await raw('POST', '/api/auth/login', { 'cf-connecting-ip': '198.51.100.7' }, { email: 'victim' + RUN + '@x.test', password: 'Correct-Horse-42' }); ok(x.status === 200, 'the real owner of the account can still log in from another address (' + x.status + ')');

  // changing the password signs out every other device
  const dev1 = new Client(), dev2 = new Client();
  await dev1.call('POST', '/api/auth/login', { email: 'victim' + RUN + '@x.test', password: 'Correct-Horse-42' }); await dev2.call('POST', '/api/auth/login', { email: 'victim' + RUN + '@x.test', password: 'Correct-Horse-42' });
  r = await dev1.call('POST', '/api/auth/password', { current: 'Correct-Horse-42', new: 'Another-Horse-77' }); ok(r.s === 200, 'password changed');
  r = await dev2.call('GET', '/api/me'); ok(!r.j.account, 'the other device was signed out');
  r = await dev1.call('GET', '/api/me'); ok(r.j.account && r.j.account.email === 'victim' + RUN + '@x.test', 'this device stays signed in');
  r = await vic.call('GET', '/api/me'); ok(!r.j.account, 'the older session (the "stolen" one) is dead');

  // unknown address gives the same answer as a wrong password
  x = await raw('POST', '/api/auth/login', { 'cf-connecting-ip': '192.0.2.50' }, { email: 'nobody' + RUN + '@x.test', password: 'whatever-123' }); const xj = await x.json();
  ok(x.status === 401 && xj.error.code === 'bad', 'unknown address: 401 bad');
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASSED'); process.exit(fails ? 1 : 0);
