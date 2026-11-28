// Editor de página: lápiz, resaltador, texto, firmas; mover/redimensionar/borrar. Coordenadas normalizadas (0-1).
const imgCache={};
const loadCached=src=>imgCache[src]||(imgCache[src]=loadImg(src));
async function drawAnnots(x,W,H,list){
  for(const a of list){x.save();
    if(a.t==='pen'||a.t==='hl'){x.lineJoin='round';x.lineCap=a.t==='hl'?'square':'round';x.strokeStyle=a.c;x.lineWidth=a.w*W;
      if(a.t==='hl'){x.globalAlpha=.42;x.globalCompositeOperation='multiply'}
      x.beginPath();a.pts.forEach(([px,py],i)=>i?x.lineTo(px*W,py*H):x.moveTo(px*W,py*H));if(a.pts.length===1)x.lineTo(a.pts[0][0]*W+.1,a.pts[0][1]*H);x.stroke()}
    else if(a.t==='text'){x.fillStyle=a.c;x.textBaseline='top';x.font=`600 ${a.s*W}px system-ui,Roboto,sans-serif`;a.text.split('\n').forEach((l,i)=>x.fillText(l,a.x*W,a.y*H+i*a.s*W*1.25))}
    else if(a.t==='img'){const im=await loadCached(a.src);x.drawImage(im,a.x*W,a.y*H,a.w*W,a.h*W)}
    x.restore()}}
function annBox(a,W,H,x){ // caja en píxeles
  if(a.t==='pen'||a.t==='hl'){const xs=a.pts.map(p=>p[0]*W),ys=a.pts.map(p=>p[1]*H),m=a.w*W/2;return{x:Math.min(...xs)-m,y:Math.min(...ys)-m,w:Math.max(...xs)-Math.min(...xs)+2*m,h:Math.max(...ys)-Math.min(...ys)+2*m}}
  if(a.t==='text'){x.font=`600 ${a.s*W}px system-ui,Roboto,sans-serif`;const ls=a.text.split('\n');return{x:a.x*W,y:a.y*H,w:Math.max(...ls.map(l=>x.measureText(l).width)),h:ls.length*a.s*W*1.25}}
  return{x:a.x*W,y:a.y*H,w:a.w*W,h:a.h*W}}
function moveAnn(a,dx,dy){if(a.pts)a.pts=a.pts.map(([x,y])=>[x+dx,y+dy]);else{a.x+=dx;a.y+=dy}}
async function rotateAnnots(p){if(!p.annots||!p.annots.length)return;const im=await loadImg(p.warped);const W=im.width,H=im.height,k=W/H;
  p.annots.forEach(a=>{if(a.pts){a.pts=a.pts.map(([x,y])=>[1-y,x]);a.w*=k}
    else if(a.t==='text'){const nx=1-a.y,ny=a.x;a.x=nx-0.02;a.y=ny;a.s*=k}
    else{const nx=1-(a.y+a.h*W/H),ny=a.x,nw=a.h*k,nh=a.w*k;Object.assign(a,{x:nx,y:ny,w:nw,h:nh})}})}

const AN={tool:'pen',color:{pen:'#111111',hl:'#FFE14D',text:'#111111'},size:{pen:.004,hl:.022,text:.035},list:[],hist:[],sel:-1,base:null,W:0,H:0,page:null};
const COLORS={pen:['#111111','#1F4FD1','#D42A2A','#138A4B'],text:['#111111','#1F4FD1','#D42A2A','#138A4B'],hl:['#FFE14D','#7CF0A0','#FF8FD0','#7CC8FF']};
const SIZES={pen:[.0015,.012],hl:[.01,.045],text:[.015,.08]};
async function openAnnot(i){const p=doc.pages[i];AN.page=p;AN.list=JSON.parse(JSON.stringify(p.annots||[]));AN.hist=[];AN.sel=-1;
  busy(true,'Abriendo editor…');await sleep(20);
  AN.base=applyFilter(canvasOf(await loadImg(p.warped)),p.filter||'magic');AN.W=AN.base.width;AN.H=AN.base.height;busy(false);
  show('annot');await sleep(30);const wrap=$('anWrap').getBoundingClientRect();const cv=$('anCv');
  const sc=Math.min((wrap.width-16)/AN.W,(wrap.height-16)/AN.H);cv.style.width=AN.W*sc+'px';cv.style.height=AN.H*sc+'px';
  const ds=Math.min(1,2200/Math.max(AN.W,AN.H));cv.width=AN.W*ds|0;cv.height=AN.H*ds|0;setTool(AN.tool);await anDraw()}
