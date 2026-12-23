"""Menürahmen, Karten und Rückwege mit Touch prüfen."""
from schnelltest import browser, server, sync_playwright

srv, url = server()
with sync_playwright() as p:
    b = browser(p)
    pg = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.set_default_timeout(10000)
    # Der Test betätigt bewusst Entwicklerschalter, die normale Spieler nicht sehen.
    pg.goto(url+'?dev=1')
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready')
    for w, h in [(360, 640), (390, 844), (430, 932)]:
        pg.set_viewport_size(dict(width=w, height=h))
        for tab in ['fa', 'ausr', 'zieh', 'unter', 'gilde', 'home']:
            pg.tap(f'#nav [data-tab="{tab}"]')
            pg.wait_for_timeout(700)
            assert pg.evaluate("""()=>[...document.querySelectorAll('#view,.menuBar,.seg')]
                .every(e=>e.scrollWidth<=e.clientWidth+2)"""), (w, tab)
            if tab in ('fa', 'ausr', 'zieh'):
                pg.tap('#backHome')
                assert pg.is_visible('#nav .on[data-tab=home]')
            if tab in ('unter', 'gilde'):
                bad = pg.evaluate("""()=>[...document.querySelectorAll('#view .plate')].filter(e=>{
                    const r=e.getBoundingClientRect(),s=e.closest('.scene').getBoundingClientRect();
                    return r.left<s.left||r.right>s.right||r.bottom>s.bottom||r.top<s.top||
                      document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.spot')!==e.closest('.spot')
                }).map(e=>e.textContent)""")
                assert not bad, (w, tab, bad)
        for menu, selector, back in [('modi', '[data-k=arena] .plate', '#aX'),
                                     ('modi', '[data-k=dorf] .plate', '#vX'),
                                     ('events', '[data-ev=event]', '#evX')]:
            pg.evaluate('m=>BEMETA.MODALS[m]()', menu)
            pg.tap('#mbody '+selector)
            assert not pg.is_visible('#mx')
            pg.tap(back)
            pg.wait_for_selector('#mbody '+selector)
            pg.tap('#mx')
        pg.evaluate("()=>BEMETA.MODALS.profil()")
        pg.wait_for_selector('[data-pm=menu]')
        pg.eval_on_selector('#mbody', 'el=>el.scrollTop=120')
        pg.tap('[data-pm=menu]')
        assert pg.get_attribute('#scrim', 'data-motion') == 'forward'
        for selector, key, off in [('#sndT', 'be_mute', '1'), ('#musT', 'be_mus', '0')]:
            pg.tap(selector)
            assert pg.get_attribute(selector, 'aria-checked') == 'false'
            assert pg.evaluate('k=>localStorage.getItem(k)', key) == off
            pg.tap(selector)
            assert pg.get_attribute(selector, 'aria-checked') == 'true'
        pg.tap('[data-mm=konto]')
        pg.tap('#mx')
        assert pg.is_visible('#musT')
        pg.tap('.prefs summary')
        pg.tap('#adf')
        assert pg.is_visible('#prv')
        assert pg.get_attribute('#scrim', 'data-motion') == 'refresh'
        pg.tap('#adf')
        pg.tap('#mx')
        assert pg.is_visible('[data-pm=menu]')
        assert pg.get_attribute('#scrim', 'data-motion') == 'back'
        if w == 360:
            assert pg.eval_on_selector('#mbody', 'el=>el.scrollTop') > 0
        pg.tap('[data-pm=freunde]')
        star = pg.locator('[data-f]').first
        old = star.get_attribute('aria-pressed')
        star.tap()
        assert star.get_attribute('aria-pressed') != old
        pg.tap('#mx')
        assert pg.is_visible('[data-pm=menu]')
        pg.tap('#mx')
        assert not pg.is_visible('#mx')
        pg.evaluate("()=>BEMETA.MODALS.daily()")
        pg.tap('[data-go="3"]')
        assert not pg.is_visible('#mx')
        pg.tap('#aX')
        pg.wait_for_selector('[data-go="3"]')
        pg.tap('#mx')
        print(w, 'OK')
    assert not errors, errors
    b.close()
srv.shutdown()
