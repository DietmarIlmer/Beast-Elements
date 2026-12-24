"""GDD 3, 6, 8 und 9. Lokale, isolierte Testprofile ohne Änderungen am echten Spielstand."""
from schnelltest import server, browser, sync_playwright
from tempfile import TemporaryDirectory
from pathlib import Path

srv,url=server()
with sync_playwright() as pw, TemporaryDirectory() as out:
    b=browser(pw)
    t=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    t.set_default_timeout(120000)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    t.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    t.goto(url,wait_until='domcontentloaded')
    t.wait_for_function('window.BEMETA')
    run=t.evaluate
    def snap(name):
        print(name)
        t.wait_for_timeout(450)
        t.screenshot(path=str(Path(out)/(name+'.png')))
    def click(selector):
        run("s=>c(s)",selector)

    run("""()=>{
      window.q=s=>document.querySelector(s);window.c=s=>q(s).click();
      window.go=(tab,asub)=>{q('#scrim')?.click();S.tab=tab;if(asub)S.asub=asub;BEMETA.render()};
      window.m=k=>{q('#scrim')?.click();BEMETA.MODALS[k]()};
      c('#picks .pick:nth-child(3)');c('#pickGo');q('#tSkip')?.click();window.S=BEMETA.S;
      Object.assign(S,{ch:5,lvl:1,lv:23,ticketsH:30,crystals:95,offline:Date.now()-43200000});
      S.bag.truheG=S.bag.truheJ=2;S.owned.pinguin=1;S.sup[0]='pinguin';
      S.compOwn.libelle=1;S.clv??={};S.clv.libelle=2;go('home');
    }""")
    failures=[]
    def check(name,selector):
        snap(name)
        sizes=run("""sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetWidth).map(e=>[e.innerText.slice(0,10),e.offsetWidth,e.offsetHeight,e.scrollWidth-e.clientWidth])""",selector)
        print(name,sizes[:6])
        if not sizes or any(w<44 or h<44 or dx>2 for _,w,h,dx in sizes):failures.append(name)
    run("""()=>{S.login={day:4,claimed:{1:true,2:true}};S.marks=4;S.offline=Date.now()-21600000;S.patrolMinutes=0;delete S.compOwn.falter;S.weapon.n='Blitzstab';S.weapon.lvl=14;S.weapon.gems=[{n:'Rubin',lv:2}];S.guild.boss.tries=0;
      S.dailies.forEach((d,i)=>d[1]=i===0?d[2]:0);S.dailyClaimed={};S.guild.campClaims={};go('home')}""")
    check('Home','.side .sbtn,.quick .qbtn,.hcBadge')
    run("m('daily')")
    check('Ziele','.qlist button')
    assert run("q('.qlist [data-i]').innerText==='Abholen'&&q('.qlist [data-i]').scrollWidth<=q('.qlist [data-i]').clientWidth")
    run("m('loginHome')")
    check('Login','[data-ld]')
    run("m('beutel')")
    click('[data-bt=tru]')
    check('Truhen','[data-op]')
    assert run("[...document.querySelectorAll('[data-op]')].every(e=>e.offsetHeight===46&&getComputedStyle(e).alignItems==='center')")
    run("go('ausr','ruest')")
    t.wait_for_function('window.BE3D?.ready')
    run("go('ausr','ruest')")
    t.wait_for_timeout(1500)
    check('Slots','.gslot,[data-a]')
    t.wait_for_function("[...document.querySelectorAll('.gslot .g img')].every(i=>i.naturalWidth)")
    print('Abstände',run("[...document.querySelectorAll('.gearName')].map(e=>[e.innerText,e.nextElementSibling.getBoundingClientRect().top-e.getBoundingClientRect().bottom])"))
    assert run("""document.querySelectorAll('.gslot .gearName').length===9&&
        q('.gslot[data-g=w] .gearName').innerText==='Blitzstab'&&
        [...document.querySelectorAll('.gearName')].every(e=>e.offsetWidth&&e.getBoundingClientRect().bottom<=e.nextElementSibling.getBoundingClientRect().top+1)""")
    for sub in ['held','juwel']:
        run("go('ausr','"+sub+"')")
        check(sub,'[data-a]')
    run("go('shop')")
    check('Shop','.rank .btn')
    assert run("['600 Diamanten + 5 Fähigkeiten-Tickets','20× Schmiedehämmer','15× Spitzhacken'].every(x=>q('#view').textContent.includes(x))")
    click('[data-s=dia]')
    check('Dia','.diamond-shop button')
    run("go('zieh')")
    check('Ziehung','[data-pool]')
    run("go('gilde')")
    check('Lager','.spot,.plate')
    for k in ['shop','tech','boss','aufg']:
        run("go('gilde')")
        click('.spot[data-k='+k+']')
        check(k,'#subv .btn')
        if k=='boss':assert run("q('#campFight').disabled")
    for i,sel in enumerate(['#enter','#forge','.mine-balance','.worldGolem']):
        run("()=>{S.dailies[0][1]=0;go('gilde');c('.spot[data-k=aufg]')}")
        click(f'[data-route="{i}"]')
        assert run("!!q('"+sel+"')"),sel
    for k,sel in [('modi','.expedition strong'),('dun','.dungeonActions button'),('startp','[data-buy]'),('offline','#claim'),('begl','#call button'),('glueck','#spin')]:
        run("()=>{go('home');m('"+k+"')}")
        check(k,sel)
        if k=='offline':assert run("q('.off-rw').textContent.includes('+18Schmiedehämmer')")
        if k=='dun':t.wait_for_function("document.querySelectorAll('.dn-ban img').length===3&&[...document.querySelectorAll('.dn-ban img')].every(i=>i.naturalWidth)")
        if k=='begl':
            run("""[...document.querySelectorAll('#call button')].find(x=>x.innerText.includes('Schmetterling')).click()""")
            check('Fundort','#findComp')
            click('#findComp')
            assert run("q('[data-pool=begl]').getAttribute('aria-pressed')==='true'")
    click('#spin')
    t.wait_for_timeout(700)
    print("Walzen",run("[...document.querySelectorAll('[data-reel]')].map(e=>[e.parentElement.clientHeight,e.firstElementChild.offsetHeight,getComputedStyle(e).transform])"))
    assert run("""document.querySelectorAll('[data-reel]').length===3&&[...document.querySelectorAll('[data-reel]')].every(e=>{
        const h=e.parentElement.clientHeight,y=new DOMMatrix(getComputedStyle(e).transform).m42;
        return e.firstElementChild.offsetHeight===h&&Math.abs(y-Math.round(y/h)*h)<=5})""")
    snap('Spin')
    print('Fehler',failures,errors)
    assert not failures and not errors
    b.close()
srv.shutdown()
