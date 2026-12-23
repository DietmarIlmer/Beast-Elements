"""Regression: deckende Menüwechsel und screengebundene Meldungen (Touch)."""
from schnelltest import browser, server, sync_playwright


def no_toast(pg):
    assert pg.locator('#toastRoot .toast').count() == 0
    assert pg.locator('#toastRoot').count() == 1


def toast_in(pg, dest, text):
    pg.wait_for_selector('#toastRoot .toast')
    assert text in pg.inner_text('#toastRoot .toast')
    assert pg.evaluate("""dest=>{
        const r=document.querySelector('#toastRoot'),h=document.querySelector(dest);
        if(r.parentNode!==h)return false;
        const box=r.getBoundingClientRect();
        const body=h.querySelector(':scope > :is(#view,.body,.scr-body,.pop-b)');
        const after=h.querySelector(':scope > :is(#nav,.scr-tabs)');
        const head=h.querySelector(':scope > :is(.top,.menuBar,.pop-t)');
        return box.width>0&&box.left>=0&&box.right<=innerWidth+1&&
            (!head||head.getBoundingClientRect().bottom<=box.top+1)&&
            (!body||body.getBoundingClientRect().bottom<=box.top+1)&&
            (!after||box.bottom<=after.getBoundingClientRect().top+1);
    }""", dest), (dest, pg.evaluate("document.querySelector('#toastRoot').parentElement.outerHTML.slice(0,200)"))


def solid(pg, selector):
    pg.wait_for_selector(selector)
    assert pg.eval_on_selector(selector, """el=>{
        const s=getComputedStyle(el),b=el.getBoundingClientRect();
        return s.opacity==='1'&&s.animationName==='none'&&s.transform==='none'&&
            b.left>=-1&&b.right<=innerWidth+1;
    }"""), selector


def switch_sheet(pg, selector):
    # Direkt im Klick und im ersten Animationsbild prüfen, nicht erst nach dem Warten.
    assert pg.evaluate("""sel=>{
        const old=document.querySelector('#scrim');
        document.querySelector(sel).click();
        const next=document.querySelector('#scrim');
        if(!next)return !old?.isConnected;
        const sheet=next.querySelector('.sheet'),head=sheet.querySelector('header');
        const b=head.getBoundingClientRect(),s=getComputedStyle(sheet);
        return next!==old&&!old?.isConnected&&s.opacity==='1'&&s.animationName==='none'&&
            s.transform==='none'&&getComputedStyle(next).backgroundColor==='rgb(16, 46, 42)'&&
            document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('.sheet')===sheet;
    }""", selector), selector
    if pg.locator('#scrim .sheet').count():
        solid(pg, '#scrim .sheet')
        solid(pg, '#mbody')


