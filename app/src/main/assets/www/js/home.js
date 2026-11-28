// Inicio: acciones rápidas + recientes
let docs=[],doc=null,q='';
function newDoc(kind){const n={id:'d'+Date.now(),name:(kind==='id'?'Carnet ':kind==='notes'?'Apuntes ':'Escaneo ')+fmtDate(Date.now()),created:Date.now(),pages:[],tags:[],fav:false,folder:null,kind:kind||'doc'};
  if(kind==='notes'){n.folder='Apuntes';if(!FOLDERS.includes('Apuntes')){FOLDERS.push('Apuntes');saveFolders()}}return n}
function docCard(d){const e=document.createElement('div');e.className='doc';
  e.innerHTML=`<img src="${d.pages[0]?.thumb||''}">${d.fav?'<div class="fav">★</div>':''}<div class="badge">${d.pages.length} pág</div><div class="meta"><b>${esc(d.name)}</b><span>${fmtDate(d.updated)}</span>${d.folder?`<br><i>${esc(d.folder)}</i>`:''}</div>`;
  e.onclick=()=>openDoc(d);
  let lp;e.addEventListener('touchstart',()=>lp=setTimeout(()=>{lp='fired';docMenu(d)},550),{passive:true});
  e.addEventListener('touchend',ev=>{if(lp==='fired')ev.preventDefault();clearTimeout(lp)});e.addEventListener('touchmove',()=>clearTimeout(lp),{passive:true});
  e.oncontextmenu=ev=>{ev.preventDefault();docMenu(d)};return e}
async function refreshHome(){
  docs=await allDocs();const g=$('docGrid');g.innerHTML='';
  docs.slice(0,8).forEach(d=>g.appendChild(docCard(d)));
  $('empty').style.display=docs.length?'none':'block';
  const pages=docs.reduce((a,d)=>a+d.pages.length,0);
  $('stats').textContent=docs.length?`${docs.length} documento${docs.length>1?'s':''} · ${pages} página${pages!==1?'s':''}`:'';
  renderFiles();renderAiList();
}
function startScan(kind){doc=newDoc(kind);if(kind==='notes')lastFilter='magic';openCam()}
document.querySelectorAll('.quick [data-q]').forEach(b=>b.onclick=()=>{const k=b.dataset.q;
  if(k==='import'){doc=newDoc();$('fileIn').click()}else startScan(k==='scan'?'doc':k)});
$('navScan').onclick=()=>startScan('doc');
document.querySelectorAll('#nav [data-t]').forEach(b=>b.onclick=()=>{show(b.dataset.t);if(b.dataset.t==='settings')renderSettings()});
