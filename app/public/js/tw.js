'use strict';
/* =====================================================================
   TIBEB WORKING PAGE (from the owner's design) + the floating pill.
   Shown while a lesson is being made. Everything on it comes from the real lesson job
   (l.job.steps[key] = { state, done, total, note }, l.job.concepts, l.questions), nothing is made up.
   Wording rule: it says "Tibeb", never "AI".
   ===================================================================== */
var TW_MARK = '/img/tw-mark.png';
var TW_W = { upload:4, read:8, concepts:8, write:28, check:14, extras:16, twins:18, hints:10 };
var TW_TXT = {   /* [while working, when finished] */
  upload:   ['Receiving your file', 'Received your file'],
  read:     ['Reading your lesson', 'Read your lesson'],
  concepts: ['Finding the key ideas', 'Found the key ideas'],
  write:    ['Writing the questions', 'Wrote the questions'],
  check:    ['Checking each question against your file', 'Checked every question'],
  extras:   ['Writing deeper questions on the same ideas', 'Wrote deeper questions'],
  twins:    ['Writing a second version of each question', 'Wrote second versions'],
  hints:    ['Writing hints for wrong answers', 'Wrote hints for wrong answers']
};
function twWords(l, k, finished){
  var T = TW_TXT[k][finished ? 1 : 0];
  if(l.job && l.job.images){
    if(k === 'upload') return finished ? 'Received your photos' : 'Receiving your photos';
    if(k === 'read') return finished ? 'Read your photos' : 'Reading your photos';
    if(k === 'check') return finished ? 'Checked every question' : 'Checking each question against your lesson';
  }
  return T;
}
function twJob(l){ return l.job || newJob(); }
function twPct(l){
  var J = twJob(l), tot = 0, got = 0;
  JOB_STEPS.forEach(function(x){ var w = x[0] === 'read' && J.images ? 24 : (TW_W[x[0]] || 5), st = jobStep(J, x[0]); tot += w; got += st.state === 'done' ? w : st.state === 'run' ? (st.total ? w * st.done / st.total : w * .15) : 0; });
  return l.status !== 'generating' ? 100 : Math.min(99, Math.round(got / tot * 100));
}
/* the step that is running now (or the next one waiting) */
function twNow(l){
  var J = twJob(l), idx = -1;
  JOB_STEPS.forEach(function(x, i){ if(idx < 0 && jobStep(J, x[0]).state === 'run') idx = i; });
  if(idx < 0) JOB_STEPS.forEach(function(x, i){ if(idx < 0 && jobStep(J, x[0]).state !== 'done') idx = i; });
  return idx < 0 ? JOB_STEPS.length - 1 : idx;
}
function twClock(l, end){
  var s = Math.max(0, Math.round(((end || Date.now()) - (l.startedAt || l.createdAt || Date.now())) / 1000));
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
}
function twTitle(n){ return String(n || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/^./, function(c){ return c.toUpperCase(); }); }
var twCut = function(t, n){ t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
/* what a finished step says in the list */
function twNote(l, k){
  var J = twJob(l), st = jobStep(J, k), n = (l.questions || []).length, c = (J.concepts || []).length;
  switch(k){
    case 'upload': return J.images ? J.images + (J.images === 1 ? ' photo' : ' photos') : fmtSize(l.file.size);
    case 'read': return st.note || '';
    case 'concepts': return c ? c + (c === 1 ? ' idea' : ' ideas') : '';
    case 'write': return n + (n === 1 ? ' question' : ' questions');
    case 'check': return st.note || '';
    default: return st.total ? st.total + (st.total === 1 ? ' question' : ' questions') : '';
  }
}
/* the one live line under the running step: always something real */
function twLive(l, k){
  var J = twJob(l), st = jobStep(J, k), qs = l.questions || [], n = st.total || 0, d = Math.min(st.done || 0, n || st.done || 0), i = Math.max(0, Math.min(qs.length - 1, d));
  var q = qs[i] || qs[qs.length - 1] || {}, cn = J.concepts || [];
  switch(k){
    case 'upload': return { c:'', t:J.images ? 'Receiving your photos…' : 'Receiving ' + l.file.name + '…' };
    case 'read': return { c:J.images && n ? 'Photo ' + Math.min(n, d + 1) + ' of ' + n : '', t:J.images ? 'Reading the text in your photos…' : 'Reading the text, tables and headings…' };
    case 'concepts': return { c:cn.length ? cn.length + ' found' : '', t:cn.length ? 'Found “' + twCut(cn[cn.length - 1].name, 70) + '”' : 'Looking for what students must know…' };
    case 'write': return { c:'Question ' + Math.min(qs.length + (qs.length < (l.count || 0) ? 1 : 0), l.count || qs.length) + ' of ' + (l.count || qs.length), t:qs.length ? twCut(qs[qs.length - 1].text, 160) : 'Choosing what to ask first…' };
    case 'check': return { c:n ? d + ' of ' + n + ' checked' : '', t:q.quote ? '“' + twCut(q.quote, 160) + '”' : 'Matching each question to a sentence in your file…' };
    case 'extras': return { c:n ? d + ' of ' + n + ' done' : '', t:q.concept ? 'A deeper one on “' + twCut(q.concept, 70) + '”' : 'Looking for a deeper angle on each idea…' };
    case 'twins': return { c:n ? d + ' of ' + n + ' done' : '', t:q.text ? 'Another way to ask: ' + twCut(String(q.text).replace(/\?$/, ''), 140) + '…' : 'Writing a second version of each question…' };
    default: return { c:n ? d + ' of ' + n + ' done' : '', t:'Explaining why each wrong answer is wrong…' };
  }
}
/* ---------- the page ---------- */
function twHtml(l, who){
  return '<section id="twChat" aria-live="polite"><div class="tw-msg tw-on" id="twMsg1"><div class="tw-head"><span class="tw-av" aria-hidden="true"><img src="'+TW_MARK+'" alt=""></span><span class="tw-who">Tibeb<span class="tw-live"><i></i>working</span></span></div><div class="tw-body">'+
    '<p class="tw-say" id="twSay1"></p>'+
    '<div class="tw-card" id="twCard" hidden><button type="button" class="tw-sum" id="twSum" aria-expanded="false" aria-controls="twList" hidden><span class="n" id="twN">0</span><span id="twSumT">Completed steps</span>'+ic('chev')+'</button><ul class="tw-list" id="twList" hidden></ul>'+
    '<div class="tw-run" id="twRun"><div><div class="tw-in"><div class="top"><span class="tw-spin" aria-hidden="true">'+ic('check')+'</span><span class="tt"><b></b><small></small></span></div><i class="jbar tw-sheen"><u style="width:0"></u></i><button type="button" class="tw-tick" id="twTick" data-tw="tick" aria-label="Read the whole line"></button></div></div></div></div>'+
    '<div class="tw-ideas" id="twIdeas" hidden></div><div class="tw-foot" id="twFoot"><i class="jbar"><u style="width:0"></u></i><span id="twFootT"></span></div><div id="twEnd"></div></div></div><p class="sr" id="twSr" aria-live="polite"></p></section>';
}
var TW_SAID = {};
function twSaid(id){ try { return TW_SAID[id] || sessionStorage.getItem('tibeb.tw.said.' + id) === '1'; } catch(e){ return !!TW_SAID[id]; } }
function twSetSaid(id){ TW_SAID[id] = true; try { sessionStorage.setItem('tibeb.tw.said.' + id, '1'); } catch(e){} }
function twHello(l, who){
  var photos = l.job && l.job.images, n = l.count || (l.questions || []).length;
  return 'Hi ' + who + ' 👋 I’m starting on “' + twCut(l.title || twTitle(l.file.name), 60) + '” now. I’ll read ' + (photos ? 'your photos' : 'it') + ', write ' + n + ' questions and check each one against your ' + (photos ? 'photos' : 'file') + '. You can leave this page, I’ll keep going.';
}
function twType(el, text, then){
  if(!M.ok){ el.textContent = text; then(); return; }
  el.classList.add('typing'); var i = 0;
  (function step(){ if(!el.isConnected) return; i += 2; el.textContent = text.slice(0, i); if(i < text.length) setTimeout(step, 14); else { el.classList.remove('typing'); then(); } })();
}
/* draw the page into root (the lesson view). It keeps itself up to date through twPaint. */
function twMount(root, l, who){
  var st = root.__tw = { shown:-1, doneN:-1, ideasN:-1, tickT:'', cur:-1, open:false, ready:false };
  var box = root.querySelector('#twHost'); if(!box) return;
  box.innerHTML = twHtml(l, who);
  var say = root.querySelector('#twSay1'), text = twHello(l, who);
  if(twSaid(l.id)){ say.textContent = text; st.ready = true; root.querySelector('#twCard').hidden = false; twPaint(root, l); }
  else twType(say, text, function(){ twSetSaid(l.id); st.ready = true; var c = root.querySelector('#twCard'); if(c) c.hidden = false; if(root.__tl) twPaint(root, root.__tl); });
  root.__tl = l;
}
function twPaint(root, l){
  var st = root.__tw; root.__tl = l; if(!st || !st.ready || !root.querySelector('#twCard')) return;
  var J = twJob(l), q = function(s){ return root.querySelector(s); }, now = twNow(l), key = JOB_STEPS[now][0];
  var finished = JOB_STEPS.filter(function(x){ return jobStep(J, x[0]).state === 'done'; });
  /* finished steps fold into one line */
  var sum = q('#twSum'), n = finished.length;
  if(n !== st.doneN){
    sum.hidden = !n; q('#twList').hidden = !st.open || !n; q('#twN').textContent = n; q('#twSumT').textContent = 'Completed ' + n + (n === 1 ? ' step' : ' steps');
    var b = q('#twN'); if(st.doneN >= 0){ b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    q('#twList').innerHTML = finished.map(function(x){ var note = twNote(l, x[0]); return '<li><span aria-hidden="true">'+ic('check')+'</span><div><b>'+twWords(l, x[0], true)+'</b>'+(note ? '<small>'+esc(note)+'</small>' : '')+'</div></li>'; }).join('');
    st.doneN = n;
  }
  /* the step that is running */
  var run = q('#twRun'), allDone = l.status !== 'generating' || n === JOB_STEPS.length;
  run.hidden = allDone;
  if(!allDone){
    var s = jobStep(J, key), lv = twLive(l, key);
    if(st.cur !== now){ st.cur = now; var inn = run.querySelector('.tw-in'); inn.style.animation = 'none'; void inn.offsetWidth; inn.style.animation = 'in .35s var(--ease)'; }
    run.querySelector('.tt b').textContent = twWords(l, key, false);
    run.querySelector('.tt small').textContent = 'Step ' + (now + 1) + ' of ' + JOB_STEPS.length + (lv.c ? ' · ' + lv.c : '');
    run.querySelector('.jbar u').style.width = (s.total ? Math.round(s.done / s.total * 100) : (s.state === 'run' ? 15 : 0)) + '%';
    var tk = q('#twTick'); if(st.tickT !== lv.t){ st.tickT = lv.t; tk.textContent = lv.t; tk.classList.remove('open'); tk.style.animation = 'none'; void tk.offsetWidth; tk.style.animation = ''; }
    var sr = q('#twSr'); if(sr && st.sr !== key){ st.sr = key; sr.textContent = twWords(l, key, false); }
  }
  /* key ideas, once they are found */
  var cn = (jobStep(J, 'concepts').state === 'done' ? (J.concepts || []) : []), ib = q('#twIdeas');
  if(cn.length !== st.ideasN){ st.ideasN = cn.length; ib.hidden = !cn.length; ib.innerHTML = cn.length ? '<small>Key ideas I found</small>' + cn.slice(0, 6).map(function(c){ return '<span>'+esc(twCut(c.name, 26))+'</span>'; }).join('') + (cn.length > 6 ? '<span class="more">+' + (cn.length - 6) + ' more</span>' : '') : ''; }
  var pc = twPct(l), foot = q('#twFoot'); foot.querySelector('u').style.width = pc + '%';
  q('#twFootT').textContent = l.status !== 'generating' ? 'Done in ' + twClock(l, l.doneAt || (st.endAt = st.endAt || Date.now())) : pc + '% · ' + twClock(l);
}
/* when the work is finished: a short message and the button to review */
function twFinish(root, l, onLesson){
  var st = root.__tw; if(!st) return; twPaint(root, l);
  var m = root.querySelector('#twMsg1'); if(m) m.classList.remove('tw-on');
  var chip = root.querySelector('.lfile .chip'); if(chip){ chip.textContent = 'Needs your review'; chip.className = 'chip gold'; }
  var end = root.querySelector('#twEnd'); if(!end || end.firstChild) return;
  var n = (l.questions || []).length, photos = l.job && l.job.images;
  var say = 'All done 🎉 I wrote ' + n + (n === 1 ? ' question' : ' questions') + (l.short && l.count > n ? ' (your ' + (photos ? 'photos only have' : 'file only has') + ' enough for that many)' : '') + ', and every one matches a sentence in your ' + (photos ? 'photos' : 'file') + '. Please review them when you can.';
  end.innerHTML = '<p class="tw-say" id="twSay2" style="margin-top:14px"></p><div class="tw-act" id="twBtns" hidden><button type="button" class="btn gold" data-act="twreview">Review questions '+ic('arrow')+'</button><button type="button" class="btn ghost" data-act="twleave">Back to lessons</button></div>'+
    '<div class="tw-thread" id="twThread" aria-live="polite"></div><div class="tw-ask"><form id="twForm" autocomplete="off"><input id="twAskIn" placeholder="Ask Tibeb to change something…" maxlength="300" aria-label="Ask Tibeb to change something"><button type="submit" aria-label="Send">'+ic('arrow')+'</button></form></div>';
  twAskBind(root, l, onLesson);
  twType(end.querySelector('#twSay2'), say, function(){ var b = root.querySelector('#twBtns'); if(b) b.hidden = false; });
}
/* the small chat under the finished message: it uses the same chat the review page has (add, remove, rewrite, rename) */
function twAskBind(root, l, onLesson){
  var f = root.querySelector('#twForm'), busy = false; if(!f) return;
  f.addEventListener('submit', function(e){
    e.preventDefault(); var inp = root.querySelector('#twAskIn'), t = inp.value.trim(); if(!t || busy) return;
    busy = true; inp.value = ''; var th = root.querySelector('#twThread');
    th.insertAdjacentHTML('beforeend', '<p class="tw-you">'+esc(t)+'</p><p class="tw-say" id="twWait"><span class="tw-live" style="display:inline-flex"><i></i>working on it</span></p>');
    API.messageLesson(l.id, t).then(function(n){
      busy = false; var w = root.querySelector('#twWait'); if(!w) return;
      var ms = (n.messages || []).filter(function(m){ return m.from === 'ai'; }), m = ms[ms.length - 1] || { text:'Done.' };
      w.removeAttribute('id'); w.textContent = m.text + ((m.acts || []).length ? ' (' + m.acts.join(', ') + ')' : '');
      if(onLesson) onLesson(n);
    }).catch(function(){ busy = false; var w = root.querySelector('#twWait'); if(w){ w.removeAttribute('id'); w.textContent = 'That didn’t go through. Check your internet and try again.'; } });
  });
}
/* clicks inside the working page (the summary fold, the live line) */
function twClick(root, e){
  var st = root.__tw; if(!st) return false;
  var sum = e.target.closest('#twSum'); if(sum){ st.open = !st.open; sum.setAttribute('aria-expanded', st.open ? 'true' : 'false'); root.querySelector('#twList').hidden = !st.open || !st.doneN; return true; }
  var tk = e.target.closest('[data-tw="tick"]'); if(tk){ tk.classList.toggle('open'); return true; }
  return false;
}

/* =====================================================================
   THE FLOATING PILL: shows on the other teacher pages while Tibeb is still working,
   and "Your questions are ready" when it is done. Tap it to go back to the lesson.
   ===================================================================== */
var TWP = { key:'tibeb.tw', t:null, last:null };
function twTracked(){ try { var v = JSON.parse(localStorage.getItem(TWP.key) || 'null'); return v && v.id && Date.now() - v.at < 6 * 3600 * 1000 ? v : null; } catch(e){ return null; } }
function twTrack(id){ try { var v = twTracked(); if(!v || v.id !== id) localStorage.setItem(TWP.key, JSON.stringify({ id:id, at:Date.now() })); } catch(e){} twPillSync(); }
function twUntrack(id){ try { var v = twTracked(); if(v && (!id || v.id === id)) localStorage.removeItem(TWP.key); } catch(e){} TWP.last = null; twPillSync(); }
function twOnLesson(id){ return location.pathname.indexOf('/t/lesson/' + id) === 0; }
function twPillEl(){
  var p = document.getElementById('twPill');
  if(!p){ p = document.createElement('a'); p.id = 'twPill'; p.className = 'tw-pill'; p.hidden = true; p.setAttribute('role', 'status'); document.body.appendChild(p); }
  return p;
}
function twPillShow(l){
  var p = twPillEl(); if(!l){ p.hidden = true; return; }
  var ready = l.status !== 'generating', st = ready ? 'ready' : 'live', J = twJob(l);
  p.href = '/t/lesson/' + encodeURIComponent(l.id); p.hidden = false;
  if(p.dataset.st !== st){ p.dataset.st = st; p.className = 'tw-pill ' + (ready ? 'tw-ready' : 'tw-on'); p.innerHTML = '<span class="tw-av" aria-hidden="true"><img src="'+TW_MARK+'" alt=""></span><span><span class="pt"></span><small class="ps"></small></span>'; }
  var pt = p.querySelector('.pt'), ps = p.querySelector('.ps');
  pt.textContent = ready ? 'Your questions are ready' : 'Tibeb is working';
  ps.textContent = ready ? 'Tap to review' : 'Step ' + (twNow(l) + 1) + ' of ' + JOB_STEPS.length + ' · ' + twPct(l) + '%';
}
function twPillPoll(){
  var v = twTracked(), acc = store.data.account;
  if(!v || !acc || (acc.role !== 'teacher') || location.pathname.indexOf('/t/') !== 0 || twOnLesson(v.id)){ twPillShow(null); return; }
  API.getLesson(v.id).then(function(l){
    var v2 = twTracked(); if(!v2 || v2.id !== l.id || twOnLesson(l.id)){ twPillShow(null); return; }
    if(l.status === 'failed' || l.status === 'published'){ twUntrack(l.id); return; }
    TWP.last = l; twPillShow(l);
  }).catch(function(e){ if(e && (e.status === 404 || e.status === 403)) twUntrack(v.id); });
}
function twPillSync(){
  clearInterval(TWP.t); TWP.t = null;
  var v = twTracked(); if(!v){ twPillShow(null); return; }
  var l = TWP.last; if(l && l.id === v.id && !twOnLesson(v.id) && location.pathname.indexOf('/t/') === 0) twPillShow(l); else twPillShow(null);
  twPillPoll(); TWP.t = setInterval(twPillPoll, 3500);
}
window.addEventListener('tibeb:nav', function(){ setTimeout(twPillSync, 0); });
window.addEventListener('load', function(){ setTimeout(twPillSync, 600); });
