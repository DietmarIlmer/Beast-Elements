#!/usr/bin/env python3
"""Beast Elements – Schnelltest im Browser.

Startet einen kleinen Webserver für den Spielordner, öffnet das Spiel in Chromium (Handy-Format),
klickt bis in einen Story-Kampf, ruft den Boss und meldet Fehler aus der Konsole.
Bilder landen in schnelltest_bilder/.

Voraussetzung:  pip install playwright  und  playwright install chromium
Aufruf (im Ordner BeastElements):  python3 werkzeuge/schnelltest.py
Rückgabe: 0 = alles in Ordnung, 1 = Fehler gefunden.
"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'schnelltest_bilder')
IGNORE = ('fonts.googleapis', 'fonts.gstatic', 'favicon.ico')   # Schriften aus dem Netz und fehlendes Favicon sind egal
WEBGL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']


class Leise(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def server():
    h = functools.partial(Leise, directory=ROOT)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f'http://127.0.0.1:{s.server_address[1]}/'


def browser(p):
    for opts in ({}, {'channel': 'chrome'}, {'executable_path': '/usr/bin/google-chrome'}):
        try:
            return p.chromium.launch(headless=True, args=WEBGL, **opts)
        except Exception:
            pass
    sys.exit('Kein Chromium gefunden: bitte "playwright install chromium" ausführen.')


def main():
    if not os.path.exists(os.path.join(ROOT, 'models', 'schimpanse.glb.txt')):
        print('Hinweis: models/ fehlt (liegt in Teil 2 des Pakets). Ohne Modelle startet der 3D-Kampf nicht.')
    os.makedirs(OUT, exist_ok=True)
    srv, url = server()
    fehler = []
    with sync_playwright() as p:
        b = browser(p)
        ctx = b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=1, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and not any(s in m.text + str(m.location) for s in IGNORE) and fehler.append(m.text[:300]))
        pg.on('pageerror', lambda e: fehler.append('Skriptfehler: ' + str(e)[:300]))
        pg.on('response', lambda r: r.status >= 400 and not any(s in r.url for s in IGNORE) and fehler.append(f'{r.status} {r.url}'))

        def schritt(name, js=None, warten=0):
            if js:
                pg.evaluate(js)
            if warten:
                pg.wait_for_timeout(warten)
            pg.screenshot(path=os.path.join(OUT, name + '.png'))
            print('  Bild:', name + '.png')

        print('Lade', url)
        pg.goto(url, wait_until='load', timeout=60000)
        pg.wait_for_timeout(7000)
        # Der erste Autosave darf die Heldenwahl nicht überspringen.
        assert pg.locator('#starter').is_visible()
        assert pg.evaluate("localStorage.getItem('be_meta_v1') === null")
        pg.reload()
        pg.wait_for_selector('#pickGo')
        schritt('1_start')
        for index, key in [(1, 'luchs'), (2, 'otter'), (0, 'schimpanse')]:
            pg.locator('#picks .pick').nth(index).tap()
            pg.locator('#pickGo').tap()
            saved = pg.evaluate("JSON.parse(localStorage.be_meta_v1)")
            assert saved['main'] == key and saved['starterReady'] and saved['lv'] == 1
            if index:
                # Bestandsprofil ohne neues Feld muss erhalten bleiben.
                pg.evaluate('''() => {
                    const old = JSON.parse(localStorage.be_meta_v1);
                    delete old.starterReady;
                    old.gold = 12345;
                    old.lvChests['1-1'] = 3;
                    localStorage.be_meta_v1 = JSON.stringify(old);
                    // Vor dem Neuladen das Profil unverändert lassen.
                    Object.assign(BEMETA.S, old);
                    delete BEMETA.S.starterReady;
                }''')
                pg.reload()
                pg.wait_for_function("() => window.BEMETA && BEMETA.S.starterReady")
                assert not pg.locator('#starter').is_visible()
                assert pg.evaluate("BEMETA.S.main") == key
                assert pg.evaluate("BEMETA.S.gold === 12345 && BEMETA.S.lvChests['1-1'] === 3")
                with pg.expect_navigation():
                    pg.evaluate("BEMETA.resetGame()")
                pg.wait_for_selector('#pickGo')
        pg.wait_for_function("() => window.BE3D && BE3D.ready", timeout=60000)
        if pg.get_by_text('Überspringen').count():
            pg.get_by_text('Überspringen').first.click()
            pg.wait_for_timeout(800)
        schritt('2_menue')
        geklickt = pg.evaluate("""() => { const b = [...document.querySelectorAll('#meta button')]
            .find(e => e.offsetParent && /^\\s*Start/.test(e.textContent)); if (b) { b.click(); return true; } return false; }""")
        if not geklickt:
            fehler.append('Start-Knopf im Menü nicht gefunden')
        try:
            pg.wait_for_function("() => window.BE3D && BE3D.playing && window.__g && __g.st === 'play'", timeout=30000)
            schritt('3_kampf', '() => { __g.startKampf(); __g.sim(6); }', 1200)
            schritt('4_boss', '() => { __g.bossNow({chase: 1}); }', 5000)
            schritt('5_boss_kampf', '() => __g.sim(4)', 800)
        except Exception as e:
            fehler.append('Story-Kampf startete nicht: ' + str(e).split('\n')[0][:200])
        b.close()
    srv.shutdown()
    if fehler:
        print(f'FEHLER ({len(fehler)}):')
        for f in fehler[:30]:
            print('  -', f)
        return 1
    print('OK: keine Fehler in der Konsole.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
