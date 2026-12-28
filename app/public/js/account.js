'use strict';
/* =====================================================================
   8b. ACCOUNT, LOG IN, CREATE ACCOUNT
   ===================================================================== */
var G_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>';
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/* ---- passwords: simple, honest rules (8+ characters, not a famous easy one) ---- */
var COMMON_PW = ['password','password1','12345678','123456789','1234567890','qwertyui','qwerty123','11111111','iloveyou','abc12345','tibeb123','tibebkss','kilinto1','ethiopia','addis123'];
function pwProblem(v){
  if(!v) return 'Please type a password.';
  if(v.length < 8) return 'Use at least 8 characters.';
  if(COMMON_PW.indexOf(v.toLowerCase()) > -1 || /^(.)\1+$/.test(v) || /^(0123456789|abcdefgh)/i.test(v)) return 'That password is too easy to guess. Try another.';
  return '';
}
function pwScore(v){
  if(pwProblem(v)) return 0;
  var cls = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(function(r){ return r.test(v); }).length;
  if((v.length >= 12 && cls >= 2) || (v.length >= 10 && cls >= 3)) return 3;
  return v.length >= 8 && cls >= 2 ? 2 : 1;
}
function strengthHtml(v){
  if(!v) return '';
  var s = pwScore(v), lbl = s === 0 ? (v.length < 8 ? 'Too short' : 'Too easy') : ['', 'Weak', 'Good', 'Strong'][s];
  return '<span class="sg s'+s+'"><i></i><i></i><i></i></span><span class="sl">'+lbl+'</span>';
}
var DOMFIX = { 'gmial.com':'gmail.com', 'gmal.com':'gmail.com', 'gamil.com':'gmail.com', 'gnail.com':'gmail.com', 'gmail.con':'gmail.com', 'gmail.co':'gmail.com', 'gmail.cm':'gmail.com', 'yaho.com':'yahoo.com', 'yahoo.con':'yahoo.com', 'hotmial.com':'hotmail.com', 'hotmail.con':'hotmail.com', 'outlok.com':'outlook.com', 'outlook.con':'outlook.com' };
function suggestEmail(v){ var i = v.lastIndexOf('@'); if(i < 1) return ''; var d = v.slice(i + 1).toLowerCase(); return DOMFIX[d] ? v.slice(0, i + 1) + DOMFIX[d] : ''; }
/* Email field help: shows domain suggestions after the @ (gmail.com…), fixes typos like gmial.com, and
   an error only appears after the button is pressed with a bad email. */
var DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'];
function bindEmail(input, sugBox, check, next){
  function chips(){
    var v = input.value.trim(), i = v.indexOf('@'), out = [];
    if(i > 0 && v.indexOf('@', i + 1) < 0){
      var typed = v.slice(i + 1).toLowerCase(), head = v.slice(0, i + 1);
      if(DOMAINS.indexOf(typed) < 0) out = DOMAINS.filter(function(d){ return d.indexOf(typed) === 0; }).map(function(d){ return head + d; });
      if(!out.length){ var fix = suggestEmail(v); if(fix) out = [fix]; }
    }
    sugBox.innerHTML = out.length ? '' +out.slice(0, 4).map(function(o){ return '<button type="button" class="sug-b" data-fix="'+esc(o)+'">'+esc(o)+'</button>'; }).join('') : '';
  }
  input.addEventListener('input', function(){ chips(); if(input.classList.contains('bad') && !check()) check(true); });
  sugBox.addEventListener('mousedown', function(e){ e.preventDefault(); });
  sugBox.addEventListener('click', function(e){ var b = e.target.closest('[data-fix]'); if(!b) return; input.value = b.dataset.fix; sugBox.innerHTML = ''; check(true); if(next) next.focus(); });
}
function pwFieldHtml(id, label, auto, withStrength, hint){
  return '<div class="field"><label for="'+id+'">'+label+(hint ? ' <small>'+hint+'</small>' : '')+'</label><div class="pw"><input class="in" id="'+id+'" type="password" autocomplete="'+auto+'" aria-describedby="'+id+'-m"><button type="button" class="pwt" data-pwt="'+id+'" aria-pressed="false" aria-label="Show password">'+ic('eye')+'</button></div><p class="msg" id="'+id+'-m" role="alert"></p>'+(withStrength ? '<div class="pws" id="'+id+'-s" aria-live="polite"></div>' : '')+'</div>';
}
function bindPw(root, id, onInput){
  var inp = $('#'+id, root), t = $('[data-pwt="'+id+'"]', root), s = $('#'+id+'-s', root), shown = false;
  t.addEventListener('click', function(){ shown = !shown; inp.type = shown ? 'text' : 'password'; t.innerHTML = ic(shown ? 'eyeoff' : 'eye'); t.setAttribute('aria-pressed', shown); t.setAttribute('aria-label', shown ? 'Hide password' : 'Show password'); inp.focus(); });
  inp.addEventListener('input', function(){ if(s) s.innerHTML = strengthHtml(inp.value); if(onInput) onInput(); });
  return inp;
}
function fieldMsg(root, id, msg){ var inp = $('#'+id, root); $('#'+id+'-m', root).textContent = msg; inp.classList.toggle('bad', !!msg); inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); }
function authDone(account, r, msg){
  layout = null; homeCache = null; subjCache = {};
  if(account && account.role === 'owner'){ toast(msg); go('/owner'); return; }
  if(account && account.role === 'teacher'){ toast(msg); go(account.verified === false ? '/t/confirm' : '/t/'); return; }
  if(!store.data.profile){ go('/setup'); return; }
  toast(msg); go('/');
}
function googleDone(r, msg){
  if(r && r.isNew && r.account && r.account.role === 'student' && !store.data.profile){ layout = null; homeCache = null; subjCache = {}; toast('Welcome. Add your name and class to finish signing up.'); go('/setup'); return; }
  authDone(r.account, r, msg);
}
/* one overall number for the whole grade. Topics not started count as 0, so every screen agrees. */
function overall(T){
  T = T || []; var m = store.data.mastery || {}, sum = 0, st = 0, ms = 0;
  T.forEach(function(t){ var v = m[t.id]; if(typeof v === 'number'){ st++; sum += v; if(v >= 100) ms++; } });
  return { total:T.length, started:st, mastered:ms, pct:T.length ? Math.round(sum / T.length) : 0 };
}

/* ---- the meter on the topic page ---- */
function meterHtml(m){
  var L = LEVELS, has = typeof m === 'number' && m >= 1, k = has ? levelIdx(m) : -1;
  var items = L.map(function(l, i){
    var st = i < k ? 'done' : i === k ? 'now' : i === k + 1 ? 'next' : 'todo', f = 0;
    if(i < k) f = 1; else if(i === k && L[i + 1]) f = Math.max(0, Math.min(1, (m - l.min) / (L[i + 1].min - l.min)));
    var chip = st === 'now' ? '<span class="mt-chip here">'+ic('spark')+'You are here · '+m+'%</span>'
      : st === 'next' && has ? '<span class="mt-chip goal">'+(has ? (l.min - m) + (l.min - m === 1 ? ' point' : ' points') + ' to go' : '')+'</span>' : '';
    return '<li class="mt-n '+st+'"><span class="mt-rail"><i class="mt-node">'+ic(st === 'done' ? 'check' : l.icon)+'</i><i class="mt-line"><b class="mt-fill" data-f="'+f.toFixed(3)+'" style="transform:scaleY('+f.toFixed(3)+')"></b></i></span>'+
      '<span class="mt-tx"><b>'+l.name+'</b>'+chip+'</span><span class="mt-at">'+(i === 0 ? 'Start' : l.min + '%')+'</span></li>';
  }).join('');
  var foot;
  if(!has) foot = '';
  else if(m >= 100) foot = 'You know every part of this topic.';
  else { var nx = L[k + 1], need = nx.min - m;
    foot = 'Next: <b>'+nx.name+'</b> at '+nx.min+'%. You need <b>'+need+' more '+(need === 1 ? 'point' : 'points')+'</b>. Keep answering to build mastery.'; }
  return '<section class="card mt" aria-label="Your meter"><div class="mt-top"><div><p class="eyebrow">Levels</p><b class="mt-now">'+(has ? m+'% <small>· '+levelName(m)+'</small>' : 'Not started')+'</b></div><button class="btn link sm" type="button" data-act="howmeter">How levels work</button></div>'+
    '<ol class="mt-list">'+items+'</ol>'+(foot ? '<p class="mt-foot">'+ic('target')+'<span>'+foot+'</span></p>' : '')+'</section>';
}


