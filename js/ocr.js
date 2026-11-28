// OCR local (Tesseract, español + inglés, sin internet)
let ocrWorker=null,ocrProg=null;
async function getOcr(){
  if(ocrWorker)return ocrWorker;
  const base=new URL('ocr/',location.href).href;
  ocrWorker=await Tesseract.createWorker(['spa','eng'],1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,gzip:true,workerBlobURL:false,
    logger:m=>{if(ocrProg&&m.status==='recognizing text')ocrProg(m.progress)}});
  return ocrWorker}
async function runOcr(d,force){
  const todo=d.pages.filter(p=>force||p.text==null);if(!todo.length)return;
  busy(true,'Preparando lector de texto…',0);
  try{const w=await getOcr();
    for(const[i,p]of todo.entries()){ocrProg=pr=>busy(true,`Leyendo página ${i+1} de ${todo.length}…`,Math.round((i+pr)/todo.length*100));
      const r=await w.recognize(p.out);p.text=(r.data.text||'').replace(/\n{3,}/g,'\n\n').trim()}
    await putDoc(d)}catch(e){console.error(e);toast('Error leyendo texto')}
  ocrProg=null;busy(false)}
let txDoc=null;
async function openText(d){txDoc=d;await runOcr(d);show('textview');
  $('txArea').value=d.pages.map((p,i)=>(d.pages.length>1?`── Página ${i+1} ──\n`:'')+(p.text||'')).join('\n\n').trim()||'(No se encontró texto)'}
// une líneas cortadas en párrafos y limpia viñetas — "convertir apuntes en texto organizado"
function tidyText(t){return t.split(/\n\s*\n/).map(par=>{let out='';
  for(const l of par.split('\n').map(x=>x.trim()).filter(Boolean)){
    if(/^([-•*·▪]|\d+[.)])\s+/.test(l)||/^──/.test(l))out+=(out?'\n':'')+l.replace(/^[*·▪-]\s+/,'• ');
    else if(!out||out.endsWith('\n'))out+=l;
    else if(out.endsWith('-'))out=out.slice(0,-1)+l;
    else out+=' '+l}
  return out}).join('\n\n').replace(/[ \t]{2,}/g,' ')}
$('txBack').onclick=async()=>{saveTextEdits();openDoc(txDoc)};
function saveTextEdits(){const v=$('txArea').value;if(txDoc.pages.length===1){txDoc.pages[0].text=v.replace(/^\(No se encontró texto\)$/,'');putDoc(txDoc)}}
$('txCopy').onclick=async()=>{const v=$('txArea').value;try{await navigator.clipboard.writeText(v);toast('Texto copiado')}catch(e){$('txArea').select();document.execCommand('copy');toast('Texto copiado')}};
$('txTidy').onclick=()=>{$('txArea').value=tidyText($('txArea').value);toast('Texto ordenado')};
$('txTxt').onclick=()=>deliver(b64utf8($('txArea').value),safeName(txDoc.name)+'.txt','text/plain',false);
$('txAi').onclick=()=>{saveTextEdits();openAi(txDoc)};
$('txRedo').onclick=async()=>{await runOcr(txDoc,true);openText(txDoc)};
