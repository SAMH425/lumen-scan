const $=id=>document.getElementById(id);
let CV=null, cvReady=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2200)}
function busy(on,t,pct){$('busy').classList.toggle('on',on);if(t)$('busyTxt').textContent=t;const b=$('busyBar').parentNode;b.style.display=pct==null?'none':'block';if(pct!=null)$('busyBar').style.width=pct+'%'}
const TABS=['home','files','ai','settings'];
function show(id){document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));cur=id;
  const isTab=TABS.includes(id);$('nav').classList.toggle('hide',!isTab);
  if(isTab){lastTab=id;document.querySelectorAll('#nav [data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===id))}}
let lastTab='home';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let cur='home';
const fmtDate=d=>new Date(d).toLocaleString('es',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function loadImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src})}
function canvasOf(img,max=3000){const s=Math.min(1,max/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height));const c=document.createElement('canvas');c.width=Math.round((img.naturalWidth||img.width)*s);c.height=Math.round((img.naturalHeight||img.height)*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c}
const jpg=(c,q=.88)=>c.toDataURL('image/jpeg',q);