/* ---- swipe gestures: pull any bottom sheet down to close it; flick the profile menu header or a toast away ---- */
(function swipeInit(){
  var st = null;
  function pick(el){
    if(!el || !el.closest) return null;
    var sh = el.closest('.scrim .sheet'); if(sh && window.innerWidth < 640) return { k:'sheet', el:sh, scrim:sh.parentNode };
    var me = el.closest('.pm-me'); if(me) return { k:'menu', el:me, scrim:me.closest('.pm-wrap') };
    return null;
  }
  function closeOf(t){
    var b = t.scrim && (t.scrim.querySelector('[data-sh="close"]') || t.scrim.querySelector('[data-pm-close]') || t.scrim.querySelector('[data-lv="stay"]'));
    if(b) b.click(); else if(t.scrim) t.scrim.dispatchEvent(new MouseEvent('mousedown', { bubbles:true }));
  }
  document.addEventListener('touchstart', function(e){
    st = null; if(e.touches.length !== 1) return; var t = pick(e.target); if(!t) return;
    var p = e.touches[0]; st = { t:t, x:p.clientX, y:p.clientY, at:Date.now(), dy:0, on:false };
    t.el.addEventListener('touchmove', mv, { passive:false });      // only the sheet being touched listens, so scrolling the page stays smooth
  }, { passive:true });
  function mv(e){
    if(!st) return; var p = e.touches[0], dx = p.clientX - st.x, dy = p.clientY - st.y;
    if(!st.on){
      if(Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      if(Math.abs(dx) > Math.abs(dy) || st.t.k === 'menu' || dy < 0 || st.t.el.scrollTop > 0){ if(st.t.k !== 'menu') st = null; else st.on = true; return; }
      st.on = true;
    }
    if(st.t.k !== 'sheet') return;
    e.preventDefault(); st.dy = Math.max(0, dy);
    st.t.el.style.transform = 'translateY(' + st.dy + 'px)'; st.t.el.style.transition = 'none';
    st.t.scrim.style.opacity = String(Math.max(.2, 1 - st.dy / (st.t.el.offsetHeight * 1.1)));
  }
  function end(e){
    if(!st) return; var s0 = st; st = null; s0.t.el.removeEventListener('touchmove', mv, { passive:false }); if(!s0.on) return;
    var t = s0.t, p = (e.changedTouches && e.changedTouches[0]) || { clientY:s0.y + s0.dy }, dy = p.clientY - s0.y, v = Math.abs(dy) / Math.max(1, Date.now() - s0.at);
    if(t.k === 'menu'){ if(Math.abs(dy) > 40 || v > .4) closeOf(t); return; }
    if(s0.dy > 110 || (v > .5 && s0.dy > 40)){ closeOf(t); return; }
    t.scrim.style.opacity = '';
    if(M.ok) G.to(t.el, { y:0, duration:.35, ease:'power3.out', clearProps:'transform' }); else t.el.style.transform = '';
    t.el.style.transition = '';
  }
  document.addEventListener('touchend', end, { passive:true });
  document.addEventListener('touchcancel', end, { passive:true });
})();
/* ---- one bottom sheet for everything (change password, help, delete...) ---- */
function sheetUI(o){
  var prev = document.activeElement, wrap = document.createElement('div'); wrap.className = 'scrim';
  wrap.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sx-t"><div class="grab" aria-hidden="true"></div><div class="sh-h"><h2 id="sx-t" class="h1" style="font-size:22px">'+esc(o.title)+'</h2><button class="icon-btn" type="button" data-sh="close" aria-label="Close">'+ic('x')+'</button></div><div class="sx-body">'+o.html+'</div></div>';
  document.body.appendChild(wrap); document.body.style.overflow = 'hidden';
  var sheet = wrap.firstChild, closing = false;
  M.sheetIn(wrap, sheet);
  function close(){
    if(closing) return; closing = true; document.removeEventListener('keydown', onKey); window.removeEventListener('tibeb:nav', close); document.body.style.overflow = '';
    M.sheetOut(wrap, sheet, function(){ wrap.remove(); if(prev && prev.focus){ try{ prev.focus(); }catch(e){} } });
  }
  function onKey(e){
    if(e.key === 'Escape'){ e.preventDefault(); close(); return; }
    if(e.key !== 'Tab') return;
    var f = $$('button,input,textarea,[href]', sheet).filter(function(x){ return !x.disabled && x.offsetParent !== null; });
    if(!f.length) return; var a = f[0], z = f[f.length - 1];
    if(e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); } else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
  }
  document.addEventListener('keydown', onKey); window.addEventListener('tibeb:nav', close);
  wrap.addEventListener('mousedown', function(e){ if(e.target === wrap) close(); });
  wrap.addEventListener('click', function(e){ if(e.target.closest('[data-sh="close"]')) close(); });
  if(o.onMount) o.onMount(sheet, close);
  var f0 = $(o.focus || 'input,textarea,[data-first]', sheet); if(f0) f0.focus();
  return close;
}
function howMeterSheet(){
  sheetUI({ title:'How your meter works', html:
    '<p class="lead" style="margin-top:6px">Your meter shows how many questions of a topic you really know, from 0 to 100%.</p>'+
    '<ul class="rules2"><li><span class="pl fl">'+ic('check')+'</span><span><b>Question mastery</b><small>Answer it right when it is asked in a round. Once a question is at mastery it never comes back, and your meter never goes down.</small></span></li>'+
    '<li><span class="pl fl">'+ic('medal')+'</span><span><b>Topic mastery</b><small>Reach mastery in all of Set 1 for 50%. Reach it in Set 2, the same facts in new words, for 100%.</small></span></li>'+
    '<li><span class="pl fl">'+ic('book')+'</span><span><b>A wrong answer</b><small>That question comes back in your next round, together with new ones, until you get it right. Each round also has a timer.</small></span></li>'+
    '<li><span class="pl fl">'+ic('target')+'</span><span><b>Tests do not move it</b><small>A test is a check. Your score goes to your teacher. Practice is what builds the meter.</small></span></li></ul>'+
    '<div class="sh-act"><button class="btn gold block" type="button" data-sh="close" data-first>Got it</button></div>' });
}
function aboutSheet(){
  sheetUI({ title:'About Tibeb KSS', html:
    '<p class="lead" style="margin-top:6px">Tibeb KSS helps the students of Kilinto Secondary School practise any lesson until they know it.</p>'+
    '<ul class="rules2"><li><span class="pl fl">'+ic('users')+'</span><span><b>Developed by Joey Anley, Kilinto Secondary School.</b></span></li></ul>'+
    '<p class="fine">Version '+APP.version+' · '+APP.date+'</p><div class="sh-act"><button class="btn ghost block" type="button" data-sh="close" data-first>Close</button></div>' });
}
function avatarSheet(){
  var p = store.data.profile, set = p && AVSETS[p.gender]; if(!set) return;
  var pick = avKey(p);
  sheetUI({ title:'Pick your look', focus:'.avopt[aria-checked=true]', html:
    '<div class="avpick big" id="avs" role="radiogroup" aria-label="Your look">'+avOpts(set, pick)+'</div><div id="avErr" aria-live="polite"></div>'+
    '<div class="sh-act"><button class="btn gold block" type="button" id="avGo">Save</button><button class="btn link" type="button" data-sh="close">Cancel</button></div>',
    onMount:function(sh, close){
      var busy = false;
      sh.addEventListener('click', function(e){
        var o = e.target.closest('[data-av]'); if(!o) return; pick = o.dataset.av;
        $$('#avs .avopt', sh).forEach(function(b){ b.setAttribute('aria-checked', b.dataset.av === pick ? 'true' : 'false'); }); M.pop($('.ava', o));
      });
      $('#avGo', sh).addEventListener('click', function(){
        if(busy) return;
        if(pick === avKey(p)){ close(); return; }
        busy = true; this.disabled = true; this.textContent = 'Saving…'; var btn = this;
        API.updateAvatar(pick).then(function(){
          store.data.profile = Object.assign({}, store.data.profile, { avatar:pick }); store.save(); homeCache = null; subjCache = {};
          close(); layout = null; navigate(); toast('Looking good.');
        }).catch(function(){ busy = false; btn.disabled = false; btn.textContent = 'Save'; $('#avErr', sh).innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t save that. Check your internet and try again.</span></div>'; });
      });
    } });
}
function changePwSheet(){
  sheetUI({ title:'Change your password', focus:'#cp0', html:
    pwFieldHtml('cp0', 'Current password', 'current-password', false)+pwFieldHtml('cp1', 'New password', 'new-password', true, '(at least 8 characters)')+
    '<div id="cpErr" aria-live="polite"></div><div class="sh-act"><button class="btn gold block" type="button" id="cpGo">Save new password</button><button class="btn link" type="button" data-sh="close">Cancel</button></div>',
    onMount:function(sh, close){
      var a = bindPw(sh, 'cp0', function(){ fieldMsg(sh, 'cp0', ''); $('#cpErr', sh).innerHTML = ''; }), b = bindPw(sh, 'cp1', function(){ fieldMsg(sh, 'cp1', ''); $('#cpErr', sh).innerHTML = ''; }), btn = $('#cpGo', sh), busy = false;
      btn.addEventListener('click', function(){
        if(busy) return; var e0 = a.value ? '' : 'Please type your current password.', e1 = pwProblem(b.value);
        fieldMsg(sh, 'cp0', e0); fieldMsg(sh, 'cp1', e1); if(e0){ a.focus(); return; } if(e1){ b.focus(); return; }
        busy = true; btn.disabled = true; btn.textContent = 'Saving…';
        API.changePassword(a.value, b.value).then(function(){ close(); toast('Your password is changed.'); })
        .catch(function(err){
          busy = false; btn.disabled = false; btn.textContent = 'Save new password';
          if(err && err.code === 'bad'){ fieldMsg(sh, 'cp0', 'That isn’t your current password.'); a.focus(); M.shake($('#cp0', sh).parentNode); }
          else if(err && (err.code === 'same' || err.code === 'password_reused')){ fieldMsg(sh, 'cp1', 'Choose a password you haven’t used before.'); b.focus(); }
          else $('#cpErr', sh).innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t save that. Check your internet and try again.</span></div>';
        });
      });
    } });
}
function deleteSheet(){
  var acc = store.data.account;
  sheetUI({ title:'Delete my data?', focus:'#dlGo', html:
    '<p class="lead" style="margin-top:6px">This permanently deletes everything about you. It cannot be undone.</p>'+
    '<ul class="rules2"><li><span class="pl dn">'+ic('trash')+'</span><span><b>What goes</b><small>Your name and details, your progress on every topic, your test scores'+(acc ? ', your email login' : '')+' and everything saved on this device.</small></span></li></ul>'+
    '<div id="dlErr" aria-live="polite"></div><div class="sh-act"><button class="btn bad-btn block" type="button" id="dlGo">Delete</button></div>',
    onMount:function(sh, close){
      var btn = $('#dlGo', sh), busy = false;
      btn.addEventListener('click', function(){
        if(busy) return; busy = true; btn.textContent = 'Deleting…'; btn.disabled = true;
        API.deleteAccount().then(function(){
          homeCache = null; subjCache = {};
          setupState = { firstName:'', lastName:'', gender:null, avatar:null, grade:null, section:null, touched:{}, grades:null, loading:false, submitting:false };
          close(); layout = null; go('/');
          setTimeout(function(){
            sheetUI({ title:'Your data is deleted', focus:'#dlGo', html:
              '<p class="lead" style="margin-top:6px">Your account, your progress and everything else about you have been permanently deleted, and this device has been cleared.</p>'+
              '<p class="fine" style="margin-top:8px">You are welcome to start fresh any time.</p><div class="sh-act"><button class="btn gold block" type="button" data-sh="close" data-first>OK</button></div>' });
          }, 350);
        }).catch(function(){ busy = false; btn.disabled = false; btn.textContent = 'Delete'; $('#dlErr', sh).innerHTML = '<div class="err" style="margin-top:14px">'+ic('wifi')+'<span>We couldn’t delete that. Check your internet and try again.</span></div>'; });
      });
    } });
}
