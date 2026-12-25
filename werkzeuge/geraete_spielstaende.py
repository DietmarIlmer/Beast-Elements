"""GDD 9 – mobile Kampfstarts und Speicherfehler, nur isolierte Browserprofile.

Zeitmessungen sind Diagnosewerte des CI-Browsers, keine Geräteabnahme.
Wir messen vom echten Start-Tap bis zum ersten dargestellten, spielbaren
Kampf (Lade-Overlay entfernt); der zweite Start ist dieselbe Karte im
selben Browser. Keine Beschleunigung der 3D-Simulation.
"""
from copy import deepcopy
from datetime import datetime, timezone
import json
from schnelltest import browser, server, sync_playwright

KEY = 'be_meta_v1'
NOW = datetime.now(timezone.utc)


def watch(p, errors):
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    p.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    # Konstanter Kalendertag, performance.now() und requestAnimationFrame
    # laufen weiterhin in Echtzeit.
    p.clock.set_fixed_time(NOW)


def load(p, url):
    p.goto(url, wait_until='domcontentloaded')
    p.wait_for_function('window.BEMETA&&window.BE3D?.ready', timeout=120000)


def state(p):
    return p.evaluate("JSON.parse(localStorage.be_meta_v1)")


def page(b, url, size, errors, raw=None):
    opts = dict(viewport=dict(width=size[0], height=size[1]),
                is_mobile=True, has_touch=True, device_scale_factor=1)
    if raw is not None:
        opts['storage_state'] = dict(cookies=[], origins=[dict(
            origin=url.rstrip('/'), localStorage=[dict(name=KEY, value=raw)])])
    ctx = b.new_context(**opts)
    p = ctx.new_page()
    watch(p, errors)
    load(p, url)
    return ctx, p


def ready(p):
    p.wait_for_function("window.BEMETA&&window.BE3D?.ready", timeout=120000)


def start(p):
    assert p.locator('#enter').is_visible()
    p.evaluate("""()=>{
      document.querySelector('#enter').addEventListener('click',()=>{
        window.startTime=performance.now()
      },{capture:true,once:true})
    }""")
    p.locator('#enter').tap(timeout=30000)
    p.wait_for_function("""BE3D.playing&&__g.ready&&__g.phase==='bau'
      && !document.querySelector('#ldCover')""", timeout=120000)
    ms=p.evaluate('Math.round(performance.now()-window.startTime)')
    assert ms > 0
    assert p.locator('#fightB').is_visible()
    assert p.locator('#quitBtn').is_visible()
    return ms


def quit_story(p):
    p.locator('#quitBtn').tap()
    p.wait_for_function("!BE3D.playing&&!document.querySelector('#meta').classList.contains('off')")


def fresh(b, url, size, errors, quota=False):
    ctx,p = page(b,url,size,errors)
    try:
        # Der Autosave darf ein Profil ohne gewählten Helden NICHT erzeugen.
        assert p.locator('#starter').is_visible()
        assert p.evaluate("localStorage.getItem('be_meta_v1')===null")
        p.locator('#picks .pick').first.tap()
        p.locator('#pickGo').tap()
        if p.locator('#tSkip').count():
            p.locator('#tSkip').tap()
        assert state(p)['starterReady'] and state(p)['main']=='schimpanse'
        before=state(p)
        p.evaluate('BEMETA.MODALS.loginHome()')
        p.locator('[data-ld="1"]').tap()
        assert p.locator('#rewardModal').is_visible()
        assert state(p)['dia']==before['dia']+100 and state(p)['login']['claimed']['1']==1
        # Quittung ist bereits gebucht: Reload vor dem Schließen darf nicht erneut auszahlen.
        p.reload(wait_until='domcontentloaded')
        ready(p)
        assert not p.locator('#starter').is_visible()
        p.evaluate('BEMETA.MODALS.loginHome()')
        assert p.locator('[data-ld="1"]').is_disabled()
        assert state(p)['dia']==before['dia']+100
        p.evaluate("document.querySelector('#scrim')?.click()")
        if p.locator('#tSkip').count():
            p.locator('#tSkip').tap()

        cold=start(p)
        quit_story(p)
        warm=start(p)
        print(f'{size[0]}x{size[1]}: erster Start {cold} ms, warm {warm} ms (CI-Browser)')
        if quota:
            # Fehler IM 3D-Kampf: alter Speicher bleibt unverändert, Warnung muss sichtbar sein.
            prev=state(p)
            p.evaluate("""()=>{
              window.originalSet=Storage.prototype.setItem;
              Storage.prototype.setItem=function(k,v){
                if(k==='be_meta_v1')throw new DOMException('Test: Speicher voll','QuotaExceededError');
                return originalSet.call(this,k,v);
              };
              BEMETA.S.gold+=13;BEMETA.saveGame();
            }""")
            assert state(p)==prev
            assert p.locator('#saveWarning').is_visible(), 'Speicherwarnung im 3D-Kampf unsichtbar'
            assert p.locator('#saveWarning').evaluate("""e=>{
              const r=e.getBoundingClientRect();
              return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight
            }""")
            p.evaluate("Storage.prototype.setItem=originalSet;BEMETA.saveGame()")
            assert state(p)['gold']==prev['gold']+13 and not p.locator('#saveWarning').count()
            print('Schreibfehler im Kampf: Hinweis sichtbar, alter Stand erhalten, erneuter Save OK')
        quit_story(p)
        if quota:
            # Der Hinweis ist ein Overlay und verändert auch das Home-Layout nicht.
            box=p.locator('#enter').bounding_box()
            p.evaluate("""()=>{
              Storage.prototype.setItem=function(k,v){
                if(k==='be_meta_v1')throw new DOMException('Test: Speicher voll','QuotaExceededError');
                return originalSet.call(this,k,v);
              };
              BEMETA.saveGame();
            }""")
            assert p.locator('#saveWarning').is_visible()
            assert p.locator('#enter').bounding_box()==box
            p.evaluate("Storage.prototype.setItem=originalSet;BEMETA.saveGame()")
            assert not p.locator('#saveWarning').count()
            print('Speicherwarnung auf Home: Startbutton ohne Layoutsprung')
        result=state(p)
        assert result['sta']==before['sta']-10
        # Story-Eintritt gibt Spieler-EP; reguläre Levelaufstiege bringen je 50
        # Diamanten und ein Helden-Ticket. Nicht mit doppelter Login-Buchung verwechseln.
        ups=result['lv']-before['lv']
        assert result['dia']==before['dia']+100+50*ups, (result['dia'],before['dia'],ups)
        assert result['ticketsH']==before['ticketsH']+ups and result['login']['claimed']['1']==1
        p.reload(wait_until='domcontentloaded')
        ready(p)
        assert state(p)['sta']==result['sta'] and state(p)['pxp']==result['pxp']
        assert state(p)['dia']==result['dia'] and state(p)['login']==result['login']
        return result
    finally:
        ctx.close()


