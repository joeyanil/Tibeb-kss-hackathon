// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   INSIGHTS  -  what the teacher sees about their own students
   ---------------------------------------------------------------------
   Everything here is counted from real answers, nothing is guessed:
   - Every answer a student gives in practice on a teacher's lesson is recorded: which lesson, which question,
     which option they chose, right or wrong, who, which section, when. Every finished round records the meter.
   - A teacher only sees answers to their own lessons. Students are shown as "Abel K." (first name + last initial).
   - Rules for what is shown (so small numbers never mislead):
       * A question is ranked only after 5 answers.
       * A student is listed as "may need help" only after 10 answers and under 50% right.
       * A topic or section percentage is shown only after 10 answers.
       * We cannot know a student who never practiced: there is no class list yet, so "not started" is not shown.
   - The plain-words summary is written from these numbers by fixed rules. It is not an AI guess.
   - Deleting a student's account removes their name from the answers (the real server keeps the counts).
   ===================================================================== */
var MIN_Q = 5, MIN_N = 10, WEAK = 50;
function pct(c, n){ return n ? Math.round(c / n * 100) : 0; }
/* the numbers for one scope: {group:'all'|'9'|'11-natural', lesson:'all'|id, section:'all'|'A'} */
function insightsData(lessons, events, sc){
  var inScope = lessons.filter(function(l){ return l.status === 'published' && (sc.group === 'all' || l.group === sc.group) && (sc.lesson === 'all' || l.id === sc.lesson); });
  var byId = {}; inScope.forEach(function(l){ byId[l.id] = l; });
  var ev = events.filter(function(e){ return byId[e.lesson] && (sc.section === 'all' || e.who.section === sc.section); });
  var ans = ev.filter(function(e){ return e.type === 'answer'; }), rounds = ev.filter(function(e){ return e.type === 'round'; });
  var D = { lessons:inScope, answers:ans.length, correct:ans.filter(function(e){ return e.correct; }).length, rounds:rounds.length };
  var st = {}; ans.forEach(function(e){ var s = st[e.who.id] = st[e.who.id] || { id:e.who.id, name:e.who.name, section:e.who.section, n:0, c:0, last:0 }; s.n++; if(e.correct) s.c++; s.last = Math.max(s.last, e.at); });
  D.students = Object.keys(st).map(function(k){ return st[k]; });
  D.help = D.students.filter(function(s){ return s.n >= MIN_N && pct(s.c, s.n) < WEAK; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); });
  D.byLesson = inScope.map(function(l){ var a = ans.filter(function(e){ return e.lesson === l.id; }), c = a.filter(function(e){ return e.correct; }).length, who = {}; a.forEach(function(e){ who[e.who.id] = 1; }); return { l:l, n:a.length, c:c, students:Object.keys(who).length }; }).filter(function(x){ return x.n; });
  var qs = []; inScope.forEach(function(l){ l.questions.forEach(function(q){
    var a = ans.filter(function(e){ return e.q === q.id; }), c = a.filter(function(e){ return e.correct; }).length, wr = {};
    a.forEach(function(e){ if(!e.correct) wr[e.choice] = (wr[e.choice] || 0) + 1; });
    var top = Object.keys(wr).sort(function(x, y){ return wr[y] - wr[x]; })[0];
    var dist = q.options.map(function(o){ return a.filter(function(e){ return e.choice === o; }).length; });
    qs.push({ l:l, q:q, n:a.length, c:c, top:top, topN:top ? wr[top] : 0, dist:dist });
  }); });
  D.questions = qs.filter(function(x){ return x.n >= MIN_Q; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); });
  var te = ev.filter(function(e){ return e.type === 'test'; });
  D.tests = inScope.filter(function(l){ return l.test || te.some(function(e){ return e.lesson === l.id; }); }).map(function(l){
    var a = te.filter(function(e){ return e.lesson === l.id; }).sort(function(x, y){ return pct(y.correct, y.n) - pct(x.correct, x.n); }), n = a.length, b = [0, 0, 0, 0], pq = {};
    a.forEach(function(e){ var p = pct(e.correct, e.n); b[p < 40 ? 0 : p < 60 ? 1 : p < 80 ? 2 : 3]++; (e.qs || []).forEach(function(x){ var o = pq[x.id] = pq[x.id] || { n:0, c:0 }; o.n++; if(x.ok) o.c++; }); });
    var hard = l.questions.filter(function(q){ return pq[q.id] && pq[q.id].n >= 3; }).map(function(q){ return { q:q, n:pq[q.id].n, c:pq[q.id].c }; }).sort(function(x, y){ return pct(x.c, x.n) - pct(y.c, y.n); }).filter(function(x){ return pct(x.c, x.n) < 70; }).slice(0, 3);
    return { l:l, n:n, size:l.test ? l.test.size : 0, avg:n ? Math.round(a.reduce(function(t, e){ return t + pct(e.correct, e.n); }, 0) / n) : 0, avgSecs:n ? Math.round(a.reduce(function(t, e){ return t + e.secs; }, 0) / n) : 0, b:b, rows:a, left:a.filter(function(e){ return e.left > 0; }).length, hard:hard };
  });
  D.testsTaken = te.length; D.testLeft = te.filter(function(e){ return e.left > 0; }).length;
  var sec = {}; ans.forEach(function(e){ var k = e.who.section || '?', s = sec[k] = sec[k] || { name:k, n:0, c:0, who:{} }; s.n++; if(e.correct) s.c++; s.who[e.who.id] = 1; });
  D.sections = Object.keys(sec).sort().map(function(k){ var s = sec[k]; s.students = Object.keys(s.who).length; return s; });
  var last = {}; rounds.forEach(function(e){ var k = e.who.id + '|' + e.lesson; if(!last[k] || e.at > last[k].at) last[k] = e; });
  D.levels = LEVELS.map(function(){ return 0; }); Object.keys(last).forEach(function(k){ D.levels[Math.max(0, levelIdx(last[k].after))]++; }); D.levelTotal = Object.keys(last).length;
  var today = new Date(); today.setHours(0, 0, 0, 0); D.days = [];
  for(var i = 6; i >= 0; i--){ var s0 = today.getTime() - i * 86400000, e0 = s0 + 86400000, a = ans.filter(function(e){ return e.at >= s0 && e.at < e0; }); D.days.push({ t:s0, n:a.length }); }
  return D;
}
/* the plain-words summary: fixed rules over the numbers, no guessing */
function insightLines(D){
  var out = [];
  if(!D.answers) return out;
  out.push([ 'users', D.students.length + (D.students.length === 1 ? ' student has' : ' students have') + ' practiced. They gave ' + D.answers + ' answers, and ' + pct(D.correct, D.answers) + '% were right.' ]);
  var tl = D.byLesson.filter(function(x){ return x.n >= MIN_N; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); });
  if(D.byLesson.length > 1 && tl.length > 1) out.push([ 'target', '“' + tl[0].l.title + '” is the hardest topic so far, with ' + pct(tl[0].c, tl[0].n) + '% right. “' + tl[tl.length - 1].l.title + '” is the strongest, with ' + pct(tl[tl.length - 1].c, tl[tl.length - 1].n) + '%.' ]);
  var hq = D.questions[0]; if(hq && pct(hq.c, hq.n) < 70){
    out.push([ 'info', 'Only ' + pct(hq.c, hq.n) + '% got this right: “' + hq.q.text + '”' + (hq.top ? ' The wrong answer picked most was “' + hq.top + '” (' + hq.topN + ' of ' + (hq.n - hq.c) + ' wrong answers).' : '') ]);
  }
  var sc = D.sections.filter(function(s){ return s.n >= MIN_N; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); });
  if(sc.length > 1 && pct(sc[sc.length - 1].c, sc[sc.length - 1].n) - pct(sc[0].c, sc[0].n) >= 10) out.push([ 'chart', 'Section ' + sc[0].name + ' scores ' + (pct(sc[sc.length - 1].c, sc[sc.length - 1].n) - pct(sc[0].c, sc[0].n)) + ' points lower than section ' + sc[sc.length - 1].name + ' (' + pct(sc[0].c, sc[0].n) + '% and ' + pct(sc[sc.length - 1].c, sc[sc.length - 1].n) + '%).' ]);
  if(D.help.length) out.push([ 'user', D.help.length + (D.help.length === 1 ? ' student is' : ' students are') + ' under ' + WEAK + '% after ' + MIN_N + ' or more answers. See the list below.' ]);
  if(!D.questions.length) out.push([ 'clock', 'Questions are ranked after ' + MIN_Q + ' answers each. There are not enough answers yet.' ]);
  return out;
}
/* POST /insights/analysis  -> plain-English AI analysis of the class, each lesson and each student.
   The server sends the AI only the counted numbers (percentages, concepts, the most common wrong answers) and asks it to
   write 1 to 3 short sentences each. If the AI is unavailable, the sentences are written by fixed rules from the same numbers. */
