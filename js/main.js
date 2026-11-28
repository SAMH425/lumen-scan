// Arranque
lastFilter=PREFS.filter;autoOn=PREFS.auto;syncAutoBtn();
openDB().then(refreshHome);loadCV();
setTimeout(()=>checkUpdate(false),1500);
// Versión web (iPhone/PC): instalar como app y actualizarse sola
if(!window.Android&&'serviceWorker'in navigator&&location.protocol==='https:'){
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r=>{setInterval(()=>r.update(),30*60*1000)});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had){toast('Lumen Scan se actualizó');setTimeout(()=>location.reload(),900)}had=true});
}
