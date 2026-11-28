let stream=null,track=null,loopT=null,autoOn=true,torch=false,stable=0,lastQ=null,camQuad=null;
async function openCam(){smoothQ=null;miss=0;armed=true;stableMs=0;lastT=0;
  show('cam');const n=doc?doc.pages.length:0;$('camDone').style.display=n?'block':'none';$('camDone').textContent='Listo ('+n+') ✓';$('hint').textContent=cvReady?'Apunta al documento':'Cargando detector…';
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false});
    $('video').srcObject=stream;track=stream.getVideoTracks()[0];await $('video').play();loop();
  }catch(e){toast('No se pudo abrir la cámara');$('hint').textContent='Sin cámara — usa Galería'}
}
function closeCam(){clearTimeout(loopT);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;torch=false;$('camTorch').classList.remove('act')}
const frameCv=document.createElement('canvas');
function videoMap(){const v=$('video'),W=innerWidth,H=innerHeight,s=Math.max(W/v.videoWidth,H/v.videoHeight);
  return{s,ox:(W-v.videoWidth*s)/2,oy:(H-v.videoHeight*s)/2}}
let smoothQ=null,miss=0,armed=true,capSig=null,stableMs=0,lastT=0;
const sigCv=document.createElement('canvas');sigCv.width=24;sigCv.height=24;
function frameSig(v){const x=sigCv.getContext('2d',{willReadFrequently:true});x.drawImage(v,0,0,24,24);const d=x.getImageData(0,0,24,24).data;const o=new Uint8Array(576);for(let i=0;i<576;i++)o[i]=(d[i*4]+d[i*4+1]+d[i*4+2])/3;return o}
function sigDiff(a,b){let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s/a.length}
function loop(){
  const v=$('video');if(!stream)return;const now=performance.now();const dt=lastT?Math.min(300,now-lastT):0;lastT=now;
  if(v.videoWidth&&cvReady){
    const sc=400/Math.max(v.videoWidth,v.videoHeight);frameCv.width=v.videoWidth*sc|0;frameCv.height=v.videoHeight*sc|0;
    frameCv.getContext('2d').drawImage(v,0,0,frameCv.width,frameCv.height);
    const qd=detectQuad(frameCv,400);const raw=qd?qd.map(p=>({x:p.x/sc,y:p.y/sc})):null;
    const diag=Math.hypot(v.videoWidth,v.videoHeight);
    if(raw){miss=0;
      if(smoothQ){const mv=raw.reduce((a,p,i)=>a+Math.hypot(p.x-smoothQ[i].x,p.y-smoothQ[i].y),0)/4/diag;
        if(mv>0.12){smoothQ=raw;stableMs=0}            // jumped to another object
        else{smoothQ=smoothQ.map((p,i)=>({x:p.x*0.55+raw[i].x*0.45,y:p.y*0.55+raw[i].y*0.45}));
          stableMs=mv<0.018?stableMs+dt:Math.max(0,stableMs-dt*2)}}
      else{smoothQ=raw;stableMs=0}}
    else if(++miss>4){smoothQ=null;stableMs=0}
    // re-arm auto capture once the scene changed (page turned / moved)
    if(!armed&&capSig){const df=sigDiff(frameSig(v),capSig);if(df>14||miss>6)armed=true}
    camQuad=smoothQ;drawOverlay();
    const need=PREFS.stillMs,prog=autoOn&&camQuad&&armed?Math.min(1,stableMs/need):0;
    $('ring').style.strokeDashoffset=232.5*(1-prog);
    $('hint').textContent=(doc&&doc.kind==='id'?(doc.pages.length%2?'Reverso · ':'Frente · '):'')+(!camQuad?'Buscando documento…':!autoOn?'Documento detectado':!armed?'Pasa a la siguiente hoja':prog>0.25?'No te muevas…':'Documento detectado');
    if(autoOn&&armed&&camQuad&&stableMs>=need){stableMs=0;capture(true).then(()=>{if(stream)loopT=setTimeout(loop,60)});return}
  }
  loopT=setTimeout(loop,60);
}
function drawOverlay(){
  const o=$('ov');o.width=innerWidth*devicePixelRatio;o.height=innerHeight*devicePixelRatio;const x=o.getContext('2d');x.scale(devicePixelRatio,devicePixelRatio);
  if(!camQuad)return;const{s,ox,oy}=videoMap();const P=camQuad.map(p=>[p.x*s+ox,p.y*s+oy]);
  x.beginPath();P.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();
  x.fillStyle='rgba(20,184,138,.22)';x.fill();x.lineWidth=3;x.strokeStyle='#7CF0C8';x.lineJoin='round';x.stroke();
  P.forEach(p=>{x.beginPath();x.arc(p[0],p[1],7,0,7);x.fillStyle='#7CF0C8';x.fill()});
}
let capturing=false;
async function capture(auto){
  const v=$('video');if(!v.videoWidth||capturing)return;capturing=true;
  $('flash').style.opacity=.8;setTimeout(()=>$('flash').style.opacity=0,120);navigator.vibrate&&navigator.vibrate(auto?[20,40,20]:30);
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
  // refine corners on the full frame
  let qd=camQuad;const ref=detectQuad(c,900);
  if(ref&&qd){const diag=Math.hypot(c.width,c.height);const mv=ref.reduce((a,p,i)=>a+Math.hypot(p.x-qd[i].x,p.y-qd[i].y),0)/4/diag;if(mv<0.05)qd=ref}
  else if(ref)qd=ref;
  if(auto&&qd){
    capSig=frameSig(v);armed=false;
    const p={src:jpg(c,.92),quad:qd,rot:0,filter:lastFilter};
    $('hint').textContent='Procesando…';await sleep(10);
    await renderPage(p);doc.pages.push(p);await putDoc(doc);
    $('camDone').style.display='block';$('camDone').textContent='Listo ('+doc.pages.length+') ✓';
    toast('Página '+doc.pages.length+' lista — pasa la siguiente');capturing=false;return;
  }
  capturing=false;closeCam();
  await openCrop({src:jpg(c,.92),quad:qd},true);
}
$('shutter').onclick=()=>capture(false);
$('camDone').onclick=()=>{closeCam();openDoc(doc)};
$('autoBtn').onclick=()=>{autoOn=!autoOn;$('autoBtn').classList.toggle('act',autoOn);$('autoBtn').textContent=autoOn?'AUTO':'MANUAL'};
$('camTorch').onclick=async()=>{try{torch=!torch;await track.applyConstraints({advanced:[{torch}]});$('camTorch').classList.toggle('act',torch)}catch(e){torch=false;toast('Linterna no disponible')}};
$('camClose').onclick=()=>{closeCam();doc&&doc.pages.length?openDoc(doc):(show(lastTab),refreshHome())};
$('camGallery').onclick=()=>{$('fileIn').click()};
$('fileIn').onchange=async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;closeCam();
  if(!doc)doc=newDoc();busy(true,'Importando…');
  try{
    const imgs=files.filter(f=>!isPdfFile(f)),pdfs=files.filter(isPdfFile);
    for(const f of pdfs){await importPdf(f,doc);if(doc.name.startsWith('Escaneo ')&&f.name)doc.name=f.name.replace(/\.pdf$/i,'')}
    for(const f of imgs){const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});
      const c=canvasOf(await loadImg(url),3000);const src=jpg(c,.92);
      if(files.length===1){busy(false);await openCrop({src,quad:detectQuad(c)},true);return}
      const p={src,quad:detectQuad(c),rot:0,filter:lastFilter};await renderPage(p);doc.pages.push(p)}
  }catch(err){console.error(err);toast('No se pudo importar el archivo')}
  if(!doc.pages.length){busy(false);show(lastTab);return}
  await putDoc(doc);busy(false);openDoc(doc);
};
