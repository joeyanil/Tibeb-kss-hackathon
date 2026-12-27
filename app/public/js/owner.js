'use strict';
/* =====================================================================
   OWNER  -  the school owner makes and cancels teacher invite links
   Rules the real server must keep:
   1. Only an account with role = owner can list, create or cancel invites.
   2. An invite works once and expires 2 days after it is made. The owner can cancel it before that.
   3. A cancelled, used or expired link shows the teacher a clear message. It never creates an account.
   4. The owner sees which email used each link, and the teachers who joined.
   ===================================================================== */
function inviteLink(tok){ return location.origin + '/invite/' + tok; }
function invState(i){ return i.cancelledAt ? 'cancelled' : i.usedAt ? 'used' : i.expiresAt < Date.now() ? 'expired' : 'active'; }
/* the invite links tab of the owner's dashboard (the dashboard itself is in admin.js) */
function ownerInvites(el){
  var alive = true, invs = [], teachers = [], tab = 'active', fresh = null, busy = false, school = SCHOOL.name;
  el.innerHTML = '<div id="ownBody"><div class="sk" style="height:60px;border-radius:20px"></div></div>';
  function row(i){
    var st = invState(i), tail = i.id.slice(-4), t = st === 'active' ? 'Expires in ' + timeLeft(i.expiresAt - Date.now()) : st === 'used' ? 'Used by ' + esc(i.usedBy || 'a teacher') + ' · ' + ago(i.usedAt) : st === 'cancelled' ? 'Cancelled ' + ago(i.cancelledAt) : 'Expired ' + ago(i.expiresAt);
    return '<div class="orow"><span class="tile2 '+(st === 'active' ? 't-mat' : 't-phy')+'" aria-hidden="true">'+ic(st === 'used' ? 'check' : st === 'active' ? 'mail' : 'clock')+'</span><span class="meta"><span class="name">Link ending '+esc(tail)+'</span><span class="sub">Made '+ago(i.createdAt).toLowerCase()+' · '+t+'</span></span>'+
      (st === 'active' ? '<span class="oact"><button type="button" class="icon-btn bad" data-cancel="'+esc(i.id)+'" aria-label="Cancel link ending '+esc(tail)+'">'+ic('trash')+'</button></span>' : '')+'</div>';
  }
  function draw(){
    var by = { active:[], used:[], ended:[] }; invs.forEach(function(i){ var s = invState(i); by[s === 'active' ? 'active' : s === 'used' ? 'used' : 'ended'].push(i); });
    var h = '<button type="button" class="btn gold block" data-act="make" style="margin-top:18px"'+(busy ? ' disabled' : '')+'>'+ic('plus')+(busy ? 'Making link…' : 'Create invite link')+'</button>';
    if(fresh){ h += '<section class="card newlink" role="status"><b>New link</b><code>'+esc(inviteLink(fresh.token))+'</code><span class="chip">Works once · expires in '+timeLeft(fresh.expiresAt - Date.now())+'</span><div class="two2"><button type="button" class="btn gold" data-copy="'+esc(fresh.token)+'">'+ic('copy')+'Copy link</button>'+(navigator.share ? '<button type="button" class="btn ghost" data-share="'+esc(fresh.token)+'">Share</button>' : '')+'</div></section>'; }
    h += '<div class="tabs tabs3" role="tablist" aria-label="Invites">'+[['active', 'Active'], ['used', 'Used'], ['ended', 'Ended']].map(function(x){ return '<button type="button" role="tab" aria-selected="'+(tab === x[0])+'" data-tab="'+x[0]+'">'+x[1]+' <em>'+by[x[0]].length+'</em></button>'; }).join('')+'</div>';
    h += by[tab].length ? '<section class="card olist">'+by[tab].map(row).join('')+'</section>' : '<p class="fine" style="margin:18px 0">'+(tab === 'active' ? 'No active links.' : tab === 'used' ? 'No link has been used yet.' : 'Nothing here.')+'</p>';
    h += '<div class="tp-pad" style="height:30px"></div>';
    $('#ownBody', el).innerHTML = h;
  }
  function load(){
    API.listInvites().then(function(r){ if(!alive) return; invs = r; draw(); })
    .catch(function(e){ if(!alive) return; if(e && e.code === 'forbidden') return go('/login'); $('#ownBody', el).innerHTML = '<div class="err" style="margin-top:20px">'+ic('wifi')+'<span>We couldn’t load the invites. Check your internet.</span><button type="button" class="btn" data-act="retry">Try again</button></div>'; });
  }
  load();
  function refresh(){ return API.listInvites().then(function(r){ if(!alive) return; invs = r; draw(); }); }
  var onClick = function(e){
    var t = e.target.closest('[data-tab]'); if(t){ tab = t.dataset.tab; draw(); return; }
    var c = e.target.closest('[data-copy]'); if(c){ copyText(inviteLink(c.dataset.copy)).then(function(){ toast('Link copied.'); }); return; }
    var sh = e.target.closest('[data-share]'); if(sh){ navigator.share({ title:'Tibeb KSS teacher invite', url:inviteLink(sh.dataset.share) }).catch(function(){}); return; }
    var cn = e.target.closest('[data-cancel]'); if(cn){ var tok = cn.dataset.cancel;
      sheetUI({ title:'Cancel this link?', html:'<p class="lead" style="margin-top:6px">Link ending '+esc(tok.slice(-4))+' will stop working.</p><div class="sh-act"><button class="btn bad-btn block" type="button" id="cnGo">Cancel the link</button></div>',
        onMount:function(s, close){ $('#cnGo', s).addEventListener('click', function(){ var b = this; b.disabled = true; b.textContent = 'Cancelling…'; API.cancelInvite(tok).then(function(){ if(fresh && fresh.id === tok) fresh = null; return refresh(); }).then(function(){ close(); toast('Link cancelled.'); }).catch(function(err){ close(); toast(err && err.code === 'cannot_cancel' ? 'That link is no longer active.' : 'Check your internet and try again.'); refresh(); }); }); } });
      return; }
    var a = e.target.closest('[data-act]'); if(!a) return;
    if(a.dataset.act === 'make'){ if(busy) return; busy = true; draw(); API.createInvite().then(function(r){ fresh = r; tab = 'active'; busy = false; return refresh(); }).catch(function(){ busy = false; draw(); toast('Check your internet and try again.'); }); }
    else if(a.dataset.act === 'oout'){ API.logout().then(function(){ toast('You’re logged out.'); layout = null; go('/login'); }); }
    else if(a.dataset.act === 'retry') navigate();
  };
  el.addEventListener('click', onClick);
  return function(){ alive = false; closePops(); el.removeEventListener('click', onClick); };
}

