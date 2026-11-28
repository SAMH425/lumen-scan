// Ajustes
function renderSettings(){
  const seg=(key,opts)=>`<div class="seg">${opts.map(([v,l])=>`<button data-k="${key}" data-v="${v}" class="${String(PREFS[key])===String(v)?'on':''}">${l}</button>`).join('')}</div>`;
  const ios=typeof isIOS==='function'&&isIOS();
  $('setBody').innerHTML=`
  <div class="card"><h4>Escaneo</h4>
    <div class="srow"><div><b>Captura automática</b><small>Toma la foto sola cuando la hoja está quieta</small></div><button class="sw${PREFS.auto?' on':''}" id="swAuto"></button></div>
    <div class="srow"><div><b>Velocidad de captura</b><small>Tiempo que la hoja debe estar quieta</small></div>${seg('stillMs',[[600,'Rápida'],[900,'Normal'],[1400,'Segura']])}</div>
    <div class="srow" style="display:block"><div style="margin-bottom:10px"><b>Filtro por defecto</b></div><div class="chips">${FILTERS.map(([k,n])=>`<button class="chip${PREFS.filter===k?' on':''}" data-k="filter" data-v="${k}">${n}</button>`).join('')}</div></div></div>
  <div class="card"><h4>PDF</h4>
    <div class="srow"><div><b>Calidad</b><small>Comprimida = archivos más livianos</small></div>${seg('pdfQ',[['alta','Alta'],['normal','Normal'],['comprimida','Liviana']])}</div></div>
  <div class="card"><h4>App</h4>
    <div class="srow"><div><b>Lumen Scan ${esc(appVerName())}</b><small>${ios?'En iPhone, actualiza reinstalando el IPA nuevo':'Las actualizaciones llegan dentro de la app'}</small></div>${ios?'':'<button class="btn" id="setUpd">Buscar</button>'}</div>
    <div class="srow"><div><b>Privacidad</b><small>Tus documentos, el texto y el análisis se quedan en este teléfono.</small></div></div>
    <div class="srow"><div><b class="danger">Borrar todos los datos</b><small>Elimina todos los documentos</small></div><button class="btn" id="setWipe" style="color:var(--red)">Borrar</button></div></div>`;
  document.querySelectorAll('#setBody [data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;let v=b.dataset.v;if(k==='stillMs')v=+v;PREFS[k]=v;savePrefs();if(k==='filter')lastFilter=v;renderSettings()});
  $('swAuto').onclick=()=>{PREFS.auto=!PREFS.auto;savePrefs();autoOn=PREFS.auto;syncAutoBtn();renderSettings()};
  if($('setUpd'))$('setUpd').onclick=()=>checkUpdate(true);
  $('setWipe').onclick=()=>sheet(`<h3>¿Borrar todos los documentos?</h3><p style="color:var(--mut);margin-bottom:8px">Se eliminarán ${docs.length} documentos. No se puede deshacer.</p>${row('del','Sí, borrar todo','wipeYes','danger')}`);
}
act('wipeYes',async()=>{for(const d of docs)await delDoc(d.id);toast('Datos borrados');refreshHome();renderSettings()});
function syncAutoBtn(){$('autoBtn').classList.toggle('act',autoOn);$('autoBtn').textContent=autoOn?'AUTO':'MANUAL'}
