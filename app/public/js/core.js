'use strict';
/* =====================================================================
   1. HELPERS
   ===================================================================== */
var $ = function(s, r){ return (r||document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };
var esc = function(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
var LOGO_SRC = '/img/logo.png?v=3';

var ORBS = '<i class="orb grain" aria-hidden="true"></i><i class="orb ring" aria-hidden="true"></i><i class="orb dot" aria-hidden="true"></i>';
function wsplit(t){ return t.split(' ').map(function(w){ return '<span class="wm"><span class="wd">'+w+'</span></span>'; }).join(' '); }

/* =====================================================================
   MOTION  -  one small module, used by every page.
   Off when the phone asks for reduced motion. Loops are killed on every route change.
   ===================================================================== */
var G = window.gsap, RM = false, FINE = false;
try{ RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches; FINE = window.matchMedia('(hover:hover) and (pointer:fine)').matches; }catch(e){}
var M = {
  ok: !!G && !RM, fine: FINE, loops: [], driftT: [], lastKey: null,
  track: function(fn){ M.loops.push(fn); },
  reset: function(){ M.loops.forEach(function(k){ try{ k(); }catch(e){} }); M.loops = []; },
  list: function(t){ return [].concat(t).filter(Boolean); },
  /* while GSAP moves an element, switch off its CSS transitions so the two never fight (that fight caused the flicker) */
  nt: function(a, off){ a.forEach(function(e){ if(e && e.classList) e.classList.toggle('gsi', !off); }); },
  from: function(t, o){
    var a = M.list(t); if(!M.ok || !a.length) return null;
    a = a.filter(function(x){ return !a.some(function(y){ return y !== x && y.contains && y.contains(x); }); });
    M.nt(a);
    return G.from(a, Object.assign({ opacity:0, y:18, duration:.55, ease:'power3.out', stagger:.06, clearProps:'opacity,transform', onComplete:function(){ M.nt(a, true); } }, o || {}));
  },
  enter: function(r, sel){ var n = $$(sel, r).length; M.from($$(sel, r), { y:20, stagger:Math.min(.07, .4 / Math.max(1, n)) }); },
  rows: function(box){ M.from($$('.lrow', box), { y:14, duration:.4, stagger:.05 }); M.bars(box, .15); },
  pop: function(el, d){ if(!M.ok || !el) return; M.nt([el]); G.fromTo(el, { scale:.78 }, { scale:1, duration:d || .55, ease:'back.out(3)', clearProps:'transform', onComplete:function(){ M.nt([el], true); } }); },
  shake: function(el){ if(!M.ok || !el) return; M.nt([el]); G.fromTo(el, { x:-9 }, { x:0, duration:.55, ease:'elastic.out(1.3,.22)', clearProps:'transform', onComplete:function(){ M.nt([el], true); } }); },
  flash: function(el){ if(!M.ok || !el) return; G.fromTo(el, { backgroundColor:'rgba(245,179,22,.4)' }, { backgroundColor:'rgba(245,179,22,0)', duration:1.8, ease:'power2.out', clearProps:'backgroundColor' }); },
  count: function(r){
    if(!M.ok) return;
    $$('.cnt', r).forEach(function(el, i){
      var to = +el.dataset.to, from = +(el.dataset.from || 0), o = { v:from }; el.textContent = from;
      G.to(o, { v:to, duration:1.1, delay:.25 + i * .08, ease:'power2.out', onUpdate:function(){ el.textContent = Math.round(o.v); }, onComplete:function(){ el.textContent = to; } });
    });
  },
  bars: function(r, d){
    if(!M.ok) return;
    $$('.bar>i,.fbar>i', r).forEach(function(i){ G.from(i, { scaleX:0, transformOrigin:'0 50%', duration:1, delay:d || .3, ease:'power3.out', clearProps:'transform' }); });
  },
  float: function(el, amp, dur){ if(!M.ok || !el) return; var t = G.to(el, { y:amp, duration:dur || 3.4, ease:'sine.inOut', yoyo:true, repeat:-1 }); M.track(function(){ t.kill(); }); },
  breathe: function(el, s){ if(!M.ok || !el) return; var t = G.to(el, { scale:s || 1.1, duration:4.2, ease:'sine.inOut', yoyo:true, repeat:-1 }); M.track(function(){ t.kill(); }); },
  pulse: function(el, delay){ if(!M.ok || !el) return; var t = G.to(el, { scale:1.035, duration:.9, ease:'sine.inOut', yoyo:true, repeat:-1, delay:delay || 0 }); M.track(function(){ t.kill(); }); },
  later: function(sec, fn){ if(!M.ok) return; var d = G.delayedCall(sec, fn); M.track(function(){ d.kill(); }); },
  parallax: function(zone, items){
    if(!M.ok || !M.fine || !zone) return;
    var qs = items.filter(function(it){ return it.el; }).map(function(it){ return { x:G.quickTo(it.el, 'x', { duration:.9, ease:'power3' }), y:G.quickTo(it.el, 'y', { duration:.9, ease:'power3' }), d:it.d }; });
    var mv = function(e){ var b = zone.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width - .5, ny = (e.clientY - b.top) / b.height - .5; qs.forEach(function(q){ q.x(nx * q.d); q.y(ny * q.d); }); };
    zone.addEventListener('pointermove', mv); M.track(function(){ zone.removeEventListener('pointermove', mv); });
  },
  magnet: function(b){
    if(!M.ok || !M.fine || !b) return;
    var qx = G.quickTo(b, 'x', { duration:.5, ease:'power3' }), qy = G.quickTo(b, 'y', { duration:.5, ease:'power3' });
    var mv = function(e){ var r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * .12); qy((e.clientY - r.top - r.height / 2) * .25); };
    var lv = function(){ qx(0); qy(0); }, dn = function(){ G.to(b, { scale:.97, duration:.1 }); }, up = function(){ G.to(b, { scale:1, duration:.3, ease:'back.out(3)' }); };
    b.addEventListener('pointermove', mv); b.addEventListener('pointerleave', lv); b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up);
    M.track(function(){ b.removeEventListener('pointermove', mv); b.removeEventListener('pointerleave', lv); b.removeEventListener('pointerdown', dn); b.removeEventListener('pointerup', up); });
  },
  orbs: function(r){
    var ring = $('.orb.ring', r), dot = $('.orb.dot', r);
    M.breathe(ring, 1.12); M.float(dot, -10, 2.8);
    M.parallax(r, [{ el:ring, d:-22 }, { el:dot, d:30 }]);
  },
  confetti: function(from){
    if(!M.ok || !from) return;
    var b = from.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, cols = ['#F5B316', '#1A47C9', '#0A1D6B', '#FFD561', '#ffffff'];
    for(var i = 0; i < 30; i++){
      var p = document.createElement('i'), sz = 6 + Math.random() * 7;
      p.style.cssText = 'position:fixed;left:'+cx+'px;top:'+cy+'px;width:'+sz+'px;height:'+(sz * (Math.random() > .5 ? 1 : .5))+'px;background:'+cols[i % 5]+';border-radius:'+(Math.random() > .5 ? '50%' : '2px')+';z-index:120;pointer-events:none';
      document.body.appendChild(p);
      var a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 140;
      G.timeline({ onComplete:(function(el){ return function(){ el.remove(); }; })(p) })
        .to(p, { x:Math.cos(a) * d, y:Math.sin(a) * d - 70, rotation:Math.random() * 540 - 270, duration:.7, ease:'power3.out' })
        .to(p, { y:'+=130', opacity:0, duration:.8, ease:'power1.in' });
    }
  },
  menuIn: function(wrap, pm){
    if(!M.ok) return;
    G.from(wrap, { opacity:0, duration:.22, clearProps:'opacity' });
    G.from(pm, { opacity:0, scale:.86, y:-14, transformOrigin:'100% 0%', duration:.38, ease:'back.out(1.5)', clearProps:'opacity,transform,transformOrigin' });
    M.from($$('.pm-i,.th-seg,.sw-row', pm), { y:-8, duration:.3, delay:.07, stagger:.022, ease:'power2.out' });
  },
  menuOut: function(wrap, pm, done){
    if(!M.ok){ done(); return; }
    G.to(pm, { opacity:0, scale:.92, y:-10, transformOrigin:'100% 0%', duration:.16, ease:'power2.in' });
    G.to(wrap, { opacity:0, duration:.16, onComplete:done });
  },
  toastIn: function(t){ if(!M.ok) return; G.from(t, { y:-26, opacity:0, scale:.9, duration:.5, ease:'back.out(1.8)', clearProps:'opacity,transform' }); },
  toastOut: function(t){
    var rm = function(){ t.remove(); };
    if(!M.ok){ t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(rm, 300); return; }
    G.to(t, { y:-14, opacity:0, scale:.95, duration:.28, ease:'power2.in', onComplete:rm });
  },
  sheetIn: function(scrim, sheet){
    if(!M.ok) return; var mob = window.innerWidth < 640;
    G.from(scrim, { opacity:0, duration:.3, clearProps:'opacity' });
    G.from(sheet, mob ? { yPercent:100, duration:.55, ease:'power4.out', clearProps:'transform' } : { y:24, scale:.94, opacity:0, duration:.45, ease:'back.out(1.5)', clearProps:'opacity,transform' });
    M.from($$('.sh-h,.field,.sh-act', sheet), { y:14, duration:.4, delay:.12, stagger:.05 });
  },
  sheetOut: function(scrim, sheet, done){
    if(!M.ok){ done(); return; } var mob = window.innerWidth < 640;
    G.to(sheet, mob ? { yPercent:100, duration:.3, ease:'power3.in' } : { y:16, scale:.96, opacity:0, duration:.25, ease:'power2.in' });
    G.to(scrim, { opacity:0, duration:.3, onComplete:done });
  },
  ddOpen: function(list, up){
    if(!M.ok) return; G.killTweensOf(list);
    G.fromTo(list, { opacity:0, y:up ? 8 : -8, scaleY:.94, transformOrigin:up ? '50% 100%' : '50% 0%' }, { opacity:1, y:0, scaleY:1, duration:.22, ease:'power3.out', clearProps:'opacity,transform' });
    M.from(M.list(Array.prototype.slice.call(list.children, 0, 8)), { x:-6, y:0, duration:.25, stagger:.02, delay:.04 });
  },
  navPop: function(){
    if(!M.ok) return;
    G.fromTo($$('.pill a[aria-current] svg, .side nav a[aria-current] svg'), { scale:.55, rotate:-14 }, { scale:1, rotate:0, duration:.6, ease:'back.out(3)', clearProps:'transform' });
  },
  drift: function(els){
    M.undrift(); if(!M.ok || !M.fine) return;
    els.forEach(function(el){ M.driftT.push(G.to(el, { x:'random(-60,60)', y:'random(-50,50)', duration:'random(9,14)', ease:'sine.inOut', repeat:-1, yoyo:true, repeatRefresh:true })); });
  },
  undrift: function(){ M.driftT.forEach(function(t){ t.kill(); }); M.driftT = []; },
  welcomeIn: function(r){
    if(!M.ok) return;
    var logo = $('.w-logo', r), halo = $('.halo', r);
    G.from(logo, { scale:.4, opacity:0, rotate:-14, duration:.9, ease:'back.out(1.8)', clearProps:'opacity,transform' });
    if(halo){ var h = G.fromTo(halo, { scale:1, opacity:.7 }, { scale:1.55, opacity:0, duration:2.2, ease:'power2.out', repeat:-1, repeatDelay:.5, delay:.9 }); M.track(function(){ h.kill(); }); }
    M.float($('.w-logo img', r), -5, 3.2);
    M.from($('.w-name', r), { y:14, delay:.25, stagger:0 });
    M.from($('.w-school', r), { y:10, delay:.35, stagger:0 });
    G.from($$('.wd', r), { yPercent:115, duration:.8, ease:'power4.out', stagger:.07, delay:.45, clearProps:'transform' });
    M.from($('.w-sub', r), { y:12, delay:.95, stagger:0 });
    M.from($('.w-body .card', r), { y:30, delay:.55, duration:.7, stagger:0 });
    M.from($$('.step', r), { y:20, delay:.75, stagger:.1 });
    M.from($$('.step .ico', r), { scale:.5, delay:.8, stagger:.1, y:0, ease:'back.out(2.5)' });
    M.from($$('.w-cta>*', r), { y:16, delay:1.05, stagger:.08 });
    M.orbs($('.w-top', r)); M.magnet($('#start', r));
  },
  readyIn: function(r){
    if(!M.ok) return;
    var av = $('.avatar', r);
    G.from(av, { scale:0, rotate:-18, duration:.9, ease:'back.out(1.7)', clearProps:'transform' });
    M.from($('.ready .h1', r), { y:20, delay:.3, stagger:0 });
    M.from($$('.ready .chip', r), { scale:.6, y:8, delay:.45, stagger:.08, ease:'back.out(2)' });
    M.from($('.idcard', r), { y:26, delay:.7, stagger:0 });
    M.from($('#see', r), { y:20, delay:.9, stagger:0 });
    M.from($('.box>p', r), { y:10, delay:1.1, stagger:0 });
    M.later(.45, function(){ M.confetti(av); });
    M.pulse($('#see', r), 2.2);
  },
  homeIn: function(r, soft){
    if(!M.ok) return;
    if(soft){
      M.pop($('.sj[aria-current] .c', r), .5);
      M.from($$('.sec-h', r), { y:10, duration:.4, stagger:0 });
      if(!$('.sj[aria-current]', r)) M.from($$('#listBox>*', r), { y:16, duration:.45, delay:.05 });
      return;
    }
    M.from($('.hd', r), { y:-16, stagger:0 });
    M.from($('.hero', r), { y:26, scale:.96, delay:.1, duration:.7, stagger:0 });
    M.from($$('.hero .hrow', r), { y:12, delay:.5, stagger:0 });
    M.from($$('.sec-h', r), { y:12, delay:.3, stagger:.12 });
    M.from($$('.sj', r), { scale:.6, y:10, delay:.3, stagger:.06, ease:'back.out(2)' });
    M.from($('.feat', r), { y:28, delay:.45, stagger:0 });
    M.from($$('.list .lrow', r), { y:16, delay:.55, stagger:.05 });
    M.count(r); M.bars(r, .5);
    var hero = $('.hero', r); if(hero) M.orbs(hero);
  },
  accountIn: function(r, soft){
    if(!M.ok) return;
    if(soft){ M.from($$('.sec-h,.list,.keep,.join', r), { y:12, duration:.4, stagger:.05 }); return; }
    M.from($('.prof', r), { y:22, scale:.97, duration:.65, stagger:0 });
    G.from($('.prof .ava', r), { scale:.4, rotate:-12, delay:.15, duration:.8, ease:'back.out(2)', clearProps:'transform' });
    M.from($$('.prof .chip', r), { scale:.6, y:6, delay:.35, stagger:.07, ease:'back.out(2)' });
    M.from($('.prof .btn', r), { y:10, delay:.35, stagger:0 });
    M.from($$('.stat', r), { y:20, delay:.35, stagger:.08, ease:'back.out(1.6)' });
    M.from($$('.sec-h,.list,.keep,.join', r), { y:18, delay:.5, stagger:.07 });
    M.count(r);
    var prof = $('.prof', r); if(prof) M.orbs(prof);
  }
};
if(M.ok) document.documentElement.classList.add('gs');


