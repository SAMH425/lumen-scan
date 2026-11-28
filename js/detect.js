// Detector de documentos v3 (estilo Dropbox / Scanner Pro):
// 1) mapa de bordes sin texto (desenfoque fuerte a baja resolución)
// 2) candidatos: líneas rectas (Hough) combinadas de a 4 + contornos de varias segmentaciones
// 3) cada cuadrilátero se califica por cuánto de sus 4 lados cae sobre bordes reales
// 4) refinamiento: cada lado se ajusta a la línea de borde más fuerte y se recalculan las esquinas
function detectQuad(src,maxW=400){
  if(!cvReady)return null;
  const sc=Math.min(1,maxW/Math.max(src.width,src.height));
  const sm=document.createElement('canvas');sm.width=Math.round(src.width*sc);sm.height=Math.round(src.height*sc);
  sm.getContext('2d',{willReadFrequently:true}).drawImage(src,0,0,sm.width,sm.height);
  const W=sm.width,H=sm.height,FA=W*H;
  const M=[];const mk=()=>{const m=new CV.Mat();M.push(m);return m};
  try{
    const rgba=CV.imread(sm);M.push(rgba);
    const rgb=mk();CV.cvtColor(rgba,rgb,CV.COLOR_RGBA2RGB);
    const g=mk();CV.cvtColor(rgb,g,CV.COLOR_RGB2GRAY);
    const hsv=mk();CV.cvtColor(rgb,hsv,CV.COLOR_RGB2HSV);const hv=new CV.MatVector();CV.split(hsv,hv);const sat=hv.get(1);M.push(sat);hv.delete();
    // quitar texto/textura: mediana fuerte
    const gb=mk();CV.medianBlur(g,gb,7);const sb=mk();CV.medianBlur(sat,sb,7);
    // gradiente (máximo entre luminancia y saturación)
    const G=gradMag(gb,sb,W,H);
    // --- candidatos ---
    const cands=[];
    // A) líneas rectas
    const ed=mk();const med=median8(gb.data);CV.Canny(gb,ed,Math.max(8,.4*med),Math.max(30,Math.min(250,1.0*med+15)));
    const es=mk();CV.Canny(sb,es,15,45);CV.bitwise_or(ed,es,ed);
    const lines=houghLines(ed,W,H);
    const hz=lines.filter(l=>l.h).slice(0,10),vt=lines.filter(l=>!l.h).slice(0,10);
    for(let a=0;a<hz.length;a++)for(let b=a+1;b<hz.length;b++)for(let c=0;c<vt.length;c++)for(let d=c+1;d<vt.length;d++){
      const T=hz[a].cy<hz[b].cy?hz[a]:hz[b],B=T===hz[a]?hz[b]:hz[a],L=vt[c].cx<vt[d].cx?vt[c]:vt[d],R=L===vt[c]?vt[d]:vt[c];
      const q=[inter(T,L),inter(T,R),inter(B,R),inter(B,L)];if(q.every(Boolean))cands.push(q)}
    // B) contornos de varias segmentaciones
    const kC=CV.getStructuringElement(CV.MORPH_RECT,new CV.Size(5,5));M.push(kC);
    const bins=[];
    {const e=mk();ed.copyTo(e);CV.morphologyEx(e,e,CV.MORPH_CLOSE,kC);bins.push([e,CV.RETR_LIST])}
    {const t=mk();CV.threshold(gb,t,0,255,CV.THRESH_BINARY+CV.THRESH_OTSU);CV.morphologyEx(t,t,CV.MORPH_OPEN,kC);bins.push([t,CV.RETR_EXTERNAL])}
    {const t=mk();CV.threshold(sb,t,0,255,CV.THRESH_BINARY_INV+CV.THRESH_OTSU);CV.morphologyEx(t,t,CV.MORPH_OPEN,kC);bins.push([t,CV.RETR_EXTERNAL])}
    {const t=centerMask(rgb,W,H);M.push(t);CV.morphologyEx(t,t,CV.MORPH_OPEN,kC);CV.morphologyEx(t,t,CV.MORPH_CLOSE,kC);bins.push([t,CV.RETR_EXTERNAL])}
    for(const[bin,mode]of bins)contourQuads(bin,mode,FA).forEach(q=>cands.push(q));
    // --- calificar ---
    let best=null,bs=0;
    for(const q0 of cands){const q=orderPts(q0);const s=scoreQuad(q,G,W,H,FA);if(s>bs){bs=s;best=q}}
    if(!best||bs<0.10)return null;
    const ref=refineQuad(best,G,W,H);const rs=ref?scoreQuad(ref,G,W,H,FA):0;
    const fin=ref&&rs>=bs*0.97?ref:best;
    const res=fin.map(p=>({x:Math.max(0,Math.min(W,p.x))/sc,y:Math.max(0,Math.min(H,p.y))/sc}));res.score=Math.max(bs,rs);return res;
  }catch(e){console.error('detect',e);return null}
  finally{M.forEach(m=>{try{m.delete()}catch(_){}})}
}
function median8(d){const h=new Uint32Array(256);for(let i=0;i<d.length;i+=2)h[d[i]]++;let a=0,n=d.length/2;for(let i=0;i<256;i++){a+=h[i];if(a>=n/2)return i}return 128}
function gradMag(gb,sb,W,H){const out=new Float32Array(W*H),DX=new Float32Array(W*H),DY=new Float32Array(W*H);
  for(const m of[gb,sb]){const gx=new CV.Mat(),gy=new CV.Mat();CV.Sobel(m,gx,CV.CV_32F,1,0,3);CV.Sobel(m,gy,CV.CV_32F,0,1,3);
    const X=gx.data32F,Y=gy.data32F,k=m===sb?0.8:1;for(let i=0;i<out.length;i++){const v=Math.hypot(X[i],Y[i])*k;if(v>out[i]){out[i]=v;DX[i]=X[i];DY[i]=Y[i]}}gx.delete();gy.delete()}
  const sample=[];for(let i=0;i<out.length;i+=7)sample.push(out[i]);sample.sort((a,b)=>a-b);const p=sample[Math.floor(sample.length*.97)]||1;
  const g8=new Uint8Array(out.length);for(let i=0;i<out.length;i++){g8[i]=Math.min(255,out[i]/p*160);const n=Math.hypot(DX[i],DY[i])||1;DX[i]/=n;DY[i]/=n}
  g8.dx=DX;g8.dy=DY;return g8}
