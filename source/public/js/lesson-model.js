// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   LESSON MODEL  -  small shared pieces the lesson and test screens need.
   The Worker is the source of truth; these only label what it sends.
   ===================================================================== */
var JOB_STEPS = [['upload', 'Uploading your file'], ['read', 'Reading your file'], ['concepts', 'Finding the key ideas'], ['write', 'Writing the questions'], ['check', 'Checking each question against your file'], ['extras', 'Writing deeper questions on the same ideas'], ['twins', 'Writing a second version of each question'], ['hints', 'Writing hints for wrong answers']];
function newJob(){ var st = {}; JOB_STEPS.forEach(function(x){ st[x[0]] = { state:'wait', done:0, total:0, note:'' }; }); return { steps:st, log:[], error:null }; }
function jobStep(J, k){ return J.steps[k] || { state:'wait', done:0, total:0, note:'' }; }
/* test length rule (same as the server): 10 questions = 20 min, 20 questions = 30 min */
function testMinutes(n){ return n >= 20 ? 30 : n >= 10 ? 20 : Math.max(5, Math.round(n * 1.5)); }
function testSecs(n){ return testMinutes(n) * 60; }
function plural(n, one, many){ return n + ' ' + (n === 1 ? one : many); }
/* what the AI was told about a lesson, shown to the teacher as "What the AI knows" */
function aiContext(l){
  var a = String(l.group).split('-');
  return {
    school:SCHOOL.name, teacher:l.teacherName || '',
    grade:+a[0], stream:a[1] && STREAMS[a[1]] ? STREAMS[a[1]].name : null,
    subject:l.subject && l.subject.name ? l.subject.name : '', sections:(l.sections || []).slice(),
    questionsWanted:l.count, file:{ name:l.file.name, type:l.file.type === 'images' ? 'Photos' : (FILE_OK[fileExt(l.file.name)] || 'File'), size:l.file.size },
    teacherNote:l.note || '', instructions:(l.messages || []).filter(function(m){ return m.from === 'teacher'; }).map(function(m){ return m.text; })
  };
}

/* Tells the teacher / owner when the AI is not set up. `owner` adds the fix. */
function aiBanner(owner){
  var a = CONFIG.ai; if(!a || a.main) return '';
  var fix = owner ? ' Add <b>GROQ_API_KEY</b> (and <b>GROQ_API_KEY_2</b>, <b>GEMINI_API_KEY</b>) as secrets on the Worker in Cloudflare.' : ' Ask the school owner to add the AI keys.';
  if(!a.ready) return '<div class="err" role="alert" style="margin:14px 0">'+ic('info')+'<span><b>Tibeb is not set up.</b> Lessons can’t be turned into questions yet.'+fix+'</span></div>';
  return '<div class="warn" role="note" style="margin:14px 0">'+ic('info')+'<span><b>Tibeb is running on backup.</b> Questions will still be written, but with a small daily limit and lower quality.'+fix+'</span></div>';
}
