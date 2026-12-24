
(()=>{
const el=(t,txt,p)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;p&&p.append(e);return e};
const on=(id,f)=>{const b=$('#'+id);b.onclick=async()=>{b.disabled=true;try{await f()}catch(e){alert(e instanceof TypeError&&/fetch|network|load failed/i.test(e.message)?'Fără conexiune cu serverul sau sursa de date.':e.message||e)}finally{b.disabled=false}}};
const rnd=(a,b)=>a+Math.random()*(b-a),save=()=>{ls.set('semnal-log',L);draw()};

/* 1. Antrenor */
const KIND={'Satelit':'punct constant, mișcare lină și dreaptă','Avion':'lumini care clipesc regulat, roșu/verde, mișcare lină','Meteor':'o dâră foarte rapidă, sub o secundă','Lampion':'lumină portocalie, tremurată, urcă lent și deviază','Dronă':'stă pe loc, apoi schimbă brusc direcția; lumini colorate','Planetă':'punct strălucitor practic nemișcat','Flare de satelit':'punct în mișcare care se aprinde puternic câteva secunde','Șir Starlink':'mai multe puncte egal distanțate, în linie'};
let tr,raf,score=0,total=0;
function frame(now){const c=$('#tc'),g=c.getContext('2d'),t=Math.max(0,now-tr.t0)/1000%8;g.fillStyle='#02040a';g.fillRect(0,0,320,200);g.fillStyle='#556';tr.stars.forEach(([x,y])=>g.fillRect(x,y,1,1));
  const dot=(x,y,col='#fff',r=2)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
  switch(tr.k){case'Satelit':dot(20+t*35,150-t*12);break;
  case'Avion':{const x=20+t*32,y=60+t*8;dot(x,y,'#ddd',1);if(t%1<.15)dot(x,y,'#fff',4);dot(x-5,y,'#f33');dot(x+5,y,'#3f3');break}
  case'Meteor':if(t>2&&t<2.6){const p=(t-2)/.6;g.strokeStyle='#fff';g.beginPath();g.moveTo(60+p*170,30+p*90);g.lineTo(60+p*170-45,30+p*90-24);g.stroke()}break;
  case'Lampion':dot(120+t*8+Math.sin(t*2)*6,180-t*17,`rgba(255,150,40,${rnd(.6,1)})`,3);break;
  case'Dronă':{const p=[[80,100],[82,100],[190,70],[190,71],[140,130]],i=Math.floor(t/1.6),a=p[i%5],b=p[(i+1)%5],f=Math.min(1,(t%1.6)*1.2);const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f;dot(x-3,y,'#f33');dot(x+3,y,t%.6<.3?'#3f3':'#fff');break}
  case'Planetă':dot(200,70,'#ffe9b0',3);break;
  case'Flare de satelit':dot(30+t*33,120-t*6,'#fff',t>3&&t<6?2+5*Math.sin((t-3)/3*Math.PI):1);break;
  default:for(let i=0;i<7;i++)dot(t*34-i*14+40,140-t*9+i*3.7)}
  raf=requestAnimationFrame(frame)}
on('tnew',()=>{cancelAnimationFrame(raf);const ks=Object.keys(KIND);tr={k:ks[Math.random()*ks.length|0],t0:performance.now(),done:false,stars:Array.from({length:60},()=>[rnd(0,320),rnd(0,200)])};$('#tfb').textContent='';
  const box=$('#topt');box.textContent='';ks.forEach(k=>{const b=el('button',k,box);box.append(' ');b.onclick=()=>{if(tr.done)return;tr.done=true;total++;if(k===tr.k)score++;$('#tfb').textContent=(k===tr.k?'Corect! ':`Era: ${tr.k}. `)+'Indiciu: '+KIND[tr.k]+`. Scor ${score}/${total}. (Simulare simplificată.)`}});raf=requestAnimationFrame(frame)});

/* 2. Sectoare de cer */
let sec=ls.get('semnal-sec',{names:[],rot:0,log:[],start:0});
const keep=()=>ls.set('semnal-sec',sec);
function drawSec(){const box=$('#secres');box.textContent='';if(!sec.names.length)return;
  Logic.sectors(sec.names,sec.rot).forEach(s=>el('p',`${s.name}: azimut ${s.from}° – ${s.to}°`,box));
  const tot={};sec.log.forEach(x=>tot[x.name]=(tot[x.name]||0)+x.min);for(const n in tot)el('p',`Supraveghere ${n}: ${tot[n].toFixed(0)} min`,box);
  el('p',sec.start?'● Veghe în curs de la '+new Date(sec.start).toLocaleTimeString(window.LOCALE):'Veghe oprită',box)}
function close(){if(!sec.start)return;const min=Math.min(240,(Date.now()-sec.start)/6e4);Logic.sectors(sec.names,sec.rot).forEach(s=>sec.log.push({...s,min,end:Date.now()}));sec.start=0}
on('smake',()=>{const n=$('#snames').value.split(',').map(x=>x.trim()).filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,12);if(!n.length)throw Error('Scrieți numele, separate prin virgulă.');sec={names:n,rot:0,log:[],start:0};keep();drawSec()});
on('sgo',()=>{if(!sec.names.length)throw Error('Împărțiți întâi cerul.');if(!sec.start)sec.start=Date.now();keep();drawSec()});
on('sstop',()=>{close();keep();drawSec()});on('srot',()=>{const run=sec.start;close();sec.rot++;if(run)sec.start=Date.now();keep();drawSec()});drawSec();
window.reportExtra=R=>{if(!sec.log.length)return;el('h2','Acoperirea cerului',R);sec.log.forEach(x=>el('p',`${x.name}: ${x.from}°–${x.to}°, ${x.min.toFixed(0)} min, până la ${new Date(x.end).toLocaleTimeString(window.LOCALE)}`,R))};

