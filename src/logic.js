
// Logică pură (testată în Node).
const Logic=(()=>{
const R=Math.PI/180,norm=x=>(x%360+360)%360,wrap=x=>norm(x+180)-180;
const calibrate=(truth,measured)=>({az:wrap(truth.az-measured.az),alt:truth.alt-measured.alt});
const sectors=(names,rot=0)=>names.map((n,i)=>{const w=360/names.length,a=norm((i+rot)*w);return{name:n,from:Math.round(a),to:Math.round(norm(a+w))}});
// Azimut/înălțime pentru un avion, cu curbura Pământului.
function aircraft(obs,a){const E=6371000,dy=(a.lat-obs.lat)*R*E,dx=wrap(a.lon-obs.lon)*R*E*Math.cos(obs.lat*R),d=Math.hypot(dx,dy);
  return{az:norm(Math.atan2(dx,dy)/R),alt:Math.atan2(a.alt-d*d/(2*E),d)/R,dist:Math.hypot(d,a.alt)}}
// pts: [{t (s), x, y (pixeli), v (luminozitate)}]
function classify(pts,width,fov){
  if(pts.length<8)return{label:'Date insuficiente',why:'obiectul a fost urmărit în prea puține cadre'};
  const f=pts[0],l=pts[pts.length-1],dur=l.t-f.t,dx=l.x-f.x,dy=l.y-f.y,len=Math.hypot(dx,dy);
  let path=0,dev=0;for(let i=1;i<pts.length;i++){const p=pts[i];path+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);
    dev+=len?((p.x-f.x)*dy-(p.y-f.y)*dx)**2/len**2:(p.x-f.x)**2+(p.y-f.y)**2}
  dev=Math.sqrt(dev/pts.length);const speed=dur?len/width*fov/dur:0,straight=path?len/path:0;
  const mean=pts.reduce((s,p)=>s+p.v,0)/pts.length;let flips=0,hi=true;
  for(const p of pts){const n=p.v>mean*1.2?true:p.v<mean*.8?false:hi;if(n!==hi)flips++;hi=n}
  const blink=dur?flips/2/dur:0,info={speed,straight,blink,dev,dur};
  let label,why;
  if(blink>=.5&&blink<=4&&straight>.8&&len>=width*.02){label='Seamănă cu un avion';why='clipire regulată și traiectorie dreaptă'}
  else if(len<width*.02&&!(blink>=.5)){label='Aproape nemișcat: stea, planetă sau obiect staționar';why='deplasare foarte mică'}
  else if(speed>10&&dur<2){label='Seamănă cu un meteor sau o insectă apropiată';why='foarte rapid și scurt'}
  else if(straight>.95&&speed>=.1&&speed<=2){label='Seamănă cu un satelit sau un avion îndepărtat';why='lin, drept, viteză unghiulară mică'}
  else if(straight<.7){label='Traiectorie neregulată: insectă, pasăre, balon, dronă sau tremurul camerei';why='direcția se schimbă mult'}
  else{label='Neconcludent';why='nu se potrivește clar cu un tipar'}
  return{label,why,...info}}
const KEYS=['iso','az','alt','lat','lon','typ','txt'];
function pack(name,rows,max=600){const s=JSON.stringify({n:name,r:rows.map(r=>KEYS.map(k=>k==='txt'?String(r[k]||'').slice(0,120):r[k]))}),id=Math.random().toString(36).slice(2,6),parts=[];for(let i=0;i<s.length;){let j=Math.min(s.length,i+max);if(j<s.length&&/[\uD800-\uDBFF]/.test(s[j-1]))j--;parts.push(s.slice(i,j));i=j}const n=parts.length||1;
  return parts.map((x,i)=>`S5|${id}|${i+1}|${n}|${x}`)}
function collector(){const sets=Object.create(null);return str=>{const m=/^S5\|(\w+)\|(\d+)\|(\d+)\|([\s\S]*)$/.exec(str);if(!m||+m[3]>50||+m[2]<1||+m[2]>+m[3])return null;
  const s=sets[m[1]]??={n:+m[3],p:{}};s.p[m[2]]=m[4];const have=Object.keys(s.p).length;if(have<s.n)return{have,need:s.n};
  const o=JSON.parse(Array.from({length:s.n},(_,i)=>s.p[i+1]).join(''));
  const rows=o.r.map(a=>Object.fromEntries(KEYS.map((k,i)=>[k,a[i]]))).filter(r=>!isNaN(Date.parse(r.iso))&&[r.az,r.alt,r.lat,r.lon].every(Number.isFinite)&&r.az>=0&&r.az<=360&&Math.abs(r.alt)<=90&&Math.abs(r.lat)<=90&&Math.abs(r.lon)<=180).slice(0,10).map(r=>({...r,iso:new Date(r.iso).toISOString(),typ:String(r.typ||'').slice(0,40),txt:String(r.txt||'').slice(0,120)}));
  return{have,need:s.n,name:String(o.n).slice(0,24),rows}}}
// Un singur răspuns, plus ce s-a verificat și ce nu. sat/planes: 'ok' | alt motiv.
function verdict({direction,sky=[],planes=[],sat,air}){
  const done=[],missing=[];if(!direction)return{level:'none',title:'Neidentificat: nu am direcția',done,missing:['direcția telefonului (senzori)','planete și stele','sateliți','avioane']};
  done.push('obiectele cerești vizibile la acea oră (Soare, Lună, planete, stele)');
  if(sat==='ok')done.push('sateliți');else missing.push('sateliți ('+sat+')');
  if(air==='ok')done.push('avioane cu transponder');else missing.push('avioane ('+air+')');
  const c=[...sky.map(o=>({...o,max:o.kind==='satelit'?8:10})),...planes.map(o=>({...o,kind:'avion',max:10}))].sort((a,b)=>a.off/a.max-b.off/b.max)[0];
  const crowd=c?.kind==='satelit'&&sky.filter(o=>o.kind==='satelit'&&o.off<=8).length>3;
  if(c&&c.off<=c.max&&!crowd)return{level:'likely',title:`Probabil ${c.kind} ${c.name}`,off:c.off,done,missing};
  if(c&&c.off<=15)return{level:'maybe',title:`Posibil ${c.kind} ${c.name}`,off:c.off,done,missing};
  return{level:'unknown',title:missing.length?'Neidentificat încă (verificare incompletă)':'Neidentificat încă',done,missing};}
return{verdict,calibrate,sectors,aircraft,classify,pack,collector,wrap,norm};
})();
if(typeof module!=='undefined')module.exports=Logic;

