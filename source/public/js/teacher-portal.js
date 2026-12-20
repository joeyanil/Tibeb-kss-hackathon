// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   TEACHER PORTAL (after sign-up): Home, Lessons, Insights, Account, and PAGE 3: upload a lesson
   ---------------------------------------------------------------------
   Rules the real server must keep for lessons:
   1. A lesson belongs to one teacher. Only that teacher (and admins) can see or change it.
   2. A teacher can only add a lesson for a grade, stream, subject and sections that are in their profile.
   3. One file per lesson: PDF, DOCX, PPTX or TXT, up to 20 MB. The file is checked on the server (type by content,
      not by name; virus scan). The server must find readable text in it. A scan or photo of pages has none.
   4. The file is kept private. Students never get the file. They only get questions the teacher published.
   5. A new lesson is a draft. Nothing reaches students until the teacher reviews the questions and publishes.
   ===================================================================== */
var TNAV = [
  { key:'home', href:'/t/', label:'Home', icon:'home' },
  { key:'lessons', href:'/t/lessons', label:'Lessons', icon:'book' },
  { key:'insights', href:'/t/insights', label:'Insights', icon:'chart' },
  { key:'account', href:'/t/account', label:'Account', icon:'user' }
];
var LSTATUS = { generating:['Tibeb is working', ''], failed:['Needs attention', 'gold'], review:['Needs your review', 'gold'], published:['Live', 'ok'] };
var FILE_OK = { pdf:'PDF', docx:'Word', pptx:'Slides', txt:'Text' }, FILE_MAX = 20 * 1024 * 1024;
function fmtSize(b){ return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB'; }
function fileExt(n){ var m = /\.([a-z0-9]+)$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
function ago(ts){
  var m = Math.round((Date.now() - ts) / 60000); if(m < 1) return 'Just now'; if(m < 60) return m + ' min ago';
  var h = Math.round(m / 60); if(h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago'); var d = Math.round(h / 24); return d === 1 ? 'Yesterday' : d + ' days ago';
}
function tGreet(){ var h = new Date().getHours(); return h < 12 ? { g:'Good morning,', i:'sun' } : h < 17 ? { g:'Good afternoon,', i:'sun' } : { g:'Good evening,', i:'moon' }; }
function tName(acc){ var pf = acc.profile || {}; return pf.first ? pf.first : 'Teacher'; }
function tAvKey(pf){ return pf && pf.gender === 'Male' ? 'tm' : pf && pf.gender === 'Female' ? 'tf' : null; }
function tAvatar(acc, size){ var pf = acc.profile || {}, k = tAvKey(pf); if(k) return '<span class="ava '+(size || '')+'" aria-hidden="true">'+avPic(k)+'</span>'; return '<span class="ava '+(size || '')+'" aria-hidden="true">'+esc(((pf.first || 'T').charAt(0) + (pf.last || '').charAt(0)).toUpperCase())+'</span>'; }
function tAppShell(){
  var acc = store.data.account;
  var side = TNAV.map(function(n){ return '<a href="'+n.href+'" data-key="'+n.key+'">'+ic(n.icon)+'<span>'+n.label+'</span></a>'; }).join('');
  var pill = TNAV.map(function(n){ return '<a href="'+n.href+'" data-key="'+n.key+'" aria-label="'+n.label+'">'+ic(n.icon)+'<span>'+n.label+'</span></a>'; }).join('');
  return '<div class="shell"><div class="bgb" aria-hidden="true"><i></i><i></i></div><aside class="side"><div class="bm"><img src="'+LOGO_SRC+'" alt="" width="40" height="40"><b>Tibeb<sup>KSS</sup></b></div><nav aria-label="Main">'+side+'</nav>'+
    '<div class="me">'+tAvatar(acc, 's')+'<b style="margin-top:10px">'+esc(tName(acc))+'</b>Teacher<br>'+esc(acc.email)+'</div></aside>'+
    '<main id="view" class="view" tabindex="-1"></main><nav class="pill" aria-label="Main">'+pill+'</nav></div>';
}
function lessonTile(l){ var sj = SUBJECTS[l.subject.k]; return '<span class="tile2 '+(sj ? sj.cls : 't-mat')+'" aria-hidden="true">'+ic(l.subject.k === 'other' ? 'file' : subIcon(l.subject.k))+'</span>'; }
function lessonRow(l){
  var st = LSTATUS[l.status] || LSTATUS.uploaded;
  if(l.status === 'generating') st = ['Tibeb is working… ' + twPct(l) + '%', 'tw-c'];
  return '<a class="lrow" href="/t/lesson/'+l.id+'">'+lessonTile(l)+'<span class="meta"><span class="name">'+esc(l.title || l.file.name)+'</span><span class="sub">'+esc(groupLabel(l.group))+' · '+esc(subjLabel(l.subject))+' · '+ago(l.createdAt)+'</span>'+
    '<span class="lst"><span class="chip'+(st[1] ? ' '+st[1] : '')+'">'+st[0]+'</span></span></span><span class="go">'+ic('chev')+'</span></a>';
}
function lessonSkeleton(n){ var o = ''; for(var i = 0; i < n; i++) o += '<div class="sk" style="height:78px;border-radius:20px;margin-top:10px"></div>'; return o; }
function tLine(pf){
  var gr = [], sj = []; Object.keys(pf.groups || {}).forEach(function(k){ var g = +k.split('-')[0]; if(gr.indexOf(g) < 0) gr.push(g); pf.groups[k].subjects.forEach(function(x){ var n = subjLabel(x); if(sj.indexOf(n) < 0) sj.push(n); }); });
  gr.sort(function(a, b){ return a - b; });
  return 'Grade ' + gr.join(', ') + ' \u00b7 ' + (sj.length > 2 ? sj.slice(0, 2).join(', ') + ' +' + (sj.length - 2) : sj.join(', '));
}
function lessonCounts(all){ var live = all.filter(function(l){ return l.status === 'published'; }).length, rv = all.filter(function(l){ return l.status === 'review'; }).length, o = []; if(live) o.push(live + ' live'); if(rv) o.push(rv + ' to review'); return o.join(' \u00b7 '); }
function sMenuBtn(){ var p = store.data.profile || {}; return '<button type="button" class="ava-btn" id="menuBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Open your menu">'+avatar(p,'')+ic('chev')+'</button>'; }
/* top card of every teacher page. right = extra html (a button) and/or the menu button from tMenuBtn */
function tHeader(title, sub, right, line, greet, icon){
  return tkBar({ greet:!!greet, name:title, small:greet || icon ? '' : sub, sub:icon ? sub : '', line:line ? esc(line) : '', right:right || '', icon:icon });
}
function tMenuBtn(acc){ return tkMe('tMenuBtn', tAvatar(acc, '')); }
function newLessonIcon(){ return '<a class="btn gold sm only" href="/t/new" aria-label="New lesson">'+ic('plus')+'</a>'; }
function newLessonBtn(cls){ return '<a class="btn '+(cls || 'gold')+'" href="/t/new">'+ic('plus')+'New lesson</a>'; }

/* ---------- Home ---------- */
function pageTeacherHome(view){
  var acc = store.data.account, pf = acc.profile, alive = true, gk = Object.keys(pf.groups), g = tGreet();
  view.innerHTML = '<div class="page">'+tHeader(esc(tName(acc)), '', tMenuBtn(acc), tLine(pf), true)+
    '<div class="sk" style="height:190px;border-radius:28px;margin-top:20px"></div><div class="sk" style="height:84px;border-radius:20px;margin-top:14px"></div>'+lessonSkeleton(2)+'</div>';
  API.listLessons().then(function(list){
    if(!alive) return;
    var live = list.filter(function(l){ return l.status === 'published'; }).length, rev = list.filter(function(l){ return l.status === 'review' || l.status === 'failed'; }).length;
    var hero;
    if(!list.length){
      hero = '<section class="hero" aria-label="Start here">'+ORBS+'<p class="eyebrow">Start here</p><h2 class="hh">Upload your first lesson</h2>'+
        '<ol class="flow4"><li><b>1</b>Upload</li><li><b>2</b>Tibeb writes</li><li><b>3</b>You check</li><li><b>4</b>Students practice</li></ol>'+
        '<div class="hrow">'+newLessonBtn('gold block')+'</div></section>';
    } else {
      var rv = list.filter(function(l){ return l.status === 'review'; }), fl = list.filter(function(l){ return l.status === 'failed'; }), rd = list.filter(function(l){ return l.status === 'generating'; });
      var need = rv[0] || fl[0] || rd[0], title, sub, btn = 'Open the lesson';
      if(rv.length){ var lf = rv[0].questions.filter(function(q){ return q.state !== 'ok'; }).length; title = rv.length === 1 ? esc(rv[0].title) + ' is ready for you' : rv.length + ' lessons are ready for you'; sub = 'Check the questions' + (lf ? ' (' + lf + ' left)' : '') + ' and publish.'; btn = 'Check the questions'; }
      else if(fl.length){ title = 'A lesson needs attention'; sub = 'We could not write questions from ' + esc(fl[0].file.name) + '.'; }
      else if(rd.length){ title = 'Tibeb is writing your questions'; sub = esc(rd[0].title || rd[0].file.name) + ' will be ready in a few seconds.'; }
      else { title = list.length + (list.length === 1 ? ' lesson' : ' lessons'); sub = ''; }
      hero = '<section class="hero" aria-label="Your lessons">'+ORBS+'<p class="eyebrow">'+(need ? 'Waiting for you' : 'Your lessons')+'</p><h2 class="hh">'+title+'</h2>'+(sub ? '<p class="hs">'+sub+'</p>' : '')+'<div class="hrow">'+(need ? '<a class="btn gold block" href="/t/lesson/'+need.id+'">'+btn+' '+ic('arrow')+'</a>' : newLessonBtn('gold block'))+'</div></section>';
    }
    var stats = '<div class="stats3"><div class="stat"><b>'+list.length+'</b><span>'+(list.length === 1 ? 'Lesson' : 'Lessons')+'</span></div><div class="stat"><b>'+live+'</b><span>Live</span></div><div class="stat"><b>'+rev+'</b><span>To review</span></div></div>';
    var recent = list.length ? '<div class="sec-h"><h2>Recent lessons</h2>'+(list.length > 3 ? '<a class="link" href="/t/lessons">See all</a>' : '')+'</div><div class="list">'+list.slice(0, 3).map(lessonRow).join('')+'</div>' : '';
    var secs = 0; gk.forEach(function(k){ secs += pf.groups[k].sections.length; });
    var classes = '<div class="sec-h"><h2>Your classes</h2><a class="link" href="/t/setup">Edit</a></div><div class="card tcls">'+gk.map(function(k){ var gr = pf.groups[k];
      return '<div class="tc"><b>'+esc(groupLabel(k))+'</b><span>'+esc(gr.subjects.map(subjLabel).join(', '))+'</span><small>'+gr.sections.length+(gr.sections.length === 1 ? ' section: ' : ' sections: ')+esc(gr.sections.join(', '))+'</small></div>'; }).join('')+'</div>';
    view.innerHTML = '<div class="page">'+tHeader(esc(tName(acc)), '', tMenuBtn(acc), tLine(pf), true)+hero+stats+recent+classes+'</div>';
    M.enter(view, '.hd,.hero,.stats3,.sec-h,.list,.tcls');
    if(M.count) $$('.stat b', view).forEach(function(b){ var n = +b.textContent; if(n) M.count(b, n); });
  }).catch(function(){ if(alive) view.innerHTML = '<div class="page">'+tHeader(esc(tName(acc)), '', '')+'<div class="err" style="margin-top:20px">'+ic('wifi')+'<span>We couldn’t load your lessons. Check your internet.</span><button type="button" class="btn" data-act="retry">Try again</button></div></div>'; });
  var onClick = function(e){ if(e.target.closest('[data-act="retry"]')) navigate(); };
  view.addEventListener('click', onClick);
  return function(){ alive = false; view.removeEventListener('click', onClick); };
}

/* ---------- Lessons ---------- */
function pageTeacherLessons(view){
  var alive = true, all = [], filter = 'all';
  view.innerHTML = '<div class="page">'+tHeader('Lessons', '', '<span class="hr">'+newLessonIcon()+tMenuBtn(store.data.account)+'</span>', '', false, 'book')+lessonSkeleton(3)+'</div>';
  function draw(){
    var list = all.filter(function(l){ return filter === 'all' || l.status === filter; });
    var chips = [['all', 'All'], ['review', 'Needs review'], ['published', 'Live']].map(function(c){ return '<button type="button" class="tp-b" role="radio" aria-checked="'+(filter === c[0])+'" data-f="'+c[0]+'" style="min-height:40px;padding:0 14px;font-size:14.5px">'+c[1]+'</button>'; }).join('');
    var body = !all.length
      ? '<div class="card coming" style="margin-top:20px"><span class="tile" aria-hidden="true">'+ic('file')+'</span><h2 class="h1" style="margin-top:6px;font-size:22px">No lessons yet</h2><a class="btn gold" href="/t/new" style="margin-top:14px">'+ic('plus')+'Upload your first lesson</a></div>'
      : '<div class="tp-grid" role="radiogroup" aria-label="Filter" style="margin-top:18px">'+chips+'</div>'+(list.length ? '<div class="list" style="margin-top:14px">'+list.map(lessonRow).join('')+'</div>' : '<p class="fine" style="margin-top:24px">Nothing here yet.</p>');
    view.innerHTML = '<div class="page">'+tHeader('Lessons', lessonCounts(all), '<span class="hr">'+newLessonIcon()+tMenuBtn(store.data.account)+'</span>', '', false, 'book')+body+'</div>';
    if(!M.__tl){ M.enter(view, '.hd,.card,.tp-grid,.list'); M.__tl = 1; }
  }
  API.listLessons().then(function(l){ if(!alive) return; all = l; M.__tl = 0; draw(); }).catch(function(){ if(alive) view.innerHTML = '<div class="page">'+tHeader('Lessons', '', '')+'<div class="err" style="margin-top:20px">'+ic('wifi')+'<span>We couldn’t load your lessons.</span><button type="button" class="btn" data-act="retry">Try again</button></div></div>'; });
  var onClick = function(e){ var f = e.target.closest('[data-f]'); if(f){ filter = f.dataset.f; draw(); } if(e.target.closest('[data-act="retry"]')) navigate(); };
  view.addEventListener('click', onClick);
  return function(){ alive = false; view.removeEventListener('click', onClick); };
}

/* ---------- one lesson: generating -> review (check, fix with the AI) -> publish ---------- */
function pageTeacherLesson(view, id){
  var alive = true, L = null, timer = null, sending = false, busyPub = false, tickT = null, flt = 'todo', openId = null, twT = null, nT = null, twSeen = -1, twSince = 0, doneL = null, st = { id:null, i:0, busy:false, justPub:false };
  view.innerHTML = '<div class="page"><header class="hd"><a class="icon-btn" href="/t/lessons" aria-label="Back to lessons">'+ic('back')+'</a><div class="who"><small>Lesson</small><b>Loading…</b></div></header><div class="sk" style="height:150px;border-radius:24px;margin-top:20px"></div></div>';
  var LET = ['A', 'B', 'C', 'D'];
  function head(l){ return '<header class="hd"><a class="icon-btn" href="/t/lessons" aria-label="Back to lessons">'+ic('back')+'</a><div class="who"><small>'+esc(groupLabel(l.group))+' · '+esc(subjLabel(l.subject))+'</small><b>'+(l.title ? esc(l.title) : 'Untitled lesson')+'</b></div>'+
    '<button type="button" class="icon-btn" data-act="rename" aria-label="Edit lesson">'+ic('edit')+'</button></header>'; }
  function fileCard(l){ var st = LSTATUS[l.status] || LSTATUS.generating; return '<div class="card lfile"><span class="tile2 t-phy" aria-hidden="true">'+ic('file')+'</span><span class="meta"><b>'+esc(l.file.name)+'</b><small>'+(FILE_OK[fileExt(l.file.name)] || 'File')+' · '+fmtSize(l.file.size)+' · '+ago(l.createdAt)+'</small><span class="chip'+(st[1] ? ' '+st[1] : '')+'" style="margin-top:8px">'+st[0]+'</span></span></div>'; }
  function facts(l){
    var c = aiContext(l), rows = [['Teacher', c.teacher], ['School', c.school], ['Class', 'Grade ' + c.grade + (c.stream ? ' · ' + c.stream : '')], ['Subject', c.subject], ['Sections', c.sections.join(', ')], ['Questions asked', String(c.questionsWanted)], ['File', c.file.type + ' · ' + fmtSize(c.file.size)]];
    if(c.teacherNote) rows.push(['Your note', c.teacherNote]);
    if(c.instructions.length) rows.push(['Your messages', String(c.instructions.length)]);
    return rows.map(function(r){ return '<div><small>'+r[0]+'</small><b>'+esc(r[1])+'</b></div>'; }).join('');
  }
  function stepName(J, x){ return J.images ? (x[0] === 'upload' ? 'Uploading your photos' : x[0] === 'read' ? 'Reading your photos' : x[0] === 'check' ? 'Checking each question against your lesson' : x[1]) : x[1]; }
  function jobList(l){
    var J = l.job || newJob();
    return '<ol class="gsteps jobs">'+JOB_STEPS.map(function(x){
      var st = jobStep(J, x[0]), c = st.state, pc = st.total ? Math.round(st.done / st.total * 100) : 0;
      var meta = c === 'run' ? (st.total ? st.done + ' of ' + st.total + (st.note ? ' · ' + st.note : '') : 'Working…') : c === 'done' || c === 'fail' ? st.note : '';
      return '<li class="'+c+'"><span>'+(c === 'done' ? ic('check') : c === 'fail' ? ic('x') : '')+'</span><div><b>'+stepName(J, x)+'</b>'+(meta ? '<small>'+esc(meta)+'</small>' : '')+(c === 'run' && st.total ? '<i class="jbar"><u style="width:'+pc+'%"></u></i>' : '')+'</div></li>';
    }).join('')+'</ol>';
  }
  function generating(l){
    twTrack(id);
    view.innerHTML = '<div class="page">'+head(l)+fileCard(l)+'<div id="twHost"></div></div>';
    M.enter(view, '.hd,.lfile');
    twMount(view, l, tName(store.data.account)); twPaint(view, l);
  }
  function failed(l){
    var why = l.job && l.job.error ? (l.job.steps[l.job.error.step].note || '') : '';
    view.innerHTML = '<div class="page">'+head(l)+fileCard(l)+'<div class="card coming" style="margin-top:18px"><span class="tile" aria-hidden="true">'+ic('info')+'</span><h2 class="h1" style="margin-top:6px;font-size:21px">We couldn’t write questions from this file</h2><p>'+esc(why || 'Something went wrong while Tibeb was working.')+'</p><button class="btn gold" type="button" data-act="retry">Try again</button></div>'+
      (l.job ? '<div class="card airead" style="margin-top:14px;align-items:stretch;text-align:left"><b style="font-size:15px">What happened</b>'+jobList(l)+'</div>' : '')+
      '<button class="btn ghost block" type="button" data-act="del" style="margin-top:22px;color:var(--bad)">'+ic('trash')+'Delete this lesson</button></div>';
    M.enter(view, '.hd,.lfile,.card,.btn');
  }
  function qrow(q, i, open){
    var opts = q.options.map(function(o, k){ return '<li class="'+(k === q.answer ? 'right' : '')+'"><b>'+LET[k]+'</b><span>'+esc(o)+'</span>'+(k === q.answer ? ic('check') : '')+'</li>'; }).join('');
    var hints = q.options.map(function(o, k){ return k !== q.answer && q.hints && q.hints[k] ? '<li><b>If a student picks “'+esc(o.length > 38 ? o.slice(0, 36) + '…' : o)+'”</b><span>'+esc(q.hints[k])+'</span></li>' : ''; }).join('');
    var ok = q.state === 'ok';
    return '<article class="qr'+(open ? ' open' : '')+(ok ? ' ok' : '')+'" data-q="'+q.id+'">'+
      '<button type="button" class="qr-h" data-open="'+q.id+'" aria-expanded="'+open+'"><span class="qr-n" aria-hidden="true">'+(ok ? ic('check') : i + 1)+'</span><span class="qr-t"><small>Question '+(i + 1)+(q.concept ? ' · '+esc(q.concept) : '')+(ok ? ' · Checked' : '')+(q.edited ? ' · Edited' : '')+'</small>'+esc(q.text)+'</span>'+ic('chev', 'qr-c')+'</button>'+
      (open ? '<div class="qr-b"><ul class="qo">'+opts+'</ul>'+
        '<div class="qwhy"><small>Explanation shown to a student who answers wrong</small><p>'+esc(q.why)+'</p></div>'+
        (hints ? '<details class="qh"><summary>Hint for each wrong answer'+ic('chev')+'</summary><ul>'+hints+'</ul></details>' : '')+
        '<div class="qsrc"><small>'+ic('file')+'From your file</small><q>'+esc(q.quote)+'</q></div>'+
        '<div class="qact">'+(ok ? '' : '<button type="button" class="btn blue" data-qa="ok" data-id="'+q.id+'">'+ic('check')+'Looks good</button>')+'<button type="button" class="btn ghost" data-qa="edit" data-id="'+q.id+'">Edit</button><button type="button" class="btn link" data-qa="rm" data-id="'+q.id+'" style="color:var(--bad)">Remove</button></div></div>' : '')+'</article>';
  }
  function testCard(l){
    var n = l.questions.length, t = l.test ? l.test.size : 0;
    function opt(sz, lab, sub){ return '<button type="button" class="pick tz" role="radio" aria-checked="'+(t === sz)+'" data-tz="'+sz+'"'+(n >= sz ? '' : ' disabled')+'><b>'+lab+'</b><small>'+sub+'</small></button>'; }
    return '<section class="card tzc" aria-label="Test for students"><div class="tz-h"><span class="tile2 t-phy" aria-hidden="true">'+ic('target')+'</span><span><b>Test for students</b><small>'+(t ? t+' questions · '+testMinutes(t)+' min' : 'Off')+'</small></span></div>'+
      '<div class="tz-o" role="radiogroup" aria-label="Test size">'+opt(0, 'Off', 'No test')+opt(10, '10 questions', '20 minutes')+opt(20, '20 questions', '30 minutes')+'</div>'+(n < 20 ? '<p class="tz-n">This lesson has '+n+' questions. A 20-question test needs 20.</p>' : '')+'</section>';
  }
  /* The AI writes a second version of every question (students practise both). It is shown here while it works, after an edit, an added question or an upload. */
  /* the hidden practice questions the AI writes after your questions: extras (deeper, same ideas) and second versions */
  function pend(l){ var t = l.twins || { total:0, pending:0 }, x = l.extras || { total:0, pending:0 }; return { pending:t.pending + x.pending, total:t.total + x.total + (l.questions ? l.questions.length : 0) * 0, extras:x, twins:t }; }
  function twinBox(l){
    var t = pend(l); if(!t.pending){ return ''; }
    if(t.pending !== twSeen){ twSeen = t.pending; twSince = Date.now(); }
    var stuck = Date.now() - twSince > 25000;
    return '<div class="card twbox" id="twBox" role="status" aria-live="polite"><span class="aidots" aria-hidden="true"><i></i><i></i><i></i></span><span class="meta"><b>'+(stuck ? 'Tibeb is taking longer than usual' : 'Tibeb is still writing practice questions')+'</b><small>'+t.pending+' left to write. You can leave this page, it finishes on its own. Publishing opens when it is done.</small></span>'+(stuck ? '<button type="button" class="btn ghost sm" data-act="twretry">Try again</button>' : '')+'</div>';
  }
  function twatch(l){
    clearTimeout(twT); if(!alive || !pend(l).pending) { twSeen = -1; return; }
    if(pend(l).pending !== twSeen){ twSeen = pend(l).pending; twSince = Date.now(); }
    twT = setTimeout(function(){ API.getLesson(id).then(function(n){ if(!alive) return; L.twins = n.twins; L.extras = n.extras; var b = $('#twBox', view);
      if(!pend(n).pending){ twSeen = -1; draw(n, true); toast('Tibeb finished the practice questions.'); return; }
      if(pend(n).pending !== twSeen){ twSeen = pend(n).pending; twSince = Date.now(); }
      var h = twinBox(n), tmp = document.createElement('div'); tmp.innerHTML = h; if(b && tmp.firstChild) b.replaceWith(tmp.firstChild);
      twatch(n); }).catch(function(){ twatch(l); }); }, 2500);
  }
  /* the Study Note the AI writes for students from your file */
  function noteCard(l){
    var n = l.studyNote || { state:'none' };
    if(n.state === 'ready') return '<a class="card note-card" id="noteBox" href="/t/lesson/'+encodeURIComponent(l.id)+'/note"><span class="tile" aria-hidden="true">'+ic('book')+'</span><span class="nc-t"><b>Study Note for students</b><small>Ready to read</small></span><span class="go">'+ic('chev')+'</span></a>';
    if(n.state === 'failed') return '<div class="card twbox" id="noteBox"><span class="meta"><b>The Study Note could not be written</b><small>The service was busy. Students can still practise.</small></span><button type="button" class="btn ghost sm" data-act="noteretry">Try again</button></div>';
    return '<div class="card twbox" id="noteBox" role="status" aria-live="polite"><span class="aidots" aria-hidden="true"><i></i><i></i><i></i></span><span class="meta"><b>Tibeb is writing a Study Note for students</b><small>'+(n.total ? n.done + ' of ' + n.total + ' sections written. ' : '')+'You can publish now.</small></span></div>';
  }
  function nwatch(l){
    clearTimeout(nT); if(!alive || !l.studyNote || l.studyNote.state === 'ready' || l.studyNote.state === 'failed') return;
    nT = setTimeout(function(){ API.getLesson(id).then(function(n){ if(!alive) return; L.studyNote = n.studyNote; var b = $('#noteBox', view), tmp = document.createElement('div'); tmp.innerHTML = noteCard(n);
      if(b && tmp.firstChild) b.replaceWith(tmp.firstChild); nwatch(n); }).catch(function(){ nwatch(l); }); }, 4000);
  }
  function bubble(m){ return '<div class="bub '+m.from+'"><span>'+esc(m.text)+'</span>'+((m.acts || []).length ? '<small class="acts">'+m.acts.map(function(a){ return '<em>'+ic('check')+esc(a)+'</em>'; }).join('')+'</small>' : '')+(m.from === 'ai' && m.at && !/^I wrote /.test(m.text) ? '' : '')+'</div>'; }
  function firstTodo(l){ return l.questions.filter(function(q){ return q.state !== 'ok'; })[0]; }
  /* a lesson that is not published yet: one question at a time */
  function reviewNew(l, keep){
    var qs = l.questions;
    view.innerHTML = '<div class="page">'+head(l)+twinBox(l)+'<div id="rvBox">'+rvHtml(l, st)+'</div>'+noteCard(l)+
      '<section class="chatbox" aria-label="Chat with Tibeb"><header><span class="ci" aria-hidden="true">'+ic('spark')+'</span><b>Tibeb</b></header>'+
        '<div class="thread" id="thread" role="log" aria-live="polite">'+l.messages.map(bubble).join('')+'</div>'+
        '<div class="msgbar"><label for="msg" class="sr">Message</label><textarea id="msg" rows="1" maxlength="400"></textarea><button type="button" class="send" id="send" aria-label="Send">'+ic('arrow')+'</button></div><div id="msgErr" aria-live="polite"></div></section>'+
      '<details class="card aiknows"><summary>About this lesson'+ic('chev')+'</summary>'+(l.ai && l.ai.summary ? '<div style="padding:0 16px 12px"><p class="aisum" style="margin-top:0">'+esc(l.ai.summary)+'</p></div>' : '')+'<div class="kn">'+facts(l)+'</div></details>'+
      '<button class="btn ghost block" type="button" data-act="del" style="margin-top:22px;color:var(--bad)">'+ic('trash')+'Delete this lesson</button><div class="tp-pad"></div></div>';
    twatch(l); nwatch(l); rvSwipe(view, st, rvGo);
    if(!keep) M.enter(view, '.hd,.rv,.lfile,.chatbox,.aiknows');
    var th = $('#thread', view); if(th) th.scrollTop = th.scrollHeight;
    var ta = $('#msg', view); if(ta){ try{ ta.value = localStorage.getItem('tibeb.draft.' + id) || ''; }catch(e){} ta.addEventListener('input', function(){ ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; try{ if(ta.value) localStorage.setItem('tibeb.draft.' + id, ta.value); else localStorage.removeItem('tibeb.draft.' + id); }catch(e){} }); }
  }
  function rvPaint(){
    var b = $('#rvBox', view); if(!b || !L) return; var h0 = b.offsetHeight; b.style.transition = 'none'; b.style.height = 'auto'; b.style.overflow = '';
    b.innerHTML = rvHtml(L, st); rvSwipe(view, st, rvGo);
    var h1 = b.offsetHeight;                                   // a longer or shorter question: everything below glides to its new place
    if(M.ok && h0 && Math.abs(h1 - h0) > 2){ b.style.height = h0 + 'px'; b.style.overflow = 'hidden'; void b.offsetHeight; b.style.transition = 'height .32s cubic-bezier(.22,.9,.28,1)'; b.style.height = h1 + 'px'; setTimeout(function(){ b.style.height = ''; b.style.overflow = ''; b.style.transition = ''; }, 340); }
  }
  /* dir 1 = approve this question and go on; dir -1 = the one before (nothing changes) */
  function rvGo(dir){
    if(st.busy || !L || !L.questions.length) return; var i = st.i, qs = L.questions; if(dir < 0 && i < 1) return;
    st.busy = true;
    if(dir < 0){ rvFly(view, -1, function(){ st.id = qs[i - 1].id; st.busy = false; rvPaint(); }); return; }
    var q = qs[i];
    rvFly(view, 1, function(){
      var next = function(l){ var n = l.questions, k = n.map(function(x){ return x.id; }).indexOf(q.id), f; if(k + 1 < n.length) st.id = n[k + 1].id; else { f = n.findIndex(function(x){ return x.state !== 'ok'; }); st.id = f > -1 ? n[f].id : q.id; } };
      if(q.state !== 'ok'){ q.state = 'ok'; okQ[q.id] = 1; clearTimeout(pendT); pendT = setTimeout(flush, 2500); }
      next(L); st.busy = false; rvPaint();
    });
  }
  /* approvals are kept here and sent together, so swiping never waits and the server is asked once, not once per card */
  var okQ = {}, pendT = 0, flushing = null;
  function flush(){
    clearTimeout(pendT); var ids = Object.keys(okQ); if(!ids.length) return flushing || Promise.resolve(); okQ = {};
    flushing = API.approveAll(id, ids).then(function(l){ flushing = null; if(!alive || !L) return; l.questions.forEach(function(x){ var m = L.questions.filter(function(y){ return y.id === x.id; })[0]; if(m && x.state === 'ok') m.state = 'ok'; }); })
      .catch(function(){ flushing = null; ids.forEach(function(k){ okQ[k] = 1; }); pendT = setTimeout(flush, 6000); });
    return flushing;
  }
  function review(l, keep){
    if(l.status === 'published' && st.justPub){ view.innerHTML = rvEndHtml(l); window.scrollTo(0, 0); return; }
    if(l.status !== 'published'){ reviewNew(l, keep); return; }
    var qs = l.questions, done = qs.filter(function(q){ return q.state === 'ok'; }).length, pub = l.status === 'published', all = qs.length > 0 && done === qs.length, todo = qs.length - done;
    if(flt === 'todo' && !todo) flt = 'all';
    var shown = qs.map(function(q, i){ return { q:q, i:i }; }).filter(function(x){ return flt === 'all' || x.q.state !== 'ok'; });
    if(openId && !shown.some(function(x){ return x.q.id === openId; })) openId = null;
    if(!openId && shown.length && flt === 'todo') openId = shown[0].q.id;
    var a = l.ai || {}, sum = a.summary ? '<p class="aisum" style="margin-top:0">'+esc(a.summary)+'</p>' : '';
    var pct = qs.length ? Math.round(done / qs.length * 100) : 0;
    view.innerHTML = '<div class="page">'+head(l)+fileCard(l)+
      (pub ? '<div class="live" role="status">'+ic('check')+'<span><b>Live for students</b>Grade '+esc(String(l.group).split('-')[0])+' · '+(l.sections.length === 1 ? 'section ' : 'sections ')+esc(l.sections.join(', '))+'.</span><div class="lact"><button class="btn ghost sm" type="button" data-act="secs">Edit sections</button><button class="btn ghost sm" type="button" data-act="unpub">Unpublish</button></div></div>' : '')+(pub ? testCard(l) : '')+
      '<section class="card rprog" aria-label="Review progress"><div class="rp-top"><b>'+(all ? 'All ' + qs.length + ' checked' : done + ' of ' + qs.length + ' checked')+'</b><span>'+(all ? (pub ? 'Live' : 'Ready to publish') : todo + ' to go')+'</span></div><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div>'+
        (l.short ? '<p class="rp-n">'+ic('info')+'<span>You asked for '+l.count+', but your file only has enough material for '+qs.length+'.</span></p>' : '')+'</section>'+
      twinBox(l)+noteCard(l)+
      (qs.length ? '<div class="seg-f" role="tablist" aria-label="Which questions"><button type="button" role="tab" aria-selected="'+(flt === 'todo')+'" data-flt="todo">To check <em>'+todo+'</em></button><button type="button" role="tab" aria-selected="'+(flt === 'all')+'" data-flt="all">All questions <em>'+qs.length+'</em></button></div>' : '')+
      (qs.length ? '<div class="qlist">'+shown.map(function(x){ return qrow(x.q, x.i, x.q.id === openId); }).join('')+'</div>' : '<div class="card coming" style="margin-top:14px"><p>No questions left. Ask Tibeb to add more below.</p></div>')+
      '<section class="chatbox" aria-label="Chat with Tibeb"><header><span class="ci" aria-hidden="true">'+ic('spark')+'</span><b>Tibeb</b></header>'+
        '<div class="thread" id="thread" role="log" aria-live="polite">'+l.messages.map(bubble).join('')+'</div>'+
        '<div class="msgbar"><label for="msg" class="sr">Message</label><textarea id="msg" rows="1" maxlength="400"></textarea><button type="button" class="send" id="send" aria-label="Send">'+ic('arrow')+'</button></div><div id="msgErr" aria-live="polite"></div></section>'+
      '<details class="card aiknows"><summary>About this lesson'+ic('chev')+'</summary>'+(sum ? '<div style="padding:0 16px 12px">'+sum+'</div>' : '')+'<div class="kn">'+facts(l)+'</div></details>'+
      '<button class="btn ghost block" type="button" data-act="del" style="margin-top:22px;color:var(--bad)">'+ic('trash')+'Delete this lesson</button><div class="tp-pad"></div></div>'+
      (pub ? '' : '<div class="s-bar pubbar"><div class="in2"><div class="pubrow">'+(all ? '' : '<button class="btn ghost" type="button" data-act="all"'+(!qs.length ? ' disabled' : '')+'>Approve all</button>')+'<button class="btn gold" type="button" id="pubGo"'+(all ? '' : ' aria-disabled="true"')+'>Publish to students '+ic('arrow')+'</button></div><p class="need" id="pubNeed" aria-live="polite">'+(all ? 'Students in Grade '+esc(String(l.group).split('-')[0])+' sections '+esc(l.sections.join(', '))+' will see this.' : !qs.length ? 'Add questions to publish.' : 'Check every question to publish. '+todo+' left.')+'</p></div></div>');
    if(!pub) $('#pubGo', view).classList.toggle('is-off', !all);
    twatch(l); nwatch(l);
    if(!keep) M.enter(view, '.hd,.lfile,.live,.rprog,.seg-f,.qr,.chatbox,.aiknows');
    var th = $('#thread', view); if(th) th.scrollTop = th.scrollHeight;
    var ta = $('#msg', view); if(ta){ try{ ta.value = localStorage.getItem('tibeb.draft.' + id) || ''; }catch(e){} ta.addEventListener('input', function(){ ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; try{ if(ta.value) localStorage.setItem('tibeb.draft.' + id, ta.value); else localStorage.removeItem('tibeb.draft.' + id); }catch(e){} }); }
  }
  function draw(l, keep){
    L = l; clearTimeout(timer); clearInterval(tickT); doneL = null; view.__tw = null;
    if(l.status !== 'generating') twUntrack(id);
    if(l.status === 'generating'){ generating(l); timer = setTimeout(poll, 600); }
    else if(l.status === 'failed') failed(l); else review(l, keep);
  }
  function poll(){ if(!alive) return; API.getLesson(id).then(function(l){ if(!alive) return;
    if(l.status === 'generating'){ L = l; twPaint(view, l); timer = setTimeout(poll, 600); return; }
    /* finished while the teacher is watching: Tibeb says so and waits for the button */
    if(l.status === 'review' && view.__tw && $('#twMsg1', view)){ L = l; doneL = l; twFinish(view, l, function(n){ doneL = n; L = n; }); twUntrack(id); return; }
    draw(l, false); }).catch(function(){ if(alive) timer = setTimeout(poll, 3000); }); }
  API.getLesson(id).then(function(l){ if(alive) draw(l, false); }).catch(function(){ if(alive) view.innerHTML = '<div class="page"><header class="hd"><a class="icon-btn" href="/t/lessons" aria-label="Back">'+ic('back')+'</a><div class="who"><b>Lesson</b></div></header><div class="err" style="margin-top:20px">'+ic('info')+'<span>We couldn’t find this lesson. It may have been deleted.</span><a class="btn" href="/t/lessons">Back to lessons</a></div></div>'; });
  function fail(msg){ toast(msg || 'That didn’t work. Check your internet and try again.'); }
  function send(){
    var ta = $('#msg', view); if(!ta || sending) return; var t = ta.value.trim(); if(!t){ ta.focus(); return; }
    sending = true; $('#send', view).disabled = true; $('#msgErr', view).innerHTML = '';
    var th = $('#thread', view); th.insertAdjacentHTML('beforeend', bubble({ from:'teacher', text:t }) + '<div class="bub ai typing" id="typing" aria-label="Tibeb is replying"><i></i><i></i><i></i></div>'); th.scrollTop = th.scrollHeight; ta.value = ''; try{ localStorage.removeItem('tibeb.draft.' + id); }catch(e){}
    var mq = /(?:question|q|no\.?|number|#)\s*#?\s*(\d{1,2})\b/i.exec(t);
    if(L && L.status !== 'published' && mq && L.questions[+mq[1] - 1] && /change|rewrite|make|fix|replace|edit|redo|reword|rephrase|improve|update|swap|turn/i.test(t)){ st.id = L.questions[+mq[1] - 1].id; rvPaint(); var wc = $('#rvCard', view); if(wc){ wc.classList.add('writing'); wc.scrollIntoView({ block:'center', behavior:M.ok ? 'smooth' : 'auto' }); } }
    API.messageLesson(id, t).then(function(l){ if(!alive) return; sending = false;
      if(L && l.status !== 'published'){ var was = {}; L.questions.forEach(function(q){ was[q.id] = q.text + '|' + q.options.join('|') + q.answer; }); var hit = l.questions.filter(function(q){ return was[q.id] !== q.text + '|' + q.options.join('|') + q.answer; })[0]; if(hit){ st.id = hit.id; st.fresh = hit.id; } }
      draw(l, true); if(st.fresh){ var fc = $('#rvCard', view); if(fc) fc.scrollIntoView({ block:'center', behavior:M.ok ? 'smooth' : 'auto' }); st.fresh = null; } var m = $('#msg', view); if(m) m.focus({ preventScroll:true }); })
    .catch(function(){ if(!alive) return; sending = false; var ty = $('#typing', view); if(ty) ty.remove(); $('#send', view).disabled = false; ta.value = t; $('#msgErr', view).innerHTML = '<div class="err" style="margin-top:12px">'+ic('wifi')+'<span>We couldn’t send that. Check your internet and try again.</span></div>'; });
  }
  function editSheet(q){
    sheetUI({ title:'Edit question', focus:'#eqT', html:'<div class="field" style="margin-top:6px"><label for="eqT">Question</label><textarea class="in" id="eqT" rows="2" maxlength="300">'+esc(q.text)+'</textarea></div>'+
      '<div class="field"><span class="lab">Answers. Choose the right one.</span>'+q.options.map(function(o, k){ return '<div class="eqo"><label class="eqr"><input type="radio" name="eqA" value="'+k+'"'+(k === q.answer ? ' checked' : '')+' aria-label="Option '+LET[k]+' is the right answer"><span>'+LET[k]+'</span></label><input class="in" data-o="'+k+'" maxlength="140" value="'+esc(o)+'" aria-label="Option '+LET[k]+'"></div>'; }).join('')+'</div>'+
      '<div class="field"><label for="eqW">Why the answer is right (students see this)</label><textarea class="in" id="eqW" rows="3" maxlength="400">'+esc(q.why)+'</textarea></div>'+
      '<div class="qsrc" style="margin-bottom:6px"><small>'+ic('file')+'From your file (cannot be changed)</small><q>'+esc(q.quote)+'</q></div><p class="msg" id="eqM" role="alert"></p>'+
      '<div class="sh-act"><button class="btn gold block" type="button" id="eqGo">Save</button><button class="btn link" type="button" data-sh="close">Cancel</button></div>',
      onMount:function(sh, close){ $('#eqGo', sh).addEventListener('click', function(){
        var text = $('#eqT', sh).value.trim(), opts = $$('[data-o]', sh).map(function(x){ return x.value.trim(); }), ans = +($('input[name=eqA]:checked', sh) || {}).value, why = $('#eqW', sh).value.trim(), m = $('#eqM', sh);
        if(!text) return m.textContent = 'Please type the question.'; if(opts.some(function(x){ return !x; })) return m.textContent = 'Every answer needs text.';
        if(new Set(opts.map(function(x){ return x.toLowerCase(); })).size < 4) return m.textContent = 'Two answers are the same. Please change one.'; if(!why) return m.textContent = 'Please explain why the answer is right.';
        var b = this; b.disabled = true; b.textContent = 'Saving…';
        API.updateQuestion(id, q.id, { text:text, options:opts, answer:ans, why:why }).then(function(l){ close(); toast('Question saved.'); if(alive) draw(l, true); }).catch(function(){ b.disabled = false; b.textContent = 'Save'; m.textContent = 'Couldn’t save. Try again.'; }); }); } });
  }
  var onClick = function(e){
    if(twClick(view, e)) return;
    if(e.target.closest('[data-act="twreview"]')){ if(doneL) draw(doneL, false); return; }
    if(e.target.closest('[data-act="twleave"]')){ go('/t/lessons'); return; }
    var rb = e.target.closest('[data-rv]');
    if(rb && L){
      var ra = rb.dataset.rv, rq = L.questions[st.i];
      if(ra === 'ok') rvGo(1);
      else if(ra === 'edit' && rq) editSheet(rq);
      else if(ra === 'rm' && rq){ if(st.busy) return; st.busy = true; API.removeQuestion(id, rq.id).then(function(l){ st.busy = false; toast('Question removed.'); if(alive) draw(l, true); }).catch(function(){ st.busy = false; fail(); }); }
      return;
    }
    if(e.target.closest('[data-act="rvleave"]')){ go('/t/lessons'); return; }
    if(e.target.closest('[data-act="rvopen"]')){ st.justPub = false; draw(L, false); window.scrollTo(0, 0); return; }
    var fb = e.target.closest('[data-flt]'); if(fb){ flt = fb.dataset.flt; openId = null; draw(L, true); return; }
    var ob = e.target.closest('[data-open]'); if(ob){ openId = openId === ob.dataset.open ? null : ob.dataset.open; draw(L, true); var row = $('.qr.open', view); if(row) row.scrollIntoView({ block:'nearest', behavior:'smooth' }); return; }
    if(e.target.closest('#send')){ send(); return; }
    var qa = e.target.closest('[data-qa]');
    if(qa && L){
      var qid = qa.dataset.id, q = L.questions.filter(function(x){ return x.id === qid; })[0], act = qa.dataset.qa;
      if(act === 'edit'){ editSheet(q); return; }
      qa.disabled = true;
      if(act === 'ok') API.updateQuestion(id, qid, { state:'ok' }).then(function(l){ if(!alive) return; var nx = flt === 'todo' ? firstTodo(l) : l.questions[l.questions.map(function(x){ return x.id; }).indexOf(qid) + 1]; openId = nx ? nx.id : null; draw(l, true); var row = $('.qr.open', view); if(row) row.scrollIntoView({ block:'start', behavior:'smooth' }); else window.scrollTo({ top:0, behavior:'smooth' }); }).catch(function(){ qa.disabled = false; fail(); });
      if(act === 'rm') API.removeQuestion(id, qid).then(function(l){ toast('Question removed.'); if(alive) draw(l, true); }).catch(function(){ qa.disabled = false; fail(); });
      return;
    }
    var tz = e.target.closest('[data-tz]'); if(tz && L){ var sz = +tz.dataset.tz; API.setLessonTest(id, sz).then(function(l){ toast(sz ? 'Test is on.' : 'Test is off.'); if(alive) draw(l, true); }).catch(function(){ toast('This lesson does not have enough questions for that test.'); }); return; }
    var ac = e.target.closest('[data-act]'); if(!ac) return; var an = ac.dataset.act;
    if(an === 'all'){ ac.disabled = true; okQ = {}; API.approveAll(id).then(function(l){ if(alive) draw(l, true); }); return; }
    if(an === 'retry'){ ac.disabled = true; ac.textContent = 'Trying…'; API.retryLesson(id).then(function(l){ if(alive) draw(l, false); }); return; }
    if(an === 'secs' && L){
      var gg = (((store.data.account || {}).profile || {}).groups || {})[L.group], gs = (gg ? gg.sections : L.sections).slice(), pick = L.sections.slice();
      sheetUI({ title:'Sections', html:'<div class="tp-grid" id="scG" style="margin-top:10px">'+gs.map(function(x){ return '<button type="button" class="tp-b sq" role="checkbox" aria-checked="'+(pick.indexOf(x) > -1)+'" data-sc="'+x+'">'+ic('check')+x+'</button>'; }).join('')+'</div><p class="msg" id="scM" role="alert"></p><div class="sh-act"><button class="btn gold block" type="button" id="scGo">Save</button></div>',
        onMount:function(sh, close){
          sh.addEventListener('click', function(e){ var b = e.target.closest('[data-sc]'); if(!b) return; var x = b.dataset.sc, i = pick.indexOf(x); if(i > -1) pick.splice(i, 1); else pick.push(x); b.setAttribute('aria-checked', String(i < 0)); });
          var go_ = $('#scGo', sh); go_.addEventListener('click', function(){ if(!pick.length){ $('#scM', sh).textContent = 'Pick at least one section.'; return; } go_.disabled = true;
            API.lessonSections(id, pick).then(function(l){ close(); toast('Saved.'); if(alive) draw(l, true); }).catch(function(){ go_.disabled = false; $('#scM', sh).textContent = 'Couldn’t save. Try again.'; }); }); } });
      return; }
    if(an === 'unpub'){ API.unpublishLesson(id).then(function(l){ toast('Unpublished. Students can no longer see it.'); if(alive) draw(l, true); }); return; }
    if(an === 'rename' && L){
      var eg = (((store.data.account || {}).profile || {}).groups || {})[L.group], es = (eg ? eg.sections : L.sections).slice(), ep = L.sections.slice();
      sheetUI({ title:'Edit lesson', focus:'#rnT', html:'<div class="field" style="margin-top:8px"><label for="rnT">Title</label><input class="in" id="rnT" maxlength="80" value="'+esc(L.title)+'"></div>'+
        '<div class="field"><span class="lab">Sections</span><div class="tp-grid" id="scG">'+es.map(function(x){ return '<button type="button" class="tp-b sq" role="checkbox" aria-checked="'+(ep.indexOf(x) > -1)+'" data-sc="'+x+'">'+ic('check')+x+'</button>'; }).join('')+'</div></div><p class="msg" id="rnT-m" role="alert"></p>'+
        '<div class="sh-act"><button class="btn gold block" type="button" id="rnGo">Save</button><button class="btn link" type="button" data-sh="close">Cancel</button></div>',
        onMount:function(sh, close){
          sh.addEventListener('click', function(e){ var b = e.target.closest('[data-sc]'); if(!b) return; var x = b.dataset.sc, i = ep.indexOf(x); if(i > -1) ep.splice(i, 1); else ep.push(x); b.setAttribute('aria-checked', String(i < 0)); });
          var go_ = $('#rnGo', sh); go_.addEventListener('click', function(){ var v = $('#rnT', sh).value.trim(), m = $('#rnT-m', sh); if(!v){ m.textContent = 'Please type a title.'; return; } if(!ep.length){ m.textContent = 'Pick at least one section.'; return; } go_.disabled = true; go_.textContent = 'Saving…';
            API.editLesson(id, { title:v, sections:ep }).then(function(l){ close(); toast('Saved.'); if(alive) draw(l, true); }).catch(function(){ go_.disabled = false; go_.textContent = 'Save'; m.textContent = 'Couldn’t save. Try again.'; }); }); } });
      return;
    }
    if(an === 'noteretry'){ API.askNote(id).then(function(){ toast('Okay. Tibeb is writing it again.'); L.studyNote = { state:'writing', done:0, total:0 }; var b = $('#noteBox', view), tmp = document.createElement('div'); tmp.innerHTML = noteCard(L); if(b && tmp.firstChild) b.replaceWith(tmp.firstChild); nwatch(L); }).catch(function(){ toast('Check your internet and try again.'); }); return; }
    if(an === 'twretry'){ twSince = Date.now(); API.retryTwins(id).then(function(){ toast('Okay. Tibeb is on it.'); twatch(L); }).catch(function(){ toast('Check your internet and try again.'); }); return; }
    if(an === 'del') sheetUI({ title:'Delete this lesson?', html:'<p class="lead" style="margin-top:6px">The file, the questions and your messages are removed'+(L && L.status === 'published' ? '. Students will no longer see it' : '')+'. This cannot be undone.</p><div class="sh-act"><button class="btn bad-btn block" type="button" id="dlGo">Delete</button></div>',
      onMount:function(sh, close){ $('#dlGo', sh).addEventListener('click', function(){ this.disabled = true; this.textContent = 'Deleting…'; API.deleteLesson(id).then(function(){ close(); toast('Lesson deleted.'); go('/t/lessons'); }); }); } });
  };
  var pubClick = function(e){
    var b = e.target.closest('#pubGo'); if(!b || !L || busyPub) return;
    if(b.getAttribute('aria-disabled') === 'true'){ toast('Review every question first.'); return; }
    busyPub = true; b.disabled = true; b.textContent = 'Publishing…';
    Promise.resolve(flush()).then(function(){ return API.publishLesson(id); }).then(function(l){ busyPub = false; st.justPub = true; if(alive) draw(l, false); window.scrollTo(0, 0); }).catch(function(e){ busyPub = false; b.disabled = false; b.innerHTML = 'Publish to students '+ic('arrow'); if(e && e.code === 'ai_busy') toast('Tibeb is still writing the practice questions. Try again in a minute.'); else fail(); });
  };
  var rvKey = function(e){ if(L && L.status !== 'published' && L.questions.length && !/INPUT|TEXTAREA|SUMMARY/.test(e.target.tagName || '') && !document.querySelector('.sheet')){ if(e.key === 'ArrowRight'){ rvGo(1); } else if(e.key === 'ArrowLeft'){ rvGo(-1); } } };
  var onKey = function(e){ if(e.target.id === 'msg' && e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } };
  view.addEventListener('click', onClick); view.addEventListener('keydown', onKey); document.addEventListener('click', pubClick); document.addEventListener('keydown', rvKey);
  return function(){ flush(); alive = false; clearTimeout(timer); clearTimeout(twT); clearTimeout(nT); document.removeEventListener('click', pubClick); view.removeEventListener('click', onClick); view.removeEventListener('keydown', onKey); document.removeEventListener('keydown', rvKey); };
}

/* the menu under the avatar on the teacher Home (same design as the student menu) */
function teacherMenu(btn){
  if($('.pm-wrap')) return;
  var acc = store.data.account, pf = acc.profile, gk = Object.keys(pf.groups), wrap = document.createElement('div'); wrap.className = 'pm-wrap';
  function item(act, icon, label, sub, cls){ return '<button type="button" class="pm-i'+(cls ? ' '+cls : '')+'" role="menuitem" data-pm="'+act+'">'+ic(icon)+'<span>'+label+'</span>'+(sub ? '<small>'+sub+'</small>' : '')+'</button>'; }
  var th = prefs.theme || 'auto';
  function b(v, l, i){ return '<button type="button" role="radio" aria-checked="'+(th === v)+'" data-th="'+v+'">'+ic(i)+l+'</button>'; }
  wrap.innerHTML = '<div class="pm" role="menu" aria-label="Your menu">'+
    '<div class="pm-me'+'">'+tAvatar(acc, 'l')+'<span style="min-width:0;flex:1"><b>'+esc(pf.first+' '+pf.last)+'</b><small>Teacher · '+gk.length+(gk.length === 1 ? ' class' : ' classes')+'</small><small>'+esc(SCHOOL.name)+'</small></span><button type="button" class="pm-x" data-pm-close aria-label="Close menu">'+ic('x')+'</button></div>'+
    item('new','plus','Upload a lesson')+item('lessons','book','My lessons')+item('classes','edit','Edit what I teach')+item('account','user','My account')+
    '<hr><div class="pm-l">Settings</div><div class="th-seg" role="radiogroup" aria-label="Colour mode">'+b('light','Light','sun')+b('dark','Dark','moon')+b('auto','Auto','gear')+'</div>'+
    '<hr>'+item('how','spark','How Tibeb works')+item('about','info','About Tibeb KSS')+
    '<hr>'+item('logout','logout','Log out', esc(acc.email), 'bad')+'</div>';
  document.body.appendChild(wrap); btn.setAttribute('aria-expanded','true');
  var pm = wrap.firstChild; M.menuIn(wrap, pm);
  var closed = false;
  function close(){ if(closed) return; closed = true; document.removeEventListener('keydown', onKey); btn.setAttribute('aria-expanded','false'); M.menuOut(wrap, pm, function(){ wrap.remove(); }); }
  function onKey(e){
    if(e.key === 'Escape'){ e.preventDefault(); close(); btn.focus(); return; }
    if(e.key === 'Tab'){ var f = $$('button', pm).filter(function(x){ return x.offsetParent !== null; }); if(!f.length) return; var a = f[0], z = f[f.length - 1];
      if(e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); } else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); } }
  }
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('mousedown', function(e){ if(e.target === wrap) close(); });
  wrap.addEventListener('click', function(e){
    var t = e.target.closest('[data-th]'); if(t){ setTheme(t.dataset.th); $$('[data-th]', pm).forEach(function(x){ x.setAttribute('aria-checked', x.dataset.th === t.dataset.th ? 'true' : 'false'); }); return; }
    if(e.target.closest('[data-pm-close]')){ close(); btn.focus(); return; }
    var it = e.target.closest('[data-pm]'); if(!it) return; var a = it.dataset.pm; close();
    if(a === 'new') go('/t/new'); else if(a === 'lessons') go('/t/lessons'); else if(a === 'classes') go('/t/setup'); else if(a === 'account') go('/t/account');
    else if(a === 'how') teacherHowSheet(); else if(a === 'about') aboutSheet();
    else if(a === 'logout'){ store.data.account = null; store.save(); layout = null; toast('You’re logged out.'); go('/'); }
  });
  var first = $('.pm-i', pm); if(first) first.focus();
}
function teacherHowSheet(){
  sheetUI({ title:'How Tibeb works', html:'<ol class="rules2 chk" style="margin-top:8px">'+[['Upload your lesson','A PDF, Word file, slides or text. Only you can see it.'], ['Tibeb reads it','It already knows your name, grade, subject and sections. You can tell it what to focus on or skip.'], ['Tibeb writes questions','Every question shows the sentence in your file it came from.'], ['You check and publish','Students see nothing until you approve.'], ['Students practice','They practice until they know it. You see who needs help.']].map(function(s, i){ return '<li><span class="pl fl">'+(i + 1)+'</span><span><b>'+s[0]+'</b><small>'+s[1]+'</small></span></li>'; }).join('')+'</ol><div class="sh-act"><button class="btn gold block" type="button" data-sh="close">Got it</button></div>' });
}
document.addEventListener('click', function(e){ var m = e.target.closest('#menuBtn'); if(m && (!store.data.account || (store.data.account.role !== 'teacher' && store.data.account.role !== 'owner'))){ profileMenu(m); return; } var b = e.target.closest('#tMenuBtn'); if(b && store.data.account && store.data.account.role === 'teacher') teacherMenu(b); });

/* ---------- Insights (placeholder until students practice) ---------- */
