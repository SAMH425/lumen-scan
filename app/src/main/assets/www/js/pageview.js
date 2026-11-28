let pvIdx=0;
async function openPage(i){pvIdx=i;const p=doc.pages[i];show('pview');$('pvTitle').textContent=`Página ${i+1} de ${doc.pages.length}`;$('pvImg').src=p.out;
  const f=$('filters');f.innerHTML='';const base=canvasOf(await loadImg(p.warped),160);
  FILTERS.forEach(([k,n])=>{const e=document.createElement('button');e.className='flt'+(p.filter===k?' on':'');
    e.innerHTML=`<img src="${jpg(applyFilter(base,k),.7)}">${n}`;
    e.onclick=async()=>{busy(true,'Aplicando…');await sleep(20);p.filter=k;lastFilter=k;const o=applyFilter(canvasOf(await loadImg(p.warped)),k);
      p.out=jpg(o,.86);p.thumb=jpg(canvasOf(o,360),.7);await putDoc(doc);busy(false);openPage(i)};f.appendChild(e)})}
$('pvBack').onclick=()=>openDoc(doc);
$('pvRot').onclick=async()=>{busy(true,'Rotando…');await sleep(20);const p=doc.pages[pvIdx];p.rot=((p.rot||0)+1)%4;await renderPage(p);await putDoc(doc);busy(false);openPage(pvIdx)};
$('pvCrop').onclick=()=>{const p=doc.pages[pvIdx];const sv=p.rot;p.rot=sv;openCrop(p,false)};
$('pvLeft').onclick=async()=>{if(pvIdx<1)return;const a=doc.pages;[a[pvIdx-1],a[pvIdx]]=[a[pvIdx],a[pvIdx-1]];await putDoc(doc);openPage(pvIdx-1)};
$('pvRight').onclick=async()=>{const a=doc.pages;if(pvIdx>=a.length-1)return;[a[pvIdx+1],a[pvIdx]]=[a[pvIdx],a[pvIdx+1]];await putDoc(doc);openPage(pvIdx+1)};
$('pvDel').onclick=async()=>{doc.pages.splice(pvIdx,1);if(!doc.pages.length){await delDoc(doc.id);show(lastTab);refreshHome();return}await putDoc(doc);openDoc(doc)};

// back button (Android)
window.goBack=()=>{if($('sheet').classList.contains('on')){closeSheet();return true}
  if($('busy').classList.contains('on'))return true;
  const back={cam:()=>$('camClose').click(),crop:()=>$('cropBack').click(),pview:()=>openDoc(doc),editor:()=>$('edBack').click(),
    textview:()=>$('txBack').click(),aiview:()=>$('aiBack').click(),files:()=>show('home'),ai:()=>show('home'),settings:()=>show('home')}[cur];
  if(back){back();return true}return false};
