// Traducere la afișare. Datele (jurnal, server) rămân în română; aici se traduce doar ce se vede.
(()=>{
const LANGS={ro:['Română','ro-RO'],en:['English','en-GB'],fr:['Français','fr-FR'],it:['Italiano','it-IT'],es:['Español','es-ES'],pt:['Português','pt-PT'],de:['Deutsch','de-DE'],hu:['Magyar','hu-HU']};
const DICT=__DICT__;
const read=()=>{try{return localStorage['ui-lang']}catch(e){}};
const asked=new URLSearchParams(location.search).get('lang');
const lang=[asked,read(),...(navigator.languages||[navigator.language]).map(l=>String(l).slice(0,2))].find(l=>Object.hasOwn(LANGS,l||''))||'en';
const col=Object.keys(LANGS).indexOf(lang),locale=LANGS[lang][1];
const norm=s=>s.replace(/\s+/g,' ').trim();
const exact=new Map(),patterns=[],esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
for(const row of DICT){const k=norm(row[0]);if(!/\{u?\}/.test(k)){exact.set(k,row[col]);continue}
  const holes=[...k.matchAll(/\{(u?)\}/g)].map(m=>m[1]==='u'),lit=k.replace(/\{u?\}/g,'');
  patterns.push({re:new RegExp('^'+k.split(/\{u?\}/).map(esc).join('(.*?)')+'$'),holes,out:row[col],w:lit.length})}
patterns.sort((a,b)=>b.w-a.w);
const missed=new Set();
function core(s,depth){
  if(exact.has(s))return exact.get(s);
  if(depth>4)return s;
  let m;
  for(const p of patterns){const x=s.match(p.re);if(x){let i=0;return p.out.replace(/\{u?\}/g,()=>{const v=x[i+1],user=p.holes[i++];return user?v:core(v,depth+1)})}}
  m=s.match(/^([✓✗•●] )(.*)$/);if(m)return m[1]+core(m[2],depth+1);
  for(const sep of [' · ','; ',', ']){const a=s.split(sep);if(a.length>1){const b=a.map(v=>core(v,depth+1));if(b.some((v,i)=>v!==a[i]))return b.join(sep)}}
  m=s.match(/^(.*?)( \[notă vocală\])$/);if(m)return core(m[1],depth+1)+' 🎤';
  m=s.match(/^([^:]{2,30}): (.+)$/);if(m&&exact.has(m[1]))return exact.get(m[1])+': '+core(m[2],depth+1);
  if(/[ăâîșț]/i.test(s))missed.add(s);
  return s;
}
const T=s=>{if(lang==='ro'||typeof s!=='string')return s;const k=norm(s);if(!k)return s;const out=core(k,0);return out===k?s:s.match(/^\s*/)[0]+out+s.match(/\s*$/)[0]};
const done=new WeakMap(),ATTR=['placeholder','aria-label','alt','title'];
const skip=e=>!e||e.closest('script,style,textarea,[data-noi18n]');
function text(n){if(skip(n.parentElement)||done.get(n)===n.nodeValue)return;const p=n.parentElement;
  if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',p.textContent); // valoarea salvată rămâne cea românească
  const out=T(n.nodeValue);done.set(n,out);if(out!==n.nodeValue)n.nodeValue=out}
function attrs(e){if(e.closest('[data-noi18n]'))return;for(const a of ATTR){const v=e.getAttribute(a);if(v==null)continue;let m=done.get(e);if(!m)done.set(e,m={});if(m[a]===v)continue;const out=T(v);m[a]=out;if(out!==v)e.setAttribute(a,out)}}
function walk(n){if(n.nodeType===3)return text(n);if(n.nodeType!==1||n.tagName==='SCRIPT'||n.tagName==='STYLE')return;attrs(n);n.childNodes.forEach(walk)}
const handle=list=>{for(const r of list){if(r.type==='childList')r.addedNodes.forEach(walk);else if(r.type==='characterData')text(r.target);else attrs(r.target)}};
window.I18N={lang,locale,T,missed,LANGS};window.LOCALE=locale;
document.documentElement.lang=lang;
const sel=document.createElement('select');sel.id='lang';sel.dataset.noi18n='';sel.setAttribute('aria-label','Language / Limba');
for(const[k,v]of Object.entries(LANGS))sel.add(new Option(v[0],k,false,k===lang));
sel.onchange=()=>{try{localStorage['ui-lang']=sel.value}catch(e){}const u=new URL(location.href);u.searchParams.delete('lang');if(u.href===location.href)location.reload();else location.replace(u)};
(document.querySelector('header')||document.body).prepend(sel);
if(lang==='ro')return;
document.title=T(document.title);
const mo=new MutationObserver(handle);walk(document.body);
mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR});
for(const f of ['alert','confirm','prompt']){const o=window[f].bind(window);window[f]=(m,...a)=>o(T(m),...a)}
const print=window.print.bind(window);window.print=()=>{handle(mo.takeRecords());print()}; // fișa se traduce înainte de tipărire
if(window.speechSynthesis){const o=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{u.text=T(u.text);u.lang=locale;o(u)}}
if(navigator.share){const o=navigator.share.bind(navigator);navigator.share=d=>o(d.text?{...d,text:T(d.text)}:d)}
})();
