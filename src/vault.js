// Seif local (opțional, cu parolă) și pornirea aplicației.
window.Vault=(()=>{
const K='semnal-vault',enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{let s='';u=new Uint8Array(u);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let key=null,salt=null,map=null,chain=Promise.resolve(),dead=false;
const derive=async(pw,s)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:s,iterations:310000},await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const seal=async(bytes,k=key)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return{iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv},k,bytes)}};
const open=async(x,k=key)=>crypto.subtle.decrypt({name:'AES-GCM',iv:x.iv},k,x.data);
const flush=()=>chain=chain.then(async()=>{if(!map||dead)return;const x=await seal(enc.encode(JSON.stringify(map)));localStorage[K]=JSON.stringify({s:b64(salt),iv:b64(x.iv),d:b64(x.data)})}).catch(()=>alert('Datele nu au putut fi salvate (spațiu insuficient?).'));
const own=()=>Object.keys(localStorage).filter(k=>k.startsWith('semnal-')&&k!==K);
// note vocale din IndexedDB
const idb=()=>new Promise((ok,no)=>{const o=indexedDB.open('semnal',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onsuccess=()=>ok(o.result);o.onerror=()=>no(o.error)});
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function convert(fn){const db=await idb(),st=()=>db.transaction('k','readwrite').objectStore('k');
  for(const k of await req(st().getAllKeys()))if(String(k).startsWith('v')){const v=await req(st().get(k)),n=await fn(v);if(n)await req(st().put(n,k))}db.close()}
const sealBlob=async b=>map&&b instanceof Blob?{...await seal(await b.arrayBuffer()),type:b.type}:b;
const openBlob=async x=>x&&x.iv?new Blob([await open(x)],{type:x.type}):x;
const api={
  get:k=>map?map[k]:localStorage[k],
  set(k,v){if(map){map[k]=String(v);flush()}else localStorage[k]=v},
  get active(){return !!map},
  sealBlob,openBlob,
  async enable(pw){if(pw.length<8)throw Error('Parola trebuie să aibă cel puțin 8 caractere.');if(!crypto.subtle)throw Error('Necesită HTTPS sau fișier local.');
    const s=crypto.getRandomValues(new Uint8Array(16)),k=await derive(pw,s),keys=own();salt=s;key=k;map=Object.fromEntries(keys.map(x=>[x,localStorage[x]]));
    await flush();if(!localStorage[K]){map=key=null;throw Error('Nu am putut activa parola.')}keys.forEach(x=>localStorage.removeItem(x));await convert(async v=>v instanceof Blob?sealBlob(v):null)},
  async disable(){await chain;await convert(async v=>v&&v.iv?openBlob(v):null);for(const[k,v]of Object.entries(map))localStorage[k]=v;map=key=null;localStorage.removeItem(K)},
  kill(){dead=true},
};
window.SEMNAL_SERVER=!window.SEMNAL_STATIC&&location.protocol.startsWith('http');
function boot(){if(!window.SEMNAL_SERVER)document.querySelector('a[href="/confidentialitate"]')?.remove();for(const s of [...document.querySelectorAll('script[type="text/x-app"]')]){const n=document.createElement('script');n.textContent=s.textContent;s.replaceWith(n)}ui()}
function ui(){const p=document.createElement('p'),mk=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=async()=>{b.disabled=true;try{await f()}catch(e){alert(e.message)}b.disabled=false};p.append(b,' ')};
  if(map){mk('Blochează acum',async()=>{await chain;location.reload()});mk('Renunță la parolă',async()=>{if(confirm('Datele vor fi salvate necriptate. Continuați?')){await api.disable();location.reload()}})}
  else mk('Protejează datele cu parolă',async()=>{const a=prompt('Parolă nouă (minimum 8 caractere). Dacă o uitați, datele NU pot fi recuperate.');if(!a)return;if(a!==prompt('Repetați parola'))throw Error('Parolele diferă.');await api.enable(a);location.reload()});
  (document.querySelector('#wipe')?.parentNode||document.querySelector('main')).after(p)}
function gate(v){const d=document.createElement('form');d.id='lock';d.style.cssText='position:fixed;inset:0;z-index:99;background:#05070d;color:#eee;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;padding:24px';
  d.innerHTML='<b>SEMNAL este blocat</b><input type="password" id="pw" autocomplete="current-password" placeholder="Parola" style="font-size:18px;padding:10px"><button>Deschide</button><p id="perr"></p><button type="button" id="forgot">Am uitat parola (șterge tot)</button>';
  document.body.append(d);
  d.onsubmit=async e=>{e.preventDefault();try{const j=JSON.parse(v),s=un(j.s),k=await derive(d.querySelector('#pw').value,s);map=JSON.parse(dec.decode(await open({iv:un(j.iv),data:un(j.d)},k)));salt=s;key=k;d.remove();boot()}catch(x){d.querySelector('#perr').textContent='Parolă greșită sau date deteriorate.'}};
  d.querySelector('#forgot').onclick=()=>{if(!confirm('Se șterg DEFINITIV toate datele de pe acest dispozitiv. Continuați?'))return;own().concat(K).forEach(x=>localStorage.removeItem(x));const q=indexedDB.deleteDatabase('semnal');q.onsuccess=q.onerror=q.onblocked=()=>location.reload()}}
setTimeout(()=>{const v=localStorage[K];v?gate(v):boot()});
return api;
})();
