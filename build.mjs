// Construiește public/index.html (și ../semnal-ce5.html dacă există folderul) din src/.
import {readFileSync,writeFileSync} from 'node:fs';
const rd=p=>readFileSync(new URL(p,import.meta.url),'utf8');
let html=rd('./src/template.html');
const vault=rd('./src/vault.js'),order=[...html.matchAll(/<script[^>]*>\{\{([^}]+)\}\}<\/script>/g)].map(m=>m[1]);
for(const n of order)html=html.replace(new RegExp(`<script[^>]*>\\{\\{${n.replaceAll('.','\\.')}\\}\\}</script>`),()=>`<script type="text/x-app">${rd('./src/'+n).replaceAll('</script','<\\/script')}</script>`);
html=html.replace('</body>',()=>`<script>${vault}</script></body>`);
if(!html.includes(vault))html+=`<script>${vault}</script>`;
writeFileSync(new URL('./public/index.html',import.meta.url),html);
console.log('public/index.html',html.length);
// Varianta statică (GitHub Pages, semnal.chiuta.ro): fără server, deci fără funcții de rețea.
const csp="default-src 'self';script-src 'self' 'unsafe-inline';style-src 'unsafe-inline';img-src 'self' data:;connect-src 'self' https://celestrak.org https://api.open-meteo.com;media-src 'self' blob:;object-src 'none';base-uri 'none';form-action 'none'";
const site=html.replace('<meta charset="utf-8">',()=>`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><script>window.SEMNAL_STATIC=true</script>`);
const out=(n,v)=>writeFileSync(new URL('./'+n,import.meta.url),v);
out('index.html',site);
out('sw.js',rd('./public/sw.js').replace("F=['/','/icon.svg','/manifest.webmanifest']","F=['/','/index.html','/icon.svg','/manifest.webmanifest']"));
for(const n of ['icon.svg','manifest.webmanifest'])out(n,rd('./public/'+n));
