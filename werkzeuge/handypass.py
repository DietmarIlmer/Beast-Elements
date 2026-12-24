"""GDD 2, 3, 4, 6 und 9 – isolierter Touch-Test mit echten Spieldateien."""
from pathlib import Path
from schnelltest import server, sync_playwright, WEBGL
import shutil

srv,url=server()
out=Path('handypass_bilder')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    chrome=shutil.which("google-chrome")
    b=pw.chromium.launch(executable_path=chrome,args=WEBGL)
    p=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    p.set_default_timeout(30000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    run=p.evaluate
    def check(name,expr):
        result=run(expr)
        print(name,result,flush=True)
        if not result: errors.append(name)
    def snap(name):
        p.wait_for_timeout(450)
        p.screenshot(path=str(out/(name+'.png')))
    try:
        p.goto(url,wait_until='domcontentloaded')
        p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
        run("""()=>{
          window.q=s=>document.querySelector(s); window.c=s=>q(s)?.click();
          c('#picks .pick:nth-child(3)');c('#pickGo');c('#tSkip');
          window.S=BEMETA.S;
          window.go=(tab,asub)=>{c('#scrim');Object.assign(S,{tab,asub});BEMETA.render()};
          window.m=k=>{c('#scrim');BEMETA.MODALS[k]()};
          Object.assign(S,{ch:5,lvl:2,lv:25,patrolMinutes:0,sta:30});
          S.pev.coins=450;S.pev.hammerShards=10;delete S.compOwn.eule;
          S.bp={schuss:{st:1,fr:0},bambus:{st:1,fr:0},kanone:{st:1,fr:0}};
          go('zieh')
        }""")
        snap('ziehen')
        check('Infozeichen',"document.querySelectorAll('.zl-i').length===3&&[...document.querySelectorAll('.zl-i')].every(i=>i.textContent==='i'&&i.offsetWidth>=20)")
        gap=run("q('.bn-t').getBoundingClientRect().top-q('#view .menuBar').getBoundingClientRect().bottom")
        print('Abstand',gap)
        if gap<8:errors.append('Header')
        run("window.ticket=q('.bn-held .bn-have img').src")
        run("go('shop')")
        check('Shop',"!!q('#shopc img[src=\"img/icons/item_hero_ticket.webp\"]') && ticket.endsWith('/item_hero_ticket.webp')")
        run("m('loginHome')")
        check('Login',"!!q('[data-ld=\"2\"] img[src=\"img/icons/item_hero_ticket.webp\"]')")
        run("m('beutel')")
        check('Splitter',"!!q('[data-bi=Donnerhammer-Splitter] img[data-icon=thunder-hammer]')")
        run("go('ausr','tuerme')")
        snap('tuerme')
        check('Baupläne',"""()=>{let a=[...document.querySelectorAll('.fcard[data-t]')];
          return a.length===17 && a.every(el=>{const i=el.querySelector('.bpArt');return i?.naturalWidth&&i.offsetHeight>=40&&i.offsetWidth>=40&&
          (S.bp[el.dataset.t]||el.querySelector('img[data-icon=lock]')?.naturalWidth)})}""")
        run("go('ausr','buch')")
        check('Helden',"q('[data-book-tab=\"0\"]').textContent.includes('/12')&&[...document.querySelectorAll('.bookTierHead small')].map(e=>e.textContent).join()==='3/12,6/12,9/12,12/12'")
        run("()=>{S.fund={bought:true,claimed:{3:1,5:1}};m('pass');c('[data-pt=f]')}")
        snap('fonds')
        check('Fonds',"""[...document.querySelectorAll('[data-fc]')].map(b=>b.dataset.fc).join()==='1,2,3,4,5,6'&&Object.keys(S.fund.claimed).join()==='1,2'&&!q('[data-fc="3"]').disabled&&q('[data-fc="5"]').disabled""")
        for minutes,n,label in [(20,1,'Schmiedehammer'),(500,25,'Schmiedehämmer')]:
            run("v=>{S.offline=Date.now()-v*60000;m('offline')}",minutes)
            snap('offline'+str(n))
            check('Offline '+str(n),f"q('.off-rw').textContent.includes('+{n}{label}')")
        run("()=>{window.__wbEl='erde';m('weltboss')}")
        snap('golem')
        check('Golem',"q('.worldGolem').src.endsWith('golem_3d.webp')&&q('.worldGolem').naturalWidth===512")
        run("""()=>{m('begl');[...document.querySelectorAll('#call button')].find(x=>x.innerText.includes('Sturmeule')).click();c('#findOwl')}""")
        snap('eule')
        check('Sturmeule',"q('#eventScr').textContent.includes('Sturmeule')&&!!q('#eventScr [data-b=\"7\"]')")
        run("""()=>{const btn=q('#eventScr [data-b="7"]');btn.click();btn.click()}""")
        check('Einmalige Freischaltung',"S.compOwn.eule===1&&S.pev.coins===0&&S.pev.bought[7]===1")
        run("RewardModal.cancel()")
        run("""()=>{c('#evX');S.ch=1;S.lvl=2;go('home')}""")
        check('Pip',"q('.forestLine').textContent==='Pip · Klopft am Tor. Sein Licht ist aus!'")
        run("""()=>{S.lvl=6;go('home');c('#enter')}""")
        p.wait_for_function("window.__g&&__g.ready&&__g.phase==='bau'&&BE3D.playing")
        run("()=>{window.__hold=window.__noAnim=true;if(__g.st==='choose')c('#lvC .lc')}")
        snap('bau')
        p.locator('#bvBtn').tap()
        snap('vorlage')
        check('Vorlage',"document.querySelectorAll('#bvC .towerArt').length===4&&q('#bvTitle img').naturalWidth>0&&q('#bvP img').naturalWidth>0")
        card=p.locator('#bvC [data-i="1"]')
        for k in ['schuss','bambus','kanone']:
            p.wait_for_function("k=>{const i=q('#bvC [data-i=\"1\"] img');return i.src.endsWith('t_'+k+'.webp')&&i.naturalWidth}",arg=k)
            print('Turm',k,flush=True)
            if k!='kanone':card.tap()
        snap('wechsel')
        p.locator('#bvX').tap()
        run("__g.hero.obj.position.z=-15;__g.sim(1.3)")
        snap('hoehle')
        check('Portal',"""()=>{const P=__g.scene.getObjectByName('Höhlenportal');const gold=P.children[2].material;
          const before=gold.opacity;__g.startKampf();__g.sim(.5);return before<.1&&gold.opacity>.4}""")
        snap('portal')
        run("__g.sim(1.2)")
        check('Abklingen',"__g.scene.getObjectByName('Höhlenportal').children[2].material.opacity<.1")
        run("""()=>{const e=__g.E[0];e.g.position.copy(__g.hero.obj.position);e.g.position.z-=2;
          e.marks=new Map([['erde',4],['blitz',3]]);}""")
        snap('marke')
        check('Mehrere Marken',"""()=>{const e=__g.E[0],h=e.health.getBoundingClientRect();
          return e.badges.size===2&&[...e.badges.values()].every(el=>{
            const r=el.getBoundingClientRect();
            return r.width===20&&r.height===20&&Math.abs(r.top+10-h.top-2.5)<2&&(r.left>=h.right||r.right<=h.left)
          })}""")
        for key in ['erde','wasser','feuer','eis','blitz','wind','licht','schatten']:
            run("key=>{__g.E[0].marks=new Map([[key,5]])}",key)
            p.wait_for_function("""key=>{const badges=__g.E[0].badges,b=badges.get(key);
              return badges.size===1&&b&&!b.hidden&&b.querySelector('img').naturalWidth>0}""",arg=key)
        run("__g.E[0].marks.clear()")
        p.wait_for_function("__g.E[0].badges.size===0")
        print('Alle acht Marken und Ablauf geprüft')
    finally:
        print('Fehler',errors,flush=True)
        p.screenshot(path=str(out/'ende.png'))
        b.close()
        srv.shutdown()
    assert not errors,errors
