// Mesaje criptate capăt la capăt: ECDH P-256 + AES-GCM. Cheia privată nu părăsește dispozitivul și nu poate fi exportată.
window.E2E=(()=>{
const enc=new TextEncoder(),dec=new TextDecoder(),b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const idb=(mode,op)=>new Promise((ok,no)=>{const o=indexedDB.open('semnal',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onerror=()=>no(o.error);o.onsuccess=()=>{const q=op(o.result.transaction('k',mode).objectStore('k'));q.onsuccess=()=>{ok(q.result);o.result.close()};q.onerror=()=>no(q.error)}});
async function mine(){if(!crypto.subtle)throw Error('Mesajele criptate necesită HTTPS.');let k=await idb('readonly',s=>s.get('e2e'));
  if(!k){const p=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);k={priv:p.privateKey,pub:b64(await crypto.subtle.exportKey('raw',p.publicKey))};await idb('readwrite',s=>s.put(k,'e2e'))}
  return k}
async function publish(api){const k=await mine();return{...k,id:(await api('key',{k:k.pub})).id}}
const shared=async(priv,pub)=>crypto.subtle.deriveKey({name:'ECDH',public:await crypto.subtle.importKey('raw',un(pub),{name:'ECDH',namedCurve:'P-256'},false,[])},priv,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const aad=(a,b)=>enc.encode(a+'>'+b);
async function encrypt(k,pub,to,text){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(k.id,to)},await shared(k.priv,pub),enc.encode(text)));
  const out=new Uint8Array(12+c.length);out.set(iv);out.set(c,12);return'e1:'+b64(out)}
async function decrypt(k,pub,peer,m){try{const u=un(m.body.slice(3));return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:m.mine?aad(k.id,peer):aad(peer,k.id)},await shared(k.priv,pub),u.subarray(12)))}catch(e){return'[mesaj care nu poate fi decriptat pe acest dispozitiv]'}}
// cod de siguranță: identic la ambii interlocutori dacă nimeni nu a schimbat cheile
async function code(a,b){const h=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode([a,b].sort().join('|'))));return[0,1,2,3,4].map(i=>String((h[i*2]<<8|h[i*2+1])%100000).padStart(5,'0')).join(' ')}
return{publish,encrypt,decrypt,code};
})();
