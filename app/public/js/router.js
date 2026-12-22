'use strict';
/* =====================================================================
   4. ROUTER  -  real paths (/login, /t/lessons ...); the page never reloads
   ===================================================================== */
var cleanup = null, layout = null, lastPath = '', homeCache = null, flow = { justRegistered:false };
var NAV = [
  { key:'home', href:'/', label:'Home', icon:'home' },
  { key:'tests', href:'/tests', label:'Tests', icon:'target' },
  { key:'progress', href:'/progress', label:'Progress', icon:'chart' },
  { key:'account', href:'/account', label:'Account', icon:'user' }
];
var navigating = false;
/* go('/login') changes the address and shows the page. A redirect made while a page is being chosen replaces the entry, so Back never loops. */
function go(p){ if(location.pathname === p){ navigate(); return; } try{ history[navigating ? 'replaceState' : 'pushState']({}, '', p); }catch(e){ location.href = p; return; } navigate(); }
document.addEventListener('click', function(e){
  if(e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  var a = e.target.closest && e.target.closest('a[href]'); if(!a || a.target || a.hasAttribute('download')) return;
  var h = a.getAttribute('href'); if(!h || h.charAt(0) !== '/' || h.charAt(1) === '/' || h.indexOf('/api/') === 0) return;
  e.preventDefault(); go(h);
});
window.addEventListener('popstate', navigate);
function initials(p){ return ((p.firstName||'?').charAt(0) + (p.lastName||'').charAt(0)).toUpperCase(); }
function shortName(p){ return p.firstName + ' ' + (p.lastName||'').charAt(0) + '.'; }

function navigate(){
  navigating = true; try{ navigateNow(); } finally{ navigating = false; }
  window.dispatchEvent(new Event('tibeb:nav'));
}
function navigateNow(){
  closePops();
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var hasProfile = !!(store.data.profile && store.data.guestId);
  var openPaths = { '/':1, '/welcome':1, '/setup':1, '/login':1, '/signup':1, '/forgot':1, '/teachers':1 };
  var acct = store.data.account, isTeacher = !!(acct && acct.role === 'teacher'), teacherPath = path === '/t' || path.indexOf('/t/') === 0;
  var isOwner = !!(acct && acct.role === 'owner');
  var ownerPath = path === '/owner' || path.indexOf('/owner/') === 0;
  if(ownerPath && !isOwner){ return go('/login'); }
  if(isOwner && !ownerPath && path.indexOf('/invite/') !== 0){ return go('/owner'); }
  if(teacherPath && !isTeacher){ return go('/login'); }
  if(isTeacher && !teacherPath && path.indexOf('/invite/') !== 0 && path.indexOf('/confirm/') !== 0 && path !== '/forgot' && path.indexOf('/reset/') !== 0){ return go(acct.verified === false ? '/t/confirm' : '/t/'); }
  if(isTeacher && teacherPath && acct.verified === false && path !== '/t/confirm'){ return go('/t/confirm'); }
  if(isTeacher && teacherPath && path !== '/t/confirm' && path !== '/t/setup' && !(acct.profile && acct.profile.groups && acct.profile.gender)){ return go('/t/setup'); }
  if(!hasProfile && !openPaths[path] && path.indexOf('/reset/') !== 0 && path.indexOf('/invite/') !== 0 && path.indexOf('/confirm/') !== 0 && !isTeacher && !isOwner){ return go('/'); }
  if(path === '/welcome'){ return go('/'); }
  if(hasProfile && path === '/setup'){ return go('/'); }
  if(store.data.account && (path === '/login' || path === '/signup')){ return go('/'); }
  if(path === '/ready' && !flow.justRegistered){ return go('/'); }
  if(typeof cleanup === 'function'){ try{ cleanup(); }catch(e){} cleanup = null; }
  M.reset();
  var curHash = location.pathname; if(flow.cur !== curHash){ flow.prevHash = flow.cur || '/'; flow.cur = curHash; }
  var homeish = function(x){ return x === '/' || x.indexOf('/subject/') === 0; };
  if(!(homeish(path) && homeish(lastPath))) window.scrollTo(0,0);
  flow.soft = homeish(path) && homeish(lastPath) && layout === 'app';
  lastPath = path;
  // Search engines: only the public welcome page ('/') may be indexed. Every other screen (sign-in, reset/confirm/invite links, student and teacher pages) says noindex.
  var seoRobots = document.querySelector('meta[name="robots"]'), seoCanon = document.querySelector('link[rel="canonical"]');
  if(seoRobots) seoRobots.setAttribute('content', path === '/' ? 'index, follow, max-image-preview:large' : 'noindex, nofollow');
  if(path !== '/' && seoCanon) seoCanon.remove();
  var app = $('#app');
  if(path === '/' && !hasProfile && !isTeacher && !isOwner){ layout = null; M.undrift(); document.title = 'Tibeb KSS · Kilinto Secondary School practice website'; app.innerHTML = ''; cleanup = pageWelcome(app); return; }
  if(path === '/setup'){ layout = null; M.undrift(); document.title = 'About you · Tibeb KSS'; app.innerHTML = ''; return pageSetup(app); }
  if(path === '/login' || path === '/signup'){ layout = null; M.undrift(); document.title = (path === '/login' ? 'Log in' : 'Create account') + ' · Tibeb KSS'; app.innerHTML = ''; cleanup = pageAuth(app, path === '/login' ? 'login' : 'signup'); return; }
  if(path === '/forgot'){ layout = null; M.undrift(); document.title = 'Reset password · Tibeb KSS'; app.innerHTML = ''; cleanup = pageForgot(app); return; }
  if(path.indexOf('/confirm/') === 0){ layout = null; M.undrift(); document.title = 'Confirm your email · Tibeb KSS'; app.innerHTML = ''; cleanup = pageConfirm(app, decodeURIComponent(path.slice(9))); return; }
  if(path.indexOf('/reset/') === 0){ layout = null; M.undrift(); document.title = 'New password · Tibeb KSS'; app.innerHTML = ''; cleanup = pageReset(app, decodeURIComponent(path.slice(7))); return; }
  if(path.indexOf('/invite/') === 0){ layout = null; M.undrift(); document.title = 'Teacher invite · Tibeb KSS'; app.innerHTML = ''; cleanup = pageInvite(app, decodeURIComponent(path.slice(8))); return; }
  if(path === '/teachers'){ go('/login', true); return; }
  if(path === '/owner' || path.indexOf('/owner/') === 0){
    if(layout !== 'oapp'){ app.innerHTML = oAppShell(); layout = 'oapp'; M.drift($$('.bgb i', app)); }
    var ok2 = path === '/owner/overview' ? 'overview' : path === '/owner/manage' ? 'manage' : path === '/owner/reports' ? 'reports' : 'invites';
    $$('.side nav a, .pill a').forEach(function(a){ if(a.dataset.key === ok2) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
    if(ok2 !== M.lastKey){ M.navPop(); } M.lastKey = ok2;
    var ov = $('#view'); ov.innerHTML = ''; document.title = { invites:'Invites', overview:'Overview', manage:'Manage', reports:'Reports' }[ok2] + ' · Tibeb KSS';
    cleanup = pageOwner(ov, ok2); return;
  }
  if(path === '/t/confirm'){ layout = null; M.undrift(); document.title = 'Confirm your email · Tibeb KSS'; app.innerHTML = ''; cleanup = pageTeacherConfirm(app); return; }
  if(path === '/t/setup'){ layout = null; M.undrift(); document.title = 'About you · Tibeb KSS'; app.innerHTML = ''; cleanup = pageTeacherSetup(app); return; }
  if(path === '/t/new'){ layout = null; M.undrift(); document.title = 'Upload a lesson · Tibeb KSS'; app.innerHTML = ''; cleanup = pageTeacherUpload(app); return; }
  if(teacherPath){
    if(layout !== 'tapp'){ app.innerHTML = tAppShell(); layout = 'tapp'; M.drift($$('.bgb i', app)); }
    var tk = path === '/t/lessons' || path.indexOf('/t/lesson/') === 0 ? 'lessons' : path === '/t/insights' || path.indexOf('/t/insights/') === 0 ? 'insights' : path === '/t/account' ? 'account' : 'home';
    $$('.side nav a, .pill a').forEach(function(a){ if(a.dataset.key === tk) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
    if(tk !== M.lastKey){ M.navPop(); } M.lastKey = tk;
    var tv = $('#view'); tv.innerHTML = '';
    var TT = { home:'Teacher home', lessons:'Lessons', insights:'Insights', account:'Account' }; document.title = (path.indexOf('/t/lesson/') === 0 ? 'Lesson' : TT[tk]) + ' · Tibeb KSS';
    cleanup = /^\/t\/lesson\/[^\/]+\/note$/.test(path) ? pageNote(tv, decodeURIComponent(path.slice(10, -5)), true) : path.indexOf('/t/lesson/') === 0 ? pageTeacherLesson(tv, decodeURIComponent(path.slice(10))) : tk === 'lessons' ? pageTeacherLessons(tv) : tk === 'insights' ? pageTeacherInsights(tv, path.indexOf('/t/insights/') === 0 ? decodeURIComponent(path.slice(12)) : null) : tk === 'account' ? pageTeacherAccount(tv) : pageTeacherHome(tv);
    return;
  }
  if(path === '/ready'){ layout = null; M.undrift(); document.title = 'Ready · Tibeb KSS'; app.innerHTML = ''; return pageReady(app); }
  if(path.indexOf('/test/') === 0){ layout = null; M.undrift(); document.title = 'Test · Tibeb KSS'; app.innerHTML = ''; cleanup = pageTest(app, decodeURIComponent(path.slice(6))); return; }
  if(path.indexOf('/practice/') === 0){ layout = null; M.undrift(); document.title = 'Practice · Tibeb KSS'; app.innerHTML = ''; cleanup = pagePractice(app, decodeURIComponent(path.slice(10))); return; }
  var key = (homeish(path) || path.indexOf('/topic/') === 0) ? 'home' : path.split('/')[1];
  if(layout !== 'app'){ app.innerHTML = shell(); layout = 'app'; M.drift($$('.bgb i', app)); }
  var n = NAV.filter(function(x){ return x.key === key; })[0];
  $$('.side nav a, .pill a').forEach(function(a){ if(a.dataset.key === key) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  if(key !== M.lastKey){ M.navPop(); } M.lastKey = key;
  var view = $('#view'); view.innerHTML = '';
  if(/^\/topic\/[^\/]+\/note$/.test(path)){ document.title = 'Study Note · Tibeb KSS'; cleanup = pageNote(view, decodeURIComponent(path.slice(7, -5)), false); }
  else if(path.indexOf('/topic/') === 0){ document.title = 'Topic · Tibeb KSS'; cleanup = pageTopic(view, decodeURIComponent(path.slice(7))); }
  else if(key === 'home'){ document.title = 'Home · Tibeb KSS'; cleanup = pageHome(view, path.indexOf('/subject/') === 0 ? decodeURIComponent(path.slice(9)) : null); }
  else if(key === 'tests'){ document.title = 'Tests · Tibeb KSS'; cleanup = pageTests(view); }
  else if(key === 'progress'){ document.title = 'Progress · Tibeb KSS'; cleanup = pageProgress(view); }
  else if(key === 'account'){ document.title = 'Account · Tibeb KSS'; cleanup = pageAccount(view); }
  else { document.title = (n ? n.label : 'Not found') + ' · Tibeb KSS'; pageSoon(view, n); }
}
window.addEventListener('hashchange', navigate);

function shell(){
  var p = store.data.profile;
  var side = NAV.map(function(n){ return '<a href="'+n.href+'" data-key="'+n.key+'">'+ic(n.icon)+'<span>'+n.label+'</span></a>'; }).join('');
  var pill = NAV.map(function(n){ return '<a href="'+n.href+'" data-key="'+n.key+'" aria-label="'+n.label+'">'+ic(n.icon)+'<span>'+n.label+'</span></a>'; }).join('');
  return '<div class="shell"><div class="bgb" aria-hidden="true"><i></i><i></i></div><aside class="side"><div class="bm"><img src="'+LOGO_SRC+'" alt="" width="40" height="40"><span>Tibeb</span></div><nav aria-label="Main">'+side+'</nav>'+
    '<div class="me">'+avatar(p,'s')+'<b style="margin-top:10px">'+esc(shortName(p))+'</b>Grade '+esc(p.grade)+' · Section '+esc(p.section)+'<br>Code '+esc(store.data.guestId)+'</div></aside>'+
    '<main id="view" class="view" tabindex="-1"></main><nav class="pill" aria-label="Main">'+pill+'</nav></div>';
}

/* =====================================================================
   4a. POPOVER ENGINE  -  every dropdown on every page opens through this
   - It is drawn on top of everything (never cut off by a card, a sheet or a scroll area).
   - It opens up or down, whichever has room, and never goes under the bottom bars.
   - It follows its button when the page scrolls, and closes if the button leaves the screen.
   - Escape and a tap outside close it. Moving to another page closes it.
   ===================================================================== */
var POPS = [];
function closePops(){ POPS.slice().forEach(function(h){ h.close(); }); }
function popOpen(el, anchor, onClose){
  var h = { el:el, anchor:anchor, closed:false };
  function place(){
    var r = anchor.getBoundingClientRect(), vv = window.visualViewport, vh = vv ? vv.height : window.innerHeight, vw = window.innerWidth;
    if(r.bottom < 0 || r.top > vh){ h.close(); return; }
    var limit = vh - 8;
    $$('.s-bar,.pill').forEach(function(b){ if(!b.getClientRects().length) return; var br = b.getBoundingClientRect(); if(br.top > r.top && br.top < limit) limit = br.top - 8; });
    el.style.maxHeight = 'none'; el.style.width = Math.min(Math.max(r.width, 200), vw - 16) + 'px';
    var need = Math.min(el.scrollHeight + 2, 320), below = limit - r.bottom - 8, above = r.top - 16;
    var down = need <= below || below >= above, room = Math.max(120, down ? below : above), hgt = Math.min(need, room);
    el.style.maxHeight = hgt + 'px'; el.style.left = Math.max(8, Math.min(r.left, vw - el.offsetWidth - 8)) + 'px';
    el.style.top = (down ? r.bottom + 8 : Math.max(8, r.top - 8 - hgt)) + 'px';
    el.dataset.dir = down ? 'down' : 'up';
  }
  function onScroll(e){ if(e && e.target && el.contains(e.target)) return; place(); }
  function onDown(e){ if(el.contains(e.target) || anchor.contains(e.target)) return; h.close(); }
  function onKey(e){ if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); h.close(); anchor.focus({ preventScroll:true }); } }
  h.place = place;
  h.close = function(){
    if(h.closed) return; h.closed = true;
    window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', place);
    document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey, true);
    if(window.visualViewport) window.visualViewport.removeEventListener('resize', place);
    var i = POPS.indexOf(h); if(i > -1) POPS.splice(i, 1);
    el.classList.remove('ddp'); el.style.cssText = ''; if(el.parentNode === document.body) el.remove(); if(onClose) onClose();
  };
  closePops();
  el.classList.add('ddp'); document.body.appendChild(el); place();
  window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', place);
  document.addEventListener('pointerdown', onDown, true); document.addEventListener('keydown', onKey, true);
  if(window.visualViewport) window.visualViewport.addEventListener('resize', place);
  POPS.push(h); return h;
}
/* a pop-up with tick boxes (used for choosing several sections) */
function multiPick(anchor, o){
  var el = document.createElement('div'); el.className = 'dd-list ms-pop'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', o.title);
  function paint(){
    var all = o.values().length === o.options.length;
    el.innerHTML = '<div class="ms-h"><span>'+esc(o.title)+'</span><button type="button" class="tp-all" data-ms-all>'+(all ? 'Clear' : 'Select all')+'</button></div>'+
      '<div class="ms-grid">'+o.options.map(function(x){ var on = o.values().indexOf(x) > -1; return '<button type="button" class="tp-b sq" role="checkbox" aria-checked="'+on+'" data-ms-v="'+esc(x)+'">'+ic('check')+esc(x)+'</button>'; }).join('')+'</div>'+
      '<button type="button" class="btn gold block ms-done" data-ms-done>Done</button>';
  }
  paint();
  var h = popOpen(el, anchor, function(){ anchor.setAttribute('aria-expanded', 'false'); });
  anchor.setAttribute('aria-expanded', 'true'); h.place();
  el.addEventListener('click', function(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-ms-done')){ h.close(); anchor.focus({ preventScroll:true }); return; }
    if(b.hasAttribute('data-ms-all')){ o.set(o.values().length === o.options.length ? [] : o.options.slice()); paint(); h.place(); return; }
    if(b.dataset.msV !== undefined){ var cur = o.values().slice(), i = cur.indexOf(b.dataset.msV); if(i > -1) cur.splice(i, 1); else cur.push(b.dataset.msV); o.set(cur);
      b.setAttribute('aria-checked', i < 0); $('[data-ms-all]', el).textContent = cur.length === o.options.length ? 'Clear' : 'Select all'; }
  });
  var first = $('.tp-b', el); if(first) first.focus({ preventScroll:true });
  return h;
}

/* =====================================================================
   4b. DROPDOWN  -  our own, short and scrollable (never the phone's full-screen picker)
   ===================================================================== */
function dropdown(root, o){
  var opts = [], value = '', open = false, act = -1, typed = '', typedAt = 0;
  root.className = 'dd';
  root.innerHTML = '<button type="button" class="dd-btn ph" id="'+o.id+'" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="'+o.id+'-l" aria-labelledby="'+o.labelId+' '+o.id+'"><span class="dd-t">'+esc(o.placeholder)+'</span>'+ic('chev','dd-c')+'</button>'+
    '<ul class="dd-list" id="'+o.id+'-l" role="listbox" aria-labelledby="'+o.labelId+'"></ul>';
  var btn = root.firstChild, list = root.lastChild;
  function label(){ var f = opts.filter(function(x){ return x.v === value; })[0]; var t = $('.dd-t', btn); t.textContent = f ? f.t : o.placeholder; btn.classList.toggle('ph', !f); }
  function paint(){
    list.innerHTML = opts.map(function(x, i){ return '<li role="option" id="'+o.id+'-o'+i+'" data-i="'+i+'" aria-selected="'+(x.v === value)+'"'+(i === act ? ' class="act"' : '')+'><span>'+esc(x.t)+'</span>'+(x.v === value ? ic('check') : '')+'</li>'; }).join('');
    if(act > -1){ btn.setAttribute('aria-activedescendant', o.id+'-o'+act); var li = list.children[act]; if(li) li.scrollIntoView({ block:'nearest' }); } else btn.removeAttribute('aria-activedescendant');
  }
  var handle = null;
  function openIt(){
    if(open || !opts.length) return; open = true;
    root.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    act = Math.max(0, opts.map(function(x){ return x.v; }).indexOf(value)); paint();
    handle = popOpen(list, btn, function(){ open = false; root.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); root.appendChild(list); handle = null; });
    var li = list.children[act]; if(li) li.scrollIntoView({ block:'nearest' });
    M.ddOpen(list, list.dataset.dir === 'up');
  }
  function closeIt(){ if(handle) handle.close(); }
  function pick(i){ value = opts[i].v; label(); closeIt(); btn.focus(); if(o.onChange) o.onChange(value); }
  btn.addEventListener('click', function(){ open ? closeIt() : openIt(); });
  list.addEventListener('mousedown', function(e){ e.preventDefault(); });
  list.addEventListener('click', function(e){ var li = e.target.closest('li'); if(li) pick(+li.dataset.i); });
  btn.addEventListener('keydown', function(e){
    var k = e.key;
    if(!open){
      if(k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' '){ e.preventDefault(); openIt(); return; }
      if(!(k.length === 1 && /[a-z0-9]/i.test(k))) return;
      openIt();
    }
    if(k === 'Escape'){ e.preventDefault(); closeIt(); }
    else if(k === 'ArrowDown'){ e.preventDefault(); act = Math.min(opts.length - 1, act + 1); paint(); }
    else if(k === 'ArrowUp'){ e.preventDefault(); act = Math.max(0, act - 1); paint(); }
    else if(k === 'Home'){ e.preventDefault(); act = 0; paint(); }
    else if(k === 'End'){ e.preventDefault(); act = opts.length - 1; paint(); }
    else if(k === 'Enter' || k === ' '){ e.preventDefault(); if(act > -1) pick(act); }
    else if(k === 'Tab'){ closeIt(); }
    else if(k.length === 1 && /[a-z0-9]/i.test(k)){
      var now = Date.now(); typed = (now - typedAt > 700 ? '' : typed) + k.toLowerCase(); typedAt = now;
      var hit = -1; opts.forEach(function(x, i){ if(hit < 0 && x.v.toLowerCase().indexOf(typed) === 0) hit = i; });
      if(hit > -1){ act = hit; paint(); }
    }
  });
  btn.addEventListener('blur', function(){ setTimeout(function(){ if(open && !list.contains(document.activeElement)) closeIt(); }, 150); });
  return {
    setOptions:function(list_, v){ opts = list_; value = v || ''; act = -1; label(); closeIt(); },
    destroy:function(){ closeIt(); }
  };
}