/* 3. Calibrare pe un reper ceresc */
let targets=[];
on('clist',async()=>{const p=await S.locate();targets=Astro.sky(new Date(),p.lat,p.lon).filter(o=>o.alt>8&&o.alt<70&&o.kind!=='Soare'&&(o.kind==='Lună'||o.name==='Venus'||Astro.sky(new Date(),p.lat,p.lon)[0].alt<-6));const s=$('#csel');s.textContent='';targets.forEach((o,i)=>{const x=el('option',`${o.name} (azimut ${o.az.toFixed(0)}°, înălțime ${o.alt.toFixed(0)}°)`,s);x.value=i});if(!targets.length)throw Error('Niciun reper suficient de sus acum.')});
on('cdo',async()=>{const o=targets[+$('#csel').value],raw=S.raw();if(!o)throw Error('Alegeți un reper.');if(!raw)throw Error('Activați senzorii (fila ACUM!).');const p=await S.locate(),now=Astro.sky(new Date(),p.lat,p.lon).find(x=>x.name===o.name),c=now&&Logic.calibrate(now,raw);if(!c)throw Error('Reperul nu mai este disponibil.');
  if(Math.abs(c.alt)>20||Math.abs(c.az)>60)throw Error('Abatere prea mare: verificați că ați țintit reperul ales.');ls.set('semnal-cal',{...c,t:Date.now(),name:o.name,lat:p.lat,lon:p.lon});calState()});
on('coff',()=>{ls.set('semnal-cal',null);calState()});
function calState(){const c=ls.get('semnal-cal',null);$('#cst').textContent=c&&Date.now()-c.t<432e5?`Calibrat pe ${c.name}: ${c.az.toFixed(1)}° azimut, ${c.alt.toFixed(1)}° înălțime (valabil 12 h)`:'Necalibrat (se folosește declinația)'}calState();

