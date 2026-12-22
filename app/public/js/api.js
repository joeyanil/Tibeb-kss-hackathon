'use strict';
/* =====================================================================
   API  -  the one place the screens talk to the Worker (/api/...).
   Every function returns a promise. A failed call throws { code, status, ... }
   where `code` is the plain word the server sent ('bad', 'locked', 'exists' ...).
   Network trouble throws { code:'offline' }.
   ===================================================================== */
function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }

/* what this phone remembers about a guest, so "Continue as a guest" brings the same student back after a log out */
function guestMemory(){ try{ var g = JSON.parse(localStorage.getItem('tibeb.guest')); return g && g.code && g.resume ? g : null; }catch(e){ return null; } }
function rememberGuest(code, resume, name){ try{ localStorage.setItem('tibeb.guest', JSON.stringify({ code:code, resume:resume, name:name || '' })); }catch(e){} }
function forgetGuest(){ try{ localStorage.removeItem('tibeb.guest'); }catch(e){} }
/* delete means delete: everything this phone kept, and every copy the browser holds */
function wipeDevice(){
  try{ localStorage.clear(); }catch(e){} try{ sessionStorage.clear(); }catch(e){}
  store.reset(); memoClear();
  var jobs = [];
  try{ if(window.caches && caches.keys) jobs.push(caches.keys().then(function(ks){ return Promise.all(ks.map(function(k){ return caches.delete(k); })); })); }catch(e){}
  try{ if(navigator.serviceWorker && navigator.serviceWorker.getRegistrations) jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){ return Promise.all(rs.map(function(r){ return r.unregister(); })); })); }catch(e){}
  try{ if(window.indexedDB && indexedDB.databases) jobs.push(indexedDB.databases().then(function(ds){ ds.forEach(function(d){ if(d.name) indexedDB.deleteDatabase(d.name); }); })); }catch(e){}
  return Promise.all(jobs.map(function(j){ return j.catch(function(){}); }));
}
/* A short memory for reads that many people repeat: opening the same page again within a minute asks nobody.
   Anything this phone writes (an answer, an edit, a log in) clears it, so a person always sees their own changes at once.
   Changes made by someone else show up when the minute is over. */
