"""Erste Story-Welle mit Touch, echter Heldenwahl und manueller Fähigkeit."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT


def tippe(pg, selector):
    # Die beiden Startknöpfe pulsieren. Wie auf dem Handy die Mitte antippen.
    box = pg.locator(selector).bounding_box()
    pg.touchscreen.tap(box['x'] + box['width']/2, box['y'] + box['height']/2)


def pruefen(b, url, w, h, pick, skill):
    pg = b.new_page(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.locator('#picks .pick').nth(pick).tap()
    pg.tap('#pickGo')
    pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
    tippe(pg, '#enter')
    pg.wait_for_function("BE3D.playing && __g.st==='play' && __g.phase==='bau'")
    pg.evaluate('window.__hold=true')
    assert not pg.locator('#coachEl').count()
    assert pg.evaluate("""() => {
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        return rect('#toast').right+5<rect('#quitBtn').left && rect('#toast').left>0;
    }""")
    tippe(pg, '#fightB')
    pg.evaluate('__g.sim(.1)')
    assert 'Welle 1' in pg.locator('#toast').text_content()
    assert pg.locator('#hint').get_attribute('data-guide') == 'move'
    pg.screenshot(path=str(Path(OUT) / f'ziehen_{w}.png'))

    touch = pg.context.new_cdp_session(pg)
    for event, y in [('touchStart', h*.6), ('touchMove', h*.6-66)]:
        touch.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=[dict(x=100, y=y)]))
    before = pg.evaluate('__g.hero.obj.position.z')
    pg.evaluate('__g.sim(.35)')
    assert pg.evaluate('__g.hero.obj.position.z') < before-.35
    assert not pg.locator('#hint').is_visible()
    touch.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    pg.evaluate('__g.sim(.1)')
    assert not pg.locator('#hint').is_visible()  # noch kein Gegner
    pg.evaluate('__g.sim(1.2)')
    assert pg.evaluate('__g.n>0')
    assert not pg.locator('#hint').is_visible()  # Gegner noch außerhalb des Bilds
    pg.evaluate('''() => {
        for(let i=0;i<50&&!document.querySelector('#hint[data-guide="skill"]');i++)
            __g.sim(.2);
    }''')
    assert pg.locator('#hint').get_attribute('data-guide') == 'skill'
    assert skill in pg.locator('#hint').text_content()
    assert pg.evaluate("""() => {
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const tip=rect('#hint'),button=rect('#sk1');
        return tip.left>=0 && tip.right+12<button.left && tip.bottom<=innerHeight &&
               Math.abs(tip.y+tip.height/2-button.y-button.height/2)<3;
    }""")
    pg.screenshot(path=str(Path(OUT) / f'faehigkeit_{w}.png'))
    tippe(pg, '#sk1')
    pg.evaluate('__g.sim(.1)')
    assert pg.evaluate('__g.hero.s1>0')
    assert not pg.locator('#hint').is_visible()
    tippe(pg, '#quitBtn')
    pg.wait_for_function('!BE3D.playing')
    assert not errors, errors
    pg.close()
    print(f'{w} × {h} {skill} OK')


srv, url = server()
try:
    with sync_playwright() as pw:
        b = browser(pw)
        for args in [(360, 640, 0, 'Donnerschlag'), (430, 932, 1, 'Feuerstoß'), (390, 844, 2, 'Wasserbombe')]:
            pruefen(b, url, *args)
        b.close()
finally:
    srv.shutdown()
