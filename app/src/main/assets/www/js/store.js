let db;
function openDB(){return new Promise(r=>{const q=indexedDB.open('lumenscan',1);q.onupgradeneeded=()=>q.result.createObjectStore('docs',{keyPath:'id'});q.onsuccess=()=>{db=q.result;r()}})}
const tx=(m)=>db.transaction('docs',m).objectStore('docs');
const allDocs=()=>new Promise(r=>{const q=tx('readonly').getAll();q.onsuccess=()=>r(q.result.sort((a,b)=>b.updated-a.updated))});
const putDoc=d=>new Promise(r=>{d.updated=Date.now();const q=tx('readwrite').put(d);q.onsuccess=r});
const delDoc=id=>new Promise(r=>{const q=tx('readwrite').delete(id);q.onsuccess=r});

// preferences + folders (small, kept in localStorage)
const LS={get(k,d){try{const v=localStorage.getItem('ls_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('ls_'+k,JSON.stringify(v))}catch(e){}}};
const PREFS=Object.assign({filter:'magic',auto:true,stillMs:900,pdfQ:'normal'},LS.get('prefs',{}));
const savePrefs=()=>LS.set('prefs',PREFS);
let FOLDERS=LS.get('folders',['Apuntes','Facturas','Personal']);
const saveFolders=()=>LS.set('folders',FOLDERS);
const docText=d=>d.pages.map(p=>p.text||'').filter(Boolean).join('\n\n');
