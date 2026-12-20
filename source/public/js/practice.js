// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   10. TOPIC PAGE + PRACTICE
   ===================================================================== */
/* =====================================================================
   MASTERY  -  the server decides everything (see src/worker/routes/student.js); this screen only shows it.
   - A topic has two sets. Set 1 = the teacher's questions + the same number of extra questions that go deeper. Set 2 = a second version of each. The topic meter counts both: Set 1 done = 50%, both = 100%.
   - A question is fresh, missed or mastered. A round = every missed question + up to N fresh ones (N = what the teacher asked for).
   - A right answer masters the question for good. A wrong answer brings it back next round. The topic meter = mastered in both sets / questions in both sets.
   - A round has a timer (3 minutes per question). Time up = unanswered questions count as missed.
   ===================================================================== */
var LEVELS = [
  { min:1, name:'Level 1', hint:'You have begun.', icon:'spark' },
  { min:25, name:'Level 2', hint:'You know the basics.', icon:'book' },
  { min:50, name:'Level 3', hint:'Set 1 is done.', icon:'target' },
  { min:75, name:'Level 4', hint:'You know it well.', icon:'star' },
  { min:100, name:'Mastery', hint:'You know every part.', icon:'medal' }
];
function levelIdx(m){ var k = -1; LEVELS.forEach(function(l, i){ if(typeof m === 'number' && m >= l.min) k = i; }); return k; }
function levelName(m){ var k = levelIdx(m); return k < 0 ? (typeof m === 'number' ? 'Level 1' : 'Not started') : LEVELS[k].name; }
function topicBack(){ var b = flow.prevHash; return (b && b.indexOf('/practice/') < 0 && b.indexOf('/test/') < 0 && b.indexOf('/topic/') < 0 && b !== '/welcome' && b !== '/setup') ? b : '/'; }

M.topicIn = function(r){
  if(!M.ok) return;
  M.from($('.tp-top', r), { y:-14, stagger:0 });
  M.from($('.tp-hero', r), { y:24, scale:.96, delay:.08, duration:.7, stagger:0 });
  M.from($$('.tp-hero h1,.tp-hero .by,.tp-hero .lvl,.tp-hero .hrow', r), { y:14, delay:.3, stagger:.08 });
  M.from($$('.fact', r), { y:20, delay:.45, stagger:.08, ease:'back.out(1.6)' });
  M.from($$('.tst,.sec-h,.mt,.card.empty', r), { y:14, delay:.6, stagger:.06 });
  if(M.ok){ $$('.mt-fill', r).forEach(function(f, i){ G.fromTo(f, { scaleY:0 }, { scaleY:+f.dataset.f, duration:.8, delay:.9 + i * .2, ease:'power3.out' }); }); M.pulse($('.mt-n.now .mt-node', r)); }
  M.count(r); M.bars(r, .5);
  var h = $('.tp-hero', r); if(h) M.orbs(h);
};
M.qIn = function(r, first){
  if(!M.ok) return;
  if(first) M.from($('.pr-top', r), { y:-14, stagger:0 });
  M.from($('.q-top', r), { y:10, duration:.35, stagger:0 });
  M.from($('.q-text', r), { y:16, duration:.45, delay:.05, stagger:0 });
  M.from($$('.opt', r), { y:18, duration:.4, delay:.12, stagger:.07 });
  M.from($('.pr-foot', r), { y:40, duration:.45, delay:.15, stagger:0 });
  M.pop($('.fire', r), .6);
};
M.resultIn = function(r, o){
  if(!M.ok) return;
  M.from($('.res .hero', r), { y:26, scale:.95, duration:.7, stagger:0 });
  M.from($$('.res .hero .eyebrow,.res .hero .sub,.res .mrow,.res .lvup', r), { y:12, delay:.3, stagger:.08 });
  var i = $('.res .bar>i', r);
  if(i && o.before < o.after) G.fromTo(i, { scaleX:o.before / Math.max(o.after, 1) }, { scaleX:1, transformOrigin:'0 50%', duration:1.1, delay:.7, ease:'power3.out', clearProps:'transform' });
  var g = $('.gain', r); if(g) G.from(g, { scale:0, delay:1.2, duration:.6, ease:'back.out(2.5)', clearProps:'transform' });
  M.from($$('.rv,.res .sec-h', r), { y:14, delay:.8, stagger:.06 });
  M.from($$('.res-act>*', r), { y:16, delay:.9, stagger:.08 });
  M.count(r); var h = $('.res .hero', r); if(h) M.orbs(h);
  if(o.confetti) M.later(.5, function(){ M.confetti($('.res .big', r)); });
};