/* TEACHER PAGE 2: about you -> grades -> (stream for 11-12) -> subjects and sections for each class group.
   Subjects depend on the grade (and the stream in 11-12). Chosen freely, no approval. */
function groupLabel(k){ var a = k.split('-'); return 'Grade ' + a[0] + (a[1] ? ' · ' + STREAMS[a[1]].name : ''); }
function groupKeys(S){
  var out = [];
  [9, 10].forEach(function(g){ if(S.grades[g]) out.push(String(g)); });
  [11, 12].forEach(function(g){ if(S.grades[g]) Object.keys(STREAMS).forEach(function(st){ if(S.streams[st]) out.push(g + '-' + st); }); });
  return out;
}
function splitList(t){ return String(t || '').split(/[,،]/).map(function(x){ return x.trim(); }).filter(Boolean); }
/* what we store for one group: subjects = [{k:'math'} | {k:'cte', name:'Web design'} | {k:'other', name:'Drama'}] */
function groupSubjects(g){
  var out = g.subjects.filter(function(k){ return SUBJECTS[k] && k !== 'cte'; }).map(function(k){ return { k:k }; });
  if(g.subjects.indexOf('cte') > -1) splitList(g.cte).forEach(function(n){ out.push({ k:'cte', name:n }); });
  if(g.other) splitList(g.otherText).forEach(function(n){ out.push({ k:'other', name:n }); });
  return out;
}
function subjLabel(x){ return x.k === 'cte' ? 'CTE (' + x.name + ')' : x.k === 'other' ? x.name : SUBJECTS[x.k].name; }
function pageTeacherSetup(el){
  var acc = store.data.account, old = acc.profile || {}, alive = true, busy = false, secs = null;
  var S = { first:old.first || '', last:old.last || '', gender:old.gender || '', grades:{}, streams:{}, groups:{}, open:{} };
  (old.groups ? Object.keys(old.groups) : []).forEach(function(k){
    var a = k.split('-'), og = old.groups[k]; S.grades[a[0]] = true; if(a[1]) S.streams[a[1]] = true;
    var g = { subjects:[], cte:'', other:false, otherText:'', sections:og.sections.slice() };
    og.subjects.forEach(function(x){ if(x.k === 'cte'){ if(g.subjects.indexOf('cte') < 0) g.subjects.push('cte'); g.cte += (g.cte ? ', ' : '') + x.name; } else if(x.k === 'other'){ g.other = true; g.otherText += (g.otherText ? ', ' : '') + x.name; } else g.subjects.push(x.k); });
    S.groups[k] = g;
  });
  /* first-time setup: what is typed is kept on this phone, so a reload or a trip to another app loses nothing */
  var DRAFT = 'tibeb.tsetup', fresh = !old.first;
  if(fresh) try { var dr = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if(dr && dr.email === acc.email && Date.now() - dr.t < 864e5 * 7) S = dr.S; } catch(e){}
  function draft(){ if(fresh) try { localStorage.setItem(DRAFT, JSON.stringify({ email:acc.email, t:Date.now(), S:S })); } catch(e){} }
  function chip(on, attr, label, sq){ return '<button type="button" class="tp-b'+(sq ? ' sq' : '')+'" role="checkbox" aria-checked="'+(on ? 'true' : 'false')+'" '+attr+'>'+ic('check')+label+'</button>'; }
  function sync(){ var keys = groupKeys(S); Object.keys(S.groups).forEach(function(k){ if(keys.indexOf(k) < 0) delete S.groups[k]; }); keys.forEach(function(k){ if(!S.groups[k]) S.groups[k] = { subjects:[], cte:'', other:false, otherText:'', sections:[] }; }); return keys; }
  function secLabel(g){ return g.sections.length ? g.sections.slice().sort().join(', ') : 'Choose sections'; }
  function card(k){
    var g = S.groups[k], a = k.split('-'), list = subjectsFor(a[0], a[1]), list2 = secs && secs[a[0]] || [];
    return '<div class="tp-gr" data-card="'+k+'"><b style="font-size:17px;display:block;margin-bottom:10px">'+groupLabel(k)+'</b><div class="tp-grid">'+
      list.map(function(id){ return chip(g.subjects.indexOf(id) > -1, 'data-sub="'+k+':'+id+'"', SUBJECTS[id].name); }).join('')+chip(g.other, 'data-other="'+k+'"', 'Other')+'</div>'+
      (g.subjects.indexOf('cte') > -1 ? '<div class="field" style="margin-top:12px"><label for="cte-'+k+'">CTE department</label><input class="in" id="cte-'+k+'" data-cte="'+k+'" placeholder="Example: Web design" value="'+esc(g.cte)+'" maxlength="60"><p class="tp-sub" style="margin:6px 0 0">Several? Separate with commas, like Web design, Wood work.</p></div>' : '')+
      (g.other ? '<div class="field" style="margin-top:12px"><label for="oth-'+k+'">Other subject name</label><input class="in" id="oth-'+k+'" data-oth="'+k+'" placeholder="Example: Drama" value="'+esc(g.otherText)+'" maxlength="60"><p class="tp-sub" style="margin:6px 0 0">Several? Separate with commas.</p></div>' : '')+
      '<div style="margin:18px 0 8px"><b id="sl-'+k+'">Sections</b></div>'+
      (secs ? '<div class="tp-ms"><button type="button" class="dd-btn'+(g.sections.length ? '' : ' ph')+'" data-ms="'+k+'" aria-haspopup="dialog" aria-expanded="false" aria-labelledby="sl-'+k+'"><span class="dd-t">'+secLabel(g)+'</span><span class="dd-c" aria-hidden="true">'+ic('chev')+'</span></button></div>' : '<div class="sk" style="height:48px;border-radius:14px"></div>')+'</div>';
  }
  function problem(){
    if(!S.first.trim() || !S.last.trim()) return 'add your name';
    if(!S.gender) return 'pick your picture (man or woman)';
    var gs = [9, 10, 11, 12].filter(function(g){ return S.grades[g]; }); if(!gs.length) return 'pick a grade';
    if((S.grades[11] || S.grades[12]) && !Object.keys(S.streams).length) return 'pick a stream';
    var keys = groupKeys(S);
    for(var i = 0; i < keys.length; i++){ var g = S.groups[keys[i]], n = groupLabel(keys[i]);
      if(!g.subjects.length && !g.other) return 'pick a subject for ' + n;
      if(g.subjects.indexOf('cte') > -1 && !splitList(g.cte).length) return 'type the CTE department for ' + n;
      if(g.other && !splitList(g.otherText).length) return 'type the other subject for ' + n;
      if(!g.sections.length) return 'pick a section for ' + n; }
    return '';
  }
  el.innerHTML = tShell('<h1 class="h1" tabindex="-1">Tell us about you</h1>'+
    '<div class="two field" style="margin-top:20px"><div><label for="tfn">First name</label><input class="in" id="tfn" autocomplete="given-name" maxlength="30" value="'+esc(S.first)+'"></div><div><label for="tln">Last name</label><input class="in" id="tln" autocomplete="family-name" maxlength="30" value="'+esc(S.last)+'"></div></div>'+
    '<div class="field"><span class="lab" id="tg-l">Gender</span><div class="seg2" id="tpGender" role="radiogroup" aria-labelledby="tg-l">'+[['Male','tm'],['Female','tf']].map(function(x){ return '<button type="button" class="pick gp" role="radio" aria-checked="'+(S.gender === x[0])+'" data-tg="'+x[0]+'"><span class="ava" aria-hidden="true">'+avPic(x[1])+'</span><span>'+x[0]+'</span></button>'; }).join('')+'</div></div>'+
    '<section class="tp-sec"><h2>Which grades do you teach?</h2><div class="tp-grid" id="tpG">'+[9, 10, 11, 12].map(function(g){ return chip(!!S.grades[g], 'data-gr="'+g+'"', 'Grade '+g); }).join('')+'</div></section>'+
    '<section class="tp-sec" id="tpStW" style="display:none"><h2>Which streams?</h2><div class="tp-grid" id="tpSt">'+Object.keys(STREAMS).map(function(k){ return chip(!!S.streams[k], 'data-st="'+k+'"', STREAMS[k].name); }).join('')+'</div></section>'+
    '<div id="tpCards"></div>'+
    '<p class="note tp-sum" id="tpSum" aria-live="polite"></p><div id="tpErr"></div><div class="tp-pad"></div>'+
    '<div class="s-bar"><div class="in2"><button class="btn gold block is-off" id="tpGo" type="button" aria-disabled="true">Save and continue '+ic('arrow')+'</button><p class="need" id="tpNeed" aria-live="polite"></p></div></div>');
  var go_ = $('#tpGo', el);
  function cards(){
    closePops();
    var keys = sync(); $('#tpStW', el).style.display = (S.grades[11] || S.grades[12]) ? '' : 'none';
    $('#tpCards', el).innerHTML = keys.length ? '<div class="tp-sec"><h2>Your classes</h2></div>' + keys.map(card).join('') : '';
    refresh();
  }
  function refresh(){
    draft(); var pr = problem(); go_.classList.toggle('is-off', !!pr); go_.setAttribute('aria-disabled', pr ? 'true' : 'false'); $('#tpNeed', el).textContent = '';
    var sum = $('#tpSum', el), keys = groupKeys(S);
    sum.innerHTML = pr ? '' : ic('info')+'<span>'+keys.map(function(k){ var g = S.groups[k]; return '<b>'+groupLabel(k)+'</b>: '+esc(groupSubjects(g).map(subjLabel).join(', '))+' ('+g.sections.length+(g.sections.length === 1 ? ' section' : ' sections')+')'; }).join('<br>')+'</span>';
    sum.style.display = pr ? 'none' : '';
  }
  var onClick = function(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.dataset.tg){ S.gender = b.dataset.tg; $$('[data-tg]', el).forEach(function(x){ x.setAttribute('aria-checked', x === b ? 'true' : 'false'); }); refresh(); return; }
    if(b.dataset.gr){ var g = b.dataset.gr; if(S.grades[g]) delete S.grades[g]; else S.grades[g] = true; b.setAttribute('aria-checked', !!S.grades[g]); cards(); return; }
    if(b.dataset.st){ var s2 = b.dataset.st; if(S.streams[s2]) delete S.streams[s2]; else S.streams[s2] = true; b.setAttribute('aria-checked', !!S.streams[s2]); cards(); return; }
    if(b.dataset.sub){ var p = b.dataset.sub.split(':'), G = S.groups[p[0]], i = G.subjects.indexOf(p[1]); if(i > -1) G.subjects.splice(i, 1); else G.subjects.push(p[1]); if(p[1] === 'cte'){ cards(); var inp = $('#cte-' + p[0], el); if(inp && i < 0) inp.focus(); return; } b.setAttribute('aria-checked', i < 0); M.pop(b); refresh(); return; }
    if(b.dataset.other){ var G2 = S.groups[b.dataset.other]; G2.other = !G2.other; cards(); var o = $('#oth-' + b.dataset.other, el); if(o && G2.other) o.focus(); return; }
    if(b.dataset.ms){
      var mk = b.dataset.ms, open0 = POPS.some(function(h){ return h.anchor === b; }); if(open0){ closePops(); return; }
      var G4 = S.groups[mk];
      multiPick(b, { title:'Tick every section you teach', options:(secs[mk.split('-')[0]] || []).slice(), values:function(){ return G4.sections; }, set:function(v){ G4.sections = v.slice(); $('.dd-t', b).textContent = secLabel(G4); b.classList.toggle('ph', !v.length); refresh(); } });
      return;
    }
    if(b.dataset.sec){ var q = b.dataset.sec.split(':'), a = S.groups[q[0]].sections, j = a.indexOf(q[1]); if(j > -1) a.splice(j, 1); else a.push(q[1]); b.setAttribute('aria-checked', j < 0); var mb2 = $('[data-ms="'+q[0]+'"]', el); if(mb2){ $('.dd-t', mb2).textContent = secLabel(S.groups[q[0]]); mb2.classList.toggle('ph', !a.length); } var all = $('[data-all="'+q[0]+'"]', el); if(all) all.textContent = a.length === (secs[q[0].split('-')[0]] || []).length ? 'Clear' : 'Select all'; refresh(); return; }
    if(b.dataset.all){ var k = b.dataset.all, list = secs[k.split('-')[0]] || [], G3 = S.groups[k]; G3.sections = G3.sections.length === list.length ? [] : list.slice(); cards(); return; }
    if(b.id === 'tpGo') save();
  };
  function save(){
    if(busy) return; var pr = problem(); if(pr){ toast('To continue, ' + pr + '.'); return; }
    var out = { first:S.first.trim(), last:S.last.trim(), gender:S.gender, groups:{} };
    groupKeys(S).forEach(function(k){ out.groups[k] = { subjects:groupSubjects(S.groups[k]), sections:S.groups[k].sections.slice().sort() }; });
    busy = true; go_.disabled = true; go_.textContent = 'Saving…';
    API.saveTeacherProfile(out).then(function(r){ try { localStorage.removeItem(DRAFT); } catch(e){} if(!alive) return; store.data.account.profile = r.profile; store.save(); toast('Saved. Welcome, ' + r.profile.first + '.'); go('/t/'); })
    .catch(function(){ if(!alive) return; busy = false; go_.disabled = false; go_.innerHTML = 'Save and continue '+ic('arrow'); $('#tpErr', el).innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t save. Check your internet and try again.</span></div>'; });
  }
  el.addEventListener('click', onClick);
  var onInput = function(e){ var t = e.target;
    if(t.id === 'tfn') S.first = t.value; else if(t.id === 'tln') S.last = t.value; else if(t.dataset.cte) S.groups[t.dataset.cte].cte = t.value; else if(t.dataset.oth) S.groups[t.dataset.oth].otherText = t.value; else return; refresh(); };
  el.addEventListener('input', onInput);
  API.getGrades().then(function(g){ if(!alive) return; secs = g; cards(); }).catch(function(){ if(alive) $('#tpCards', el).innerHTML = '<div class="err" style="margin-top:20px">'+ic('wifi')+'<span>We couldn’t load the sections. Reload to try again.</span></div>'; });
  var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.t-top,.h1,.lead,.field,.tp-sec'); cards();
  return function(){ alive = false; el.removeEventListener('click', onClick); el.removeEventListener('input', onInput); };
}
function addPwSheet(){
  sheetUI({ title:'Add a password', focus:'#ap1', html:
    '<p class="lead" style="margin-top:6px">Add a password to also log in with your email.</p>'+pwFieldHtml('ap1', 'New password', 'new-password', true, '(at least 8 characters)')+
    '<div id="apErr" aria-live="polite"></div><div class="sh-act"><button class="btn gold block" type="button" id="apGo">Save password</button><button class="btn link" type="button" data-sh="close">Cancel</button></div>',
    onMount:function(sh, close){
      var b = bindPw(sh, 'ap1', function(){ fieldMsg(sh, 'ap1', ''); $('#apErr', sh).innerHTML = ''; }), btn = $('#apGo', sh), busy = false;
      btn.addEventListener('click', function(){
        if(busy) return; var m = pwProblem(b.value); fieldMsg(sh, 'ap1', m); if(m){ b.focus(); return; }
        busy = true; btn.disabled = true; btn.textContent = 'Saving…';
        API.setPassword(b.value).then(function(){ store.data.account.hasPassword = true; store.save(); close(); toast('Password added.'); layout = null; navigate(); })
        .catch(function(){ busy = false; btn.disabled = false; btn.textContent = 'Save password'; $('#apErr', sh).innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t save that. Check your internet and try again.</span></div>'; });
      });
    } });
}

function arow(act, icon, title, sub, danger){
  return '<button class="arow'+(danger ? ' danger' : '')+'" type="button" data-act="'+act+'"><span class="ic2" aria-hidden="true">'+ic(icon)+'</span><span class="tx"><b>'+title+'</b>'+(sub ? '<small>'+sub+'</small>' : '')+'</span>'+ic('chev')+'</button>';
}

/* ---- forgot password: ask, then "check your email" ---- */
function pageForgot(el){
  var alive = true, tick = null, S = { email:'', until:0 };
  function shell(inner){ return '<div class="setup page"><header class="s-head"><a class="icon-btn" href="/login" aria-label="Back to log in">'+ic('back')+'</a></header><main class="s-wrap" style="padding-bottom:48px">'+inner+'</main></div>'; }
  function form(){
    clearInterval(tick);
    el.innerHTML = shell('<h1 class="h1" tabindex="-1">Reset your password</h1>'+
      '<form id="ff" novalidate><div class="field"><label for="fem">Email</label><input class="in" id="fem" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" aria-describedby="fem-m" value="'+esc(S.email)+'"><p class="msg" id="fem-m" role="alert"></p></div><div id="fErr" aria-live="polite"></div>'+
      '<button class="btn gold block" id="fsub" type="submit" style="margin-top:22px">Send reset link</button></form><p class="alt">Remembered it? <a href="/login">Log in</a></p>');
    var em = $('#fem'), fs = $('#fsub');
    em.addEventListener('input', function(){ fieldMsg(el, 'fem', ''); $('#fErr').innerHTML = ''; });
    $('#ff').addEventListener('submit', function(e){
      e.preventDefault(); var v = em.value.trim(); S.email = v;
      var m = !v ? 'Please type your email.' : !EMAIL_RE.test(v) ? 'That email doesn’t look right.' : ''; fieldMsg(el, 'fem', m); if(m){ em.focus(); return; }
      fs.disabled = true; fs.textContent = 'Sending…';
      send(v, function(msg){ fs.disabled = false; fs.textContent = 'Send reset link'; $('#fErr').innerHTML = '<div class="err" style="margin-top:14px">'+ic('info')+'<span>'+msg+'</span></div>'; M.shake($('#fErr .err')); });
    });
    var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.s-head,.s-wrap>*,.s-wrap form>*');
  }
  function send(v, onErr){
    return API.requestReset(v).then(function(r){ if(!alive) return; S.until = Date.now() + 45000; sent(r); })
    .catch(function(err){ if(!alive) return; onErr(err && err.code === 'wait' ? 'Please wait '+err.seconds+' seconds before asking again.' : 'Something went wrong. Check your internet and try again.'); });
  }
  function sent(r){
    clearInterval(tick);
    el.innerHTML = shell('<div class="sent"><span class="tile" aria-hidden="true">'+ic('mail')+'</span><h1 class="h1" tabindex="-1">'+(CONFIG.mail ? 'Check your email' : 'Email is off')+'</h1><p class="lead">'+(CONFIG.mail ? 'If there is an account for <b>'+esc(S.email)+'</b>, we sent a link. It works for 24 hours.' : 'Email is not switched on for '+esc(SCHOOL.name)+' yet, so no link could be sent. Ask the school to reset your password.')+'</p></div>'+
      (CONFIG.mail ? '<p class="hint" style="margin-top:14px;font-size:13px;color:var(--ink-2);text-align:center">Check spam too. Google accounts have no password.</p>' : '')+
      '<div style="display:grid;gap:10px;margin-top:22px"><button class="btn ghost block" id="rs" type="button" disabled>Send again</button><button class="btn link" id="df" type="button">Use a different email</button><a class="btn link" href="/login">Back to log in</a></div>');
    var rs = $('#rs');
    function paint(){ var left = Math.ceil((S.until - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? 'Send again in '+left+'s' : 'Send again'; if(left <= 0) clearInterval(tick); }
    paint(); tick = setInterval(paint, 1000);
    rs.addEventListener('click', function(){ rs.disabled = true; rs.textContent = 'Sending…'; send(S.email, function(msg){ toast(msg); paint(); }); });
    $('#df').addEventListener('click', form);
    var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.s-head,.s-wrap>*');
  }
  form();
  return function(){ alive = false; clearInterval(tick); };
}
/* ---- reset password: the page the email link opens ---- */
function pageReset(el, token){
  var alive = true;
  function shell(inner){ return '<div class="setup page"><header class="s-head"><a class="icon-btn" href="/login" aria-label="Back to log in">'+ic('back')+'</a></header><main class="s-wrap" style="padding-bottom:48px">'+inner+'</main></div>'; }
  el.innerHTML = shell('<span class="sk" style="display:block;width:70%;height:30px"></span><span class="sk" style="display:block;width:90%;height:16px;margin-top:14px"></span><span class="sk" style="display:block;height:56px;border-radius:16px;margin-top:34px"></span>');
  function bad(){
    el.innerHTML = shell('<div class="sent"><span class="tile" aria-hidden="true">'+ic('info')+'</span><h1 class="h1" tabindex="-1">This link doesn’t work any more</h1><p class="lead">Reset links work once, for 24 hours. Ask for a new one.</p></div>'+
      '<div style="display:grid;gap:10px;margin-top:22px"><a class="btn gold block" href="/forgot">Send me a new link</a><a class="btn link" href="/login">Back to log in</a></div>');
    var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.s-head,.s-wrap>*');
  }
  function form(email){
    el.innerHTML = shell('<h1 class="h1" tabindex="-1">Choose a new password</h1><p class="lead">For <b>'+esc(email)+'</b>.</p><form id="rf" novalidate>'+pwFieldHtml('np', 'New password', 'new-password', true, '(at least 8 characters)')+pwFieldHtml('np2', 'Confirm new password', 'new-password', false)+'<div id="rErr" aria-live="polite"></div><button class="btn gold block" id="rsub" type="submit" style="margin-top:22px">Save new password</button></form>');
    var np = bindPw(el, 'np', function(){ fieldMsg(el, 'np', ''); $('#rErr').innerHTML = ''; }), np2 = bindPw(el, 'np2', function(){ fieldMsg(el, 'np2', ''); $('#rErr').innerHTML = ''; }), sub = $('#rsub'), busy = false;
    $('#rf').addEventListener('submit', function(e){
      e.preventDefault(); if(busy) return; var m = pwProblem(np.value); fieldMsg(el, 'np', m); if(m){ np.focus(); return; }
      var m2 = !np2.value ? 'Type the new password again.' : np2.value !== np.value ? 'The two passwords don’t match.' : ''; fieldMsg(el, 'np2', m2); if(m2){ np2.focus(); return; }
      busy = true; sub.disabled = true; sub.textContent = 'Saving…';
      API.resetPassword(token, np.value).then(function(r){ if(!alive) return; authDone(r.account, r, 'Password changed. You’re logged in.'); })
      .catch(function(err){
        if(!alive) return; if(err && err.code === 'expired'){ bad(); return; }
        busy = false; sub.disabled = false; sub.textContent = 'Save new password'; var reused = err && err.code === 'password_reused'; $('#rErr').innerHTML = '<div class="err" style="margin-top:14px">'+ic(reused ? 'info' : 'wifi')+'<span>'+(reused ? 'You used this password before. Choose a new one.' : 'Something went wrong. Check your internet and try again.')+'</span></div>';
      });
    });
    var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.s-head,.s-wrap>*,.s-wrap form>*'); np.focus();
  }
  API.checkReset(token).then(function(r){ if(alive) form(r.email); }).catch(function(){ if(alive) bad(); });
  return function(){ alive = false; };
}

function pageAuth(el, mode){
  var login = mode === 'login', p = store.data.profile, alive = true;
  var S = { email:'', pw:'', touched:{}, busy:false, show:false };
  el.innerHTML =
  '<div class="setup page"><header class="s-head"><a class="icon-btn" href="'+(p ? '/account' : '/')+'" aria-label="Go back">'+ic('back')+'</a></header>'+
  '<main class="s-wrap" style="padding-bottom:48px"><h1 class="h1" tabindex="-1">'+(login ? 'Log in' : 'Create your account')+'</h1>'+
  (!login && p ? '<p class="note">'+ic('check')+'<span>Your progress as <b>'+esc(p.firstName+' '+p.lastName)+'</b> (Grade '+esc(p.grade)+' · '+esc(p.section)+') will move into your account.</span></p>' : '')+
  (CONFIG.googleClientId ? '<div id="gbtn" class="gbtn" style="margin-top:22px"></div><div class="or"><span>or use your email</span></div>' : '')+
  '<form id="af" novalidate>'+
    '<div class="field" style="margin-top:14px"><label for="em">Email</label><input class="in" id="em" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" aria-describedby="em-m"><p class="msg" id="em-m" role="alert"></p><p class="suggest" id="em-s" aria-live="polite"></p></div>'+
    '<div class="field"><label for="pw">Password'+(login ? '' : ' <small>(at least 8 characters)</small>')+'</label><div class="pw"><input class="in" id="pw" type="password" autocomplete="'+(login ? 'current-password' : 'new-password')+'" aria-describedby="pw-m"><button type="button" class="pwt" id="pwt" aria-pressed="false" aria-label="Show password">'+ic('eye')+'</button></div><p class="msg" id="pw-m" role="alert"></p>'+(login ? '<p class="forgot-row"><a href="/forgot">Forgot your password?</a></p>' : '<div class="pws" id="pws" aria-live="polite"></div>')+'</div>'+
    '<div id="aErr" aria-live="polite"></div>'+
    '<button class="btn gold block" id="sub" type="submit" style="margin-top:22px">'+(login ? 'Log in' : 'Create account')+'</button>'+
  '</form>'+
  '<p class="alt">'+(login ? 'New here? <a href="/signup">Create an account</a>' : 'Already have an account? <a href="/login">Log in</a>')+'</p>'+(p ? '' : '<p class="alt">Just want to try it? <a href="/setup">Continue as a guest</a></p>')+'</main></div>';
  var em = $('#em'), pw = $('#pw'), sub = $('#sub');
  function emErr(){ var v = em.value.trim(); return !v ? 'Please type your email.' : !EMAIL_RE.test(v) ? 'That email doesn’t look right.' : ''; }
  function pwErr(){ var v = pw.value; return !v ? 'Please type your password.' : login ? '' : pwProblem(v); }
  function show(id, input, msg){ $('#'+id).textContent = msg; input.classList.toggle('bad', !!msg); input.setAttribute('aria-invalid', msg ? 'true' : 'false'); }
  bindEmail(em, $('#em-s'), function(showIt){ var m = emErr(); if(showIt){ S.touched.em = true; show('em-m', em, m); } return m; }, pw);
  pw.addEventListener('blur', function(){ if(!pw.value) return; S.touched.pw = true; show('pw-m', pw, pwErr()); });
  em.addEventListener('input', function(){ $('#aErr').innerHTML = ''; });
  pw.addEventListener('input', function(){ if(S.touched.pw) show('pw-m', pw, pwErr()); $('#aErr').innerHTML = ''; });
  $('#pwt').addEventListener('click', function(){ S.show = !S.show; pw.type = S.show ? 'text' : 'password'; this.innerHTML = ic(S.show ? 'eyeoff' : 'eye'); this.setAttribute('aria-pressed', S.show); this.setAttribute('aria-label', S.show ? 'Hide password' : 'Show password'); pw.focus(); });
  var pws = $('#pws');
  if(pws) pw.addEventListener('input', function(){ pws.innerHTML = strengthHtml(pw.value); });
  function busy(on, label){ S.busy = on; sub.disabled = on; sub.textContent = on ? label : (login ? 'Log in' : 'Create account'); }
  function fail(msg){ busy(false); $('#aErr').innerHTML = '<div class="err" style="margin-top:14px">'+ic('info')+'<span>'+msg+'</span></div>'; M.shake($('#aErr .err')); }
  function done(account, r){
    layout = null; homeCache = null; subjCache = {};
    if(account && account.role === 'teacher'){ toast('Welcome back.'); go(account.verified === false ? '/t/confirm' : '/t/'); return; }
    if(account && account.role === 'owner'){ go('/owner'); return; }
    if(!store.data.profile){ go('/setup'); return; }
    toast(login ? 'Welcome back.' : (account && account.verified === false) ? 'Account created. Check your email to confirm it.' : 'Account created. Your progress is saved.'); go('/');
  }
  /* a brand-new student (no guest progress to keep): the account is only made once the 6-digit code from the email is typed */
  var codeTick = null;
  var PEND = 'tibeb.pend';
  function pendSet(email, until){ try{ localStorage.setItem(PEND, JSON.stringify({ email:email, until:until, t:Date.now() })); }catch(e){} }
  function pendClear(){ try{ localStorage.removeItem(PEND); }catch(e){} }
  function codeStep(email, resumeUntil){
    busy(false);
    var wrap = $('.s-wrap', el), kids = Array.prototype.slice.call(wrap.children), until = resumeUntil || Date.now() + 45000, sending = false, checking = false;
    pendSet(email, until);
    kids.forEach(function(k){ k.style.display = 'none'; });
    var box = document.createElement('div'); box.id = 'codeBox';
    box.innerHTML = '<div class="sent"><span class="tile" aria-hidden="true">'+ic('mail')+'</span><h1 class="h1" tabindex="-1">Check your email</h1><p class="lead">We sent a 6-digit code to <b>'+esc(email)+'</b>.</p></div>'+
      '<form id="cf" novalidate><div class="field"><label for="ccode">6-digit code</label><input class="in" id="ccode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-describedby="ccode-m"><p class="msg" id="ccode-m" role="alert"></p></div><div id="cErr" aria-live="polite"></div>'+
      '<button class="btn gold block" id="csub" type="submit" style="margin-top:20px">Confirm</button></form>'+
      '<p class="hint" style="margin-top:14px;font-size:13px;color:var(--ink-2)">Check spam too. The code works for 24 hours.</p>'+
      '<div style="display:grid;gap:10px;margin-top:22px"><button class="btn ghost block" id="crs" type="button" disabled>Send the code again</button><button class="btn link" id="cback" type="button">Use a different email</button></div>';
    wrap.appendChild(box);
    var inp = $('#ccode', box), csub = $('#csub', box), rs = $('#crs', box);
    function cErr(text){ $('#cErr', box).innerHTML = '<div class="err" style="margin-top:14px">'+ic('info')+'<span>'+text+'</span></div>'; M.shake($('#cErr .err', box)); }
    function paint(){ var left = Math.ceil((until - Date.now()) / 1000); rs.disabled = left > 0 || sending; rs.textContent = left > 0 ? 'Send again in '+left+'s' : 'Send the code again'; if(left <= 0) clearInterval(codeTick); }
    clearInterval(codeTick); paint(); codeTick = setInterval(paint, 1000);
    inp.addEventListener('input', function(){ inp.value = inp.value.replace(/\D/g, '').slice(0, 6); $('#cErr', box).innerHTML = ''; fieldMsg(box, 'ccode', ''); });
    $('#cf', box).addEventListener('submit', function(e){
      e.preventDefault(); if(checking) return;
      if(inp.value.length !== 6){ fieldMsg(box, 'ccode', 'Type the 6 digits from the email.'); inp.focus(); return; }
      checking = true; csub.disabled = true; csub.textContent = 'Checking…';
      API.joinVerify(email, inp.value).then(function(r){ if(!alive) return; clearInterval(codeTick); pendClear(); toast('Email confirmed. Add your name and class to finish.'); done(r.account, r); })
      .catch(function(err){
        if(!alive) return; checking = false; csub.disabled = false; csub.textContent = 'Confirm'; var c = err && err.code;
        cErr(c === 'bad_code' ? 'That code isn’t right. Check the email and try again.' : c === 'too_many' ? (pendClear(), 'Too many wrong tries. Tap “Use a different email” and start again.') : c === 'expired' ? 'That code has expired. Tap “Send the code again”.' : c === 'exists' ? 'There’s already an account with that email. <a href="/login" style="color:var(--blue);font-weight:700">Log in</a> instead.' : 'Something went wrong. Check your internet and try again.');
      });
    });
    rs.addEventListener('click', function(){
      if(sending) return; sending = true; rs.disabled = true; rs.textContent = 'Sending…';
      API.joinResend(email).then(function(){ sending = false; if(!alive) return; toast('We sent a new code.'); until = Date.now() + 45000; pendSet(email, until); clearInterval(codeTick); paint(); codeTick = setInterval(paint, 1000); })
      .catch(function(err){ sending = false; if(!alive) return; paint(); toast(err && err.code === 'wait' ? 'Please wait '+err.seconds+' seconds.' : err && err.code === 'expired' ? 'Go back and start again.' : 'Couldn’t send. Check your internet.'); });
    });
    $('#cback', box).addEventListener('click', function(){ pendClear(); clearInterval(codeTick); box.remove(); kids.forEach(function(k){ k.style.display = ''; }); em.focus(); });
    inp.focus({ preventScroll:true }); M.enter(el, '#codeBox .sent,#codeBox form>*,#codeBox .rules2>li');
  }
  $('#af').addEventListener('submit', function(e){
    e.preventDefault(); if(S.busy) return;
    S.touched.em = S.touched.pw = true; var a = emErr(), b = pwErr(); show('em-m', em, a); show('pw-m', pw, b);
    if(a){ em.focus(); return; } if(b){ pw.focus(); return; }
    busy(true, login ? 'Logging in…' : 'Creating your account…');
    (login ? API.login(em.value.trim(), pw.value) : p ? API.signup(em.value.trim(), pw.value) : API.joinStart(em.value.trim(), pw.value)).then(function(r){ if(!alive) return; if(r.sent){ codeStep(em.value.trim()); return; } done(r.account, r); })
    .catch(function(err){ if(!alive) return; fail(err && err.code === 'locked' ? 'Too many tries. Please wait a minute, or reset your password.' : err && err.code === 'google' ? 'This account uses Google. Tap “Continue with Google”.' : err && err.code === 'bad' ? 'That email or password isn’t right. Please try again.' : err && err.code === 'exists' ? 'There’s already an account with that email. Try logging in instead.' : 'Something went wrong. Check your internet and try again.'); });
  });
  googleButton($('#gbtn', el), function(credential){
    if(S.busy) return; busy(true, 'Signing in with Google…');
    API.google(credential).then(function(r){ if(!alive) return; if(r.isNew){ googleDone(r); return; } done(r.account, r); }).catch(function(err){ if(!alive) return; fail(err && err.code === 'forbidden' ? 'This Google account can’t be used here.' : 'Something went wrong. Check your internet and try again.'); });
  });
  var h = $('.h1', el); if(h) h.focus({ preventScroll:true });
  M.enter(el, '.s-head, .s-wrap>*:not(form), .s-wrap form>*');
  if(!login && !p){   // came back after leaving (for example to read the email): show the code page again
    try{ var pd = JSON.parse(localStorage.getItem(PEND) || 'null'); if(pd && pd.email && Date.now() - pd.t < 864e5) codeStep(pd.email, pd.until); else if(pd) pendClear(); }catch(e){}
  }
  return function(){ alive = false; clearInterval(codeTick); };
}
function pageAccount(el){
  var p = store.data.profile, alive = true, accSoft = false, topics = null;
  function stats(){
    var o = overall(topics);
    return { n:o.started, avg:o.pct, rounds:Object.keys(store.data.runs || {}).reduce(function(a, k){ return a + (store.data.runs[k].sessions || 0); }, 0) };
  }
  function tile(icon, label, value){ return '<div class="idc-t"><span class="ic2" aria-hidden="true">'+icon+'</span><dt>'+label+'</dt><dd>'+value+'</dd></div>'; }
  function drow(icon, label, value, extra){
    return '<div class="drow"><span class="ic2" aria-hidden="true">'+icon+'</span><span class="dv"><small>'+label+'</small><b>'+value+'</b></span>'+(extra || '')+'</div>';
  }
  function accountBlock(acc){
    if(!acc) return '<div class="keep"><b>Keep your progress</b><p>Save it with Google or an email.</p><div style="display:grid;gap:10px">'+(CONFIG.googleClientId ? '<div id="gbtn"></div>' : '')+'<a class="btn gold" href="/signup">Create an account</a></div></div><button class="btn ghost block" style="margin-top:14px" data-act="logout">'+ic('logout')+'Log out</button>';
    var google = acc.provider === 'google', ver = acc.verified !== false, hasPw = google ? !!acc.hasPassword : true;
    return (ver ? '' : '<div class="verify"><b>Confirm your email</b><p>We sent a link to '+esc(acc.email)+'. Confirm it to keep access to your account.</p><button class="btn ghost sm" type="button" data-act="resend">Send the email again</button></div>')+
      '<div class="list dl">'+drow(ic('mail'), 'Email', esc(acc.email)+'<span class="vbadge '+(ver ? 'ok' : 'no')+'">'+(ver ? 'Confirmed' : 'Not confirmed')+'</span>')+drow(ic('lock'), 'You sign in with', google ? (hasPw ? 'Google, or email and password' : 'Google') : 'Email and password')+'</div>'+
      '<div class="card" style="overflow:hidden;margin-top:14px">'+(hasPw ? arow('chpw', 'key', 'Change password', '') : arow('addpw', 'key', 'Add a password', ''))+'</div>'+
      '<button class="btn ghost block" style="margin-top:14px" data-act="logout">'+ic('logout')+'Log out</button>';
  }
  function draw(){
    p = store.data.profile; var acc = store.data.account, st = stats();
    el.innerHTML = '<div class="page">'+
    '<section class="prof" aria-label="Your profile">'+ORBS+'<span class="ava l" aria-hidden="true">'+avInner(p)+'</span>'+
      '<h1 class="pname" tabindex="-1">'+esc(p.firstName+' '+p.lastName)+'</h1><p class="school">'+esc(SCHOOL.name)+'</p>'+
      '<div class="chips"><span class="chip dk">Grade '+esc(p.grade)+'</span>'+(p.stream && STREAMS[p.stream] ? '<span class="chip dk">'+STREAMS[p.stream].name+'</span>' : '')+'<span class="chip dk">Section '+esc(p.section)+'</span>'+(p.gender ? '<span class="chip dk">'+esc(p.gender)+'</span>' : '')+'</div>'+
      '<button class="btn light sm" data-act="look">'+ic('edit')+'Change my look</button></section>'+
    '<div class="stats3"><div class="stat"><b class="num"><span class="cnt" data-to="'+st.n+'">'+st.n+'</span></b><span>Topics started</span></div><div class="stat"><b class="num"><span class="cnt" data-to="'+st.avg+'">'+st.avg+'</span>%</b><span>Grade mastery</span></div><div class="stat"><b class="num">'+streakNum(store.data.bestStreak)+'</b><span>Highest streak</span></div></div>'+
    '<div class="sec-h"><h2>Student code</h2></div><div class="idc-code" style="box-shadow:var(--clay);background:var(--surface)"><span><b class="code">'+esc(store.data.guestId)+'</b></span><button class="btn ghost sm" data-act="copy" aria-label="Copy your student code">'+ic('copy')+'Copy</button></div>'+
    '<div class="sec-h"><h2>Settings</h2></div><div class="card setcard">'+prefHtml()+'</div>'+
    '<div class="sec-h"><h2>Your account</h2></div>'+accountBlock(acc)+
    '<div class="sec-h"><h2>Help</h2></div><div class="card" style="overflow:hidden">'+arow('howmeter', 'spark', 'How your meter works', '')+arow('about', 'info', 'About Tibeb KSS', '')+'</div>'+
    '<div class="sec-h"><h2>Your data</h2></div><div class="card" style="overflow:hidden">'+arow('delete', 'trash', 'Delete my data', '', true)+'</div>'+
    '<p class="fine">Tibeb KSS · Version '+APP.version+' · Kilinto Secondary School</p></div>';
    M.accountIn(el, accSoft); accSoft = true;
    googleButton($('#gbtn', el), function(credential){
      API.google(credential).then(function(r){ if(!alive) return; googleDone(r, 'Your progress is saved to your Google account.'); })
        .catch(function(){ toast('Google sign-in didn’t work. Check your internet and try again.'); });
    });
  }
  var onClick = function(e){
    if(prefClick(e, el)) return;
    var ac = e.target.closest('[data-act]'), an = ac && ac.dataset.act;
    if(an === 'howmeter'){ howMeterSheet(); return; } if(an === 'about'){ aboutSheet(); return; }
    if(an === 'delete'){ deleteSheet(); return; } if(an === 'chpw'){ changePwSheet(); return; } if(an === 'addpw'){ addPwSheet(); return; }
    if(an === 'resend'){
      ac.disabled = true;
      API.resendVerification().then(function(){
        toast('We sent the email again.'); var left = 45; ac.textContent = 'Send again in 45s';
        var t = setInterval(function(){ left--; if(!document.body.contains(ac)){ clearInterval(t); return; } if(left <= 0){ clearInterval(t); ac.disabled = false; ac.textContent = 'Send the email again'; return; } ac.textContent = 'Send again in '+left+'s'; }, 1000);
      }).catch(function(err){ ac.disabled = false; toast(err && err.code === 'wait' ? 'Please wait '+err.seconds+' seconds.' : 'Couldn’t send. Check your internet.'); });
      return;
    }
    if(e.target.closest('[data-act="logout"]')){ doLogout(); return; }
    if(an === 'look'){ avatarSheet(); return; }
    if(e.target.closest('[data-act="copy"]')){
      var c = store.data.guestId;
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(c) : Promise.reject()).then(function(){ M.pop($('[data-act="copy"]', el)); toast('Code copied.'); }).catch(function(){ toast('Couldn’t copy. Please select the code instead.'); });
    }
  };
  el.addEventListener('click', onClick); draw();
  API.getProgress().then(function(d){ if(alive){ topics = d.topics; draw(); } }).catch(function(){});
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}



/* The link in the "Confirm your email" message: /confirm/<token> */
function pageConfirm(el, token){
  var alive = true;
  el.innerHTML = '<div class="setup page"><main class="s-wrap" style="padding-top:64px"><div class="boot" role="status" aria-live="polite"><div class="spin" aria-hidden="true"></div></div></main></div>';
  function show(ok){
    if(!alive) return;
    var acct = store.data.account, next = acct ? (acct.role === 'teacher' ? '/t/' : '/') : '/login';
    el.innerHTML = '<div class="setup page"><main class="s-wrap" style="padding-top:64px"><h1 class="h1" tabindex="-1">'+(ok ? 'Email confirmed' : 'This link no longer works')+'</h1>'+
      '<p class="lead">'+(ok ? 'Your email is confirmed.' : 'It was already used or it expired. Log in and ask for a new one from Account.')+'</p>'+
      '<a class="btn gold block" href="'+next+'" style="margin-top:22px">'+(acct ? 'Continue' : 'Log in')+'</a></main></div>';
  }
  API.confirmEmail(token).then(function(){ return API.me().catch(function(){}); }).then(function(){ show(true); }).catch(function(){ show(false); });
  return function(){ alive = false; };
}
