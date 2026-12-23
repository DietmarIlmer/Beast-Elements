"""Ziehungen, Detailwechsel und persistierte Truhengewinne prüfen."""
from schnelltest import browser, server, sync_playwright

srv, url = server()
with sync_playwright() as p:
    b = browser(p)
    pg = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.set_default_timeout(15000)
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready')
    pg.evaluate("""()=>{const {S,render}=BEMETA; S.ticketsH=11;S.bag.truheG=2;S.bag.truheJ=1;
        S.tab='zieh';render()}""")
    pg.tap('[data-p=held][data-n="10"]')
    pg.wait_for_selector('#reveal.summoned .starGoal')
    pg.wait_for_timeout(2500)
    assert pg.is_visible('.starGoal')
    state = '()=>{const {ticketsH,owned,hfr}=BEMETA.S;return [ticketsH,owned,hfr]}'
    drawn = pg.evaluate(state)
    assert drawn[0] == 1
    pg.tap('#rvOk')
    assert pg.locator('.prize').count() == 10
    pg.locator('.prize').last.tap()
    pg.wait_for_selector('.starGoal')
    pg.tap('#rvOk')
    pg.tap('#rvOk')
    pg.tap('#rewardDone')
    assert drawn == pg.evaluate(state)
    pg.emulate_media(reduced_motion='reduce')
    pg.tap('[data-p=held][data-n="1"]')
    pg.wait_for_selector('.starGoal')
    pg.tap('#rvOk')
    pg.tap('#rewardDone')
    assert pg.evaluate(state)[0] == 0
    # Nur für die synchrone Ziehung einen festen Zufallswert vorgeben.
    pg.emulate_media(reduced_motion='no-preference')
    pg.evaluate("""()=>{const {S,render}=BEMETA;S.dia=300;S.faT=1;render()}""")
    for kind, roll, rank in [('waffe', .02, 3), ('waffe', .001, 4), ('fa', .01, 5)]:
        pg.evaluate("""([kind,roll])=>{
            const random=Math.random;
            try {
                Math.random=()=>roll;
                document.querySelector('[data-p='+kind+'][data-n="1"]').click();
            } finally { Math.random=random; }
        }""", [kind, roll])
        pg.wait_for_selector(f'#reveal.summoned[data-rank="{rank}"]')
        assert pg.is_visible('.arrival')
        pg.tap('#rvOk')
        pg.tap('#rewardDone')
    assert pg.evaluate('BEMETA.S.dia===0 && BEMETA.S.faT===0')
    pg.evaluate("()=>BEMETA.MODALS.beutel()")
    pg.tap('[data-bt=tru]')
    gold = pg.evaluate('BEMETA.S.gold')
    pg.tap('[data-op=G]')
    assert pg.locator('#rewardModal [data-item=gold][data-count="25000"]').count()==1
    assert pg.locator('.s4-sunburst').count()==1
    saved = 'JSON.parse(localStorage.getItem("be_meta_v1"))'
    assert pg.evaluate(saved+'.gold') == gold+25000
    pg.tap('#nextChest')
    assert not pg.is_visible('#nextChest')
    assert pg.evaluate(saved+'.gold') == gold+50000
    assert pg.evaluate(saved+'.bag.truheG') == 0
    pg.tap('#chestDone')
    gems = pg.evaluate('BEMETA.S.gems')
    pg.tap('[data-op=J]')
    assert pg.locator('#rewardModal [data-count="2"]').count()==1
    after = pg.evaluate(saved+'.gems')
    name, = [k for k in gems if after[k] != gems[k]]
    assert after[name] == gems[name]+2 and name in pg.inner_text('#rewardModal')
    pg.tap('#chestDone')
    pg.tap('#mx')
    pg.evaluate("""()=>{const {S,render}=BEMETA;S.hfr[S.main]=1000;
        S.tab='ausr';S.asub='held';render()}""")
    pg.tap('#evolution')
    pg.tap('#hdUp')
    pg.wait_for_selector('.starWin')
    assert not errors, errors
    print('Belohnungen OK')
    b.close()
srv.shutdown()