var ICON = {
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  chart:'<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8"/><path d="M18 14.8c2 .6 3.1 2.4 3.5 5.2"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev:'<path d="M9 6l6 6-6 6"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  file:'<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
  spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 118 0v3"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5v.01"/>',
  wifi:'<path d="M2 9a15 15 0 0120 0"/><path d="M5.5 12.5a10 10 0 0113 0"/><path d="M9 16a5 5 0 016 0"/><path d="M12 19.5v.01"/><path d="M3 3l18 18"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/><path d="M8 7h7"/>',
  biology:'<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l8-8"/>',
  physics:'<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(120 12 12)"/>',
  chemistry:'<path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.5 1.5 0 001.3 2.2h12.4a1.5 1.5 0 001.3-2.2L14 9V3"/><path d="M7.5 15h9"/>',
  math:'<path d="M18 5H6l6 7-6 7h12"/>',
  ict:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0012 3z"/>',
  dash:'<path d="M6 12h12"/>',
  star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  medal:'<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9"/><path d="M16 7l3 3"/>',
  trash:'<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  logout:'<path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3"/><path d="M16 8l4 4-4 4M20 12H9"/>',
  school:'<path d="M3 10l9-6 9 6"/><path d="M5 10v9h14v-9"/><path d="M9 19v-5h6v5"/>',
  hash:'<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  download:'<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/>',
  chat:'<path d="M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z"/><path d="M8 10h8M8 13h5"/>',
  send:'<path d="M4 12l16-8-6 16-3-6-7-2z"/><path d="M11 14l9-10"/>'
};
/* Four clay avatars: two for each gender. The student picks one when they join and can change it later. */
/* App version. Rule: 0.x = before the first real release. 1.0 = first release with a real server and real AI. Change the number and add a line to the history below every time we ship a batch of work. */
/* a topic row with its Study Note attached underneath, so the two look like one card */
function withNote(t, rowHtml){
  if(!t.hasNote) return rowHtml;
  return '<div class="trw">'+rowHtml+'<a class="tnote" href="/topic/'+encodeURIComponent(t.id)+'/note">'+ic('book')+'<span><b>Study Note</b> <small>Read it before you practise</small></span>'+ic('chev')+'</a></div>';
}
var APP = { version: '0.34.1', date:'28 December 2026' };
/* History: 0.1 student join + practice | 0.2 accounts, login, reset | 0.3 mastery levels + wrong-answer hints | 0.4 student profile and menus | 0.5 teacher invite links + sign-up | 0.6 teacher portal + classes from real school subject lists | 0.7 upload, AI questions with source quotes, review | 0.8 lessons reach students, chat with the AI, dropdown engine | 0.9 teacher insights from real answers, teacher pictures | 0.9.1 Insights redesigned around "what should I do next" | 0.9.2 removed explanations the screens do not need | 0.9.3 Tests got their own tab (timed, from the teacher's notes, one try, teacher sees results), profile menu close button, Insights redesigned | 0.9.4 swipe to close sheets, swipe between test questions, Insights lesson by lesson with concepts, questions and students  | 0.10 owner page for teacher invites, teacher header, plainer wording, orbs behind text  | 0.11 Insights rebuilt small and real: concepts students lack, AI analysis, students to check; sample students removed | 0.12 Insights: one summary card, every topic listed, each topic has its own AI findings page; copy rewritten for clarity | 0.13 merged your Insights (0.9.9) as the Insights page; profile menu on every main page; Tests intro; wrong-answer card shows only the explanation | 0.13 your Insights (0.9.9) is the Insights page; profile menu on every main page; Tests intro; wrong-answer card shows only the explanation | 0.14 upload and AI job run as real steps (bytes sent, paragraphs read, questions written and checked one by one, can resume); mastery rule: know every question in two rounds; missed questions come back */
var AVIMG = { m1:'/img/av-m1.webp', m2:'/img/av-m2.webp', f1:'/img/av-f1.webp', f2:'/img/av-f2.webp' };
AVIMG.tm = '/img/av-tm.webp'; AVIMG.tf = '/img/av-tf.webp';
var AVSETS = { Male:['m1','m2'], Female:['f1','f2'] };
function avKey(p){ if(!p || !AVSETS[p.gender]) return null; return AVSETS[p.gender].indexOf(p.avatar) > -1 ? p.avatar : AVSETS[p.gender][0]; }
function avPic(k){ return '<span class="ph k-'+k+'"><img src="'+AVIMG[k]+'" alt="" draggable="false"></span>'; }
function avOpts(set, cur){
  return set.map(function(k, i){ return '<button type="button" class="avopt" role="radio" aria-checked="'+(k === cur)+'" data-av="'+k+'" aria-label="Look '+(i + 1)+'"><span class="ava" aria-hidden="true">'+avPic(k)+'</span><i class="chk" aria-hidden="true">'+ic('check')+'</i></button>'; }).join('');
}
function avInner(p){ var k = avKey(p); return k ? avPic(k) : esc(initials(p)); }
function avatar(p, size){ return '<span class="ava '+(size || '')+'" aria-hidden="true">'+avInner(p)+'</span>'; }
function gpBtn(g, attr, on){ var k = (setupState.avatar && AVSETS[g].indexOf(setupState.avatar) > -1) ? setupState.avatar : AVSETS[g][0]; return '<button type="button" class="pick gp" role="radio" aria-checked="'+(on ? 'true' : 'false')+'" '+attr+'="'+g+'"><span class="ava" aria-hidden="true">'+avPic(k)+'</span><span>'+g+'</span></button>'; }
var CLAY = {
  user:'<circle cx="12" cy="8" r="4.3" fill="url(#cB)"/><path d="M3.8 21c.5-4.6 4-7 8.2-7s7.7 2.4 8.2 7z" fill="url(#cB)"/><ellipse cx="10.6" cy="6.5" rx="1.6" ry="1" fill="#fff" opacity=".35"/>',
  id:'<rect x="2" y="4.5" width="20" height="15" rx="4" fill="url(#cB)"/><circle cx="8.5" cy="11" r="2.4" fill="#fff"/><path d="M4.8 16.5c.4-2 1.9-3 3.7-3s3.3 1 3.7 3z" fill="#fff"/><rect x="14" y="9" width="5.5" height="1.8" rx=".9" fill="#fff"/><rect x="14" y="12.6" width="4" height="1.8" rx=".9" fill="#fff"/>',
  gender:'<circle cx="9.5" cy="14.5" r="5" fill="none" stroke="url(#cB)" stroke-width="3"/><path d="M13.5 10.5L19.5 4.5M14.5 4.5h5v5" fill="none" stroke="url(#cB)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.5 19.5v3M7.5 21.5h4" stroke="url(#cB)" stroke-width="2.6" stroke-linecap="round"/>',
  cap:'<path d="M12 4L1.8 9.2 12 14.4 22.2 9.2z" fill="url(#cB)"/><path d="M6 12.2v4.6c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.6L12 15.6z" fill="url(#cB)" opacity=".85"/><rect x="20.2" y="9.6" width="1.8" height="6" rx=".9" fill="url(#cG)"/>',
  layers:'<path d="M12 3L2.5 8 12 13l9.5-5z" fill="url(#cB)"/><path d="M2.5 12.2L12 17.2l9.5-5" fill="none" stroke="url(#cB)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 16.4L12 21.4l9.5-5" fill="none" stroke="url(#cB)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  list:'<rect x="3" y="4" width="18" height="4.2" rx="2.1" fill="url(#cB)"/><rect x="3" y="10" width="18" height="4.2" rx="2.1" fill="url(#cB)"/><rect x="3" y="16" width="12" height="4.2" rx="2.1" fill="url(#cB)"/>',
  face:'<circle cx="12" cy="12" r="9.4" fill="url(#cG)"/><circle cx="9" cy="10.4" r="1.3" fill="#0A1D6B"/><circle cx="15" cy="10.4" r="1.3" fill="#0A1D6B"/><path d="M8 14.2c1.2 2 6.8 2 8 0" fill="none" stroke="#0A1D6B" stroke-width="1.6" stroke-linecap="round"/>',
  flask:'<path d="M9 2.8h6v1.8h-.9v4.6l5 9.3a2.9 2.9 0 01-2.5 4.4H7.4a2.9 2.9 0 01-2.5-4.4l5-9.3V4.6H9z" fill="url(#cGl)"/><path d="M6.4 15.4h11.2l1.7 3.2a2.2 2.2 0 01-1.9 3.3H6.6a2.2 2.2 0 01-1.9-3.3z" fill="url(#cB2)"/><circle cx="10" cy="18.2" r="1" fill="#fff" opacity=".7"/><circle cx="13.6" cy="19.2" r=".7" fill="#fff" opacity=".7"/>',
  globe:'<circle cx="12" cy="12" r="9.6" fill="url(#cB2)"/><path d="M6.4 7.4c1.8-1.6 4.4-1.4 5 .4.4 1.4-1.2 2-1 3.4.2 1.6 2.4 1.4 2 3.2-.3 1.5-2.5 1.6-3 3.4-1.6-.8-3-2.5-3.4-4.6-.4-2 0-3.8.4-5.8z" fill="url(#cGr)"/><path d="M14.6 4.8c2 .2 3.6 1.2 4.8 3 .2 1.2-.8 1.8-1.8 1.6-1.4-.4-1-1.8-2-2.4-.8-.5-1.6-.8-1-2.2z" fill="url(#cGr)"/><ellipse cx="8.6" cy="6.6" rx="2.6" ry="1.6" fill="#fff" opacity=".28" transform="rotate(-28 8.6 6.6)"/>'
};
var CLAYSTREAM = { natural:'flask', social:'globe' };
function cl(n, cls){ return '<svg class="cl '+(cls || '')+'" viewBox="0 0 24 24" aria-hidden="true">'+CLAY[n]+'</svg>'; }
var ic = function(n, cls){ return '<svg class="i '+(cls||'')+'" viewBox="0 0 24 24" aria-hidden="true">'+ICON[n]+'</svg>'; };

