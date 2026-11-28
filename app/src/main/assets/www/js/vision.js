function loadCV(){
  const s=document.createElement('script');s.src='lib/opencv.js';s.async=true;
  s.onload=async()=>{let c=window.cv;if(c instanceof Promise)c=await c;
    if(c.Mat){CV=c;cvReady=true;onCV()}else{c.onRuntimeInitialized=()=>{CV=c;cvReady=true;onCV()}}};
  document.body.appendChild(s);
}
function onCV(){if(cur==='cam')$('hint').textContent='Apunta al documento'}
function orderPts(p){const cx=p.reduce((a,q)=>a+q.x,0)/4,cy=p.reduce((a,q)=>a+q.y,0)/4;
  const r=[...p].sort((a,b)=>Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx)); // clockwise from left (screen coords)
  let k=0,bs=1e18;r.forEach((q,i)=>{const s=q.x+q.y;if(s<bs){bs=s;k=i}});return[0,1,2,3].map(i=>r[(k+i)%4])}
// detect document quad in a canvas; returns points in canvas coords or null
function detectQuad(src,maxW=400){
  if(!cvReady)return null;
  const sc=Math.min(1,maxW/Math.max(src.width,src.height));
  const sm=document.createElement('canvas');sm.width=Math.round(src.width*sc);sm.height=Math.round(src.height*sc);
  sm.getContext('2d',{willReadFrequently:true}).drawImage(src,0,0,sm.width,sm.height);
  const W=sm.width,H=sm.height,FA=W*H;
  const m=CV.imread(sm),g=new CV.Mat(),hsv=new CV.Mat(),rgb=new CV.Mat(),ch=new CV.MatVector();
  const kC=CV.getStructuringElement(CV.MORPH_RECT,new CV.Size(5,5));
  let best=null,bestS=0;
  const consider=(bin,isMask)=>{
    const cs=new CV.MatVector(),h=new CV.Mat();
    CV.findContours(bin,cs,h,CV.RETR_EXTERNAL,CV.CHAIN_APPROX_SIMPLE);
    for(let i=0;i<cs.size();i++){const c=cs.get(i);const a=CV.contourArea(c);
      if(a>FA*0.1&&a<FA*0.985){const hull=new CV.Mat();CV.convexHull(c,hull,false,true);
        const per=CV.arcLength(hull,true);let pts=null;
        for(let e=0.015;e<=0.1&&!pts;e+=0.01){const ap=new CV.Mat();CV.approxPolyDP(hull,ap,e*per,true);
          if(ap.rows===4){pts=[];for(let j=0;j<4;j++)pts.push({x:ap.data32S[j*2],y:ap.data32S[j*2+1]})}ap.delete()}
        if(pts){const o=orderPts(pts);const qa=polyArea(o);const rr=CV.minAreaRect(hull);const ra=rr.size.width*rr.size.height||1;
          const rect=Math.min(1,qa/ra),ang=angleScore(o);
          // reject quads whose corners sit on the frame border on 3+ sides (background blobs)
          const edge=o.filter(p=>p.x<3||p.y<3||p.x>W-4||p.y>H-4).length;
          const score=(qa/FA)*rect*rect*ang*(edge>=3?0.3:1)*(isMask?0.95:1);
          if(score>bestS){bestS=score;best=o}}
        hull.delete()}
      c.delete()}
    cs.delete();h.delete()};
  try{
    CV.cvtColor(m,g,CV.COLOR_RGBA2GRAY);CV.GaussianBlur(g,g,new CV.Size(5,5),0);
    // A: auto-threshold Canny on gray
    let sum=0;const d=g.data,n=d.length;const hist=new Uint32Array(256);for(let i=0;i<n;i++)hist[d[i]]++;
    let acc=0,med=128;for(let i=0;i<256;i++){acc+=hist[i];if(acc>=n/2){med=i;break}}
    const e1=new CV.Mat();CV.Canny(g,e1,Math.max(10,0.5*med),Math.min(255,1.2*med+20));CV.morphologyEx(e1,e1,CV.MORPH_CLOSE,kC);CV.dilate(e1,e1,kC);consider(e1,false);e1.delete();
    // B: fixed sensitive Canny (low-contrast tables)
    const e2=new CV.Mat();CV.Canny(g,e2,20,60);CV.morphologyEx(e2,e2,CV.MORPH_CLOSE,kC);CV.dilate(e2,e2,kC);consider(e2,false);e2.delete();
    // C: Otsu mask (white paper vs darker surface)
    const t=new CV.Mat();CV.threshold(g,t,0,255,CV.THRESH_BINARY+CV.THRESH_OTSU);CV.morphologyEx(t,t,CV.MORPH_OPEN,kC);CV.morphologyEx(t,t,CV.MORPH_CLOSE,kC);consider(t,true);t.delete();
    // D: low-saturation mask (white paper on colored/wood surfaces)
    CV.cvtColor(m,rgb,CV.COLOR_RGBA2RGB);CV.cvtColor(rgb,hsv,CV.COLOR_RGB2HSV);CV.split(hsv,ch);
    const sat=ch.get(1),sm2=new CV.Mat();CV.GaussianBlur(sat,sat,new CV.Size(7,7),0);CV.threshold(sat,sm2,0,255,CV.THRESH_BINARY_INV+CV.THRESH_OTSU);
    CV.morphologyEx(sm2,sm2,CV.MORPH_OPEN,kC);CV.morphologyEx(sm2,sm2,CV.MORPH_CLOSE,kC);consider(sm2,true);sat.delete();sm2.delete();
  }finally{[m,g,hsv,rgb,ch,kC].forEach(x=>x.delete())}
  return best&&bestS>0.06?best.map(p=>({x:p.x/sc,y:p.y/sc})):null;
}
function polyArea(p){let a=0;for(let i=0;i<4;i++){const j=(i+1)%4;a+=p[i].x*p[j].y-p[j].x*p[i].y}return Math.abs(a)/2}
function angleScore(p){let s=1;for(let i=0;i<4;i++){const a=p[(i+3)%4],b=p[i],c=p[(i+1)%4];
  const v1=[a.x-b.x,a.y-b.y],v2=[c.x-b.x,c.y-b.y];const cos=Math.abs((v1[0]*v2[0]+v1[1]*v2[1])/(Math.hypot(...v1)*Math.hypot(...v2)+1e-6));
  s*=Math.max(0,1-Math.max(0,cos-0.35)*1.6)}return s}
