"""Karten, Aufstiege, Zähler und Belohnungen im mobilen Browser prüfen."""
from schnelltest import browser, server, sync_playwright

srv, url = server()
with sync_playwright() as p:
    b = browser(p)
    pg = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.set_default_timeout(20000)
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready')
    pg.evaluate("""()=>{const {S,render}=BEMETA;
        S.fa.kette={q:1,st:2,fr:650};S.tab='fa';render()}""")
    assert pg.locator('.fa-c').count() == 16
    assert pg.evaluate("""()=>{
        const click=s=>document.querySelector(s).click(), before=JSON.stringify(BEMETA.S.fa);
        for(const card of document.querySelectorAll('.fa-c')){
            card.click();
            if(!document.querySelector('.skillEffect')||!document.querySelector('.skillPair img'))return false;
            click('[data-t=s]');
            if(card.classList.contains('off')&&document.querySelector('#star'))return false;
            if(document.querySelector('#mbody').scrollWidth>document.querySelector('#mbody').clientWidth+2)return false;
            click('#mx');
        }
        return before===JSON.stringify(BEMETA.S.fa);
    }""")
    pg.tap('.fa-c[data-f=kette]')
    pg.tap('[data-t=s]')
    pg.tap('#star')
    saved = 'JSON.parse(localStorage.getItem("be_meta_v1"))'
    assert pg.evaluate(saved+'.fa.kette') == dict(q=1, st=3, fr=50)
    pg.tap('#mx')
    assert pg.locator('.fa-c[data-f=kette] .fa-st .on').count() == 3
    assert '50/800' in pg.inner_text('.fa-c[data-f=kette]')
    pg.evaluate("""()=>{const {S,render}=BEMETA;
        S.tab='ausr';S.asub='ruest';S.hammers=3;render()}""")
    assert pg.locator('.gslot[aria-label]').count() == 9
    pg.tap('#forge')
    assert pg.evaluate(saved+'.forgedItems') == 1
    pg.evaluate("""()=>{document.querySelector('#mx').click();document.querySelector('#forge').click()}""")
    assert pg.evaluate('BEMETA.S.forgedItems') == 1
    pg.evaluate("""()=>{document.querySelector('#mx').click();
        const {S,render,storyEnd}=BEMETA;S.tab='home';S.lvl=5;S.adFree=true;render();
        storyEnd({win:true,kills:100,wave:3,waves:3,base:.8})}""")
    assert pg.evaluate(saved+'.storyKills') == 100
    before = pg.evaluate('[BEMETA.S.gold,BEMETA.S.faT]')
    pg.tap('#ovAd')
    assert pg.evaluate('[BEMETA.S.gold,BEMETA.S.faT]') == [before[0]+4050,before[1]+4]
    assert pg.inner_text('.wrew .row:nth-child(2) b') == '+8'
    pg.tap('#ovOk')
    pg.evaluate("()=>BEMETA.MODALS.daily()")
    assert any(x in pg.inner_text('.qlist') for x in ('3 000 Gold','3.000 Gold'))
    pg.tap('[data-dt=erf]')
    dia = pg.evaluate('BEMETA.S.dia')
    pg.tap('[data-ac=a]')
    assert pg.is_disabled('[data-ac=a]')
    assert pg.evaluate(saved+'.dia') == dia+80
    assert pg.is_disabled('[data-ac=g]')
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    assert pg.evaluate('[BEMETA.S.storyKills,BEMETA.S.forgedItems,BEMETA.S.achClaimed2.a]') == [100,1,1]
    pg.evaluate("""()=>{const {S,MODALS}=BEMETA;
        S.compOwn={marien:1};S.clv={marien:1};S.cfr={marien:30};
        S.essenz=1000;MODALS.begl()}""")
    pg.tap('#call button')
    pg.tap('#cdL1')
    assert pg.evaluate(saved+'.clv.marien') == 2
    pg.tap('#cdUp')
    assert pg.evaluate(saved+'.compOwn.marien') == 2
    # Älteres Profil ohne die beiden Zähler laden.
    pg.evaluate("""()=>{const {S,saveGame}=BEMETA;
        delete S.storyKills;delete S.forgedItems;S.achClaimed2={};saveGame()}""")
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    assert pg.evaluate('[BEMETA.S.storyKills,BEMETA.S.forgedItems]') == [1,23]
    assert not errors, errors
    print('Elementkarten OK')
    b.close()
srv.shutdown()
