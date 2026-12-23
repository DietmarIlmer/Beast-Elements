"""3D-Vorschau und Teamwechsel auf der Lichtung mit einem frischen Spielstand."""
from schnelltest import browser, server, sync_playwright


def heldenlichtung(pg, url):
    fehler = []
    pg.on("pageerror", lambda e: fehler.append(str(e)))
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.locator("#friend").tap()
    pg.wait_for_selector(".hcStage .hcStill[hidden]", state="attached")
    assert not pg.locator("[data-step]").count()
    assert "Kettenblitz" in pg.locator(".hcSkill").inner_text()
    pg.emulate_media(reduced_motion="reduce")
    cv = pg.locator(".hcStage canvas")
    pg.wait_for_timeout(600)
    vorher = cv.screenshot()
    box = cv.bounding_box()
    x, y = box["x"]+box["width"]/2, box["y"]+box["height"]/2
    pg.mouse.move(x, y)
    pg.mouse.down()
    pg.mouse.move(x+72, y, steps=4)
    pg.mouse.up()
    assert cv.screenshot() != vorher
    pg.emulate_media(reduced_motion="no-preference")
    pg.locator("#mx").tap()
    pg.evaluate("""() => {
        const s=BEMETA.S;
        s.owned.luchs=3;s.owned.otter=2;s.sup=['luchs',null,null];
    }""")
    pg.locator("#friend").tap()
    pg.locator('[data-step="-1"]').tap()
    assert "Ente" in pg.locator(".hcTitle").inner_text()
    pg.locator("#mx").tap()
    assert pg.evaluate("BEMETA.S.main==='schimpanse' && BEMETA.S.sup[0]==='luchs'")
    pg.locator("#friend").tap()
    pg.locator('[data-step="1"]').tap()
    pg.wait_for_selector(".hcStage .hcStill[hidden]", state="attached")
    assert "Meteor" in pg.locator(".hcSkill").inner_text()
    pg.locator("#hcRank").tap()
    pg.wait_for_selector("#hdUp")
    pg.locator("#mx").tap()
    assert "Roter Panda" in pg.locator(".hcTitle").inner_text()
    assert pg.locator("#hcSelect").evaluate("b=>b.getBoundingClientRect().bottom<=innerHeight")
    pg.locator("#hcSelect").tap()
    assert pg.evaluate("""() => {
        const s=JSON.parse(localStorage.be_meta_v1);
        return s.main==='luchs' && s.sup[0]==='schimpanse' && !s.sup.includes(s.main);
    }""")
    pg.reload()
    pg.wait_for_selector("#friend")
    assert pg.evaluate("BEMETA.S.main==='luchs' && BEMETA.S.sup[0]==='schimpanse'")
    assert not fehler, fehler


if __name__ == "__main__":
    srv, url = server()
    try:
        with sync_playwright() as p:
            b = browser(p)
            page = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
            heldenlichtung(page, url)
            b.close()
            print("heldenlichtung OK")
    finally:
        srv.shutdown()
