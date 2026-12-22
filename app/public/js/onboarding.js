'use strict';
/* =====================================================================
   5. PAGE: WELCOME  (shown once, before anything else)
   ===================================================================== */
function pageWelcome(el){
  var mem = guestMemory();
  el.innerHTML =
  '<div class="welcome page"><header class="w-top">'+ORBS+'<div class="w-logo"><i class="halo"></i><img src="'+LOGO_SRC+'" alt="Tibeb KSS logo" width="118" height="118"></div>'+
    '<div class="w-name">Tibeb<sup>KSS</sup></div><p class="w-school">'+esc(SCHOOL.name)+'</p>'+
    '<h1 class="w-h" tabindex="-1">'+wsplit('Practice questions from your')+' <b>'+wsplit('teacher&rsquo;s notes.')+'</b></h1></header>'+
  '<main class="w-body"><p class="sr">Tibeb KSS is the practice website for Kilinto Secondary School (KSS). Students in Grades 9 to 12 practice questions from their teachers&rsquo; notes until they reach mastery.</p><section class="card"><h2 class="sr">How it works</h2><ol class="steps">'+
    '<li class="step"><div class="ico">'+ic('file')+'</div><b>Pick a topic</b><span>From your own grade</span></li>'+
    '<li class="step"><div class="ico">'+ic('spark')+'</div><b>Practice</b><span>Wrong answers are explained</span></li>'+
    '<li class="step"><div class="ico">'+ic('target')+'</div><b>Reach mastery</b><span>Fill your meter to 100%</span></li></ol></section>'+
    '<div class="w-cta">'+
    (CONFIG.googleClientId ? '<div id="gbtn" class="gbtn"></div>' : '')+
    '<a class="btn blue block wb" href="/login">'+ic('mail')+'Log in with email</a>'+
    '<div class="or"><span>or</span></div>'+
    '<a class="btn gold block wb" href="/setup" id="start">'+ic('user')+'<span>'+(mem ? 'Continue as '+esc(mem.name || 'a guest') : 'Continue as a guest')+'</span></a>'+
    '<p class="alt" style="margin-top:18px">New here? <a href="/signup">Sign up</a></p>'+
    '<a class="btn link" href="/login">I\u2019m a teacher</a></div></main></div>';
  var h = $('.w-h'); if(h) h.focus({preventScroll:true});
  M.welcomeIn(el);
  var alive = true;
  function onStart(e){                                    // this phone already has a guest: bring the same student back
    var a = e.target.closest('#start'); if(!a || !mem) return;
    e.preventDefault(); e.stopPropagation(); if(a.getAttribute('aria-busy')) return; a.setAttribute('aria-busy', 'true');
    API.resumeGuest().then(function(){ if(!alive) return; layout = null; go('/'); toast('Welcome back.'); })
      .catch(function(err){ if(!alive) return; a.removeAttribute('aria-busy');
        if(err && err.code === 'gone'){ mem = null; var sp = a.querySelector('span'); if(sp) sp.textContent = 'Continue as a guest'; go('/setup'); } else toast('Couldn’t reach the server. Check your internet.'); });
  }
  el.addEventListener('click', onStart, true);
  googleButton($('#gbtn', el), function(credential){
    API.google(credential).then(function(r){ if(!alive) return; googleDone(r, 'Welcome.'); })
      .catch(function(){ toast('Google sign-in didn’t work. Check your internet and try again.'); });
  });
  return function(){ alive = false; el.removeEventListener('click', onStart, true); };
}

/* =====================================================================
   6. PAGE: SETUP  (name, grade, section -> guest ID)
   ===================================================================== */
