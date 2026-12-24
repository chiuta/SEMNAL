#!/usr/bin/env python3
"""Teste în browser: python3 test/e2e.py  (cere playwright + chromium și Node >= 24)."""
import os,subprocess,tempfile,time,pathlib,json,datetime as dt
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent; NODE=os.environ.get('NODE','node'); URL='http://localhost:8951'
def check(c,msg):
    print(('OK   ' if c else 'EȘEC ')+msg)
    if not c: raise SystemExit(1)
def qr_video(tmp):
    """Video y4m cu un cod QR, folosit ca „cameră” falsă."""
    js=r"""const fs=require('fs'),vm=require('vm'),c={};vm.createContext(c);
vm.runInContext(fs.readFileSync('src/logic.js','utf8')+';this.L=Logic',c);
vm.runInContext(fs.readFileSync('src/qrcode.js','utf8')+';this.Q=qrcode',c);
const p=c.L.pack('Camera',[{iso:'2026-12-24T18:00:00.000Z',az:10,alt:20,lat:44.4,lon:26.1,typ:'Flash',txt:'prin cameră'}])[0];
c.Q.stringToBytes=c.Q.stringToBytesFuncs['UTF-8'];const q=c.Q(0,'M');q.addData(p);q.make();
const n=q.getModuleCount(),W=640,H=480,s=Math.floor(440/(n+8)),Y=Buffer.alloc(W*H,255),x0=(W-n*s)>>1,y0=(H-n*s)>>1;
for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))for(let y=0;y<s;y++)Y.fill(0,(y0+r*s+y)*W+x0+k*s,(y0+r*s+y)*W+x0+k*s+s);
const out=[Buffer.from('YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n')];for(let i=0;i<20;i++)out.push(Buffer.from('FRAME\n'),Y,Buffer.alloc(W*H/2,128));
fs.writeFileSync(process.argv[1],Buffer.concat(out));"""
    f=os.path.join(tmp,'qr.y4m');subprocess.run([NODE,'-e',js,f],cwd=ROOT,check=True);return f
