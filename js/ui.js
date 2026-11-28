const ICONS={cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',img:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
 spark:'<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>',pdf:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
 del:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',dl:'<path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V4H3v13h5"/>'};
const row=(ic,t,act,cls='')=>`<div class="row ${cls}" data-a="${act}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${ICONS[ic]}</svg>${t}</div>`;
let sheetCtx=null;
function sheet(html,ctx){sheetCtx=ctx;$('sheetBody').innerHTML=html;$('sheet').classList.add('on')}
function closeSheet(){$('sheet').classList.remove('on')}
const ACT={};const act=(name,fn)=>ACT[name]=fn;
ICONS.lock='<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';ICONS.merge='<path d="M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 1 6 6M18 3v6a6 6 0 0 1-6 6"/>';ICONS.split='<path d="M12 3v18M5 8l-3 4 3 4M19 8l3 4-3 4"/>';ICONS.pen='<path d="M4 20h4L19 9l-4-4L4 16z"/>';
ICONS.star='<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>';
ICONS.folder='<path d="M3 6h6l2 2h10v11H3z"/>';ICONS.tag='<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.5"/>';
ICONS.text='<path d="M4 7V4h16v3M9 20h6M12 4v16"/>';ICONS.ai='<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>';
$('sheet').onclick=async e=>{if(e.target.id==='sheet')return closeSheet();const r=e.target.closest('[data-a]');if(!r)return;const a=r.dataset.a;
  const d=sheetCtx||doc;if(!r.dataset.keep)closeSheet();
  const k=Object.keys(ACT).find(n=>a===n||(n.endsWith('_')&&a.startsWith(n)));if(k)await ACT[k](d,a.slice(k.length),r)};
