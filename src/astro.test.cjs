const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('./astro.js');
test('direcția telefonului',()=>{const p=A.pointing(0,90,0);assert.ok(Math.abs(p.alt)<1e-6&&(p.az<1e-6||p.az>359.999));
  assert.ok(Math.abs(A.pointing(270,90,0).az-90)<1e-6);assert.ok(Math.abs(A.pointing(0,135,0).alt-45)<1e-6)});
test('triangulație: obiect la 500 m înălțime',()=>{const k=111320,D=180/Math.PI,obj=[0,800,500];
  const obs=(x,y)=>({lat:45+y/k,lon:25+x/(k*Math.cos(45/D)),az:A.norm(Math.atan2(obj[0]-x,obj[1]-y)*D),alt:Math.atan2(obj[2],Math.hypot(obj[0]-x,obj[1]-y))*D});
  const r=A.triangulate(obs(-300,0),obs(300,0));assert.ok(r.ok);assert.ok(Math.abs(r.height-500)<5,String(r.height))});