def main():
    tmp=tempfile.mkdtemp();video=qr_video(tmp)
    srv=subprocess.Popen([NODE,'server.mjs'],cwd=ROOT,env={**os.environ,'DB':':memory:','PORT':'8951'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(2)
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',f'--use-file-for-fake-video-capture={video}'])
            errors=[]
            def page(answers=()):
                c=b.new_context(locale='ro-RO',geolocation={'latitude':44.4,'longitude':26.1},permissions=['geolocation','camera'],service_workers='allow');g=c.new_page();q=list(answers)
                g.on('pageerror',lambda e:errors.append(str(e)));g.on('dialog',lambda d:d.accept(q.pop(0)) if d.type=='prompt' and q else d.accept())
                g.goto(URL);g.wait_for_selector('text="Avansat…"');g.click('text="Avansat…"');return c,g
            tab=lambda g,t:g.click(f'nav >> text="{t}"')
            # mesaje criptate
            def join(n):
                c,g=page();tab(g,'Rețea');g.fill('#nick',n);g.check('#adult');g.check('#cons');g.click('#join');g.wait_for_selector('#near >> text=/Nimeni|km/',timeout=8000);return c,g
            _,a=join('Ana');_,bob=join('Bob');a.wait_for_timeout(500)
            a.reload();a.click('text="Avansat…"');tab(a,'Rețea');a.wait_for_selector('#near >> text=Bob');a.locator('#near button',has_text='Mesaj').first.click()
            a.wait_for_selector('#safety >> text=Cod');a.fill('#body','secret între noi 🛸');a.click('#send');a.wait_for_selector('#msgs >> text=secret')
            tok=bob.evaluate("JSON.parse(localStorage['semnal-tok'])")
            raw=bob.evaluate("async t=>{const h={Authorization:'Bearer '+t};const i=await(await fetch('/api/inbox',{headers:h})).json();return await(await fetch('/api/messages?with='+i[0].id,{headers:h})).text()}",tok)
            check('secret' not in raw and 'e1:' in raw,'serverul primește doar text criptat')
            bob.reload();bob.click('text="Avansat…"');tab(bob,'Rețea');bob.locator('#inbox button').first.click();bob.wait_for_selector('#msgs >> text=secret între noi')
            code=lambda g:g.inner_text('#safety').split(': ')[-1]
            check(code(a)==code(bob),'destinatarul decriptează; codul de siguranță coincide')
            # parolă
            c,g=page(['parola-lunga-1','parola-lunga-1']);tab(g,'Jurnal');g.fill('#txt','taina mea') if g.locator('#txt').is_visible() else None
            g.evaluate("localStorage['semnal-log']=JSON.stringify([{t:'azi',typ:'Flash',ver:'Neidentificat',txt:'taina mea',dir:'',wit:'',pos:''}])");g.reload();g.click('text="Avansat…"');tab(g,'Jurnal')
            with g.expect_navigation(): g.click('text="Protejează datele cu parolă"')
            g.wait_for_selector('#lock');stored=g.evaluate("JSON.stringify(localStorage)")
            check('taina' not in stored and 'semnal-log' not in stored,'cu parolă, jurnalul nu mai e în clar')
            g.fill('#pw','greșită-greșită');g.click('#lock button >> nth=0');g.wait_for_selector('#perr >> text=greșită');check(g.locator('#log >> text=taina').count()==0,'parola greșită nu deschide')
            g.fill('#pw','parola-lunga-1');g.click('#lock button >> nth=0');g.wait_for_selector('text="Avansat…"');g.click('text="Avansat…"');tab(g,'Jurnal')
            check('taina mea' in g.inner_text('#log'),'parola corectă redă jurnalul')
            # offline (PWA)
            c,g=page();g.evaluate("navigator.serviceWorker.ready.then(()=>1)");g.wait_for_timeout(1000);g.reload();c.set_offline(True);g.reload()
            g.wait_for_selector('text="Avansat…"',timeout=8000);check(True,'aplicația pornește fără internet')
            # satelit: TLE sintetic, moment în care e vizibil
            c,g=page()
            found=g.evaluate("""()=>{const now=new Date(),y=now.getUTCFullYear(),day=(now-Date.UTC(y,0,1))/864e5+1;
              const sum=l=>l+([...l].reduce((s,c)=>s+(c>='0'&&c<='9'?+c:c==='-'?1:0),0)%10);
              const ep=String(y%100).padStart(2,'0')+day.toFixed(8).padStart(12,'0');
              for(let raan=0;raan<360;raan+=15)for(let ma=0;ma<360;ma+=20){
                const l1=sum('1 99999U 26001A   '+ep+'  .00000000  00000-0  00000-0 0  999');
                const l2=sum('2 99999  70.0000 '+raan.toFixed(4).padStart(8)+' 0001000   0.0000 '+ma.toFixed(4).padStart(8)+' 15.20000000    1');
                const rec=satellite.twoline2satrec(l1,l2);
                for(let m=-1440;m<1440;m+=3){const d=new Date(Math.floor(+now/6e4+m)*6e4),sun=Astro.sky(d,44.4,26.1)[0].alt;if(sun>-8||sun<-18)continue;
                  const pv=satellite.propagate(rec,d);if(!pv.position)continue;
                  {const S=Astro.sky(d,0,0)[0],D=Math.PI/180,up=Math.sin(S.alt*D),e=Math.cos(S.alt*D)*Math.sin(S.az*D),n=Math.cos(S.alt*D)*Math.cos(S.az*D),t=satellite.gstime(d),v=pv.position;
                   const k=v.x*(up*Math.cos(t)-e*Math.sin(t))+v.y*(up*Math.sin(t)+e*Math.cos(t))+v.z*n;if(k<=0&&Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z-k*k)<6500)continue;}
                  const obs={latitude:44.4*Math.PI/180,longitude:26.1*Math.PI/180,height:.1},la=satellite.ecfToLookAngles(obs,satellite.eciToEcf(pv.position,satellite.gstime(d))),alt=la.elevation*180/Math.PI;
                  if(alt>30&&alt<75){const p=n=>String(n).padStart(2,'0');return{l1,l2,az:la.azimuth*180/Math.PI,alt,when:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`,d:+d}}}}}""")
            check(bool(found),'există o trecere de test')
            f=os.path.join(tmp,'t.tle');open(f,'w').write(f"SATTEST\n{found['l1']}\n{found['l2']}\n")
            tab(g,'Identifică') if g.locator('nav >> text="Identifică"').count() else g.evaluate("document.querySelector('#manual').closest('section').classList.add('on')")
            g.set_input_files('#tlef',f);g.wait_for_selector('#tlest >> text=sateliți')
            g.fill('#maz',str(round(found['az'],1)));g.fill('#mal',str(round(found['alt'],1)));g.fill('#mt',found['when']);g.click('#manual')
            g.wait_for_selector('#card >> text=Verificat',timeout=8000)
            txt=g.inner_text('#card');check('SATTEST' in txt,'satelitul este identificat ('+txt.split(chr(10))[0]+')')
            # QR prin cameră
            c,g=page();g.evaluate("document.querySelector('#qscan').closest('section').classList.add('on')");g.click('#qscan')
            
            for _ in range(60):
                if g.evaluate("(localStorage['semnal-log']||'').includes('prin cameră')"): break
                g.wait_for_timeout(250)
            else: check(False,'codul QR este citit prin cameră')
            check(True,'codul QR este citit prin cameră')
            check(not errors,'fără erori de pagină '+str(errors[:3]))
    finally: srv.terminate()
main()