var MEMO = { map:{}, ttl:{ '/api/home':60, '/api/progress':60, '/api/lessons':20 }, re:[[/^\/api\/subjects\/[^/]+\/topics$/, 60], [/^\/api\/topics\/[^/]+(\/note)?$/, 60]] };
function memoTtl(path){ if(MEMO.ttl[path]) return MEMO.ttl[path]; for(var i = 0; i < MEMO.re.length; i++) if(MEMO.re[i][0].test(path)) return MEMO.re[i][1]; return 0; }
function memoClear(){ MEMO.map = {}; }
function http(method, path, data){
  var ttl = method === 'GET' ? memoTtl(path) : 0, hit = ttl && MEMO.map[path];
  if(hit && Date.now() - hit.at < ttl * 1000) return Promise.resolve(JSON.parse(hit.body));
  if(method !== 'GET') memoClear();
  return rawHttp(method, path, data).then(function(j){ if(ttl) MEMO.map[path] = { at:Date.now(), body:JSON.stringify(j) }; return j; });
}
function rawHttp(method, path, data){
  var o = { method:method, credentials:'same-origin', headers:{ 'x-tibeb':'1' } };
  if(data !== undefined){ o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(data); }
  return fetch(path, o).catch(function(){ throw { code:'offline', status:0 }; }).then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(j){
      if(r.ok) return j;
      var e = (j && j.error) || {}; var out = { code:e.code || 'error', status:r.status };
      Object.keys(e).forEach(function(k){ if(k !== 'code') out[k] = e[k]; });
      throw out;
    });
  });
}
function q(o){ var s = Object.keys(o || {}).filter(function(k){ return o[k] != null; }).map(function(k){ return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); return s ? '?' + s : ''; }
function enc(x){ return encodeURIComponent(x); }
/* sign-in style calls return the whole "who am I" record; keep the page's copy in step with it */
function adopt(me){ memoClear(); store.adopt(me); return me; }

var CONFIG = { school:SCHOOL, grades:GRADES, googleClientId:null, mail:false };

var API = {
  /* at start: who is this phone, and what does the school look like */
  boot:function(){
    return Promise.all([ http('GET', '/api/config'), http('GET', '/api/me') ]).then(function(r){
      CONFIG = r[0]; SCHOOL = r[0].school; GRADES = r[0].grades; adopt(r[1]); return r[1];
    });
  },
  me:function(){ return http('GET', '/api/me').then(adopt); },
  getGrades:function(){ return Promise.resolve(JSON.parse(JSON.stringify(GRADES))); },

  /* ---- student ---- */
  registerGuest:function(p){ return http('POST', '/api/guests', p).then(function(r){ if(r.resume) rememberGuest(r.guestId, r.resume, p.firstName); return API.me().then(function(){ return r; }); }); },
  resumeGuest:function(){ var g = guestMemory(); if(!g) return Promise.reject({ code:'gone' }); return http('POST', '/api/guests/resume', { code:g.code, resume:g.resume }).then(adopt).catch(function(e){ if(e && e.code === 'gone') forgetGuest(); throw e; }); },
  updateAvatar:function(k){ return http('PATCH', '/api/me/profile', { avatar:k }).then(function(r){ if(store.data.profile) store.data.profile.avatar = k; return r; }); },
  updateProfile:function(p){ return http('PATCH', '/api/me/profile', p).then(function(r){ return API.me().then(function(){ return r; }); }); },
  getHome:function(){ return http('GET', '/api/home'); },
  getSubjectTopics:function(grade, section, id){ return http('GET', '/api/subjects/' + enc(id) + '/topics'); },
  getTopic:function(id){ return http('GET', '/api/topics/' + enc(id)); },
  getPractice:function(id, set){ return http('GET', '/api/topics/' + enc(id) + '/practice' + (set ? '?set=' + set : '')); },
  checkAnswer:function(qid, choice){ return http('POST', '/api/practice/check', { questionId:qid, choice:choice }); },
  finishPractice:function(id, firstQid, timeUp){ return http('POST', '/api/topics/' + enc(id) + '/finish', { answers:[{ questionId:firstQid }], timeUp:!!timeUp }).then(function(r){
    if(r && typeof r.mastery === 'number'){ store.data.mastery[id] = r.mastery; } return r; }); },
  teacherNote:function(id){ return http('GET', '/api/lessons/' + enc(id) + '/note'); },
  askNote:function(id){ return http('POST', '/api/lessons/' + enc(id) + '/note'); },
  getNote:function(id){ return http('GET', '/api/topics/' + enc(id) + '/note'); },
  getProgress:function(){ return http('GET', '/api/progress'); },

  /* ---- tests ---- */
  listTests:function(){ return http('GET', '/api/tests'); },
  getTestInfo:function(id){ return http('GET', '/api/tests/' + enc(id)); },
  startTest:function(id){ return http('POST', '/api/tests/' + enc(id) + '/start'); },
  saveTestAnswer:function(sid, qid, choice, flag){ return http('POST', '/api/test-sessions/' + enc(sid) + '/answer', { questionId:qid, choice:choice, flag:!!flag }); },
  submitTest:function(sid){ return http('POST', '/api/test-sessions/' + enc(sid) + '/submit').then(function(r){ return API.me().then(function(){ return r; }); }); },
  logTestEvent:function(sid, type){ return http('POST', '/api/test-sessions/' + enc(sid) + '/events', { type:type }).catch(function(){}); },
  setLessonTest:function(id, size){ return http('PATCH', '/api/lessons/' + enc(id) + '/test', { size:size }); },

  /* ---- accounts ---- */
  login:function(email, pw){ return http('POST', '/api/auth/login', { email:email, password:pw }).then(adopt); },
  signup:function(email, pw){ return http('POST', '/api/auth/signup', { email:email, password:pw }).then(adopt); },
  google:function(credential){ return http('POST', '/api/auth/google', { credential:credential }).then(adopt); },
  logout:function(){ return http('POST', '/api/auth/logout').then(function(){ store.reset(); return { ok:true }; }); },
  requestReset:function(email){ return http('POST', '/api/auth/forgot', { email:email }); },
  checkReset:function(token){ return http('GET', '/api/auth/reset/' + enc(token)); },
  resetPassword:function(token, pw){ return http('POST', '/api/auth/reset', { token:token, password:pw }); },
  changePassword:function(cur, nw){ return http('POST', '/api/auth/password', { current:cur, 'new':nw }); },
  setPassword:function(pw){ return http('POST', '/api/auth/password/set', { password:pw }).then(function(r){ if(store.data.account) store.data.account.hasPassword = true; return r; }); },
  resendVerification:function(){ return http('POST', '/api/auth/verify/resend'); },
  confirmEmail:function(token){ return http('POST', '/api/auth/verify', { token:token }); },
  deleteAccount:function(){ return http('DELETE', '/api/me').then(function(r){ return wipeDevice().then(function(){ return r; }); }); },
  sendFeedback:function(msg, page, kind){ return http('POST', '/api/feedback', { message:msg, page:page, kind:kind }); },
  askVisitor:function(messages, who, name, page){ return http('POST', '/api/assistant/visitor', { messages:messages, who:who, name:name, page:page }); },
  joinStart:function(email, pw){ return http('POST', '/api/auth/join/start', { email:email, password:pw }).then(function(r){ return r.sent ? r : adopt(r); }); },
  joinResend:function(email){ return http('POST', '/api/auth/join/resend', { email:email }); },
  joinVerify:function(email, code){ return http('POST', '/api/auth/join/verify', { email:email, code:code }).then(adopt); },
  askAssistant:function(messages, page){ return http('POST', '/api/assistant', { messages:messages, page:page }); },

  /* ---- owner ---- */
  createInvite:function(){ return http('POST', '/api/owner/invites'); },
  listInvites:function(){ return http('GET', '/api/owner/invites'); },
  cancelInvite:function(id){ return http('POST', '/api/owner/invites/' + enc(id) + '/cancel'); },
  ownerOverview:function(){ return http('GET', '/api/owner/overview'); },
  ownerStorage:function(){ return http('GET', '/api/owner/storage'); },
  ownerCleanup:function(){ return http('POST', '/api/owner/cleanup', {}); },
  ownerDeleteLesson:function(id){ return http('DELETE', '/api/owner/lessons/' + enc(id)); },
  ownerUsers:function(role, q){ return http('GET', '/api/owner/users?role=' + role + '&q=' + enc(q || '')); },
  ownerReports:function(status){ return http('GET', '/api/owner/reports' + (status ? '?status=' + status : '')); },
  ownerReportStatus:function(id, status){ return http('PATCH', '/api/owner/reports/' + enc(id), { status:status }); },
  ownerReportDelete:function(id){ return http('DELETE', '/api/owner/reports/' + enc(id)); },
  listTeachers:function(){ return http('GET', '/api/owner/teachers'); },

  /* ---- teacher: join ---- */
  checkInvite:function(tok){ return http('GET', '/api/invites/' + enc(tok)); },
  teacherSignup:function(tok, email, pw){ return http('POST', '/api/auth/teacher/signup', { token:tok, email:email, password:pw }).then(adopt); },
  teacherStart:function(tok, email, pw){ return http('POST', '/api/auth/teacher/start', { token:tok, email:email, password:pw }).then(function(r){ return r.sent ? r : adopt(r); }); },
  teacherResend:function(tok, email){ return http('POST', '/api/auth/teacher/resend', { token:tok, email:email }); },
  teacherVerify:function(tok, email, code){ return http('POST', '/api/auth/teacher/verify', { token:tok, email:email, code:code }).then(adopt); },
  teacherGoogle:function(tok, credential){ return http('POST', '/api/auth/teacher/google', { token:tok, credential:credential }).then(adopt); },
  saveTeacherProfile:function(pr){ return http('PATCH', '/api/me/teacher-profile', pr).then(adopt).then(function(me){ return { profile:me.account && me.account.profile }; }); },

  /* ---- teacher: lessons ---- */
  aiLimit:function(){ return http('GET', '/api/ai/limit'); },
  listLessons:function(){ return http('GET', '/api/lessons'); },
  retryTwins:function(id){ return http('POST', '/api/lessons/' + enc(id) + '/twins', {}); },
  getLesson:function(id){ return http('GET', '/api/lessons/' + enc(id)); },
  /* d = { file:File, group, subject, sections, count, title, note }; onProgress(0..1) while the file goes up */
  createLesson:function(d, onProgress){
    return new Promise(function(resolve, reject){
      var fd = new FormData(); if(d.file) fd.append('file', d.file, d.file.name); (d.images || []).forEach(function(b, i){ fd.append('images', b, 'photo' + (i + 1) + '.jpg'); });
      fd.append('meta', JSON.stringify({ group:d.group, subject:d.subject, sections:d.sections, count:d.count, title:d.title || '', note:d.note || '' }));
      var x = new XMLHttpRequest(); x.open('POST', '/api/lessons'); x.setRequestHeader('x-tibeb', '1'); x.responseType = 'json';
      if(x.upload && onProgress) x.upload.onprogress = function(e){ if(e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onerror = function(){ reject({ code:'offline', status:0 }); };
      x.onload = function(){
        var j = x.response || {};
        if(x.status >= 200 && x.status < 300){ memoClear(); return resolve(j); }
        var e = j.error || {}; var out = { code:e.code || 'error', status:x.status }; Object.keys(e).forEach(function(k){ if(k !== 'code') out[k] = e[k]; }); reject(out);
      };
      x.send(fd);
    });
  },
  lessonSections:function(id, sections){ return http('PATCH', '/api/lessons/' + enc(id), { sections:sections }); },
  editLesson:function(id, d){ return http('PATCH', '/api/lessons/' + enc(id), d); },
  renameLesson:function(id, title){ return http('PATCH', '/api/lessons/' + enc(id), { title:title }); },
  retryLesson:function(id){ return http('POST', '/api/lessons/' + enc(id) + '/retry'); },
  updateQuestion:function(id, qid, patch){ return http('PATCH', '/api/lessons/' + enc(id) + '/questions/' + enc(qid), patch); },
  removeQuestion:function(id, qid){ return http('DELETE', '/api/lessons/' + enc(id) + '/questions/' + enc(qid)); },
  approveAll:function(id, ids){ return http('POST', '/api/lessons/' + enc(id) + '/approve', ids ? { ids:ids } : undefined); },
  publishLesson:function(id){ return http('POST', '/api/lessons/' + enc(id) + '/publish'); },
  unpublishLesson:function(id){ return http('POST', '/api/lessons/' + enc(id) + '/unpublish'); },
  messageLesson:function(id, text){ return http('POST', '/api/lessons/' + enc(id) + '/messages', { text:text }); },
  deleteLesson:function(id){ return http('DELETE', '/api/lessons/' + enc(id)); },

  /* ---- teacher: insights ---- */
  getEvents:function(){ return http('GET', '/api/insights/events'); },
  analyze:function(facts){ return http('POST', '/api/insights/analyze', { facts:facts }); }
};

/* "Continue with Google": the school's Google client id comes from /api/config. Nothing is shown when it is not set. */
var gsiLoading = null;
function loadGoogle(){
  if(window.google && window.google.accounts) return Promise.resolve();
  if(!gsiLoading) gsiLoading = new Promise(function(res, rej){ var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = function(){ gsiLoading = null; rej(); }; document.head.appendChild(s); });
  return gsiLoading;
}
var G_LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44 38 46.5 31.8 46.5 24.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.7-6c-2.1 1.5-4.9 2.4-8.3 2.4-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
// Our own button face (it matches the other buttons in light and dark). Google's real button sits invisibly on top, so a tap is a real Google sign-in.
function googleButton(box, onCredential){
  if(!box || !CONFIG.googleClientId) return;
  box.className = 'gx'; box.innerHTML = '<span class="gx-face">'+G_LOGO+'Continue with Google</span><div class="gx-clip"><div class="gx-real"></div></div>';
  var real = box.querySelector('.gx-real');
  loadGoogle().then(function(){
    google.accounts.id.initialize({ client_id:CONFIG.googleClientId, callback:function(r){ if(r && r.credential) onCredential(r.credential); } });
    google.accounts.id.renderButton(real, { type:'standard', theme:'outline', size:'large', text:'continue_with', shape:'rectangular', width:Math.min(400, box.clientWidth || 320) });
    var t = setInterval(function(){ if(real.querySelector('iframe,div[role=button]')){ box.classList.add('on'); clearInterval(t); } }, 120);
    setTimeout(function(){ clearInterval(t); }, 8000);
  }).catch(function(){ box.innerHTML = ''; });
}
