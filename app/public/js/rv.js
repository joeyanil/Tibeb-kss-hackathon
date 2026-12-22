'use strict';
/* =====================================================================
   REVIEW QUESTIONS: one question at a time (from the owner's design).
   Swipe the card away to the left = approve and go on. Swipe it back to the right = the question before, nothing changes.
   Buttons on the card: Approve, Edit, Remove. The original's explanation, wrong-answer hints and concept tag
   are kept as two small folds on the card. Bottom bar: Approve all and Publish to students.
   Used by pageTeacherLesson (teacher-portal.js) for a lesson that is not published yet.
   ===================================================================== */
var RV_L = ['A', 'B', 'C', 'D'];
function rvSeen(){ try { return localStorage.getItem('tibeb.rvseen') === '1'; } catch(e){ return false; } }
function rvSetSeen(){ try { localStorage.setItem('tibeb.rvseen', '1'); } catch(e){} }
/* where we are: st.id is the question on screen */
function rvIndex(l, st){
  var qs = l.questions, i = qs.map(function(q){ return q.id; }).indexOf(st.id);
  if(i < 0){ var f = qs.findIndex(function(q){ return q.state !== 'ok'; }); i = st.id === null ? (f > -1 ? f : 0) : Math.min(st.i || 0, qs.length - 1); }
  return Math.max(0, Math.min(i, qs.length - 1));
}
function rvCard(q, i, n, st, ng){
  var ok = q.state === 'ok';
  var hints = q.options.map(function(o, k){ return k !== q.answer && q.hints && q.hints[k] ? '<li><b>If a student picks “'+esc(o.length > 38 ? o.slice(0, 36) + '…' : o)+'”</b><span>'+esc(q.hints[k])+'</span></li>' : ''; }).join('');
  return '<article class="rv-card'+(ng ? ' ng" data-ng="'+ng+'" inert aria-hidden="true' : (st.fresh === q.id ? ' fresh' : '')+(st.hintNow ? ' hint' : '')+'" id="rvCard')+'" aria-label="Question '+(i + 1)+' of '+n+'"><span class="rv-tag k" aria-hidden="true">Approved</span><span class="rv-tag d" aria-hidden="true">Back</span>'+(st.hintNow && !ng ? '<span class="rv-fing" aria-hidden="true"></span>' : '')+
    '<p class="rv-n">Question '+(i + 1)+(ok ? '<em class="ok">Checked</em>' : '')+(q.edited ? '<em>Edited</em>' : '')+(q.concept ? '<em>'+esc(q.concept.length > 24 ? q.concept.slice(0, 23) + '…' : q.concept)+'</em>' : '')+'</p>'+
    '<h2 class="rv-q">'+esc(q.text)+'</h2><ol class="rv-o">'+q.options.map(function(t, k){ return '<li'+(k === q.answer ? ' class="ok"' : '')+'><i>'+RV_L[k]+'</i><span>'+esc(t)+'</span>'+(k === q.answer ? '<u>'+ic('check')+'</u>' : '')+'</li>'; }).join('')+'</ol>'+
    '<div class="rv-src"><small>'+ic('file')+'Explanation</small><q>'+esc(q.quote)+'</q></div>'+
    (q.why ? '<details class="rv-d"><summary>Why'+ic('chev')+'</summary><p>'+esc(q.why)+'</p></details>' : '')+
    (hints ? '<details class="rv-d"><summary>Hints'+ic('chev')+'</summary><ul>'+hints+'</ul></details>' : '')+
    '<div class="rv-more">'+(ok ? '' : '<button type="button" class="rv-y" data-rv="ok">'+ic('check')+'Approve</button>')+'<button type="button" data-rv="edit">'+ic('edit')+'Edit</button><button type="button" class="rv-x" data-rv="rm">'+ic('trash')+'Remove</button></div></article>';
}
/* the whole block: progress, the card, the bottom bar */
function rvHtml(l, st){
  var qs = l.questions, n = qs.length, done = qs.filter(function(q){ return q.state === 'ok'; }).length, all = n > 0 && done === n, todo = n - done;
  st.hintNow = n > 1 && !rvSeen(); if(st.hintNow) rvSetSeen(); var i = n ? rvIndex(l, st) : 0; if(n){ st.id = qs[i].id; st.i = i; }
  var segs = qs.map(function(q, k){ return '<i class="'+(k === i ? 'cur' : q.state === 'ok' ? 'k' : '')+'"></i>'; }).join('');
  var bar = '<div class="rv-pub"><div class="rv-row">'+(all ? '' : '<button type="button" class="btn ghost" data-act="all"'+(n ? '' : ' disabled')+'>Approve all</button>')+'<button type="button" class="btn gold'+(all ? '' : ' is-off')+'" id="pubGo" aria-disabled="'+(!all)+'">Publish to students '+ic('arrow')+'</button></div><p class="rv-need" id="pubNeed" aria-live="polite">'+
    (all ? 'Students in Grade '+esc(String(l.group).split('-')[0])+' sections '+esc(l.sections.join(', '))+' will see this.' : !n ? 'Add questions to publish.' : 'Review every question')+'</p></div>';
  return '<div class="rv"><div class="rv-seg" aria-hidden="true">'+segs+'</div><p class="rv-prog"><b>'+(all ? 'All ' + n + ' checked' : done + ' of ' + n + ' checked')+'</b></p>'+
    '<div class="rv-stage">'+(n ? (i > 0 ? rvCard(qs[i - 1], i - 1, n, st, 'p') : '')+rvCard(qs[i], i, n, st)+(i + 1 < n ? rvCard(qs[i + 1], i + 1, n, st, 'n') : '') : '<div class="rv-card" style="cursor:default;text-align:center"><p class="rv-q" style="margin:0">No questions left.</p></div>')+'</div>'+
    bar+'</div>';
}
function rvEndHtml(l){
  return '<div class="page"><div class="rv-end rv-fin"><span class="rv-big" aria-hidden="true">'+ic('check')+'</span><h1 class="h1" style="text-align:center">Published</h1><p class="rv-sub" style="text-align:center">'+l.questions.length+' questions are live · Grade '+esc(String(l.group).split('-')[0])+' · '+(l.sections.length === 1 ? 'section ' : 'sections ')+esc(l.sections.join(', '))+'</p>'+
    '<button type="button" class="btn gold block" data-act="rvleave">Back to lessons</button><button type="button" class="btn ghost block" data-act="rvopen">Open lesson</button></div></div>';
}
/* swipe. go(1) = approve and go on, go(-1) = back. The cards before and after sit beside this one, so half of each shows while you drag. */
function rvSwipe(root, st, go){
  var c = root.querySelector('#rvCard'), x0 = null, t0 = 0, dx = 0, W = 0, nb = {}; if(!c || !c.dataset) return;
  var stage = c.parentNode; nb.p = stage.querySelector('[data-ng=p]'); nb.n = stage.querySelector('[data-ng=n]');
  rvPlace(c, nb, 0);
  function end(){
    if(x0 === null) return; x0 = null; var v = dx / Math.max(1, Date.now() - t0), far = Math.abs(dx) > 42 || Math.abs(v) > .35;
    if(dx < -2 && far) go(1); else if(dx > 2 && far && st.i > 0) go(-1); else { rvPlace(c, nb, 0, true); c.style.setProperty('--p', 0); c.dataset.dir = ''; }
    dx = 0;
  }
  c.addEventListener('pointerdown', function(e){ if(st.busy || e.target.closest('button,summary,details')) return; x0 = e.clientX; t0 = Date.now(); dx = 0; W = c.offsetWidth; try { c.setPointerCapture(e.pointerId); } catch(_){} rvNb(c, nb); });
  c.addEventListener('pointermove', function(e){
    if(x0 === null) return; dx = e.clientX - x0;     rvPlace(c, nb, dx); c.style.setProperty('--p', Math.min(1, Math.abs(dx) / 60)); c.dataset.dir = dx < 0 ? 'k' : dx > 0 ? 'd' : '';
  });
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}
/* neighbours take the height of this card, so nothing sticks out below it */
function rvNb(c, nb){ ['p', 'n'].forEach(function(k){ if(nb[k]){ nb[k].style.maxHeight = c.offsetHeight + 'px'; nb[k].style.overflow = 'hidden'; } }); }
/* the card tilts and follows the finger; the next (or the one before) is out beyond the screen edge and rides in as this one leaves */
function rvPlace(c, nb, x, ease){
  var cw = c.offsetWidth, w = cw * 1.15, tr = ease ? 'transform .34s cubic-bezier(.22,.9,.28,1), opacity .34s ease' : 'none', k = Math.min(1, Math.abs(x) / (cw * .55));
  c.style.transition = tr; c.style.transform = x ? 'translateX('+x+'px) rotate('+(x / 40)+'deg)' : ''; c.style.opacity = 1 - .75 * k;
  [['n', 1], ['p', -1]].forEach(function(d){ var e = nb[d[0]]; if(!e) return; var mine = d[1] * x < 0, px = d[1] * w + (mine ? x : 0); e.style.transition = tr; e.style.opacity = mine ? k : 0; e.style.transform = 'translateX('+px+'px) rotate('+(px / 40)+'deg)'; });
}
/* slide to the next (dir 1) or the one before (dir -1), then call done */
function rvFly(root, dir, done){
  var c = root.querySelector('#rvCard'); if(!c || !M.ok){ done(); return; }
  var st = c.parentNode, nb = { p:st.querySelector('[data-ng=p]'), n:st.querySelector('[data-ng=n]') }; rvNb(c, nb);
  c.style.setProperty('--p', 1); c.dataset.dir = dir > 0 ? 'k' : 'd';
  var x = (dir > 0 ? -1 : 1) * c.offsetWidth * 1.3; rvPlace(c, nb, x, true); c.style.opacity = '0'; var m = nb[dir > 0 ? 'n' : 'p']; if(m){ m.style.transform = 'none'; m.style.opacity = 1; }
  setTimeout(done, 330);
}