def pruefen(pg, url):
    errors=[]
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
    # Begleiter -> Home; Abenteuer -> Turm und zurück; keine alte Schicht.
    pg.evaluate('BEMETA.MODALS.begl()')
    solid(pg, '#scrim .sheet')
    switch_sheet(pg, '#mx')
    solid(pg, '#view')
    pg.evaluate('BEMETA.MODALS.modi()')
    switch_sheet(pg, '#mbody [data-k=turm] .plate')
    assert 'Turm' in pg.inner_text('#scrim header')
    switch_sheet(pg, '#mx')
    assert 'Abenteuer' in pg.inner_text('#scrim header')
    switch_sheet(pg, '#mx')
    # Ausrüstung, Helm, Turm und Sammelbuch.
    pg.tap('#nav [data-tab=ausr]')
    pg.tap('[data-a=ruest]')
    solid(pg, '#view')
    switch_sheet(pg, '[data-g="0"]')
    switch_sheet(pg, '#mx')
    pg.tap('[data-a=tuerme]')
    solid(pg, '#view')
    switch_sheet(pg, '#asub [data-t]')
    switch_sheet(pg, '#mx')
    pg.tap('[data-a=buch]')
    solid(pg, '#view')
    pg.tap('[data-a=ruest]')
    switch_sheet(pg, '[data-g=w]')
    switch_sheet(pg, '#mx')
    # Gildenmeldung bleibt unter dem Inhalt und verschwindet beim Zurückgehen.
    pg.evaluate("""()=>{BEMETA.S.gold=0;BEMETA.S.guild.don.g=false;BEMETA.S.tab='gilde';BEMETA.render()}""")
    pg.tap('#view [data-k=home] .plate')
    pg.tap('#dG')
    toast_in(pg, '.sheet', 'Nicht genug Gold')
    pg.wait_for_timeout(1150)
    pg.tap('#dG')
    pg.wait_for_timeout(900)
    toast_in(pg, '.sheet', 'Nicht genug Gold')
    # Der alte Timer darf die neue Meldung nicht entfernen.
    assert not pg.locator('#toastRoot .toast-out').count()
    switch_sheet(pg, '#mx')
    no_toast(pg)
    # Eine neu erzeugte Meldung auf demselben Menü hat ihren eigenen Timer/Fade.
    pg.tap('#view [data-k=home] .plate')
    pg.tap('#dG')
    toast_in(pg, '.sheet', 'Nicht genug Gold')
    assert pg.evaluate("""()=>new Promise(resolve=>{
        const msg=document.querySelector('#toastRoot .toast');
        const timer=setTimeout(()=>{obs.disconnect();resolve(false)},2800);
        const obs=new MutationObserver(()=>{
            if(msg.classList.contains('toast-out')){
                clearTimeout(timer);obs.disconnect();
                resolve(getComputedStyle(msg).transitionProperty==='opacity'&&msg.isConnected);
            }
        });
        obs.observe(msg,{attributes:true,attributeFilter:['class']});
    })"""), 'Fade-Phase fehlt'
    pg.wait_for_selector('#toastRoot .toast', state='detached', timeout=3500)
    no_toast(pg)
    switch_sheet(pg, '#mx')
    # Ein verdienter Stufenaufstieg darf nach einem schnellen Rückweg kein
    # anderes Menü öffnen. Die tatsächliche Gutschrift bleibt erhalten.
    pg.evaluate("""()=>{const s=BEMETA.S;s.gold=10000;s.guild.don.g=false;
        s.pxp=Math.round(18*Math.pow(s.lv,1.5)+50)-1;BEMETA.render()}""")
    pg.tap('#view [data-k=home] .plate')
    before=pg.evaluate('[BEMETA.S.lv,BEMETA.S.ticketsH,BEMETA.S.dia]')
    pg.evaluate("""()=>{document.querySelector('#dG').click();document.querySelector('#mx').click();
        document.querySelector('#nav [data-tab=home]').click()}""")
    pg.wait_for_timeout(500)
    assert not pg.locator('#scrim').count()
    no_toast(pg)
    assert pg.evaluate('[BEMETA.S.lv,BEMETA.S.ticketsH,BEMETA.S.dia]')==[before[0]+1,before[1]+1,before[2]+50]
    # Bleibt der Spieler im gleichen Menü, wird die bestehende Level-Prämie gezeigt.
    pg.evaluate("""()=>{const s=BEMETA.S;s.gold=10000;s.guild.don.g=false;s.tab='gilde';
        s.pxp=Math.round(18*Math.pow(s.lv,1.5)+50)-1;BEMETA.render()}""")
    pg.tap('#view [data-k=home] .plate')
    pg.tap('#dG')
    pg.wait_for_selector('#scrim[aria-label^="Spielerlevel"],#scrim .sheet[aria-label^="Spielerlevel"]')
    no_toast(pg)
    switch_sheet(pg, '#mx')
    if pg.locator('#mx').count():switch_sheet(pg, '#mx')
    # Abholen nach Dialogschluss erzeugt eine neue, nicht überlagernde Meldung.
    pg.tap('#nav [data-tab=home]')
    pg.evaluate("()=>{BEMETA.S.offline=Date.now()-120000;BEMETA.MODALS.offline()}")
    pg.tap('#claim')
    assert pg.is_visible('#rewardModal')
    pg.tap('#rewardDone')
    pg.tap('#nav [data-tab=ausr]')
    no_toast(pg)
    # Ein zweiter Dialog entfernt die alte Meldung, nicht das Belohnungsfenster.
    pg.evaluate("()=>{BEMETA.S.offline=Date.now()-120000;BEMETA.MODALS.offline()}")
    pg.tap('#claim')
    assert pg.is_visible('#rewardModal')
    pg.evaluate('BEMETA.MODALS.offline()')
    assert not pg.locator('#rewardModal').count()
    no_toast(pg)
    assert pg.is_visible('#claim')
    pg.tap('.pop-hint')
    # Vollbild-Untermenü: Toast überlebt ein Neurendern desselben Tabs,
    # wird beim anderen Tab entfernt.
    pg.evaluate('BEMETA.MODALS.modi()')
    pg.tap('#mbody [data-k=dorf] .plate')
    solid(pg, '#villScr')
    assert pg.locator('#phone>.screen:not(.hidden)').count()==1
    # Keine echte Produktionszeit verstreichen lassen, wenn WebGL im Test langsam läuft.
    pg.evaluate("()=>{for(const p of BEMETA.S.vil.plots)if(p.t)p.t=Date.now();document.querySelector('#vAll').click()}")
    toast_in(pg, '#villScr', 'sammeln')
    pg.tap('[data-vt=bew]')
    no_toast(pg)
    pg.tap('#vX')
    assert pg.locator('#phone>.screen:not(.hidden)').count()==0
    switch_sheet(pg, '#mx')
    # Eine echte Ziehung behält ihre eigene Bühne, alte Meldungen verschwinden.
    pg.tap('#nav [data-tab=zieh]')
    pg.evaluate("()=>{BEMETA.S.ticketsH=0;BEMETA.render()}")
    pg.tap('[data-p=held][data-n="1"]')
    toast_in(pg, '#phone', 'Nicht genug')
    pg.evaluate("()=>{BEMETA.S.ticketsH=1;BEMETA.render()}")
    pg.tap('[data-p=held][data-n="1"]')
    pg.wait_for_selector('#reveal')
    no_toast(pg)
    assert pg.is_visible('#rvOk')
    for _ in range(3):
        if not pg.locator('#reveal').count():break
        pg.tap('#rvOk')
    assert pg.locator('#reveal').count()==0
    no_toast(pg)
    assert not errors, errors


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as p:
            b=browser(p)
            for w,h in [(360,640),(390,844),(430,932)]:
                pg=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,
                              reduced_motion='no-preference')
                pruefen(pg,url)
                print(w,'Menüwechsel, Toasts, Ziehung OK',flush=True)
                pg.close()
            b.close()
    finally:
        srv.shutdown()
