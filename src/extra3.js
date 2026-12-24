
(()=>{
const el=(t,txt,p)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;p&&p.append(e);return e};
const on=(id,f)=>{const b=$('#'+id);b.onclick=async()=>{b.disabled=true;try{await f()}catch(e){alert(e instanceof TypeError&&/fetch|network|load failed/i.test(e.message)?'Fără conexiune cu serverul sau sursa de date.':e.message||e)}finally{b.disabled=false}}};

/* Un singur răspuns la ACUM! */
let seq=0;
window.card=async r=>{const n=++seq,box=$('#card');$('#idres').textContent='';box.textContent='Verific…';
  const dir=r.az!=null&&r.lat!=null,age=S.tleAge(Date.parse(r.iso));let sky=[],air={air:'fără direcție',list:[]};
  if(dir){sky=S.identify(r);air=await planesFor(r)}
  const v=Logic.verdict({direction:dir,sky,planes:air.list,sat:dir&&!S.dark(r)?'nu se caută pe lumină':age==null?'date nedescărcate':age>3?'date prea vechi pentru momentul observației':'ok',air:air.air});
  if(!dir&&r.az!=null){v.title='Neidentificat: nu am locația';v.missing=['locația','planete și stele','sateliți','avioane']}
  r.match=v.title;ls.set('semnal-log',L);draw();if(n!==seq)return;box.textContent='';
  const c=el('div',null,box);c.style.cssText=`border:2px solid ${v.level==='likely'?'var(--ac)':'var(--mut)'};border-radius:12px;padding:12px;margin:8px 0`;
  el('div',v.title,c).style.fontSize='26px';if(v.off!=null)el('p',`la ${v.off.toFixed(0)}° de direcția marcată`,c);
  if(v.done.length)el('p','Verificat: '+v.done.join('; '),c);if(v.missing.length)el('p','NU s-a verificat: '+v.missing.join('; '),c);
  if(/stea|planetă/.test(v.title))el('p','Atenție: dacă obiectul se deplasa vizibil, NU era stea sau planetă.',c);
  el('small','Sugestie după direcție, nu confirmare.'+(air.air==='ok'?' Avioane: adsb.lol, ODbL.':''),c)};

/* Verificare înainte de plecare */
on('pre',async()=>{const box=$('#preres');box.textContent='Verific…';const rows=[];const add=(n,ok,t)=>rows.push([ok,n+': '+t]);
  let got=false;const h=e=>{if(e.alpha!=null&&(e.absolute||e.webkitCompassHeading!=null))got=true};
  try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw 0;addEventListener('deviceorientationabsolute',h);addEventListener('deviceorientation',h);await new Promise(o=>setTimeout(o,2000));add('Busolă',got,got?'răspunde':'nu dă direcție absolută')}catch(e){add('Busolă',false,'refuzată sau indisponibilă')}
  removeEventListener('deviceorientationabsolute',h);removeEventListener('deviceorientation',h);
  await new Promise(o=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>{add('GPS',p.coords.accuracy<100,'precizie ~'+Math.round(p.coords.accuracy)+' m');o()},()=>{add('GPS',false,'refuzat sau fără semnal');o()},{timeout:8000,enableHighAccuracy:true}):(add('GPS',false,'indisponibil'),o()));
  for(const [n,c] of [['Camera',{video:true}],['Microfon',{audio:true}]])try{(await navigator.mediaDevices.getUserMedia(c)).getTracks().forEach(t=>t.stop());add(n,true,'funcționează')}catch(e){add(n,false,'refuzat sau indisponibil')}
  try{const b=await navigator.getBattery();add('Baterie',b.level>.6||b.charging,Math.round(b.level*100)+'%')}catch(e){add('Baterie',null,'verificați manual')}
  const a=S.tleAge();add('Date sateliți',a!=null&&a<=3,a==null?'nedescărcate':'vechi de '+a.toFixed(1)+' zile');
  add('Ecran aprins',!!navigator.wakeLock,navigator.wakeLock?'disponibil':'dezactivați manual stingerea ecranului');
  let up=false;if(location.protocol.startsWith('http'))try{up=(await fetch('/api/archive',{signal:AbortSignal.timeout(5000)})).ok}catch(e){}add('Server',up,up?'răspunde':location.protocol.startsWith('http')?'nu răspunde':'mod fișier local, fără rețea și avioane');
  box.textContent='';rows.forEach(([ok,t])=>el('p',(ok===null?'• ':ok?'✓ ':'✗ ')+t,box))});

/* Seara mea + meniu avansat */
const nav=[...$('#nav').children],tab=n=>nav.find(b=>b.textContent===n);
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{tab(b.dataset.go).click();if(b.dataset.run)$('#'+b.dataset.run).click();scrollTo(0,0)}));
const main=['Seara mea','ACUM!','Jurnal','Siguranță'];let adv=false;const more=document.createElement('button');
function menu(){nav.forEach(b=>b.hidden=!adv&&!main.includes(b.textContent));more.textContent=adv?'Mai puține':'Avansat…'}
more.onclick=e=>{e.stopPropagation();adv=!adv;menu()};$('#nav').append(more);menu();tab('Seara mea').click();

/* Comandă fără mâini */
let last=0;const mark=()=>{if(Date.now()-last<5000)return;last=Date.now();$('#now').click()};
let stopShout=null;
on('shout',async()=>{if(stopShout)return stopShout();const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false}}),A=new AudioContext(),an=A.createAnalyser();A.createMediaStreamSource(s).connect(an);const buf=new Float32Array(an.fftSize);let loud=0;
  const T=setInterval(()=>{an.getFloatTimeDomainData(buf);const rms=Math.sqrt(buf.reduce((a,v)=>a+v*v,0)/buf.length);loud=rms>$('#slvl').value/100?loud+1:0;if(loud===2)mark()},60);
  stopShout=()=>{clearInterval(T);s.getTracks().forEach(t=>t.stop());A.close();stopShout=null;$('#shout').textContent='Marcare la strigăt';$('#hst').textContent=''};$('#shout').textContent='Oprește ascultarea';$('#hst').textContent='Ascult. Sunetul nu se înregistrează. Tonurile și gongul pot declanșa marcarea.'});
let silent=null;
function wav(){const n=8000*10,b=new DataView(new ArrayBuffer(44+n)),w=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');b.setUint32(4,36+n,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,8000,true);b.setUint32(28,8000,true);b.setUint16(32,1,true);b.setUint16(34,8,true);w(36,'data');b.setUint32(40,n,true);for(let i=0;i<n;i++)b.setUint8(44+i,128+(i%2));return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}
const keys=['play','pause','nexttrack'];
on('head',async()=>{if(!('mediaSession' in navigator))throw Error('Browserul nu permite acest control.');if(silent){silent.pause();silent=null;keys.forEach(k=>{try{navigator.mediaSession.setActionHandler(k,null)}catch(e){}});$('#head').textContent='Marcare din butonul căștilor';return}
  silent=new Audio(wav());silent.loop=true;await silent.play();keys.forEach(k=>{try{navigator.mediaSession.setActionHandler(k,()=>{mark();silent?.play()})}catch(e){}});$('#head').textContent='Oprește butonul căștilor';$('#hst').textContent='Apăsați play/pauză pe căști. Probați acasă: nu toate telefoanele transmit butonul.'});
})();
