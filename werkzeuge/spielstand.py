"""Mehrere Tabs dürfen einen neueren oder gelöschten Spielstand nicht überschreiben."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT


def pruefen(b, url, w, h):
    ctx = b.new_context(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True)
    # Diese Tests brauchen nur die Menüs. Der Schnelltest lädt zusätzlich die 3D-Welt.
    ctx.route('**/js/kampf3d.js', lambda r: r.fulfill(content_type='text/javascript', body=''))
    errors = []
    ctx.on('page', lambda pg: pg.on('pageerror', lambda e: errors.append(str(e))))
    a = ctx.new_page()
    a.goto(url)
    a.tap('#pickGo')
    a.tap('#tSkip')
    a.evaluate('BEMETA.S.gold=100; BEMETA.saveGame()')
    saved = 'JSON.parse(localStorage.be_meta_v1)'
    assert a.evaluate(saved + '.gold') == 100

    # Echte storage-Ereignisse im zweiten Tab. Der ältere Tab darf auch beim
    # Verlassen der Seite nichts zurückschreiben oder den neuen Stand löschen.
    second = ctx.new_page()
    second.goto(url)
    second.evaluate('BEMETA.S.gold=500; BEMETA.saveGame()')
    a.wait_for_selector('#saveConflict[open]')
    a.keyboard.press('Escape')
    assert a.locator('#saveConflict[open]').count() == 1
    box = a.locator('#saveConflict button').bounding_box()
    assert box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= w
    assert box['y'] >= 0 and box['y'] + box['height'] <= h
    a.screenshot(path=str(Path(OUT) / f'spielstand_{w}.png'))
    a.evaluate("BEMETA.saveGame(); dispatchEvent(new Event('pagehide')); BEMETA.resetGame()")
    assert second.evaluate(saved + '.gold') == 500
    with a.expect_navigation():
        a.tap('#saveConflict button')
    assert a.evaluate('BEMETA.S.gold') == 500
    assert not a.locator('#saveConflict').count()
    second.close()

    # Nach erfolgreichem Speichern muss auch ein zweiter Ausfall sichtbar sein.
    # Bei mehreren Versuchen während einer Störung nur eine Warnung anzeigen.
    for gold in [600, 700]:
        a.evaluate("""gold => {
            window.writeItem=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value){
                if(key==='be_meta_v1')throw new DOMException('voll','QuotaExceededError');
                return writeItem.call(this,key,value);
            };
            BEMETA.S.gold=gold;BEMETA.saveGame();BEMETA.saveGame();
        }""", gold)
        assert a.evaluate(saved + '.gold') == gold-100
        assert a.locator('#saveWarning').count() == 1
        if gold == 600:
            a.wait_for_timeout(2100)
            assert a.is_visible('#saveWarning')
            assert a.evaluate("""() => {
                const notice=document.querySelector('#saveWarning');
                return notice.scrollWidth<=notice.clientWidth &&
                    notice.getBoundingClientRect().bottom<=document.querySelector('#topPost').getBoundingClientRect().top;
            }""")
            a.tap('#topPost')
            a.tap('#mx')
            a.screenshot(path=str(Path(OUT) / f'speicherfehler_{w}.png'))
        a.evaluate('Storage.prototype.setItem=writeItem;BEMETA.saveGame()')
        assert a.evaluate(saved + '.gold') == gold
        assert not a.locator('#saveWarning').count()
        assert not a.locator('#saveConflict').count()

    # Änderung ohne vorheriges storage-Ereignis, wie bei einem verspäteten
    # Ereignis während pagehide. Ein Löschvorgang muss bestehen bleiben.
    a.evaluate("""() => {
        localStorage.removeItem('be_meta_v1');
        dispatchEvent(new Event('pagehide'));
        BEMETA.saveGame();
    }""")
    assert a.evaluate("localStorage.getItem('be_meta_v1')===null")
    assert a.locator('#saveConflict[open]').count() == 1
    with a.expect_navigation():
        a.tap('#saveConflict button')
    assert a.locator('#starter').is_visible()
    assert not errors, errors
    ctx.close()
    print(f'{w} × {h} Spielstand OK')


Path(OUT).mkdir(exist_ok=True)
srv, url = server()
try:
    with sync_playwright() as pw:
        b = browser(pw)
        for size in [(360, 640), (430, 932)]:
            pruefen(b, url, *size)
        b.close()
finally:
    srv.shutdown()
