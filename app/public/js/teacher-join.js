'use strict';
/* =====================================================================
   TEACHER SIDE, PAGE 1: invite link -> create account -> confirm email -> portal
   ===================================================================== */
function timeLeft(ms){
  var m = Math.max(0, Math.round(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
  if(d) return d + (d === 1 ? ' day' : ' days') + (h ? ' ' + h + (h === 1 ? ' hour' : ' hours') : '');
  if(h) return h + (h === 1 ? ' hour ' : ' hours ') + mi + ' min';
  return Math.max(1, mi) + ' min';
}
function tShell(inner){
  return '<div class="setup page"><div class="t-wrap"><header class="t-top"><img src="'+LOGO_SRC+'" alt="" width="38" height="38"><b>Tibeb<sup>KSS</sup></b><span class="chip">For teachers</span></header>'+inner+'</div></div>';
}
function tNote(el, code, extra){
  var T = { used:['This invite was already used', 'Each invite link works once. If it was you, log in instead.', 'user'],
    cancelled:['This invite was cancelled', 'Ask the school for a new one.', 'info'],
    expired:['This invite has expired', 'Invite links last 2 days. Ask for a new one.', 'clock'],
    invalid:['This invite link isn’t valid', 'Check that you copied the whole link, or ask for a new one.', 'info'] }[code] || ['Something went wrong', 'Please try again.', 'info'];
  el.innerHTML = tShell('<div class="sent" style="padding-top:26px"><span class="tile" aria-hidden="true">'+ic(T[2])+'</span><h1 class="h1" tabindex="-1">'+T[0]+'</h1><p class="lead">'+T[1]+'</p></div>'+
    '<div style="display:grid;gap:10px;margin-top:22px">'+(code === 'used' ? '<a class="btn gold block" href="/login">Log in</a>' : '')+'<a class="btn link" href="/">Go to Tibeb</a></div>');
  var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.t-top,.sent,.t-wrap>div:last-child');
}
function pageInvite(el, token){
  var alive = true, exp = 0, busy = false;
  el.innerHTML = tShell('<div class="sk" style="height:250px;border-radius:28px"></div><div class="sk" style="height:150px;border-radius:20px;margin-top:16px"></div>');
  function form(){
    var acc = store.data.account;
    if(acc && acc.role === 'teacher'){
      el.innerHTML = tShell('<div class="sent" style="padding-top:26px"><span class="tile" aria-hidden="true">'+ic('check')+'</span><h1 class="h1" tabindex="-1">You already have a teacher account</h1><p class="lead">'+esc(acc.email)+'. This invite stays unused.</p></div><div style="display:grid;gap:10px;margin-top:22px"><a class="btn gold block" href="/t/">Open my portal</a></div>');
      M.enter(el, '.t-top,.sent,.t-wrap>div:last-child'); return;
    }
    if(acc){
      el.innerHTML = tShell('<div class="sent" style="padding-top:26px"><span class="tile" aria-hidden="true">'+ic('user')+'</span><h1 class="h1" tabindex="-1">You’re logged in as a student</h1><p class="lead">'+esc(acc.email)+'. To join as a teacher, log out of that account first. Your student progress stays safe.</p></div><div style="display:grid;gap:10px;margin-top:22px"><button class="btn gold block" type="button" data-act="out">Log out and continue</button><a class="btn link" href="/">Stay as a student</a></div>');
      M.enter(el, '.t-top,.sent,.t-wrap>div:last-child'); return;
    }
    el.innerHTML = tShell(
      '<section class="hero inv-hero">'+ORBS+'<p class="inv-eye">You’re invited</p><h1 class="inv-h" tabindex="-1">Teach with Tibeb</h1>'+
      '<p class="inv-p">'+esc(SCHOOL.name)+' invited you to make a teacher account.</p>'+
      '<span class="chip dk">'+ic('clock')+'Works once · expires in '+timeLeft(exp - Date.now())+'</span></section>'+
      '<section class="card inv-form"><h2 class="inv-t">Create your teacher account</h2>'+
      (CONFIG.googleClientId ? '<div id="gbtn" class="gbtn" style="margin-top:18px"></div><div class="or"><span>or use your email</span></div>' : '')+
      '<form id="tf" novalidate><div class="field" style="margin-top:14px"><label for="tem">Email</label><input class="in" id="tem" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" aria-describedby="tem-m"><p class="msg" id="tem-m" role="alert"></p><p class="suggest" id="tem-s" aria-live="polite"></p></div>'+
      pwFieldHtml('tpw', 'Password', 'new-password', true, '(at least 8 characters)')+'<div id="tErr" aria-live="polite"></div>'+
      '<button class="btn gold block" id="tsub" type="submit" style="margin-top:22px">Create teacher account</button></form></section>'+
      '<p class="alt">Already have an account? <a href="/login">Log in</a></p>');
    var em = $('#tem'), sg = $('#tem-s'), sub = $('#tsub');
    var pw = bindPw(el, 'tpw', function(){ fieldMsg(el, 'tpw', ''); $('#tErr').innerHTML = ''; });
    function emMsg(showIt){ var v = em.value.trim(), m = !v ? 'Please type your email.' : !EMAIL_RE.test(v) ? 'That email doesn’t look right.' : ''; if(showIt) fieldMsg(el, 'tem', m); return m; }
    bindEmail(em, sg, emMsg, pw);
    em.addEventListener('input', function(){ $('#tErr').innerHTML = ''; });
    $('#tf').addEventListener('submit', function(e){
      e.preventDefault(); if(busy) return; var v = em.value.trim();
      var m1 = !v ? 'Please type your email.' : !EMAIL_RE.test(v) ? 'That email doesn’t look right.' : '', m2 = pwProblem(pw.value);
      fieldMsg(el, 'tem', m1); fieldMsg(el, 'tpw', m2); if(m1){ em.focus(); return; } if(m2){ pw.focus(); return; }
      busy = true; sub.disabled = true; sub.textContent = 'Creating your account…';
      API.teacherStart(token, v, pw.value).then(function(r){
        if(!alive) return;
        if(r.sent){ busy = false; codeStep(v); return; }                                  // a 6-digit code was emailed: the account is made when it is typed
        toast('Account created. Now add your name and what you teach.'); go('/t/');        // email is off on this site: the account was made at once
      }).catch(fail);
    });
    var h = $('.inv-h', el); if(h) h.focus({ preventScroll:true });
    M.enter(el, '.t-top,.inv-hero,.inv-form,.alt');
    bindGoogle();
  }
  /* step 2: the 6-digit code from the email. Nothing exists yet (no account, invite not used) until it is right. */
  var codeTick = null;
  var PEND = 'tibeb.pendT';
  function pendSet(email, until){ try{ localStorage.setItem(PEND, JSON.stringify({ token:token, email:email, until:until, t:Date.now() })); }catch(e){} }
  function pendClear(){ try{ localStorage.removeItem(PEND); }catch(e){} }
  function codeStep(email, resumeUntil){
    var until = resumeUntil || Date.now() + 45000, sending = false;
    pendSet(email, until);
    el.innerHTML = tShell('<div class="sent" style="padding-top:20px"><span class="tile" aria-hidden="true">'+ic('mail')+'</span><h1 class="h1" tabindex="-1">Check your email</h1><p class="lead">We sent a 6-digit code to <b>'+esc(email)+'</b>.</p></div>'+
      '<section class="card inv-form"><form id="cf" novalidate><div class="field"><label for="tcode">6-digit code</label><input class="in" id="tcode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-describedby="tcode-m"><p class="msg" id="tcode-m" role="alert"></p></div><div id="cErr" aria-live="polite"></div>'+
      '<button class="btn gold block" id="csub" type="submit" style="margin-top:20px">Confirm</button></form></section>'+
      '<p class="hint" style="margin-top:14px;font-size:13px;color:var(--ink-2);text-align:center">Check spam too. The code works for 24 hours.</p>'+
      '<div style="display:grid;gap:10px;margin-top:18px"><button class="btn ghost block" id="crs" type="button">Send the code again</button><button class="btn link" type="button" data-act="back">Go back</button></div>');
    var inp = $('#tcode', el), sub = $('#csub', el), rs = $('#crs', el);
    function showErr(text){ var b = $('#cErr', el); if(!b) return; b.innerHTML = '<div class="err" style="margin-top:14px">'+ic('info')+'<span>'+text+'</span></div>'; M.shake($('#cErr .err', el)); }
    function paint(){ var s = $('#crs', el); if(!s){ clearInterval(codeTick); return; } var left = Math.ceil((until - Date.now()) / 1000); s.disabled = left > 0; s.textContent = left > 0 ? 'Send again in '+left+'s' : 'Send the code again'; if(left <= 0) clearInterval(codeTick); }
    clearInterval(codeTick); paint(); codeTick = setInterval(paint, 1000);
    inp.addEventListener('input', function(){ inp.value = inp.value.replace(/\D/g, '').slice(0, 6); $('#cErr', el).innerHTML = ''; fieldMsg(el, 'tcode', ''); });
    $('#cf', el).addEventListener('submit', function(e){
      e.preventDefault(); if(busy) return;
      if(inp.value.length !== 6){ fieldMsg(el, 'tcode', 'Type the 6 digits from the email.'); inp.focus(); return; }
      busy = true; sub.disabled = true; sub.textContent = 'Checking…';
      API.teacherVerify(token, email, inp.value).then(function(){ if(!alive) return; clearInterval(codeTick); pendClear(); toast('Email confirmed. Now add your name and what you teach.'); go('/t/'); })
      .catch(function(err){
        if(!alive) return; busy = false; sub.disabled = false; sub.textContent = 'Confirm';
        var c = err && err.code;
        if(c === 'bad_code') return showErr('That code isn’t right. Check the email and try again.');
        if(c === 'too_many') return pendClear(), showErr('Too many wrong tries. Go back and start again.');
        if(c === 'expired') return showErr('That code has expired. Tap “Send the code again”.');
        if(c === 'exists') return showErr('There is already an account with that email. <a href="/login" style="color:var(--blue);font-weight:700">Log in</a> instead.');
        if(/^invite_/.test(c || '')){ clearInterval(codeTick); tNote(el, c.slice(7)); return; }
        showErr('Something went wrong. Check your internet and try again.');
      });
    });
    rs.addEventListener('click', function(){
      if(sending) return; sending = true; rs.disabled = true;
      API.teacherResend(token, email).then(function(){ sending = false; if(!alive) return; toast('We sent a new code.'); until = Date.now() + 45000; pendSet(email, until); clearInterval(codeTick); paint(); codeTick = setInterval(paint, 1000); })
      .catch(function(err){ sending = false; if(!alive) return; rs.disabled = false; toast(err && err.code === 'wait' ? 'Please wait '+err.seconds+' seconds.' : err && err.code === 'expired' ? 'Go back and start again.' : 'Couldn’t send. Check your internet.'); });
    });
    inp.focus({ preventScroll:true }); M.enter(el, '.t-top,.sent,.inv-form,.rules2>li,.t-wrap>div:last-of-type');
  }
  function fail(err){
    if(!alive) return; busy = false;
    var c = err && err.code; if(c && c.indexOf('invite_') === 0) c = c.slice(7) === 'unknown' ? 'invalid' : c.slice(7);   // the server says invite_used, invite_expired ...
    if(c === 'used' || c === 'expired' || c === 'invalid' || c === 'cancelled'){ tNote(el, c); return; }
    var sub = $('#tsub'); if(sub){ sub.disabled = false; sub.textContent = 'Create teacher account'; }
    var box = $('#tErr'); if(!box) return;
    box.innerHTML = '<div class="err" style="margin-top:14px">'+ic('info')+'<span>'+(c === 'exists' ? 'There is already an account with that email. <a href="/login" style="color:var(--blue);font-weight:700">Log in</a> instead.' : 'Something went wrong. Check your internet and try again.')+'</span></div>';
    M.shake($('#tErr .err'));
  }
  var onClick = function(e){
    if(e.target.closest('[data-act="out"]')){ store.data.account = null; store.save(); form(); return; }
    if(e.target.closest('[data-act="back"]')){ clearInterval(codeTick); pendClear(); busy = false; form(); return; }
  };
  function bindGoogle(){
    googleButton($('#gbtn', el), function(credential){
      if(busy) return; busy = true;
      API.teacherGoogle(token, credential).then(function(r){ if(!alive) return; toast('Account created. Now add your name and what you teach.'); go('/t/'); }).catch(function(err){ busy = false; fail(err); });
    });
  }
  el.addEventListener('click', onClick);
  API.checkInvite(token).then(function(r){ if(!alive) return; exp = r.expiresAt; var pd = null; try{ pd = JSON.parse(localStorage.getItem('tibeb.pendT') || 'null'); }catch(e){} if(pd && pd.token === token && pd.email && Date.now() - pd.t < 864e5) codeStep(pd.email, pd.until); else form(); }).catch(function(err){ var c = err && err.code; if(alive) tNote(el, c && c.indexOf('invite_') === 0 ? (c.slice(7) === 'unknown' ? 'invalid' : c.slice(7)) : c); });
  return function(){ alive = false; clearInterval(codeTick); el.removeEventListener('click', onClick); };
}
/* the "confirm your email" gate: a teacher can't go any further until this is done */
function pageTeacherConfirm(el){
  var alive = true, tick = null, until = 0, acc = store.data.account;
  function view(){
    el.innerHTML = tShell('<div class="sent" style="padding-top:20px"><span class="tile" aria-hidden="true">'+ic('mail')+'</span><h1 class="h1" tabindex="-1">Confirm your email</h1><p class="lead">We sent a link to <b>'+esc(acc.email)+'</b>. Open it to finish making your teacher account.</p></div>'+
      '<ul class="rules2" style="margin-top:22px"><li><span class="pl fl">'+ic('mail')+'</span><span><b>Nothing yet?</b><small>Look in your spam or junk folder.</small></span></li>'+
      '<li><span class="pl fl">'+ic('user')+'</span><span><b>Wrong email?</b><small>Log out, then ask for a new invite link.</small></span></li></ul>'+
      '<div style="display:grid;gap:10px;margin-top:22px"><button class="btn ghost block" id="rs" type="button">Send the email again</button><button class="btn link" type="button" data-act="tout">Log out</button></div>'+
      '');
    var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.t-top,.sent,.rules2>li,.t-wrap>div:last-of-type');
    $('#rs').addEventListener('click', resend);
  }
  function paint(){ var rs = $('#rs'); if(!rs){ clearInterval(tick); return; } var left = Math.ceil((until - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? 'Send again in '+left+'s' : 'Send the email again'; if(left <= 0) clearInterval(tick); }
  function resend(){
    var rs = $('#rs'); rs.disabled = true;
    API.resendVerification().then(function(){ if(!alive) return; toast('We sent the email again.'); until = Date.now() + 45000; clearInterval(tick); paint(); tick = setInterval(paint, 1000); })
    .catch(function(err){ if(!alive) return; rs.disabled = false; toast(err && err.code === 'wait' ? 'Please wait '+err.seconds+' seconds.' : 'Couldn’t send. Check your internet.'); });
  }
  function done(){
    clearInterval(tick);
    el.innerHTML = tShell('<div class="sent" style="padding-top:30px"><span class="t-ok" aria-hidden="true">'+ic('check')+'</span><h1 class="h1" tabindex="-1">Email confirmed</h1><p class="lead">Next, add what you teach.</p></div><div style="display:grid;gap:10px;margin-top:22px"><a class="btn gold block" href="/t/">Continue '+ic('arrow')+'</a></div>');
    var h = $('.h1', el); if(h) h.focus({ preventScroll:true }); M.enter(el, '.t-top,.sent>*,.t-wrap>div:last-child'); M.pop($('.t-ok', el));
  }
  var onClick = function(e){
    if(e.target.closest('[data-act="tout"]')){ store.data.account = null; store.save(); toast('You’re logged out.'); go('/'); return; }
  };
  el.addEventListener('click', onClick); view();
  return function(){ alive = false; clearInterval(tick); el.removeEventListener('click', onClick); };
}