/* 4. Arhivă comună */
on('asend',async()=>{if(!ls.get('semnal-tok',null)||!window.SEMNAL_SERVER)throw Error('Aveți nevoie de un profil (fila Rețea).');const rows=L.filter(r=>r.iso&&!r.sent&&!r.from).slice(0,50);if(!rows.length)throw Error('Nu există observații noi de trimis.');
  if(!confirm(`Publicați ${rows.length} observații? Se trimit doar data, ora rotundă, tipul și verdictul. Fără nume, loc sau text. Datele devin publice (CC0) și nu pot fi retrase individual.`))return;
  await api('archive',{items:rows.map(r=>({day:r.iso.slice(0,10),hour:+r.iso.slice(11,13),typ:r.typ,ver:r.ver}))});rows.forEach(r=>r.sent=1);save();await stats()});
async function stats(){if(!window.SEMNAL_SERVER)throw Error('Arhiva necesită un server SEMNAL.');const d=await(await fetch('/api/archive')).json(),box=$('#ares');box.textContent='';el('p','Total în arhivă: '+d.total,box);d.byVerdict.forEach(x=>el('p',`${x.ver}: ${x.n} (${Math.round(100*x.n/d.total)}%)`,box))}
on('aview',stats);

/* 5. Schimb prin coduri QR */
qrcode.stringToBytes=s=>[...new TextEncoder().encode(s)];
let parts=[],qi=0,qt,scan=null;const col=Logic.collector();
function showQr(){const q=qrcode(0,'M');q.addData(parts[qi%parts.length]);q.make();const c=$('#qrc'),g=c.getContext('2d'),n=q.getModuleCount(),m=Math.floor(600/(n+8)),o=(600-n*m)/2;g.fillStyle='#fff';g.fillRect(0,0,600,600);g.fillStyle='#000';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))g.fillRect(o+x*m,o+y*m,m,m);c.hidden=false;$('#qst').textContent=`Cod ${qi%parts.length+1} din ${parts.length}`;qi++}
on('qshow',()=>{const rows=L.filter(r=>r.az!=null&&r.lat!=null&&!r.from).slice(0,10);if(!rows.length)throw Error('Nu aveți observații cu direcție și locație.');const n=$('#qname').value.trim()||'anonim';if(!confirm('Codurile conțin locația exactă a observațiilor. Le arătați doar celor de încredere. Continuați?'))return;stopScan();parts=Logic.pack(n,rows);qi=0;clearInterval(qt);showQr();qt=setInterval(showQr,1500)});
function stopScan(){if(scan){scan();scan=null}}
function take(res){if(!res)return false;if(!res.rows){$('#qst').textContent=`Primit ${res.have} din ${res.need}`;return false}
  let n=0;res.rows.forEach(r=>{if(L.some(x=>x.iso===r.iso&&x.from===res.name))return;n++;L.unshift({...r,from:res.name,t:new Date(r.iso).toLocaleString(window.LOCALE),ver:'Neidentificat',dir:`${r.az}°, ${r.alt}°`,wit:'',pos:r.lat+' '+r.lon,txt:`[de la ${res.name}] ${r.txt||''}`})});save();$('#qst').textContent=`Importate ${n} observații de la ${res.name}.`;compare();return true}
on('qscan',async()=>{stopScan();clearInterval(qt);$('#qrc').hidden=true;const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}),v=$('#qvid');v.srcObject=s;v.hidden=false;await v.play();const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
  const T=setInterval(()=>{if(!v.videoWidth)return;c.width=v.videoWidth;c.height=v.videoHeight;g.drawImage(v,0,0);const d=g.getImageData(0,0,c.width,c.height),q=jsQR(d.data,c.width,c.height);try{if(q&&take(col(q.data)))stopScan()}catch(e){$('#qst').textContent='Cod invalid.'}},250);
  scan=()=>{clearInterval(T);s.getTracks().forEach(t=>t.stop());v.hidden=true}});
