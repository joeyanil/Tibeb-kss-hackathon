// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* =====================================================================
   STUDY NOTE  -  written by the AI for the students from the teacher's lesson (see src/worker/ai/notes.js).
   The same page is used by students (/topic/:id/note) and by teachers who preview it (/t/lesson/:id/note).
   A student can read it here, print it / save it as PDF, or download it as one web page file that opens offline.
   ===================================================================== */
function noteBlock(b){
  if(b.t === 'p') return '<p>'+esc(b.text)+'</p>';
  if(b.t === 'tip') return '<div class="nt-tip"><b>Remember</b><span>'+esc(b.text)+'</span></div>';
  if(b.t === 'list') return '<ul>'+b.items.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('')+'</ul>';
  if(b.t === 'steps') return '<ol>'+b.items.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('')+'</ol>';
  if(b.t === 'terms') return '<dl class="nt-terms">'+b.items.map(function(x){ return '<dt>'+esc(x.term)+'</dt><dd>'+esc(x.meaning)+'</dd>'; }).join('')+'</dl>';
  if(b.t === 'formula') return '<div class="nt-formula"><code>'+esc(b.text)+'</code>'+(b.note ? '<small>'+esc(b.note)+'</small>' : '')+'</div>';
  if(b.t === 'example') return '<div class="nt-ex"><b class="nt-exh">Worked example'+(b.title ? ': '+esc(b.title) : '')+'</b><p>'+esc(b.problem)+'</p><ol>'+b.steps.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('')+'</ol><p class="nt-ans"><b>Answer:</b> '+esc(b.answer)+'</p></div>';
  if(b.t === 'table') return '<div class="nt-tw"><table><thead><tr>'+b.head.map(function(h){ return '<th>'+esc(h)+'</th>'; }).join('')+'</tr></thead><tbody>'+b.rows.map(function(r){ return '<tr>'+r.map(function(c){ return '<td>'+esc(c)+'</td>'; }).join('')+'</tr>'; }).join('')+'</tbody></table></div>';
  return '';
}
function noteInner(n){
  var secs = (n.sections || []).map(function(s, i){ return '<section class="nt-sec"><h2><span>'+(i + 1)+'</span>'+esc(s.heading)+'</h2>'+s.blocks.map(noteBlock).join('')+'</section>'; }).join('');
  var kp = (n.keyPoints || []).length ? '<section class="nt-sec nt-key"><h2>Key points to remember</h2><ul>'+n.keyPoints.map(function(x){ return '<li>'+esc(x)+'</li>'; }).join('')+'</ul></section>' : '';
  var gl = (n.glossary || []).length ? '<section class="nt-sec"><h2>Word list</h2><dl class="nt-terms">'+n.glossary.map(function(x){ return '<dt>'+esc(x.term)+'</dt><dd>'+esc(x.meaning)+'</dd>'; }).join('')+'</dl></section>' : '';
  return '<p class="nt-intro">'+esc(n.intro || '')+'</p>'+secs+kp+gl;
}
var NOTE_FILE_CSS = 'body{font:17px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1b2440;max-width:760px;margin:0 auto;padding:24px 18px 60px;background:#fff}h1{font-size:28px;line-height:1.2;color:#0c2a6b;margin:6px 0 4px}.nt-sub{color:#5a6685;font-weight:600;margin:0 0 18px}.nt-intro{font-size:18px}'+
  'h2{font-size:21px;color:#0c2a6b;margin:30px 0 10px;display:flex;gap:10px;align-items:center}h2 span{background:#f5b400;color:#0c2a6b;border-radius:50%;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;flex:none}'+
  'ul,ol{padding-left:22px}li{margin:4px 0}.nt-terms dt{font-weight:800;margin-top:10px}.nt-terms dd{margin:2px 0 0 0;color:#39445f}.nt-formula{background:#eef3ff;border-radius:14px;padding:14px 16px;margin:12px 0}.nt-formula code{display:block;font:700 19px/1.4 ui-monospace,Consolas,monospace;color:#0c2a6b}.nt-formula small{display:block;margin-top:6px;color:#4a5578}'+
  '.nt-ex{border:2px solid #dfe6fb;border-radius:14px;padding:12px 16px;margin:14px 0}.nt-exh{color:#0c2a6b}.nt-ans{background:#fff6dc;border-radius:10px;padding:8px 12px}.nt-tip{background:#fff6dc;border-radius:14px;padding:12px 16px;margin:12px 0}.nt-tip b{display:block;color:#8a5a00;font-size:13px;text-transform:uppercase;letter-spacing:.06em}'+
  '.nt-tw{overflow-x:auto}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #d6def5;padding:8px 10px;text-align:left}th{background:#eef3ff}.nt-key{background:#eef3ff;border-radius:16px;padding:6px 18px 14px}';