var NAME_RE = /^[\p{L}][\p{L}\p{M}'’\- ]{0,28}[\p{L}\p{M}]$|^[\p{L}]$/u;
var setupState = { firstName:'', lastName:'', gender:null, avatar:null, grade:null, stream:null, section:null, touched:{}, grades:null, loading:false, submitting:false };
function nameError(v, which){
  v = v.trim(); if(!v) return 'Please type your ' + which + ' name.';
  if(v.length < 2) return 'Your ' + which + ' name needs at least 2 letters.';
  if(!NAME_RE.test(v)) return 'Please use letters only.';
  return '';
}
/* the details typed so far are kept in the browser, so leaving the page (or the browser closing it) does not lose them */
var SETUP_KEY = 'tibeb.setup', SETUP_FIELDS = ['firstName', 'lastName', 'gender', 'avatar', 'grade', 'stream', 'section'];
function setupSave(S){ try{ var o = { t:Date.now() }; SETUP_FIELDS.forEach(function(k){ o[k] = S[k]; }); localStorage.setItem(SETUP_KEY, JSON.stringify(o)); }catch(e){} }
function setupLoad(S){ try{ var o = JSON.parse(localStorage.getItem(SETUP_KEY) || 'null'); if(o && Date.now() - o.t < 864e5 * 7 && !S.firstName && !S.lastName && !S.gender && !S.grade) SETUP_FIELDS.forEach(function(k){ if(o[k] != null) S[k] = o[k]; }); }catch(e){} }
function pageSetup(el){
  var S = setupState; setupLoad(S);
  el.innerHTML =
  '<div class="setup page"><header class="s-head"><a class="icon-btn" href="/" aria-label="Back to welcome">'+ic('back')+'</a></header>'+
  '<main class="s-wrap"><h1 class="h1" tabindex="-1">Your details</h1>'+
  '<form id="f" novalidate autocomplete="on">'+
    '<div class="two field"><div><label for="fn">'+cl('user')+'First name</label><input class="in" id="fn" name="given-name" autocomplete="given-name" maxlength="30" aria-describedby="fn-m" value="'+esc(S.firstName)+'"><p class="msg" id="fn-m" role="alert"></p></div>'+
    '<div><label for="ln">'+cl('id')+'Last name</label><input class="in" id="ln" name="family-name" autocomplete="family-name" maxlength="30" aria-describedby="ln-m" value="'+esc(S.lastName)+'"><p class="msg" id="ln-m" role="alert"></p></div></div>'+
    '<div class="field"><span class="lab" id="gd-l">'+cl('gender')+'Gender</span><div class="seg2" id="gender" role="radiogroup" aria-labelledby="gd-l">'+gpBtn('Male','data-gender')+gpBtn('Female','data-gender')+'</div></div>'+
    '<div class="reveal" id="avWrap"><div class="field"><span class="lab" id="av-l">'+cl('face')+'Pick your look</span><div class="avpick" id="avpick" role="radiogroup" aria-labelledby="av-l"></div></div></div>'+
    '<div class="field"><span class="lab" id="g-l">'+cl('cap')+'Grade</span><div class="seg" id="grades" role="radiogroup" aria-labelledby="g-l"></div></div>'+
    '<div class="reveal" id="strWrap"><div class="field"><span class="lab" id="st-l">'+cl('layers')+'Stream</span><div class="seg2" id="stream" role="radiogroup" aria-labelledby="st-l">'+Object.keys(STREAMS).map(function(k){ return '<button type="button" class="pick st" role="radio" aria-checked="false" data-stream="'+k+'">'+cl(CLAYSTREAM[k])+'<span>'+STREAMS[k].name+'</span></button>'; }).join('')+'</div></div></div>'+
    '<div class="reveal" id="secWrap"><div class="field"><label id="sec-l" for="sec">'+cl('list')+'Section</label><div id="secDD"></div></div></div>'+
    '<div id="gErr"></div>'+
    '<p class="note">'+ic('info')+'<span>You can&rsquo;t change these later, so please check them.</span></p>'+
  '</form></main>'+
  '<div class="s-bar"><div class="in2"><button class="btn gold block is-off" id="go" type="button" aria-disabled="true">Continue '+ic('arrow')+'</button><p class="need" id="need" aria-live="polite"></p></div></div></div>';

  var fn = $('#fn'), ln = $('#ln'), go_ = $('#go'), alive = true;
  var dd = dropdown($('#secDD'), { id:'sec', labelId:'sec-l', placeholder:'Choose your section', onChange:function(v){ S.section = v; refresh(); } });
  function ready(){ return !nameError(S.firstName,'first') && !nameError(S.lastName,'last') && S.gender && S.grade && (+S.grade < 11 || S.stream) && S.section; }
  function needText(){
    var m = nameError(S.firstName,'first') || nameError(S.lastName,'last') ? 'add your name' : !S.gender ? 'choose your gender' : !S.grade ? 'pick your grade' : (+S.grade >= 11 && !S.stream) ? 'pick your stream' : !S.section ? 'pick your section' : '';
    return '';
  }
  function drawGender(){
    $$('#gender .pick').forEach(function(b){
      var g = b.dataset.gender, k = (S.gender === g && S.avatar) ? S.avatar : AVSETS[g][0];
      b.setAttribute('aria-checked', S.gender === g ? 'true' : 'false');
      var a = $('.ava', b); if(a.dataset.k !== k){ a.dataset.k = k; a.innerHTML = avPic(k); }
    });
  }
  function drawAvatars(anim){
    var w = $('#avWrap'), need = !!S.gender, was = w.classList.contains('open');
    if(need) $('#avpick').innerHTML = avOpts(AVSETS[S.gender], S.avatar);
    w.classList.toggle('open', need);
    if(need && !was) M.from(w, { y:16, duration:.45, stagger:0 });
    else if(need && anim) M.from($$('#avpick .avopt'), { scale:.7, y:8, duration:.4, stagger:.08, ease:'back.out(2)' });
  }
  function refresh(){ setupSave(S); var ok = !!ready() && !S.submitting; go_.disabled = S.submitting; go_.classList.toggle('is-off', !ok && !S.submitting); go_.setAttribute('aria-disabled', ok ? 'false' : 'true'); $('#need').textContent = S.submitting ? '' : needText(); }
  function showErr(id, input, key, val){
    var m = S.touched[key] ? nameError(val, key === 'fn' ? 'first' : 'last') : ''; var box = $('#'+id);
    box.textContent = m; input.classList.toggle('bad', !!m); input.setAttribute('aria-invalid', m ? 'true' : 'false');
  }
  function drawGrades(){
    var box = $('#grades');
    if(S.loading || !S.grades){ box.innerHTML = [1,2,3,4].map(function(){ return '<span class="sk" style="height:60px;border-radius:16px"></span>'; }).join(''); return; }
    box.innerHTML = Object.keys(S.grades).map(function(g){ return '<button type="button" class="pick" role="radio" aria-checked="'+(S.grade==g)+'" data-grade="'+g+'"><span><small>Grade</small>'+g+'</span></button>'; }).join('');
  }
  function drawStream(){
    var w = $('#strWrap'), need = +S.grade >= 11, was = w.classList.contains('open');
    $$('#stream .pick').forEach(function(b){ b.setAttribute('aria-checked', S.stream === b.dataset.stream ? 'true' : 'false'); });
    w.classList.toggle('open', need); if(need && !was) M.from(w, { y:16, duration:.45, stagger:0 });
  }
  function drawSections(){
    var wrap = $('#secWrap');
    if(!S.grade || !S.grades){ wrap.classList.remove('open'); return; }
    dd.setOptions(S.grades[S.grade].map(function(x){ return { v:x, t:'Section '+x }; }), S.section);
    var was = wrap.classList.contains('open'); wrap.classList.add('open'); if(!was) M.from(wrap, { y:16, duration:.45, stagger:0 });
  }
  function loadGrades(){
    S.loading = true; $('#gErr').innerHTML = ''; drawGrades();
    API.getGrades().then(function(g){ if(!alive) return; S.grades = g; S.loading = false; drawGrades(); drawSections(); refresh(); })
    .catch(function(){ if(!alive) return; S.loading = false; $('#grades').innerHTML = ''; $('#gErr').innerHTML = '<div class="err field">'+ic('wifi')+'<span>We couldn&rsquo;t load the grades. Check your internet.</span><button type="button" class="btn" data-act="retry">Try again</button></div>'; });
  }
  fn.addEventListener('input', function(){ S.firstName = fn.value; if(S.touched.fn) showErr('fn-m', fn, 'fn', fn.value); refresh(); });
  ln.addEventListener('input', function(){ S.lastName = ln.value; if(S.touched.ln) showErr('ln-m', ln, 'ln', ln.value); refresh(); });
  fn.addEventListener('blur', function(){ S.touched.fn = true; showErr('fn-m', fn, 'fn', fn.value); });
  ln.addEventListener('blur', function(){ S.touched.ln = true; showErr('ln-m', ln, 'ln', ln.value); });
  var onClick = function(e){
    var g = e.target.closest('[data-grade]'), gd = e.target.closest('[data-gender]'), r = e.target.closest('[data-act="retry"]');
    if(gd){ var ng = gd.dataset.gender, changed = S.gender !== ng; if(changed){ S.gender = ng; S.avatar = AVSETS[ng][0]; } drawGender(); drawAvatars(changed); refresh(); M.pop($('.ava', gd)); return; }
    var av = e.target.closest('[data-av]'); if(av){ S.avatar = av.dataset.av; drawGender(); $$('#avpick .avopt').forEach(function(b){ b.setAttribute('aria-checked', b.dataset.av === S.avatar ? 'true' : 'false'); }); M.pop($('.ava', av)); return; }
    var sm = e.target.closest('[data-stream]'); if(sm){ S.stream = sm.dataset.stream; drawStream(); M.pop(sm); refresh(); return; }
    if(g){ if(S.grade != g.dataset.grade){ S.grade = g.dataset.grade; S.section = null; if(+S.grade < 11) S.stream = null; } drawGrades(); M.pop($('#grades [aria-checked="true"]')); drawStream(); drawSections(); refresh(); return; }
    if(r){ loadGrades(); }
  };
  el.addEventListener('click', onClick);
  go_.addEventListener('click', function(){
    S.touched.fn = S.touched.ln = true; showErr('fn-m', fn, 'fn', fn.value); showErr('ln-m', ln, 'ln', ln.value);
    if(S.submitting) return;
    if(!ready()){ var bad = nameError(S.firstName,'first') ? fn : nameError(S.lastName,'last') ? ln : !S.gender ? $('#gender .pick') : !S.grade ? $('#grades .pick') : (+S.grade >= 11 && !S.stream) ? $('#stream .pick') : !S.section ? $('#sec') : null; M.shake(go_); M.shake($('#need')); if(bad) bad.focus(); return; }
    var p = { firstName:S.firstName.trim(), lastName:S.lastName.trim(), gender:S.gender, avatar:S.avatar || AVSETS[S.gender][0], grade:+S.grade, section:S.section };
    if(+S.grade >= 11) p.stream = S.stream;
    function register(){
      S.submitting = true; go_.disabled = true; go_.innerHTML = 'Getting things ready…';
      API.registerGuest(p).then(function(r){
        if(!alive) return;
        store.data.guestId = r.guestId; store.data.profile = p; store.data.joined = Date.now(); store.save();
        flow.justRegistered = true; S.submitting = false; try{ localStorage.removeItem(SETUP_KEY); }catch(e){} go('/ready');
      }).catch(function(){ if(!alive) return; S.submitting = false; go_.innerHTML = 'Continue '+ic('arrow'); refresh(); toast('Something went wrong. Check your internet and try again.'); });
    }
    /* these details are permanent, so ask once before saving them */
    sheetUI({ title:'Is this you?', focus:'#cfYes', html:
      '<div class="cf"><span class="ava xl" aria-hidden="true">'+avPic(p.avatar)+'</span><b>'+esc(p.firstName+' '+p.lastName)+'</b><p>Grade '+esc(p.grade)+' · Section '+esc(p.section)+(p.stream ? ' · '+STREAMS[p.stream].name : '')+' · '+esc(p.gender)+'</p></div>'+
      '<p class="note lockn">'+ic('lock')+'<span>You can&rsquo;t change your name, gender, grade, stream or section later. Please check them.</span></p>'+
      '<div class="sh-act"><button class="btn gold block" type="button" id="cfYes">Confirm</button><button class="btn link" type="button" data-sh="close">Edit</button></div>',
      onMount:function(sh, close){ $('#cfYes', sh).addEventListener('click', function(){ close(); register(); }); } });
  });
  document.querySelector('.h1').focus({preventScroll:true});
  M.enter(el, '.s-head, .s-wrap>*:not(form), .s-wrap form>*:not(.reveal)'); M.from($('.s-bar', el), { y:30, delay:.45, stagger:0 });
  if(S.grades){ drawGrades(); drawSections(); } else loadGrades();
  drawStream(); drawGender(); drawAvatars(); refresh();
  return function(){ alive = false; dd.destroy(); el.removeEventListener('click', onClick); };
}

/* =====================================================================
   7. PAGE: READY  (a short welcome, shows the guest ID)
   ===================================================================== */
function pageReady(el){
  var p = store.data.profile;
  el.innerHTML =
  '<div class="ready"><div class="box page"><div class="avatar" aria-hidden="true">'+avInner(p)+'</div>'+
  '<h1 class="h1" tabindex="-1">Welcome, '+esc(p.firstName)+'.</h1>'+
  '<div class="meta"><span class="chip">Grade '+esc(p.grade)+'</span><span class="chip">Section '+esc(p.section)+'</span><span class="chip gold">'+esc(SCHOOL.name.split(' ')[0])+'</span></div>'+
  '<div class="card idcard"><div><span>Student code</span><code>'+esc(store.data.guestId)+'</code></div>'+ic('lock')+'</div>'+
  '<a class="btn gold block" href="/" id="see">Show me my topics '+ic('arrow')+'</a>'+
  '</div></div>';
  flow.justRegistered = false;
  var h = $('.ready .h1'); if(h) h.focus({preventScroll:true});
  M.readyIn(el);
}

