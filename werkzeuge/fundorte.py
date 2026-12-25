"""GDD 3, 6 und 9 – Freischaltungen in einem frischen, isolierten Browserprofil.

Die Weltwahl in 4–6 wird zusätzlich mit allen drei Helden in weltfinale.py
durchgespielt. Pro Turm-Meilenstein starten wir auf der letzten nötigen Etage.
"""
from pathlib import Path
from schnelltest import browser, server, sync_playwright
from kernkampf import PROBE

# Speicher-ID, Anzeigename, Element, Signatur, fester Fundort.
HEROES = [
    ('schimpanse','Schimpanse','Blitz','Blitzwurf','Startwahl'),
    ('luchs','Roter Panda','Feuer','Feuerpfote','Startwahl'),
    ('otter','Ente','Wasser','Wasserstrahl','Startwahl'),
    ('erdmann','Erdmännchen','Erde','Erdbeben','1-10'),
    ('pinguin','Pinguin','Eis','Blizzard','2-10'),
    ('hase','Hase','Wind','Wirbelsturm','3-10'),
    ('orang','Mandrill','Blitz','Donnerfaust','7. Login-Tag'),
    ('loewe','Luchs','Feuer','Flammensprung','Etage 10'),
    ('biber','Otter','Wasser','Dammbau','Etage 20'),
    ('gorilla','Gorilla','Blitz','Weltgewitter','Wahl'),
    ('tiger','Löwe','Feuer','Sonnenfeuer','Wahl'),
    ('nilpferd','Krokodil','Wasser','Kieferschnapp','Wahl'),
]


