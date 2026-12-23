"""Bezahlte Bonuswahl: echte Touch-Eingaben, altes Profil, Speichern und Doppeltipp."""
from schnelltest import browser, server, sync_playwright


def pruefen(pg, url):
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.tap("#pickGo")
    pg.tap("#tSkip")
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        const s=BEMETA.S;
        s.tab='ausr';s.asub='ruest';s.gold=5000;s.stones=10;
        s.weapon.bon=['Blitzschaden +10 %','Krit +3 %'];delete s.weapon.reforgeCount;
        BEMETA.render();BEMETA.saveGame();
    }""")
    pg.tap('[data-g="w"]')
    assert "1.000 Gold" in pg.inner_text("#reroll") and "2 Schmiedesteine" in pg.inner_text("#reroll")
    pg.evaluate("""()=>{window.oldScrim=document.querySelector('#scrim');window.oldRoll=document.querySelector('#reroll')}""")
    pg.tap("#reroll")
    assert pg.is_visible("#reforgeKeep") and pg.is_visible("#reforgeAccept")
    assert pg.evaluate("""()=>oldScrim===document.querySelector('#scrim')&&BEMETA.S.gold===4000&&BEMETA.S.stones===8&&BEMETA.S.weapon.bon.join('|')==='Blitzschaden +10 %|Krit +3 %'""")
    pg.evaluate("oldRoll.click()")
    assert pg.evaluate("BEMETA.S.gold===4000")
    assert "1.500 Gold" in pg.inner_text(".reforge-compare")
    pg.tap("#reforgeKeep")
    assert pg.evaluate("BEMETA.S.weapon.bon.join('|')==='Blitzschaden +10 %|Krit +3 %'")
    assert "1.500 Gold" in pg.inner_text("#reroll")
    pg.tap("#reforgeSlot")
    pg.tap('[data-reforge-option="1"]')
    assert "Krit +3 %" in pg.inner_text("#reforgeSlot").replace("\xa0", " ")
    pg.tap("#reroll")
    offer = pg.evaluate("BEMETA.S.weapon.reforgeOffer")
    assert offer['index'] == 1 and offer['next'][0] == offer['old'][0] and offer['next'][1] != offer['old'][1]
    assert pg.evaluate("BEMETA.S.gold===2500&&BEMETA.S.stones===5")
    pg.reload()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("()=>{BEMETA.S.tab='ausr';BEMETA.S.asub='ruest';BEMETA.render()}")
    pg.tap('[data-g="w"]')
    assert pg.is_visible("#reforgeAccept")
    assert pg.evaluate("BEMETA.S.weapon.reforgeOffer") == offer
    pg.evaluate("window.oldAccept=document.querySelector('#reforgeAccept')")
    pg.tap("#reforgeAccept")
    pg.evaluate("oldAccept.click()")
    assert pg.evaluate("BEMETA.S.weapon.bon") == offer["next"]
    assert pg.evaluate("BEMETA.S.weapon.reforgeOffer===undefined&&BEMETA.S.weapon.reforgeCount===2&&JSON.parse(localStorage.be_meta_v1).weapon.reforgeCount===2")
    pg.tap("#mx")
    pg.evaluate("()=>{BEMETA.S.stones=0;BEMETA.render()}")
    pg.tap('[data-g="w"]')
    assert pg.is_disabled("#reroll")
    assert pg.evaluate("document.querySelector('#mbody').scrollWidth<=document.querySelector('#mbody').clientWidth+2")
    assert not errors, errors


if __name__ == "__main__":
    srv,url=server()
    try:
        with sync_playwright() as p:
            b=browser(p)
            for w,h in [(360,640),(430,932)]:
                pg=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
                pruefen(pg,url)
                print(w,"Umschmieden OK",flush=True)
                pg.close()
            b.close()
    finally:
        srv.shutdown()