// borde fuerte Y orientado como el lado (descarta textura de madera, telas, etc.)
const edgeAt=(G,W,i,nx,ny)=>Math.abs(G.dx[i]*nx+G.dy[i]*ny)>0.82?G[i]:0;
function houghLines(ed,W,H){const L=new CV.Mat();const mn=Math.min(W,H);
  CV.HoughLinesP(ed,L,1,Math.PI/180,Math.round(mn*.12),Math.round(mn*.18),Math.round(mn*.06));
  const segs=[];for(let i=0;i<L.rows;i++){const[x1,y1,x2,y2]=L.data32S.slice(i*4,i*4+4);segs.push({x1,y1,x2,y2,len:Math.hypot(x2-x1,y2-y1)})}L.delete();
  segs.sort((a,b)=>b.len-a.len);const out=[];
  for(const s of segs){let ang=Math.atan2(s.y2-s.y1,s.x2-s.x1);if(ang<0)ang+=Math.PI;
    const nx=-Math.sin(ang),ny=Math.cos(ang),rho=s.x1*nx+s.y1*ny;
    if(out.some(o=>{let da=Math.abs(o.ang-ang);da=Math.min(da,Math.PI-da);return da<0.07&&Math.abs(o.rho-rho)<mn*.03}))continue;
    const h=Math.abs(Math.cos(ang))>Math.SQRT1_2;
    out.push({ang,rho,nx,ny,h,len:s.len,cx:(s.x1+s.x2)/2,cy:(s.y1+s.y2)/2,px:s.x1,py:s.y1,dx:Math.cos(ang),dy:Math.sin(ang)});if(out.length>=28)break}
  return out}
