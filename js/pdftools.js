// Herramientas PDF: importar, unir, dividir, extraer, contraseña, comprimir
if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('lib/pdf.worker.min.js',location.href).href;
const isPdfFile=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name||'');
async function importPdf(file,d){
  const buf=await file.arrayBuffer();const pdf=await pdfjsLib.getDocument({data:buf}).promise;
  for(let i=1;i<=pdf.numPages;i++){busy(true,`Importando PDF… página ${i} de ${pdf.numPages}`,Math.round(i/pdf.numPages*100));
    const pg=await pdf.getPage(i);const v0=pg.getViewport({scale:1});const vp=pg.getViewport({scale:Math.min(3,2000/Math.max(v0.width,v0.height))});
    const c=document.createElement('canvas');c.width=vp.width|0;c.height=vp.height|0;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    await pg.render({canvasContext:x,viewport:vp}).promise;
    // el texto del PDF (si lo tiene) se guarda directo: búsqueda e IA sin OCR
    let text=null;try{const tc=await pg.getTextContent();let last=null,out='';for(const it of tc.items){if(last!=null&&Math.abs(it.transform[5]-last)>2)out+='\n';else if(out&&!out.endsWith(' '))out+=' ';out+=it.str;last=it.transform[5]}text=out.trim()||null}catch(e){}
    const p={src:jpg(c,.9),quad:null,rot:0,filter:'orig',text};await renderPage(p);d.pages.push(p)}
}
const clonePage=p=>JSON.parse(JSON.stringify(p));
// Unir: añade las páginas de otros documentos a este
function mergeSheet(d){const others=docs.filter(x=>x.id!==d.id);if(!others.length)return toast('No hay otros documentos');
  sheet(`<h3>Unir con…</h3><p style="color:var(--mut);margin-bottom:8px">Sus páginas se añadirán al final de “${esc(d.name)}”.</p><div class="list">${others.map(o=>`<button class="li" data-a="mg_${o.id}"><img src="${o.pages[0]?.thumb||''}"><div class="grow"><b>${esc(o.name)}</b><span>${o.pages.length} pág</span></div></button>`).join('')}</div>`,d)}
act('mg_',async(d,id)=>{const o=docs.find(x=>x.id===id);if(!o)return;d.pages.push(...o.pages.map(clonePage));await putDoc(d);toast(`Unido: ${o.pages.length} página(s) añadidas`);
  sheet(`<h3>¿Borrar “${esc(o.name)}”?</h3><p style="color:var(--mut);margin-bottom:8px">Sus páginas ya están en este documento.</p>${row('del','Sí, borrar el original','mgDel_'+o.id,'danger')}${row('copy','No, conservarlo','noop')}`,d);openDoc(d)});
act('mgDel_',async(d,id)=>{await delDoc(id);refreshHome()});act('noop',()=>{});
// Dividir: desde la página N, el resto pasa a un documento nuevo
function splitSheet(d){if(d.pages.length<2)return toast('Se necesita más de una página');
  sheet(`<h3>Dividir documento</h3><p style="color:var(--mut);margin-bottom:10px">Elige dónde empieza el nuevo documento:</p><div class="pages">${d.pages.slice(1).map((p,i)=>`<div class="pg" data-a="sp_${i+1}"><img src="${p.thumb}"><span>Desde ${i+2}</span></div>`).join('')}</div>`,d)}
act('sp_',async(d,n)=>{n=+n;const nd=newDoc(d.kind);nd.name=d.name+' (parte 2)';nd.folder=d.folder;nd.tags=[...(d.tags||[])];nd.pages=d.pages.splice(n);
  await putDoc(nd);await putDoc(d);toast(`Dividido: ${d.pages.length} + ${nd.pages.length} páginas`);refreshHome();openDoc(d)});
// Extraer página actual a un documento nuevo
async function extractPage(i){const nd=newDoc(doc.kind);nd.name=doc.name+' – pág '+(i+1);nd.folder=doc.folder;nd.pages=[clonePage(doc.pages[i])];await putDoc(nd);toast('Página copiada a un documento nuevo');refreshHome()}
// PDF con contraseña (cifrado) y PDF liviano
function passSheet(share){sheet(`<h3>PDF con contraseña</h3><p style="color:var(--mut);margin-bottom:10px">Se pedirá para abrir el archivo.</p><input id="pw1" type="password" placeholder="Contraseña"><input id="pw2" type="password" placeholder="Repetir contraseña"><button class="btn p" id="pwOk" style="width:100%;justify-content:center">Crear PDF protegido</button>`);
  $('pwOk').onclick=async()=>{const a=$('pw1').value,b=$('pw2').value;if(a.length<4)return toast('Mínimo 4 caracteres');if(a!==b)return toast('No coinciden');closeSheet();
    busy(true,'Creando PDF protegido…');await sleep(30);try{const r=await buildPdf(doc,{encryption:{userPassword:a,ownerPassword:a+'#lumen',userPermissions:['print','copy']}});deliver(r,safeName(doc.name)+' (protegido).pdf','application/pdf',share)}catch(e){console.error(e);toast('Error creando PDF')}busy(false)}}
async function exportLight(share){const old=PREFS.pdfQ;PREFS.pdfQ='comprimida';busy(true,'Comprimiendo PDF…');await sleep(30);
  try{const b=await buildPdf();deliver(b,safeName(doc.name)+' (liviano).pdf','application/pdf',share);toast(`PDF liviano: ${(b.length*0.75/1048576).toFixed(1)} MB`)}catch(e){toast('Error')}PREFS.pdfQ=old;busy(false)}
act('mgS',d=>mergeSheet(d));act('spS',d=>splitSheet(d));act('pwS',()=>passSheet(false));act('pwSh',()=>passSheet(true));act('ltS',()=>exportLight(false));act('ltSh',()=>exportLight(true));
