
// Astronomie de precizie redusă + geometrie. Fără dependențe.
const Astro=(()=>{
const D=Math.PI/180,sin=x=>Math.sin(x*D),cos=x=>Math.cos(x*D),norm=x=>(x%360+360)%360;
// Elemente kepleriene aproximative JPL (1800-2050): a,e,I,L,ϖ,Ω și variațiile pe secol.
const EL={Mercur:[.38709927,.20563593,7.00497902,252.2503235,77.45779628,48.33076593,.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081],
Venus:[.72333566,.00677672,3.39467605,181.9790995,131.60246718,76.67984255,.0000039,-.00004107,-.0007889,58517.81538729,.00268329,-.27769418],
Pamant:[1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0,.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0],
Marte:[1.52371034,.0933941,1.84969142,-4.55343205,-23.94362959,49.55953891,.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343],
Jupiter:[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106],
Saturn:[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-.0012506,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794]};
const STARS={Sirius:[101.287,-16.716],Arcturus:[213.915,19.182],Vega:[279.234,38.784],Capella:[79.172,45.998],Rigel:[78.634,-8.202],Procyon:[114.825,5.225],Betelgeuse:[88.793,7.407],Altair:[297.696,8.868],Aldebaran:[68.98,16.509],Antares:[247.352,-26.432],Spica:[201.298,-11.161],Pollux:[116.329,28.026],Deneb:[310.358,45.28],Regulus:[152.093,11.967],Fomalhaut:[344.413,-29.622],Polaris:[37.955,89.264]};
const jd=d=>d/864e5+2440587.5;
function helio(n,T){const p=EL[n],v=i=>p[i]+p[i+6]*T,a=v(0),e=v(1),I=v(2),L=v(3),w=v(4),O=v(5);
  const M=norm(L-w)*D;let E=M;for(let k=0;k<8;k++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const x=a*(Math.cos(E)-e),y=a*Math.sqrt(1-e*e)*Math.sin(E),o=w-O;
  return[(cos(o)*cos(O)-sin(o)*sin(O)*cos(I))*x+(-sin(o)*cos(O)-cos(o)*sin(O)*cos(I))*y,
         (cos(o)*sin(O)+sin(o)*cos(O)*cos(I))*x+(-sin(o)*sin(O)+cos(o)*cos(O)*cos(I))*y,
         sin(o)*sin(I)*x+cos(o)*sin(I)*y];}
const equ=([x,y,z])=>{const e=23.43928,yq=cos(e)*y-sin(e)*z,zq=sin(e)*y+cos(e)*z;return[norm(Math.atan2(yq,x)/D),Math.atan2(zq,Math.hypot(x,yq))/D]};
// Coordonatele planetelor sunt J2000; se adaugă precesia aproximativă.
const precess=([ra,dec],T)=>[norm(ra+(3.075+1.336*sin(ra)*Math.tan(dec*D))*T*100/240),dec+20.04*cos(ra)*T*100/3600];
function horiz(ra,dec,date,lat,lon){const d=jd(date)-2451545,H=norm(280.46061837+360.98564736629*d+lon-ra);
  const alt=Math.asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(H))/D;
  const az=norm(Math.atan2(-cos(dec)*sin(H),sin(dec)*cos(lat)-cos(dec)*cos(H)*sin(lat))/D);
  return{az,alt};}
function moonEq(date){const d=jd(date)-2451545,L=218.316+13.176396*d,M=134.963+13.064993*d,F=93.272+13.22935*d,El=297.85+12.190749*d;
  const l=L+6.289*sin(M)+1.274*sin(2*El-M)+.658*sin(2*El)-.186*sin(357.529+.98560028*d),b=5.128*sin(F)+.281*sin(M+F)+.278*sin(M-F);
  return equ([cos(b)*cos(l),cos(b)*sin(l),sin(b)]);}
function sky(date,lat,lon){const T=(jd(date)-2451545)/36525,E=helio('Pamant',T),out=[];
  const add=(name,kind,eq)=>out.push({name,kind,...horiz(eq[0],eq[1],date,lat,lon)});
  add('Soare','Soare',precess(equ(E.map(v=>-v)),T));
  const m=horiz(...moonEq(date),date,lat,lon);m.alt-=.95*cos(m.alt);out.push({name:'Luna',kind:'Lună',...m});
  for(const n in EL)if(n!=='Pamant')add(n,'planetă',precess(equ(helio(n,T).map((v,i)=>v-E[i])),T));
  for(const n in STARS)add(n,'stea',precess(STARS[n],T));
  return out;}
const sep=(a,b)=>Math.acos(Math.min(1,Math.max(-1,sin(a.alt)*sin(b.alt)+cos(a.alt)*cos(b.alt)*cos(a.az-b.az))))/D;
// Direcția camerei din spate (axa -Z a telefonului) din unghiurile de orientare.
function pointing(alpha,beta,gamma){const a=alpha,b=beta,g=gamma;
  const x=-(cos(a)*sin(g)+sin(a)*sin(b)*cos(g)),y=-(sin(a)*sin(g)-cos(a)*sin(b)*cos(g)),z=-cos(b)*cos(g);
  return{az:norm(Math.atan2(x,y)/D),alt:Math.asin(Math.max(-1,Math.min(1,z)))/D};}
// Intersecția aproximativă a două direcții. o={lat,lon,az,alt}
function triangulate(p,q){const k=111320,w=[(q.lon-p.lon)*k*cos(p.lat),(q.lat-p.lat)*k,0];
  const u=o=>[cos(o.alt)*sin(o.az),cos(o.alt)*cos(o.az),sin(o.alt)],a=u(p),b=u(q),dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
  const base=Math.hypot(...w),c=dot(a,b),den=1-c*c,ang=Math.acos(Math.min(1,Math.abs(c)))/D;
  if(base<100)return{ok:false,why:'observatorii sunt la sub 100 m'};
  if(ang<5)return{ok:false,why:'direcțiile sunt aproape paralele (obiect prea departe)'};
  const s=(dot(a,w)-c*dot(b,w))/den,t=(c*dot(a,w)-dot(b,w))/den;
  if(s<=0||t<=0)return{ok:false,why:'direcțiile nu se întâlnesc'};
  const P=a.map(v=>v*s),Q=b.map((v,i)=>w[i]+v*t),gap=Math.hypot(P[0]-Q[0],P[1]-Q[1],P[2]-Q[2]),h=(P[2]+Q[2])/2;
  if(gap>.25*Math.min(s,t))return{ok:false,why:'direcțiile nu se potrivesc (alt obiect sau busolă greșită)'};
  return{ok:true,height:h,dist:s,gap,base};}
return{sky,sep,pointing,triangulate,norm};
})();
if(typeof module!=='undefined')module.exports=Astro;

