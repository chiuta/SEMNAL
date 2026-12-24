
(()=>{
const el=(t,txt,p)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;p&&p.append(e);return e};
const on=(id,f)=>{const b=$('#'+id);b.onclick=async()=>{if(id!=='now')b.disabled=true;try{await f()}catch(e){alert(e instanceof TypeError&&/fetch|network|load failed/i.test(e.message)?'Fără conexiune cu serverul sau sursa de date.':e.message||e)}finally{b.disabled=false}}};
const hm=d=>new Date(d).toLocaleTimeString(window.LOCALE,{hour:'2-digit',minute:'2-digit'});
const rose=a=>['N','NE','E','SE','S','SV','V','NV'][Math.round(a/45)%8];
const idb=new Promise(res=>{try{const r=indexedDB.open('semnal',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
const kv=async(mode,f)=>{const d=await idb;if(!d)throw Error('Stocarea nu este disponibilă.');return new Promise((ok,no)=>{const t=d.transaction('k',mode),r=f(t.objectStore('k'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
const put=(k,v)=>kv('readwrite',s=>s.put(v,k)),get=k=>kv('readonly',s=>s.get(k));
let pos=ls.get('semnal-pos',null);
const recent=()=>pos&&Date.now()-pos.t<18e5?{lat:pos.lat,lon:pos.lon}:null;
const locate=()=>new Promise((ok,no)=>{const old=m=>recent()?ok(recent()):no(Error(m));if(!navigator.geolocation)return old('Locație indisponibilă');navigator.geolocation.getCurrentPosition(p=>{pos={lat:p.coords.latitude,lon:p.coords.longitude,t:Date.now()};ls.set('semnal-pos',pos);ok({lat:pos.lat,lon:pos.lon})},()=>old('Locația nu este disponibilă (permisiune, HTTPS sau semnal GPS).'),{timeout:8000,maximumAge:60000,enableHighAccuracy:true})});

/* 1. Siguranță: oră de întoarcere */
let back=ls.get('semnal-back',0),fired=false;
addEventListener('pointerdown',()=>{if(!back)return;ctx();if(Date.now()>=back)bell()},{once:true});
const msg=()=>`Sunt la observații pe cer${pos?` (poziție de la ${pos.t?hm(pos.t):'oră necunoscută'}) aici: https://www.openstreetmap.org/?mlat=${pos.lat.toFixed(4)}&mlon=${pos.lon.toFixed(4)}`:''}. Mă întorc până la ${hm(back)}. Dacă nu dau de știre, sună-mă.`;
on('bset',async()=>{const v=$('#btime').value;if(!v)throw Error('Alegeți ora.');const d=new Date(),[h,m]=v.split(':');d.setHours(h,m,0,0);if(d<Date.now())d.setDate(d.getDate()+1);back=+d;fired=false;ls.set('semnal-back',back);ctx();locate().catch(()=>{})});
on('bshare',async()=>{if(!back)throw Error('Setați întâi ora de întoarcere.');await locate().catch(()=>{});if(navigator.share)await navigator.share({text:msg()}).catch(()=>{});else location.href='sms:?&body='+encodeURIComponent(msg())});
on('boff',()=>{back=0;ls.set('semnal-back',0)});
setInterval(()=>{$('#bst').textContent=back?(Date.now()>=back?'Ora de întoarcere a trecut! Anunțați persoana de încredere.':'Întoarcere la '+hm(back)):'';if(back&&Date.now()>=back&&!fired){fired=true;ctx();bell();navigator.vibrate?.([500,300,500])}},1000);

/* 2. Fișa sesiunii (tipărire / PDF) */
on('rep',()=>{const R=$('#print');R.textContent='';el('h1','Fișa sesiunii de observare',R);el('p','Generată: '+new Date().toLocaleString(window.LOCALE)+(pos?` · loc: ${pos.lat.toFixed(3)}, ${pos.lon.toFixed(3)}`:''),R);
  const pts=L.filter(r=>r.az!=null),S='http://www.w3.org/2000/svg',svg=document.createElementNS(S,'svg');svg.setAttribute('viewBox','-120 -120 240 240');svg.setAttribute('width','320');
  const add=(t,a,txt)=>{const n=document.createElementNS(S,t);for(const k in a)n.setAttribute(k,a[k]);if(txt)n.textContent=txt;svg.append(n)};
  [100,66.7,33.3].forEach(r=>add('circle',{r,fill:'none',stroke:'#999'}));[['N',0,-106],['E',110,4],['S',0,114],['V',-110,4]].forEach(([t,x,y])=>add('text',{x,y,'text-anchor':'middle','font-size':11},t));
  pts.forEach(r=>{const k=L.length-L.indexOf(r),d=100*(90-Math.max(0,r.alt))/90,x=d*Math.sin(r.az*Math.PI/180),y=-d*Math.cos(r.az*Math.PI/180);add('circle',{cx:x,cy:y,r:3,fill:'#c00'});add('text',{x:x+5,y:y+3,'font-size':9},k)});
  el('h2','Harta cerului (centru = zenit)',R);R.append(svg);el('h2','Cronologie',R);
  [...L].reverse().forEach((r,i)=>el('p',`${i+1}. ${r.t} · ${I18N.T(r.typ)} · ${I18N.T(r.ver)} · ${I18N.T(r.dir)} · ${I18N.T('martori')}: ${r.wit||'?'} ${r.pos}${r.match?' · '+I18N.T('potrivire')+': '+I18N.T(r.match):''} — ${r.txt}`,R).dataset.noi18n='');
  if(!L.length)el('p','Nicio observație. Și rezultatul negativ este un rezultat.',R);
  el('h2','Explicații verificate',R);const ch=[...document.querySelectorAll('section[data-t="Cer"] label')].filter(l=>l.firstChild.checked).map(l=>l.textContent.trim());el('p',ch.join('; ')||'Nu a fost bifată nicio explicație.',R);window.reportExtra?.(R);window.print()});

/* 3+6. Butonul ACUM și identificatorul de cer */
let att=null,compass=null;
const orient=e=>{if(e.webkitCompassHeading!=null)compass=360-e.webkitCompassHeading;else if(e.absolute&&e.alpha!=null)compass=e.alpha;else return;att=[compass,e.beta,e.gamma];attT=Date.now()};
let attT=0;
async function sensors(){if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error('Senzorii au fost refuzați.');addEventListener('deviceorientationabsolute',orient);addEventListener('deviceorientation',orient)}
const decl=()=>+$('#decl').value||0;
const raw=()=>att&&Date.now()-attT<30000?Astro.pointing(...att):null;
const calOk=c=>Date.now()-c.t<432e5&&(c.lat==null||!pos||Math.abs(c.lat-pos.lat)<1&&Math.abs(c.lon-pos.lon)<1.5);
function direction(){const p=raw();if(!p)return null;const c=ls.get('semnal-cal',null),k=c&&calOk(c)?c:{az:decl(),alt:0};return{az:Math.round(Astro.norm(p.az+k.az))%360,alt:Math.round(Math.max(-90,Math.min(90,p.alt+k.alt)))}}
window.S={raw,locate,dark:r=>Astro.sky(new Date(r.iso),r.lat,r.lon)[0].alt<-4,identify:r=>identify(r),tleAge:(d=Date.now())=>tle.length?Math.abs(d-epoch())/864e5:null,direction};
setInterval(()=>{const d=direction();$('#aim').textContent=d?`${d.az}° ${rose(d.az)} · înălțime ${d.alt}°`:'fără senzori'},300);
let tle=[],tleT=0;get('tle').then(v=>{if(v){tle=v.list;tleT=v.t;$('#tlest').textContent=`${tle.length} sateliți, descărcați ${new Date(v.t).toLocaleString(window.LOCALE)}`}}).catch(()=>{});
const epoch=()=>{const e=tle.map(t=>{const y=+t[1].slice(18,20);return Date.UTC(y<57?2000+y:1900+y,0,1)+(+t[1].slice(20,32)-1)*864e5}).filter(Number.isFinite).sort((a,b)=>a-b);return e.length?e[e.length>>1]:0};
function parseTle(s){const l=s.split(/\r?\n/).map(x=>x.trimEnd()).filter(Boolean),o=[];for(let i=0;i+2<l.length+0;i++)if(l[i+1]?.startsWith('1 ')&&l[i+2]?.startsWith('2 '))o.push([l[i].trim(),l[i+1],l[i+2]]);return o}
async function saveTle(list){if(!list.length)throw Error('Nu am găsit date TLE.');tle=[...new Map(list.map(x=>[x[1].slice(2,7),x])).values()];recs=new Map();tleT=Date.now();await put('tle',{t:tleT,list:tle});$('#tlest').textContent=tle.length+' sateliți încărcați'}
on('tledl',async()=>{$('#tlest').textContent='Se descarcă…';let all=[];for(const g of ['stations','visual','starlink']){const r=await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`);if(!r.ok)throw Error('CelesTrak indisponibil ('+r.status+'). Încercați mai târziu sau încărcați un fișier.');all.push(...parseTle(await r.text()))}await saveTle(all)});
$('#tlef').onchange=async e=>{try{await saveTle(parseTle(await e.target.files[0].text()))}catch(x){alert(x.message)}};
let recs=new Map();
function satAt(t,date,p,sunV){let r=recs.get(t[1]);if(!r)recs.set(t[1],r=satellite.twoline2satrec(t[1],t[2]));
  const pv=satellite.propagate(r,date);if(!pv.position)return null;const g=satellite.gstime(date),lk=satellite.ecfToLookAngles({latitude:p.lat*Math.PI/180,longitude:p.lon*Math.PI/180,height:.1},satellite.eciToEcf(pv.position,g));
  const v=pv.position,d=v.x*sunV[0]+v.y*sunV[1]+v.z*sunV[2],r2=v.x*v.x+v.y*v.y+v.z*v.z;
  return{name:t[0],kind:'satelit',az:Astro.norm(lk.azimuth*180/Math.PI),alt:lk.elevation*180/Math.PI,lit:d>0||Math.sqrt(r2-d*d)>6378}}
// Direcția Soarelui în sistem inerțial, din Soarele orizontal văzut la lat 0 / lon 0.
function sunVector(date){const s=Astro.sky(date,0,0)[0],D=Math.PI/180,up=Math.sin(s.alt*D),e=Math.cos(s.alt*D)*Math.sin(s.az*D),n=Math.cos(s.alt*D)*Math.cos(s.az*D),g=satellite.gstime(date);
  return[up*Math.cos(g)-e*Math.sin(g),up*Math.sin(g)+e*Math.cos(g),n]}
function identify(r){const date=new Date(r.iso),p={lat:r.lat,lon:r.lon},sv=sunVector(date);
  const all=Astro.sky(date,p.lat,p.lon),sun=all[0].alt;
  const c=all.filter(o=>o.alt>0&&(o.kind==='Soare'||o.kind==='Lună'||o.name==='Venus'||sun<-6||(o.name==='Jupiter'&&sun<0)));
  if(sun<-4&&tle.length&&Math.abs(date-epoch())<=3*864e5)for(const t of tle){const s=satAt(t,date,p,sv);if(s&&s.lit&&s.alt>10)c.push(s)}
  return c.map(o=>({...o,off:Astro.sep(o,r)})).filter(o=>o.off<=(o.kind==='satelit'?12:15)).sort((a,b)=>a.off-b.off).slice(0,12)}
function showId(r,box){box.textContent='';const m=identify(r);r.match=m.length?`${m[0].name} (${m[0].kind}, ${m[0].off.toFixed(0)}°)`:'niciuna';ls.set('semnal-log',L);draw();
  el('p',m.length?'Posibile potriviri (nu sunt confirmări):':'Nicio potrivire cu Soarele, Luna, planetele, stelele strălucitoare sau sateliții încărcați. Asta nu exclude avioane, drone, baloane sau meteori.',box);
  m.forEach(o=>el('p',`${o.name} · ${o.kind} · la ${o.off.toFixed(0)}° distanță`,box));if(!tle.length)el('p','Sateliții NU au fost verificați: descărcați datele.',box)}
let last=null,mic=null;
on('sens',sensors);
on('now',async()=>{const when=new Date(),d=direction();navigator.vibrate?.(80);
  const r={t:when.toLocaleString(window.LOCALE),iso:when.toISOString(),typ:'Marcaj ACUM',ver:'Neidentificat',dir:d?`${d.az}° ${rose(d.az)}, ${d.alt}°`:'fără direcție',wit:'',pos:'',txt:'',...(d||{})};
  L.unshift(r);ls.set('semnal-log',L);draw();last=r;$('#nowst').textContent='Marcat la '+r.t;
  try{const p=await locate();Object.assign(r,p,{pos:p.lat.toFixed(4)+' '+p.lon.toFixed(4)});ls.set('semnal-log',L);draw()}catch(e){$('#nowst').textContent+=' · '+e.message}await window.card(r)});
on('voice',async()=>{if(mic)return mic.stop();if(!last)throw Error('Apăsați întâi ACUM.');const r=last,s=await navigator.mediaDevices.getUserMedia({audio:true}),parts=[];mic=new MediaRecorder(s);
  mic.ondataavailable=e=>parts.push(e.data);mic.onstop=async()=>{s.getTracks().forEach(t=>t.stop());const b=new Blob(parts,{type:mic.mimeType});mic=null;$('#voice').textContent='Notă vocală';try{await put('v'+r.iso,await Vault.sealBlob(b));r.voice=1}catch(e){alert('Nota nu a putut fi păstrată; ascultați-o sau refaceți-o acum.')}const a=el('audio',null,$('#vplay'));a.controls=true;a.src=URL.createObjectURL(b);r.txt+=' [notă vocală]';ls.set('semnal-log',L);draw()};mic.start();$('#voice').textContent='Oprește înregistrarea'});
on('manual',async()=>{const az=+$('#maz').value,alt=+$('#mal').value;if($('#maz').value===''||$('#mal').value==='')throw Error('Completați azimutul și înălțimea.');if(!(az>=0&&az<=360&&alt>=-90&&alt<=90))throw Error('Azimut 0–360, înălțime -90–90.');const p=await locate(),w=new Date($('#mt').value||Date.now());
  const r={t:w.toLocaleString(window.LOCALE),iso:w.toISOString(),typ:'Introdus manual',ver:'Neidentificat',dir:`${az}°, ${alt}°`,wit:'',pos:p.lat.toFixed(4)+' '+p.lon.toFixed(4),txt:'',az,alt,...p};L.unshift(r);last=r;ls.set('semnal-log',L);draw();await window.card(r)});

/* 4. Planificator */
on('plan',async()=>{const p=await locate(),box=$('#planres');box.textContent='Se calculează…';let cloud={};
  try{const j=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(1)}&longitude=${p.lon.toFixed(1)}&hourly=cloud_cover&forecast_days=2&timeformat=unixtime`,{signal:AbortSignal.timeout(8000)})).json();j.hourly.time.forEach((t,i)=>cloud[t]=j.hourly.cloud_cover[i])}catch(e){}
  const iss=tle.find(t=>/^ISS \(ZARYA\)/.test(t[0])),rows=[];let h=Math.ceil(Date.now()/36e5)*36e5;
  for(let k=0;k<24;k++,h+=36e5){const d=new Date(h),s=Astro.sky(d,p.lat,p.lon),sun=s[0].alt;if(sun>-6)continue;const moon=s[1].alt,c=cloud[h/1000];
    let pass=null;if(iss)for(let m=0;m<60;m++){const t=new Date(h+m*6e4),x=satAt(iss,t,p,sunVector(t));if(x&&x.lit&&x.alt>20){pass=t;break}}
    rows.push({d,c,moon,pass,score:100-(c??50)-(moon>0?15:0)-(sun>-12?15:0)+(pass?10:0),pl:s.filter(o=>o.kind==='planetă'&&o.alt>10).map(o=>o.name)})}
  box.textContent='';if(!rows.length)return el('p','Nu este întuneric în următoarele 24 de ore.',box);
  const best=rows.reduce((a,b)=>b.score>a.score?b:a);el('h3','Cea mai bună oră: '+hm(best.d),box);
  rows.forEach(r=>el('p',`${hm(r.d)} · nori ${r.c??'?'}% · Luna ${r.moon>0?'sus':'apusă'}${r.pass?' · ISS '+hm(r.pass):''}${r.pl.length?' · '+r.pl.join(', '):''}`,box));
  if(!Object.keys(cloud).length)el('p','Fără prognoză de nori (fără internet sau sursa nu răspunde).',box)});

/* 7. Cameră de veghe */
let cam=null;
on('cam',async()=>{if(cam)return cam();const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280}},audio:false}),v=$('#vid');v.srcObject=s;v.hidden=false;await v.play();
  const c=document.createElement('canvas');c.width=160;c.height=90;const g=c.getContext('2d',{willReadFrequently:true});let prev,rec,parts,start=0,move=0,keep=false,n=0;
  const roll=()=>{parts=[];keep=false;const mine=parts;rec=new MediaRecorder(s);rec.ondataavailable=e=>mine.push(e.data);rec.onstop=()=>{if(!rec_keep.has(mine))return;const b=new Blob(mine,{type:mine[0]?.type}),name=`semnal-${new Date().toISOString().replace(/[:.]/g,'-')}.${b.type.includes('mp4')?'mp4':'webm'}`;if($('#clips').children.length>=20){URL.revokeObjectURL($('#clips a').href);$('#clips').firstChild.remove()}const a=el('a','Salvează clipul '+ ++n+' ('+hm(Date.now())+')',el('p',null,$('#clips')));a.href=URL.createObjectURL(b);a.download=name};rec.start(1000);start=Date.now()};
  const rec_keep=new WeakSet(),end=()=>{if(keep)rec_keep.add(parts);rec.stop()};roll();
  const T=setInterval(()=>{g.drawImage(v,0,0,160,90);const d=g.getImageData(0,0,160,90).data,y=new Uint8Array(14400);let hit=0,mean=0;for(let i=0;i<14400;i++){y[i]=(d[i*4]+d[i*4+1]*2+d[i*4+2])>>2;mean+=y[i]}mean/=14400;
    if(prev)for(let i=0;i<14400;i++)if(Math.abs(y[i]-prev[i])>+$('#sens2').value)hit++;prev=y;const now=Date.now();
    if(hit>=2&&hit<3000){move=now;keep=true}$('#camst').textContent=(keep?'● MIȘCARE':'veghez')+` · pixeli schimbați: ${hit} · clipuri: ${n}`;
    if(keep?(now-move>4000||now-start>60000):now-start>5000){end();roll()}},200);
  let lock;const awake=()=>{if(document.visibilityState==='visible')navigator.wakeLock?.request('screen').then(l=>lock=l).catch(()=>{})};awake();document.addEventListener('visibilitychange',awake);
  cam=()=>{clearInterval(T);end();s.getTracks().forEach(t=>t.stop());v.hidden=true;lock?.release();document.removeEventListener('visibilitychange',awake);cam=null;$('#cam').textContent='Pornește veghea';$('#camst').textContent='oprit'};$('#cam').textContent='Oprește veghea'});

/* 5+8. Jurnal orb și triangulație */
let code=ls.get('semnal-room','');
const need=()=>{if(!ls.get('semnal-tok',null)||!window.SEMNAL_SERVER)throw Error('Creați întâi un profil în fila Rețea (aplicația trebuie deschisă de pe server).')};
async function room(){if(!code)return;const r=await api('room?code='+code),box=$('#room');box.textContent='';el('h3','Cod sesiune: '+code,box);
  el('p',r.members.map(m=>m.nick+(m.ready?' ✓':' …')).join(' · '),box).dataset.noi18n='';el('p',r.revealed?'Notele sunt dezvăluite.':`Notele celorlalți sunt ascunse. Ale mele: ${r.entries.length}`,box);
  if(!r.revealed)return;const E=r.entries;E.forEach(e=>el('p',`${new Date(e.at).toLocaleTimeString(window.LOCALE)} · ${e.nick} · ${e.az}° ${I18N.T(rose(e.az))}, ${e.alt}° — ${e.note}`,box).dataset.noi18n='');
  el('h3','Concordanță (la mai puțin de 15 s)',box);let any=0;
  for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const a=E[i],b=E[j];if(a.nick===b.nick||Math.abs(a.at-b.at)>15000)continue;any++;const t=Astro.triangulate(a,b);
    el('p',`${a.nick} + ${b.nick}: diferență de direcție ${Astro.sep(a,b).toFixed(0)}°. `+(t.ok?`Estimare orientativă: înălțime ~${Math.round(t.height/10)*10} m, la ~${Math.round(t.dist/10)*10} m de ${a.nick} (abatere ${Math.round(t.gap)} m, bază ${Math.round(t.base)} m).`:'Fără triangulație: '+t.why+'.'),box)}
  if(!any)el('p','Nicio observație simultană de la doi membri.',box)}
const enter=async c=>{code=c;ls.set('semnal-room',c);await room()};
on('rnew',async()=>{need();if(!$('#rcons').checked)throw Error('Bifați acordul pentru locația exactă.');await enter((await api('room',{})).code)});
on('rjoin',async()=>{need();if(!$('#rcons').checked)throw Error('Bifați acordul pentru locația exactă.');const c=$('#rcode').value.trim().toUpperCase();await api('room/join',{code:c});await enter(c)});
on('rsend',async()=>{need();const r=L.find(x=>!x.from&&x.az!=null&&x.lat!=null);if(!r)throw Error('Nu există observație proprie cu direcție și locație.');if(Date.now()-Date.parse(r.iso)>36e5&&!confirm('Observația este de la '+r.t+'. O trimiteți?'))return;if(!$('#rcons').checked)throw Error('Bifați acordul pentru locația exactă.');await api('room/entry',{code,at:Date.parse(r.iso),az:r.az,alt:r.alt,lat:r.lat,lon:r.lon,note:($('#rnote').value.trim()||r.txt.trim()||r.typ).slice(0,300)});$('#rnote').value='';await room()});
on('rready',async()=>{need();await api('room/ready',{code});await room()});
on('rrev',async()=>{need();if(confirm('Dezvăluiți acum, pentru toți? Nu se mai pot adăuga note.')){await api('room/reveal',{code});await room()}});
on('rref',async()=>{need();await room()});
on('rleave',async()=>{need();if(!code||!confirm('Părăsiți sesiunea? Notele dumneavoastră se șterg (organizatorul șterge toată sesiunea).'))return;await api('room/leave',{code});code='';ls.set('semnal-room','');$('#room').textContent='Nicio sesiune.'});
})();