function inter(a,b){const den=a.dx*b.dy-a.dy*b.dx;if(Math.abs(den)<1e-6)return null;const t=((b.px-a.px)*b.dy-(b.py-a.py)*b.dx)/den;return{x:a.px+t*a.dx,y:a.py+t*a.dy}}
function centerMask(rgb,W,H){ // píxeles parecidos al color del centro (el papel suele estar al centro)
  const lab=new CV.Mat();CV.cvtColor(rgb,lab,CV.COLOR_RGB2Lab);const d=lab.data;const cs=[];
  for(let y=Math.floor(H*.35);y<H*.65;y+=3)for(let x=Math.floor(W*.35);x<W*.65;x+=3){const i=(y*W+x)*3;cs.push([d[i],d[i+1],d[i+2]])}
  const md=k=>{const a=cs.map(c=>c[k]).sort((p,q)=>p-q);return a[a.length>>1]};const L0=md(0),A0=md(1),B0=md(2);
  const dist=new CV.Mat(H,W,CV.CV_8U);const o=dist.data;
  for(let i=0,j=0;j<o.length;i+=3,j++){const v=Math.abs(d[i]-L0)*.6+Math.abs(d[i+1]-A0)*2+Math.abs(d[i+2]-B0)*2;o[j]=Math.min(255,v)}
  CV.GaussianBlur(dist,dist,new CV.Size(5,5),0);CV.threshold(dist,dist,0,255,CV.THRESH_BINARY_INV+CV.THRESH_OTSU);lab.delete();return dist}
function contourQuads(bin,mode,FA){const cs=new CV.MatVector(),h=new CV.Mat();CV.findContours(bin,cs,h,mode,CV.CHAIN_APPROX_SIMPLE);const out=[];
  for(let i=0;i<cs.size();i++){const c=cs.get(i);const a=CV.contourArea(c);
    if(a>FA*.08&&a<FA*.995){const hull=new CV.Mat();CV.convexHull(c,hull,false,true);const per=CV.arcLength(hull,true);
      let ap=null;for(const e of[.02,.035,.05]){const t=new CV.Mat();CV.approxPolyDP(hull,t,e*per,true);if(t.rows===4){ap=t;break}t.delete()}
      if(ap){const q=[];for(let j=0;j<4;j++)q.push({x:ap.data32S[j*2],y:ap.data32S[j*2+1]});out.push(q);ap.delete()}
      else{const t=new CV.Mat();CV.approxPolyDP(hull,t,.012*per,true);const pts=[];for(let j=0;j<t.rows;j++)pts.push({x:t.data32S[j*2],y:t.data32S[j*2+1]});t.delete();
        if(pts.length>=4&&pts.length<=14)out.push(maxQuad(pts))} // esquina tapada o redondeada
      hull.delete()}
    c.delete()}
  cs.delete();h.delete();return out}
function maxQuad(p){let best=null,ba=0;const n=p.length;
  for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++)for(let d=c+1;d<n;d++){const q=[p[a],p[b],p[c],p[d]];const ar=polyArea(q);if(ar>ba){ba=ar;best=q}}return best}
// cuánto de cada lado cae sobre un borde real
function sideSupport(a,b,G,W,H){const len=Math.hypot(b.x-a.x,b.y-a.y);if(len<8)return 0;
  const nx=-(b.y-a.y)/len,ny=(b.x-a.x)/len;
  const onBorder=[[a.x,b.x,0],[a.x,b.x,W-1]].some(([p,q,v])=>Math.abs(p-v)<3&&Math.abs(q-v)<3)||[[a.y,b.y,0],[a.y,b.y,H-1]].some(([p,q,v])=>Math.abs(p-v)<3&&Math.abs(q-v)<3);
  if(onBorder)return -1; // marcado: lado pegado al borde de la imagen
  const N=36;let hit=0,cnt=0;
  for(let i=0;i<N;i++){const t=.06+.88*i/(N-1);const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
    if(x<1||y<1||x>W-2||y>H-2)continue;cnt++;let m=0;
    for(let o=-2;o<=2;o++){const xi=Math.round(x+nx*o),yi=Math.round(y+ny*o);if(xi>=0&&yi>=0&&xi<W&&yi<H){const v=edgeAt(G,W,yi*W+xi,nx,ny);if(v>m)m=v}}
    if(m>=55)hit++}
  if(cnt<N*.5)return .45; // la mayor parte del lado está fuera de la imagen (documento cortado)
  return hit/cnt}