function toast(msg){
  var t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = ic('info')+'<span>'+esc(msg)+'</span>'; $('#toasts').appendChild(t);
  M.toastIn(t); var gone = false, off = function(){ if(gone) return; gone = true; M.toastOut(t); }; setTimeout(off, 3200);
  var tx = null; t.style.pointerEvents = 'auto';
  t.addEventListener('touchstart', function(e){ tx = { x:e.touches[0].clientX, y:e.touches[0].clientY }; }, { passive:true });
  t.addEventListener('touchend', function(e){ if(!tx) return; var p = e.changedTouches[0]; if(Math.abs(p.clientX - tx.x) > 40 || p.clientY - tx.y < -24) off(); tx = null; }, { passive:true });
}

/* a flame with a streak number. In practice it starts from two; the small one (next to streak numbers and on topics) from one. It burns: the flame flickers, the glow breathes, two sparks rise. */
function fireHtml(n, small){
  if(n < (small ? 1 : 2)) return '';
  return '<span class="fire'+(n >= 5 ? ' hot' : '')+(small ? ' sm' : '')+'" role="img" aria-label="'+(small ? 'Streak '+n : n+' right answers in a row')+'"><svg viewBox="5.5 0.5 13 21.5" preserveAspectRatio="none" aria-hidden="true"><path class="f1" d="M12.6 1.5c.5 3.1-1 4.9-2.6 6.8C8.5 10.1 7 12 7 14.8 7 18.200 9.200 21 12 21s5-2.800 5-6.200c0-2-.8-3.600-1.900-4.800-.2 1.200-.8 2-1.700 2.400.7-3.900-.1-7.700-.8-10.900z"/><path class="f2" d="M12 21c-1.700 0-3-1.400-3-3.200 0-1.500 1-2.500 1.800-3.500.4-.5.800-1 1-1.700.9.900 3.200 2.600 3.200 5.200C15 19.600 13.700 21 12 21z"/><circle class="sp s1" cx="9" cy="6" r=".9"/><circle class="sp s2" cx="15.500" cy="7" r=".7"/></svg><b>'+n+'</b></span>';
}
/* a streak written as a number: with the small flame once it is 1 or more */
function streakNum(n){ n = n || 0; return n > 0 ? fireHtml(n, true) : '0'; }
