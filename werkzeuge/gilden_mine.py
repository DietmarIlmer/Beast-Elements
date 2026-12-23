"""Echte Touch-Abläufe für Gildenhub, Shop, Mine, Patrouille und Boss-Start."""
from schnelltest import browser, server, sync_playwright


def pruefen(pg, url):
    errors=[]
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.add_init_script("localStorage.setItem('be_autof','0')")
    pg.goto(url)
    pg.tap("#pickGo")
    pg.tap("#tSkip")
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""()=>{const s=BEMETA.S;s.guild.coins=1140;Object.assign(s.guild.boss,{tries:2,dealt:.2,dead:0,simT:Date.now()});s.tab='gilde';BEMETA.render();BEMETA.saveGame()}""")
    assert "Dschungelkrone" in pg.inner_text("#view .sc-top")
    pg.tap('#view [data-k="home"] .plate')
    assert pg.is_visible("#dG") and pg.is_visible("#gLevels") and pg.is_visible("#gGift")
    assert pg.locator(".sc-halle,#gbAtk,#gshop,#gboss").count()==0
    pg.tap("#gLevels")
    assert "Gildenstufen" in pg.inner_text("#scrim header")
    pg.tap("#mx")
    assert pg.is_visible("#dG")
    pg.tap("#mx")
    assert not pg.is_visible("#mx")
    pg.tap('#view [data-k="shop"] .plate')
    pg.evaluate("()=>{window.fr=BEMETA.S.hfr?.orang||0;window.oldBuy=document.querySelector('[data-gbuy=orang]')}")
    pg.tap('[data-gbuy=orang]')
    assert pg.evaluate("BEMETA.S.guild.coins===840&&BEMETA.S.hfr.orang===fr+5")
    assert pg.is_disabled('[data-gbuy=orang]')
    assert "840" in pg.inner_text("[data-guild-coins]")
    assert "840" in pg.inner_text("#view .sc-top")
    pg.evaluate("oldBuy.click()")
    assert pg.evaluate("BEMETA.S.guild.coins===840&&JSON.parse(localStorage.be_meta_v1).guild.coins===840")
    for item,price,reward,amount in [("rubin",180,"gems.Rubin",1),("essenz",120,"essenz",50),("steine",150,"stones",10),("kerne",200,"kerne",10)]:
        before=pg.evaluate("BEMETA.S."+reward)
        bal=pg.evaluate("BEMETA.S.guild.coins")
        pg.tap(f'[data-gbuy={item}]')
        assert pg.evaluate("BEMETA.S."+reward)==before+amount
        assert pg.evaluate("BEMETA.S.guild.coins")==bal-price
    pg.tap("#mx")
    pg.tap('#view [data-k="spende"] .plate')
    assert "190 Gildenmünzen" in pg.inner_text("#subv")
    assert "−300" in pg.inner_text("#subv")
    pg.tap("#mx")
    # Ein Reload darf weder den Kauf noch das Guthaben zurücksetzen.
    pg.reload()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("()=>{BEMETA.S.tab='gilde';BEMETA.render()}")
    pg.tap('#view [data-k="shop"] .plate')
    assert pg.locator("[data-gbuy]:disabled").count()==5
    assert pg.evaluate("BEMETA.S.guild.coins===190&&BEMETA.S.guild.shopLog.length===5")
    pg.tap("#mx")
    pg.evaluate("()=>{BEMETA.S.guild.shopBought={};BEMETA.S.guild.coins=100;BEMETA.saveGame();BEMETA.render()}")
    pg.tap('#view [data-k="shop"] .plate')
    assert pg.locator("[data-gbuy]:disabled").count()==5
    pg.tap("#mx")
    pg.evaluate("""()=>{const s=BEMETA.S;s.mine.depth=87;s.mine.picks=50;s.mine.drills=2;s.mine.bombs=2;s.crystals=144;s.mine.grid=Array.from({length:25},(_,i)=>({t:'kristall',hp:1,open:i<5}));s.tab='unter';BEMETA.render()}""")
    assert "87 m" in pg.inner_text("#view .sc-top")
    pg.tap('#view [data-k="mine"] .plate')
    pg.tap('[data-i="5"]')
    pg.wait_for_timeout(350)
    pg.tap('[data-i="6"]')
    pg.wait_for_timeout(350)
    pg.tap('[data-it=drill]')
    pg.tap('[data-i="0"]')
    pg.wait_for_timeout(400)
    assert pg.evaluate("BEMETA.S.mine.depth>87&&BEMETA.S.crystals>144&&BEMETA.S.mine.drills===1")
    pg.tap(".ib")
    assert pg.locator(".ib-pop p").count()==1
    assert "im Beutel unter Material" in pg.inner_text(".ib-pop")
    pg.tap("#infoClose")
    pg.tap("#mx")
    d,c=pg.evaluate("[BEMETA.S.mine.depth,BEMETA.S.crystals]")
    counter=pg.inner_text("#view .sc-top span")
    assert f"Tiefe {d} m" in counter and counter.strip().endswith(str(c)), (d,c,counter)
    assert pg.evaluate("JSON.parse(localStorage.be_meta_v1).crystals")==c
    pg.evaluate("BEMETA.MODALS.beutel()")
    assert "Bomben (Mine)" in pg.inner_text("#mbody") and "Bohrer (Mine)" in pg.inner_text("#mbody")
    pg.tap("#mx")
    pg.evaluate("()=>{BEMETA.S.offline=Date.now()-120000;BEMETA.MODALS.offline()}")
    assert pg.is_enabled("#claim")
    pg.tap("#claim")
    pg.tap("#rewardDone")
    pg.evaluate("BEMETA.MODALS.offline()")
    assert pg.is_disabled("#claim") and "Nichts abzuholen" in pg.inner_text("#claim")
    assert "gold" not in pg.get_attribute("#claim","class")
    assert pg.is_enabled("#quick")
    pg.tap(".pop-hint")
    pg.evaluate("()=>{BEMETA.S.tab='gilde';BEMETA.render()}")
    pg.tap('#view [data-k="boss"] .plate')
    pg.tap("#gbAtk")
    pg.wait_for_selector("#lvup .lc", timeout=60000)
    assert pg.evaluate("BEMETA.S.guild.boss.tries===2")
    assert "1:00" in pg.inner_text("#wave")
    pg.wait_for_timeout(500)
    assert pg.evaluate("BEMETA.S.guild.boss.tries===2")
    # Auch ein gerade anlaufender Karten-Tipp darf nach dem Abbruch nicht verzögert abbuchen.
    pg.evaluate("()=>{document.querySelector('#lvup .lc').click();document.querySelector('#lvR').click()}")
    pg.wait_for_timeout(450)
    assert pg.is_visible("#gbAtk") and "2/2" in pg.inner_text("#gbAtk")
    pg.tap("#gbAtk")
    pg.wait_for_selector("#lvup .lc", timeout=60000)
    pg.locator("#lvup .lc").first.tap()
    pg.wait_for_function("BEMETA.S.guild.boss.tries===1")
    assert pg.evaluate("JSON.parse(localStorage.be_meta_v1).guild.boss.tries===1")
    pg.wait_for_selector("#lvup",state="hidden")
    pg.tap("#quitBtn")
    assert pg.is_visible("#gbAtk") and "1/2" in pg.inner_text("#gbAtk")
    # Tatsächlicher Kampfstart friert den Versuch bereits im Save ein.
    assert pg.evaluate("JSON.parse(localStorage.be_meta_v1).guild.boss.tries===1")
    assert not errors, errors


if __name__=="__main__":
    srv,url=server()
    try:
        with sync_playwright() as p:
            b=browser(p)
            for w,h in [(360,640),(430,932)]:
                pg=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
                pruefen(pg,url)
                print(w,"Gildenhub, Shop, Mine, Boss, Offline OK",flush=True)
                pg.close()
            b.close()
    finally:
        srv.shutdown()
