"""Arena: dieselbe Wertung mit/ohne Animation, Abbruch, Speicherstand und Ligaprämien."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT

SNAP = """() => {
    const s=BEMETA.S,a=s.arena;
    return {pts:a.pts,ruhm:a.ruhm,done:a.done,fights:a.fights,best:a.bestPts,
            log:a.log,claims:a.leagueClaims,dia:s.dia,pxp:s.pxp,lv:s.lv,
            streak:s.arenaStreak,record:s.arenaRecord,chest:a.chest,
            daily:s.dailies[3][1],weekly:s.weekly[3][1]};
}"""
SAVE = """() => {
    const s=JSON.parse(localStorage.be_meta_v1),a=s.arena;
    return {pts:a.pts,ruhm:a.ruhm,done:a.done,fights:a.fights,best:a.bestPts,
            log:a.log,claims:a.leagueClaims,dia:s.dia,pxp:s.pxp,lv:s.lv,
            streak:s.arenaStreak,record:s.arenaRecord,chest:a.chest,
            daily:s.dailies[3][1],weekly:s.weekly[3][1]};
}"""


def open_arena(pg):
    pg.evaluate('BEMETA.MODALS.arena()')
    pg.wait_for_selector('#eventScr:not(.hidden)')


def layout(pg):
    assert pg.evaluate("""() => [...document.querySelectorAll('#eventScr .scr-body,#eventScr .menuBar,#eventScr .ar-league')]
        .every(e=>e.scrollWidth<=e.clientWidth+2)""")
    for btn in pg.locator('#eventScr [data-arclaim], #eventScr #arSkip, #eventScr #arOk').all():
        if btn.is_visible():
            assert btn.bounding_box()['height'] >= 44


def setup_opponent(pg, strong=False):
    pg.evaluate("""strong => {
        const s=BEMETA.S, a=s.arena;
        a.tab='kampf';
        a.opps=[{n:strong?'Felsprobe':'Blattprobe',hero:s.main,
            kk:Math.round(BEMETA.stats().kk*(strong?2.5:.55)),pts:990,win:18}];
        BEMETA.saveGame();
    }""", strong)
    open_arena(pg)


def pruefen(b, url, w, h, skip):
    pg=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
    pg.set_default_timeout(60000)
    pg.set_default_navigation_timeout(90000)
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.goto(url,wait_until='domcontentloaded')
    pg.tap('#pickGo')
    if pg.locator('#tSkip').is_visible(): pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    pg.evaluate("""() => {
        Math.random=()=>.5;
        const s=BEMETA.S,a=s.arena;
        Object.assign(a,{pts:990,ruhm:0,fights:2,done:4,chest:false,log:[],tab:'kampf'});
        delete a.bestPts;delete a.leagueClaims; // Altes Profil ohne neue Felder.
        s.dia=100;s.pxp=0;s.arenaStreak=0;s.arenaRecord=0;
        BEMETA.saveGame();
    }""")
    setup_opponent(pg)
    before=pg.evaluate(SNAP)
    assert before['best']==990 and before['claims']=={}
    pg.evaluate("window.oldFight=document.querySelector('[data-of]')")
    if skip:
        # Keep the replay's visual RAF paused just for the skip test. The actual
        # arenaPlan, payout and persisted combat result still execute unchanged.
        pg.evaluate("""()=>{window.savedRAF=window.requestAnimationFrame;window.requestAnimationFrame=cb=>document.querySelector('#arSkip')&&cb.name==='fr'?0:savedRAF.call(window,cb)}""")
    pg.locator('[data-of]').first.tap()
    pg.wait_for_selector('#arSkip',state='visible')
    layout(pg)
    result=pg.evaluate(SNAP)
    assert result==pg.evaluate(SAVE) # Noch bevor das Ergebnis gezeigt wird.
    assert result['pts']==1008 and result['best']==1008
    assert result['log'][0]==[True,'Blattprobe',18,30]
    assert result['ruhm']==30 and result['fights']==1 and result['done']==5
    assert result['pxp']==before['pxp']+10
    assert result['streak']==1 and result['record']==1
    assert result['daily']>=before['daily'] and result['weekly']>=before['weekly']
    pg.evaluate('oldFight.click()')
    assert result==pg.evaluate(SNAP)
    pg.evaluate("window.oldSkip=document.querySelector('#arSkip')")
    pg.screenshot(path=str(Path(OUT)/f'arena_kampf_{w}.png'))
    if skip:
        pg.tap('#arSkip')
        pg.evaluate('()=>{window.requestAnimationFrame=window.savedRAF;}')
    pg.wait_for_selector('#arOk',timeout=22000)
    assert 'Sieg!' in pg.locator('.ar-result').inner_text()
    assert 'Aufstieg: Silber' in pg.locator('.ar-result').inner_text()
    layout(pg)
    pg.screenshot(path=str(Path(OUT)/f'arena_sieg_{w}.png'))
    pg.evaluate('oldSkip.click()')
    assert pg.evaluate(SNAP)==result
    pg.tap('#arOk')
    assert pg.locator('#arLeagueLink').is_visible()
    # Tageskiste wird sofort gespeichert, auch bei erneutem alten Button.
    pg.evaluate("window.oldChest=document.querySelector('#arChest')")
    pg.tap('#arChest')
    chest=pg.evaluate(SNAP)
    assert chest['chest'] and chest['ruhm']==130 and chest['dia']==150
    assert chest==pg.evaluate(SAVE)
    pg.evaluate('oldChest.click()')
    assert pg.evaluate(SNAP)==chest
    assert pg.locator('#rewardModal [data-item=ruhm][data-count="100"]').count()==1
    pg.tap('#rewardDone')
    # Niederlage verlassen, während das Replay läuft.
    pg.tap('#aX')
    setup_opponent(pg,True)
    pg.tap('[data-of]')
    pg.wait_for_selector('#arSkip')
    defeat=pg.evaluate(SNAP)
    assert defeat['log'][0]==[False,'Felsprobe',-8,12]
    assert defeat['pts']==1000 and defeat['best']==1008
    assert defeat['fights']==0 and defeat['done']==6 and defeat['streak']==0
    assert defeat==pg.evaluate(SAVE)
    pg.evaluate("window.oldSkip=document.querySelector('#arSkip')")
    pg.tap('[data-at=liga]')
    pg.evaluate('oldSkip.click()')
    assert defeat==pg.evaluate(SNAP) and not pg.locator('#arOk').count()
    assert 'Simulierte Rangliste' in pg.locator('#eventScr').inner_text()
    assert 'Saison endet' not in pg.locator('#eventScr').inner_text()
    assert pg.locator('[data-arclaim=Silber]').is_enabled()
    assert pg.locator('[data-arclaim=Gold]').is_disabled()
    layout(pg)
    pg.screenshot(path=str(Path(OUT)/f'arena_liga_{w}.png'))
    pg.tap('#aX')
    # Auch ein Abstieg unter die Schwelle darf die bereits verdiente Prämie nicht nehmen.
    pg.evaluate("BEMETA.S.arena.pts=990;BEMETA.S.arena.tab='liga';BEMETA.saveGame()")
    open_arena(pg)
    pg.evaluate("window.oldClaim=document.querySelector('[data-arclaim=Silber]')")
    pg.tap('[data-arclaim=Silber]')
    claim=pg.evaluate(SNAP)
    assert claim['best']==1008 and claim['claims']=={'Silber':True}
    assert claim['ruhm']==defeat['ruhm']+150 and claim['dia']==defeat['dia']+50
    assert claim==pg.evaluate(SAVE)
    pg.evaluate('oldClaim.click()')
    assert pg.evaluate(SNAP)==claim
    pg.reload(wait_until='domcontentloaded')
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    pg.evaluate('Math.random=()=>.5')
    pg.evaluate("BEMETA.S.arena.tab='liga'")
    open_arena(pg)
    assert pg.locator('[data-arclaim=Silber]').is_disabled()
    assert pg.evaluate(SNAP)==claim
    # Zusätzliche Kämpfe kosten erst nach der ausdrücklichen Bestätigung.
    pg.tap('#aX')
    pg.evaluate('BEMETA.S.arena.pts=3;BEMETA.saveGame()')
    setup_opponent(pg,True)
    before_paid=pg.evaluate(SNAP)
    pg.tap('[data-of]')
    pg.wait_for_selector('#arPay')
    assert pg.evaluate(SNAP)==before_paid
    pg.tap('#arCancel')
    assert pg.evaluate(SNAP)==before_paid
    pg.tap('[data-of]')
    pg.evaluate("window.oldPay=document.querySelector('#arPay')")
    pg.tap('#arPay')
    paid=pg.evaluate(SNAP)
    assert paid['dia']==before_paid['dia']-50 and paid['fights']==0
    assert paid['pts']==0 and paid['log'][0]==[False,'Felsprobe',-3,12]
    assert paid==pg.evaluate(SAVE)
    pg.evaluate('oldPay.click()')
    assert pg.evaluate(SNAP)==paid
    pg.tap('#aX')  # Auch ohne Ergebnisanzeige bleibt alles gespeichert.
    pg.reload(wait_until='domcontentloaded')
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    assert pg.evaluate(SNAP)==paid
    # Ruhmesshop und Tageswechsel: kein veralteter Kaufbutton und kein Verlust
    # des höchsten Rangs oder einer abgeholten Aufstiegsprämie.
    pg.evaluate("BEMETA.S.arena.tab='shop'")
    open_arena(pg)
    pg.evaluate("window.oldBuy=document.querySelector('[data-ab=\"6\"]')")
    pg.tap('[data-ab="6"]')
    purchased=pg.evaluate(SNAP)
    assert purchased['ruhm']==paid['ruhm']-60 and purchased['fights']==1
    assert purchased==pg.evaluate(SAVE)
    pg.evaluate('oldBuy.click()')
    assert pg.evaluate(SNAP)==purchased
    pg.tap('#aX')
    pg.evaluate("BEMETA.S.calendarDay-=1;BEMETA.S.arena.tab='kampf';BEMETA.saveGame()")
    open_arena(pg)
    day=pg.evaluate(SNAP)
    assert day['fights']==5 and day['done']==0 and not day['chest']
    assert day['best']==claim['best'] and day['claims']==claim['claims']
    assert day==pg.evaluate(SAVE)
    pg.tap('#aX')
    # Bestehender Spielstand mit hoher Liga: noch nicht abgeholte Stufen zählen.
    pg.evaluate("BEMETA.S.arena.pts=2600;BEMETA.S.arena.tab='liga';BEMETA.saveGame()")
    open_arena(pg)
    assert pg.locator('[data-arclaim=Silber]').is_disabled()
    for league,m,d in [('Gold',250,75),('Diamant',400,100),('Legende',600,150)]:
        previous=pg.evaluate(SNAP)
        pg.tap(f'[data-arclaim={league}]')
        after=pg.evaluate(SNAP)
        assert after['ruhm']==previous['ruhm']+m and after['dia']==previous['dia']+d
        assert after['claims'][league] and after==pg.evaluate(SAVE)
        pg.tap('#rewardDone')
    assert len(pg.evaluate(SNAP)['claims'])==4
    assert not errors,errors
    pg.close()
    print(f'{w} × {h}, {"Überspringen" if skip else "Replay"}: Arena, Liga und Speichern OK',flush=True)
    return result


if __name__=='__main__':
    Path(OUT).mkdir(exist_ok=True)
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            replay=pruefen(b,url,360,640,False)
            skip=pruefen(b,url,430,932,True)
            assert replay==skip,(replay,skip)
            b.close()
    finally:srv.shutdown()