def legacy_and_conflict(b, url, base, errors):
    # Repräsentativer Altstand mit Welt 7 und bereits erwirtschaftetem Besitz.
    # Neuere Markierungen fehlen gezielt, aber die Altwerte bleiben erhalten.
    old=deepcopy(base)
    for k in ('starterReady','keptModes','storyComplete','launchChoices','pity2'):
        old.pop(k,None)
    old.update(ch=7,lvl=4,lv=26,gold=123456,dia=987,sta=21,
               owned={'schimpanse':3,'erdmann':2,'hase':1},
               sup=['erdmann','hase',None],comp=['fliege',None,None],
               compOwn={'fliege':2},clv={'fliege':6},cfr={'fliege':15},
               tower={'floor':20,'best':20},lvChests={'1-10':3,'6-10':3,'7-1':2},
               hfr={'erdmann':31},sagaCount=6,tab='home')
    old['fa']['welle']={'q':1,'st':2,'fr':123}
    old['fa'].pop('flut',None)
    old['guild']['tech']['krallen']=3
    old['guild']['coins']=234
    old['gear'][0]['lvl']=23
    ctx,p=page(b,url,(390,844),errors,json.dumps(old))
    try:
        assert not p.locator('#starter').is_visible()
        restored=state(p)
        fields=('ch','lvl','lv','gold','dia','sta','owned','sup','comp','compOwn',
                'clv','cfr','tower','lvChests','hfr','sagaCount','gear','weapon','login')
        for k in fields:
            assert restored[k]==old[k], (k,restored[k],old[k])
        assert restored['guild']['tech']['krallen']==3 and restored['guild']['coins']==234
        assert restored['fa']['flut']==old['fa']['welle'] and 'welle' not in restored['fa']
        assert restored['starterReady'] and 'modi' in restored['keptModes']
        p.reload(wait_until='domcontentloaded')
        ready(p)
        assert all(state(p)[k]==restored[k] for k in fields)
        print('Altprofil Welt 7: Inventar, Helfer, Fähigkeit, Fortschritt nach zwei Ladevorgängen erhalten')

        # Zweiter Tab schreibt; der ältere Tab darf auch beim Hintergrundwechsel
        # nicht mit seinen veralteten Werten überschreiben.
        other=ctx.new_page()
        watch(other,errors)
        load(other,url)
        other.evaluate('BEMETA.S.gold+=11;BEMETA.saveGame()')
        latest=state(other)
        assert latest['gold']==old['gold']+11
        p.wait_for_selector('#saveConflict[open]')
        p.evaluate("""()=>{
          BEMETA.S.gold-=111;
          window.dispatchEvent(new PageTransitionEvent('pagehide'));
          BEMETA.saveGame();
        }""")
        assert state(other)==latest and state(p)==latest
        other.close()
        p.locator('#saveConflict button').tap()
        ready(p)
        p.wait_for_function("!document.querySelector('#saveConflict')")
        assert state(p)['gold']==latest['gold'] and p.evaluate('BEMETA.S.gold')==latest['gold']
        print('Tab-Konflikt: kein Überschreiben, Wiederladen übernimmt aktuelleren Stand')
    finally:
        ctx.close()


def unreadable(b,url,errors):
    raw='{"broken":'
    ctx,p=page(b,url,(390,844),errors,raw)
    try:
        # Auch eine Starterwahl nach einer beschädigten Datei darf sie
        # nicht überschreiben. Nur ein isolierter Test, kein echtes Profil.
        p.locator('#pickGo').tap()
        p.evaluate('BEMETA.saveGame()')
        p.wait_for_timeout(4500)  # auch nach Autosave und Ende der Toast-Dauer
        assert p.evaluate("localStorage.getItem('be_meta_v1')")==raw
        assert p.locator('#saveWarning').is_visible()
        print('Unlesbarer Stand: Originalbytes geschützt und dauerhafter Hinweis sichtbar')
    finally:
        ctx.close()


if __name__=='__main__':
    srv,url=server()
    errors=[]
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            try:
                base=fresh(b,url,(360,740),errors,quota=True)
                fresh(b,url,(430,932),errors)
                legacy_and_conflict(b,url,base,errors)
                unreadable(b,url,errors)
            finally:
                print('Browserfehler',errors)
                b.close()
        assert not errors
    finally:
        srv.shutdown()
