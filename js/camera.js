let stream=null,track=null,loopT=null,autoOn=true,torch=false,stable=0,lastQ=null,camQuad=null;
async function openCam(){hist=[];capturing=false;smoothQ=null;miss=0;armed=true;stableMs=0;lastT=0;
  show('cam');const n=doc?doc.pages.length:0;$('camDone').style.display=n?'block':'none';$('camDone').textContent='Listo ('+n+') ✓';$('hint').textContent=cvReady?'Apunta al documento':'Cargando detector…';
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false});
    $('video').srcObject=stream;track=stream.getVideoTracks()[0];await $('video').play();loop();
  }catch(e){toast('No se pudo abrir la cámara');$('hint').textContent='Sin cámara — usa Galería'}
}
function closeCam(){clearTimeout(loopT);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;torch=false;$('camTorch').classList.remove('act')}
const frameCv=document.createElement('canvas');
function videoMap(){const v=$('video'),W=innerWidth,H=innerHeight,s=Math.max(W/v.videoWidth,H/v.videoHeight);
  return{s,ox:(W-v.videoWidth*s)/2,oy:(H-v.videoHeight*s)/2}}
// Vista en vivo (como Adobe Scan): solo muestra el borde cuando 3 detecciones seguidas coinciden (>90 %);
// la captura automática dispara cuando el documento lleva quieto el tiempo configurado.
let hist=[],stableMs=0,lastT=0,miss=0,armed=true,capSig=null,smoothQ=null;
const sigCv=document.createElement('canvas');sigCv.width=24;sigCv.height=24;
function frameSig(v){const x=sigCv.getContext('2d',{willReadFrequently:true});x.drawImage(v,0,0,24,24);const d=x.getImageData(0,0,24,24).data;const o=new Uint8Array(576);for(let i=0;i<576;i++)o[i]=(d[i*4]+d[i*4+1]+d[i*4+2])/3;return o}
function sigDiff(a,b){let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s/a.length}
function qIoU(a,b){ // IoU aproximado por rasterizado en una rejilla pequeña
  const bb=[...a,...b];const x0=Math.min(...bb.map(p=>p.x)),y0=Math.min(...bb.map(p=>p.y)),x1=Math.max(...bb.map(p=>p.x)),y1=Math.max(...bb.map(p=>p.y));
  const N=40,inside=(q,x,y)=>{let s=0;for(let i=0;i<4;i++){const p=q[i],r=q[(i+1)%4];const c=(r.x-p.x)*(y-p.y)-(r.y-p.y)*(x-p.x);if(c!==0){if(s===0)s=Math.sign(c);else if(Math.sign(c)!==s)return false}}return true};
  let I=0,U=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=x0+(x1-x0)*(i+.5)/N,y=y0+(y1-y0)*(j+.5)/N;const A=inside(a,x,y),B=inside(b,x,y);if(A&&B)I++;if(A||B)U++}return U?I/U:0}
function loop(){
  const v=$('video');if(!stream)return;const now=performance.now();const dt=lastT?Math.min(300,now-lastT):0;lastT=now;
  if(v.videoWidth&&cvReady){
    const sc=360/Math.max(v.videoWidth,v.videoHeight);frameCv.width=v.videoWidth*sc|0;frameCv.height=v.videoHeight*sc|0;
    frameCv.getContext('2d').drawImage(v,0,0,frameCv.width,frameCv.height);
    const qd=detectQuad(frameCv,360);const ok=qd&&qd.score>=0.3;
    const raw=ok?qd.map(p=>({x:p.x/sc,y:p.y/sc})):null;
    if(raw){miss=0;hist.push(raw);if(hist.length>3)hist.shift()}else{miss++;if(miss>=2)hist=[]}
    const consistent=hist.length===3&&qIoU(hist[0],hist[1])>.9&&qIoU(hist[1],hist[2])>.9;
    if(consistent){smoothQ=smoothQ&&qIoU(smoothQ,raw||hist[2])>.85?smoothQ.map((p,i)=>({x:p.x*.5+hist[2][i].x*.5,y:p.y*.5+hist[2][i].y*.5})):hist[2];stableMs+=dt}
    else{if(miss>=3)smoothQ=null;stableMs=0}
    if(!armed&&capSig){const df=sigDiff(frameSig(v),capSig);if(df>14||miss>6)armed=true}
    camQuad=smoothQ;drawOverlay();
    const need=PREFS.stillMs,prog=autoOn&&consistent&&armed?Math.min(1,stableMs/need):0;
    $('ring').style.strokeDashoffset=232.5*(1-prog);
    $('hint').textContent=(doc&&doc.kind==='id'?(doc.pages.length%2?'Reverso · ':'Frente · '):'')+
      (!camQuad?(miss>15?'No veo el documento — toma la foto a mano':'Buscando documento…'):!autoOn?'Documento listo — toma la foto':!armed?'Pasa a la siguiente hoja':prog>0.2?'Capturando… no te muevas':'Documento detectado');
    if(autoOn&&armed&&consistent&&stableMs>=need){stableMs=0;armed=false;capSig=frameSig(v);capture(true);return}
  }
  loopT=setTimeout(loop,70);
}
function drawOverlay(){
  const o=$('ov');o.width=innerWidth*devicePixelRatio;o.height=innerHeight*devicePixelRatio;const x=o.getContext('2d');x.scale(devicePixelRatio,devicePixelRatio);
  if(!camQuad)return;const{s,ox,oy}=videoMap();const P=camQuad.map(p=>[p.x*s+ox,p.y*s+oy]);
  x.beginPath();P.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.closePath();
  x.fillStyle='rgba(20,184,138,.22)';x.fill();x.lineWidth=3;x.strokeStyle='#7CF0C8';x.lineJoin='round';x.stroke();
  P.forEach(p=>{x.beginPath();x.arc(p[0],p[1],7,0,7);x.fillStyle='#7CF0C8';x.fill()});
}
let capturing=false;
// 1) tomar la FOTO (resolución completa del sensor si el navegador lo permite) 2) procesarla para hallar bordes 3) pantalla de ajuste
async function grabPhoto(){const v=$('video');
  try{if(window.ImageCapture&&track){const ic=new ImageCapture(track);const blob=await ic.takePhoto();const bmp=await createImageBitmap(blob);
      const s=Math.min(1,4000/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=bmp.width*s|0;c.height=bmp.height*s|0;c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
      if(c.width>=v.videoWidth)return c}}catch(e){console.warn('takePhoto',e)}
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return c}
async function capture(auto){
  const v=$('video');if(!v.videoWidth||capturing)return;capturing=true;
  $('flash').style.opacity=.8;setTimeout(()=>$('flash').style.opacity=0,120);navigator.vibrate&&navigator.vibrate(auto?[20,40,20]:30);
  $('hint').textContent='Procesando foto…';
  const c=await grabPhoto();closeCam();busy(true,'Buscando bordes…');await sleep(20);
  const q=detectQuadHQ(c);busy(false);capturing=false;
  await openCrop({src:jpg(c,.92),quad:q},true);
  if(!q)toast('No encontré los bordes — ajústalos a mano');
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
      if(files.length===1){busy(false);await openCrop({src,quad:detectQuadHQ(c)},true);return}
      const p={src,quad:detectQuadHQ(c),rot:0,filter:lastFilter};await renderPage(p);doc.pages.push(p)}
  }catch(err){console.error(err);toast('No se pudo importar el archivo')}
  if(!doc.pages.length){busy(false);show(lastTab);return}
  await putDoc(doc);busy(false);openDoc(doc);
};
