// Construiește public/index.html (și ../semnal-ce5.html dacă există folderul) din src/.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
let html=rd('./src/template.html');
const vault=rd('./src/vault.js'),order=[...html.matchAll(/<script[^>]*>\{\{([^}]+)\}\}<\/script>/g)].map(m=>m[1]);
for(const n of order)html=html.replace(new RegExp(`<script[^>]*>\\{\\{${n.replaceAll('.','\\.')}\\}\\}</script>`),()=>`<script type="text/x-app">${rd('./src/'+n).replaceAll('</script','<\\/script')}</script>`);
// dicționarul: un rând = același text în ro|en|fr|it|es|pt|de|hu
const rows=readdirSync(new URL('./src/i18n/',import.meta.url)).filter(f=>f.endsWith('.txt')).sort().flatMap(f=>rd('./src/i18n/'+f).split('\n').filter(Boolean).map((l,i)=>{const c=l.split('|');if(c.length!==8||c.some(x=>!x.trim()))throw Error(`src/i18n/${f}:${i+1}: trebuie 8 coloane completate`);
  const holes=x=>(x.match(/\{u?\}/g)||[]).length;if(c.some(x=>holes(x)!==holes(c[0])))throw Error(`src/i18n/${f}:${i+1}: număr diferit de {}`);return c}));
const i18n=rd('./src/i18n.js').replace('__DICT__',()=>JSON.stringify(rows).replaceAll('<','\\u003c'));
writeFileSync(new URL('./public/i18n.js',import.meta.url),i18n);
const tail=`<script>${i18n}</script><script>${vault}</script>`;
html=html.includes('</body>')?html.replace('</body>',()=>tail+'</body>'):html+tail;
writeFileSync(new URL('./public/index.html',import.meta.url),html);
console.log('public/index.html',html.length);
// Varianta statică (GitHub Pages, semnal.chiuta.ro): fără server, deci fără funcții de rețea.
const csp="default-src 'self';script-src 'self' 'unsafe-inline';style-src 'unsafe-inline';img-src 'self' data:;connect-src 'self' https://celestrak.org https://api.open-meteo.com;media-src 'self' blob:;object-src 'none';base-uri 'none';form-action 'none'";
const site=html.replace('<meta charset="utf-8">',()=>`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><script>window.SEMNAL_STATIC=true</script>`);
const out=(n,v)=>writeFileSync(new URL('./'+n,import.meta.url),v);
out('index.html',site);
out('sw.js',rd('./public/sw.js').replace("F=['/','/icon.svg','/manifest.webmanifest']","F=['/','/index.html','/icon.svg','/manifest.webmanifest']"));
for(const n of ['icon.svg','manifest.webmanifest'])out(n,rd('./public/'+n));
