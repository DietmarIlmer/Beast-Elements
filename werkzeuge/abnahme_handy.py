"""GDD 3–7 und 9. Lokale, isolierte Testprofile ohne Änderungen am echten Spielstand."""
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
    run("m('beutel')")
    click('[data-bt=tru]')
    assert run("""[...document.querySelectorAll('.chestBag .s3-item-detail')].filter(e=>
      getComputedStyle(e).backgroundColor==='rgb(23, 50, 44)'&&
      getComputedStyle(e.querySelector('b')).color==='rgb(247, 242, 228)').length===2""")
    snap('Truhen')
    run("go('unter')")
    click('[data-k=mine]')
    run("""()=>{S.mine.picks=9;Object.assign(S.mine.grid[5],{open:false,hp:1,t:'kristall'});c('.mc[data-i="5"]')}""")
    t.wait_for_function("S.crystals>95&&q('.mine-balance b').innerText===String(S.crystals)")
    click('#mx')
    assert run("q('[data-k=staerke] small').innerText===S.crystals+' Tiefenkristalle'")
    click('[data-k=staerke]')
    assert run("q('.th-top .num').innerText===String(S.crystals)")
    print('Kristalle',run('S.crystals'))
    run("""()=>{go('zieh');window.receipts=0;
      new MutationObserver(records=>{for(const r of records)for(const e of r.addedNodes)
        if(e.id==='rewardModal')receipts++}).observe(q('#phone'),{childList:true,subtree:true})}""")
    for n in [1,10]:
        click(f'[data-p=held][data-n="{n}"]')
        t.wait_for_function("q('#reveal.summoned')")
        if n==10 and not run("!!q('.prizes')"):
            click('#rvOk')
        if n==10:
            assert run("document.querySelectorAll('.prize').length===10")
        click('#rvOk')
        t.wait_for_timeout(500)
        assert run("!q('#rewardModal')&&!q('#reveal')&&receipts===0")
    assert run("S.ticketsH===19")
    print('Einzel- und Zehnerzug')
    run("()=>{delete S.owned.erdmann;go('ausr','held')}")
    assert run("""[...document.querySelectorAll('.bondCard img,.sup canvas')].every(e=>e.offsetWidth===e.offsetHeight)&&
      document.querySelectorAll('#heroes .hcard q').length===12&&!q('#upcoming').open""")
    run("q('#heroes').scrollIntoView()")
    snap('Helden')
    click('[data-hero=erdmann]')
    click('#launchGift')
    assert run('S.owned.erdmann===1')
    t.locator('#rewardModal footer button').first.click()
    run("m('offline')")
    assert run("q('.off-rw').innerText.includes('Schmiedehämmer')")
    run("m('begl');")
    click('#call button')
    assert run("q('.cd-b').innerText.includes('6,1')&&q('.cd-b').innerText.includes('3,1')")
    run("m('weltboss')")
    assert run("!!q('.worldGolem')&&!q('#mbody').innerText.includes('Gegner-Übersicht')")
    run("m('events')")
    assert run("getComputedStyle(q('#topAva')).visibility==='hidden'")
    click('[data-ev=pay]')
    assert run("!!q('[data-ms=\"40\"] [data-icon=essence]')")
    click('#evX')
    t.wait_for_function('window.BE3D?.ready')
    run("""()=>{window.g=__g;window.__noAnim=true;window.__hold=true;
      S.main='erdmann';S.ch=1;S.lvl=2;S.fa={hagel:{q:0,st:0,fr:0}};go('home');c('#enter')}""")
    t.wait_for_function("BE3D.playing&&g.ready")
    run("()=>{g.openBau(6);c('.blueprint')}")
    t.wait_for_function("!!g.BP[6].obj")
    assert run("!g.BP[6].plus.visible")
    run("()=>{g.closeBau();c('#fightB');g.offer(true)}")
    assert run("q('.chainBadge').textContent.includes('Lavafeld')")
    click('#lvC button:first-child')
    run("g.offer(false)")
    snap('Wahl')
    assert run("""getComputedStyle(q('#kills')).visibility==='hidden'&&
      q('#lvOwn').getBoundingClientRect().bottom<q('.lc em').getBoundingClientRect().top""")
    run("q('.chainBadge').closest('button').click()")
    run("""()=>{g.spawn('normal',3);for(const [i,e] of g.E.entries()){
      e.hp=e.max=20000;e.g.position.copy(g.hero.obj.position);e.g.position.z-=3;e.g.position.x+=i*.6}
      g.sim(.65)}""")
    t.wait_for_function("q('.markBadge')?.offsetWidth===18")
    run("g.sim(.8)")
    assert run('g.chains>0&&!S.fa.meteor')
    print('Lavafeld',run('g.chains'))
    run("""()=>{c('#quitBtn');q('#scrim')?.click();S.ch=5;S.guild.boss.el='feuer';S.guild.boss.tries=2;
      go('gilde');c('[data-k=boss]');c('#campFight')}""")
    t.wait_for_function("BE3D.playing&&g.ready&&g.st==='choose'")
    click('#lvC button')
    run('g.sim(1.5)')
    assert run("""g.E[0].nm.startsWith('Urzeit-Titan')&&g.E[0].name===g.E[0].nm&&
      q('#titanTrack').offsetWidth>0&&q('#titanTrack').textContent.includes('65k')""")
    snap('Tagesboss')
    assert not errors,errors
    print('OK')
    b.close()
srv.shutdown()
