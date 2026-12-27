'use strict';
/* =====================================================================
   STUDY NOTE  -  written by the AI for the students from the teacher's lesson (see src/worker/ai/notes.js).
   The same page is used by students (/topic/:id/note) and by teachers who preview it (/t/lesson/:id/note).
   A student can read it here or download it as a PDF file that opens offline.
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
/* ---- Download: a real PDF, made on the phone in one tap. Each A4 page is drawn on a canvas (so every letter and symbol the
   phone can show comes out right, including Amharic) and the page pictures are put into a PDF file. No library, no print window. */
function notePages(n, title){
  var W = 595, H = 842, M = 48, S = 2.2, TW = W - M * 2, pages = [], g, y;
  var FONT = getComputedStyle(document.body).fontFamily || 'sans-serif', INK = '#1b2440', NAVY = '#0c2a6b', SOFT = '#4a5578';
  function page(){
    var c = document.createElement('canvas'); c.width = Math.round(W * S); c.height = Math.round(H * S);
    g = c.getContext('2d'); g.scale(S, S); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; pages.push(c); y = M;
  }
  function room(h){ if(y + h > H - M) page(); }
  function font(o){ g.font = (o.bold ? '700 ' : '400 ') + (o.size || 11) + 'px ' + FONT; }
  function wrap(text, width){
    var out = [], line = '';
    String(text == null ? '' : text).split(/\s+/).forEach(function(w){
      var t = line ? line + ' ' + w : w;
      if(g.measureText(t).width <= width){ line = t; return; }
      if(line) out.push(line);
      line = '';
      Array.from(w).forEach(function(ch){ if(line && g.measureText(line + ch).width > width){ out.push(line); line = ''; } line += ch; });
    });
    if(line) out.push(line);
    return out;
  }
  /* one wrapped piece of text. o: size, bold, color, x (indent), mark (bullet or number), bg (box colour behind it) */
  function text(str, o){
    o = o || {}; font(o);
    var size = o.size || 11, lh = size * 1.5, x = o.x || 0, pad = o.bg ? 10 : 0;
    wrap(str, TW - x - pad * 2).forEach(function(l, i){
      room(lh); font(o);
      if(o.bg){ g.fillStyle = o.bg; g.fillRect(M, y - .3, TW, lh + .6); }
      g.fillStyle = o.color || INK;
      if(i === 0 && o.mark) g.fillText(o.mark, M + pad + x - 14, y + lh / 2);
      g.fillText(l, M + pad + x, y + lh / 2); y += lh;
    });
  }
  function gap(h, bg){ if(bg && y + h <= H - M){ g.fillStyle = bg; g.fillRect(M, y - .3, TW, h + .6); } y += h; }
  function heading(str, num){ gap(14); room(70); text((num ? num + '. ' : '') + str, { size:15, bold:true, color:NAVY }); gap(4); }
  function list(items, numbered, bg){ items.forEach(function(x, i){ text(x, { x:16, mark:numbered ? (i + 1) + '.' : '•', bg:bg }); gap(2, bg); }); }
  function terms(items){ items.forEach(function(x){ gap(4); room(40); text(x.term, { bold:true }); text(x.meaning, { x:12, color:SOFT }); }); }
  function table(head, rows){
    var cw = TW / head.length;
    gap(4);
    [head].concat(rows).forEach(function(r, ri){
      var o = { size:10, bold:ri === 0 }; font(o);
      var cells = r.map(function(c){ return wrap(c, cw - 12); });
      var h = Math.max.apply(null, cells.map(function(c){ return c.length || 1; })) * 15 + 8;
      room(h); font(o);
      cells.forEach(function(c, i){
        var x = M + cw * i;
        if(ri === 0){ g.fillStyle = '#eef3ff'; g.fillRect(x, y, cw, h); }
        g.strokeStyle = '#d6def5'; g.lineWidth = .8; g.strokeRect(x, y, cw, h); g.fillStyle = INK;
        c.forEach(function(l, k){ g.fillText(l, x + 6, y + 11.5 + k * 15); });
      });
      y += h;
    });
    gap(6);
  }
  function box(bg, draw){ gap(6); room(48); gap(8, bg); draw(); gap(8, bg); gap(4); }
  function block(b){
    if(b.t === 'p'){ text(b.text); gap(6); }
    else if(b.t === 'list' || b.t === 'steps'){ list(b.items, b.t === 'steps'); gap(5); }
    else if(b.t === 'terms'){ terms(b.items); gap(5); }
    else if(b.t === 'table') table(b.head, b.rows);
    else if(b.t === 'tip') box('#fff6dc', function(){ text('REMEMBER', { size:9, bold:true, color:'#8a5a00', bg:'#fff6dc' }); text(b.text, { bg:'#fff6dc' }); });
    else if(b.t === 'formula') box('#eef3ff', function(){ text(b.text, { size:14, bold:true, color:NAVY, bg:'#eef3ff' }); if(b.note) text(b.note, { size:10, color:SOFT, bg:'#eef3ff' }); });
    else if(b.t === 'example') box('#f4f6fd', function(){
      text('Worked example' + (b.title ? ': ' + b.title : ''), { bold:true, color:NAVY, bg:'#f4f6fd' });
      text(b.problem, { bg:'#f4f6fd' }); list(b.steps, true, '#f4f6fd'); text('Answer: ' + b.answer, { bold:true, bg:'#f4f6fd' });
    });
  }
  page();
  text(title, { size:22, bold:true, color:NAVY });
  text('Study Note · Tibeb KSS', { size:10, bold:true, color:'#5a6685' }); gap(10);
  if(n.intro) text(n.intro, { size:12 });
  (n.sections || []).forEach(function(s, i){ heading(s.heading, i + 1); s.blocks.forEach(block); });
  if((n.keyPoints || []).length){ heading('Key points to remember'); list(n.keyPoints); }
  if((n.glossary || []).length){ heading('Word list'); terms(n.glossary); }
  pages.forEach(function(c, i){ g = c.getContext('2d'); font({ size:9 }); g.textAlign = 'center'; g.fillStyle = '#8a93ad'; g.fillText((i + 1) + ' / ' + pages.length, W / 2, H - 24); });
  return pages;
}
function notePdf(n, title){
  var enc = new TextEncoder(), parts = [], size = 0, at = [];
  function put(x){ var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; }
  function obj(id, dict, stream){
    at[id] = size; put(id + ' 0 obj\n' + dict + '\n');
    if(stream){ put('stream\n'); put(stream); put('\nendstream\n'); }
    put('endobj\n');
  }
  var pages = notePages(n, title), count = 2 + pages.length * 3;
  put('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map(function(p, i){ return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>');
  pages.forEach(function(c, i){
    var p = 3 + i * 3, raw = atob(c.toDataURL('image/jpeg', .9).split(',')[1]), img = new Uint8Array(raw.length), k;
    for(k = 0; k < raw.length; k++) img[k] = raw.charCodeAt(k);
    var draw = enc.encode('q 595 0 0 842 0 0 cm /P Do Q');
    obj(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>');
    obj(p + 1, '<< /Length ' + draw.length + ' >>', draw);
    obj(p + 2, '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.length + ' >>', img);
    c.width = c.height = 0;                       /* give the memory back to the phone */
  });
  var xref = size;
  put('xref\n0 ' + (count + 1) + '\n0000000000 65535 f \n');
  for(var id = 1; id <= count; id++) put(('000000000' + at[id]).slice(-10) + ' 00000 n \n');
  put('trailer\n<< /Size ' + (count + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(parts, { type:'application/pdf' });
}
function noteDownload(n, title){
  try {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(notePdf(n, title));
    a.download = (title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Study note') + ' - Study Note.pdf';
    document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 30000);
    toast('Study Note downloaded');
  } catch(e){ toast('The download did not work. Try again.'); }
}
function pageNote(el, id, teacher){
  var alive = true, note = null, back = teacher ? '/t/lesson/'+encodeURIComponent(id) : '/topic/'+encodeURIComponent(id);
  function head(){ return '<div class="nt-top"><a class="icon-btn" href="'+back+'" aria-label="Go back">'+ic('back')+'</a><span class="nt-chip">'+(teacher ? 'What students see' : 'Study Note')+'</span>'+(note ? '<button class="icon-btn nt-dl" type="button" data-act="dl" aria-label="Download">'+ic('download')+'</button>' : '<span class="nt-dl-sp"></span>')+'</div>'; }
  function gone(msg){ el.innerHTML = '<div class="page">'+head()+'<div class="card empty" style="margin-top:30px"><span class="tile" aria-hidden="true">'+ic('book')+'</span><h1 class="h1" style="font-size:22px">'+msg+'</h1><p>Check back in a little while.</p></div></div>'; }
  function draw(){
    el.innerHTML = '<div class="page nbook">'+head()+'<article class="card nt"><p class="eyebrow">Study Note</p><h1 class="nt-h" tabindex="-1">'+esc(note.title)+'</h1>'+noteInner(note)+'</article>'+
      '<div class="nt-act"><button class="btn ghost" type="button" data-act="dl">'+ic('download')+'Download PDF</button></div></div>';
    var h = $('.nt-h', el); if(h) h.focus({ preventScroll:true });
    if(M.ok) M.from($$('.nt-sec,.nt-intro', el), { y:14, stagger:.04, duration:.4 });
  }
  var onClick = function(e){ var a = e.target.closest('[data-act]'); if(!a || !note) return; if(a.dataset.act === 'dl') noteDownload(note, note.title); };
  el.addEventListener('click', onClick);
  el.innerHTML = '<div class="page">'+head()+'<div class="sk" style="height:60px;border-radius:18px;margin-top:20px"></div><div class="sk" style="height:300px;border-radius:18px;margin-top:14px"></div></div>';
  var req = teacher ? API.teacherNote(id).then(function(r){ if(r.state !== 'ready') throw { code:'missing' }; r.body.title = r.body.title || ''; return r.body; }) : API.getNote(id);
  req.then(function(n){ if(!alive) return; note = n; if(teacher && !n.title) n.title = 'Study Note'; draw(); }).catch(function(e){ if(!alive) return; gone(e && e.code === 'missing' ? 'The Study Note isn&rsquo;t ready yet' : 'We couldn&rsquo;t load the Study Note'); });
  return function(){ alive = false; el.removeEventListener('click', onClick); };
}
