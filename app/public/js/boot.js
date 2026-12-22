'use strict';
/* =====================================================================
   9. START  -  offline banner, then ask the server who this is, then show the first page
   ===================================================================== */
function netBanner(){ var b = $('#offline'); if(navigator.onLine === false){ b.innerHTML = ic('wifi')+'<span>You&rsquo;re offline. Reconnect to keep practicing.</span>'; b.classList.add('show'); } else b.classList.remove('show'); }
window.addEventListener('online', netBanner); window.addEventListener('offline', netBanner);

function startApp(){
  var app = $('#app');
  app.innerHTML = '<div class="boot" role="status" aria-live="polite" style="min-height:100vh;display:grid;place-items:center"><div class="spin" aria-hidden="true"></div><span class="sr">Loading</span></div>';
  API.boot().then(function(){ app.innerHTML = ''; netBanner(); navigate(); }).catch(function(){
    app.innerHTML = '<div class="boot" style="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center"><div><h1 class="h1">Can&rsquo;t reach Tibeb right now</h1><p class="sub">Check your internet connection, then try again.</p><button class="btn gold" type="button" id="bootRetry">Try again</button></div></div>';
    $('#bootRetry').addEventListener('click', startApp);
  });
}
startApp();
