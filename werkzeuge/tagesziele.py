"""Prüft Tagesaufgaben, Truhen, Tageswechsel und gespeicherte Saison-EP."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT


def pruefen(b, url, w, h):
    pg = b.new_page(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.route('**/js/kampf3d.js', lambda r: r.fulfill(content_type='text/javascript', body=''))
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.lv=20;S.pxp=0;S.season.xp=90;
        S.dailies.slice(0,3).forEach(d=>d[1]=d[2]);
        window.initial=JSON.parse(JSON.stringify(S));
        MODALS.daily();
    }""")
    assert '3.000' in pg.inner_text('.qlist')
    assert '5.000 Gold' in pg.inner_text('#mbody')
    assert '3 Aufgaben + 1 Truhe' in pg.inner_text('.dayCollect')
    assert pg.locator('#dayAll').bounding_box()['height'] >= 44
    assert pg.evaluate("document.querySelector('#mbody').scrollWidth<=document.querySelector('#mbody').clientWidth")
    pg.wait_for_timeout(350)
    pg.screenshot(path=str(Path(OUT) / f'ziele_{w}.png'))
    if w == 360:
        for i in range(3):
            pg.tap(f'.qlist [data-i="{i}"]')
            pg.tap("#rewardDone")
        pg.tap('[data-ch="3"]')
        pg.tap('#rewardDone')
    else:
        pg.evaluate("window.old=document.querySelector('#dayAll')")
        pg.tap('#dayAll')
        pg.evaluate('window.old.click()')
        pg.tap('#rewardDone')
    # Noch im selben Menü, ohne Autosave oder Seitenwechsel.
    assert pg.evaluate("""() => {
        const s=JSON.parse(localStorage.be_meta_v1),i=initial;
        return s.gold===i.gold+8000&&s.stones===i.stones+5&&s.mine.picks===i.mine.picks+5&&
            s.faT===i.faT+3&&s.dia===i.dia+20&&s.pxp===111&&s.dcm[3]&&!s.dcm[6]&&
            s.season.lv===2&&s.season.xp===20&&Object.keys(s.dailyClaimed).length===3;
    }""")
    assert 'Noch 3 Aufgaben' in pg.inner_text('.dayCollect')
    pg.evaluate("""() => {
        BEMETA.S.dailies.forEach(t=>t[1]=t[2]);
        BEMETA.MODALS.daily();
    }""")
    assert '6 Aufgaben + 2 Truhen' in pg.inner_text('.dayCollect')
    pg.tap('#dayAll')
    assert not pg.locator('#dayAll').count()
    assert pg.locator('#rewardModal [data-item=xp][data-count="375"]').count()==1
    pg.tap('#rewardDone')
    pg.tap('.dayReceipt summary')
    assert 'Juwelen-Truhe' in pg.inner_text('.dayReceipt')
    assert '375 EP' in pg.inner_text('.dayReceipt')
    pg.screenshot(path=str(Path(OUT) / f'tagesbeute_{w}.png'))
    assert pg.evaluate("""() => {
        const s=JSON.parse(localStorage.be_meta_v1),i=initial;
        return s.gold===i.gold+13000&&s.stones===i.stones+23&&s.dia===i.dia+100&&
            s.kerne===i.kerne+8&&s.guild.coins===i.guild.coins+20&&s.faT===i.faT+5&&
            s.bag.truheG===i.bag.truheG+1&&s.bag.truheJ===i.bag.truheJ+1&&
            s.marks===i.marks+3&&s.ticketsH===i.ticketsH+1&&s.weekly[0][1]===1&&
            s.pxp===486&&s.season.xp===80&&Object.keys(s.dcm).length===3;
    }""")
    pg.evaluate("BEMETA.S.season.xp=235;BEMETA.saveGame()")
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    pg.evaluate("BEMETA.MODALS.daily()")
    assert pg.evaluate('BEMETA.S.season.lv===4&&BEMETA.S.season.xp===35&&BEMETA.S.pxp===486')
    assert 'Heute alles geschafft' in pg.inner_text('.dayCollect')
    assert not pg.locator('#dayAll').count()
    # Eine noch offene Aufgabe von gestern darf heute nichts auszahlen.
    assert pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.dailyClaimed={};S.dcm={};MODALS.daily();
        S.calendarDay--;
        const gold=S.gold;
        document.querySelector('#dayAll').click();
        return S.gold===gold&&!Object.keys(S.dailyClaimed).length&&!document.querySelector('#dayAll');
    }""")
    # Bei einer Sammelabholung über die letzte Saisonstufe hinaus
    # steigen Spielerlevel und Saison nur um den tatsächlich verdienten Betrag.
    assert pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.lv=1;S.pxp=60;S.season.lv=29;S.season.xp=95;
        S.dailies[0][1]=1;MODALS.daily();
        const dia=S.dia,tickets=S.ticketsH;
        document.querySelector('#dayAll').click();
        const s=JSON.parse(localStorage.be_meta_v1);
        return s.season.lv===30&&s.season.xp===0&&s.lv===2&&s.pxp===12&&
            s.dia===dia+50&&s.ticketsH===tickets+1;
    }""")
    assert not errors, errors
    pg.close()
    print(f'{w} × {h} Tagesziele OK')


srv, url = server()
try:
    Path(OUT).mkdir(exist_ok=True)
    with sync_playwright() as pw:
        b = browser(pw)
        for size in [(360, 640), (430, 932)]:
            pruefen(b, url, *size)
        b.close()
finally:
    srv.shutdown()