async function anDraw(){const cv=$('anCv'),x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.drawImage(AN.base,0,0,cv.width,cv.height);
  await drawAnnots(x,cv.width,cv.height,AN.list);
  if(AN.sel>=0&&AN.list[AN.sel]){const b=annBox(AN.list[AN.sel],cv.width,cv.height,x);const u=cv.width/ parseFloat(cv.style.width);
    x.save();x.setLineDash([8*u,6*u]);x.strokeStyle='#14B88A';x.lineWidth=2.5*u;x.strokeRect(b.x-6*u,b.y-6*u,b.w+12*u,b.h+12*u);x.setLineDash([]);
    const hs=14*u;x.fillStyle='#F0605D';x.beginPath();x.arc(b.x+b.w+6*u,b.y-6*u,hs,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=3*u;x.beginPath();
    x.moveTo(b.x+b.w+6*u-hs/2.4,b.y-6*u-hs/2.4);x.lineTo(b.x+b.w+6*u+hs/2.4,b.y-6*u+hs/2.4);x.moveTo(b.x+b.w+6*u+hs/2.4,b.y-6*u-hs/2.4);x.lineTo(b.x+b.w+6*u-hs/2.4,b.y-6*u+hs/2.4);x.stroke();
    if(AN.list[AN.sel].t!=='pen'&&AN.list[AN.sel].t!=='hl'){x.fillStyle='#14B88A';x.beginPath();x.arc(b.x+b.w+6*u,b.y+b.h+6*u,hs,0,7);x.fill()}x.restore()}}
function setTool(t){AN.tool=t;if(t!=='move')AN.sel=-1;document.querySelectorAll('#annot [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));
  const o=$('anOpts');if(!COLORS[t]){o.innerHTML=`<span style="color:var(--mut);font-size:13px">${t==='move'?'Toca un elemento para moverlo, agrandarlo (●) o borrarlo (✕)':'Toca “Firma” para crear o elegir una firma'}</span>`;return}
  o.innerHTML=COLORS[t].map(c=>`<button class="sw2${AN.color[t]===c?' on':''}" data-c="${c}" style="background:${c}"></button>`).join('')+`<input type="range" min="0" max="100" value="${(AN.size[t]-SIZES[t][0])/(SIZES[t][1]-SIZES[t][0])*100}">`;
  o.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{AN.color[t]=b.dataset.c;setTool(t)});
  o.querySelector('input').oninput=e=>{AN.size[t]=SIZES[t][0]+(SIZES[t][1]-SIZES[t][0])*e.target.value/100}}
const pushHist=()=>{AN.hist.push(JSON.stringify(AN.list));if(AN.hist.length>40)AN.hist.shift()};
document.querySelectorAll('#annot [data-tool]').forEach(b=>b.onclick=()=>{if(b.dataset.tool==='sign')return signSheet();setTool(b.dataset.tool);anDraw()});
$('anUndo').onclick=()=>{if(!AN.hist.length)return toast('Nada que deshacer');AN.list=JSON.parse(AN.hist.pop());AN.sel=-1;anDraw()};
$('anBack').onclick=()=>openPage(pvIdx);
$('anSave').onclick=async()=>{busy(true,'Guardando…');await sleep(20);AN.page.annots=AN.list;await setOut(AN.page,AN.base);await putDoc(doc);busy(false);toast('Página guardada');openPage(pvIdx)};
(function(){const cv=$('anCv');let st=null;
  const pt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height,px:(e.clientX-r.left)*cv.width/r.width,py:(e.clientY-r.top)*cv.height/r.height}};
  cv.addEventListener('pointerdown',async e=>{const p=pt(e);cv.setPointerCapture(e.pointerId);const W=cv.width,H=cv.height,x=cv.getContext('2d'),u=W/cv.getBoundingClientRect().width;
    if(AN.tool==='pen'||AN.tool==='hl'){pushHist();const a={t:AN.tool,c:AN.color[AN.tool],w:AN.size[AN.tool],pts:[[p.x,p.y]]};AN.list.push(a);st={mode:'draw',a};anDraw()}
    else if(AN.tool==='text'){promptSheet('Escribe el texto','',async v=>{if(!v)return;pushHist();AN.list.push({t:'text',x:p.x,y:p.y,s:AN.size.text,c:AN.color.text,text:v});AN.sel=AN.list.length-1;setTool('move');AN.sel=AN.list.length-1;anDraw()})}
    else if(AN.tool==='move'){
      if(AN.sel>=0){const b=annBox(AN.list[AN.sel],W,H,x);
        if(Math.hypot(p.px-(b.x+b.w+6*u),p.py-(b.y-6*u))<26*u){pushHist();AN.list.splice(AN.sel,1);AN.sel=-1;anDraw();return}
        const a=AN.list[AN.sel];if(a.t!=='pen'&&a.t!=='hl'&&Math.hypot(p.px-(b.x+b.w+6*u),p.py-(b.y+b.h+6*u))<28*u){pushHist();st={mode:'resize',a,b0:b,p0:p,s0:a.s,w0:a.w,h0:a.h};return}}
      AN.sel=-1;for(let i=AN.list.length-1;i>=0;i--){const b=annBox(AN.list[i],W,H,x);if(p.px>=b.x-10*u&&p.px<=b.x+b.w+10*u&&p.py>=b.y-10*u&&p.py<=b.y+b.h+10*u){AN.sel=i;break}}
      if(AN.sel>=0){pushHist();st={mode:'move',a:AN.list[AN.sel],last:p}}anDraw()}});
  cv.addEventListener('pointermove',e=>{if(!st)return;const p=pt(e);
    if(st.mode==='draw'){st.a.pts.push([p.x,p.y]);anDraw()}
    else if(st.mode==='move'){moveAnn(st.a,p.x-st.last.x,p.y-st.last.y);st.last=p;anDraw()}
    else if(st.mode==='resize'){const f=Math.max(.2,(st.b0.w+(p.px-st.p0.px))/st.b0.w);if(st.a.t==='text')st.a.s=st.s0*f;else{st.a.w=st.w0*f;st.a.h=st.h0*f}anDraw()}});
  const up=()=>{st=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)})();