function scoreQuad(q,G,W,H,FA){
  const area=polyArea(q);if(area<FA*.07)return 0;
  if(q.some(p=>p.x<-W*.08||p.y<-H*.08||p.x>W*1.08||p.y>H*1.08))return 0;
  // convexo
  let sg=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=q[(i+2)%4];const cr=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);if(sg===0)sg=Math.sign(cr);else if(Math.sign(cr)!==sg)return 0}
  let sp=[0,1,2,3].map(i=>sideSupport(q[i],q[(i+1)%4],G,W,H));
  if(sp.filter(v=>v<0).length>=2)return 0; // un documento nunca tiene 2+ lados pegados al borde de la foto
  sp=sp.map(v=>v<0?.5:v);const mn=Math.min(...sp),mean=sp.reduce((a,b)=>a+b)/4;
  const sup=.55*mn+.45*mean;
  return sup*sup*Math.pow(Math.min(1,area/FA),.35)*angleScore(q)}
// ajusta cada lado a la línea de borde más fuerte cerca de él
function refineQuad(q,G,W,H){const ls=[];
  for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];const len=Math.hypot(b.x-a.x,b.y-a.y);const nx=-(b.y-a.y)/len,ny=(b.x-a.x)/len;const pts=[];
    for(let k=0;k<40;k++){const t=.1+.8*k/39;const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;let bm=0,bo=0;
      for(let o=-6;o<=6;o++){const xi=Math.round(x+nx*o),yi=Math.round(y+ny*o);if(xi<0||yi<0||xi>=W||yi>=H)continue;const v=edgeAt(G,W,yi*W+xi,nx,ny)-Math.abs(o)*2;if(v>bm){bm=v;bo=o}}
      if(bm>=50)pts.push([x+nx*bo,y+ny*bo])}
    if(pts.length<12){ls.push({px:a.x,py:a.y,dx:(b.x-a.x)/len,dy:(b.y-a.y)/len});continue}
    // ajuste por mínimos cuadrados (PCA)
    const mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;let sxx=0,syy=0,sxy=0;
    pts.forEach(([x,y])=>{sxx+=(x-mx)**2;syy+=(y-my)**2;sxy+=(x-mx)*(y-my)});const th=.5*Math.atan2(2*sxy,sxx-syy);
    ls.push({px:mx,py:my,dx:Math.cos(th),dy:Math.sin(th)})}
  const out=[0,1,2,3].map(i=>inter(ls[(i+3)%4],ls[i]));if(out.some(p=>!p))return null;
  if(out.some((p,i)=>Math.hypot(p.x-q[i].x,p.y-q[i].y)>Math.max(W,H)*.08))return null;return out}

// Para la FOTO ya tomada: detecta a 512 px y luego ajusta cada lado a alta resolución (≈1400 px)
function detectQuadHQ(src){
  const q=detectQuad(src,512);if(!q)return null;
  const sc=Math.min(1,1400/Math.max(src.width,src.height));if(sc*Math.max(src.width,src.height)<=600)return q;
  const c=document.createElement('canvas');c.width=Math.round(src.width*sc);c.height=Math.round(src.height*sc);c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  const W=c.width,H=c.height;let rgba,g,gb,hsv,sb,rgb;
  try{rgba=CV.imread(c);rgb=new CV.Mat();CV.cvtColor(rgba,rgb,CV.COLOR_RGBA2RGB);g=new CV.Mat();CV.cvtColor(rgb,g,CV.COLOR_RGB2GRAY);gb=new CV.Mat();CV.medianBlur(g,gb,9);
    hsv=new CV.Mat();CV.cvtColor(rgb,hsv,CV.COLOR_RGB2HSV);const v=new CV.MatVector();CV.split(hsv,v);const s=v.get(1);sb=new CV.Mat();CV.medianBlur(s,sb,9);s.delete();v.delete();
    const G=gradMag(gb,sb,W,H);const qs=q.map(p=>({x:p.x*sc,y:p.y*sc}));
    const r=refineQuad(qs,G,W,H);const out=(r||qs).map(p=>({x:Math.max(0,Math.min(W,p.x))/sc,y:Math.max(0,Math.min(H,p.y))/sc}));out.score=q.score;return out}
  catch(e){console.error(e);return q}finally{[rgba,rgb,g,gb,hsv,sb].forEach(m=>{try{m&&m.delete()}catch(_){}})}}
