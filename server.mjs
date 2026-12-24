import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const db=new DatabaseSync(process.env.DB||'semnal.db');
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS u(id INTEGER PRIMARY KEY AUTOINCREMENT,nick TEXT UNIQUE COLLATE NOCASE,h TEXT UNIQUE,lat REAL,lon REAL,seen INTEGER);
CREATE TABLE IF NOT EXISTS e(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES u ON DELETE CASCADE,title TEXT,at INTEGER,place TEXT,lat REAL,lon REAL);
CREATE TABLE IF NOT EXISTS j(e INTEGER REFERENCES e ON DELETE CASCADE,u INTEGER REFERENCES u ON DELETE CASCADE,PRIMARY KEY(e,u));
CREATE TABLE IF NOT EXISTS m(id INTEGER PRIMARY KEY,a INTEGER REFERENCES u ON DELETE CASCADE,b INTEGER REFERENCES u ON DELETE CASCADE,t INTEGER,body TEXT);
CREATE TABLE IF NOT EXISTS blk(a INTEGER REFERENCES u ON DELETE CASCADE,b INTEGER REFERENCES u ON DELETE CASCADE,PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS room(code TEXT PRIMARY KEY,owner INTEGER REFERENCES u ON DELETE CASCADE,t INTEGER,revealed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS rm(code TEXT REFERENCES room ON DELETE CASCADE,u INTEGER REFERENCES u ON DELETE CASCADE,ready INTEGER DEFAULT 0,PRIMARY KEY(code,u));
CREATE TABLE IF NOT EXISTS re(id INTEGER PRIMARY KEY,code TEXT REFERENCES room ON DELETE CASCADE,u INTEGER REFERENCES u ON DELETE CASCADE,at INTEGER,az REAL,alt REAL,lat REAL,lon REAL,note TEXT);
CREATE TABLE IF NOT EXISTS arc(day TEXT,hour INTEGER,typ TEXT,ver TEXT);
CREATE TABLE IF NOT EXISTS rep(id INTEGER PRIMARY KEY,a INTEGER,b INTEGER,nick TEXT,why TEXT,t INTEGER);`);
db.exec('CREATE TABLE IF NOT EXISTS ban(nk TEXT PRIMARY KEY)');
if(!db.prepare('PRAGMA table_info(u)').all().some(c=>c.name==='k'))db.exec('ALTER TABLE u ADD COLUMN k TEXT');
const nkey=v=>v.normalize('NFKC').toLocaleLowerCase('ro');
if(!db.prepare('PRAGMA table_info(u)').all().some(c=>c.name==='nk'))db.exec('ALTER TABLE u ADD COLUMN nk TEXT');
for(const r of db.prepare('SELECT id,nick FROM u WHERE nk IS NULL').all())db.prepare('UPDATE u SET nk=? WHERE id=?').run(nkey(r.nick),r.id);
db.exec('CREATE INDEX IF NOT EXISTS u_nk ON u(nk)');

const DAY=864e5, files={'/':['index.html','text/html'],'/manifest.webmanifest':['manifest.webmanifest','application/manifest+json'],'/sw.js':['sw.js','text/javascript'],'/icon.svg':['icon.svg','image/svg+xml']};
const hash=s=>createHash('sha256').update(s).digest('hex');
const q=(s,...a)=>db.prepare(s).all(...a), run=(s,...a)=>db.prepare(s).run(...a);
const fail=(c,m)=>{throw Object.assign(new Error(m),{code:c})};
const text=(v,max)=>{if(typeof v!=='string')fail(400,'Text lipsă sau prea lung');v=v.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').trim();if(!v||v.length>max)fail(400,'Text lipsă sau prea lung');return v};
// Coordonatele se rotunjesc la 0,1° (aprox. 11 km) înainte de stocare.
const coord=(v,max)=>{if(typeof v!=='number'||!(Math.abs(v)<=max))fail(400,'Coordonate invalide');return Math.round(v*10)/10};
const km=(a,b)=>{const r=Math.PI/180,x=(b.lon-a.lon)*r*Math.cos((a.lat+b.lat)*r/2),y=(b.lat-a.lat)*r;return Math.round(Math.hypot(x,y)*6371)};
const blocked='NOT EXISTS(SELECT 1 FROM blk WHERE (a=?1 AND b=u.id) OR (b=?1 AND a=u.id))';

const hits=new Map();setInterval(()=>hits.clear(),60000).unref();
const limit=(k,n)=>{const c=(hits.get(k)||0)+1;hits.set(k,c);if(c>n)fail(429,'Prea multe cereri, așteptați un minut')};
const purge=()=>{run('DELETE FROM room WHERE t<?',Date.now()-7*DAY);run('DELETE FROM m WHERE t<?',Date.now()-90*DAY);run('DELETE FROM e WHERE at<?',Date.now()-DAY);run('DELETE FROM u WHERE seen<?',Date.now()-365*DAY);run('DELETE FROM rep WHERE t<?',Date.now()-180*DAY)};
purge();setInterval(purge,DAY/4).unref();

function api(method,path,p,b,me){
  const route=method+' '+path;
  if(route==='POST /api/register'){
    if(b.adult!==true||b.consent!==true)fail(400,'Sunt necesare vârsta de 18+ și acordul');
    const nick=text(b.nick,24);if(!/^[\p{L}\p{N} _.-]{2,24}$/u.test(nick))fail(400,'Pseudonim: 2-24 litere, cifre, spațiu, _ . -');
    const lat=coord(b.lat,90),lon=coord(b.lon,180),token=randomBytes(24).toString('hex');
    if(q('SELECT 1 FROM u WHERE nk=?',nkey(nick)).length)fail(409,'Pseudonim ocupat');
    if(q('SELECT 1 FROM ban WHERE nk=?',nkey(nick)).length)fail(403,'Pseudonim interzis de moderator');
    run('INSERT INTO u(nick,h,lat,lon,seen,nk) VALUES(?,?,?,?,?,?)',nick,hash(token),lat,lon,Date.now(),nkey(nick));
    return {token};
  }
  if(route==='GET /api/archive')return {license:'CC0-1.0',total:q('SELECT count(*) n FROM arc')[0].n,
    byVerdict:q('SELECT ver,count(*) n FROM arc GROUP BY ver'),byType:q('SELECT typ,count(*) n FROM arc GROUP BY typ')};
  if(!me)fail(401,'Profil inexistent');
  if(route==='POST /api/archive'){
    limit('a'+me.id,3);const T=['Lumină punctiformă','Flash','Obiect cu formă','Sunet','Experiență personală','Marcaj ACUM','Introdus manual'],V=['Neidentificat','Probabil explicabil','Explicat'];
    const ok=x=>x&&/^\d{4}-\d\d-\d\d$/.test(x.day)&&Number.isInteger(x.hour)&&x.hour>=0&&x.hour<24&&Date.parse(x.day+'T00:00:00Z')<=Date.now()+DAY&&new Date(x.day+'T00:00:00Z').toJSON()?.startsWith(x.day)&&T.includes(x.typ)&&V.includes(x.ver);
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>50||!b.items.every(ok))fail(400,'Date invalide');
    for(const x of b.items)run('INSERT INTO arc VALUES(?,?,?,?)',x.day,x.hour,x.typ,x.ver);return {};
  }
  const id=me.id, other=v=>{const o=q(`SELECT * FROM u WHERE id=?2 AND id<>?1 AND ${blocked}`,id,Number(v))[0];if(!o)fail(404,'Utilizator indisponibil');return o};
  switch(route){
    case 'GET /api/me': return {id,nick:me.nick};
    case 'DELETE /api/me': run('DELETE FROM u WHERE id=?',id);return {};
    case 'GET /api/near':{
      const days=[7,30,90].includes(+p.get('days'))?+p.get('days'):30, r=Math.min(+p.get('km')||100,2000);
      return q(`SELECT id,nick,lat,lon,seen FROM u WHERE id<>?1 AND seen>?2 AND ${blocked}`,id,Date.now()-days*DAY)
        .map(u=>({id:u.id,nick:u.nick,km:km(me,u),days:Math.floor((Date.now()-u.seen)/DAY)})).filter(u=>u.km<=r).sort((a,b)=>a.km-b.km).slice(0,100);
    }
    case 'GET /api/events':
      return q(`SELECT e.*,u.nick,(SELECT count(*) FROM j WHERE j.e=e.id) n,EXISTS(SELECT 1 FROM j WHERE j.e=e.id AND j.u=?1) mine FROM e JOIN u ON u.id=e.owner WHERE ${blocked} AND e.at>?2 ORDER BY at LIMIT 500`,id,Date.now()-DAY)
        .map(e=>({id:e.id,title:e.title,at:e.at,place:e.place,nick:e.nick,n:e.n,mine:!!e.mine,own:e.owner===id,km:km(me,e)})).filter(e=>e.km<=Math.min(+p.get('km')||100,2000));
    case 'POST /api/events':{
      limit('e'+id,5);const at=Number(b.at);if(!(at>Date.now()&&at<Date.now()+365*DAY))fail(400,'Dată invalidă');
      run('INSERT INTO e(owner,title,at,place,lat,lon) VALUES(?,?,?,?,?,?)',id,text(b.title,80),at,text(b.place,120),me.lat,me.lon);return {};
    }
    case 'POST /api/join':{
      if(!q(`SELECT 1 FROM e JOIN u ON u.id=e.owner WHERE e.id=?2 AND ${blocked}`,id,Number(b.id)).length)fail(404,'Întâlnire indisponibilă');
      run(b.leave?'DELETE FROM j WHERE e=? AND u=?':'INSERT OR IGNORE INTO j VALUES(?,?)',Number(b.id),id);return {};
    }
    case 'POST /api/cancel': run('DELETE FROM e WHERE id=? AND owner=?',Number(b.id),id);return {};
    case 'GET /api/inbox':
      return q(`SELECT u.id,u.nick,max(m.t) t FROM m JOIN u ON u.id=CASE WHEN m.a=?1 THEN m.b ELSE m.a END WHERE (m.a=?1 OR m.b=?1) AND ${blocked} GROUP BY u.id ORDER BY t DESC`,id);
    case 'GET /api/messages':{
      const o=other(p.get('with')).id;
      return q('SELECT * FROM (SELECT id,a,t,body FROM m WHERE (a=?1 AND b=?2) OR (a=?2 AND b=?1) ORDER BY id DESC LIMIT 100) ORDER BY id',id,o).map(m=>({mine:m.a===id,t:m.t,body:m.body}));
    }
    case 'POST /api/messages': {limit('m'+id,20);const to=other(b.to).id,body=b.body;if(typeof body!=='string'||body.length>6000||!/^e1:[A-Za-z0-9+/]{38,}={0,2}$/.test(body))fail(400,'Mesajul trebuie criptat pe dispozitiv');
      if(!q('SELECT 1 FROM m WHERE (a=?1 AND b=?2) OR (a=?2 AND b=?1) LIMIT 1',id,to).length&&q('SELECT count(DISTINCT b) n FROM m WHERE a=? AND t>?',id,Date.now()-DAY)[0].n>=10)fail(429,'Prea multe conversații noi azi');
      run('INSERT INTO m(a,b,t,body) VALUES(?,?,?,?)',id,to,Date.now(),body);return {};}
    case 'POST /api/key':{if(typeof b.k!=='string'||!/^[A-Za-z0-9+/]{87}=$/.test(b.k))fail(400,'Cheie invalidă');run('UPDATE u SET k=? WHERE id=?',b.k,id);return {id};}
    case 'GET /api/key':return {k:other(p.get('with')).k};
    case 'GET /api/blocked':return q('SELECT u.id,u.nick FROM blk JOIN u ON u.id=blk.b WHERE blk.a=?',id);
    case 'POST /api/unblock':run('DELETE FROM blk WHERE a=? AND b=?',id,Number(b.id));return {};
    case 'POST /api/block':{const o=other(b.id);if(b.why){limit('r'+id,5);const why=text(b.why,300),ev=(Array.isArray(b.evidence)?b.evidence:[]).slice(0,5).filter(x=>typeof x==='string').map(x=>x.slice(0,200)).join(' | ');run('INSERT INTO rep(a,b,nick,why,t) VALUES(?,?,?,?,?)',id,o.id,o.nick,ev?why+' [mesaje trimise de reclamant, neverificabile: '+ev+']':why,Date.now())}run('INSERT OR IGNORE INTO blk VALUES(?,?)',id,o.id);return {};}
  }
  if(path.startsWith('/api/room')){
    const code=String((method==='GET'?p.get('code'):b.code)||'');
    if(route==='POST /api/room'){limit('s'+id,5);const c=randomBytes(6).toString('base64url').replace(/[-_]/g,'X').toUpperCase();run('INSERT INTO room(code,owner,t) VALUES(?,?,?)',c,id,Date.now());run('INSERT INTO rm(code,u) VALUES(?,?)',c,id);return {code:c};}
    if(route==='POST /api/room/join')limit('j'+id,10);
    const R=q('SELECT * FROM room WHERE code=?',code)[0],mine=R&&q('SELECT * FROM rm WHERE code=? AND u=?',code,id)[0];
    const none=()=>fail(404,'Sesiune inexistentă');if(!R)none();
    if(route==='POST /api/room/join'){
      if(mine)return {};
      if(q('SELECT 1 FROM rm JOIN blk ON (blk.a=rm.u AND blk.b=?2) OR (blk.b=rm.u AND blk.a=?2) WHERE rm.code=?1',code,id).length)none();
      if(R.revealed)fail(409,'Sesiunea a fost deja dezvăluită');
      if(q('SELECT count(*) n FROM rm WHERE code=?',code)[0].n>=30)fail(409,'Sesiune plină');
      run('INSERT INTO rm(code,u) VALUES(?,?)',code,id);return {};
    }
    if(!mine)none();
    const reveal=()=>run('UPDATE room SET revealed=1 WHERE code=?',code);
    if(route==='GET /api/room')return {revealed:!!R.revealed,owner:R.owner===id,
      members:q(`SELECT u.nick,rm.ready FROM rm JOIN u ON u.id=rm.u WHERE code=?2 AND ${blocked}`,id,code),
      entries:q(`SELECT u.nick,re.at,re.az,re.alt,re.lat,re.lon,re.note FROM re JOIN u ON u.id=re.u WHERE code=?2 AND (?3 OR re.u=?1) AND ${blocked} ORDER BY at`,id,code,R.revealed)};
    if(route==='POST /api/room/leave'){if(R.owner===id)run('DELETE FROM room WHERE code=?',code);else{run('DELETE FROM re WHERE code=? AND u=?',code,id);run('DELETE FROM rm WHERE code=? AND u=?',code,id)}return {};}
    if(route==='POST /api/room/entry'){
      if(R.revealed||mine.ready)fail(409,'Nu se mai pot adăuga note');limit('n'+id,20);
      const num=(v,a,z)=>{if(typeof v!=='number'||!(v>=a&&v<=z))fail(400,'Valoare invalidă');return v};
      if(q('SELECT count(*) n FROM re WHERE code=? AND u=?',code,id)[0].n>=100)fail(409,'Prea multe note');
      run('INSERT INTO re(code,u,at,az,alt,lat,lon,note) VALUES(?,?,?,?,?,?,?,?)',code,id,num(b.at,0,4e12),num(b.az,0,360),num(b.alt,-90,90),num(b.lat,-90,90),num(b.lon,-180,180),text(b.note,300));return {};
    }
    if(route==='POST /api/room/ready'){run('UPDATE rm SET ready=1 WHERE code=? AND u=?',code,id);
      const x=q('SELECT count(*) n,sum(ready) r FROM rm WHERE code=?',code)[0];if(x.n>1&&x.n===x.r)reveal();return {};}
    if(route==='POST /api/room/reveal'){if(R.owner!==id)fail(403,'Doar organizatorul');reveal();return {};}
  }
  fail(404,'Inexistent');
}

// Proxy pentru trafic aerian (adsb.lol, ODbL), cu memorare 10 s.
const cache=new Map();
async function planes(lat,lon,ip){
  limit('p'+ip,20);limit('planes-total',120);const la=Number(lat),lo=Number(lon);
  if(lat===null||lon===null||!(Math.abs(la)<=90&&Math.abs(lo)<=180))fail(400,'Coordonate invalide');
  const key=la.toFixed(1)+','+lo.toFixed(1),hit=cache.get(key);if(hit&&Date.now()-hit.t<10000)return hit.v;
  let j;try{const r=await fetch(`${process.env.ADSB||'https://api.adsb.lol'}/v2/lat/${la.toFixed(1)}/lon/${lo.toFixed(1)}/dist/60`,{signal:AbortSignal.timeout(6000)});if(!r.ok)throw 0;j=await r.json()}catch{fail(502,'Sursa de trafic aerian nu răspunde')}
  const v={ac:(j.ac||[]).filter(a=>!(a.seen_pos>30)&&Number.isFinite(a.lat)&&Number.isFinite(a.lon)&&Number.isFinite(a.alt_geom??a.alt_baro))
    .map(a=>({name:String(a.flight||a.r||a.hex).trim(),lat:a.lat,lon:a.lon,alt:(a.alt_geom??a.alt_baro)*.3048}))};
  if(cache.size>500)cache.clear();cache.set(key,{t:Date.now(),v});return v;
}

http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Permissions-Policy','camera=(self), microphone=(self), geolocation=(self)');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self';script-src 'self' 'unsafe-inline';style-src 'unsafe-inline';img-src 'self' data:;connect-src 'self' https://celestrak.org https://api.open-meteo.com;media-src 'self' blob:;object-src 'none';base-uri 'none';form-action 'none';frame-ancestors 'none'");
  try{
    const url=new URL(req.url,'http://x');
    if(url.pathname==='/i18n.js'){res.setHeader('Content-Type','text/javascript;charset=utf-8');return res.end(readFileSync(new URL('public/i18n.js',import.meta.url)))}
    if(url.pathname==='/confidentialitate'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(readFileSync(new URL('public/confidentialitate.html',import.meta.url),'utf8').replace(/\{(OPERATOR|CONTACT)\}/g,(_,k)=>String(process.env[k]||'[de completat: '+k+']').replace(/[<>&]/g,'')))}
    if(Object.hasOwn(files,url.pathname)){const [f,type]=files[url.pathname];res.setHeader('Content-Type',type+';charset=utf-8');return res.end(readFileSync(new URL('public/'+f,import.meta.url)))}
    const ip=(process.env.TRUST_PROXY&&req.headers['x-forwarded-for']?.split(',').pop().trim())||req.socket.remoteAddress;
    limit(ip,120);
    req.setEncoding('utf8');let raw='';for await(const c of req){raw+=c;if(raw.length>12000)fail(413,'Cerere prea mare')}
    let body={};if(raw){try{body=JSON.parse(raw)||{}}catch{fail(400,'JSON invalid')}}
    if(url.pathname==='/api/register')limit('reg'+ip,15);
    const t=req.headers.authorization?.slice(7);
    const me=t?q('SELECT * FROM u WHERE h=?',hash(t))[0]:null;
    if(me)run('UPDATE u SET seen=? WHERE id=?',Date.now(),me.id);
    if(url.pathname==='/api/planes'&&req.method==='GET'){
      const out=await planes(url.searchParams.get('lat'),url.searchParams.get('lon'),ip);
      res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(out));
    }
    const out=api(req.method,url.pathname,url.searchParams,body,me);
    res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(out));
  }catch(e){const c=typeof e.code==='number'?e.code:500;if(c===500)console.error(e);res.statusCode=c;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:c===500?'Eroare de server':e.message}))}
}).listen(+process.env.PORT||8080,process.env.HOST||'127.0.0.1',function(){console.log('SEMNAL pe port',this.address().port)});
