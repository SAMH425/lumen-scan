// Exportación: PDF (normal / carnet), JPG, TXT
const safeName=n=>n.replace(/[\\/:*?"<>|]/g,'-').trim()||'documento';
const PDFQ={alta:{q:.92,max:3000},normal:{q:.82,max:2200},comprimida:{q:.6,max:1500}};
async function pageJpeg(p){const s=PDFQ[PREFS.pdfQ]||PDFQ.normal;const im=await loadImg(p.out);
  if(PREFS.pdfQ==='alta'&&Math.max(im.width,im.height)<=s.max)return{data:p.out,w:im.width,h:im.height};
  const c=canvasOf(im,s.max);return{data:jpg(c,s.q),w:c.width,h:c.height}}
async function buildPdf(d=doc,extra={}){
  const{jsPDF}=window.jspdf;let pdf=null;
  if(d.kind==='id'){ // carnet: frente y reverso en la misma hoja A4, tamaño real (85.6 mm)
    pdf=new jsPDF({unit:'mm',format:'a4',compress:true,...extra});
    for(let i=0;i<d.pages.length;i+=2){if(i)pdf.addPage('a4','p');let y=30;
      for(const p of d.pages.slice(i,i+2)){const j=await pageJpeg(p);let w=85.6,h=w*j.h/j.w;if(h>120){h=120;w=h*j.w/j.h}
        pdf.addImage(j.data,'JPEG',(210-w)/2,y,w,h,undefined,'FAST');pdf.setDrawColor(200);pdf.rect((210-w)/2,y,w,h);y+=h+18}}
  }else for(const p of d.pages){const j=await pageJpeg(p);const W=210,H=W*j.h/j.w;
    if(!pdf)pdf=new jsPDF({unit:'mm',format:[W,H],orientation:H>W?'p':'l',compress:true,...extra});else pdf.addPage([W,H],H>W?'p':'l');
    pdf.addImage(j.data,'JPEG',0,0,W,H,undefined,'FAST')}
  return pdf.output('datauristring').split(',')[1];
}
const isIOS=()=>window.Android&&Android.platform==='ios';
function deliver(b64,name,mime,share){
  if(window.Android){if(share){Android.share(b64,name,mime)}else{const r=Android.save(b64,name,mime);if(!isIOS())toast(r==='ok'?'Guardado en Descargas/LumenScan':'Error al guardar')}return}
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const file=new File([bytes],name,{type:mime});
  if(share&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:name}).catch(()=>{});return}
  const u=URL.createObjectURL(file);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  if(!share)toast('Descargado: '+name);
}
const b64utf8=s=>btoa(unescape(encodeURIComponent(s)));
async function exportPdf(share){if(!doc.pages.length)return toast('Sin páginas');busy(true,'Creando PDF…');await sleep(30);
  try{const b=await buildPdf();deliver(b,safeName(doc.name)+'.pdf','application/pdf',share)}catch(e){toast('Error creando PDF')}busy(false)}
async function saveJpgs(){busy(true,'Guardando…');for(const[i,p]of doc.pages.entries()){deliver(p.out.split(',')[1],safeName(doc.name)+`_${i+1}.jpg`,'image/jpeg',false);await sleep(150)}busy(false)}
function shareJpgs(){if(doc.pages.length>1)toast('Se comparte la página 1 (usa PDF para todas)');deliver(doc.pages[0].out.split(',')[1],safeName(doc.name)+'.jpg','image/jpeg',true)}
async function exportTxt(d,share){let t=docText(d);if(!t){await runOcr(d);t=docText(d)}if(!t)return toast('No se encontró texto');deliver(b64utf8(t),safeName(d.name)+'.txt','text/plain',share)}
