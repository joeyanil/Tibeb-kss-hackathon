// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   12. TEST  (timed, one question at a time, no hints)
   ===================================================================== */
function mmss(sec){ var m = Math.floor(sec / 60), r = sec % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
function testLen(secs){ return secs < 120 ? secs + ' seconds' : Math.round(secs / 60) + ' minutes'; }
/* =====================================================================
   TESTS  -  its own tab. Timed as a whole, one try, made from the teacher's notes.
   ===================================================================== */
function pageTests(el){
  var alive = true;
  function skel(){ return '<div class="page"><header class="hd"><span style="flex:1"><span class="sk" style="width:90px;height:12px"></span><span class="sk" style="width:150px;height:24px;margin-top:8px"></span></span></header><div class="sk" style="height:190px;border-radius:28px;margin-top:18px"></div>'+rowSkeleton(3)+'</div>'; }
  function row(t){
    var b = t.status === 'done' ? '<span class="tbadge ok">'+t.last.correct+'/'+t.last.total+'</span>' : t.status === 'open' ? '<span class="tbadge live">Started</span>' : '<span class="tbadge">New</span>';
    return '<button type="button" class="lrow trow tr-'+t.status+'" data-test="'+t.id+'"><span class="tile2 '+t.cls+'" aria-hidden="true">'+ic(subIcon(t.subject))+'</span><span class="meta"><span class="name">'+esc(t.title)+'</span><span class="sub">'+esc(t.subjectName)+' · '+t.size+' questions · '+t.minutes+' min</span></span>'+b+'</button>';
  }
  function draw(L){
    var todo = L.filter(function(t){ return t.status !== 'done'; }), done = L.filter(function(t){ return t.status === 'done'; });
    el.innerHTML = '<div class="page tests"><header class="hd"><div class="who"><small>From your teachers</small><b>Tests</b></div>'+sMenuBtn()+'</header>'+
      '<section class="hero tst-hero" aria-label="About tests">'+ORBS+'<p class="eyebrow">Take a test</p><p class="t">Pick a test to start.</p>'+
        '<ul class="tcl"><li>'+ic('clock')+'<span><b>Timed</b>10 questions: 20 minutes. 20 questions: 30 minutes.</span></li><li>'+ic('lock')+'<span><b>One try</b>No hints, no retake.</span></li></ul></section>'+
      (todo.length ? '<div class="sec-h"><h2>To take</h2></div><div class="list">'+todo.map(row).join('')+'</div>' : '')+
      (done.length ? '<div class="sec-h"><h2>Finished</h2></div><div class="list">'+done.map(row).join('')+'</div>' : '')+
      (!L.length ? '<div class="card empty" style="margin-top:22px"><span class="tile" aria-hidden="true">'+ic('target')+'</span><h2 class="h1" style="font-size:22px">No tests open</h2></div>' : '')+'</div>';
    M.from($$('.tests .hd,.tst-hero,.sec-h,.lrow,.empty', el));
  }
  function load(){
    el.innerHTML = skel();
    API.listTests().then(function(L){ if(alive) draw(L); }).catch(function(){ if(!alive) return;
      el.innerHTML = '<div class="card empty" style="margin-top:40px"><span class="tile" aria-hidden="true">'+ic('wifi')+'</span><h1 class="h1" style="font-size:22px">We couldn&rsquo;t load your tests</h1><p>Check your internet and try again.</p><div style="height:16px"></div><button class="btn blue" type="button" data-act="reload">Try again</button></div>'; });
  }
  var onClick = function(e){
    var t = e.target.closest('[data-test]'); if(t){ go('/test/'+encodeURIComponent(t.dataset.test)); return; }
    if(e.target.closest('[data-act="reload"]')) load();
  };
  el.addEventListener('click', onClick); load();
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}
function pageTest(el, id){
  var alive = true, LET = 'ABCD', title = '', ended = false, saveWarned = false;
  var S = { sid:null, qs:[], ans:{}, flags:{}, dirty:{}, i:0, endAt:0, secs:0, timer:null, running:false, busy:false, lastEv:0, w5:false, w1:false, pulsed:false };
  el.innerHTML = '<div class="pr test" id="pr"></div>';
  var root = $('#pr', el), back = '/tests';
  function topBar(extra, act){ return '<header class="pr-top"><button class="icon-btn" type="button" data-act="'+(act || 'exit')+'" aria-label="'+(act === 'close' ? 'Leave the test' : 'Back to tests')+'">'+ic(act === 'close' ? 'x' : 'back')+'</button>'+extra+'</header>'; }
  function loading(){ root.innerHTML = topBar('') + '<main class="pr-main" aria-busy="true" aria-label="Loading the test"><span class="sk" style="width:60px;height:14px"></span><span class="sk" style="width:80%;height:30px;margin-top:14px"></span><span class="sk" style="width:100%;height:150px;border-radius:24px;margin-top:22px"></span></main>'; }
  function problem(kind){
    var T = { missing:['Test not available','It may have been closed.','file'], busy:['Another test is open','Finish it first.','clock'], closed:['This test has ended','Your answers were submitted.','check'], offline:['We couldn&rsquo;t load the test','Check your internet and try again.','wifi'] };
    var t = T[kind] || T.offline;
    root.innerHTML = topBar('') + '<main class="pr-main"><div class="card empty" style="margin-top:30px"><span class="tile" aria-hidden="true">'+ic(t[2])+'</span><h1 class="h1" style="font-size:22px">'+t[0]+'</h1><p>'+t[1]+'</p><div style="height:16px"></div>'+(kind === 'offline' ? '<button class="btn blue" type="button" data-act="reload">Try again</button>' : '<a class="btn blue" href="/tests">Back to tests</a>')+'</div></main>';
    M.enter(root, '.pr-top,.card');
  }
  function intro(info){
    title = info.title; S.secs = info.secs;
    var R = [['target', info.size + ' questions', 'Each one has 4 answers. Pick one.'], ['clock', testLen(info.secs) + ' in total', 'The clock starts when you press Start. When time ends, your answers are sent.'],
      ['check', 'You can go back', 'Skip a question and return to it later. You can change an answer until you submit.'], ['lock', 'One try', 'No hints and no retake.'],
      ['users', 'Different for each student', 'Everyone gets a different mix and order of questions.'], ['info', 'Stay on this page', 'If you leave this page, your teacher can see it.']];
    root.innerHTML = topBar('') + '<main class="pr-main"><p class="eyebrow">Test · '+esc(info.subjectName)+'</p><h1 class="q-text" tabindex="-1">'+esc(info.title)+'</h1>'+
      '<p class="lead">'+(info.status === 'open' ? 'You have started this test. The clock is still running.' : info.busy ? 'You have another test open. Finish it first.' : 'You cannot pause the test once you start.')+'</p>'+
      '<ul class="card rules">'+R.map(function(x){ return '<li><span class="ri" aria-hidden="true">'+ic(x[0])+'</span><span><b>'+x[1]+'</b><small>'+x[2]+'</small></span></li>'; }).join('')+'</ul></main>'+
      '<div class="pr-foot"><div class="in2">'+(info.busy ? '<a class="btn gold block" href="/tests">Back to tests</a>' : '<button class="btn gold block" type="button" data-act="begin">'+(info.status === 'open' ? 'Continue test' : 'Start test')+' '+ic('arrow')+'</button><a class="btn link block" href="/tests" style="margin-top:6px">Not now</a>')+'</div></div>';
    $('.q-text', root).focus({ preventScroll:true });
    M.enter(root, '.pr-top,.pr-main>*,.rules li'); M.from($('.pr-foot', root), { y:40, delay:.3, stagger:0 });
  }
  /* ---- the clock: one clock for the whole test, kept by the server ---- */
  function startClock(rem){ clearInterval(S.timer); S.endAt = performance.now() + rem * 1000; S.w5 = rem <= 300; S.w1 = rem <= 60; S.pulsed = false; S.timer = setInterval(tick, 250); tick(); }
  function remaining(){ return Math.max(0, Math.ceil((S.endAt - performance.now()) / 1000)); }
  function tick(){
    if(!alive || !S.running) return;
    var rem = remaining(), tm = $('#tm', root), v = $('#tmv', root);
    if(v) v.textContent = mmss(rem);
    var hot = rem <= Math.min(60, S.secs * .1), warn = rem <= Math.min(300, S.secs * .25);
    if(tm){ tm.classList.toggle('hot', hot); tm.classList.toggle('warn', warn && !hot); if(hot && !S.pulsed){ S.pulsed = true; M.pulse(tm); } }
    if(!S.w5 && S.secs >= 600 && rem <= 300 && rem > 60){ S.w5 = true; toast('5 minutes left.'); }
    if(!S.w1 && S.secs >= 120 && rem <= 60 && rem > 0){ S.w1 = true; toast('1 minute left.'); }
    if(rem === 0 && !S.busy) send(true);
  }
  function count(){ return Object.keys(S.ans).length; }
  function save(q){
    var c = S.ans[q.id]; S.dirty[q.id] = 1;
    API.saveTestAnswer(S.sid, q.id, typeof c === 'number' ? c : null, !!S.flags[q.id]).then(function(r){ if(!alive) return; delete S.dirty[q.id]; if(r.finished){ finish(r.result, true); } })
    .catch(function(e){ if(!alive) return; if(e && e.code === 'closed'){ stop(); problem('closed'); return; } if(!saveWarned){ saveWarned = true; toast('We couldn’t save that. Check your internet. Your clock is still running.'); } });
  }
  function flush(){ return Promise.all(Object.keys(S.dirty).map(function(qid){ var q = S.qs.filter(function(x){ return x.id === qid; })[0]; if(!q) return null; var c = S.ans[qid]; return API.saveTestAnswer(S.sid, qid, typeof c === 'number' ? c : null, !!S.flags[qid]).then(function(){ delete S.dirty[qid]; }); })); }
  function bar(){
    return '<div class="pr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="'+S.qs.length+'" aria-valuenow="'+count()+'" aria-label="'+count()+' of '+S.qs.length+' answered">'+S.qs.map(function(x, k){ return '<i class="'+(S.ans[x.id] !== undefined ? 'on' : '')+(k === S.i ? ' cur' : '')+(S.flags[x.id] ? ' flag' : '')+'"><b></b></i>'; }).join('')+'</div>';
  }
  function clock(){ return '<span class="timer" id="tm" role="timer" aria-label="Time left">'+ic('clock')+'<span id="tmv">'+mmss(remaining())+'</span></span>'; }
  function renderQ(first){
    S.mode = 'q'; var q = S.qs[S.i], last = S.i === S.qs.length - 1, fl = !!S.flags[q.id];
    root.innerHTML = topBar(bar() + clock(), 'close') +
      '<main class="pr-main"><div class="q-top"><p class="eyebrow">Question '+(S.i + 1)+' of '+S.qs.length+'</p><button class="flagb'+(fl ? ' on' : '')+'" type="button" data-act="flag" aria-pressed="'+fl+'">'+ic('star')+'<span>'+(fl ? 'Marked' : 'Mark to check')+'</span></button></div><h1 class="q-text" tabindex="-1">'+esc(q.text)+'</h1>'+
      '<div class="opts" role="radiogroup" aria-label="Choose an answer">'+q.options.map(function(o, i){ var on = S.ans[q.id] === i; return '<button type="button" class="opt" role="radio" aria-checked="'+on+'" data-i="'+i+'"><span class="k">'+LET[i]+'</span><span>'+esc(o)+'</span></button>'; }).join('')+'</div></main>'+
      '<div class="pr-foot"><div class="in2"><div class="nav2"><button class="btn ghost" type="button" data-act="prev"'+(S.i === 0 ? ' disabled' : '')+'>Back</button><button class="btn gold" type="button" data-act="next">'+(last ? 'Check answers' : 'Next')+' '+ic('arrow')+'</button></div><button class="btn link block" type="button" data-act="grid" style="margin-top:4px">See all questions</button></div></div>';
    window.scrollTo(0, 0); $('.q-text', root).focus({ preventScroll:true }); tick(); M.qIn(root, first);
  }
  function renderGrid(){
    S.mode = 'g'; var n = S.qs.length, un = n - count(), fl = Object.keys(S.flags).length;
    root.innerHTML = topBar(clock(), 'close') +
      '<main class="pr-main"><p class="eyebrow">Before you submit</p><h1 class="q-text" tabindex="-1">'+(un ? un + (un === 1 ? ' question is' : ' questions are') + ' not answered' : 'All questions answered')+'</h1>'+
      (fl ? '<p class="lead">'+fl+' marked to check.</p>' : '')+
      '<div class="qgrid">'+S.qs.map(function(x, k){ var a = S.ans[x.id] !== undefined, f = !!S.flags[x.id]; return '<button type="button" class="qg'+(a ? ' on' : '')+(f ? ' fl' : '')+'" data-go="'+k+'" aria-label="Question '+(k + 1)+(a ? ', answered' : ', not answered')+(f ? ', marked' : '')+'">'+(k + 1)+(f ? '<i aria-hidden="true"></i>' : '')+'</button>'; }).join('')+'</div>'+
      '<div class="qleg"><span><i class="on"></i>Answered</span><span><i></i>Not answered</span><span><i class="fl"></i>Marked</span></div></main>'+
      '<div class="pr-foot"><div class="in2"><button class="btn gold block" type="button" data-act="submit">Submit test '+ic('arrow')+'</button><button class="btn link block" type="button" data-act="resume" style="margin-top:4px">Keep working</button></div></div>';
    window.scrollTo(0, 0); $('.q-text', root).focus({ preventScroll:true }); tick(); M.enter(root, '.pr-top,.pr-main>*,.qg');
  }
  function select(k){
    var q = S.qs[S.i]; if(!q || S.busy) return;
    S.ans[q.id] = k; save(q);
    $$('.opt', root).forEach(function(b){ var on = +b.dataset.i === k; b.setAttribute('aria-checked', on ? 'true' : 'false'); if(on) M.pop($('.k', b), .4); });
    var seg = $$('.pr-bar i', root)[S.i]; if(seg) seg.classList.add('on');
  }
  function flag(){
    var q = S.qs[S.i]; if(!q) return; if(S.flags[q.id]) delete S.flags[q.id]; else S.flags[q.id] = true; save(q);
    var b = $('.flagb', root), on = !!S.flags[q.id]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); $('span', b).textContent = on ? 'Marked' : 'Mark to check';
    var seg = $$('.pr-bar i', root)[S.i]; if(seg) seg.classList.toggle('flag', on);
  }
  function goTo(k){ S.i = Math.max(0, Math.min(S.qs.length - 1, k)); renderQ(false); }
  function begin(){
    var b = $('[data-act="begin"]', root); if(b) b.textContent = 'Getting your test…';
    API.startTest(id).then(function(r){
      if(!alive) return;
      S.sid = r.sessionId; S.qs = r.questions; S.ans = r.answers || {}; S.flags = r.flags || {}; S.secs = r.secs; S.running = true;
      var first = 0; for(var k = 0; k < S.qs.length; k++){ if(S.ans[S.qs[k].id] === undefined){ first = k; break; } } S.i = first;
      if(r.resumed) toast('Welcome back. The clock kept running.');
      watch(true); startClock(r.remaining); renderQ(true);
    }).catch(function(e){ if(!alive) return; if(e && e.code === 'done') load(); else problem(e && e.code ? e.code : 'offline'); });
  }
  function send(auto){
    if(S.busy || !S.running) return; S.busy = true;
    var go_ = $('[data-act="submit"]', root); if(go_) go_.textContent = 'Sending…';
    flush().then(function(){ return API.submitTest(S.sid); }).then(function(r){ if(!alive) return; S.busy = false; if(auto) toast('Time is up. Your test was sent.'); finish(r.result); })
    .catch(function(e){ if(!alive) return; S.busy = false; if(e && e.code === 'closed'){ stop(); problem('closed'); return; } toast('We couldn’t send it. Check your internet and try again.'); if(go_) go_.innerHTML = 'Submit test '+ic('arrow'); setTimeout(function(){ if(alive && S.running && remaining() === 0) send(true); }, 2500); });
  }
  function confirmSubmit(){
    var un = S.qs.length - count();
    sheetUI({ title:'Submit your test?', html:'<p class="lead" style="margin-top:6px">'+(un ? '<b>'+un+(un === 1 ? ' question is' : ' questions are')+' not answered.</b> ' : '')+'You can&rsquo;t change answers after this.</p><div class="sh-act"><button class="btn gold block" type="button" id="sbGo">Submit</button></div>',
      onMount:function(sh, close){ $('#sbGo', sh).addEventListener('click', function(){ close(); send(false); }); } });
  }
  /* ---- deterrents + reporting (the server is what actually enforces the rules) ---- */
  var block = function(e){ if(S.running) e.preventDefault(); };
  var evs = ['contextmenu', 'copy', 'cut', 'paste', 'dragstart', 'selectstart'];
  var onBeforeUnload = function(e){ if(S.running){ e.preventDefault(); e.returnValue = ''; } };
  var report = function(type){ var n = Date.now(); if(!S.running || n - S.lastEv < 1200) return; S.lastEv = n; API.logTestEvent(S.sid, type).catch(function(){}); };
  var onVis = function(){ if(document.hidden){ report('hidden'); } else if(S.running && S.lastEv && Date.now() - S.lastEv < 600000){ toast('You left the test page. Your teacher can see this.'); } };
  var onBlur = function(){ report('blur'); };
  function watch(on){
    var f = on ? 'addEventListener' : 'removeEventListener';
    evs.forEach(function(ev){ el[f](ev, block); }); window[f]('beforeunload', onBeforeUnload); document[f]('visibilitychange', onVis); window[f]('blur', onBlur);
  }
  function stop(){ S.running = false; clearInterval(S.timer); watch(false); }
  function finish(res, late){
    stop(); ended = true; if(late) toast('Time is up. Your test was sent.');
    var pct = res.pct, full = res.correct === res.total && res.total > 0, verdict = full ? 'Full marks' : pct >= 80 ? 'Excellent' : pct >= 60 ? 'Good' : pct >= 40 ? 'Fair' : 'Needs more practice';
    var missed = res.review.filter(function(x){ return !x.correct; }), skipped = missed.filter(function(x){ return x.yours === null; }).length;
    root.className = 'pr'; document.body.classList.remove('in-test');
    root.innerHTML = '<div class="res"><section class="hero mz tz" aria-label="Your test result">'+ORBS+(full ? '<span class="mz-medal" aria-hidden="true">'+ic('medal')+'</span>' : '')+'<p class="eyebrow">Test complete</p><h1 class="mz-t" tabindex="-1">'+esc(title)+'</h1>'+
      '<div class="big num"><span class="cnt" data-to="'+res.correct+'">'+res.correct+'</span><small>/ '+res.total+'</small></div><span class="verdict">'+verdict+'</span>'+
      '<div class="mrow"><span>Your score</span><span class="num"><span class="cnt" data-to="'+pct+'">'+pct+'</span><small>%</small></span></div>'+
      '<div class="bar" role="img" aria-label="Score '+pct+' percent"><i style="width:'+pct+'%"></i></div></section>'+
      '<div class="facts"><div class="fact"><b>'+res.correct+'</b><span>Right</span></div><div class="fact"><b>'+(res.total - res.correct)+'</b><span>'+(skipped ? 'Missed · '+skipped+' skipped' : 'Missed')+'</span></div><div class="fact"><b>'+esc(mmss(res.secsUsed))+'</b><span>Time taken</span></div></div>'+
      (res.left ? '<p class="res-next">You left the test page '+res.left+(res.left === 1 ? ' time' : ' times')+'. Your teacher can see this.</p>' : '')+
      '<div class="sec-h"><h2>'+(missed.length ? 'Review' : 'Every question right')+'</h2></div>'+
      (missed.length ? '<div class="card">'+missed.map(function(x){
        return '<div class="rv"><span class="st n">'+ic('dash', '')+(x.yours === null ? 'No answer' : 'Missed')+'</span><b>'+esc(x.text)+'</b>'+
          '<span class="a '+(x.yours === null ? 'skip' : 'no')+'">Your answer: '+(x.yours === null ? 'none' : esc(x.yours))+'</span><span class="a">Right answer: '+esc(x.answer)+'</span><small>'+esc(x.why)+'</small></div>'; }).join('')+'</div>' : '')+
      '<div class="res-act"><a class="btn gold block" href="/practice/'+encodeURIComponent(id)+'">Practice this topic '+ic('arrow')+'</a><a class="btn ghost block" href="'+back+'">Back to tests</a></div></div>';
    $$('.rv .st svg', root).forEach(function(v){ v.style.width = '16px'; v.style.height = '16px'; v.style.strokeWidth = '3'; });
    window.scrollTo(0, 0); M.resultIn(root, { before:0, after:pct, confetti:pct >= 80 });
    if(full && M.ok) G.from($('.mz-medal', root), { scale:0, rotate:-25, delay:.25, duration:.8, ease:'back.out(2)', clearProps:'transform' });
  }
  function leave(){
    if(!S.running){ go(back); return; }
    sheetUI({ title:'Leave the test?', html:'<p class="lead" style="margin-top:6px">The clock keeps running.</p><div class="sh-act"><button class="btn bad-btn block" type="button" id="lvGo">Leave</button></div>',
      onMount:function(sh, close){ $('#lvGo', sh).addEventListener('click', function(){ close(); go(back); }); } });
  }
  function load(){
    loading();
    API.getTestInfo(id).then(function(info){ if(!alive) return; title = info.title; if(info.status === 'done' && info.result) finish(info.result); else intro(info); })
    .catch(function(e){ if(!alive) return; problem(e && e.code === 'missing' ? 'missing' : 'offline'); });
  }
  var onClick = function(e){
    var o = e.target.closest('.opt'); if(o){ select(+o.dataset.i); return; }
    var g = e.target.closest('[data-go]'); if(g){ goTo(+g.dataset.go); return; }
    var a = e.target.closest('[data-act]'); if(!a) return; var act = a.dataset.act;
    if(act === 'begin') begin(); else if(act === 'close') leave(); else if(act === 'exit') go(back); else if(act === 'reload') load();
    else if(act === 'next'){ if(S.i === S.qs.length - 1) renderGrid(); else goTo(S.i + 1); }
    else if(act === 'prev') goTo(S.i - 1); else if(act === 'flag') flag(); else if(act === 'grid') renderGrid();
    else if(act === 'resume') goTo(S.i); else if(act === 'submit') confirmSubmit();
  };
  var onKey = function(e){
    if(e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.scrim')) return;
    if(e.key === 'Escape'){ if(S.running) leave(); return; }
    if(!S.running || S.busy || ended || S.mode !== 'q') return;
    if(/^[1-4]$/.test(e.key)){ var q = S.qs[S.i]; if(q && +e.key <= q.options.length) select(+e.key - 1); return; }
    if(e.key === 'ArrowRight' || e.key === 'Enter'){ if(e.target.closest && e.target.closest('[data-act]') && e.key === 'Enter') return; e.preventDefault(); if(S.i === S.qs.length - 1) renderGrid(); else goTo(S.i + 1); }
    if(e.key === 'ArrowLeft'){ e.preventDefault(); goTo(S.i - 1); }
  };
  var tx = null;
  var onTS = function(e){ if(S.mode !== 'q' || !S.running || document.querySelector('.scrim') || e.touches.length !== 1) { tx = null; return; } tx = { x:e.touches[0].clientX, y:e.touches[0].clientY }; };
  var onTE = function(e){ if(!tx) return; var p = e.changedTouches[0], dx = p.clientX - tx.x, dy = p.clientY - tx.y; tx = null;
    if(S.mode !== 'q' || S.busy || Math.abs(dx) < 80 || Math.abs(dy) > 50) return;
    if(dx < 0){ if(S.i === S.qs.length - 1) renderGrid(); else goTo(S.i + 1); } else if(S.i > 0) goTo(S.i - 1); };
  document.body.classList.add('in-test');
  el.addEventListener('click', onClick); document.addEventListener('keydown', onKey); el.addEventListener('touchstart', onTS, { passive:true }); el.addEventListener('touchend', onTE, { passive:true }); load();
  return function(){ alive = false; stop(); document.body.classList.remove('in-test'); el.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); el.removeEventListener('touchstart', onTS); el.removeEventListener('touchend', onTE); };
}
function pageSoon(el, n){
  var T = { progress:['Progress','See how well you know each topic, your badges, and what to practice next.'], account:['Account','Your details, your code, and log in.'] };
  var t = n && T[n.key] || ['Page not found','We couldn&rsquo;t find that page.'];
  el.innerHTML = '<div class="card coming page"><span class="tile" aria-hidden="true">'+ic('spark')+'</span><p class="eyebrow">Coming soon</p><h1 class="h1" tabindex="-1" style="margin-top:6px">'+esc(t[0])+'</h1><p>'+t[1]+'</p><a class="btn blue" href="/">Back home</a></div>'; M.from($('.coming', el), { y:24, scale:.96, stagger:0 });
}