// Firmas: dibujar una vez y reutilizar
function signSheet(){const sigs=LS.get('sigs',[]);
  sheet(`<h3>Firma</h3>${sigs.length?`<p style="color:var(--mut);margin-bottom:8px">Tus firmas guardadas:</p><div class="sigs">${sigs.map((s,i)=>`<img src="${s}" data-sig="${i}">`).join('')}</div>`:''}
    <p style="color:var(--mut);margin-bottom:8px">Dibuja una firma nueva:</p><canvas class="sigpad" id="sigPad"></canvas>
    <div style="display:flex;gap:8px"><button class="btn" id="sigClr" style="flex:1;justify-content:center">Borrar</button><button class="btn p" id="sigUse" style="flex:2;justify-content:center">Usar firma</button></div>`);
  const pad=$('sigPad');const r=pad.getBoundingClientRect();pad.width=r.width*2;pad.height=r.height*2;const x=pad.getContext('2d');x.lineWidth=5;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#0B1F5C';
  let dn=false,any=false;const P=e=>{const b=pad.getBoundingClientRect();return[(e.clientX-b.left)*2,(e.clientY-b.top)*2]};
  pad.onpointerdown=e=>{dn=true;any=true;pad.setPointerCapture(e.pointerId);x.beginPath();x.moveTo(...P(e))};pad.onpointermove=e=>{if(dn){x.lineTo(...P(e));x.stroke()}};pad.onpointerup=()=>dn=false;
  $('sigClr').onclick=()=>{x.clearRect(0,0,pad.width,pad.height);any=false};
  $('sigUse').onclick=()=>{if(!any)return toast('Dibuja tu firma');const t=trimCanvas(pad);const src=t.toDataURL('image/png');LS.set('sigs',[src,...sigs].slice(0,4));closeSheet();placeSig(src)};
  document.querySelectorAll('[data-sig]').forEach(im=>im.onclick=()=>{closeSheet();placeSig(sigs[+im.dataset.sig])})}
function trimCanvas(c){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;
  for(let y=0;y<c.height;y+=2)for(let x=0;x<c.width;x+=2)if(d[(y*c.width+x)*4+3]>10){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  const o=document.createElement('canvas');o.width=x1-x0+16;o.height=y1-y0+16;o.getContext('2d').drawImage(c,x0-8,y0-8,o.width,o.height,0,0,o.width,o.height);return o}
async function placeSig(src){const im=await loadCached(src);const w=.32,h=w*im.height/im.width;pushHist();
  AN.list.push({t:'img',src,x:.5-w/2,y:.72,w,h});setTool('move');AN.sel=AN.list.length-1;anDraw();toast('Arrastra la firma a su lugar')}
