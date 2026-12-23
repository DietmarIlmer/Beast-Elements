"""Sammelbuch: Etappen, Belohnungen, Altdaten, Profilkosmetik und Touch-Layout."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT


def pruefen(b, url, w, h):
    pg = b.new_page(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
    pg.tap('#nav [data-tab=ausr]')
    pg.tap('[data-a=buch]')

    def check_layout():
        assert pg.evaluate("""() => [...document.querySelectorAll(
            '#view,.collectionBook,.bookTabs,.bookTiers,.bookTier,.bk-grid')]
            .every(e=>e.scrollWidth<=e.clientWidth+2)"""), 'Horizontales Überlaufen'
        assert pg.locator('.bookTier button').count() == 4
        for button in pg.locator('.bookTier button,.bookTabs button').all():
            assert button.bounding_box()['height'] >= 43
        assert pg.evaluate("""() => document.querySelectorAll('.bk-grid >div').length>0 &&
           [...document.querySelectorAll('.bk-grid>div')].every(e=>e.querySelector('.bookPortrait'))""")

    check_layout()
    keys = []
    for i, selector in enumerate(['data-bh','data-bc','src']):
        pg.tap(f'[data-book-tab="{i}"]')
        check_layout()
        if i<2:
            keys.append(pg.locator(f'.bk-grid [{selector}]').evaluate_all(f'els=>els.map(e=>e.getAttribute("{selector}"))'))
        else:
            keys.append(pg.locator('.bk-grid img[src*="ab_"]').evaluate_all("els=>els.map(e=>e.getAttribute('src').split('ab_')[1].split('.webp')[0])"))
    assert [len(k) for k in keys] == [24,26,16], [len(k) for k in keys]
    pg.tap('[data-a=ruest]')
    pg.tap('[data-x=frame]')
    assert pg.get_attribute('[data-e="Sammlerrahmen"]','data-o') == '0'
    pg.tap('[data-e="Sammlerrahmen"]')
    assert pg.evaluate('BEMETA.S.extra.frame!=="Sammlerrahmen"')
    pg.tap('#mx')
    pg.tap('[data-a=buch]')
    # Frischer / älterer Spielstand mit unvollständiger verschachtelter Buch-Struktur.
    pg.evaluate("""keys=>{
        const {S,render}=BEMETA;
        window.keys=keys;
        const main=S.main;
        window.setHave=(g,n)=>{
          const map=g===0?'owned':g===1?'compOwn':'fa';
          const a=g===0?[main,...keys[0].filter(k=>k!==main)]:keys[g];
          S[map]=Object.fromEntries(a.slice(0,n).map(k=>[k,g===2?{q:0,st:0,fr:0}:1]));
        };
        S.book={};
        setHave(0,5);setHave(1,6);setHave(2,3);
        render();
        window.start={dia:S.dia,h:S.ticketsH,b:S.ticketsB,f:S.faT};
    }""", keys)
    assert not pg.locator('#bookAll').count()
    for i in range(3):
        pg.tap(f'[data-book-tab="{i}"]')
        assert pg.locator(f'[data-bk="{i}-25"]').is_disabled()
        assert pg.inner_text(f'[data-bk="{i}-25"]') == '1 fehlt'
    # Exakter Grenzwert; kein Vertrauen in eine veraltete, noch aktive Schaltfläche.
    pg.evaluate('setHave(0,6);BEMETA.render()')
    pg.tap('[data-book-tab="0"]')
    assert pg.locator('[data-bk="0-25"]').is_enabled()
    pg.evaluate("setHave(0,5);document.querySelector('[data-bk=\\\"0-25\\\"]').click()")
    assert pg.evaluate('BEMETA.S.dia===start.dia&&!BEMETA.S.book.claimed["0-25"]')
    pg.evaluate('setHave(0,6);BEMETA.render()')
    pg.evaluate("window.old=document.querySelector('[data-bk=\\\"0-25\\\"]');window.oldAll=document.querySelector('#bookAll')")
    pg.tap('[data-bk="0-25"]')
    pg.wait_for_selector('#bookContinue')
    pg.evaluate('old.click();oldAll.click()')
    assert pg.evaluate("""()=>{const s=JSON.parse(localStorage.be_meta_v1);
        return s.book.claimed['0-25']&&s.dia===start.dia+50&&s.ticketsH===start.h+1}""")
    pg.tap('#bookContinue')
    assert pg.inner_text('[data-bk="0-25"]') == '✓ Abgeholt'
    # Neue 75-%-Etappe und echte gruppenspezifische Ticket-Belohnungen.
    pg.evaluate('setHave(0,12);setHave(1,20);setHave(2,16);BEMETA.render()')
    assert pg.inner_text('#bookAll') == 'Alle abholen (8)'
    pg.tap('[data-book-tab="1"]')
    check_layout()
    assert pg.locator('[data-bk="1-75"]').is_enabled()
    assert pg.locator('[data-bk="1-100"]').is_disabled()
    pg.wait_for_timeout(350)
    pg.screenshot(path=str(Path(OUT)/f'sammelbuch_{w}.png'))
    pg.evaluate("window.oldAll=document.querySelector('#bookAll')")
    pg.tap('#bookAll')
    pg.wait_for_selector('#bookContinue')
    pg.evaluate('oldAll.click()')
    assert '8 Etappen geschafft' in pg.inner_text('#rewardModal')
    assert 'Sammlerrahmen freigeschaltet' in pg.inner_text('#rewardModal')
    assert 'Titel „Sammler“ erreicht' in pg.inner_text('#rewardModal')
    assert pg.evaluate("""()=>{const s=JSON.parse(localStorage.be_meta_v1);
        return Object.keys(s.book.claimed).length===9&&s.dia===start.dia+1050&&
               s.ticketsH===start.h+3&&s.ticketsB===start.b+6&&s.faT===start.f+11}""")
    pg.wait_for_timeout(400)
    assert pg.evaluate('document.querySelector("#rewardModal .s4-reward-grid").scrollWidth<=document.querySelector("#rewardModal .s4-reward-grid").clientWidth+2')
    box=pg.locator('#bookContinue').bounding_box()
    assert box['height']>=43 and box['y']+box['height']<=h-2, box
    pg.screenshot(path=str(Path(OUT)/f'sammelbeute_{w}.png'))
    pg.tap('#bookContinue')
    assert not pg.locator('#bookAll').count()
    # Genau die freigeschaltete Profilkosmetik kann ausgerüstet werden.
    pg.tap('[data-a=ruest]')
    pg.tap('[data-x=frame]')
    assert pg.get_attribute('[data-e="Sammlerrahmen"]','data-o') == '1'
    pg.tap('[data-e="Sammlerrahmen"]')
    assert pg.evaluate('JSON.parse(localStorage.be_meta_v1).extra.frame==="Sammlerrahmen"')
    pg.evaluate('BEMETA.MODALS.profil()')
    assert pg.locator('#pfCv.bookFrame').count() == 1
    assert pg.inner_text('.bookTitle') == '★ Sammler'
    pg.wait_for_timeout(400)
    assert pg.evaluate('document.querySelector("#mbody").scrollWidth<=document.querySelector("#mbody").clientWidth+2')
    pg.screenshot(path=str(Path(OUT)/f'sammlerprofil_{w}.png'))
    pg.tap('#mx')
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    pg.evaluate("BEMETA.S.tab='ausr';BEMETA.S.asub='buch';BEMETA.render()")
    assert not pg.locator('#bookAll').count()
    assert pg.evaluate("Object.keys(BEMETA.S.book.claimed).length===9&&BEMETA.S.extra.frame==='Sammlerrahmen'")
    # Altprofil: 25, 50, 100 bereits bezahlt. Nur 75 ist neu.
    pg.evaluate("""keys=>{
        const {S,render}=BEMETA;
        S.owned=Object.fromEntries(keys[0].map(k=>[k,1]));
        S.compOwn={};S.fa={};S.book={claimed:{'0-25':1,'0-50':1,'0-100':1}};
        window.legacy={dia:S.dia,h:S.ticketsH};
        render();
    }""", keys)
    pg.tap('[data-book-tab="0"]')
    assert pg.inner_text('#bookAll') == 'Alle abholen (1)'
    for t in (25,50,100):
        assert pg.locator(f'[data-bk="0-{t}"]').is_disabled()
    pg.tap('#bookAll')
    assert pg.evaluate("""()=>{const s=JSON.parse(localStorage.be_meta_v1);
       return s.dia===legacy.dia+150&&s.ticketsH===legacy.h+3&&Object.keys(s.book.claimed).length===4}""")
    assert 'Sammlerrahmen freigeschaltet' not in pg.inner_text('#rewardModal')
    assert 'Titel „Sammler“ erreicht' not in pg.inner_text('#rewardModal')
    pg.tap('#bookContinue')
    assert not pg.locator('#bookAll').count()
    assert not errors, errors
    pg.close()
    print(f'{w} × {h}: Sammelbuch, Etappen, Altprofil, Speichern und Profil OK', flush=True)


if __name__ == '__main__':
    Path(OUT).mkdir(exist_ok=True)
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            for w,h in [(360,640),(430,932)]:
                pruefen(b,url,w,h)
            b.close()
    finally:
        srv.shutdown()