/* ===== RULE FOR THE INSIGHTS ANALYSIS (set by the product owner) =====
   Insights only SHOWS the teacher what is happening. It never tells, orders, advises or prompts the teacher.
   - No instructions or recommendations anywhere: no "go over", "teach again", "check on", "spend time", "try", "should", "consider", "needs to".
   - No suggestion cards, no to-do lists, no calls to action.
   - Write what is true and let the teacher decide: what students understand, what they struggle with, who is struggling.
   - A lesson is a lesson. A part of a lesson that students miss or struggle with is a CONCEPT. Never call a concept a "topic".
   - Never show questions (or question numbers) as analysis. The teacher reads concepts, not "question 7".
   - Counts of students ("2 of 10 understand it") and plain words (Strong / Okay / Weak), not a percentage for each student.
   - The real server writes this text with the AI from counted results per concept and per student. This function is only a stand-in that writes sentences by rule. ===== */
function writeInsights(m){
  function first(n){ return String(n || '').split(' ')[0]; }
  function list(a){ return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function cstat(L){ return L.concepts.filter(function(c){ return c.p !== null; }); }
  function helpIn(L){ return L.who.filter(function(w){ return w.n >= 5 && pct(w.c, w.n) < WEAK2; }); }
  function sConc(sid, lid){ var s = m.students.filter(function(x){ return x.id === sid; })[0], r = []; if(!s) return r;
    Object.keys(s.byConcept).forEach(function(k){ var o = s.byConcept[k]; if(o.lid === lid && o.n >= 3) r.push({ name:o.name, p:pct(o.c, o.n) }); }); return r.sort(function(a, b){ return a.p - b.p; }); }
  var out = { cls:'', lessons:{}, topics:{}, students:{} };
  if(m.n < MIN_N) out.cls = 'There are not enough answers yet to say how the class is doing.';
  else {
    var ls = m.lessons.filter(function(x){ return x.p !== null; }), t = [], wk = [];
    ls.forEach(function(L){ cstat(L).forEach(function(c){ if(c.p < 75) wk.push({ n:c.name, t:L.l.title, p:c.p }); }); });
    wk.sort(function(a, b){ return a.p - b.p; });
    t.push(m.pct >= 75 ? 'The class understands most of this material.' : m.pct >= 50 ? 'The class understands the basics, but some parts are not clear yet.' : 'The class is finding this material hard.');
    if(wk.length) t.push('The weakest concepts are ' + list(wk.slice(0, 2).map(function(c){ return c.n + ' in ' + c.t; })) + '.');
    var hl = ls.filter(function(L){ return helpIn(L).length; }); if(hl.length) t.push('Some students are struggling in ' + list(hl.slice(0, 2).map(function(L){ return L.l.title; })) + '.');
    out.cls = t.join(' ');
  }
  m.lessons.forEach(function(L){
    if(!L.n){ out.lessons[L.l.id] = 'No answers yet.'; return; }
    if(L.p === null){ out.lessons[L.l.id] = 'Too early to say. Students have only answered a few questions.'; return; }
    var cs = cstat(L), w = cs[0], s = cs[cs.length - 1], t = [], tp = [];
    if(cs.length > 1 && w.p < 75 && s.p - w.p >= 10) t.push('Students understand ' + s.name + ' but struggle with ' + w.name + '.');
    else if(w && w.p < 75) t.push('Students struggle with ' + w.name + '.');
    else t.push('Students understand this lesson well.');
    if(L.pr.n >= MIN_Q && L.te.takers >= 3 && L.te.avg < pct(L.pr.c, L.pr.n) - 10) t.push('Test results are weaker than practice results.');
    out.lessons[L.l.id] = t.join(' ');
    var hs = helpIn(L);
    if(hs.length) out.lessons[L.l.id] += ' ' + list(hs.slice(0, 3).map(function(x){ return first(x.name); })) + (hs.length > 3 ? ' and ' + (hs.length - 3) + ' more' : '') + (hs.length === 1 ? ' is' : ' are') + ' struggling.';
    L.concepts.forEach(function(c){
      var g = c.grp || { total:0, strong:0, weak:[] }, k = L.l.id + '|' + c.name, note, tip;
      if(c.p === null || g.total < 2){ out.topics[k] = { note:'Too early to say. Few students have answered questions on this concept.' }; return; }
      if(c.p >= 75) note = 'Most students understand this concept.';
      else if(g.weak.length * 2 >= g.total) note = 'Most students are struggling with this concept.';
      else note = 'Some students understand this concept, but many are still unsure.';
      out.topics[k] = { note:note };
    });
    hs.forEach(function(x){
      var sc2 = sConc(x.id, L.l.id), wk2 = sc2.filter(function(c){ return c.p < WEAK2; }), ok2 = sc2.filter(function(c){ return c.p >= 75; }), t2 = [];
      t2.push(first(x.name) + ' is struggling' + (wk2.length ? ' with ' + list(wk2.slice(0, 3).map(function(c){ return c.name; })) : ' in this lesson') + '.');
      if(ok2.length) t2.push(first(x.name) + ' understands ' + list(ok2.slice(0, 2).map(function(c){ return c.name; })) + '.');
      out.students[x.id + '|' + L.l.id] = t2.join(' ');
    });
  });
  return out;
}
/* The sentences above are written by fixed rules from the counted numbers. The class summary is then asked
   from the AI (counted facts only). If the AI is unavailable the rule-based sentence stays. */
/* The AI analysis of ONE lesson, only when the teacher asks for it. The server saves the answer, so asking again about the same answers costs nothing. */
function analyzeLesson(m, L){
  var wrong = L.n - L.c;
  var cs = L.concepts.filter(function(c){ return c.n - c.c > 0; }).map(function(c){ return { name:c.name, answers:c.n, wrong:c.n - c.c, studentsMissed:c.ms || 0 }; }).sort(function(a, b){ return b.wrong - a.wrong; }).slice(0, 8);
  var qs = L.qs.filter(function(x){ return x.n - x.c > 0; }).sort(function(a, b){ return (b.n - b.c) - (a.n - a.c); }).slice(0, 4).map(function(x){ return { question:x.q.text.slice(0, 160), concept:x.concept, wrong:x.n - x.c, answers:x.n, commonWrongAnswer:x.top ? x.top.slice(0, 80) : '', rightAnswer:x.q.options[x.q.answer].slice(0, 80) }; });
  var t = L.l.title.slice(0, 80);
  return API.analyze({ answers:L.n, wrong:wrong, students:L.students, lessons:[{ lesson:t, answers:L.n, wrong:wrong, studentsMissed:L.who.filter(function(w){ return w.c < w.n; }).length, concepts:cs, mostMissed:qs }] })
    .then(function(r){ var x = (r && r.lessons || [])[0]; if(!x || !x.note) throw new Error('empty'); return (x.overall ? x.overall + '\n\n' : '') + x.note; });
}

/* ---- Insights model: one place that turns recorded answers into lessons, concepts, questions and students.
   Every record is {lesson, question, right?, choice, who, time, from:'p' practice | 't' test}. A percentage only
   shows when enough answers stand behind it (a concept needs MIN_C, a class needs MIN_N). ---- */
var MIN_C = 5, WEAK2 = 55;
function insightsModel(lessons, events, sc){
  var scope = lessons.filter(function(l){ return l.status === 'published' && (sc.group === 'all' || l.group === sc.group) && (sc.lesson === 'all' || l.id === sc.lesson); });
  var byId = {}; scope.forEach(function(l){ byId[l.id] = l; });
  var ev = events.filter(function(e){ return byId[e.lesson] && (sc.section === 'all' || e.who.section === sc.section); });
  var recs = [], tests = ev.filter(function(e){ return e.type === 'test'; });
  ev.filter(function(e){ return e.type === 'answer' && (e.att || 1) < 2; }).forEach(function(e){ recs.push({ l:e.lesson, q:e.q, ok:!!e.correct, ch:e.choice, who:e.who, at:e.at, src:'p' }); });  /* first try only, so fixing a mistake later does not hide it */
  tests.forEach(function(e){ (e.qs || []).forEach(function(x, k){ recs.push({ l:e.lesson, q:x.id, ok:!!x.ok, ch:x.ch, who:e.who, at:e.at + k, src:'t' }); }); });
  recs.sort(function(a, b){ return a.at - b.at; });
  var qIndex = {}; scope.forEach(function(l){ l.questions.forEach(function(q){ qIndex[l.id + '|' + q.id] = q; }); });
  var M2 = { n:recs.length, c:recs.filter(function(r){ return r.ok; }).length, testsTaken:tests.length };
  M2.pct = pct(M2.c, M2.n);
  /* lessons */
  M2.lessons = scope.map(function(l){
    var r = recs.filter(function(x){ return x.l === l.id; }), c = r.filter(function(x){ return x.ok; }).length, pr = r.filter(function(x){ return x.src === 'p'; }), te = tests.filter(function(e){ return e.lesson === l.id; });
    var qs = l.questions.map(function(q){
      var rr = r.filter(function(x){ return x.q === q.id; }), qc = rr.filter(function(x){ return x.ok; }).length, wr = {};
      rr.forEach(function(x){ if(!x.ok && x.ch) wr[x.ch] = (wr[x.ch] || 0) + 1; });
      var top = Object.keys(wr).sort(function(a, b){ return wr[b] - wr[a]; })[0];
      return { q:q, n:rr.length, c:qc, top:top, topN:top ? wr[top] : 0, dist:q.options.map(function(o){ return rr.filter(function(x){ return x.ch === o; }).length; }), concept:q.concept || '' };
    });
    var cm = {}; qs.forEach(function(x){ var k = x.concept || 'Other questions', o = cm[k] = cm[k] || { name:k, n:0, c:0, qs:[] }; o.n += x.n; o.c += x.c; o.qs.push(x); });
    var concepts = Object.keys(cm).map(function(k){ var o = cm[k]; o.p = o.n >= MIN_C ? pct(o.c, o.n) : null; return o; })
      .sort(function(a, b){ return (a.p === null ? 999 : a.p) - (b.p === null ? 999 : b.p) || b.n - a.n; });
    var cg = {}; r.forEach(function(x){ var q = qIndex[x.l + '|' + x.q], cn = (q && q.concept) || 'Other questions', g = cg[cn] = cg[cn] || {}, w = g[x.who.id] = g[x.who.id] || { name:x.who.name, n:0, c:0 }; w.n++; if(x.ok) w.c++; });
    concepts.forEach(function(c){ var g = cg[c.name] || {}, a = Object.keys(g).map(function(k){ return g[k]; }).filter(function(w){ return w.n >= 3; });
      c.ms = Object.keys(g).filter(function(k){ return g[k].c < g[k].n; }).length;
      c.grp = { total:a.length, strong:a.filter(function(w){ return pct(w.c, w.n) >= 75; }).length, weak:a.filter(function(w){ return pct(w.c, w.n) < WEAK2; }).map(function(w){ return w.name; }) }; });
    var who = {}; r.forEach(function(x){ var w = who[x.who.id] = who[x.who.id] || { id:x.who.id, name:x.who.name, section:x.who.section, n:0, c:0 }; w.n++; if(x.ok) w.c++; });
    var wl = Object.keys(who).map(function(k){ return who[k]; }).sort(function(a, b){ return (a.n >= 3 ? pct(a.c, a.n) : 101) - (b.n >= 3 ? pct(b.c, b.n) : 101); });
    var T = { takers:te.length, size:l.test ? l.test.size : te.length ? te[0].n : 0, avg:te.length ? Math.round(te.reduce(function(t, e){ return t + pct(e.correct, e.n); }, 0) / te.length) : 0,
      avgSecs:te.length ? Math.round(te.reduce(function(t, e){ return t + e.secs; }, 0) / te.length) : 0, left:te.filter(function(e){ return e.left > 0; }).length };
    var ready = wl.some(function(w){ return w.n >= Math.max(1, l.questions.length); });          /* at least one student has answered every question of the lesson */
    return { l:l, ready:ready, n:r.length, c:c, p:ready ? pct(c, r.length) : null, students:wl.length, pr:{ n:pr.length, c:pr.filter(function(x){ return x.ok; }).length }, te:T, concepts:concepts, qs:qs, who:wl };
  });
  M2.lessons.sort(function(a, b){ return (a.p === null ? 1000 - Math.min(a.n, 99) : a.p) - (b.p === null ? 1000 - Math.min(b.n, 99) : b.p); });
  /* students: judged across all the lessons in scope, never from one slip */
  var sm = {};
  recs.forEach(function(x){
    var s = sm[x.who.id] = sm[x.who.id] || { id:x.who.id, name:x.who.name, section:x.who.section, n:0, c:0, last:0, byLesson:{}, byConcept:{}, recs:[] };
    s.n++; if(x.ok) s.c++; s.last = Math.max(s.last, x.at);
    var l = byId[x.l], q = qIndex[x.l + '|' + x.q], bl = s.byLesson[x.l] = s.byLesson[x.l] || { title:l.title, n:0, c:0 }; bl.n++; if(x.ok) bl.c++;
    var cn = (q && q.concept) || 'Other questions', ck = x.l + '|' + cn, bc = s.byConcept[ck] = s.byConcept[ck] || { name:cn, lid:x.l, title:l.title, n:0, c:0 }; bc.n++; if(x.ok) bc.c++;
    s.recs.push({ ok:x.ok, ch:x.ch, src:x.src, qq:q });
  });
  M2.students = Object.keys(sm).map(function(k){
    var s = sm[k], ls = Object.keys(s.byLesson).map(function(z){ return s.byLesson[z]; }).filter(function(z){ return z.n >= 3; });
    s.weakLessons = ls.filter(function(z){ return pct(z.c, z.n) < WEAK2; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); }).map(function(z){ return z.title; });
    var wc = Object.keys(s.byConcept).map(function(z){ return s.byConcept[z]; }).filter(function(z){ return z.n >= 3 && pct(z.c, z.n) < WEAK2; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); })[0];
    s.weakConcept = wc ? wc.name : '';
    s.help = s.n >= MIN_N && pct(s.c, s.n) < WEAK2 && (ls.length < 2 || s.weakLessons.length >= 2);
    if(s.n >= 20){ var k2 = 10, a = s.recs.slice(0, s.n - k2), b = s.recs.slice(-k2); s.trend = { before:pct(a.filter(function(z){ return z.ok; }).length, a.length), after:pct(b.filter(function(z){ return z.ok; }).length, b.length), nb:a.length, na:b.length }; }
    return s;
  });
  M2.help = M2.students.filter(function(s){ return s.help; }).sort(function(a, b){ return pct(a.c, a.n) - pct(b.c, b.n); });
  return M2;
}
function barCls(p){ return p < 50 ? 'lo' : p < 75 ? 'mid' : 'hi'; }
function ibar(label, p, right, sub, attr){
  return '<'+(attr ? 'button type="button" '+attr : 'div')+' class="ibar"><span class="il"><b>'+label+'</b>'+(sub ? '<small>'+sub+'</small>' : '')+'</span><span class="ib" role="img" aria-label="'+p+' percent right"><i class="'+barCls(p)+'" style="width:'+p+'%"></i></span><span class="iv">'+right+'</span></'+(attr ? 'button' : 'div')+'>';
}
function verdict(p){ return p >= 75 ? ['hi', 'Your class is doing well'] : p >= 55 ? ['mid', 'Doing okay, with some gaps'] : ['lo', 'Your class is struggling here']; }
function stLabel(s){ return s.n < MIN_N ? ['wait', 'Too early'] : pct(s.c, s.n) < WEAK ? ['lo', 'Needs help'] : pct(s.c, s.n) < 75 ? ['mid', 'Okay'] : ['hi', 'Strong']; }
function copyText(t){
  function fb(){ var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try{ document.execCommand('copy'); }catch(e){} a.remove(); }
  try{ if(navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(fb); }catch(e){}
  fb(); return Promise.resolve();
}
function pageTeacherInsights(view){
  var alive = true, lessons = [], events = [], sc = { group:'all', lesson:'all', section:'all' }, ddC = null, ddL = null, openF = false, M2 = null, AI = null, aiKey = '', aiSeq = 0;
  view.innerHTML = '<div class="page">'+tHeader('Insights', '', '<span class="hr">'+tMenuBtn(store.data.account)+'</span>', '', false, 'chart')+'<div class="sk" style="height:200px;border-radius:28px;margin-top:20px"></div>'+lessonSkeleton(3)+'</div>';
  function pubs(){ return lessons.filter(function(l){ return l.status === 'published'; }); }
  function groups(){ var g = []; pubs().forEach(function(l){ if(g.indexOf(l.group) < 0) g.push(l.group); }); return g; }
  function secList(){ var s = []; pubs().filter(function(l){ return (sc.group === 'all' || l.group === sc.group) && (sc.lesson === 'all' || l.id === sc.lesson); }).forEach(function(l){ l.sections.forEach(function(x){ if(s.indexOf(x) < 0) s.push(x); }); }); return s.sort(); }
  function scopeText(){
    var l = sc.lesson === 'all' ? null : pubs().filter(function(x){ return x.id === sc.lesson; })[0];
    return (l ? l.title : sc.group === 'all' ? 'All my lessons' : groupLabel(sc.group) + ' · all lessons') + (sc.section === 'all' ? '' : ' · Section ' + sc.section);
  }
  function shell(){
    view.innerHTML = '<div class="page">'+tHeader('Insights', '', '<span class="hr">'+tMenuBtn(store.data.account)+'</span>', '', false, 'chart')+
      '<section class="card scope"><button type="button" class="scope-b" data-act="filt" aria-expanded="false" aria-controls="fbox"><span><small>Showing</small><b id="scTxt"></b></span><span class="chg">Change'+ic('chev')+'</span></button>'+
      '<div id="fbox" hidden><div class="two"><div class="field"><span class="lab" id="fc-l">Class</span><div id="fc"></div></div><div class="field"><span class="lab" id="fl-l">Lesson</span><div id="fl"></div></div></div>'+
      '<span class="lab" id="fs-l" style="margin-top:14px">Section</span><div class="tp-grid" id="fs" role="radiogroup" aria-labelledby="fs-l"></div></div></section><div id="insBody"></div></div>';
    ddC = dropdown($('#fc', view), { id:'fcc', labelId:'fc-l', placeholder:'All my classes', onChange:function(v){ sc.group = v; sc.lesson = 'all'; sc.section = 'all'; lessonOpts(); draw(); } });
    ddL = dropdown($('#fl', view), { id:'fll', labelId:'fl-l', placeholder:'All lessons', onChange:function(v){ sc.lesson = v; sc.section = 'all'; chips(); draw(); } });
    classOpts(); lessonOpts();
  }
  function classOpts(){ ddC.setOptions([{ v:'all', t:'All my classes' }].concat(groups().map(function(g){ return { v:g, t:groupLabel(g) }; })), sc.group); }
  function lessonOpts(){ ddL.setOptions([{ v:'all', t:'All lessons' }].concat(pubs().filter(function(l){ return sc.group === 'all' || l.group === sc.group; }).map(function(l){ return { v:l.id, t:l.title }; })), sc.lesson); chips(); }
  function chips(){ var s = secList(); $('#fs', view).innerHTML = ['all'].concat(s).map(function(x){ return '<button type="button" class="tp-b'+(x === 'all' ? '' : ' sq')+'" role="radio" aria-checked="'+(sc.section === x)+'" data-sec="'+x+'" style="min-height:42px">'+(x === 'all' ? 'All sections' : x)+'</button>'; }).join(''); }
  function body(h){ $('#insBody', view).innerHTML = h; }

  function tone(p){ return p === null ? 'na' : p < 50 ? 'lo' : p < 75 ? 'mid' : 'hi'; }
  function word(p){ return p === null ? 'Too early' : p < 50 ? 'Struggling' : p < 75 ? 'Needs review' : 'Doing well'; }
  function cword(p){ return p === null ? 'Too early' : p < 50 ? 'Weak' : p < 75 ? 'Okay' : 'Strong'; }
  function tState(c){ var g = c.grp; if(c.p === null || !g || g.total < 2) return c.p === null ? null : c.p; return g.weak.length * 2 >= g.total ? 40 : g.strong * 2 >= g.total ? 85 : 60; }
  function chip(p, w){ return '<span class="chip2 '+tone(p)+'">'+(w || word(p))+'</span>'; }
  function aiHtml(t){ var a = String(t || '').split('\n\n'); return a.length > 1 ? '<b class="ai-o">'+esc(a[0])+'</b>'+esc(a.slice(1).join(' ')) : esc(a[0]); }
  var ANA = {};                                                    /* analyses the teacher asked for, kept while this page is open */
  function anaBox(id, L){
    if(!L.ready) return '';
    var a = ANA[id];
    return '<div class="card ai" style="margin-top:0" id="anaBox"><p class="ai-h">'+ic('spark')+'Analysis</p>'+
      (a ? '<p class="ai-t">'+aiHtml(a)+'</p>' : '<p class="ai-t" id="anaTxt" hidden></p><button class="btn gold block" type="button" id="anaGo" style="margin-top:6px">Analyze</button>')+'</div>';
  }
  function bindAna(id, L){
    var go_ = $('#anaGo'); if(!go_) return;
    go_.addEventListener('click', function(){
      go_.disabled = true; go_.innerHTML = 'Analyzing…'; var t = $('#anaTxt'); t.hidden = true;
      analyzeLesson(M2, L).then(function(txt){ ANA[id] = txt; var b = $('#anaBox'); if(b){ b.innerHTML = '<p class="ai-h">'+ic('spark')+'Analysis</p><p class="ai-t">'+aiHtml(txt)+'</p>'; M.from($('.ai-t', b), { y:6, duration:.4, stagger:0 }); } })
      .catch(function(){ go_.disabled = false; go_.innerHTML = 'Try again'; t.hidden = false; t.textContent = 'Couldn’t analyze right now.'; });
    });
  }
  function helpIn(L){ return L.who.filter(function(w){ return w.n >= 5 && pct(w.c, w.n) < WEAK2; }); }
  function lessonRow(L){
    var l = L.l, sj = SUBJECTS[l.subject.k] || { cls:'t-mat' }, hn = helpIn(L).length;
    return '<button type="button" class="lrow2" data-lesson="'+l.id+'"><span class="tile2 '+sj.cls+'" aria-hidden="true">'+ic(subIcon(l.subject.k))+'</span><span class="il"><b>'+esc(l.title)+'</b><small>'+L.students+(L.students === 1 ? ' student' : ' students')+(hn ? ' · '+hn+(hn === 1 ? ' needs help' : ' need help') : '')+'</small></span>'+chip(L.p)+ic('chev')+'</button>';
  }
  function lessonSheet(id){
    var L = M2.lessons.filter(function(x){ return x.l.id === id; })[0]; if(!L) return;
    var need = helpIn(L), cs = L.concepts.filter(function(c){ return c.p !== null && c.grp && c.grp.total >= 2; });
    var h = anaBox(id, L)+
      (cs.length ? '<h3 class="ds-h">Concepts</h3>'+cs.map(function(c, i){ var g = c.grp || { total:0, strong:0, weak:[] }, k = id+'|'+c.name;
        return '<details class="tp2 '+tone(tState(c))+'"'+(i === 0 && c.p !== null && c.p < 75 ? ' open' : '')+'><summary><span class="il"><b>'+esc(c.name)+'</b><small>'+(g.total >= 2 ? g.strong+' of '+g.total+' students understand it' : 'Too early to say')+'</small></span>'+chip(tState(c), cword(tState(c)))+ic('chev')+'</summary>'+
          '<div class="tp2-b">'+          (g.weak.length ? '<p class="tp2-l"><small>Struggling</small>'+g.weak.map(function(n){ return '<span class="nm">'+esc(n)+'</span>'; }).join('')+'</p>' : '')+
          '</div></details>'; }).join('') : '')+
      '<h3 class="ds-h">Students who need help</h3>'+
      (need.length ? '<div class="card ilist stu" style="padding:4px 14px">'+need.map(function(w){
        return '<button type="button" class="stu-r" data-stu="'+esc(w.id)+'" data-in="'+esc(id)+'"><span class="sav" aria-hidden="true">'+esc(w.name.charAt(0))+'</span><span class="il"><b>'+esc(w.name)+'</b><small>Section '+esc(w.section)+'</small></span>'+ic('chev')+'</button>'; }).join('')+'</div>'
        : '<div class="card coming"><p style="margin:0">'+(L.n ? 'No student needs extra help in this lesson.' : 'No answers yet.')+'</p></div>')+
      '<div class="sh-act"><button class="btn gold block" type="button" data-sh="close">Close</button></div>';
    sheetUI({ title:esc(L.l.title), html:h }); bindAna(id, L);
  }
  function studentSheet(id, lid){
    var s = M2.students.filter(function(x){ return x.id === id; })[0], L = M2.lessons.filter(function(x){ return x.l.id === lid; })[0]; if(!s || !L) return;
    var cc = []; Object.keys(s.byConcept).forEach(function(k){ var o = s.byConcept[k]; if(o.lid === lid && o.n >= 3) cc.push({ name:o.name, p:pct(o.c, o.n) }); }); cc.sort(function(a, b){ return a.p - b.p; });
    var h = '<p class="ds-s" style="margin:-4px 0 12px;color:var(--ink-3)">Section '+esc(s.section)+' · '+esc(L.l.title)+'</p>'+
      (cc.length ? '<h3 class="ds-h">Concepts</h3><div class="card ilist" style="padding:4px 14px">'+cc.map(function(c){ return '<div class="srow2"><span class="il"><b>'+esc(c.name)+'</b></span>'+chip(c.p, cword(c.p))+'</div>'; }).join('')+'</div>' : '')+
      '<div class="sh-act"><button class="btn gold block" type="button" data-sh="close">Close</button></div>';
    sheetUI({ title:esc(s.name), html:h });
  }
  function draw(){
    $('#scTxt', view).textContent = scopeText();
    if(!pubs().length){ body('<div class="card coming" style="margin-top:18px"><span class="tile" aria-hidden="true">'+ic('chart')+'</span><h2 class="h1" style="margin-top:6px;font-size:22px">No published lessons</h2><a class="btn gold" href="/t/lessons">Go to your lessons</a></div>'); return; }
    M2 = insightsModel(lessons, events, sc);
    var h = '';
    var p = M2.pct, v = tone(M2.n >= MIN_N ? p : null), C = 2 * Math.PI * 46, ringCol = { hi:'#47D393', mid:'#F5B316', lo:'#FF8676', na:'#8FA3E8' }[v];
    var lastAt = 0; M2.students.forEach(function(s){ lastAt = Math.max(lastAt, s.last); });
    h += '<section class="ihero hero '+v+'" aria-label="Class snapshot">'+ORBS+'<div class="ih-top"><div class="ig" role="img" aria-label="'+(M2.n ? p + ' percent of answers were right' : 'No answers yet')+'"><svg viewBox="0 0 108 108" aria-hidden="true"><circle cx="54" cy="54" r="46" class="tr"/><circle cx="54" cy="54" r="46" class="fg" style="stroke:'+ringCol+'" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+(C * (1 - (M2.n ? p : 0) / 100)).toFixed(1)+'"/></svg><span><b>'+(M2.n ? p : '–')+'<small>%</small></b><i>right</i></span></div>'+
      '<div class="it"><p class="eyebrow">Class snapshot</p><h2>'+(M2.n < MIN_N ? 'Too early to say' : v === 'hi' ? 'Doing well' : v === 'mid' ? 'Doing okay' : 'Struggling')+'</h2><p>'+(lastAt ? 'Last practice '+ago(lastAt).toLowerCase() : 'No practice yet')+'</p></div></div>'+
      '<div class="istats"><div><b>'+M2.students.length+'</b><span>'+(M2.students.length === 1 ? 'Student' : 'Students')+'</span></div><div><b>'+M2.n+'</b><span>Answers</span></div><div class="'+(M2.help.length ? 'warnx' : '')+'"><b>'+M2.help.length+'</b><span>Need help</span></div><div><b>'+M2.testsTaken+'</b><span>'+(M2.testsTaken === 1 ? 'Test taken' : 'Tests taken')+'</span></div></div></section>';
    h += '<div class="sec-h"><h2>Lessons</h2></div><section class="card ilist lrows">'+M2.lessons.map(lessonRow).join('')+'</section>';
    h += '<div class="tp-pad" style="height:40px"></div>';
    body(h); M.enter(view, '#insBody > *');
  }
  function load(){
    Promise.all([API.listLessons(), API.getEvents()]).then(function(r){ if(!alive) return; lessons = r[0]; events = r[1]; shell(); chips(); draw(); })
    .catch(function(){ if(alive) view.innerHTML = '<div class="page">'+tHeader('Insights', '', '', '', false, 'chart')+'<div class="err" style="margin-top:20px">'+ic('wifi')+'<span>We couldn’t load your insights. Check your internet.</span><button type="button" class="btn" data-act="retry">Try again</button></div></div>'; });
  }
  load();
  var onClick = function(e){
    var s = e.target.closest('[data-sec]'); if(s){ sc.section = s.dataset.sec; $$('#fs .tp-b', view).forEach(function(b){ b.setAttribute('aria-checked', b.dataset.sec === sc.section ? 'true' : 'false'); }); draw(); return; }
    var ls = e.target.closest('[data-lesson]'); if(ls){ lessonSheet(ls.dataset.lesson); return; }
    var st = e.target.closest('[data-stu]'); if(st){ studentSheet(st.dataset.stu, st.dataset.in); return; }
    var a = e.target.closest('[data-act]'); if(!a) return; var an = a.dataset.act;
    if(an === 'retry') navigate();
    else if(an === 'filt'){ openF = !openF; $('#fbox', view).hidden = !openF; a.setAttribute('aria-expanded', openF); }
    
    
  };
  view.addEventListener('click', onClick);
  var onDoc = function(e){ var st = e.target.closest('.sheet [data-stu]'); if(st && alive){ studentSheet(st.dataset.stu, st.dataset.in); } };
  document.addEventListener('click', onDoc);
  return function(){ alive = false; closePops(); if(ddC) ddC.destroy(); if(ddL) ddL.destroy(); view.removeEventListener('click', onClick); document.removeEventListener('click', onDoc); };
}

/* ---------- Account ---------- */
function pageTeacherAccount(view){
  var acc = store.data.account, pf = acc.profile, google = acc.provider === 'google', hasPw = google ? !!acc.hasPassword : true;
  var gk = Object.keys(pf.groups);
  view.innerHTML = '<div class="page">'+tHeader('Account', '', '', '', false, 'user')+
    '<section class="hero idhero">'+ORBS+tAvatar(acc, 'l')+'<h2 class="hh">'+esc(pf.first+' '+pf.last)+'</h2><p class="hs">'+esc(acc.email)+'</p><div class="chips"><span class="chip dk">Teacher</span><span class="chip dk">'+esc(SCHOOL.name.split(' ')[0])+'</span><span class="chip dk">'+gk.length+(gk.length === 1 ? ' class' : ' classes')+'</span></div></section>'+
    '<div class="sec-h"><h2>Your classes</h2></div><div class="card" style="overflow:hidden">'+arow('classes', 'edit', 'Edit what you teach', '')+'</div>'+
    '<div class="sec-h"><h2>Appearance</h2></div><div class="card setcard">'+prefHtml()+'</div>'+
    '<div class="sec-h"><h2>Sign in</h2></div><div class="card" style="overflow:hidden"><div class="drow" style="padding:13px 16px;border-top:0"><span class="dv"><small>You sign in with</small><b>'+(google ? (hasPw ? 'Google, or email and password' : 'Google') : 'Email and password')+'</b></span></div>'+
      (hasPw ? arow('chpw', 'key', 'Change password', '') : arow('addpw', 'key', 'Add a password', ''))+'</div>'+
    '<div class="sec-h"><h2>Help</h2></div><div class="card" style="overflow:hidden">'+arow('about', 'info', 'About Tibeb KSS', '')+'</div>'+
    '<button class="btn ghost block" type="button" data-act="tout" style="margin-top:22px">'+ic('logout')+'Log out</button></div>';
  M.enter(view, '.hd,.hero,.sec-h,.card,.btn');
  var onClick = function(e){
    if(prefClick(e, view)) return;
    var a = e.target.closest('[data-act]'); if(!a) return; var an = a.dataset.act;
    if(an === 'classes') go('/t/setup'); else if(an === 'chpw') changePwSheet(); else if(an === 'addpw') addPwSheet(); else if(an === 'about') aboutSheet();
    else if(an === 'tout'){ API.logout().then(function(){ layout = null; toast('You’re logged out.'); go('/login'); }); }
  };
  view.addEventListener('click', onClick);
  return function(){ view.removeEventListener('click', onClick); };
}

/* what the teacher has filled in on the upload page stays after a reload: words and choices in localStorage, the file and photos in the browser's own file store */
var UPD = {
  key:function(){ var a = store.data.account; return 'tibeb.up.' + (a && a.id || 'x'); },
  db:function(){
    return new Promise(function(res, rej){ try{ var r = indexedDB.open('tibeb-draft', 1); r.onupgradeneeded = function(){ r.result.createObjectStore('d'); }; r.onsuccess = function(){ res(r.result); }; r.onerror = function(){ rej(); }; }catch(e){ rej(); } });
  },
  put:function(v){ return UPD.db().then(function(d){ return new Promise(function(res){ var t = d.transaction('d', 'readwrite'); if(v) t.objectStore('d').put(v, UPD.key()); else t.objectStore('d').delete(UPD.key()); t.oncomplete = function(){ res(); }; t.onerror = function(){ res(); }; }); }).catch(function(){}); },
  get:function(){ return UPD.db().then(function(d){ return new Promise(function(res){ var q = d.transaction('d').objectStore('d').get(UPD.key()); q.onsuccess = function(){ res(q.result || null); }; q.onerror = function(){ res(null); }; }); }).catch(function(){ return null; }); },
  saveWords:function(S){ try{ localStorage.setItem(UPD.key(), JSON.stringify({ gk:S.gk, subj:S.subj, secs:S.secs, title:S.title, count:S.count, note:S.note })); }catch(e){} },
  loadWords:function(){ try{ return JSON.parse(localStorage.getItem(UPD.key()) || 'null'); }catch(e){ return null; } },
  clear:function(){ try{ localStorage.removeItem(UPD.key()); }catch(e){} return UPD.put(null); }
};
/* ---------- PAGE 3: upload a lesson ---------- */
function pageTeacherUpload(el){
  var pf = store.data.account.profile, keys = Object.keys(pf.groups), alive = true, busy = false;
  var S = { file:null, imgs:[], fileErr:'', prep:false, gk:keys.length === 1 ? keys[0] : null, subj:null, secs:[], title:'', touched:false, count:10, note:'' };
  function pickGroup(k){ S.gk = k; var g = pf.groups[k]; S.subj = g.subjects.length === 1 ? 0 : null; S.secs = g.sections.slice(); }
  if(S.gk) pickGroup(S.gk);
  function chip(on, attr, label, sq){ return '<button type="button" class="tp-b'+(sq ? ' sq' : '')+'" role="checkbox" aria-checked="'+(on ? 'true' : 'false')+'" '+attr+'>'+ic('check')+label+'</button>'; }
  function problem(){
    if(S.prep) return 'wait a moment'; if(!S.file && !S.imgs.length) return 'add your lesson file or photos'; if(!S.gk) return 'pick the class'; if(S.subj === null) return 'pick the subject';
    if(!S.secs.length) return 'pick a section'; return '';
  }
  var IMG_MAX = 10;
  function fileHtml(){
    var rows = '';
    if(S.file) rows += '<div class="up-file"><span class="tile2 t-phy" aria-hidden="true">'+ic('file')+'</span><span class="meta"><b>'+esc(S.file.name)+'</b><small>'+(FILE_OK[fileExt(S.file.name)])+' · '+fmtSize(S.file.size)+'</small></span><button type="button" class="icon-btn" data-act="rm" aria-label="Remove this file">'+ic('x')+'</button></div>';
    if(S.imgs.length) rows += '<div class="up-imgs">'+S.imgs.map(function(x, i){ return '<span class="up-img"><img src="'+x.thumb+'" alt="Photo '+(i + 1)+'"><button type="button" class="up-x" data-rmi="'+i+'" aria-label="Remove photo '+(i + 1)+'">'+ic('x')+'</button></span>'; }).join('')+'</div>';
    var more = !S.file || S.imgs.length < IMG_MAX;
    if(!rows) return '<label class="up-drop" id="drop" for="upIn"><span class="tile" aria-hidden="true">'+ic('upload')+'</span><b>Add your lesson</b><small>A file (PDF, Word, slides, text) or up to 10 photos</small></label>'+inputHtml();
    return rows+(S.prep ? '<p class="fine" style="margin-top:10px">Getting your photos ready…</p>' : more ? '<label class="btn ghost block" for="upIn" style="margin-top:10px">'+ic('upload')+(S.imgs.length ? 'Add more photos' : 'Add photos')+(S.imgs.length ? ' ('+S.imgs.length+' of '+IMG_MAX+')' : '')+'</label>' : '')+inputHtml();
  }
  function inputHtml(){
    return '<input type="file" id="upIn" class="sr" multiple accept=".pdf,.docx,.pptx,.txt,image/jpeg,image/png,image/webp,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation">'+
      (S.fileErr ? '<div class="err" style="margin-top:12px" role="alert">'+ic('info')+'<span>'+S.fileErr+'</span></div>' : '');
  }
  function whoHtml(){
    var g = S.gk ? pf.groups[S.gk] : null;
    var h = '<div class="tp-grid" role="radiogroup" aria-label="Class">'+keys.map(function(k){ return '<button type="button" class="tp-b" role="radio" aria-checked="'+(S.gk === k)+'" data-gk="'+k+'">'+ic('check')+groupLabel(k)+'</button>'; }).join('')+'</div>';
    if(g){
      h += '<p class="tp-sub" style="margin-top:18px">Subject</p><div class="tp-grid" role="radiogroup" aria-label="Subject">'+g.subjects.map(function(x, i){ return '<button type="button" class="tp-b" role="radio" aria-checked="'+(S.subj === i)+'" data-sj="'+i+'">'+ic('check')+esc(subjLabel(x))+'</button>'; }).join('')+'</div>'+
        '<div style="display:flex;align-items:center;margin-top:18px"><span class="tp-sub" style="margin:0">Who can practice it?</span><button type="button" class="tp-all" data-all>'+(S.secs.length === g.sections.length ? 'Clear all' : 'Select all')+'</button></div><div class="tp-grid" style="margin-top:8px">'+g.sections.map(function(x){ return chip(S.secs.indexOf(x) > -1, 'data-sc="'+x+'"', x, true); }).join('')+'</div>';
    }
    return h;
  }
  el.innerHTML = '<div class="setup page"><header class="s-head"><a class="icon-btn" href="/t/lessons" aria-label="Back to lessons">'+ic('back')+'</a></header><main class="s-wrap"><h1 class="h1" tabindex="-1">Upload a lesson</h1>'+aiBanner(false)+'<div id="upLimit"></div>'+
    '<section class="tp-sec" style="margin-top:22px"><h2>1. Your lesson</h2><div id="upFile" style="margin-top:12px"></div></section>'+
    '<section class="tp-sec"><h2>2. Who is it for?</h2><div id="upWho" style="margin-top:12px"></div></section>'+
    '<section class="tp-sec"><h2>3. Questions</h2><div class="card opts">'+
      '<div class="orow"><span class="ol">How many</span><div class="seg-s" id="upC" role="radiogroup" aria-label="Number of questions">'+[10, 15, 20].map(function(n){ return '<button type="button" class="pick" role="radio" aria-checked="'+(S.count === n)+'" data-n="'+n+'"><span>'+n+'</span></button>'; }).join('')+'</div></div>'+
      '<div class="orow"><label class="ol" for="upT">Title</label><input class="in sm" id="upT" maxlength="80" placeholder="Optional. Tibeb writes one if empty" autocomplete="off"></div>'+
      '<div class="orow"><label class="ol" for="upN">Note to Tibeb</label><input class="in sm" id="upN" maxlength="300" placeholder="Optional. Example: focus on chapter 2" autocomplete="off"></div></div></section>'+
    '<div id="upErr"></div><div class="tp-pad"></div></main>'+
    '<div class="s-bar"><div class="in2"><button class="btn gold block is-off" id="upGo" type="button" aria-disabled="true">Upload lesson '+ic('arrow')+'</button><p class="need" id="upNeed" aria-live="polite"></p></div></div></div>';
  var go_ = $('#upGo', el), title = $('#upT', el);
  function paint(){ $('#upFile', el).innerHTML = fileHtml(); $('#upWho', el).innerHTML = whoHtml(); refresh(); UPD.saveWords(S); }
  function refresh(){
    if(busy) return; var pr = problem();
    go_.classList.toggle('is-off', !!pr); go_.setAttribute('aria-disabled', pr ? 'true' : 'false'); $('#upNeed', el).textContent = '';
  }
  function shrink(f){                                              // photos are made smaller here, so the upload is quick and the AI still reads small print
    return new Promise(function(res, rej){
      var rd = new FileReader(); rd.onerror = rej;
      rd.onload = function(){ var im = new Image(); im.onerror = rej; im.onload = function(){
        var s = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        var t = document.createElement('canvas'), k = 120 / Math.max(c.width, c.height); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
        c.toBlob(function(b){ b ? res({ blob:b, thumb:t.toDataURL('image/jpeg', .7) }) : rej(); }, 'image/jpeg', .85); };
        im.src = rd.result; };
      rd.readAsDataURL(f);
    });
  }
  function setFiles(list){
    S.fileErr = ''; list = Array.prototype.slice.call(list || []); if(!list.length) return;
    var imgs = list.filter(function(f){ return /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name); }), docs = list.filter(function(f){ return imgs.indexOf(f) < 0; });
    if(docs.length){
      var f = docs[0], ext = fileExt(f.name);
      if(!FILE_OK[ext]) S.fileErr = (ext === 'doc' || ext === 'ppt') ? 'Old .' + ext + ' files can’t be read. Open it and save it as ' + (ext === 'doc' ? '.docx' : '.pptx') + ', then try again.' : 'We can read PDF, Word (.docx), slides (.pptx), text (.txt) files and photos.';
      else if(!f.size) S.fileErr = 'This file is empty. Pick another one.';
      else if(f.size > FILE_MAX) S.fileErr = 'This file is ' + fmtSize(f.size) + '. The limit is 20 MB. Try a smaller file, or split it into two lessons.';
      else { S.file = { name:f.name, size:f.size, type:f.type }; S.raw = f; }
    }
    var room = IMG_MAX - S.imgs.length; if(imgs.length > room){ S.fileErr = 'A lesson can have up to ' + IMG_MAX + ' photos.'; imgs = imgs.slice(0, Math.max(0, room)); }
    if(!imgs.length){ paint(); saveFiles(); if(S.file) M.pop($('.up-file', el)); return; }
    S.prep = true; paint();
    Promise.all(imgs.map(function(f){ return shrink(f).catch(function(){ return null; }); })).then(function(rs){
      S.prep = false; var bad = 0; rs.forEach(function(r, i){ if(r) S.imgs.push({ blob:r.blob, thumb:r.thumb, size:r.blob.size }); else bad++; });
      if(bad) S.fileErr = (bad === 1 ? 'One photo' : bad + ' photos') + ' couldn’t be opened. Use JPG, PNG or WebP photos.';
      if(alive){ paint(); saveFiles(); }
    });
  }
  var onClick = function(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.dataset.act === 'rm'){ S.file = null; S.raw = null; paint(); saveFiles(); return; }
    if(b.dataset.rmi){ S.imgs.splice(+b.dataset.rmi, 1); paint(); saveFiles(); return; }
    if(b.dataset.gk){ if(S.gk !== b.dataset.gk) pickGroup(b.dataset.gk); paint(); return; }
    if(b.dataset.sj){ S.subj = +b.dataset.sj; paint(); return; }
    if(b.dataset.sc){ var i = S.secs.indexOf(b.dataset.sc); if(i > -1) S.secs.splice(i, 1); else S.secs.push(b.dataset.sc); b.setAttribute('aria-checked', i < 0); UPD.saveWords(S); var all = $('[data-all]', el); if(all) all.textContent = S.secs.length === pf.groups[S.gk].sections.length ? 'Clear' : 'Select all'; refresh(); return; }
    if(b.hasAttribute('data-all')){ var g = pf.groups[S.gk]; S.secs = S.secs.length === g.sections.length ? [] : g.sections.slice(); paint(); return; }
    if(b.dataset.n){ S.count = +b.dataset.n; UPD.saveWords(S); $$('#upC .pick', el).forEach(function(x){ x.setAttribute('aria-checked', +x.dataset.n === S.count ? 'true' : 'false'); }); M.pop(b); return; }
    if(b.id === 'upGo') submit();
  };
  function submit(){
    if(busy) return; var pr = problem(); if(pr){ toast('To continue, ' + pr + '.'); return; }
    busy = true; go_.disabled = true; $('#upErr', el).innerHTML = ''; $('#upNeed', el).textContent = '';
    go_.innerHTML = '<span class="upbar"><i id="upBar"></i></span><span id="upPct">Uploading 0%</span>';
    var g = pf.groups[S.gk];
    API.createLesson({ title:S.title.trim(), note:S.note.trim(), file:S.raw, images:S.imgs.map(function(x){ return x.blob; }), group:S.gk, subject:g.subjects[S.subj].k, sections:S.secs.slice(), count:S.count }, function(f){ var bar = $('#upBar', el); if(bar){ bar.style.width = Math.round(f * 100) + '%'; $('#upPct', el).textContent = f >= 1 ? 'Saving…' : 'Uploading ' + Math.round(f * 100) + '%'; } })
    .then(function(l){ UPD.clear(); if(!alive) return; toast('Lesson uploaded.'); go('/t/lesson/' + l.id); })
    .catch(function(err){
      if(!alive) return; busy = false; go_.disabled = false; go_.innerHTML = 'Upload lesson '+ic('arrow'); refresh();
      var c = err && err.code, bad = c === 'unreadable' || c === 'bad_type' || c === 'too_big';
      var msg = c === 'unreadable' ? 'We couldn’t find any text in this file. If it is a scan, add it as photos instead.' : c === 'bad_type' ? 'We can read PDF, Word (.docx), slides (.pptx), text (.txt) files and JPG, PNG or WebP photos.' : c === 'too_big' ? 'This file is over 20 MB. Try a smaller file, or split it into two lessons.' : c === 'not_your_class' ? 'That class, subject or section is not in your profile. Change your classes in Account.' : c === 'too_many' ? 'A lesson can have up to 10 photos.' : c === 'images_off' ? 'Photos can’t be read right now. Upload a file instead.' : c === 'ai_off' ? 'The AI is not set up yet. Ask the school owner to add the AI keys.' : c === 'unverified' ? 'Confirm your email first, then upload.' : 'The upload didn’t finish. Check your internet and try again.';
      $('#upErr', el).innerHTML = '<div class="err" style="margin-top:20px" role="alert">'+ic(bad ? 'file' : 'wifi')+'<span>'+msg+'</span></div>'; M.shake($('#upErr .err', el));
      if(bad){ S.file = null; S.raw = null; paint(); saveFiles(); }
    });
  }
  el.addEventListener('click', onClick);
  var onChange = function(e){ if(e.target.id === 'upIn'){ setFiles(e.target.files); e.target.value = ''; } };
  var onInput = function(e){ if(e.target.id === 'upT'){ S.title = e.target.value; S.touched = true; refresh(); } else if(e.target.id === 'upN') S.note = e.target.value; UPD.saveWords(S); };
  el.addEventListener('change', onChange); el.addEventListener('input', onInput);
  var over = function(e){ var d = e.target.closest && e.target.closest('#drop'); if(!d) return; e.preventDefault(); d.classList.toggle('over', e.type === 'dragover'); };
  var drop = function(e){ var d = e.target.closest && e.target.closest('#drop'); if(!d) return; e.preventDefault(); d.classList.remove('over'); setFiles(e.dataTransfer.files); };
  el.addEventListener('dragover', over); el.addEventListener('dragleave', over); el.addEventListener('drop', drop);
  API.aiLimit().then(function(r){ var b = $('#upLimit', el); if(!alive || !b || !r || r.state === 'none') return;
    b.innerHTML = '<p class="note" style="margin:14px 0">'+ic('info')+'<span>'+(r.state === 'out' ? 'Tibeb has used today’s resource. It works again around ' + esc(r.time) + '.' : 'Tibeb has used most of today’s resource. Big uploads may wait until ' + esc(r.time) + '.')+'</span></p>'; }).catch(function(){});
  function saveFiles(){ UPD.put(S.raw || S.imgs.length ? { file:S.raw ? { blob:S.raw, name:S.file.name, size:S.file.size, type:S.file.type } : null, imgs:S.imgs.map(function(x){ return { blob:x.blob, thumb:x.thumb, size:x.size }; }) } : null); }
  /* bring back what was there before the reload */
  var d0 = UPD.loadWords();
  if(d0){
    if(d0.gk && pf.groups[d0.gk]){ pickGroup(d0.gk); var g0 = pf.groups[d0.gk]; if(d0.subj !== null && g0.subjects[d0.subj]) S.subj = d0.subj; if(Array.isArray(d0.secs)) S.secs = d0.secs.filter(function(x){ return g0.sections.indexOf(x) > -1; }); }
    S.title = String(d0.title || ''); S.note = String(d0.note || ''); if([10, 15, 20].indexOf(d0.count) > -1) S.count = d0.count; S.touched = !!S.title;
  }
  title.value = S.title; $('#upN', el).value = S.note;
  UPD.get().then(function(f){
    if(!alive || !f || S.file || S.imgs.length) return;
    if(f.file && f.file.blob){ S.raw = f.file.blob; S.file = { name:f.file.name, size:f.file.size, type:f.file.type }; }
    S.imgs = (f.imgs || []).filter(function(x){ return x && x.blob; }); paint();
  });
  paint(); var h = $('.h1', el); if(h) h.focus({ preventScroll:true });
  M.enter(el, '.s-head,.h1,.lead,.tp-sec'); M.from($('.s-bar', el), { y:30, delay:.4, stagger:0 });
  return function(){ alive = false; };
}

