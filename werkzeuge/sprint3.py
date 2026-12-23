"""Sprint 3: Mobile Fantasy-Unterscreens, echte Auszahlungen und Spielstand.
Keine Käufe, nur lokale Testprofile und vorhandene virtuelle Belohnungen.
"""
from pathlib import Path
from schnelltest import browser,server,sync_playwright,OUT

def test(pg,url,w):
    pg.set_default_timeout(60000)
    pg.set_default_navigation_timeout(90000)
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.on('response', lambda r: errors.append(f'{r.status}: {r.url}') if r.status>=400 and r.url.startswith(url) and 'favicon' not in r.url else None)
    pg.goto(url,wait_until='domcontentloaded')
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    def ev(s):return pg.evaluate(s)
    def modal(k):ev(f'BEMETA.MODALS.{k}()')
    def back():pg.tap('#mx')
    def photo(k):pg.screenshot(path=str(Path(OUT)/f'sprint3_{k}_{w}.png'))
    def check_layout(name):
        pg.wait_for_selector('.s3-scene')
        bad=ev("""()=>{const body=document.querySelector('#mbody'),s=body.querySelector('.s3-scene'),r=body.getBoundingClientRect();
          const errs=[];if(body.scrollWidth>body.clientWidth+2)errs.push('body '+body.scrollWidth+'/'+body.clientWidth);
          for(const e of s.querySelectorAll('button:not([disabled]),.s3-day,.s3-platform,.s3-cell,.s3-pass-card,.s3-event-card,.s3-item')){
            const q=e.getBoundingClientRect();if(q.left<r.left-1||q.right>r.right+1||e.scrollWidth>e.clientWidth+2)errs.push(e.className+': '+q.left+' '+q.right+' '+e.scrollWidth+'/'+e.clientWidth);
          }
          return errs}""")
        assert not bad,(w,name,bad)
        pg.wait_for_function("""()=>[...document.querySelectorAll('.s3-scene img:not([loading=lazy])')].every(e=>e.complete&&e.naturalWidth>0)""")
        assert ev(r"""()=>![...document.querySelectorAll('.s3-scene')].some(e=>/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u.test(e.textContent))""")
    # Real 1x, 10x, guards, exact credited reward, pity, persisted receipt after reload.
    ev("""()=>{const s=BEMETA.S;s.marks=11;s.dia=250;s.glDia=0;s.pity=249;s.glPh=124;s.glCloud=false;s.glReceipt=null;s.compOwn.phoenix=0;window.beforeSlot={hammer:s.hammers,dia:s.dia,ess:s.essenz,picks:s.mine.picks,stones:s.stones};BEMETA.MODALS.glueck()}""")
    check_layout('machine');photo('machine')
    if w==360:
        ev("""()=>{window.landOrder=[];const reels=document.querySelector('.s3-machine');new MutationObserver(records=>{for(const r of records){const t=r.target;if(t.matches('.s3-reel.landed')&&!r.oldValue.includes('landed'))landOrder.push(+t.querySelector('[data-reel]').dataset.reel)}}).observe(reels,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true})}""")
    ev("""()=>{const r=Math.random;Math.random=()=>.01;try{document.querySelector('#spin').click();document.querySelector('#spin').click()}finally{Math.random=r}}""")
    assert ev("""()=>{const s=BEMETA.S;return s.marks===10&&s.hammers===beforeSlot.hammer+1&&s.glCloud&&s.compOwn.phoenix===1&&s.pity===0&&s.glPh===0&&s.glReceipt.n===1&&JSON.parse(localStorage.be_meta_v1).glReceipt.jackpot}""")
    if w==360:
        assert pg.locator('.s3-machine.spinning').count()
    pg.wait_for_selector('#glReceiptDone',timeout=6000);photo('win')
    if w==360:assert ev('JSON.stringify(landOrder)')=='[0,1,2]',ev('landOrder')
    assert 'Hauptpreis' in pg.inner_text('#rewardModal')
    assert 'Gewitterwolke freigeschaltet' in pg.inner_text('#rewardModal')
    ev("document.querySelector('#mx').click()");modal('glueck')
    assert pg.is_visible('#glReceiptDone') and pg.is_disabled('#spin')
    pg.reload(wait_until='domcontentloaded');pg.wait_for_function('window.BE3D && BE3D.ready && BEMETA.S.starterReady',timeout=60000);modal('glueck')
    assert pg.is_visible('#glReceiptDone');assert ev('BEMETA.S.marks')==10
    pg.tap('#glReceiptDone')
    assert ev('BEMETA.S.glReceipt===null')
    ev("""()=>{const r=Math.random;Math.random=()=>.5;window.ess0=BEMETA.S.essenz;try{document.querySelector('#spin10').click()}finally{Math.random=r}}""")
    pg.wait_for_selector('#glReceiptDone',timeout=6000)
    assert ev("""()=>{const s=BEMETA.S;return s.marks===0&&s.essenz===ess0+50&&s.glReceipt.items.length===1&&s.glReceipt.items[0].count===50&&s.pity===10}""")
    pg.tap('#glReceiptDone');assert pg.is_disabled('#spin10') and pg.is_disabled('#spin')
    before=ev('BEMETA.S.dia');pg.tap('#buyM')
    assert ev('BEMETA.S.dia')==before-100 and ev('BEMETA.S.marks')==1 and ev('BEMETA.S.glDia')==1
    if w==360:
        # Leaving while the reels are still moving must not create stale
        # popups, lose a prize, or charge a second mark.
        ev("""()=>{const r=Math.random;Math.random=()=>.01;try{document.querySelector('#spin').click()}finally{Math.random=r}}""")
        assert pg.locator('.s3-machine.spinning').count()
        back();pg.wait_for_timeout(1750)
        assert not pg.locator('#rewardModal').count()
        assert ev("BEMETA.S.marks===0&&BEMETA.S.glReceipt.n===1")
        modal('glueck');assert pg.is_visible('#glReceiptDone')
        pg.tap('#glReceiptDone')
    if w==390:
        ev("""()=>{const s=BEMETA.S;s.pity=249;window.ess0=s.essenz;const r=Math.random;Math.random=()=>.01;try{document.querySelector('#spin').click()}finally{Math.random=r}}""")
        pg.wait_for_selector('#glReceiptDone')
        assert ev("BEMETA.S.essenz===ess0+20&&BEMETA.S.glReceipt.items.some(x=>x.label.includes('Duplikat'))")
        pg.tap('#glReceiptDone')
        ev('BEMETA.S.glDia=10;BEMETA.MODALS.glueck()');assert pg.is_disabled('#buyM')
    back()
    # Jackpot is actually selectable as the existing 3D mount, not merely a toast.
    ev("BEMETA.S.tab='ausr';BEMETA.S.asub='ruest';BEMETA.render()")
    pg.tap('#statsB')
    def lightning():
        return ev("""()=>{const e=[...document.querySelectorAll('#mbody .stat span')].find(x=>x.textContent.includes('Blitzschaden'));return parseFloat(e.nextElementSibling.textContent.replace(',','.'))}""")
    blitz0=lightning()
    back()
    pg.tap('[data-x=veh]')
    assert pg.get_attribute('[data-e="Gewitterwolke"]','data-o')=='1'
    pg.tap('[data-e="Gewitterwolke"]');assert ev("BEMETA.S.extra.veh==='Gewitterwolke'")
    back();pg.tap('#statsB');assert abs(lightning()-blitz0-20)<.01;back()
    # Day 1–6 in time order; Mandrill only claimable on day 7.
    ev("BEMETA.S.login={day:3,claimed:{1:1,2:1}};BEMETA.MODALS.dtab='login';BEMETA.MODALS.dailyHub()")
    check_layout('login');photo('login')
    assert pg.locator('.s3-login-grid [data-ld]').evaluate_all('es=>es.map(e=>+e.dataset.ld)')==[1,2,3,4,5,6]
    assert pg.is_disabled('[data-ld="1"]') and pg.is_disabled('[data-ld="7"]')
    assert pg.locator('.s3-hero-day').bounding_box()['y'] < pg.viewport_size['height'], 'Mandrill außerhalb des sichtbaren Bereichs'
    ham=ev('BEMETA.S.hammers');pg.tap('[data-ld="3"]')
    assert ev('BEMETA.S.hammers')==ham+20 and pg.is_disabled('[data-ld="3"]')
    pg.tap('#rewardDone')
    ev("BEMETA.S.login.day=7;BEMETA.MODALS.dailyHub()")
    pg.tap('[data-ld="7"]');assert ev("BEMETA.S.owned.orang===1&&BEMETA.S.login.claimed[7]")
    pg.tap('#rewardDone')
    back()
    # Old save migration: old production already credited, remaining gets carried.
    ev("""()=>{const s=BEMETA.S;s.arena.ruhm=100;s.kerker={cells:[{n:'Koko',kk:10000},null],last:Date.now()-120000,coins:420,acc:.75};BEMETA.MODALS.kerker()}""")
    check_layout('dungeon');photo('dungeon')
    assert ev("BEMETA.S.arena.ruhm===102&&BEMETA.S.kerker.productionV===1")
    assert ev("BEMETA.S.kerker.cells[0].pending>=.75&&BEMETA.S.kerker.cells[0].pending<.85")
    back()
    ev("BEMETA.S.kerker.last=Date.now()-120000;BEMETA.MODALS.kerker()")
    assert ev("BEMETA.S.arena.ruhm===102&&BEMETA.S.kerker.cells[0].pending>=2.75")
    assert pg.inner_text('#kkC')=='102'
    pg.tap('[data-kcollect="0"]')
    assert ev("BEMETA.S.arena.ruhm===104&&BEMETA.S.kerker.cells[0].pending<1")
    assert pg.is_disabled('[data-kcollect="0"]') and pg.inner_text('#kkC')=='104'
    pg.tap('#rewardDone')
    ev("BEMETA.S.kerker.cells[0].pending=3.25")
    pg.tap('[data-c="0"]');assert ev("BEMETA.S.arena.ruhm===107&&!BEMETA.S.kerker.cells[0]&&BEMETA.S.kerker.carry>=.25")
    assert ev("JSON.parse(localStorage.be_meta_v1).arena.ruhm===107")
    back()
    # Tower genuine trial starts, current action immediately reachable.
    ev("BEMETA.S.tower={floor:9,best:9};BEMETA.MODALS.turm()")
    check_layout('tower');photo('tower')
    assert pg.locator('.s3-platform.current.treasure-floor').count()==1
    assert 'Etage 10' in pg.inner_text('.s3-platform.current')
    assert 'Empfohlen:' in pg.inner_text('.s3-enemy-preview')
    assert ev("""()=>{const b=document.querySelector('#mbody').getBoundingClientRect(),r=document.querySelector('#tFight').getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom+1}""")
    pg.tap('#tFight')
    pg.wait_for_function('BE3D.playing && __g && __g.st==="choose"',timeout=60000)
    # Quit before reward, no progress consumed. Existing game quit path.
    pg.locator('#lvC .lc').first.tap()
    pg.wait_for_function('__g.st==="play"')
    pg.tap('#quitBtn')
    pg.wait_for_selector('#tFight',timeout=12000)
    assert ev("BEMETA.S.tower.floor===9")
    back()
    # Pass purchases not executed: set owned in isolated test save and claim.
    ev("BEMETA.S.passes.monat=false;BEMETA.S.priv=false;BEMETA.S.adFree=false;BEMETA.MODALS.ptab='p';BEMETA.MODALS.pass()")
    check_layout('passes');photo('passes')
    assert pg.locator('[data-buy]').count()==3 and not pg.locator('[data-cl]').count()
    back()
    ev("BEMETA.S.passes.monat=true;BEMETA.S.passes.claimedM=false;BEMETA.MODALS.pass()")
    dia=ev('BEMETA.S.dia');pg.tap('[data-cl=M]')
    assert ev('BEMETA.S.dia')==dia+100 and pg.is_disabled('[data-cl=M]')
    pg.tap('#rewardDone')
    pg.tap('[data-pt=s]');check_layout('season');photo('season')
    ev("BEMETA.S.season.lv=5;BEMETA.S.season.prem=true;BEMETA.MODALS.pass()")
    n=ev('BEMETA.S.ticketsH');pg.tap('[data-sf="5"]');assert ev('BEMETA.S.ticketsH')==n+2 and pg.is_disabled('[data-sf="5"]')
    pg.tap('#rewardDone')
    dia=ev('BEMETA.S.dia');pg.tap('[data-sp="5"]');assert ev('BEMETA.S.dia')==dia+150 and pg.is_disabled('[data-sp="5"]')
    pg.tap('#rewardDone')
    ev("BEMETA.S.fund.bought=true;BEMETA.S.ch=9")
    pg.tap('[data-pt=f]');check_layout('fund');photo('fund')
    assert pg.is_disabled('[data-fc="10"]')
    dia=ev('BEMETA.S.dia');pg.tap('[data-fc="8"]');assert ev('BEMETA.S.dia')==dia+1200 and pg.is_disabled('[data-fc="8"]')
    pg.tap('#rewardDone')
    back()
    # Calendar: active jump to machine; future entries no shortcut to wrong boss.
    modal('kalender');check_layout('calendar');photo('calendar')
    pg.tap('[data-calfilter=future]');assert pg.locator('[data-ce]').count()==0
    check_layout('future')
    pg.tap('[data-calfilter=now]');pg.tap('[data-ce=gm]');assert pg.is_visible('#spin')
    back();back()
    # Inventory drawer is local to the sheet, quantity and open actions remain real.
    ev("BEMETA.S.bag.truheG=1;BEMETA.S.bag.truheJ=0;BEMETA.MODALS.btab='mat';BEMETA.MODALS.beutel()")
    check_layout('bag');photo('bag')
    pg.tap('[data-bdetail="0"]');assert 'Schmiedehämmer' in pg.inner_text('.s3-drawer');photo('drawer')
    pg.tap('#bagCloseDetail');assert not pg.locator('.s3-drawer').count()
    pg.tap('[data-bt=tru]');assert pg.locator('.s3-item').count()==1
    pg.tap('[data-bdetail="0"]');gold=ev('BEMETA.S.gold');pg.tap('#bagOpenDetail')
    assert ev('BEMETA.S.gold')==gold+25000 and ev('BEMETA.S.bag.truheG')==0
    pg.tap('#chestDone');assert not pg.locator('.s3-item').count()
    back()
    # Persisted midnight rollover resets the existing daily pass claim.
    ev("BEMETA.S.calendarDay--;BEMETA.saveGame()")
    pg.reload(wait_until='domcontentloaded');pg.wait_for_function('window.BE3D && BE3D.ready && BEMETA.S.starterReady',timeout=60000)
    assert ev("BEMETA.S.passes.monat&&!BEMETA.S.passes.claimedM&&BEMETA.S.glCloud&&BEMETA.S.fund.claimed[8]&&BEMETA.S.login.claimed[7]")
    assert not errors,errors
    print(w,'Slot-Animation und gespeicherter Gewinn, Login, Kerker, Turmkampf, Pässe, Kalender und Beutel OK',flush=True)

if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as p:
            b=browser(p)
            for w,h in [(360,640),(390,844),(430,932)]:
                ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='no-preference' if w==360 else 'reduce')
                test(ctx.new_page(),url,w)
                ctx.close()
            b.close()
    finally:srv.shutdown()