def check(p,url):
    run=p.evaluate
    src=(Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text()
    p.route('**/js/kampf3d.js*',lambda route:route.fulfill(
        body=src+'\n'+PROBE,content_type='application/javascript'))
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
    run("""()=>{
      window.q=s=>document.querySelector(s);
      window.all=s=>Array.from(document.querySelectorAll(s));
      window.tap=s=>{if(!q(s))throw Error('Fehlender Button '+s);q(s).click()};
      window.S=BEMETA.S;
      window.saved=()=>JSON.parse(localStorage.be_meta_v1);
      window.closeAll=()=>{RewardModal.cancel();q('#scrim')?.click()};
      window.home=(ch=S.ch,lvl=S.lvl)=>{
        closeAll(); Object.assign(S,{tab:'home',ch,lvl}); BEMETA.render();
      };
      window.heroes=()=>{closeAll();Object.assign(S,{tab:'ausr',asub:'held'});BEMETA.render()};
      window.__noAnim=window.__hold=true;
    }""")
    for i,(_,name,_,signature,_) in enumerate(HEROES[:3]):
        run('i=>all("#picks .pick")[i].click()',i)
        assert name in p.locator('.pick.on').inner_text()
        assert signature in p.locator('#pickInfo').inner_text()
    run("tap('#picks .pick');tap('#pickGo');q('#tSkip')?.click();home()")
    assert run("S.main==='schimpanse'&&saved().tower.floor===0&&!!q('#enter')")
    for width,height in [(360,740),(390,680),(430,932)]:
        p.set_viewport_size(dict(width=width,height=height))
        run("home(1,1)")
        p.wait_for_timeout(450)
        assert run("""all('#nav .tab').length===5&&all('#nav .tab, .quick button, #enter').every(b=>{
            const r=b.getBoundingClientRect();
            return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight+1
        })"""),width
        assert run("""[['modi','2-1'],['unter','3-1'],['begl','3-1'],['events','4-1']].every(([k,s])=>{
            const b=q('#view [data-m='+k+']');
            return b.querySelector('.modeLock')&&b.getAttribute('aria-label').includes(s)
        })""")
        run("tap('#soloHero')")
        assert run("""all('#heroes [data-hero]').length===12&&!q('[data-a=tuerme]')""")
        for key,*labels in HEROES:
            card=p.locator('#heroes [data-hero='+key+']')
            title=card.inner_text()
            assert all(t in title for t in labels),(key,title)
            assert card.evaluate('b=>b.scrollWidth<=b.clientWidth+1'),(key,width)
        print(width,'px – 12 Karten und fünf Tabs')
    p.set_viewport_size(dict(width=390,height=844))
    run("home(1,4);tap('[data-m=modi]')")
    assert run("!q('#modiv')&&!!q('#nav [data-tab=ausr].modeLocked')")
    run("home(1,5);tap('#nav [data-tab=ausr]')")
    assert run("!!q('[data-a=tuerme]')")
    run("home(1,10);tap('#nav [data-tab=zieh]');tap('[data-o=held]')")
    assert run(r"""()=>{
      const pool=all('.zc-pool img').map(i=>i.src);
      return pool.length===9&&all('.bn-held .bn-art img').every(i=>pool.includes(i.src))
        &&['luchs','otter'].every(k=>pool.some(url=>url.endsWith('h_'+k+'.webp')))
        &&!pool.some(url=>/h_(gorilla|loewe|krokodil)\.webp/.test(url))
    }""")
    run('closeAll()')
    # Deterministische Auswahl aus dem echten Banner. Keine Änderungen der Spielregeln.
    for key,r in [('luchs',.25),('otter',.42)]:
        run("""r=>{
          S.ticketsH=1;
          const original=Math.random;
          try{Math.random=()=>r;tap('[data-p=held][data-n="1"]')}
          finally{Math.random=original}
        }""",r)
        assert run('k=>saved().owned[k]===1&&saved().ticketsH===0',key)
        run("tap('#rvOk')")
    run("S.login.day=6;BEMETA.MODALS.loginHome()")
    assert run("q('[data-ld=\"7\"]').disabled&&!S.owned.orang")
    run("""closeAll();S.login.day=7;BEMETA.MODALS.loginHome();
      window.day7=q('[data-ld="7"]');day7.click();day7.click()""")
    assert run("saved().owned.orang===1&&!S.hfr.orang&&saved().login.claimed[7]")
    print('Starthelden, Heldenbanner und Mandrill an Tag 7 geprüft')

    def claim(key):
        run("""k=>{heroes();tap('#heroes [data-hero='+k+']');
          const btn=q('#launchGift');btn.click();btn.click()}""",key)
        assert run("k=>saved().owned[k]===1&&!S.hfr[k]",key),key
        run("closeAll()")

    for w,key in enumerate(['erdmann','pinguin','hase'],1):
        run("w=>{home(w,10);heroes()}",w)
        assert run("k=>!q('[data-hero='+k+'] strong')",key)
        run("w=>home(w+1,1)",w)
        claim(key)
    run("home(2,1);tap('[data-m=modi]')")
    assert run("all('#modiv [data-k]').map(b=>b.dataset.k).join()==='turm,dun,weltboss'")
    run("tap('[data-k=dun]')")
    assert run("all('[data-dp]').map(b=>b.dataset.dp).join()==='gold,stein,juwel'")
    run("tap('[data-dp=gold]')")
    p.wait_for_function("BE3D.playing&&__g.ready&&__g.st==='choose'")
    run("window.preGold=S.gold;tap('#lvC .lc');fightTest.clearWave()")
    p.wait_for_function("!BE3D.playing")
    assert run("S.dun.gold[0]===1&&S.dun.gold[1]===2&&S.gold===preGold+4000")
    run("home();tap('[data-m=modi]');tap('[data-k=weltboss]');window.tries=S.wb.tries;tap('#go')")
    p.wait_for_function("BE3D.playing&&__g.ready&&__g.st==='choose'")
    run("tap('#lvR')")
    p.wait_for_function("!BE3D.playing")
    assert run("S.wb.tries===tries")
    for f,key in [(10,'loewe'),(20,'biber')]:
        run("f=>{home();S.tower.floor=S.tower.best=f-1;heroes()}",f)
        assert run("k=>!q('[data-hero='+k+'] strong')",key)
        run("home();tap('[data-m=modi]');tap('[data-k=turm]');tap('#tFight')")
        p.wait_for_function("BE3D.playing&&__g.ready&&__g.st==='choose'")
        run("tap('#lvC .lc');fightTest.clearWave()")
        p.wait_for_function("!BE3D.playing")
        assert run('saved().tower.best')==f
        claim(key)
        print('Etage',f,'und Heldenabholung geprüft')
    run("home(2,10)")
    assert run("!!q('[data-m=unter].modeLocked')&&!!q('[data-m=begl].modeLocked')")
    run("home(3,1);tap('[data-m=unter]');tap('[data-k=mine]')")
    assert run("all('[data-mine-up]').length===2")
    run("closeAll();tap('[data-k=staerke]')")
    assert run("!!q('.thain')")
    run("home(3,10)")
    assert run("!!q('#nav [data-tab=gilde].modeLocked')&&!!q('[data-m=events].modeLocked')")
    run("home(4,1);tap('#nav [data-tab=gilde]')")
    for spot,selector in [('boss','#campFight'),('shop','.guild-shop-list'),
                          ('aufg','.campOrder'),('tech','.labGrid')]:
        run("k=>{closeAll();tap('.spot[data-k='+k+']')}",spot)
        assert p.locator(selector).count(),spot
    assert run("all('[data-tc]').length===6")
    run("home();tap('[data-m=events]')")
    assert run("all('[data-ev]').map(b=>b.dataset.ev).join()==='pay,startp'")
    run("tap('[data-ev=pay]')")
    assert run("!!q('#eventScr:not(.hidden) .thunderForge')")
    run("tap('#evX');closeAll()")
    print('Freischaltungen und Moduseinstiege geprüft')


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
            try:
                check(p,url)
            finally:
                print('Browserfehler',errors)
                b.close()
            assert not errors
    finally:
        srv.shutdown()