var practiceSet = '';
function fmtTime(ms){ var t = Math.round(ms / 1000), m = Math.floor(t / 60), x = t % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
/* the two sets of a topic. Each is half of the topic %; Set 2 asks the same facts in new words. */
function setsHtml(t){
  if(!t.ready || !t.sets) return '';
  function row(n, key){
    var s = t.sets[key]; if(!s.total) return '';
    var label = s.pct >= 100 ? 'Practice again' : s.mastered + s.missed > 0 ? 'Continue' : 'Start';
    var sub = s.pct >= 100 ? 'Full mastery · '+s.total+' questions' : 'Mastery '+s.mastered+' of '+s.total+(s.missed ? ' · '+s.missed+' to retry' : '');
    return '<div class="set-r"><div class="set-t"><b>Set '+n+'</b><span class="num">'+s.pct+'%</span></div><div class="bar" role="img" aria-label="Set '+n+' '+s.pct+' percent"><i style="width:'+s.pct+'%"></i></div>'+
      '<p class="set-s">'+sub+(s.ms ? ' · best time '+fmtTime(s.ms) : '')+'</p>'+
      '<button class="btn ghost sm" type="button" data-act="start" data-set="'+key+'">'+label+'</button></div>';
  }
  return '<section class="card sets" aria-label="Question sets">'+row(1, 'a')+row(2, 'b')+'</section>';
}
function noteCardHtml(t){
  if(!t.hasNote) return '';
  return '<a class="card note-card" href="/topic/'+encodeURIComponent(t.id)+'/note"><span class="tile" aria-hidden="true">'+ic('book')+'</span><span class="nc-t"><b>Study Note</b><small>Read it first, then practise.</small></span><span class="go">'+ic('chev')+'</span></a>';
}
function pageTopic(el, id){
  var alive = true, t = null, p = store.data.profile;
  function skel(){
    return '<div class="tp-top"><span class="sk" style="width:48px;height:48px;border-radius:50%"></span></div><div class="sk" style="height:300px;border-radius:28px;margin-top:16px"></div>'+
      '<div class="facts">'+[1,2,3].map(function(){ return '<span class="sk" style="height:78px;border-radius:20px"></span>'; }).join('')+'</div><div class="sk" style="width:40%;height:22px;margin:28px 0 12px"></div><div class="sk" style="height:220px;border-radius:18px"></div>';
  }
  function draw(){
    var m = t.mastery, started = typeof m === 'number', pct = started ? m : 0, k = levelIdx(m);
    var label = !started ? 'Start practice' : m >= 100 ? 'Practice again' : 'Keep practicing';
    el.innerHTML = '<div class="page"><div class="tp-top"><a class="icon-btn" href="'+topicBack()+'" aria-label="Go back">'+ic('back')+'</a><span class="chip w">Grade '+esc(p.grade)+' · '+esc(t.subjectName)+'</span></div>'+
      '<section class="hero tp-hero" aria-label="'+esc(t.title)+'">'+ORBS+'<p class="eyebrow">Your progress</p><h1 tabindex="-1">'+esc(t.title)+'</h1><p class="by">Teacher: '+esc(t.teacher)+' · '+t.count+' questions</p>'+
      '<div class="big num"><span class="cnt" data-to="'+pct+'">'+pct+'</span><small>%</small></div>'+
      '<div class="bar" role="img" aria-label="Your mastery '+pct+' percent"><i style="width:'+pct+'%"></i></div>'+
      '<span class="lvl">'+esc(levelName(m))+'</span><p class="by" style="margin-top:10px">'+(started ? 'Mastery · ' + (t.sets.a.mastered + (t.sets.b ? t.sets.b.mastered : 0)) + ' of ' + (t.sets.a.total + (t.sets.b ? t.sets.b.total : 0)) + ' questions' : '')+'</p>'+
      (t.ready ? '<div class="hrow"><button class="btn gold block" data-act="start">'+label+' '+ic('arrow')+'</button></div>' : '<p class="by" style="margin-top:18px">Your teacher is still getting the questions ready.</p>')+'</section>'+
      noteCardHtml(t)+'<div class="facts"><div class="fact"><b>'+t.perRound+'</b><span>New per round</span></div><div class="fact"><b>'+(t.bestStreak || 0)+'</b><span>Best streak</span></div><div class="fact"><b><span class="cnt" data-to="'+t.sessions+'">'+t.sessions+'</span></b><span>Rounds done</span></div></div>'+
      (t.ready ? '' : '<div class="card empty" style="margin-top:14px"><span class="tile" aria-hidden="true">'+ic('file')+'</span><h2 class="h1" style="font-size:20px">Questions are on the way</h2><p>Check back soon. Your teacher is still adding them.</p></div>')+
      setsHtml(t)+meterHtml(m)+'</div>';
    var h = $('.tp-hero h1', el); if(h) h.focus({ preventScroll:true });
    M.topicIn(el);
  }
  function load(){
    el.innerHTML = skel();
    API.getTopic(id).then(function(x){ if(!alive) return; t = x; draw(); }).catch(function(e){
      if(!alive) return;
      var gone = e && e.code === 'missing';
      el.innerHTML = '<div class="card empty" style="margin-top:40px"><span class="tile" aria-hidden="true">'+ic(gone ? 'info' : 'wifi')+'</span><h1 class="h1" style="font-size:22px">'+(gone ? 'This topic isn&rsquo;t here any more' : 'We couldn&rsquo;t load this topic')+'</h1><p>'+(gone ? 'Your teacher may have taken it down.' : 'Check your internet and try again.')+'</p><div style="height:16px"></div>'+(gone ? '' : '<button class="btn blue" data-act="reload">Try again</button> ')+'<a class="btn link" href="/">Back home</a></div>';
    });
  }
  var onClick = function(e){
    if(e.target.closest('[data-act="howmeter"]')){ howMeterSheet(); return; }
    var st = e.target.closest('[data-act="start"]'); if(st){ practiceSet = st.dataset.set || ''; go('/practice/'+encodeURIComponent(id)); return; }
    if(e.target.closest('[data-act="reload"]')){ load(); }
  };
  el.addEventListener('click', onClick); load();
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}

function pagePractice(el, id){
  var alive = true, S = { qs:null, i:0, sel:null, checked:false, busy:false, results:[], streak:0, maxStreak:0, title:'', set:'a', due:0, over:false, ended:false, carried:0, fresh:0 }, LET = 'ABCD', modal = null, tick = null;
  el.innerHTML = '<div class="pr" id="pr"></div>';
  var root = $('#pr', el);
  var N = function(){ return S.qs.length; };
  function stopTick(){ if(tick){ clearInterval(tick); tick = null; } }
  function left(){ return Math.max(0, S.due - Date.now()); }
  function timerHtml(){ return '<span class="pr-time" id="prTime" role="timer" aria-label="Time left">'+ic('clock')+'<b>'+fmtTime(left())+'</b></span>'; }
  function paintTime(){
    var t = $('#prTime', root); if(!t) return; var ms = left();
    $('b', t).textContent = fmtTime(ms); t.classList.toggle('low', ms <= 60000);
  }
  function runTick(){
    stopTick();
    tick = setInterval(function(){ if(!alive){ stopTick(); return; } paintTime(); if(left() <= 0 && !S.over){ stopTick(); timeUp(); } }, 500);
  }
  function topBar(extra){
    return '<header class="pr-top"><button class="icon-btn" type="button" data-act="close" aria-label="Leave practice">'+ic('x')+'</button>'+extra+'</header>';
  }
  function loading(){
    root.innerHTML = topBar('<div class="pr-bar" aria-hidden="true">'+[1,2,3,4,5].map(function(){ return '<i></i>'; }).join('')+'</div>')+
      '<main class="pr-main" aria-busy="true" aria-label="Getting your questions"><span class="sk" style="width:90px;height:14px"></span><span class="sk" style="width:92%;height:26px;margin-top:14px"></span><span class="sk" style="width:64%;height:26px;margin-top:8px"></span>'+
      [1,2,3,4].map(function(){ return '<span class="sk" style="height:62px;border-radius:18px;margin-top:10px"></span>'; }).join('').replace('margin-top:10px','margin-top:26px')+'</main>';
  }
  function problem(kind){
    var notReady = kind === 'notready';
    root.innerHTML = topBar('')+'<main class="pr-main"><div class="card empty" style="margin-top:30px"><span class="tile" aria-hidden="true">'+ic(notReady ? 'file' : 'wifi')+'</span><h1 class="h1" style="font-size:22px">'+(notReady ? 'Questions are on the way' : 'We couldn&rsquo;t load your questions')+'</h1><p>'+(notReady ? 'Your teacher is still adding them. Check back soon.' : 'Check your internet and try again.')+'</p><div style="height:16px"></div>'+(notReady ? '' : '<button class="btn blue" data-act="reload">Try again</button> ')+'<a class="btn link" href="/topic/'+encodeURIComponent(id)+'">Back to topic</a></div></main>';
    M.enter(root, '.pr-top,.card');
  }
  function allDone(r){
    var set = r.set === 'b' ? 'Set 2' : 'Set 1';
    root.innerHTML = topBar('')+'<main class="pr-main"><div class="card empty" style="margin-top:30px"><span class="tile" aria-hidden="true">'+ic('medal')+'</span><h1 class="h1" style="font-size:22px">'+set+' is complete</h1><p>You have mastered every question in this set.</p><div style="height:16px"></div><a class="btn gold" href="/topic/'+encodeURIComponent(id)+'">Back to topic</a></div></main>';
    M.enter(root, '.pr-top,.card');
  }
  function renderQ(first){
    var q = S.qs[S.i], n = N();
    var segs = S.qs.map(function(x, k){ return '<i class="'+(k < S.i ? 'on' : '')+'"><b></b></i>'; }).join('');
    root.innerHTML = topBar('<div class="pr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="'+n+'" aria-valuenow="'+S.i+'" aria-label="Question '+(S.i + 1)+' of '+n+'">'+segs+'</div><span class="pr-count">'+(S.i + 1)+'/'+n+'</span>'+timerHtml())+
      '<main class="pr-main"><div class="q-top"><p class="eyebrow">Question '+(S.i + 1)+'</p>'+'<span id="fireBox">'+fireHtml(S.streak)+'</span></div>'+
      '<h1 class="q-text" tabindex="-1">'+esc(q.text)+'</h1>'+
      '<div class="opts" role="radiogroup" aria-label="Choose an answer">'+q.options.map(function(o, k){ return '<button type="button" class="opt" role="radio" aria-checked="false" data-i="'+k+'"><span class="k">'+LET[k]+'</span><span>'+esc(o)+'</span></button>'; }).join('')+'</div></main>'+
      '<div class="pr-foot" id="foot"><div class="in2"><button class="btn gold block is-off" type="button" data-act="check" aria-disabled="true">Check</button></div></div>';
    S.sel = null; S.checked = false; S.busy = false; window.scrollTo(0, 0); paintTime();
    $('.q-text', root).focus({ preventScroll:true });
    M.qIn(root, first);
  }
  function select(k){
    if(S.checked || S.busy || S.over) return;
    S.sel = k;
    $$('.opt', root).forEach(function(b){ var on = +b.dataset.i === k; b.setAttribute('aria-checked', on ? 'true' : 'false'); if(on) M.pop($('.k', b), .4); });
    var c = $('[data-act="check"]', root); c.classList.remove('is-off'); c.setAttribute('aria-disabled', 'false');
  }
  function check(){
    if(S.checked || S.busy || S.over) return;
    var c = $('[data-act="check"]', root);
    if(S.sel === null){ M.shake(c); return; }
    var q = S.qs[S.i]; S.busy = true; c.textContent = 'Checking…';
    API.checkAnswer(q.id, S.sel).then(function(r){
      if(!alive || S.over) return;
      S.busy = false; S.checked = true;
      S.results.push({ q:q, sel:S.sel, correct:r.correct, answer:r.answer, why:r.why }); if(typeof r.bestStreak === 'number') store.data.bestStreak = Math.max(store.data.bestStreak || 0, r.bestStreak);
      S.streak = typeof r.streak === 'number' ? r.streak : (r.correct ? S.streak + 1 : 0); S.maxStreak = Math.max(S.maxStreak, S.streak);
      var fb = $('#fireBox', root); if(fb){ fb.innerHTML = fireHtml(S.streak); if(S.streak >= 2) M.pop($('.fire', fb), .6); }
      var last = S.i === N() - 1;
      $$('.opt', root).forEach(function(b){
        var k = +b.dataset.i; b.disabled = true; b.setAttribute('aria-checked', k === S.sel ? 'true' : 'false');
        if(k === r.answer){ b.classList.add('ok'); b.insertAdjacentHTML('beforeend', '<span class="lab">'+(r.correct ? 'Correct' : 'Answer')+'</span>'); if(r.correct) M.pop(b, .6); } else if(k === S.sel){ b.classList.add('mine'); b.insertAdjacentHTML('beforeend', '<span class="lab">Your pick</span>'); } else b.classList.add('dim');
      });
      var seg = $$('.pr-bar i', root)[S.i]; if(seg){ seg.classList.add('on'); if(M.ok) G.from($('b', seg), { scaleX:0, transformOrigin:'0 50%', duration:.5, ease:'power3.out', clearProps:'transform' }); }
      var foot = $('#foot', root), nextLabel = last ? 'See my result' : 'Continue';
      if(r.correct){
        foot.className = 'pr-foot good';
        foot.innerHTML = '<div class="in2"><div class="fb"><span class="ic" aria-hidden="true">'+ic('check')+'</span><div><b>Correct.</b><p>'+esc(r.why)+'</p></div></div>'+
          '<button class="btn ok-btn block" type="button" data-act="next">'+nextLabel+'</button></div>';
        foot.setAttribute('role', 'status');
        M.from($$('.pr-foot .fb,.pr-foot .btn', root), { y:26, duration:.4, stagger:.06 });
      } else {
        /* a miss is a learning moment, not an alarm: calm gold, the answer and the reason first, no red, no shake, no buzz */
        var learn = document.createElement('section'); learn.className = 'learn-card'; learn.setAttribute('aria-live', 'polite');
        learn.innerHTML = '<div class="lh"><span class="ic" aria-hidden="true">'+ic('check')+'</span><div class="ex"><p>'+esc(String(r.why).replace(/^Not quite\.\s*/, ''))+'</p></div></div>';
        $('.pr-main', root).appendChild(learn);
        foot.className = 'pr-foot learn'; foot.removeAttribute('role');
        foot.innerHTML = '<div class="in2"><p class="fbl">'+ic('book')+'<span>This question will come back in your next round.</span></p>'+
          '<button class="btn blue block" type="button" data-act="next">'+nextLabel+'</button></div>';
        M.from(learn, { y:22, duration:.45, stagger:0 }); M.from($$('.pr-foot .fbl,.pr-foot .btn', root), { y:26, duration:.4, stagger:.06 });
        setTimeout(function(){ if(alive && learn.isConnected) learn.scrollIntoView({ block:'nearest', behavior:'smooth' }); }, 120);
      }
      $('[data-act="next"]', root).focus({ preventScroll:true });
    }).catch(function(e){
      if(!alive) return; S.busy = false;
      if(e && e.code === 'time_up'){ timeUp(); return; }
      c.textContent = 'Check'; toast('We couldn’t check that. Check your internet and try again.');
    });
  }
  function next(){
    if(!S.checked || S.busy || S.over) return;
    if(S.i < N() - 1){ S.i++; renderQ(false); return; }
    finishRound(false);
  }
  function timeUp(){
    if(S.over) return; S.over = true; stopTick(); closeModal(true);
    root.innerHTML = topBar('')+'<main class="pr-main"><div class="card empty" style="margin-top:30px"><span class="tile" aria-hidden="true">'+ic('clock')+'</span><h1 class="h1" style="font-size:22px">Time is up</h1><p>Adding up your round…</p></div></main>';
    finishRound(true);
  }
  function finishRound(over){
    S.over = true; stopTick(); S.busy = true;
    var b = $('[data-act="next"]', root); if(b) b.textContent = 'Saving…';
    API.finishPractice(id, S.qs[0].id, over).then(function(r){
      if(!alive) return;
      homeCache = null; subjCache = {}; S.busy = false; S.ended = true; result(r);
    }).catch(function(){ if(!alive) return; S.busy = false; if(b) b.textContent = 'See my result'; toast('We couldn’t save your round. Check your internet and try again.'); S.over = false; if(!over && S.qs) S.checked = true; });
  }
  /* a flame with the number of right answers in a row, from two. It burns: the flame flickers, the glow breathes, two sparks rise. */
  function fireHtml(n){
    if(n < 2) return '';
    return '<span class="fire'+(n >= 5 ? ' hot' : '')+'" role="img" aria-label="'+n+' right answers in a row"><svg viewBox="5.5 0.5 13 21.5" preserveAspectRatio="none" aria-hidden="true"><path class="f1" d="M12.6 1.5c.5 3.1-1 4.9-2.6 6.8C8.5 10.1 7 12 7 14.8 7 18.200 9.200 21 12 21s5-2.800 5-6.200c0-2-.8-3.600-1.900-4.800-.2 1.200-.8 2-1.700 2.400.7-3.900-.1-7.700-.8-10.900z"/><path class="f2" d="M12 21c-1.700 0-3-1.400-3-3.200 0-1.500 1-2.500 1.800-3.500.4-.5.800-1 1-1.700.9.900 3.200 2.600 3.200 5.200C15 19.600 13.700 21 12 21z"/><circle class="sp s1" cx="9" cy="6" r=".9"/><circle class="sp s2" cx="15.500" cy="7" r=".7"/></svg><b>'+n+'</b></span>';
  }
  /* the card shown once, when a student's meter reaches 100% */
  function masteryDone(r){
    root.innerHTML = '<div class="res"><section class="hero mz" aria-label="Mastery reached">'+ORBS+'<span class="mz-medal" aria-hidden="true">'+ic('medal')+'</span><p class="eyebrow">Mastery reached</p><h1 class="mz-t" tabindex="-1">'+esc(S.title)+'</h1>'+
      '<div class="mrow"><span>Topic</span><span class="num"><span class="cnt" data-from="'+r.topicBefore+'" data-to="100">100</span><small>%</small></span></div>'+
      '<div class="bar" role="img" aria-label="Mastery 100 percent"><i style="width:100%"></i></div></section>'+
      '<div class="facts"><div class="fact"><b>'+r.correct+'/'+r.total+'</b><span>This round</span></div><div class="fact"><b>'+S.maxStreak+'</b><span>Streak this round</span></div><div class="fact"><b>'+(r.bestStreak || 0)+'</b><span>Best streak</span></div></div>'+
      '<div class="res-act" id="mzAct"><a class="btn gold block" href="/topic/'+encodeURIComponent(id)+'">Back to topic '+ic('arrow')+'</a></div></div>';
    window.scrollTo(0, 0); var h = $('.mz-t', root); if(h) h.focus({ preventScroll:true });
    M.resultIn(root, { before:r.topicBefore, after:100, confetti:true });
    if(M.ok) G.from($('.mz-medal', root), { scale:0, rotate:-25, delay:.25, duration:.8, ease:'back.out(2)', clearProps:'transform' });
    API.getTopic(id).then(function(t){ var a = $('#mzAct', root); if(!alive || !a || !t.testReady || t.test) return; a.innerHTML = '<a class="btn gold block" href="/test/'+encodeURIComponent(id)+'">Take the test '+ic('arrow')+'</a><a class="btn ghost block" href="/topic/'+encodeURIComponent(id)+'">Back to topic</a>'; }).catch(function(){});
  }
  function result(r){
    var c = r.correct, n = r.total, set = r.set === 'b' ? 'Set 2' : 'Set 1', topicRound = r.set !== 'b';
    var tb = r.topicBefore, ta = r.topicAfter, lead = r.timeUp ? 'Time is up.' : ta >= 100 ? 'Full mastery.' : r.after >= 100 ? set + ' complete. Well done!' : c === n ? 'A perfect round!' : c >= n - 1 ? 'Almost perfect.' : c >= Math.ceil(n / 2) ? 'Good work.' : 'Keep going.';
    var msg = lead + ' You answered ' + c + ' of ' + n + ' correctly.' + (r.timeUp && r.answered < n ? ' The ' + (n - r.answered) + ' you did not reach will come back in your next round.' : '') + ' ' + set + ' mastery: ' + r.mastered + ' of ' + r.setTotal + '.';
    if(ta >= 100 && tb < 100 && !r.timeUp){ masteryDone(r); return; }
    var gain = ta - tb, kb = levelIdx(tb), ka = levelIdx(ta), missed = S.results.filter(function(x){ return !x.correct; });
    var timeRow = r.full ? '<div class="fact"><b>'+fmtTime(r.ms)+'</b><span>'+(r.newBest ? 'New best time!' : 'This round')+'</span></div>' : '<div class="fact"><b>'+(r.bestMs ? fmtTime(r.bestMs) : '–')+'</b><span>Best time</span></div>';
    var nextLine = r.left ? '<p class="res-next">Next round: <b>'+r.left+' '+(r.left === 1 ? 'question' : 'questions')+'</b>'+(r.missed ? ', including <b>'+r.missed+'</b> to try again' : '')+'.</p>' : '<p class="res-next">'+set+' is at full mastery.</p>';
    root.innerHTML = '<div class="res"><section class="hero" aria-label="Your result">'+ORBS+'<p class="eyebrow">Round complete · '+esc(S.title)+'</p>'+
      '<div class="big num"><span class="cnt" data-to="'+c+'">'+c+'</span><small>/ '+n+'</small></div><p class="sub">'+msg+'</p>'+
      '<div class="mrow"><span>Topic</span><span style="display:flex;align-items:center;gap:10px">'+(gain > 0 ? '<span class="gain">+'+gain+'%</span>' : '')+'<span class="num"><span class="cnt" data-from="'+tb+'" data-to="'+ta+'">'+ta+'</span><small>%</small></span></span></div>'+
      '<div class="bar" role="img" aria-label="Your mastery is now '+ta+' percent"><i style="width:'+ta+'%"></i></div>'+
      (ka > kb ? '<p class="lvup">You reached <b>'+esc(LEVELS[ka].name)+'</b>.</p>' : '')+'</section>'+
      '<div class="facts">'+timeRow+'<div class="fact"><b>'+S.maxStreak+'</b><span>Streak this round</span></div><div class="fact"><b>'+(r.bestStreak || 0)+'</b><span>Best streak</span></div></div>'+nextLine+
      (missed.length ? '<div class="sec-h"><h2>Worth another look</h2></div><div class="card">'+missed.map(function(x){ return '<div class="rv"><b>'+esc(x.q.text)+'</b><span class="a">'+esc(x.q.options[x.answer])+'</span><small>'+esc(x.why)+'</small></div>'; }).join('')+'</div>' : '')+
      '<div class="res-act">'+(r.left ? '<button class="btn gold block" type="button" data-act="again">Next round '+ic('arrow')+'</button>' : '')+'<a class="btn ghost block" href="/topic/'+encodeURIComponent(id)+'">Back to topic</a></div></div>';
    window.scrollTo(0, 0); var h = $('.res .hero', root); if(h) h.setAttribute('tabindex', '-1');
    M.resultIn(root, { before:tb, after:ta, confetti:c >= n - 1 && !r.timeUp });
  }
  function leave(){
    if(S.ended || !S.results.length){ go('/topic/'+encodeURIComponent(id)); return; }
    if(modal) return;
    var wrap = document.createElement('div'); wrap.className = 'scrim';
    wrap.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="lv-t"><div class="grab" aria-hidden="true"></div><h2 id="lv-t" class="h1" style="font-size:22px">Leave this round?</h2><p class="lead">Your answers are saved.</p><div class="sh-act"><button class="btn gold block" type="button" data-lv="leave">Leave</button><button class="btn link" type="button" data-lv="stay">Cancel</button></div></div>';
    document.body.appendChild(wrap); modal = wrap; var sheet = wrap.firstChild; M.sheetIn(wrap, sheet);
    $('[data-lv="stay"]', wrap).focus();
    wrap.addEventListener('click', function(e){
      var b = e.target.closest('[data-lv]'); if(!b && e.target !== wrap) return;
      if(b && b.dataset.lv === 'leave'){ closeModal(true); homeCache = null; subjCache = {}; go('/topic/'+encodeURIComponent(id)); } else closeModal();
    });
  }
  function closeModal(now){ if(!modal) return; var w = modal; modal = null; if(now) w.remove(); else M.sheetOut(w, w.firstChild, function(){ w.remove(); }); }
  var onClick = function(e){
    var o = e.target.closest('.opt'); if(o){ select(+o.dataset.i); return; }
    var a = e.target.closest('[data-act]'); if(!a) return;
    var act = a.dataset.act;
    if(act === 'check') check(); else if(act === 'next') next(); else if(act === 'close') leave();
    else if(act === 'again'){ practiceSet = S.set; start(); } else if(act === 'reload') start();
  };
  var onKey = function(e){
    if(e.metaKey || e.ctrlKey || e.altKey) return;
    if(e.key === 'Escape'){ if(modal) closeModal(); else if(S.qs && !S.over) leave(); return; }
    if(modal || !S.qs || S.over || $('.res', root)) return;
    if(/^[1-4]$/.test(e.key) && !S.checked){ if(+e.key <= S.qs[S.i].options.length) select(+e.key - 1); return; }
    if(e.key === 'Enter'){ if(e.target.closest && e.target.closest('[data-act]')) return; e.preventDefault(); if(S.checked) next(); else check(); }
  };
  function start(){
    stopTick(); loading();
    var want = practiceSet; practiceSet = '';
    API.getPractice(id, want).then(function(r){
      if(!alive) return;
      if(r.done){ allDone(r); return; }
      S = { qs:r.questions, i:0, sel:null, checked:false, busy:false, results:[], streak:0, maxStreak:0, title:r.topic.title, set:r.set, due:Date.now() + Math.max(0, r.due - r.now), over:false, ended:false, carried:r.carried, fresh:r.fresh };
      renderQ(true); runTick();
    }).catch(function(e){ if(!alive) return; problem(e && e.code === 'notready' ? 'notready' : 'offline'); });
  }
  el.addEventListener('click', onClick); document.addEventListener('keydown', onKey); start();
  return function(){ alive = false; stopTick(); el.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); closeModal(true); };
}