on('qstop',()=>{stopScan();clearInterval(qt);$('#qrc').hidden=true});
$('#nav').addEventListener('click',()=>{stopScan();clearInterval(qt);$('#qrc').hidden=true;cancelAnimationFrame(raf)});
function compare(){const box=$('#qres');box.textContent='';const mine=L.filter(r=>!r.from&&r.az!=null&&r.lat!=null);
  L.filter(r=>r.from).forEach(b=>mine.forEach(a=>{if(Math.abs(Date.parse(a.iso)-Date.parse(b.iso))>15000)return;const t=Astro.triangulate(a,b);el('p',`Simultan cu ${b.from}: `+(t.ok?`înălțime orientativă ~${Math.round(t.height/10)*10} m.`:'fără triangulație: '+t.why+'.'),box)}));if(!box.children.length)el('p','Nicio observație simultană.',box)}

/* 6. Analiza clipului */
on('anl',async()=>{const f=$('#vfile').files[0];if(!f)throw Error('Alegeți un clip.');const v=el('video');v.muted=true;v.playsInline=true;v.src=URL.createObjectURL(f);await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('Clip necitibil.'))});
  const W=480,H=Math.round(W*v.videoHeight/v.videoWidth),c=el('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),pts=[];let bg=null,last=null;$('#vres').textContent='Se analizează în timp real…';
  await v.play();await new Promise(done=>{const step=()=>{if(v.ended)return done();g.drawImage(v,0,0,W,H);const d=g.getImageData(0,0,W,H).data,y=new Float32Array(W*H);for(let i=0;i<W*H;i++)y[i]=(d[4*i]+d[4*i+1]*2+d[4*i+2])/4;
      if(!bg)bg=y.slice();else{let best=0,bi=-1;for(let i=0;i<W*H;i++){const k=y[i]-bg[i];if(k>best){best=k;bi=i}bg[i]+=(y[i]-bg[i])*.02}
        const t=v.currentTime;if(best>35&&(!last||t>last.t)){last={t,x:bi%W,y:bi/W|0,v:y[bi]};pts.push(last)}else if(last&&t>last.t&&t-last.t<1.5&&pts.length)pts.push({t,x:last.x,y:last.y,v:y[last.y*W+last.x]})}
      requestAnimationFrame(step)};step()});
  URL.revokeObjectURL(v.src);while(pts.length>1&&pts.at(-1).x===pts.at(-2).x&&pts.at(-1).y===pts.at(-2).y)pts.pop();
  const r=Logic.classify(pts,W,+$('#fov').value||65),box=$('#vres');box.textContent='';el('h3',r.label,box);el('p',r.why,box);
  if(r.dur!=null)el('p',`Durată ${r.dur.toFixed(1)} s · ~${r.speed.toFixed(1)}°/s · clipiri ~${r.blink.toFixed(1)}/s`,box);el('p','Sugestie automată, nu verdict. Presupune telefon fix și un singur obiect în cadru.',box)});

/* 7. Avioane în timp real */
window.planesFor=async r=>{if(!$('#planes').checked)return{air:'bifa este oprită',list:[]};if(!window.SEMNAL_SERVER)return{air:'necesită serverul',list:[]};if(Math.abs(Date.now()-Date.parse(r.iso))>12e4)return{air:'observația nu este recentă',list:[]};
  try{const res=await fetch(`/api/planes?lat=${r.lat.toFixed(1)}&lon=${r.lon.toFixed(1)}`,{signal:AbortSignal.timeout(8000)}),d=await res.json();if(!res.ok)throw Error();
    return{air:'ok',list:d.ac.map(a=>({...a,...Logic.aircraft(r,a)})).map(a=>({...a,off:Astro.sep(a,r)})).filter(a=>a.alt>0&&a.off<=15)}}
  catch(e){return{air:'sursa nu răspunde',list:[]}}};
})();