function warp(src,q){
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  let W=Math.max(d(q[0],q[1]),d(q[3],q[2])),H=Math.max(d(q[0],q[3]),d(q[1],q[2]));
  const s=Math.min(1,2400/Math.max(W,H));W=Math.round(W*s);H=Math.round(H*s);
  const m=CV.imread(src),o=new CV.Mat();
  const a=CV.matFromArray(4,1,CV.CV_32FC2,q.flatMap(p=>[p.x,p.y]));
  const b=CV.matFromArray(4,1,CV.CV_32FC2,[0,0,W,0,W,H,0,H]);
  const T=CV.getPerspectiveTransform(a,b);
  CV.warpPerspective(m,o,T,new CV.Size(W,H),CV.INTER_CUBIC,CV.BORDER_REPLICATE);
  const c=document.createElement('canvas');CV.imshow(c,o);
  [m,o,a,b,T].forEach(x=>x.delete());return c;
}
function applyFilter(src,mode){
  const c=document.createElement('canvas');
  if(mode==='orig'||!cvReady){c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);return c}
  const m=CV.imread(src),rgb=new CV.Mat(),g=new CV.Mat(),o=new CV.Mat();
  CV.cvtColor(m,rgb,CV.COLOR_RGBA2RGB);CV.cvtColor(m,g,CV.COLOR_RGBA2GRAY);
  const bgOf=(gray)=>{ // estimate paper background (illumination) to remove shadows
    const bg=new CV.Mat(),k=CV.getStructuringElement(CV.MORPH_ELLIPSE,new CV.Size(15,15));
    CV.dilate(gray,bg,k);CV.medianBlur(bg,bg,21);k.delete();return bg};
  if(mode==='gray'){CV.cvtColor(g,o,CV.COLOR_GRAY2RGBA)}
  else if(mode==='bw'){const bg=bgOf(g),n=new CV.Mat();CV.divide(g,bg,n,255);
    CV.adaptiveThreshold(n,n,255,CV.ADAPTIVE_THRESH_GAUSSIAN_C,CV.THRESH_BINARY,31,12);CV.cvtColor(n,o,CV.COLOR_GRAY2RGBA);bg.delete();n.delete()}
  else if(mode==='magic'||mode==='doc'){
    const bg=bgOf(g),bg3=new CV.Mat(),n=new CV.Mat();const v=new CV.MatVector();v.push_back(bg);v.push_back(bg);v.push_back(bg);
    CV.merge(v,bg3);CV.divide(rgb,bg3,n,255);
    if(mode==='magic'){n.convertTo(n,-1,1.15,-18)} // more contrast, vivid
    else{const gg=new CV.Mat();CV.cvtColor(n,gg,CV.COLOR_RGB2GRAY);gg.convertTo(gg,-1,1.35,-50);CV.cvtColor(gg,n,CV.COLOR_GRAY2RGB);gg.delete()}
    CV.cvtColor(n,o,CV.COLOR_RGB2RGBA);[bg,bg3,n,v].forEach(x=>x.delete())}
  CV.imshow(c,o);[m,rgb,g,o].forEach(x=>x.delete());return c;
}
function rotate(src,times){times=((times%4)+4)%4;if(!times)return src;
  const c=document.createElement('canvas'),odd=times%2;c.width=odd?src.height:src.width;c.height=odd?src.width:src.height;
  const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(times*Math.PI/2);x.drawImage(src,-src.width/2,-src.height/2);return c}
const FILTERS=[['magic','Mágico'],['doc','Documento'],['bw','B/N'],['gray','Grises'],['orig','Original']];

// render page (src + quad + rot + filter) → out jpeg
async function renderPage(p){
  const img=await loadImg(p.src);const c=canvasOf(img);
  let w=p.quad?warp(c,p.quad):c;w=rotate(w,p.rot||0);
  p.warped=jpg(w,.9);const f=applyFilter(w,p.filter||'magic');
  await setOut(p,f);return p;
}

// salida final de una página = imagen filtrada + anotaciones (texto, dibujo, firmas)
async function setOut(p,filtered){let c=filtered;
  if(p.annots&&p.annots.length){c=document.createElement('canvas');c.width=filtered.width;c.height=filtered.height;const x=c.getContext('2d');x.drawImage(filtered,0,0);await drawAnnots(x,c.width,c.height,p.annots)}
  p.out=jpg(c,.86);p.thumb=jpg(canvasOf(c,360),.7)}
