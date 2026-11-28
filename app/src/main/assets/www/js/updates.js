const REPO='SAMH425/lumen-scan';
const canUpdate=()=>!!(window.Android&&Android.downloadUpdate);
const appVer=()=>window.Android&&Android.versionCode?Android.versionCode():0;
const appVerName=()=>window.Android&&Android.versionName?Android.versionName():(isIOS()?'iOS':'web');
let upd=null;
async function checkUpdate(manual){
  if(!canUpdate())return;
  try{const r=await fetch(`https://api.github.com/repos/${REPO}/releases/latest`,{cache:'no-store'});if(!r.ok)throw 0;const j=await r.json();
    const code=parseInt((j.tag_name||'').replace(/\D/g,''))||0;const a=(j.assets||[]).find(x=>x.name.endsWith('.apk'));
    if(a&&code>appVer()){upd={code,name:j.name||j.tag_name,notes:j.body||'',url:a.browser_download_url,size:a.size};showUpd();if(manual)updSheet();}
    else{$('updBanner').style.display='none';if(manual)toast('Ya tienes la última versión')}
  }catch(e){if(manual)toast('No se pudo buscar actualizaciones')}
}
function showUpd(){const b=$('updBanner');b.style.display='block';b.innerHTML=`⬆ Nueva versión disponible: ${upd.name}<div style="font-weight:500;font-size:13px;margin-top:3px">Toca para actualizar sin reinstalar</div>`;b.onclick=updSheet}
function updSheet(){const notes=upd.notes.replace(/[<>]/g,'');sheet(`<h3>Actualizar a ${upd.name.replace(/[<>]/g,'')}</h3><p style="color:var(--mut);white-space:pre-wrap;margin-bottom:12px;max-height:40vh;overflow:auto">${notes||'Mejoras y correcciones.'}</p><p style="color:var(--mut);font-size:13px;margin-bottom:12px">${(upd.size/1048576).toFixed(1)} MB · tus documentos se conservan</p><button class="btn p" id="updGo" style="width:100%;justify-content:center">Descargar e instalar</button>`);
  $('updGo').onclick=()=>{closeSheet();busy(true,'Descargando actualización… 0%');Android.downloadUpdate(upd.url)}}
window.onUpdProgress=pct=>{if(pct<0){busy(false);toast('Error descargando');return}if(pct>=100){busy(false);toast('Abriendo instalador…')}else $('busyTxt').textContent='Descargando actualización… '+pct+'%'};
