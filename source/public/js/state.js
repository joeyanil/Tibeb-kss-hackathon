// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
'use strict';
/* What the phone keeps: only its own settings. Everything about the person (name, account, progress)
   lives on the server and is loaded at start by API.boot(). */
var store = {
  key:'tibeb.v3', data:null,
  blank:function(){ return { guestId:null, profile:null, account:null, mastery:{}, runs:{}, tests:{}, last:null }; },
  load:function(){ var keep = {}; try{ keep = JSON.parse(localStorage.getItem(this.key)) || {}; }catch(e){} this.data = this.blank(); if(typeof keep.last === 'string') this.data.last = keep.last; },
  save:function(){ try{ localStorage.setItem(this.key, JSON.stringify({ last:this.data.last })); }catch(e){} },
  /* put what the server says about this person into the page */
  adopt:function(me){ var last = this.data && this.data.last; this.data = this.blank(); this.data.last = last || null; if(!me) return;
    this.data.account = me.account || null; this.data.profile = me.profile || null; this.data.guestId = me.guestId || null;
    this.data.mastery = me.mastery || {}; this.data.runs = me.runs || {}; this.data.tests = me.tests || {}; this.data.bestStreak = me.bestStreak || 0; },
  reset:function(){ try{ localStorage.removeItem(this.key); }catch(e){} this.data = this.blank(); }
};
store.load();
/* device settings (not per student): colour mode */
var prefs = (function(){ try{ return JSON.parse(localStorage.getItem('tibeb.prefs')) || {}; }catch(e){ return {}; } })();
function savePrefs(){ try{ localStorage.setItem('tibeb.prefs', JSON.stringify(prefs)); }catch(e){} }
var darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme(){
  var m = prefs.theme || 'auto', dark = m === 'dark' || (m === 'auto' && darkMQ && darkMQ.matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  var cs = document.querySelector('meta[name=color-scheme]'); if(cs) cs.setAttribute('content', dark ? 'dark' : 'light');
  var tc = document.querySelector('meta[name=theme-color]'); if(tc) tc.setAttribute('content', dark ? '#070B1F' : '#0A1D6B');
}
if(darkMQ && darkMQ.addEventListener) darkMQ.addEventListener('change', applyTheme);
applyTheme();
function setTheme(v){ prefs.theme = v; savePrefs(); applyTheme(); }

