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