function noteFile(n, title){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' - Study Note</title><style>'+NOTE_FILE_CSS+'</style></head><body><h1>'+esc(title)+'</h1><p class="nt-sub">Study Note · Tibeb KSS</p>'+noteInner(n)+'</body></html>';
}
function noteDownload(n, title){
  var blob = new Blob([noteFile(n, title)], { type:'text/html' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = (title.replace(/[^A-Za-z0-9 _-]+/g, '').trim().slice(0, 60) || 'Study note') + ' - Study Note.html';
  document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function pageNote(el, id, teacher){
  var alive = true, note = null, back = teacher ? '/t/lesson/'+encodeURIComponent(id) : '/topic/'+encodeURIComponent(id);
  function head(){ return '<div class="nt-top"><a class="icon-btn" href="'+back+'" aria-label="Go back">'+ic('back')+'</a><span class="nt-chip">'+(teacher ? 'What students see' : 'Study Note')+'</span>'+(note ? '<button class="icon-btn nt-dl" type="button" data-act="dl" aria-label="Download">'+ic('download')+'</button>' : '<span class="nt-dl-sp"></span>')+'</div>'; }
  function gone(msg){ el.innerHTML = '<div class="page">'+head()+'<div class="card empty" style="margin-top:30px"><span class="tile" aria-hidden="true">'+ic('book')+'</span><h1 class="h1" style="font-size:22px">'+msg+'</h1><p>Check back in a little while.</p></div></div>'; }
  function draw(){
    el.innerHTML = '<div class="page nbook">'+head()+'<article class="card nt"><p class="eyebrow">Study Note</p><h1 class="nt-h" tabindex="-1">'+esc(note.title)+'</h1>'+noteInner(note)+'</article>'+
      '<div class="nt-act"><button class="btn ghost" type="button" data-act="print">Print or save as PDF</button></div></div>';
    var h = $('.nt-h', el); if(h) h.focus({ preventScroll:true });
    if(M.ok) M.from($$('.nt-sec,.nt-intro', el), { y:14, stagger:.04, duration:.4 });
  }
  var onClick = function(e){ var a = e.target.closest('[data-act]'); if(!a || !note) return; if(a.dataset.act === 'dl') noteDownload(note, note.title); else if(a.dataset.act === 'print') window.print(); };
  el.addEventListener('click', onClick);
  el.innerHTML = '<div class="page">'+head()+'<div class="sk" style="height:60px;border-radius:18px;margin-top:20px"></div><div class="sk" style="height:300px;border-radius:18px;margin-top:14px"></div></div>';
  var req = teacher ? API.teacherNote(id).then(function(r){ if(r.state !== 'ready') throw { code:'missing' }; r.body.title = r.body.title || ''; return r.body; }) : API.getNote(id);
  req.then(function(n){ if(!alive) return; note = n; if(teacher && !n.title) n.title = 'Study Note'; draw(); }).catch(function(e){ if(!alive) return; gone(e && e.code === 'missing' ? 'The Study Note isn&rsquo;t ready yet' : 'We couldn&rsquo;t load the Study Note'); });
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}
