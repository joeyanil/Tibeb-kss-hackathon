'use strict';
/* =====================================================================
   OWNER DASHBOARD  -  numbers, people, reports, storage and invite links.
   Only an account with role = owner can load any of this (the server checks it on every call).
   ===================================================================== */
function fmtBytes(b){ if(b == null) return '—'; if(b < 1024) return b + ' B'; if(b < 1048576) return (b / 1024).toFixed(1) + ' KB'; if(b < 1073741824) return (b / 1048576).toFixed(1) + ' MB'; return (b / 1073741824).toFixed(2) + ' GB'; }
function fmtNum(n){ return String(n == null ? 0 : n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

/* the owner's own app shell: the same side menu (desktop) and bottom bar (phone) as the rest of the site */
var ONAV = [
  { key:'invites', href:'/owner', label:'Invites', icon:'mail' },
  { key:'overview', href:'/owner/overview', label:'Overview', icon:'home' },
  { key:'manage', href:'/owner/manage', label:'Manage', icon:'chart' },
  { key:'reports', href:'/owner/reports', label:'Reports', icon:'book' }
];
function oAppShell(){
  var side = ONAV.map(function(n){ return '<a href="'+n.href+'" data-key="'+n.key+'">'+ic(n.icon)+'<span>'+n.label+'</span></a>'; }).join('');
  var pill = ONAV.map(function(n){ return '<a href="'+n.href+'" data-key="'+n.key+'" aria-label="'+n.label+'">'+ic(n.icon)+'<span>'+n.label+'</span></a>'; }).join('');
  return '<div class="shell"><div class="bgb" aria-hidden="true"><i></i><i></i></div><aside class="side"><div class="bm"><img src="'+LOGO_SRC+'" alt="" width="40" height="40"><b>Tibeb<sup>KSS</sup></b></div><nav aria-label="Main">'+side+'</nav>'+
    '<div class="me"><b>School owner</b>'+esc(SCHOOL.name)+'</div></aside><main id="view" class="view" tabindex="-1"></main><nav class="pill" aria-label="Main">'+pill+'</nav></div>';
}
function ownerLogoutSheet(){
  sheetUI({ title:'Log out?', html:'<div class="sh-act"><button class="btn bad-btn block" type="button" id="loGo">Log out</button></div>',
    onMount:function(s, close){ $('#loGo', s).addEventListener('click', function(){ this.disabled = true; API.logout().then(function(){ close(); layout = null; go('/login'); }).catch(function(){ close(); toast('Check your internet and try again.'); }); }); } });
}
function oBadge(n){ $$('.side nav a[data-key="reports"], .pill a[data-key="reports"]').forEach(function(a){ if(n) a.dataset.badge = n > 9 ? '9+' : n; else delete a.dataset.badge; }); }

/* one page of the owner area: which = invites | overview | manage | reports */
function pageOwner(el, which){
  var alive = true, stop = null, TITLES = { invites:'Teacher invites', overview:'Overview', manage:'Manage', reports:'Reports' };
  el.innerHTML = '<div class="page own"><header class="hd own-hd"><h1 class="h1" tabindex="-1">'+TITLES[which]+'</h1><button type="button" class="icon-btn" data-act="oout" aria-label="Log out">'+ic('logout')+'</button></header><div id="oBody"></div><div class="tp-pad" style="height:30px"></div></div>';
  var body = $('#oBody', el);
  function loading(){ body.innerHTML = '<div class="sk" style="height:96px;border-radius:20px;margin-top:16px"></div><div class="sk" style="height:96px;border-radius:20px;margin-top:12px"></div>'; }
  function failed(e, fn){ if(e && (e.status === 401 || e.status === 403)){ layout = null; go('/login'); return; } body.innerHTML = '<div class="err" style="margin-top:20px">'+ic('wifi')+'<span>We couldn’t load this. Check your internet.</span><button type="button" class="btn" data-act="retry">Try again</button></div>'; body._retry = fn; }
  function bar(pct, cls){ return '<div class="bar'+(cls ? ' '+cls : '')+'" role="img" aria-label="'+Math.round(pct)+' percent"><i style="width:'+Math.max(0, Math.min(100, pct))+'%"></i></div>'; }
  function usage(db){ var p = db.bytes == null ? 0 : db.bytes / db.limit * 100;
    return '<section class="card ocard"><div class="o-h"><b>Database</b><span class="num">'+fmtBytes(db.bytes)+' of '+fmtBytes(db.limit)+'</span></div>'+bar(Math.max(p, db.bytes ? 1 : 0), p > 80 ? 'warn' : '')+
      '<small class="fine'+(p > 80 ? ' bad' : '')+'">'+(db.bytes == null ? 'The size is shown on the live site.' : p > 80 ? 'Almost full. Delete old lessons or clean up old data in Manage.' : p.toFixed(1)+'% used.')+'</small></section>'; }

  function overview(){
    loading();
    API.ownerOverview().then(function(o){ if(!alive) return; oBadge(o.reports.fresh);
      body.innerHTML = '<div class="ostats"><div class="ostat"><b class="num">'+fmtNum(o.students)+'</b><span>Students</span></div><div class="ostat"><b class="num">'+fmtNum(o.teachers)+'</b><span>Teachers</span></div></div>'+
        '<div class="sec-h"><h2>Storage</h2></div>'+usage(o.db);
      M.enter(el, '.ostat,.ocard'); }).catch(function(e){ if(alive) failed(e, overview); });
  }

  /* ---- Manage = people + storage ---- */
  var mode = 'students', pQ = '', pT = null;
  function manage(){
    body.innerHTML = '<div class="seg-f" role="tablist" aria-label="Manage" style="grid-template-columns:repeat(3,1fr)">'+[['students', 'Students'], ['teachers', 'Teachers'], ['storage', 'Storage']].map(function(x){ return '<button type="button" role="tab" aria-selected="'+(mode === x[0])+'" data-mode="'+x[0]+'">'+x[1]+'</button>'; }).join('')+'</div><div id="mBox"></div>';
    mode === 'storage' ? storage() : people();
  }
  function people(){
    var pRole = mode === 'teachers' ? 'teacher' : 'student';
    $('#mBox', el).innerHTML = '<label class="sr" for="pq">Search</label><input class="in" id="pq" type="search" placeholder="Search by name, email or code" value="'+esc(pQ)+'" autocomplete="off" style="margin-top:12px"><div id="pList"></div>';
    $('#pq', el).addEventListener('input', function(){ pQ = this.value; clearTimeout(pT); pT = setTimeout(function(){ plist(pRole); }, 250); });
    plist(pRole);
  }
  function plist(pRole){
    var box = $('#pList', el); if(!box) return; box.innerHTML = '<div class="sk" style="height:70px;border-radius:20px;margin-top:12px"></div>';
    API.ownerUsers(pRole, pQ).then(function(r){ if(!alive || !$('#pList', el)) return;
      var t = pRole === 'teacher';
      $('#pList', el).innerHTML = '<p class="fine" style="margin:12px 0 6px">'+fmtNum(r.total)+(t ? (r.total === 1 ? ' teacher' : ' teachers') : (r.total === 1 ? ' student' : ' students'))+(r.users.length < r.total ? ' · showing the newest '+r.users.length : '')+'</p>'+
        (r.users.length ? '<section class="card olist">'+r.users.map(function(u){
          var who = u.name || (t ? 'Not set up yet' : (u.code || 'Student')), cls = t ? (u.email || '') : (u.grade ? 'Grade '+u.grade+(u.stream ? ' '+u.stream : '')+(u.section ? ' · '+u.section : '') : ''), id = t ? '' : (u.code ? 'Guest '+u.code : (u.email || ''));
          return '<div class="orow"><span class="sav" aria-hidden="true">'+esc((who || '?').charAt(0).toUpperCase())+'</span><span class="meta"><span class="name">'+esc(who)+'</span><span class="sub">'+esc([cls, id].filter(Boolean).join(' · '))+'</span><span class="sub">Joined '+esc(ago(u.joinedAt))+(u.lastSeen ? ' · Last seen '+esc(ago(u.lastSeen)) : '')+(t ? '' : ' · '+u.rounds+' rounds')+'</span></span></div>'; }).join('')+'</section>' : '<p class="fine" style="margin:18px 0">Nobody found.</p>');
    }).catch(function(){ var b = $('#pList', el); if(b) b.innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t load this.</span></div>'; });
  }
  function storage(){
    var box = $('#mBox', el); box.innerHTML = '<div class="sk" style="height:96px;border-radius:20px;margin-top:16px"></div>';
    API.ownerStorage().then(function(s){ if(!alive || mode !== 'storage' || !$('#mBox', el)) return;
      var rows = s.tables.filter(function(t){ return t.rows; }).sort(function(a, b){ return b.rows - a.rows; }), top = rows.length ? rows[0].rows : 1;
      $('#mBox', el).innerHTML = '<div style="margin-top:14px">'+usage(s.db)+'</div>'+
        '<div class="sec-h"><h2>What is stored</h2></div><section class="card olist">'+rows.map(function(t){ return '<div class="trow"><span class="name">'+esc(t.name.replace(/_/g, ' '))+'</span><span class="num">'+fmtNum(t.rows)+'</span>'+bar(Math.max(2, t.rows / top * 100))+'</div>'; }).join('')+'</section>'+
        '<div class="sec-h"><h2>Biggest lessons</h2></div>'+(s.lessons.length ? '<section class="card olist">'+s.lessons.map(function(l){ return '<div class="orow"><span class="meta"><span class="name">'+esc(l.title)+'</span><span class="sub">'+esc(l.teacher)+' · '+esc(l.status)+' · '+fmtNum(l.questions)+' questions · '+fmtNum(l.answers)+' answers · file text '+fmtBytes(l.textBytes)+'</span></span><span class="oact"><button type="button" class="icon-btn bad" data-ldel="'+esc(l.id)+'" data-lt="'+esc(l.title)+'" aria-label="Delete '+esc(l.title)+'">'+ic('trash')+'</button></span></div>'; }).join('')+'</section>' : '<p class="fine" style="margin:6px 0 18px">No lessons yet.</p>')+
        '<div class="sec-h"><h2>Old data</h2></div><section class="card ocard"><p class="fine" style="margin:0 0 12px">Removes finished sessions, expired links, old practice records, old insight text and old limits. Nobody’s progress is touched.</p><button type="button" class="btn ghost block" data-act="clean">Clean up old data</button></section>';
    }).catch(function(e){ if(alive) failed(e, manage); });
  }

  /* ---- Reports ---- */
  var rFilter = 'new', rList = [];
  function reports(){
    body.innerHTML = '<div class="seg-f" role="tablist" aria-label="Status">'+[['new', 'New'], ['seen', 'Seen'], ['fixed', 'Fixed'], ['', 'All']].map(function(x){ return '<button type="button" role="tab" aria-selected="'+(rFilter === x[0])+'" data-rf="'+x[0]+'">'+x[1]+'</button>'; }).join('')+'</div><div id="rList"><div class="sk" style="height:110px;border-radius:20px;margin-top:12px"></div></div>';
    rload();
  }
  var KIND_NAME = { bug:'Not working', content:'Wrong question or lesson', test:'Test problem', upload:'Upload', insights:'Insights', account:'Login or account', slow:'Slow', idea:'Idea', other:'Other', improve:'Improvement', design:'Design' };
  function rcard(r){
    var st = r.status === 'fixed' ? 'Fixed' : r.status === 'seen' ? 'Seen' : 'New';
    return '<article class="card rep" data-rid="'+esc(r.id)+'"><div class="rep-h"><span class="chip '+(r.status === 'new' ? 'gold' : '')+'">'+st+'</span><span class="chip">'+esc(KIND_NAME[r.kind] || 'Other')+'</span><span class="chip">'+esc(r.role)+'</span><small>'+esc(ago(r.at))+'</small></div>'+
      '<p class="rep-m">'+esc(r.message)+'</p><small class="fine">'+esc(r.from)+(r.grade ? ' · Grade '+r.grade+(r.section ? ' '+r.section : '') : '')+(r.email ? ' · '+esc(r.email) : '')+'<br>Page: '+esc(r.page || 'unknown')+(r.ua ? '<br>'+esc(r.ua) : '')+'</small>'+
      '<div class="rep-a">'+(r.status !== 'fixed' ? '<button type="button" class="btn blue sm" data-rs="fixed">'+ic('check')+'Fixed</button>' : '')+(r.status === 'new' ? '<button type="button" class="btn ghost sm" data-rs="seen">Seen</button>' : '')+(r.status === 'fixed' ? '<button type="button" class="btn ghost sm" data-rs="new">Reopen</button>' : '')+'<button type="button" class="icon-btn bad" data-rdel="1" aria-label="Delete report">'+ic('trash')+'</button></div></article>';
  }
  function rdraw(){ var b = $('#rList', el); if(!b) return; b.innerHTML = rList.length ? rList.map(rcard).join('') : '<p class="fine" style="margin:18px 0">'+(rFilter === 'new' ? 'No new reports.' : 'Nothing here.')+'</p>'; }
  function rload(){ API.ownerReports(rFilter).then(function(l){ if(!alive) return; rList = l; oBadge(l.filter(function(x){ return x.status === 'new'; }).length && rFilter === 'new' ? l.length : 0); rdraw(); }).catch(function(){ var b = $('#rList', el); if(b) b.innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t load the reports.</span></div>'; }); }

  if(which === 'invites'){ body.innerHTML = ''; stop = ownerInvites(body); }
  else if(which === 'overview') overview();
  else if(which === 'manage') manage();
  else reports();
  if(which !== 'overview' && which !== 'reports') API.ownerOverview().then(function(o){ if(alive) oBadge(o.reports.fresh); }).catch(function(){});

  var onClick = function(e){
    var md = e.target.closest('[data-mode]'); if(md){ mode = md.dataset.mode; manage(); return; }
    var rf = e.target.closest('[data-rf]'); if(rf){ rFilter = rf.dataset.rf; reports(); return; }
    var card = e.target.closest('[data-rid]');
    var rs = e.target.closest('[data-rs]'); if(rs && card){ API.ownerReportStatus(card.dataset.rid, rs.dataset.rs).then(function(){ if(rFilter && rFilter !== rs.dataset.rs) rList = rList.filter(function(x){ return x.id !== card.dataset.rid; }); else rList.forEach(function(x){ if(x.id === card.dataset.rid) x.status = rs.dataset.rs; }); rdraw(); API.ownerOverview().then(function(o){ oBadge(o.reports.fresh); }).catch(function(){}); }).catch(function(){ toast('Check your internet and try again.'); }); return; }
    var rd = e.target.closest('[data-rdel]'); if(rd && card){ var rid = card.dataset.rid;
      sheetUI({ title:'Delete this report?', html:'<div class="sh-act"><button class="btn bad-btn block" type="button" id="rdGo">Delete</button></div>',
        onMount:function(s, close){ $('#rdGo', s).addEventListener('click', function(){ this.disabled = true; API.ownerReportDelete(rid).then(function(){ rList = rList.filter(function(x){ return x.id !== rid; }); rdraw(); close(); API.ownerOverview().then(function(o){ oBadge(o.reports.fresh); }).catch(function(){}); }).catch(function(){ close(); toast('Check your internet and try again.'); }); }); } });
      return; }
    var ld = e.target.closest('[data-ldel]'); if(ld){ var lid = ld.dataset.ldel, lt = ld.dataset.lt;
      sheetUI({ title:'Delete this lesson?', html:'<p class="lead" style="margin-top:6px">“'+esc(lt)+'” is removed with its file text, questions and every student’s progress on it. This cannot be undone.</p><div class="sh-act"><button class="btn bad-btn block" type="button" id="ldGo">Delete</button></div>',
        onMount:function(s, close){ $('#ldGo', s).addEventListener('click', function(){ var b = this; b.disabled = true; b.textContent = 'Deleting…'; API.ownerDeleteLesson(lid).then(function(){ close(); toast('Lesson deleted.'); storage(); }).catch(function(){ close(); toast('Check your internet and try again.'); }); }); } });
      return; }
    var a = e.target.closest('[data-act]'); if(!a) return;
    if(a.dataset.act === 'oout') ownerLogoutSheet();
    else if(a.dataset.act === 'retry' && body._retry) body._retry();
    else if(a.dataset.act === 'clean'){ a.disabled = true; a.textContent = 'Cleaning…'; API.ownerCleanup().then(function(r){ var n = 0; Object.keys(r.removed).forEach(function(k){ n += r.removed[k]; }); toast(n ? 'Removed ' + fmtNum(n) + ' old rows.' : 'Nothing to clean.'); storage(); }).catch(function(){ a.disabled = false; a.textContent = 'Clean up old data'; toast('Check your internet and try again.'); }); }
  };
  el.addEventListener('click', onClick);
  return function(){ alive = false; clearTimeout(pT); if(stop) stop(); closePops(); el.removeEventListener('click', onClick); };
}
