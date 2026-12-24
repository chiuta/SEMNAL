const C='e1:'+'A'.repeat(40);
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
test('profil, apropiere, mesaje, întâlniri, blocare, ștergere',async()=>{
  const s=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'8931',DB:':memory:'}});
  try{
    await new Promise(r=>s.stdout.once('data',r));
    const f=async(p,t,b,m)=>{const r=await fetch('http://127.0.0.1:8931/api/'+p,{method:m||(b?'POST':'GET'),headers:t?{Authorization:'Bearer '+t}:{},body:b&&JSON.stringify(b)});return[r.status,await r.json()]};
    const reg=n=>f('register',null,{nick:n,adult:true,consent:true,lat:44.43,lon:26.1});
    assert.equal((await f('register',null,{nick:'x',lat:1,lon:1}))[0],400);
    const a=(await reg('Ana'))[1].token,b=(await reg('Bob'))[1].token;
    const [,near]=await f('near',a);assert.equal(near[0].nick,'Bob');assert.equal(near[0].lat,undefined);
    const bob=near[0].id,ana=(await f('me',a))[1].id;
    assert.equal((await f('messages',a,{to:bob,body:C}))[0],200);
    assert.equal((await f('messages?with='+ana,b))[1][0].body,C);
    await f('events',a,{title:'Seară',place:'Parc',at:Date.now()+36e5});
    const ev=(await f('events',b))[1][0];await f('join',b,{id:ev.id});assert.equal((await f('events',a))[1][0].n,1);
    const code=(await f('room',a,{}))[1].code;await f('room/join',b,{code});
    const en={code,at:Date.now(),az:10,alt:40,lat:44.4,lon:26.1,note:'n'};
    await f('room/entry',a,en);await f('room/entry',b,en);
    assert.equal((await f('room?code='+code,a))[1].entries.length,1);
    await f('room/ready',a,{code});assert.equal((await f('room?code='+code,b))[1].revealed,false);
    await f('room/ready',b,{code});assert.equal((await f('room?code='+code,a))[1].entries.length,2);
    assert.equal((await f('room/entry',a,en))[0],409);
    await f('block',b,{id:ana,why:'spam'});
    assert.equal((await f('messages',a,{to:bob,body:C}))[0],404);assert.equal((await f('near',a))[1].length,0);
    assert.equal((await f('archive',b,{items:[{day:'2026-12-24',hour:18,typ:'Flash',ver:'Explicat'}]}))[0],200);
    assert.equal((await f('archive',b,{items:[{day:'x'}]}))[0],400);
    assert.equal((await f('archive'))[1].total,1);
    // atacuri și abuzuri
    assert.equal((await reg('<img src=x>'))[0],400);assert.equal((await reg('a\u202Eb<'))[0],400);
    assert.equal((await reg('Ștefan'))[0],200);assert.equal((await reg('ȘTEFAN'))[0],409);
    const e2=(await reg('Eva'))[1].token;
    assert.equal((await f('room?code='+code,e2))[0],404);
    assert.equal((await f('room/join',e2,{code:'NUEXISTA'}))[0],404);
    assert.equal((await f('messages',e2,{to:{},body:C}))[0],404);
    assert.equal((await f('messages',e2,{to:ana,body:{a:1}}))[0],400);
    assert.equal((await f('archive',b,{items:[{day:'2999-13-45',hour:1,typ:'Flash',ver:'Explicat'}]}))[0],400);
    const c2=(await f('room',b,{}))[1].code;assert.equal((await f('room/join',a,{code:c2}))[0],404); // blocat
    await f('room/leave',b,{code:c2});assert.equal((await f('room?code='+c2,b))[0],404);
    const h=(await fetch('http://127.0.0.1:8931/')).headers;assert.match(h.get('content-security-policy'),/frame-ancestors 'none'/);
    const bl=(await f('blocked',b))[1];assert.ok(bl.length);await f('unblock',b,{id:bl[0].id});assert.equal((await f('blocked',b))[1].length,bl.length-1);
    assert.equal((await f('messages',b,{to:ana,body:'text în clar'}))[0],400);
    assert.equal((await f('key',b,{k:'zzz'}))[0],400);assert.equal((await f('key',b,{k:'A'.repeat(87)+'='}))[0],200);
    const pv=await (await fetch('http://127.0.0.1:8931/confidentialitate')).text();assert.match(pv,/de completat: OPERATOR/);
    assert.equal((await fetch('http://127.0.0.1:8931/constructor')).status>=400,true);
    await f('me',a,null,'DELETE');assert.equal((await f('me',a))[0],401);
  }finally{s.kill()}
});
