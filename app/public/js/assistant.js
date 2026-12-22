'use strict';
/* =====================================================================
   TIBEB HELP  -  the chat helper in the bottom-right corner.
   - Signed in: asks the AI about the site, and is the place to send a report.
   - Not signed in (first page, login): "Start chat" -> name + student/teacher -> the AI helps, and the chat can sign up, log in and reset a password itself.
   Passwords and codes are typed in the boxes only. They never go to the AI and are never stored in the chat.
   ===================================================================== */
(function(){
  var KIND_LABEL = { bug:'Not working', content:'Wrong question', test:'Test', upload:'Upload', insights:'Insights', account:'Login', slow:'Slow', idea:'Idea', other:'Other' };
  var KIND_LIST = {
    student:['bug', 'content', 'test', 'account', 'slow', 'idea', 'other'], teacher:['bug', 'upload', 'content', 'insights', 'account', 'idea', 'other'],
    owner:['bug', 'account', 'idea', 'other'], visitor:['account', 'bug', 'other']
  };
  var HINT = { bug:'What happened? What did you tap before it went wrong?', content:'Which topic and question? What is wrong with it?', test:'What happened in the test?', upload:'What did you upload? What went wrong?', insights:'Which lesson? What looks wrong?', account:'What happened when you tried to log in or sign up?', slow:'Which page is slow or will not load?', idea:'What should Tibeb be able to do?', other:'Tell us.' };
  var CHIPS = {
    student:['How does my meter work?', 'Where is my Study Note?', 'How do tests work?', 'How do I keep my progress?'],
    teacher:['How do I upload a lesson?', 'Can I upload photos?', 'Change sections after publishing', 'How does Insights work?'],
    owner:['How do I invite a teacher?', 'Where are the reports?']
  };
  var HIDE = ['/practice/', '/test/', '/ready', '/setup', '/t/confirm', '/t/setup', '/reset/', '/invite/', '/confirm/', '/teachers', '/welcome'];
  var VISIT_OK = ['/', '/login', '/signup', '/forgot'];
  var msgs = [], vis = { step:'gate', who:'', name:'' }, flow = null, busy = false, open = false, mode = 'chat', kind = '', draft = '', btn = null, panel = null, scrim = null, lastFocus = null, tick = null;

  function signedIn(){ return !!(store.data.account || (store.data.profile && store.data.guestId)); }
  function role(){ var a = store.data.account; return !signedIn() ? 'visitor' : a && a.role === 'teacher' ? 'teacher' : a && a.role === 'owner' ? 'owner' : 'student'; }
  function who(){ var a = store.data.account; return !signedIn() ? 'visitor' : a ? (a.email || a.id || 'a') : (store.data.guestId || ''); }
  function allowed(){
    var p = location.pathname.replace(/\/+$/, '') || '/';
    if(!signedIn()) return VISIT_OK.indexOf(p) >= 0;
    return !HIDE.some(function(h){ return h.charAt(h.length - 1) === '/' ? p.indexOf(h) === 0 : p === h || p.indexOf(h + '/') === 0; });
  }
  /* the chat is kept in the browser for a day (localStorage): messages, a sign-up or reset in progress (never the password), and whether the panel was open */
  var reopen = false, CHAT = 'tibeb.chat';
  function load(){
    msgs = []; vis = { step:'gate', who:'', name:'' }; flow = null; reopen = false;
    try{
      var o = JSON.parse(localStorage.getItem(CHAT) || 'null');
      if(o && o.w === who() && Array.isArray(o.m) && Date.now() - (o.t || 0) < 864e5){
        msgs = o.m; if(o.v) vis = o.v; reopen = !!o.o;
        if(o.f && o.f.type) flow = { type:o.f.type, step:o.f.step || '', email:o.f.email || '', until:o.f.until || 0 };
      }
    }catch(e){}
  }
  function save(){ try{ localStorage.setItem(CHAT, JSON.stringify({ w:who(), t:Date.now(), o:open, m:msgs.filter(function(m){ return !m.temp; }).slice(-40), v:vis, f:flow ? { type:flow.type, step:flow.step, email:flow.email, until:flow.until } : null })); }catch(e){} }
  function forget(){ msgs = []; vis = { step:'gate', who:'', name:'' }; flow = null; try{ localStorage.removeItem(CHAT); }catch(e){} }

  /* ---- text -> safe html: **bold**, "- " bullets, "1. " steps, blank line = new paragraph ---- */
  function inline(t){ return esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>'); }
  function rich(text){
    var out = [], list = null;
    function end(){ if(list){ out.push('</' + list + '>'); list = null; } }
    String(text || '').split('\n').forEach(function(line){
      var l = line.trim(), b = /^[-•*]\s+(.*)$/.exec(l), n = /^\d+[.)]\s+(.*)$/.exec(l);
      if(b || n){ var tag = b ? 'ul' : 'ol'; if(list !== tag){ end(); out.push('<' + tag + '>'); list = tag; } out.push('<li>' + inline((b || n)[1]) + '</li>'); }
      else if(!l){ end(); } else { end(); out.push('<p>' + inline(l) + '</p>'); }
    });
    end(); return out.join('');
  }

  /* ---- the pieces ---- */
  function build(){
    if(btn) return;
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'asBtn'; btn.className = 'as-fab'; btn.setAttribute('aria-label', 'Open Tibeb Help'); btn.setAttribute('aria-haspopup', 'dialog'); btn.hidden = true;
    btn.innerHTML = ic('chat'); document.body.appendChild(btn);
    btn.addEventListener('click', function(){ open ? close() : show(); });
    if(window.visualViewport){                              // the button follows what you can SEE (zoom, drag, phone bars), not the page behind it
      btn.classList.add('js'); var q = 0, again = function(){ if(!q) q = requestAnimationFrame(function(){ q = 0; place(); }); };
      ['resize', 'scroll'].forEach(function(n){ window.visualViewport.addEventListener(n, again); window.addEventListener(n, again); }); window.addEventListener('orientationchange', again);
    }
  }
  function place(){
    var vv = window.visualViewport; if(!btn || !vv || btn.hidden) return;
    var s = vv.scale || 1, wide = window.innerWidth >= 900, mr = wide ? 22 : 14, mb = wide ? 22 : (signedIn() ? 96 : 20), z = 54;
    document.documentElement.style.setProperty('--as-fb', mb + 'px'); btn.style.transformOrigin = '0 0'; btn.style.transform = 'translate(' + (vv.offsetLeft + vv.width - (z + mr) / s) + 'px,' + (vv.offsetTop + vv.height - (z + mb) / s) + 'px) scale(' + (1 / s) + ')';
  }
  function ensurePanel(){                                  // the panel only exists after the first tap on the button
    if(panel) return;
    scrim = document.createElement('div'); scrim.className = 'as-scrim'; scrim.hidden = true; document.body.appendChild(scrim);
    panel = document.createElement('section'); panel.id = 'asPanel'; panel.className = 'as-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Tibeb Help'); panel.hidden = true; document.body.appendChild(panel);
    scrim.addEventListener('click', close);
    panel.addEventListener('click', onClick);
    panel.addEventListener('submit', function(e){
      e.preventDefault(); var f = e.target;
      if(f.classList.contains('as-ask')) submitAsk(f); else if(f.classList.contains('as-who')) whoSend(); else if(mode === 'chat') send(); else sendReport();
    });
    panel.addEventListener('input', function(e){
      var t = e.target;
      if(t.id === 'asIn'){ t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 110) + 'px'; $('#asGo', panel).disabled = busy || !t.value.trim(); }
      else if(t.id === 'asRp'){ draft = t.value; $('#asCnt', panel).textContent = draft.length + ' / 1000'; $('#asMsg', panel).textContent = ''; }
      else if(t.name === 'asKind'){ kind = t.value; $('#asRp', panel).placeholder = HINT[kind] || 'Tell us.'; $('#asMsg', panel).textContent = ''; }
      else if(t.id === 'asName'){ whyEnable(); }
      else if(t.id === 'asAns'){ var m = $('.as-fe', panel); if(m) m.textContent = ''; if(t.dataset.digits) t.value = t.value.replace(/\D/g, '').slice(0, 6); }
    });
    panel.addEventListener('keydown', function(e){
      if(e.key === 'Escape'){ e.stopPropagation(); close(); return; }
      if(e.key === 'Enter' && !e.shiftKey && e.target.id === 'asIn' && !(e.isComposing)){ e.preventDefault(); send(); }
    });
    window.addEventListener('resize', fit);
    if(window.visualViewport){ window.visualViewport.addEventListener('resize', fit); window.visualViewport.addEventListener('scroll', fit); }
  }
  function fit(){                                          // keep the panel above the phone keyboard
    if(!panel || !open) return; var vv = window.visualViewport;
    panel.style.removeProperty('bottom'); panel.style.removeProperty('--as-h'); if(!vv) return;
    var kb = window.innerHeight - vv.height - vv.offsetTop;
    if(kb > 120 && window.innerWidth < 640){ panel.style.bottom = (kb + 8) + 'px'; panel.style.setProperty('--as-h', Math.round(vv.height - 16) + 'px'); }
  }
  function head(){
    var v = role() === 'visitor';
    return '<header class="as-h">'+(mode === 'report' ? '<button type="button" class="icon-btn as-hb" data-as="back" aria-label="Back to chat">'+ic('back')+'</button>' : '<span class="as-av" aria-hidden="true">'+ic('spark')+'</span>')+
      '<span class="as-t"><b>'+(mode === 'report' ? 'Send a report' : 'Tibeb Help')+'</b></span>'+
      (mode === 'chat' && (!v || vis.step === 'chat') ? '<button type="button" class="as-link" data-as="report">'+ic('mail')+'Report</button>' : '')+
      (mode === 'chat' && (msgs.length || (v && vis.step !== 'gate')) ? '<button type="button" class="icon-btn as-hb" data-as="clear" aria-label="Start a new chat">'+ic('plus')+'</button>' : '')+
      '<button type="button" class="icon-btn as-hb" data-as="close" aria-label="Close">'+ic('x')+'</button></header>';
  }
  function actionsHtml(m){
    return (m.acts || []).length ? '<div class="as-acts">'+m.acts.map(function(a){
      return a.type === 'go' ? '<button type="button" class="as-act" data-as="go" data-path="'+esc(a.path)+'">'+esc(a.label)+'</button>'
        : a.type === 'flow' ? '<button type="button" class="as-act gold" data-as="flow" data-flow="'+esc(a.flow)+'">'+esc(a.label)+'</button>'
        : '<button type="button" class="as-act gold" data-as="rep" data-kind="'+esc(a.kind)+'">'+ic('mail')+esc(a.label)+'</button>'; }).join('')+'</div>' : '';
  }
  function bubble(m){ return m.role === 'user' ? '<div class="as-m me"><div>'+inline(m.text)+'</div></div>' : '<div class="as-m bot"><div>'+rich(m.text)+(m.note ? '<small class="as-note">'+esc(m.note)+'</small>' : '')+'</div>'+actionsHtml(m)+optsHtml(m)+'</div>'; }
  function botSays(html){ return '<div class="as-m bot"><div>'+html+'</div></div>'; }

  /* signed out: 1) greeting + Start chat  2) name + student/teacher  3) chat */
  function gateBody(){
    return head()+'<div class="as-log">'+botSays('<p>Hi! I\u2019m Tibeb Help.</p><p>I can answer questions about Tibeb KSS, and help you sign up, log in or reset your password.</p>')+
      '<div class="as-start"><button type="button" class="btn gold block" data-as="start">Start chat</button></div></div>';
  }
  function whoBody(){
    return head()+'<div class="as-log">'+botSays('<p>What is your name?</p>')+
      '<form class="as-who"><input class="in" id="asName" maxlength="30" autocomplete="given-name" placeholder="Your name" aria-label="Your name" value="'+esc(vis.name)+'">'+
      '<div class="as-kinds" role="radiogroup" aria-label="I am a">'+['student', 'teacher'].map(function(w){ return '<button type="button" role="radio" class="as-kind" aria-checked="'+(vis.who === w)+'" data-as="who" data-who="'+w+'">'+(w === 'student' ? 'Student' : 'Teacher')+'</button>'; }).join('')+'</div>'+
      '<button type="submit" class="btn gold block" id="asWho" disabled>Send</button></form></div>';
  }
  function whyEnable(){ var b = $('#asWho', panel), n = $('#asName', panel); if(!b || !n) return; vis.name = n.value; b.disabled = !n.value.trim() || !vis.who; }
  function whoSend(){
    var n = $('#asName', panel); vis.name = n.value.trim().slice(0, 30); if(!vis.name || !vis.who) return;
    vis.step = 'chat'; msgs = [{ role:'assistant', text:'Nice to meet you, ' + vis.name + '. How can I help?', local:true }]; save(); draw(true);
  }
  function chipsHtml(){
    var v = role() === 'visitor';
    if(msgs.length > (v ? 1 : 0)) return '';
    var list = v ? (vis.who === 'teacher' ? [['flow', 'login', 'Log me in'], ['ask', 'How do I join as a teacher?'], ['flow', 'reset', 'I forgot my password']] : [['flow', 'signup', 'I\u2019m new. Sign me up'], ['flow', 'login', 'I have an account'], ['flow', 'reset', 'I forgot my password'], ['ask', 'What is Tibeb?']]) : CHIPS[role()].map(function(c){ return ['ask', c]; });
    return '<div class="as-chips">'+list.map(function(c){ return c[0] === 'flow' ? '<button type="button" class="as-chip" data-as="flow" data-flow="'+c[1]+'">'+esc(c[2])+'</button>' : '<button type="button" class="as-chip" data-as="ask" data-q="'+esc(c[1])+'">'+esc(c[1])+'</button>'; }).join('')+'</div>';
  }
  function chatBody(){
    var v = role() === 'visitor';
    if(v && vis.step === 'gate') return gateBody();
    if(v && vis.step === 'who') return whoBody();
    var p = store.data.profile, a = store.data.account, nm = (p && p.firstName) || (a && a.firstName) || '';
    var hi = v ? '' : botSays('<p>Hi'+(nm ? ' '+esc(nm) : '')+'! I\u2019m Tibeb Help.</p><p>Ask me anything about the site, or send a report.</p>');
    return head()+'<div class="as-log" id="asLog" role="log" aria-live="polite">'+hi+msgs.map(bubble).join('')+(busy ? '<div class="as-m bot"><div class="as-dots" aria-label="Typing"><i></i><i></i><i></i></div></div>' : '')+(flow ? '' : chipsHtml())+askHtml()+(flow ? '<div class="as-stop"><button type="button" class="as-lnk" data-as="stopflow">Cancel</button></div>' : '')+'</div>'+
      (flow ? '' : '<form class="as-f" autocomplete="off"><textarea id="asIn" rows="1" maxlength="500" placeholder="Type your question" aria-label="Your question"></textarea><button type="submit" class="as-send" id="asGo" aria-label="Send" disabled>'+ic('send')+'</button></form>');
  }
  function reportBody(){
    var list = KIND_LIST[role()];
    return head()+'<form class="as-r"><div class="as-kinds" role="radiogroup" aria-label="Topic">'+list.map(function(k){ return '<label class="as-k"><input type="radio" name="asKind" value="'+k+'"'+(k === kind ? ' checked' : '')+'><span>'+KIND_LABEL[k]+'</span></label>'; }).join('')+'</div>'+
      '<label class="sr" for="asRp">Message</label><textarea id="asRp" class="in" maxlength="1000" rows="6" placeholder="'+esc(HINT[kind] || 'Tell us what happened or what you would like.')+'">'+esc(draft)+'</textarea><div class="as-rr"><p class="msg" id="asMsg" role="alert"></p><span class="cnt-note" id="asCnt">'+draft.length+' / 1000</span></div>'+
      '<button type="submit" class="btn gold block" id="asSend">Send report</button></form>';
  }

  /* ---- sign up / log in / reset inside the chat: a conversation, one small question at a time ----
     Bot messages sit on the left, the person's answers on the right. A password is shown as dots and is never stored. */
  function bot(text, opts, note){ msgs.push({ role:'assistant', text:text, note:note || '', flow:true, opts:opts || null }); }
  function me(text){ msgs.push({ role:'user', text:text, flow:true }); }
  function lastOpts(){ for(var i = msgs.length - 1; i >= 0; i--){ if(msgs[i].opts) return msgs[i]; if(msgs[i].role === 'user') return null; } return null; }
  function optsHtml(m){
    if(!flow || m !== lastOpts()) return '';
    return '<div class="as-acts">'+m.opts.map(function(o){
      if(o.k === 'google') return '<div id="asG" class="gbtn"></div>';
      if(o.k === 'resend') return '<button type="button" class="as-act" id="asRe" data-as="opt" data-k="resend" disabled>Send again</button>';
      return '<button type="button" class="as-act'+(o.gold ? ' gold' : '')+'" data-as="opt" data-k="'+o.k+'">'+esc(o.label)+'</button>'; }).join('')+'</div>';
  }
  var ASK = { email:['email', 'Your email', 'email', 'email'], pass:['password', 'Password', 'current-password'], code:['code', '6-digit code', 'one-time-code'] };
  function askHtml(){
    if(!flow || !flow.step || busy || !ASK[flow.step]) return '';
    var a = ASK[flow.step], pw = a[0] === 'password';
    return '<form class="as-ask" novalidate><div class="as-ask-in"><input class="in" id="asAns" type="'+(pw ? 'password' : a[0] === 'email' ? 'email' : 'text')+'" placeholder="'+a[1]+'" aria-label="'+a[1]+'" autocomplete="'+a[2]+'"'+
      (a[0] === 'email' ? ' inputmode="email" autocapitalize="none" spellcheck="false"' : a[0] === 'code' ? ' inputmode="numeric" maxlength="6" data-digits="1"' : '')+'>'+
      (pw ? '<button type="button" class="pwt" data-as="eye" aria-pressed="false" aria-label="Show password">'+ic('eye')+'</button>' : '')+
      '<button type="submit" class="as-send" aria-label="Send">'+ic('send')+'</button></div><p class="as-fe" role="alert"></p></form>';
  }
  function afterDraw(focus){
    clearInterval(tick);
    var g = $('#asG', panel); if(g) googleButton(g, onGoogle);
    var re = $('#asRe', panel); if(re && flow){ var paint = function(){ var left = Math.ceil((flow.until - Date.now()) / 1000); re.disabled = left > 0; re.textContent = left > 0 ? 'Send again in ' + left + 's' : 'Send again'; if(left <= 0) clearInterval(tick); }; paint(); tick = setInterval(paint, 1000); }
    var log = $('#asLog', panel); if(log) log.scrollTop = log.scrollHeight;
    if(focus && window.innerWidth >= 640){ var f = $('#asAns', panel); if(f) f.focus({ preventScroll:true }); }
  }
  function say2(focus){ draw(false); afterDraw(focus); }
  function startFlow(type){
    if(role() !== 'visitor') return;
    var o = lastOpts(); if(o) o.opts = null;
    flow = { type:type, step:'', email:(flow && flow.email) || '', until:0 };
    if(vis.step !== 'chat'){ vis.step = 'chat'; if(!msgs.length) msgs = [{ role:'assistant', text:'Hi' + (vis.name ? ' ' + vis.name : '') + '!', local:true }]; }
    var g = CONFIG.googleClientId && vis.who !== 'teacher' && type !== 'reset';
    if(type === 'reset') ask('email', 'What is your email?');
    else if(g) bot(type === 'signup' ? 'Let\u2019s sign you up. Google or email?' : 'Let\u2019s log you in. Google or email?', [{ k:'google' }, { k:'email', label:'Email' }]);
    else ask('email', 'What is your email?');
    say2(true);
  }
  function ask(step, text, opts, note){ flow.step = step; bot(text, opts, note); }
  function ferr(msg){ var m = $('.as-fe', panel); if(m) m.textContent = msg; var f = $('#asAns', panel); if(f) f.focus({ preventScroll:true }); }
  function why(err){
    var c = err && err.code;
    return c === 'locked' ? 'Too many tries. Wait a minute, or reset your password.' : c === 'bad' ? 'That email or password isn\u2019t right.' : c === 'bad_code' ? 'That code isn\u2019t right. Try again.' : c === 'expired' ? 'That code has expired.' :
      c === 'too_many' ? 'Too many wrong codes. Ask for a new one.' : c === 'wait' ? 'Please wait ' + err.seconds + ' seconds.' : c === 'slow_down' ? 'That is a lot of tries. Please try again later.' : c === 'offline' ? 'No internet. Check your connection.' : 'Something went wrong. Please try again.';
  }
  function working(fn){ busy = true; say2(false); return fn().then(function(r){ busy = false; return r; }, function(e){ busy = false; throw e; }); }
  function done(r, msg){ flow = null; close(); forget(); if(r.isNew && r.account && r.account.role === 'student' && !store.data.profile){ googleDone(r, msg); } else authDone(r.account, r, msg); }
  function onGoogle(credential){
    var o = lastOpts(); if(o) o.opts = null; me('Google');
    working(function(){ return API.google(credential); }).then(function(r){ done(r, 'Welcome back.'); }).catch(function(e){
      bot(e && e.code === 'forbidden' ? 'That Google account can\u2019t be used here.' : 'That didn\u2019t work. Please try again.', [{ k:'email', label:'Use email', gold:true }, { k:'stop', label:'Cancel' }]); say2(false); });
  }
  function codeStep(email){
    flow.until = Date.now() + 45000;
    ask('code', 'I sent a 6-digit code to ' + email + '. Type it here.', [{ k:'resend' }, { k:'diff', label:'Different email' }], 'Check spam too. The code works for 24 hours.');
  }
  /* a forgotten password is a link in an email (the same one as the Forgot password page): nothing to type here */
  function linkStep(email){
    flow.until = Date.now() + 45000; flow.step = '';
    bot('If ' + email + ' has a password account, I sent a link. Open it to choose a new password.', [{ k:'resend' }, { k:'diff', label:'Different email' }, { k:'login', label:'Back to log in' }], 'Check spam too. The link works for 24 hours. Google accounts have no password.');
  }
  function submitAsk(form){
    var inp = $('#asAns', form), v = inp.value, f = flow, st = f.step; if(!st) return;
    if(st === 'email'){
      v = v.trim(); if(!v) return ferr('Please type your email.'); if(!EMAIL_RE.test(v)) return ferr('That email doesn\u2019t look right.');
      me(v); f.email = v;
      if(f.type === 'reset'){
        working(function(){ return API.requestReset(v); }).then(function(){ if(!CONFIG.mail){ flow.step = ''; bot('Email is not switched on yet, so I can\u2019t send a link. Please ask the school owner to help you.', [{ k:'login', label:'Back to log in' }]); } else linkStep(v); say2(false); }).catch(function(e){ bot(why(e) + ' Type your email again.'); flow.step = 'email'; say2(true); });
      } else { ask('pass', f.type === 'signup' ? 'Choose a password. At least 8 characters.' : 'What is your password?'); say2(true); }
    } else if(st === 'pass'){
      if(!v) return ferr('Please type your password.');
      var pe = f.type === 'signup' ? pwProblem(v) : ''; if(pe) return ferr(pe);
      me('\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'); f.step = '';
      if(f.type === 'login'){
        working(function(){ return API.login(f.email, v); }).then(function(r){ done(r, 'Welcome back.'); }).catch(function(e){
          bot(why(e), [{ k:'again', label:'Try again', gold:true }, { k:'reset', label:'Forgot password' }]); say2(false); });
      } else {
        working(function(){ return API.joinStart(f.email, v); }).then(function(r){ if(r.sent){ codeStep(f.email); say2(true); } else done(r, 'Account created. Add your name and class to finish.'); }).catch(function(e){
          if(e && e.code === 'exists') bot('That email already has an account.', [{ k:'login', label:'Log in', gold:true }, { k:'diff', label:'Different email' }]);
          else { bot(why(e) + ' Choose your password again.'); f.step = 'pass'; }
          say2(f.step === 'pass'); });
      }
    } else if(st === 'code'){
      v = v.replace(/\D/g, ''); if(v.length !== 6) return ferr('Please type the 6 digits from the email.');
      me(v);
      working(function(){ return API.joinVerify(f.email, v); }).then(function(r){ done(r, 'Email confirmed. Add your name and class to finish.'); }).catch(function(e){
          if(e && (e.code === 'expired' || e.code === 'too_many')){ f.step = ''; bot(why(e), [{ k:'resend', label:'Send a new code', gold:true }]); say2(false); }
          else { bot(why(e)); say2(true); } });
    }
  }
  function onOpt(k){
    var o = lastOpts(), label = o && o.opts ? (o.opts.filter(function(x){ return x.k === k; })[0] || {}).label : '';
    if(k === 'resend'){
      if(!flow || Date.now() < flow.until) return; var f = flow, re = $('#asRe', panel); if(re){ re.disabled = true; re.textContent = 'Sending\u2026'; }
      var call = f.type === 'signup' ? API.joinResend(f.email) : API.requestReset(f.email);
      call.then(function(){ f.until = Date.now() + 45000; toast(f.type === 'signup' ? 'New code sent.' : 'New link sent.'); if(!f.step && f.type === 'signup'){ f.step = 'code'; } say2(f.type === 'signup'); }).catch(function(x){ var c = x && x.code; toast(c === 'wait' ? 'Please wait ' + x.seconds + ' seconds.' : c === 'expired' ? 'Please start again.' : 'We couldn\u2019t send it. Try again in a minute.'); f.until = Date.now() + 5000; say2(false); });
      return;
    }
    if(o) o.opts = null;
    if(k === 'email'){ if(label) me(label); ask('email', 'What is your email?'); }
    else if(k === 'diff'){ me('Different email'); flow.until = 0; ask('email', 'What is your email?'); }
    else if(k === 'again'){ me('Try again'); ask('pass', 'What is your password?'); }
    else if(k === 'reset'){ me('Forgot password'); var em = flow.email; flow = { type:'reset', step:'', email:em, until:0 }; ask('email', 'What is your email?'); }
    else if(k === 'login'){ me(label || 'Log in'); var em2 = flow ? flow.email : ''; flow = { type:'login', step:'', email:em2, until:0 }; ask('email', 'What is your email?'); }
    else if(k === 'stop'){ flow = null; }
    say2(true);
  }

  function draw(keepFocus){ save();
    if(!panel) return; panel.innerHTML = mode === 'report' ? reportBody() : chatBody();
    var log = $('#asLog', panel); if(log) log.scrollTop = log.scrollHeight;
    if(keepFocus && window.innerWidth >= 640){ var f = $(mode === 'report' ? '#asRp' : role() === 'visitor' && vis.step === 'who' ? '#asName' : '#asIn', panel); if(f) f.focus({ preventScroll:true }); }
    if(mode === 'chat') afterDraw(false);
  }
  function show(){
    if(open) return; build(); ensurePanel(); lastFocus = document.activeElement; open = true; mode = 'chat'; panel.hidden = false; scrim.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-label', 'Close Tibeb Help'); btn.classList.add('on');
    document.body.classList.add('as-open'); fit(); draw(true); save();
  }
  function close(){
    if(!open) return; open = false; clearInterval(tick); panel.hidden = true; scrim.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Open Tibeb Help'); btn.classList.remove('on'); document.body.classList.remove('as-open'); save();
    if(lastFocus && lastFocus.focus && document.contains(lastFocus)) try{ lastFocus.focus({ preventScroll:true }); }catch(e){}
  }

  /* ---- asking the AI ---- */
  function say(m){ msgs.push(m); save(); }
  function send(text){
    var ta = $('#asIn', panel); var t = String(text != null ? text : (ta ? ta.value : '')).trim(); if(!t || busy) return;
    say({ role:'user', text:t.slice(0, 500) }); busy = true; draw(true);
    var h = msgs.filter(function(m){ return !m.temp && !m.flow; }).slice(-10).map(function(m){ return { role:m.role, text:m.text }; });
    (role() === 'visitor' ? API.askVisitor(h, vis.who, vis.name, location.pathname) : API.askAssistant(h, location.pathname)).then(function(r){
      busy = false; say({ role:'assistant', text:r.text, acts:r.actions || [] }); if(open) draw(true);
    }).catch(function(e){
      busy = false;
      var slow = e && e.code === 'slow_down', out = e && e.code === 'signed_out' ? 'You are logged out. Log in again to chat.' : slow ? 'That is a lot of questions for now. Please try again in a little while.' : e && e.code === 'offline' ? 'No internet. Check your connection and try again.' : 'I can\u2019t answer right now. Please try again, or send a report.';
      msgs.push({ role:'assistant', text:out, acts:slow || (e && e.code === 'offline') ? [] : [{ type:'report', kind:'bug', label:'Send a report' }], temp:true }); if(open) draw(true);
    });
  }
  function sendReport(){
    var v = draft.trim(), m = $('#asMsg', panel);
    if(!kind){ m.textContent = 'Please choose a topic.'; var f1 = $('[name=asKind]', panel); if(f1) f1.focus(); return; }
    if(v.length < 10){ m.textContent = 'Please tell us a little more.'; $('#asRp', panel).focus(); return; }
    var b = $('#asSend', panel); if(b.disabled) return; b.disabled = true; b.textContent = 'Sending\u2026';
    API.sendFeedback(v, location.pathname, kind).then(function(){
      draft = ''; kind = ''; mode = 'chat'; say({ role:'assistant', text:'Thank you. Your report is sent. We read every one.', local:true }); if(role() === 'visitor' && vis.step !== 'chat') vis.step = 'chat'; draw(true);
    }).catch(function(e){ b.disabled = false; b.textContent = 'Send report'; m.textContent = e && e.code === 'slow_down' ? 'You sent a lot of reports. Please try again later.' : 'We couldn\u2019t send that. Check your internet and try again.'; });
  }
  function lastQuestion(){ for(var i = msgs.length - 1; i >= 0; i--) if(msgs[i].role === 'user') return msgs[i].text; return ''; }
  function onClick(e){
    var t = e.target.closest('[data-as]'); if(!t) return; var a = t.dataset.as;
    if(a === 'close') close();
    else if(a === 'start'){ vis.step = 'who'; save(); draw(true); }
    else if(a === 'who'){ vis.who = t.dataset.who; $$('.as-kind', panel).forEach(function(x){ x.setAttribute('aria-checked', String(x.dataset.who === vis.who)); }); whyEnable(); }
    else if(a === 'ask') send(t.dataset.q);
    else if(a === 'flow') startFlow(t.dataset.flow);
    else if(a === 'opt') onOpt(t.dataset.k);
    else if(a === 'stopflow'){ var oo = lastOpts(); if(oo) oo.opts = null; flow = null; msgs = msgs.filter(function(m){ return !m.flow; }); draw(true); }
    else if(a === 'eye'){ var i = $('#asAns', panel), on = i.type === 'password'; i.type = on ? 'text' : 'password'; t.innerHTML = ic(on ? 'eyeoff' : 'eye'); t.setAttribute('aria-pressed', String(on)); t.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); }
    else if(a === 'report'){ mode = 'report'; draw(true); }
    else if(a === 'rep'){ var k = t.dataset.kind; kind = KIND_LIST[role()].indexOf(k) >= 0 ? k : ''; if(!draft) draft = lastQuestion(); mode = 'report'; draw(true); }
    else if(a === 'back'){ mode = 'chat'; draw(true); }
    else if(a === 'clear'){ forget(); draw(true); }
    else if(a === 'go'){ var p = t.dataset.path; close(); go(p); }
  }

  /* ---- when to show the button ---- */
  var last = null;
  function sync(){
    build(); var w = who();
    if(w !== last){ if(last !== null && last !== 'visitor') forget(); var first = last === null; load(); last = w; if(open) draw(false); else if(first && reopen && allowed()) show(); }
    var ok = allowed(); btn.hidden = !ok; place(); document.body.classList.toggle('as-vis', !signedIn()); if(!ok && open) close();
  }
  window.addEventListener('tibeb:nav', sync);
  document.addEventListener('DOMContentLoaded', sync);
  if(document.readyState !== 'loading') sync();
})();
