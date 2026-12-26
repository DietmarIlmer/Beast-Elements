"""Kampfstichprobe GDD 5/7/9, keine manipulierten Treffer oder Siege.

Die Profile entstehen wie in gratisfortschritt.py. Nur dort sind Siege
vorgegeben. Danach kommen sie in neue Browser-Kontexte und spielen echte
Story-Kämpfe mit den eingebauten Auto-Funktionen. Die Kampfzeit ist die
Simulationszeit bei 30 Schritten/s und ohne menschliche Kartenwahlzeit.
Der isolierte Durchbruchstest setzt genau einen Grenzzustand des Lagers.
"""
import json
from pathlib import Path
from gratisfortschritt import SETUP
from schnelltest import browser, server, sync_playwright


PROBE = """
let balanceRng=12345,balanceTime=0;
const balancePlaced=new WeakMap();
window.balanceProbe={
  prepareBuild(){
    if(state!=='play'||phase!=='bau')throw Error('Keine Story-Bauphase');
    if(!autoBau)document.querySelector('#autoBtn').click();
    else autoBuildAll();
  },
  buildReady(){return BP.every(s=>!s.lv||(s.obj&&balancePlaced.get(s)?.join() === [battleId,s.type,s.lv].join()));},
  startBuild(){if(!this.buildReady())throw Error('Gebäude noch nicht geladen');document.querySelector('#fightB').click();},
  tick(seconds){
    const original=Math.random;
    Math.random=()=>{balanceRng=(Math.imul(balanceRng,1664525)+1013904223)>>>0;return balanceRng/4294967296};
    try{
      for(let i=0;i<seconds*30;i++){
        if(state==='win'||state==='lose'||state==='menu')break;
        if(state==='choose'){
          const buttons=Array.from(document.querySelectorAll('#lvC .lc'));
          if(!buttons.length)throw Error('Keine Karte angeboten');
          const partner=buttons.find(b=>b.querySelector('.chainBadge'));
          if(picks<2&&partner)partner.click();
          else buttons[autoScore(activeOffer)].click();
          continue;
        }
        if(state==='play'){
          if(phase==='bau')break;
          if(phase==='kampf'&&!autoF)document.querySelector('#autoF').click();
        }
        step(1/30);balanceTime+=1/30;
      }
    }finally{Math.random=original}
    return this.report();
  },
  report(){
    return {state,phase,wave,waves:WAVES.length,kills,chains,base:Math.max(0,base.hp)/base.max,
      seconds:Math.round(balanceTime),owned:{...own},enemies:enemies.filter(e=>e.hp>0).length,
      queue:spawnQ.length,heroHP:hero.hp/hero.max};
  },
  fatalLeak(last){
    if(phase!=='bau'||state!=='play')throw Error('Kein Story-Start');
    // Ein regulärer letzter Flieger erreicht das Lager bei genau 6 HP.
    // Der echte Durchbruchschaden entscheidet, kein künstlicher Ergebnisaufruf.
    // Dieser Grenzfall betrifft auch normale Läufer.
    startKampf();
    wave=last?WAVES.length:1;
    spawnQ.length=0;
    const e=makeBug('flieger');
    e.g.position.set(0,1.4,Z_BASE-.001);
    base.hp=6;
    step(1/30);
    return this.report();
  }
};
"""


def page(b, errors):
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,
                 timezone_id='Europe/Vienna',reduced_motion='reduce')
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    return p


def ready(p, url):
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)


