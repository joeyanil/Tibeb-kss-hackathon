'use strict';
/* =====================================================================
   8. PAGE: HOME  (built from the student's grade)
   ===================================================================== */
function subIcon(id){ return ICON[id] ? id : 'book'; }
function homeSkeleton(){
  return '<div class="hd"><span class="sk" style="width:50px;height:50px;border-radius:50%"></span><span style="flex:1"><span class="sk" style="width:90px;height:12px"></span><span class="sk" style="width:150px;height:20px;margin-top:8px"></span></span></div>'+
    '<div class="sk" style="height:196px;border-radius:28px;margin-top:20px"></div>'+
    '<div class="sk" style="width:44%;height:22px;margin:28px 0 12px"></div><div class="subrow">'+[1,2,3,4].map(function(){ return '<span class="sj"><span class="sk" style="width:64px;height:64px;border-radius:50%"></span><span class="sk" style="width:56px;height:12px"></span></span>'; }).join('')+'</div>'+
    '<div class="sk" style="width:52%;height:22px;margin:22px 0 12px"></div>'+rowSkeleton(3);
}
function rowSkeleton(n){
  var out = '<div class="list" aria-busy="true" aria-label="Loading topics">';
  for(var k=0;k<n;k++) out += '<div class="lrow"><span class="sk" style="width:48px;height:48px;border-radius:50%"></span><span class="meta"><span class="sk" style="width:62%;height:16px"></span><span class="sk" style="width:40%;height:12px;margin-top:9px"></span></span></div>';
  return out + '</div>';
}
var subjCache = {};
/* ---- settings shown in the menu and on the Account page ---- */
function prefHtml(){
  var th = prefs.theme || 'auto';
  function b(v, l, i){ return '<button type="button" role="radio" aria-checked="'+(th === v)+'" data-th="'+v+'">'+ic(i)+l+'</button>'; }
  return '<div class="th-seg" role="radiogroup" aria-label="Colour mode">'+b('light','Light','sun')+b('dark','Dark','moon')+b('auto','Auto','gear')+'</div>';
}
function prefClick(e, root){
  var t = e.target.closest('[data-th]');
  if(t){ setTheme(t.dataset.th); $$('[data-th]', root).forEach(function(x){ x.setAttribute('aria-checked', x.dataset.th === t.dataset.th ? 'true' : 'false'); }); return true; }
  return false;
}
function todayGreeting(){
  var h = new Date().getHours();
  return h < 5 ? { g:'Studying late,', i:'moon' } : h < 12 ? { g:'Good morning,', i:'sun' } : h < 17 ? { g:'Good afternoon,', i:'sun' } : h < 21 ? { g:'Good evening,', i:'moon' } : { g:'Studying late,', i:'moon' };
}
function profileLine(p){ return 'Grade '+esc(p.grade)+' · Section '+esc(p.section)+(p.stream && STREAMS[p.stream] ? ' · '+STREAMS[p.stream].name : ''); }
/* the menu under the avatar in the header */
function doLogout(){
  var guest = !store.data.account;
  API.logout().then(function(){ layout = null; homeCache = null; subjCache = {}; toast(guest ? 'You’re logged out. Use “Continue as a guest” to come back.' : 'You’re logged out.'); go('/'); })
    .catch(function(){ toast('Couldn’t log out. Check your internet.'); });
}
function profileMenu(btn){
  if($('.pm-wrap')) return;
  var p = store.data.profile, acc = store.data.account, wrap = document.createElement('div'); wrap.className = 'pm-wrap';
  function item(act, icon, label, sub, cls){ return '<button type="button" class="pm-i'+(cls ? ' '+cls : '')+'" role="menuitem" data-pm="'+act+'">'+ic(icon)+'<span>'+label+'</span>'+(sub ? '<small>'+sub+'</small>' : '')+'</button>'; }
  wrap.innerHTML = '<div class="pm" role="menu" aria-label="Your menu">'+
    '<div class="pm-me"><span class="ava l" aria-hidden="true">'+avInner(p)+'</span><span style="min-width:0;flex:1"><b>'+esc(p.firstName+' '+p.lastName)+'</b><small>'+profileLine(p)+'</small><small>'+esc(SCHOOL.name)+'</small></span><button type="button" class="pm-x" data-pm-close aria-label="Close menu">'+ic('x')+'</button></div>'+
    item('look','user','Change my look')+item('progress','chart','My progress')+item('account','user','My account')+
    '<hr>'+prefHtml()+
    '<hr>'+item('meter','spark','How your meter works')+item('about','info','About Tibeb KSS')+
    '<hr>'+(acc ? '' : item('signup','lock','Create an account')+item('login','key','Log in'))+item('logout','logout','Log out', acc ? esc(acc.email) : 'Guest', 'bad')+'</div>';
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
    if(prefClick(e, pm)) return;
    if(e.target.closest('[data-pm-close]')){ close(); btn.focus(); return; }
    var it = e.target.closest('[data-pm]'); if(!it) return; var a = it.dataset.pm; close();
    if(a === 'look') avatarSheet();
    else if(a === 'progress') go('/progress'); else if(a === 'account') go('/account');
    else if(a === 'meter') howMeterSheet(); else if(a === 'about') aboutSheet();
    else if(a === 'signup') go('/signup'); else if(a === 'login') go('/login');
    else if(a === 'logout') doLogout();
  });
  var first = $('.pm-i', pm); if(first) first.focus();
}
function pageHome(el, subjectId){
  var p = store.data.profile, alive = true, ckey = p.grade + '-' + p.section + '-' + (p.stream || ''), data = null, soft = !!flow.soft;
  var sig = function(x){ return JSON.stringify(x); };
  function row(t, mode){
    var has = typeof t.mastery === 'number';
    var sub = mode === 'popular' ? esc(t.subjectName)+' · '+t.count+' questions' : t.count+' questions · '+esc(t.teacher);
    return withNote(t, '<button class="lrow" data-topic="'+t.id+'"><span class="tile2 '+t.cls+'" aria-hidden="true">'+ic(subIcon(t.subject))+'</span>'+
      '<span class="meta"><span class="name">'+esc(t.title)+'</span><span class="sub">'+sub+'</span>'+
      '<span class="bar" style="display:block"><i style="width:'+(has ? t.mastery : 0)+'%"></i></span></span>'+
      '<span class="rcol">'+fireHtml(t.bestStreak || 0, true)+(has ? '<span class="pct num">'+t.mastery+'%</span>' : '<span class="go">'+ic('chev')+'</span>')+'</span></button>');
  }
  function feature(t){
    var m = typeof t.mastery === 'number' ? t.mastery : 0;
    return withNote(t, '<button class="feat" data-topic="'+t.id+'">'+'<span class="tag">Suggested'+(t.bestStreak > 0 ? '<span class="ft-fire">'+fireHtml(t.bestStreak, true)+'</span>' : '')+'</span><span class="top"><span class="ft" aria-hidden="true">'+ic(subIcon(t.subject))+'</span>'+
      '<span class="meta"><b>'+esc(t.title)+'</b><small>'+esc(t.subjectName)+' · '+t.count+' questions</small></span>'+(typeof t.mastery === 'number' ? '<span class="fp num"><span class="cnt" data-to="'+m+'">'+m+'</span>%</span>' : '<span class="fp fnew">New</span>')+'</span>'+
      '<span class="fbar" role="img" aria-label="Your mastery '+m+' percent"><i style="width:'+m+'%"></i></span></button>');
  }
  /* the topic list under the subjects: loading, ready or error */
  function listBox(state){
    var box = $('#listBox'); if(!box) return;
    if(state.status === 'loading') box.innerHTML = rowSkeleton(3);
    else if(state.status === 'error') box.innerHTML = '<div class="err">'+ic('wifi')+'<span>We couldn&rsquo;t load these topics. Check your internet.</span><button type="button" class="btn" data-act="retrySubject">Try again</button></div>';
    else { box.innerHTML = '<div class="list">'+state.topics.map(function(t){ return row(t,'subject'); }).join('')+'</div>'; M.rows(box); }
  }
  function draw(){
    var d = data, sub = subjectId ? d.subjects.filter(function(x){ return x.id === subjectId; })[0] : null;
    if(subjectId && !sub){ go('/'); return; }
    var tg = todayGreeting();
    var started = d.topics.filter(function(t){ return typeof t.mastery === 'number'; });
    var cont = d.topics.filter(function(t){ return t.id === store.data.last; })[0] || started[0];
    var hero = '', yours = '';
    if(!sub && d.subjects.length){
      if(cont){
        var cm = cont.mastery, lv = levelName(cm), tpl = d.topics.filter(function(t){ return typeof t.mastery === 'number' && t.id !== cont.id; });
        hero = '<section class="hero" aria-label="Continue where you stopped">'+ORBS+''+(cont.bestStreak > 0 ? '<span class="h-fire">'+fireHtml(cont.bestStreak, true)+'</span>' : '')+'<p class="eyebrow">Where you stopped</p><h2 class="hh">'+esc(cont.title)+'</h2><p class="hs">'+esc(cont.subjectName)+' · '+esc(cont.teacher)+'</p>'+
          '<div class="hm"><div class="bar" role="img" aria-label="Your meter for this topic: '+cm+' percent"><i style="width:'+cm+'%"></i></div><b class="num"><span class="cnt" data-to="'+cm+'">'+cm+'</span><small>%</small></b></div>'+
          '<span class="hlvl">'+ic(cm >= 100 ? 'medal' : cm >= 70 ? 'star' : cm >= 40 ? 'target' : 'spark')+esc(lv)+'</span>'+
          '<div class="hrow"><button class="btn gold block" data-topic="'+cont.id+'">'+(cm >= 100 ? 'Practice again' : 'Continue')+' '+ic('arrow')+'</button></div></section>';
        if(tpl.length) yours = '<div class="sec-h"><h2>Your other topics</h2></div><div class="list">'+tpl.slice(0, 4).map(function(t){ return row(t,'subject'); }).join('')+'</div>';
      } else {
        var t0 = d.popular[0];
        hero = '<section class="hero" aria-label="Start your first topic">'+ORBS+'<h2 class="hh">'+esc(t0.title)+'</h2>'+
          '<div class="hrow"><button class="btn gold block" data-topic="'+t0.id+'">Start practice '+ic('arrow')+'</button></div></section>';
      }
    }
    var body;
    if(!d.subjects.length){
      var slots = ''; for(var si = 0; si < 3; si++) slots += '<div class="slot" aria-hidden="true"><span class="tile2 t-off">'+ic('book')+'</span><span class="meta"><i class="sl1"></i><i class="sl2"></i></span></div>';
      body = '<section class="hero nohero" aria-label="No topics yet">'+ORBS+'<span class="nh-ic" aria-hidden="true">'+ic('book')+'</span><h2 class="hh">No topics yet</h2>'+
        '<p class="hs">Your teachers haven&rsquo;t posted any topics for Grade '+esc(p.grade)+' &middot; Section '+esc(p.section)+'. New topics appear here as soon as they do.</p>'+
        '<div class="hrow"><button class="btn gold block" type="button" data-act="reload">Check again '+ic('arrow')+'</button></div></section>'+
        '<div class="sec-h"><h2>Waiting for your teachers</h2></div><div class="slots">'+slots+'</div>';
    } else {
      var subs = d.subjects.map(function(x){
        var on = sub && sub.id === x.id;
        return '<a class="sj" href="'+(on ? '/' : '/subject/'+x.id)+'"'+(on ? ' aria-current="true"' : '')+'><span class="c" aria-hidden="true">'+tkMini(x.id)+'</span>'+
          '<span class="n">'+esc(x.name)+'</span><span class="k">'+x.count+(x.count === 1 ? ' topic' : ' topics')+'</span></a>';
      }).join('');
      var head = sub
        ? '<div class="sec-h" id="list"><h2>'+esc(sub.name)+' topics</h2></div>'
        : '<div class="sec-h" id="list"><h2>Topics for Grade '+esc(p.grade)+'</h2></div>';
      var inner = '';
      if(!sub){ inner = feature(d.popular[0]) + (d.popular.length > 1 ? '<div class="list">'+d.popular.slice(1).map(function(t){ return row(t,'popular'); }).join('')+'</div>' : ''); }
      body = yours + '<div class="sec-h" style="margin-bottom:4px"><h2>Pick a subject</h2></div><div class="subrow">'+subs+'</div>'+head+'<div id="listBox" aria-live="polite">'+inner+'</div>';
    }
    el.innerHTML = '<div class="page">'+tkHeader(p, tg, sub)+hero+body+'</div>';
    M.homeIn(el, soft); soft = true;
    if(sub){
      var key = ckey + ':' + sub.id, cached = subjCache[key];
      if(cached) listBox({ status:'ready', topics:cached }); else listBox({ status:'loading' });
      loadSubject(sub.id, cached);
    }
  }
  /* show what we already have right away, then check the server quietly for changes */
  function loadSubject(id, cached){
    var key = ckey + ':' + id;
    API.getSubjectTopics(p.grade, p.section, id).then(function(list){
      subjCache[key] = list;
      if(!alive || subjectId !== id) return;
      if(!cached || sig(cached) !== sig(list)){
        listBox({ status:'ready', topics:list });
        if(cached && list.length > cached.length){ toast('A new topic was added.'); var old = cached.map(function(x){ return x.id; }); list.forEach(function(t){ if(old.indexOf(t.id) < 0) M.flash($('[data-topic="'+t.id+'"]', el)); }); }
      }
    }).catch(function(){
      if(!alive || subjectId !== id || cached) return;
      listBox({ status:'error' });
    });
  }
  function refreshHome(){
    API.getHome(p.grade, p.section).then(function(d){
      var changed = !homeCache || sig(homeCache.data) !== sig(d);
      homeCache = { key:ckey, data:d };
      if(!alive || !changed) return;
      data = d; draw();
    }).catch(function(){ /* keep showing what we have */ });
  }
  function load(){
    if(homeCache && homeCache.key === ckey){ data = homeCache.data; draw(); refreshHome(); return; }
    el.innerHTML = homeSkeleton();
    API.getHome(p.grade, p.section).then(function(d){ if(!alive) return; homeCache = { key:ckey, data:d }; data = d; draw(); }).catch(function(){
      if(!alive) return;
      el.innerHTML = '<div class="card empty" style="margin-top:40px"><span class="tile" aria-hidden="true">'+ic('wifi')+'</span><h1 class="h1" style="font-size:22px">We couldn&rsquo;t load your topics</h1><p>Check your internet and try again.</p><div style="height:16px"></div><button class="btn blue" data-act="reload">Try again</button></div>';
    });
  }
  var onClick = function(e){
    var tp = e.target.closest('[data-topic]'); if(tp){ go('/topic/'+encodeURIComponent(tp.dataset.topic)); return; }
    if(e.target.closest('[data-act="reload"]')){ load(); return; }
    if(e.target.closest('[data-act="retrySubject"]')){ listBox({ status:'loading' }); loadSubject(subjectId, null); }
  };
  el.addEventListener('click', onClick); load();
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}

