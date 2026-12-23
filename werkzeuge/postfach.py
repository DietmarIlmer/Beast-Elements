"""Prüft Postgeschenke, Login-Verknüpfung und Liga im Handyformat."""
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
    assert pg.is_visible('#topPost .dot')
    pg.tap('#topPost')
    assert 'Bronze' in pg.inner_text('.mail')
    assert 'Tag 1 · 100 Diamanten' in pg.inner_text('.mail')
    pg.wait_for_timeout(400)
    assert pg.evaluate("""() => {
        const {dia,ticketsH}=BEMETA.S;
        window.initial={dia,ticketsH};
        window.old=document.querySelector('#mlAll');
        const body=document.querySelector('#mbody');
        return body.scrollWidth<=body.clientWidth &&
            [...body.querySelectorAll('button')].every(x=>x.offsetHeight>=44);
    }""")
    pg.screenshot(path=str(Path(OUT) / f'post_{w}.png'))
    if w == 360:
        pg.tap('[data-ml="m1"]')
        pg.evaluate('window.old.click()')
        assert pg.is_visible('#topPost .dot')
        assert pg.evaluate("""() => {
            const s=JSON.parse(localStorage.be_meta_v1);
            return s.mailCl.m1&&!s.mailCl.m2&&s.dia===initial.dia+300&&s.ticketsH===initial.ticketsH+5;
        }""")
        pg.tap('#rewardDone')
        pg.tap('[data-ml="m2"]')
    else:
        pg.tap('#mlAll')
        pg.evaluate('window.old.click()')
        assert '500 Diamanten · 5 Helden-Tickets' in pg.inner_text('.mail-head')
    assert not pg.is_visible('#topPost .dot')
    assert pg.evaluate("""() => {
        const s=JSON.parse(localStorage.be_meta_v1);
        return s.mailCl.m1&&s.mailCl.m2&&s.dia===initial.dia+500&&s.ticketsH===initial.ticketsH+5;
    }""")
    pg.tap('#rewardDone')
    pg.tap('#mailLogin')
    pg.tap('[data-ld="1"]')
    pg.tap('#rewardDone')
    pg.tap('#mx')
    assert 'Morgen · 3 Helden-Tickets' in pg.inner_text('.mail')
    assert pg.evaluate('BEMETA.S.dia===initial.dia+600')
    pg.wait_for_timeout(1750)
    pg.screenshot(path=str(Path(OUT) / f'post_erhalten_{w}.png'))
    pg.tap('#mx')
    assert not pg.locator('#mbody').count()
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    assert not pg.is_visible('#topPost .dot')
    pg.tap('#topPost')
    assert not pg.locator('#mlAll,[data-ml]').count()
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.login={day:4,claimed:{1:1,2:1}};S.arena.pts=1575;
        MODALS.post();
    }""")
    assert 'Tag 3 · 20 Schmiedehämmer' in pg.inner_text('.mail')
    assert 'Gold' in pg.inner_text('.mail') and '425 bis Diamant' in pg.inner_text('.mail')
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.login={day:7,claimed:{1:1,2:1,3:1,4:1,5:1,6:1,7:1}};S.arena.pts=2600;
        MODALS.post();
    }""")
    assert 'Alle sieben Geschenke abgeholt' in pg.inner_text('.mail')
    assert 'Höchste Liga' in pg.inner_text('.mail')
    # Älterer Spielstand mit bereits abgeholtem Willkommenspaket.
    pg.evaluate('BEMETA.S.mailCl={m1:1};BEMETA.saveGame()')
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    assert pg.is_visible('#topPost .dot')
    pg.tap('#topPost')
    assert not pg.locator('#mlAll,[data-ml="m1"]').count()
    pg.evaluate('window.before=BEMETA.S.dia')
    pg.tap('[data-ml="m2"]')
    assert pg.evaluate('BEMETA.S.dia===before+200')
    assert not pg.is_visible('#topPost .dot')
    assert not errors, errors
    pg.close()
    print(f'{w} × {h} Postfach OK')


srv, url = server()
try:
    Path(OUT).mkdir(exist_ok=True)
    with sync_playwright() as pw:
        b = browser(pw)
        for size in [(360, 640), (390, 844), (430, 932)]:
            pruefen(b, url, *size)
        b.close()
finally:
    srv.shutdown()
