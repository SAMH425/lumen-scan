// Archivos: carpetas, favoritos, etiquetas, búsqueda (nombre + etiquetas + texto OCR)
let fFolder='__all',fTag=null;
function renderFiles(){
  const fc=$('folderChips');fc.innerHTML='';
  const chip=(label,val,cls='')=>{const c=document.createElement('button');c.className='chip '+cls+(fFolder===val?' on':'');c.textContent=label;c.onclick=()=>{fFolder=val;renderFiles()};
    if(!['__all','__fav'].includes(val)){let lp;c.addEventListener('touchstart',()=>lp=setTimeout(()=>folderMenu(val),550),{passive:true});c.addEventListener('touchend',()=>clearTimeout(lp));c.oncontextmenu=e=>{e.preventDefault();folderMenu(val)}}
    fc.appendChild(c)};
  chip('Todos','__all');chip('★ Favoritos','__fav');FOLDERS.forEach(f=>chip(f+' ('+docs.filter(d=>d.folder===f).length+')',f));
  const tags=[...new Set(docs.flatMap(d=>d.tags||[]))].sort();const tc=$('tagChips');tc.innerHTML='';
  tags.forEach(t=>{const c=document.createElement('button');c.className='chip tag'+(fTag===t?' on':'');c.textContent='#'+t;c.onclick=()=>{fTag=fTag===t?null:t;renderFiles()};tc.appendChild(c)});
  const qq=q.trim();
  const list=docs.filter(d=>(fFolder==='__all'||(fFolder==='__fav'?d.fav:d.folder===fFolder))&&(!fTag||(d.tags||[]).includes(fTag))
    &&(!qq||(d.name+' '+(d.tags||[]).join(' ')+' '+docText(d)).toLowerCase().includes(qq)));
  const g=$('fileGrid');g.innerHTML='';list.forEach(d=>g.appendChild(docCard(d)));
  $('filesEmpty').style.display=list.length?'none':'block';
}
$('search').oninput=e=>{q=e.target.value.toLowerCase();renderFiles()};
$('newFolder').onclick=()=>promptSheet('Nueva carpeta','',async v=>{if(v&&!FOLDERS.includes(v)){FOLDERS.push(v);saveFolders();fFolder=v;renderFiles()}});
function folderMenu(f){sheet(`<h3>${esc(f)}</h3>${row('edit','Renombrar carpeta','fRen')}${row('del','Borrar carpeta (los documentos se conservan)','fDel','danger')}`,{folder:f})}
act('fRen',ctx=>promptSheet('Renombrar carpeta',ctx.folder,async v=>{if(!v)return;FOLDERS=FOLDERS.map(x=>x===ctx.folder?v:x);saveFolders();
  for(const d of docs)if(d.folder===ctx.folder){d.folder=v;await putDoc(d)}if(fFolder===ctx.folder)fFolder=v;refreshHome()}));
act('fDel',async ctx=>{FOLDERS=FOLDERS.filter(x=>x!==ctx.folder);saveFolders();for(const d of docs)if(d.folder===ctx.folder){d.folder=null;await putDoc(d)}fFolder='__all';refreshHome()});
function promptSheet(title,val,cb){sheet(`<h3>${esc(title)}</h3><input id="pIn"><button class="btn p" id="pOk" style="width:100%;justify-content:center">Guardar</button>`);
  const i=$('pIn');i.value=val||'';setTimeout(()=>i.focus(),60);$('pOk').onclick=async()=>{closeSheet();await cb(i.value.trim())}}
// mover a carpeta / etiquetas / favorito
function moveSheet(d){sheet(`<h3>Mover a carpeta</h3><div class="chips">${['(ninguna)',...FOLDERS].map(f=>`<button class="chip${(d.folder||'(ninguna)')===f?' on':''}" data-a="mv_${esc(f)}">${esc(f)}</button>`).join('')}</div>${row('folder','Nueva carpeta…','mvNew')}`,d)}
act('mv_',async(d,f)=>{d.folder=f==='(ninguna)'?null:f;await putDoc(d);toast(d.folder?'Movido a '+d.folder:'Sin carpeta');afterDocChange(d)});
act('mvNew',d=>promptSheet('Nueva carpeta','',async v=>{if(!v)return;if(!FOLDERS.includes(v)){FOLDERS.push(v);saveFolders()}d.folder=v;await putDoc(d);afterDocChange(d)}));
function tagSheet(d){const all=[...new Set([...docs.flatMap(x=>x.tags||[]),'importante','trabajo','colegio','facturas'])];
  sheet(`<h3>Etiquetas</h3><div class="chips">${all.map(t=>`<button class="chip tag${(d.tags||[]).includes(t)?' on':''}" data-a="tg_${esc(t)}" data-keep="1">#${esc(t)}</button>`).join('')}</div>${row('tag','Nueva etiqueta…','tgNew')}`,d)}
act('tg_',async(d,t,el)=>{d.tags=d.tags||[];const i=d.tags.indexOf(t);i>=0?d.tags.splice(i,1):d.tags.push(t);el.classList.toggle('on',i<0);await putDoc(d);afterDocChange(d,true)});
act('tgNew',d=>promptSheet('Nueva etiqueta','',async v=>{v=v.replace(/^#/,'').toLowerCase();if(!v)return;d.tags=d.tags||[];if(!d.tags.includes(v))d.tags.push(v);await putDoc(d);afterDocChange(d)}));
async function toggleFav(d){d.fav=!d.fav;await putDoc(d);toast(d.fav?'Añadido a favoritos':'Quitado de favoritos');afterDocChange(d)}
act('favT',d=>toggleFav(d));act('mvS',d=>moveSheet(d));act('tgS',d=>tagSheet(d));
function afterDocChange(d,quiet){if(cur==='editor'&&doc===d)renderEdMeta();if(!quiet)refreshHome();else renderFiles()}
