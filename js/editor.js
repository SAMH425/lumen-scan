// Editor de documento
function openDoc(d){doc=d;show('editor');$('edTitle').textContent=d.name;renderPages();renderEdMeta()}
function renderEdMeta(){$('edFav').style.color=doc.fav?'#FFD166':'';
  $('edMeta').innerHTML=(doc.folder?`<span class="chip tag">📁 ${esc(doc.folder)}</span>`:'')+(doc.tags||[]).map(t=>`<span class="chip tag">#${esc(t)}</span>`).join('')+(doc.kind==='id'?'<span class="chip tag">🪪 Carnet: ambas caras en 1 hoja</span>':'')}
function renderPages(){const g=$('pages');g.innerHTML='';
  doc.pages.forEach((p,i)=>{const e=document.createElement('div');e.className='pg';e.innerHTML=`<img src="${p.thumb}"><span>${i+1}</span>`;e.onclick=()=>openPage(i);g.appendChild(e)});
  const a=document.createElement('div');a.className='pg add';a.innerHTML='<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>';a.onclick=()=>openCam();g.appendChild(a)}
$('edBack').onclick=()=>{show(lastTab);refreshHome()};
$('edFav').onclick=()=>toggleFav(doc);
$('tAdd').onclick=()=>sheet(`<h3>Agregar página</h3>${row('cam','Cámara','addCam')}${row('img','Desde galería','addGal')}`);
$('edRename').onclick=()=>renameDoc(doc);
$('tText').onclick=()=>openText(doc);
$('tPdf').onclick=()=>exportPdf(false);
$('tShare').onclick=()=>sheet(`<h3>Compartir</h3>${row('pdf','Como PDF','shPdf')}${row('dl','PDF liviano (comprimido)','ltSh')}${row('lock','PDF con contraseña','pwSh')}${row('img','Como imagen JPG','shJpg')}${row('text','Como texto (TXT)','shTxt')}`);
$('tMore').onclick=()=>docMenu(doc,true);
act('addCam',()=>openCam());act('addGal',()=>$('fileIn').click());
act('af_',async(d,f)=>{lastFilter=f;busy(true,'Aplicando filtro…');await sleep(30);
  for(const p of doc.pages){p.filter=f;const w=await loadImg(p.warped);await setOut(p,applyFilter(canvasOf(w),f))}
  await putDoc(doc);busy(false);renderPages()});
act('shPdf',()=>exportPdf(true));act('shJpg',()=>shareJpgs());act('shTxt',d=>exportTxt(d,true));
act('ren',d=>renameDoc(d));act('del',d=>confirmDel(d));
act('delYes',async d=>{await delDoc(d.id);toast('Documento borrado');show(lastTab);refreshHome()});
act('pdfD',d=>{doc=d;exportPdf(false)});act('jpgD',d=>{doc=d;saveJpgs()});
act('allF',()=>sheet(`<h3>Aplicar filtro a todas</h3>${FILTERS.map(f=>row('spark',f[1],'af_'+f[0])).join('')}`));
act('txtD',d=>openText(d));act('aiD',d=>openAi(d));
act('dup',async d=>{const c=JSON.parse(JSON.stringify(d));c.id='d'+Date.now();c.name+=' (copia)';await putDoc(c);refreshHome();toast('Duplicado')});
function docMenu(d,inEditor){sheet(`<h3>${esc(d.name)}</h3>
  ${inEditor?row('spark','Filtro a todas las páginas','allF')+row('merge','Unir con otro documento','mgS')+row('split','Dividir documento','spS')+row('lock','Guardar PDF con contraseña','pwS')+row('dl','Guardar PDF liviano','ltS'):row('pdf','Guardar PDF','pdfD')}
  ${row('star',d.fav?'Quitar de favoritos':'Añadir a favoritos','favT')}${row('folder','Mover a carpeta','mvS')}${row('tag','Etiquetas','tgS')}
  ${inEditor?'':row('text','Texto (OCR)','txtD')}${row('ai','Analizar con IA','aiD')}
  ${row('dl','Guardar páginas como JPG','jpgD')}${row('edit','Renombrar','ren')}${row('copy','Duplicar','dup')}${row('del','Borrar documento','del','danger')}`,d)}
function confirmDel(d){sheet(`<h3>¿Borrar “${esc(d.name)}”?</h3><p style="color:var(--mut);margin-bottom:8px">No se puede deshacer.</p>${row('del','Sí, borrar','delYes','danger')}`,d)}
function renameDoc(d){promptSheet('Renombrar',d.name,async v=>{d.name=v||d.name;await putDoc(d);if(cur==='editor')$('edTitle').textContent=d.name;refreshHome()})}
