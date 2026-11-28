// Reordenar páginas arrastrando (mantén presionada una miniatura y arrástrala)
(function(){let drag=null,timer=null,startX,startY,ghost=null,from=-1,over=-1;
  const grid=()=>$('pages');
  const tiles=()=>[...grid().querySelectorAll('.pg:not(.add)')];
  grid().addEventListener('pointerdown',e=>{const t=e.target.closest('.pg:not(.add)');if(!t)return;startX=e.clientX;startY=e.clientY;
    timer=setTimeout(()=>{from=tiles().indexOf(t);over=from;drag=t;navigator.vibrate&&navigator.vibrate(25);
      const r=t.getBoundingClientRect();ghost=t.cloneNode(true);Object.assign(ghost.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',zIndex:60,pointerEvents:'none',transform:'scale(1.06)',boxShadow:'0 14px 40px rgba(0,0,0,.6)',opacity:.95});
      document.body.appendChild(ghost);t.style.opacity=.25;ghost._dx=startX-r.left;ghost._dy=startY-r.top;window.addEventListener('pointermove',onMove);window.addEventListener('pointerup',end,{once:true})},380)});
  const onMove=e=>{if(!drag)return;
    e.preventDefault();ghost.style.left=(e.clientX-ghost._dx)+'px';ghost.style.top=(e.clientY-ghost._dy)+'px';
    const el=document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.classList&&x.classList.contains('pg')&&!x.classList.contains('add')&&x!==ghost);
    if(el){const i=tiles().indexOf(el);if(i>=0&&i!==over){over=i;const ts=tiles();grid().insertBefore(drag,i>tiles().indexOf(drag)?ts[i].nextSibling:ts[i])}}
    const sc=grid().closest('.scroll');const r=sc.getBoundingClientRect();if(e.clientY<r.top+50)sc.scrollTop-=12;else if(e.clientY>r.bottom-50)sc.scrollTop+=12};
  grid().addEventListener('pointermove',e=>{if(!drag&&timer&&Math.hypot(e.clientX-startX,e.clientY-startY)>10){clearTimeout(timer);timer=null}});
  const end=async()=>{clearTimeout(timer);timer=null;window.removeEventListener('pointermove',onMove);if(!drag)return;ghost.remove();drag.style.opacity='';const to=tiles().indexOf(drag);drag=null;
    if(to!==from&&from>=0){const [p]=doc.pages.splice(from,1);doc.pages.splice(to,0,p);await putDoc(doc);toast(`Página movida a la posición ${to+1}`)}
    renderPages();window._dragJust=Date.now()};
  grid().addEventListener('pointerup',()=>{if(!drag){clearTimeout(timer);timer=null}});
  grid().addEventListener('click',e=>{if(window._dragJust&&Date.now()-window._dragJust<350){e.stopPropagation();e.preventDefault()}},true);
  grid().addEventListener('dragstart',e=>e.preventDefault());
  grid().addEventListener('contextmenu',e=>e.preventDefault());
  grid().addEventListener('touchmove',e=>{if(drag)e.preventDefault()},{passive:false});
})();
