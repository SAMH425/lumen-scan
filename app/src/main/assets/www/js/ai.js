// Document AI local: categoría, fechas, montos, contactos, nombres, palabras clave, resumen y preguntas.
const STOP=new Set('de la que el en y a los del se las por un para con no una su al lo como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto mí antes algunos qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos cual poco ella estar estas algunas algo nosotros mi mis tú te ti tu tus ellas es son fue ser han ha the of and to in is for on that with as by this be are from at or an it was not your you will'.split(' '));
const KINDS=[
  ['Factura',/factura|nit|iva|subtotal|total a pagar|valor total|cufe|resoluci[oó]n dian|invoice/gi],
  ['Recibo / pago',/recibo|pago|comprobante|transacci[oó]n|referencia|aprobad[oa]|receipt/gi],
  ['Contrato',/contrato|cl[aá]usula|las partes|arrendador|arrendatario|contratante|contratista|firmado|obligaciones/gi],
  ['Documento de identidad',/c[eé]dula|tarjeta de identidad|rep[uú]blica de colombia|fecha de nacimiento|lugar de nacimiento|registradur[ií]a|pasaporte/gi],
  ['Académico / apuntes',/tema|ejercicio|ecuaci[oó]n|definici[oó]n|taller|evaluaci[oó]n|profesor|estudiante|clase|examen|actividad/gi],
  ['Carta / oficio',/se[ñn]or(a|es)?|cordial saludo|atentamente|asunto|ref\.|respetad[oa]/gi],
  ['Médico',/paciente|diagn[oó]stico|f[oó]rmula|m[eé]dico|eps|mg|dosis|historia cl[ií]nica/gi]];
const MONTHS='enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic';
const uniq=a=>[...new Set(a.map(x=>x.trim()).filter(Boolean))];
function analyze(t){
  const flat=t.replace(/\s+/g,' ');
  const kinds=KINDS.map(([n,r])=>[n,(flat.match(r)||[]).length]).sort((a,b)=>b[1]-a[1]);
  const kind=kinds[0][1]>=2?kinds[0][0]:'Documento general';
  const dates=uniq([...(flat.match(/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/g)||[]),...(flat.match(/\b\d{4}-\d{2}-\d{2}\b/g)||[]),
    ...(flat.match(new RegExp(`\\b\\d{1,2}\\s+(de\\s+)?(${MONTHS})\\.?(\\s+(de|del)?\\s*\\d{4})?\\b`,'gi'))||[])]);
  const amounts=uniq(flat.match(/(?:\$|COP|USD|US\$|€)\s?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\b\d{1,3}(?:\.\d{3}){1,4}(?:,\d{1,2})?\b(?=\s*(?:pesos|cop|usd)?)/gi)||[]).slice(0,12);
  const emails=uniq(flat.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)||[]);
  const phones=uniq((flat.match(/(?:\+?57\s?)?\b3\d{2}[\s-]?\d{3}[\s-]?\d{4}\b|\(\d{1,3}\)\s?\d{3}[\s-]?\d{4}|\b60\d\s?\d{3}\s?\d{4}\b/g)||[]));
  const ids=uniq((flat.match(/\b(?:NIT|C\.?C\.?|CC|No\.?|N[°º])\s*[:.]?\s*[\d.\-]{6,15}/gi)||[]));
  const names=uniq((t.match(/\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+(?:de\s+|del\s+|la\s+)?[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){1,3}\b/g)||[])
    .filter(n=>!n.split(/\s+/).some(w=>STOP.has(w.toLowerCase())&&w.length>3)&&!new RegExp(`^(${MONTHS})`,'i').test(n))).slice(0,10);
  const sents=t.split(/\n+/).flatMap(l=>l.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/)).map(s=>s.replace(/\.{3,}|[-–]{3,}/g,' … ').replace(/\s+/g,' ').trim()).filter(s=>s.length>=8&&s.length<400&&!/^──/.test(s));
  const words=flat.toLowerCase().match(/[a-záéíóúñü]{4,}/g)||[];const freq={};words.forEach(w=>{if(!STOP.has(w))freq[w]=(freq[w]||0)+1});
  const keywords=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0]);
  const score=s=>{const ws=s.toLowerCase().match(/[a-záéíóúñü]{4,}/g)||[];return ws.reduce((a,w)=>a+(freq[w]||0),0)/Math.sqrt(ws.length+1)};
  const top=sents.map((s,i)=>({s,i,v:score(s)})).sort((a,b)=>b.v-a.v).slice(0,Math.min(4,Math.max(2,Math.round(sents.length/4)))).sort((a,b)=>a.i-b.i).map(x=>x.s);
  const amt=amounts.filter(x=>!ids.some(i=>i.includes(x.replace(/[^\d.,]/g,"").trim())));
  return{kind,dates,amounts:amt,emails,phones,ids,names,keywords,summary:top,sents,words:(flat.match(/\S+/g)||[]).length}}
