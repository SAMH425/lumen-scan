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
// ---- Filtros (estilo escáner profesional) ----
// 1) aplanar iluminación por canal (quita sombras y el tinte del papel) 2) niveles + gamma 3) saturación 4) nitidez
function flattenRGB(rgb){const ch=new CV.MatVector();CV.split(rgb,ch);const out=new CV.MatVector();
  const W=rgb.cols,H=rgb.rows,sw=256,sh=Math.max(8,Math.round(H*sw/W));const k=CV.getStructuringElement(CV.MORPH_ELLIPSE,new CV.Size(7,7));
  for(let i=0;i<3;i++){const c=ch.get(i),sm=new CV.Mat(),bg=new CV.Mat(),f=new CV.Mat();
    CV.resize(c,sm,new CV.Size(sw,sh),0,0,CV.INTER_AREA);CV.dilate(sm,sm,k);CV.medianBlur(sm,sm,7);CV.GaussianBlur(sm,sm,new CV.Size(9,9),0);
    CV.resize(sm,bg,new CV.Size(W,H),0,0,CV.INTER_LINEAR);CV.divide(c,bg,f,255);out.push_back(f);[c,sm,bg,f].forEach(x=>x.delete())}
  const r=new CV.Mat();CV.merge(out,r);ch.delete();out.delete();k.delete();return r}
function pct(hist,n,p){let a=0;for(let i=0;i<256;i++){a+=hist[i];if(a>=n*p)return i}return 255}
function lumHist(d,step){const h=new Uint32Array(256);let n=0;for(let i=0;i<d.length;i+=3*step){h[(d[i]*77+d[i+1]*150+d[i+2]*29)>>8]++;n++}return[h,n]}
function makeLut(bp,wp,gamma){const L=new Uint8Array(256);for(let v=0;v<256;v++){let x=(v-bp)/Math.max(1,wp-bp);x=Math.min(1,Math.max(0,x));L[v]=Math.round(255*Math.pow(x,gamma))}return L}
function sharpen(m,amount,sigma){const b=new CV.Mat();CV.GaussianBlur(m,b,new CV.Size(0,0),sigma);CV.addWeighted(m,1+amount,b,-amount,0,m);b.delete()}
function applyFilter(src,mode){
  const c=document.createElement('canvas');
  if(mode==='orig'||!cvReady){c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);return c}
  const m=CV.imread(src);let rgb=new CV.Mat();CV.cvtColor(m,rgb,CV.COLOR_RGBA2RGB);m.delete();
  const P={magic:{flat:1,wp:222,bpP:.012,bpMax:110,gamma:1.35,sat:1.45,sh:.7},
           doc:{flat:1,wp:222,bpP:.02,bpMax:120,gamma:1.5,sat:0,sh:.8},
           hc:{flat:1,wp:205,bpP:.06,bpMax:150,gamma:1.9,sat:0,sh:1},
           gray:{flat:0,auto:1,gamma:1.1,sat:0,sh:.3},
           photo:{flat:0,auto:1,gamma:1.05,sat:1.18,sh:.35},
           bw:{flat:1,bw:1}}[mode]||{flat:1,wp:228,bpP:.012,bpMax:110,gamma:1.35,sat:1.45,sh:.7};
  if(P.flat){const f=flattenRGB(rgb);rgb.delete();rgb=f}
  const out=new CV.Mat();
  if(P.bw){const g=new CV.Mat();CV.cvtColor(rgb,g,CV.COLOR_RGB2GRAY);CV.GaussianBlur(g,g,new CV.Size(3,3),0);
    CV.adaptiveThreshold(g,g,255,CV.ADAPTIVE_THRESH_GAUSSIAN_C,CV.THRESH_BINARY,41,16);CV.medianBlur(g,g,3);CV.cvtColor(g,out,CV.COLOR_GRAY2RGBA);g.delete()}
  else{const d=rgb.data;const[h,n]=lumHist(d,4);
    let bp,wp;if(P.auto){bp=pct(h,n,.005);wp=Math.max(bp+40,pct(h,n,.995))}else{bp=Math.min(P.bpMax,pct(h,n,P.bpP));wp=P.wp}
    const L=makeLut(bp,wp,P.gamma),gray=!P.sat;
    for(let i=0;i<d.length;i+=3){let r=d[i],g=d[i+1],b=d[i+2];
      if(gray){const y=L[(r*77+g*150+b*29)>>8];d[i]=d[i+1]=d[i+2]=y;continue}
      r=L[r];g=L[g];b=L[b];const y=(r*77+g*150+b*29)>>8,s=P.sat;
      d[i]=Math.max(0,Math.min(255,y+(r-y)*s));d[i+1]=Math.max(0,Math.min(255,y+(g-y)*s));d[i+2]=Math.max(0,Math.min(255,y+(b-y)*s))}
    if(P.sh)sharpen(rgb,P.sh,1.1);CV.cvtColor(rgb,out,CV.COLOR_RGB2RGBA)}
  CV.imshow(c,out);rgb.delete();out.delete();return c;
}
function rotate(src,times){times=((times%4)+4)%4;if(!times)return src;
  const c=document.createElement('canvas'),odd=times%2;c.width=odd?src.height:src.width;c.height=odd?src.width:src.height;
  const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(times*Math.PI/2);x.drawImage(src,-src.width/2,-src.height/2);return c}
const FILTERS=[['magic','Mágico'],['doc','Documento'],['hc','Alto contraste'],['bw','B/N'],['gray','Grises'],['photo','Foto'],['orig','Original']];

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
