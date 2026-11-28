let cropPage=null,cropIsNew=false,cropImg=null,cq=null,cropScale=1;
async function openCrop(p,isNew){
  cropPage=p;cropIsNew=isNew;show('crop');
  const img=await loadImg(p.src);cropImg=canvasOf(img);
  const cv=$('cropCv');const wrap=$('cropWrap').getBoundingClientRect();
  cropScale=Math.min((wrap.width-40)/cropImg.width,(wrap.height-40)/cropImg.height);
  cv.width=cropImg.width*cropScale*devicePixelRatio;cv.height=cropImg.height*cropScale*devicePixelRatio;
  cv.style.width=cropImg.width*cropScale+'px';cv.style.height=cropImg.height*cropScale+'px';
  cv.getContext('2d').drawImage(cropImg,0,0,cv.width,cv.height);
  cq=(p.quad||detectQuadHQ(cropImg)||insetQuad()).map(q=>({...q}));drawCrop();
}
const insetQuad=()=>{const w=cropImg.width,h=cropImg.height,i=.08;return[{x:w*i,y:h*i},{x:w*(1-i),y:h*i},{x:w*(1-i),y:h*(1-i)},{x:w*i,y:h*(1-i)}]};
const fullQuad=()=>{const w=cropImg.width,h=cropImg.height;return[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}]};
function cvOff(){const r=$('cropCv').getBoundingClientRect(),w=$('cropWrap').getBoundingClientRect();return{x:r.left-w.left,y:r.top-w.top}}
function drawCrop(){
  const o=cvOff(),P=cq.map(p=>[p.x*cropScale+o.x,p.y*cropScale+o.y]);
  const pts=P.map(p=>p.join(',')).join(' ');
  let h=`<defs><mask id="mk"><rect width="100%" height="100%" fill="#fff"/><polygon points="${pts}" fill="#000"/></mask></defs>
  <rect width="100%" height="100%" fill="rgba(0,0,0,.5)" mask="url(#mk)"/>
  <polygon points="${pts}" fill="rgba(20,184,138,.12)" stroke="#7CF0C8" stroke-width="2.5" stroke-linejoin="round"/>`;
  P.forEach((p,i)=>h+=`<circle cx="${p[0]}" cy="${p[1]}" r="26" fill="transparent" data-i="${i}"/><circle cx="${p[0]}" cy="${p[1]}" r="11" fill="#0E1A17" stroke="#7CF0C8" stroke-width="3" pointer-events="none"/>`);
  $('cropSvg').innerHTML=h;
}
(function(){let drag=-1;const svg=$('cropSvg');
  svg.addEventListener('pointerdown',e=>{
    const w=$('cropWrap').getBoundingClientRect(),o=cvOff(),mx=e.clientX-w.left,my=e.clientY-w.top;
    let bi=-1,bd=60;cq.forEach((p,i)=>{const d=Math.hypot(p.x*cropScale+o.x-mx,p.y*cropScale+o.y-my);if(d<bd){bd=d;bi=i}});
    if(bi>=0){drag=bi;svg.setPointerCapture(e.pointerId);move(e)}});
  svg.addEventListener('pointermove',e=>{if(drag>=0)move(e)});
  const up=()=>{drag=-1;$('loupe').style.display='none'};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
  function move(e){const w=$('cropWrap').getBoundingClientRect(),o=cvOff();
    const x=Math.max(0,Math.min(cropImg.width,(e.clientX-w.left-o.x)/cropScale)),y=Math.max(0,Math.min(cropImg.height,(e.clientY-w.top-o.y)/cropScale));
    cq[drag]={x,y};drawCrop();
    // magnifier
    const L=$('loupe'),lc=$('loupeCv').getContext('2d');L.style.display='block';
    const lx=e.clientX-w.left,ly=e.clientY-w.top;L.style.left=(lx-55)+'px';L.style.top=(ly-160<0?ly+50:ly-160)+'px';
    const R=110/(cropScale*2.5);lc.clearRect(0,0,110,110);
    lc.drawImage(cropImg,x-R/2,y-R/2,R,R,0,0,110,110);
    lc.strokeStyle='#7CF0C8';lc.lineWidth=1.5;lc.beginPath();lc.moveTo(55,40);lc.lineTo(55,70);lc.moveTo(40,55);lc.lineTo(70,55);lc.stroke()}
})();
$('cropAll').onclick=()=>{cq=fullQuad();drawCrop()};
$('cropAuto').onclick=()=>{const d=detectQuadHQ(cropImg);if(d){cq=d;drawCrop()}else toast('No se detectaron bordes')};
$('cropBack').onclick=()=>{if(cropIsNew)openCam();else openPage(pvIdx)};
$('cropOk').onclick=async()=>{
  busy(true,'Mejorando imagen…');await sleep(30);
  cropPage.quad=orderPts(cq);
  if(cropIsNew){cropPage.rot=0;cropPage.filter=lastFilter;await renderPage(cropPage);doc.pages.push(cropPage);await putDoc(doc);busy(false);
    toast('Página '+doc.pages.length+' agregada');openCam();}
  else{await renderPage(cropPage);await putDoc(doc);busy(false);openPage(pvIdx)}
};
let lastFilter='magic';