def profiles(b, url, routes=None):
    snapshots=[]
    # Frühe GDD-KK aus der einfachen Route und spätere aus dem erweiterten
    # Vergleich. Neu erzeugen, damit die Profile mit der Ressourcenkurve
    # des gerade getesteten Commits übereinstimmen.
    if routes is None:
        routes=[(None,[1,7,90],False),(20261225,[30,56,90],False)]
    for seed,days,middle in routes:
        errors=[]
        p=page(b,errors)
        try:
            p.add_init_script("window.now=Date.UTC(2026,0,1,5);Date.now=()=>window.now;window.routeSeed="+
                              ('null' if seed is None else str(seed))+
                              ';window.middleRoute='+('true' if middle else 'false'))
            ready(p,url)
            p.evaluate("""()=>{
              const q=s=>document.querySelector(s);
              q('#picks .pick').click();q('#pickGo').click();q('#tSkip')?.click();q('#scrim')?.click();
            }""")
            p.evaluate(SETUP)
            for day in range(1,max(days)+1):
                state=p.evaluate('d=>dayRun(d)',day)
                if day in days:
                    if middle:
                        print('Mittlere Route – Tag',day,'Welt, Level, KK, Spielerlevel, Gold, Steine, Goldsuche, Mandrill, Finale, Lager, Turm',state)
                    save=p.evaluate("JSON.parse(localStorage.be_meta_v1)")
                    snapshots.append((day,seed,save))
            if middle:
                counts=p.evaluate('routeCounts()')
                assert all(counts[k]>0 for k in ['forge','draw','support','main','plan','companion','tower']),counts
                assert counts['forge']<=84 and counts['tower']<=12,counts
                assert state[8] and state[9]>=2,state
                print('Mittlere Route – reguläre Aktionen',counts)
        finally:
            p.context.close()
        assert not errors,errors
    return snapshots


