// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   11. PROGRESS
   ===================================================================== */
M.progressIn = function(r){
  if(!M.ok) return;
  M.from($('.hd', r), { y:-14, stagger:0 });
  M.from($('.pg-hero', r), { y:26, scale:.96, delay:.1, duration:.7, stagger:0 });
  var fg = $('.gauge .fg', r);
  if(fg){ var len = +fg.getAttribute('stroke-dasharray'), to = +fg.dataset.off; G.fromTo(fg, { strokeDashoffset:len }, { strokeDashoffset:to, duration:1.3, delay:.35, ease:'power3.out' }); }
  M.from($$('.pg-hero .tx>*', r), { y:12, delay:.35, stagger:.08 });
  M.from($$('.fact', r), { y:20, delay:.45, stagger:.08, ease:'back.out(1.6)' });
  M.from($$('.sec-h,.list>*,.card>.sbj,.card.empty', r), { y:16, delay:.55, stagger:.05 });
  M.count(r); M.bars(r, .7);
  var h = $('.pg-hero', r); if(h) M.orbs(h);
};
function pageProgress(el){
  var p = store.data.profile, alive = true, D = null;
  function skel(){
    return '<div class="hd"><span style="flex:1"><span class="sk" style="width:110px;height:12px"></span><span class="sk" style="width:160px;height:22px;margin-top:8px"></span></span></div>'+
      '<div class="sk" style="height:178px;border-radius:28px;margin-top:20px"></div><div class="facts">'+[1,2,3].map(function(){ return '<span class="sk" style="height:78px;border-radius:20px"></span>'; }).join('')+'</div>'+
      '<div class="sk" style="width:50%;height:22px;margin:28px 0 12px"></div>'+rowSkeleton(3);
  }
  function prow(t, note){
    var has = typeof t.mastery === 'number';
    return withNote(t, '<button class="lrow" data-topic="'+t.id+'"><span class="tile2 '+t.cls+'" aria-hidden="true">'+ic(subIcon(t.subject))+'</span><span class="meta"><span class="name">'+esc(t.title)+'</span><span class="sub">'+note+'</span>'+
      (has ? '<span class="bar" style="display:block"><i style="width:'+t.mastery+'%"></i></span>' : '')+'</span>'+(has ? '<span class="pct num">'+t.mastery+'%</span>' : '<span class="go">'+ic('chev')+'</span>')+'</button>');
  }
  function draw(){
    var T = D.topics, started = T.filter(function(t){ return typeof t.mastery === 'number'; }), n = T.length;
    var avg = n ? Math.round(T.reduce(function(a, t){ return a + (typeof t.mastery === 'number' ? t.mastery : 0); }, 0) / n) : 0;
    var mastered = started.filter(function(t){ return t.mastery >= 100; }).length;
    var C = 2 * Math.PI * 50, off = C * (1 - avg / 100);
    var next = started.filter(function(t){ return t.mastery < 100; }).sort(function(a, b){ return (a.id === store.data.last ? -1 : 0) - (b.id === store.data.last ? -1 : 0) || b.mastery - a.mastery; });
    var fresh = T.filter(function(t){ return typeof t.mastery !== 'number'; }).sort(function(a, b){ return b.uses - a.uses; });
    var subs = {}; T.forEach(function(t){ var x = subs[t.subject] = subs[t.subject] || { id:t.subject, name:t.subjectName, cls:t.cls, n:0, s:0, sum:0 }; x.n++; if(typeof t.mastery === 'number'){ x.s++; x.sum += t.mastery; } });
    var sl = Object.keys(subs).map(function(k){ var x = subs[k]; x.avg = Math.round(x.sum / x.n); return x; }).sort(function(a, b){ return b.avg - a.avg || b.n - a.n; });
    var none = !started.length;
    el.innerHTML = '<div class="page"><header class="hd"><div class="who"><small>Your progress</small><b>Grade '+esc(p.grade)+' · Section '+esc(p.section)+'</b></div>'+sMenuBtn()+'</header>'+
      '<section class="hero pg-hero" aria-label="Your overall mastery">'+ORBS+'<div class="gauge"><svg viewBox="0 0 124 124" aria-hidden="true"><circle class="tr" cx="62" cy="62" r="50"/><circle class="fg" cx="62" cy="62" r="50" stroke-dasharray="'+C.toFixed(2)+'" stroke-dashoffset="'+off.toFixed(2)+'" data-off="'+off.toFixed(2)+'"/></svg><span class="mid num"><span><span class="cnt" data-to="'+avg+'">'+avg+'</span><small>%</small></span></span></div>'+
        '<div class="tx"><p class="eyebrow">Grade '+esc(p.grade)+' mastery</p><p class="t">'+(none ? 'Nothing practiced yet' : started.length+' of '+n+' topics started')+'</p>'+(none ? '<p class="by">Do one round to start.</p>' : '')+''+(none ? '' : '<span class="lvl">'+esc(levelName(avg))+'</span>')+'</div></section>'+
      '<div class="facts"><div class="fact"><b><span class="cnt" data-to="'+D.totals.rounds+'">'+D.totals.rounds+'</span></b><span>Rounds done</span></div><div class="fact"><b><span class="cnt" data-to="'+D.totals.answered+'">'+D.totals.answered+'</span></b><span>Questions answered</span></div><div class="fact"><b><span class="cnt" data-to="'+mastered+'">'+mastered+'</span></b><span>Topics at mastery</span></div></div>'+
      (next.length ? '<div class="sec-h"><h2>Pick up where you left off</h2></div><div class="list">'+next.slice(0, 4).map(function(t){ var k = levelIdx(t.mastery), nx = LEVELS[k + 1]; return prow(t, nx ? nx.min - t.mastery + ' points to ' + nx.name : esc(t.subjectName)); }).join('')+'</div>' : '')+
      (!none ? '<div class="sec-h"><h2>By subject</h2></div><div class="card" style="overflow:hidden">'+sl.map(function(x){ return '<a class="sbj" href="/subject/'+x.id+'"><span class="tile2 '+x.cls+'" aria-hidden="true">'+ic(subIcon(x.id))+'</span><span class="meta"><span class="name">'+esc(x.name)+'</span><span class="sub">'+x.s+' of '+x.n+(x.n === 1 ? ' topic' : ' topics')+' started</span><span class="bar" style="display:block"><i style="width:'+x.avg+'%"></i></span></span><span class="pct num">'+x.avg+'%</span></a>'; }).join('')+'</div>' : '')+
      (fresh.length ? '<div class="sec-h"><h2>'+(none ? 'Try one of these' : 'Not started yet')+'</h2></div><div class="list">'+fresh.slice(0, 4).map(function(t){ return prow(t, esc(t.subjectName)+' · '+t.count+' questions'); }).join('')+'</div>' : '')+
      (!n ? '<div class="card empty" style="margin-top:22px"><span class="tile" aria-hidden="true">'+ic('book')+'</span><h2 class="h1" style="font-size:22px">Nothing here yet</h2><p>Your teachers haven&rsquo;t added topics for Grade '+esc(p.grade)+'. Check back soon.</p></div>' : '')+'</div>';
    M.progressIn(el);
  }
  function load(){
    el.innerHTML = skel();
    API.getProgress(p.grade, p.section).then(function(d){ if(!alive) return; D = d; draw(); }).catch(function(){
      if(!alive) return;
      el.innerHTML = '<div class="card empty" style="margin-top:40px"><span class="tile" aria-hidden="true">'+ic('wifi')+'</span><h1 class="h1" style="font-size:22px">We couldn&rsquo;t load your progress</h1><p>Check your internet and try again.</p><div style="height:16px"></div><button class="btn blue" data-act="reload">Try again</button></div>';
    });
  }
  var onClick = function(e){
    var tp = e.target.closest('[data-topic]'); if(tp){ go('/topic/'+encodeURIComponent(tp.dataset.topic)); return; }
    if(e.target.closest('[data-act="reload"]')) load();
  };
  el.addEventListener('click', onClick); load();
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}