function answer(question,sents){const qw=(question.toLowerCase().match(/[a-záéíóúñü0-9]{3,}/g)||[]).filter(w=>!STOP.has(w));if(!qw.length)return[];
  const stem=w=>w.slice(0,Math.max(4,w.length-2));const qs=qw.map(stem);
  return sents.map(s=>{const l=s.toLowerCase();return{s,v:qs.filter(w=>new RegExp(`(^|[^a-záéíóúñü])${w}`).test(l)).length}}).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,3).map(x=>{let h=esc(x.s);qs.forEach(w=>h=h.replace(new RegExp(`(^|[^a-záéíóúñü])(${w}[a-záéíóúñü]*)`,'gi'),'$1<mark>$2</mark>'));return h})}
function renderAiList(){const l=$('aiList');l.innerHTML='';
  if(!docs.length){l.innerHTML='<div class="empty" style="margin-top:8vh">Escanea un documento para analizarlo.</div>';return}
  docs.forEach(d=>{const b=document.createElement('button');b.className='li';
    b.innerHTML=`<img src="${d.pages[0]?.thumb||''}"><div class="grow"><b>${esc(d.name)}</b><span>${d.pages.length} pág · ${docText(d)?'texto listo':'se leerá el texto'}</span></div>`;
    b.onclick=()=>openAi(d);l.appendChild(b)})}
let aiDoc=null,aiFrom='ai';
async function openAi(d){aiFrom=cur==='textview'?'textview':cur==='editor'?'editor':'ai';aiDoc=d;await runOcr(d);const t=docText(d);
  show('aiview');$('aiTitle').textContent=d.name;const B=$('aiBody');
  if(!t){B.innerHTML='<div class="empty">No se encontró texto en este documento.</div>';return}
  const a=analyze(t);const kv=(arr,emptyTxt)=>arr.length?`<div class="kv">${arr.map(x=>`<span>${esc(x)}</span>`).join('')}</div>`:`<p style="color:var(--mut)">${emptyTxt}</p>`;
  B.innerHTML=`<div class="card"><h4>Tipo de documento</h4><span class="kind">${esc(a.kind)}</span><p style="color:var(--mut);font-size:13px;margin-top:8px">${a.words} palabras · ${d.pages.length} página(s)</p>
    <button class="btn" id="aiTag" style="margin-top:10px">Etiquetar como #${esc(a.kind.split(' ')[0].toLowerCase())}</button></div>
  <div class="card"><h4>Resumen</h4>${a.summary.length?a.summary.map(s=>`<p style="margin-bottom:8px">• ${esc(s)}</p>`).join(''):'<p style="color:var(--mut)">Texto muy corto para resumir.</p>'}</div>
  <div class="card"><h4>Pregúntale al documento</h4><div class="ask"><input id="askIn" placeholder="Ej: ¿cuál es el total?"><button class="btn p" id="askGo">Buscar</button></div><div class="ans" id="askOut"></div></div>
  <div class="card"><h4>Fechas</h4>${kv(a.dates,'Sin fechas.')}</div>
  <div class="card"><h4>Cantidades y montos</h4>${kv(a.amounts,'Sin montos.')}</div>
  <div class="card"><h4>Nombres y entidades</h4>${kv(a.names,'Sin nombres detectados.')}</div>
  ${a.ids.length?`<div class="card"><h4>Números de documento</h4>${kv(a.ids)}</div>`:''}
  ${a.emails.length||a.phones.length?`<div class="card"><h4>Contacto</h4>${kv([...a.emails,...a.phones])}</div>`:''}
  <div class="card"><h4>Palabras clave</h4>${kv(a.keywords,'—')}</div>
  <p style="color:var(--mut);font-size:12px;text-align:center;margin:8px 0 20px">Análisis hecho en tu teléfono. Nada se envió a internet.</p>`;
  const go=()=>{const r=answer($('askIn').value,a.sents.length?a.sents:t.split(/\n+/));$('askOut').innerHTML=r.length?r.map(x=>`<p>${x}</p>`).join(''):'<p>No encontré esa información en el texto.</p>'};
  $('askGo').onclick=go;$('askIn').onkeydown=e=>{if(e.key==='Enter')go()};
  $('aiTag').onclick=async()=>{const t2=a.kind.split(' ')[0].toLowerCase();d.tags=d.tags||[];if(!d.tags.includes(t2))d.tags.push(t2);await putDoc(d);toast('Etiquetado #'+t2);refreshHome()};
}
$('aiBack').onclick=()=>{if(aiFrom==='textview')show('textview');else if(aiFrom==='editor')openDoc(aiDoc);else show('ai')};