def open_profile(b,url,save,errors):
    p=page(b,errors)
    source=(Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text()
    anchor='s.obj=o;s.pad.add(o);s.plus.visible=false;'
    assert source.count(anchor)==1
    source=source.replace(anchor,anchor+'balancePlaced.set(s,[battleId,s.type,s.lv]);',1)
    p.route('**/js/kampf3d.js*',lambda route:route.fulfill(body=source+'\n'+PROBE,
                        content_type='application/javascript'))
    p.add_init_script("window.__hold=window.__noAnim=true;"
                      "Date.now=()=>"+str(save['lastSeen'])+";"
                      "localStorage.setItem('be_meta_v1',"+json.dumps(json.dumps(save))+");")
    ready(p,url)
    p.evaluate("""()=>{
      RewardModal.cancel();document.querySelector('#scrim')?.click();
      BEMETA.S.tab='home';BEMETA.render();
    }""")
    return p


def start(p):
    p.locator('#enter').tap()
    p.wait_for_function("BE3D.playing&&__g.ready&&__g.phase==='bau'",timeout=120000)


def finished(p):
    p.wait_for_function("!BE3D.playing&&__g.st==='menu'",timeout=20000)
    assert p.evaluate("!document.body.matches('.wb,.story')&&!document.querySelector('#winFx')")


def battle(p,day,seed,require_win=None):
    before=p.evaluate("""()=>{
      const s=BEMETA.S;return {ch:s.ch,lvl:s.lvl,sta:s.sta,kills:s.storyKills,kk:BEMETA.stats().kk,
        recommended:BEMETA.reqKK(s.ch,s.lvl),complete:s.storyComplete,gold:s.gold}
    }""")
    start(p)
    result=p.evaluate('balanceProbe.report()')
    for _ in range(80):
        if result['state']=='play' and result['phase']=='bau':
            p.evaluate('balanceProbe.prepareBuild()')
            p.wait_for_function('balanceProbe.buildReady()',timeout=60000)
            p.evaluate('balanceProbe.startBuild()')
        result=p.evaluate('balanceProbe.tick(15)')
        if result['state'] in ('win','lose') or result['seconds']>=360:
            break
    outcome=result['state']
    if outcome not in ('win','lose'):
        # Ein nicht beendeter Versuch ist ein Messbefund, kein Erfolg.
        outcome='Zeitlimit'
        p.locator('#quitBtn').tap()
    finished(p)
    after=p.evaluate("""()=>{
      const s=BEMETA.S,a=JSON.parse(localStorage.be_meta_v1);
      return {ch:s.ch,lvl:s.lvl,sta:s.sta,kills:s.storyKills,complete:s.storyComplete,gold:s.gold,
        saved:['ch','lvl','sta','gold','storyKills','storyComplete'].every(k=>s[k]===a[k]),
        results:document.querySelectorAll('#resOver').length}
    }""")
    assert after['saved'] and after['sta']==before['sta']-5
    assert after['results']==(0 if outcome=='Zeitlimit' else 1)
    if outcome=='win':
        assert result['base']>0 and result['wave']==result['waves'] and not result['enemies'] and not result['queue']
        assert after['kills']==before['kills']+result['kills']
        if before['ch']==6 and before['lvl']==10:
            assert after['complete'] and after['ch']==6 and after['lvl']==10
        else:
            assert (after['ch'],after['lvl'])==(
                (before['ch']+1,1) if before['lvl']==10 else (before['ch'],before['lvl']+1))
        assert after['gold']>=before['gold']+1800+150*before['lvl']
    else:
        assert (after['ch'],after['lvl'])==(before['ch'],before['lvl'])
        if outcome=='lose':
            assert result['base']==0
    print('Kampf',day,'Route',('Basis' if seed is None else 'Vergleich'),before,'Ergebnis',outcome,result)
    # Frühe Story und kampffähige Gratis-Profile müssen weiterhin siegen.
    # Der alte Tag-56-Sieg bei deutlich zu niedriger KK ist kein Balancing-Ziel.
    if require_win is None:
        require_win=(seed is None and day in (1,7)) or (
            seed is not None and (day in (30,90) or day==56 and before['kk']>=.90*before['recommended']))
    assert outcome in ('win','lose'),(day,seed,result)
    if require_win:
        assert outcome=='win' and result['chains']>0,(day,seed,result)
    if before['ch']>=5 and before['kk']<.80*before['recommended']:
        # Der deutlich unterempfohlene Referenzkämpfer muss mit der normalen
        # Auto-Strategie an echten Lager-HP scheitern, nicht am Zeitlimit.
        assert outcome=='lose',(day,seed,before,result)
    return outcome,before,result


def leaks(p):
    for last in [False,True]:
        start(p)
        before=p.evaluate("[BEMETA.S.ch,BEMETA.S.lvl]")
        res=p.evaluate('last=>balanceProbe.fatalLeak(last)',last)
        assert res['state']=='lose' and res['phase']=='kampf' and res['base']==0,res
        finished(p)
        assert p.evaluate("""prev=>{
          const s=BEMETA.S,a=JSON.parse(localStorage.be_meta_v1);
          return s.ch===prev[0]&&s.lvl===prev[1]&&a.ch===s.ch&&a.lvl===s.lvl&&
            !document.querySelector('#resOver .storyPrize');
        }""",before)
        print('Tödlicher letzter Durchbruch',('Finalwelle' if last else 'Zwischenwelle'),'Niederlage, kein Fortschritt')
        p.evaluate("RewardModal.cancel();document.querySelector('#ovOk')?.click();document.querySelector('#scrim')?.click();BEMETA.render()")


def template_check(b,url,save):
    # Isoliertes UI-Fixture für freigeschaltete Baupläne, ausdrücklich nicht
    # Teil der Gratis-Progression. Die echte Bauvorlage muss das passende
    # Element am vorderen Turmplatz samt aktueller Grafik empfehlen.
    fixture=json.loads(json.dumps(save))
    for k in ('bambus','kanone','jade','wasser'):
        fixture['bp'][k]={'st':1,'fr':0}
    errors=[]
    p=open_profile(b,url,fixture,errors)
    try:
        start(p)
        p.locator('#bvBtn').tap()
        card=p.locator('#bvC [data-i="1"]')
        assert 'Wasserturm' in card.inner_text() and card.locator('img').get_attribute('src')=='img/t_wasser.webp'
        assert 'Bambus' in p.locator('#bvC [data-i="0"]').inner_text()
        assert 'Jade' in p.locator('#bvC [data-i="2"]').inner_text()
        print('Bauvorlage: Bambus, Wasser-Partner vorne, Jade hinten; echte Turmgrafik')
    finally:
        p.context.close()
    assert not errors,errors


def check(b,url):
    snapshots=profiles(b,url)
    template_check(b,url,snapshots[0][2])
    errors=[]
    p=open_profile(b,url,snapshots[0][2],errors)
    try:
        leaks(p)
    finally:
        p.context.close()
    assert not errors,errors
    for day,seed,save in snapshots:
        errors=[]
        p=open_profile(b,url,save,errors)
        try:
            battle(p,day,seed)
        finally:
            print('Browserfehler',errors[:10])
            p.context.close()
        assert not errors,errors


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            try:
                check(b,url)
            finally:
                b.close()
    finally:
        srv.shutdown()
