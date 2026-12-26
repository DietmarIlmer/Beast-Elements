"""GDD 2/3/9 – sechs 3D-Wächter, Abschluss, Wiederholung und alte Spielstände."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright

# Nur die letzte Welle spielen. Regulärer Spawn, Treffer, Kampfende und Speicherung.
PROBE = """
window.finale = ()=>{
  wave=WAVES.length-1;
  startKampf();
  if(!spawnQ.includes('boss'))throw Error('Kein Wächter vorgesehen');
  spawnQ=spawnQ.filter(t=>t==='boss');
  // Der Speicher-/Belohnungstest beschleunigt weiterhin nur Treffer.
  // Die neuen realen Phasen und Warnungen bleiben aktiv.
  if(!autoF)document.querySelector('#autoF').click();
  let guardian;
  for(let i=0;i<1200 && state!=='win';i++){
    __g.sim(.1);
    if(kongShot){document.querySelector('#kongShot').click();continue;}
    if(state==='choose'){document.querySelector('#lvC .lc').click();continue;}
    for(const e of enemies){
      if(e.type==='boss'&&!e.mini)guardian=W().m.boss;
      dmgEnemy(e,1e8,{noCrit:true});
    }
  }
  if(state!=='win')throw Error('Finale hängt: '+JSON.stringify([state,__g.ens]));
  return guardian;
};
"""

SETUP = """()=>{
  window.q=s=>document.querySelector(s);
  window.tap=s=>q(s).click();
  window.saved=()=>JSON.parse(localStorage.be_meta_v1);
  window.S=BEMETA.S;
  window.closeAll=()=>{RewardModal.cancel();q('#scrim')?.click();q('#ovOk')?.click()};
  window.__hold=window.__noAnim=true;
}"""


def check(p, url):
    src = (Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text()
    p.route('**/js/kampf3d.js*', lambda route: route.fulfill(
        body=src+'\n'+PROBE, content_type='application/javascript'))
    p.goto(url, wait_until='domcontentloaded')
    run = p.evaluate

    def init():
        p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
        run(SETUP)

    init()
    run("""()=>{
      tap('#picks .pick:nth-child(3)');tap('#pickGo');q('#tSkip')?.click();q('#scrim')?.click();
      Object.assign(S,{tab:'home',lv:65,sta:65,forestFriend:'team'});
      S.compOwn.fliege=1;
    }""")

    def fight():
        run("tap('#enter')")
        p.wait_for_function("BE3D.playing&&__g.ready&&__g.phase==='bau'",timeout=90000)
        # Die letzte Welle wird für den Speicher-/Belohnungstest isoliert.
        # Mit demselben Baugold wie bei Story-Eintritt echte Verteidigung bauen.
        run("__g.buildAt(0,'schuss');__g.buildAt(6,'wall');__g.buildAt(6,'wall')")
        p.wait_for_function("__g.BP[0].obj&&__g.BP[6].obj",timeout=60000)
        guardian=run('finale()')
        p.wait_for_function("!BE3D.playing&&q('#resOver .storyPrize')")
        run('RewardModal.cancel()')
        return guardian

    for w, boss in enumerate(['kong','salamander','seeschlange','golem','mammut','sandwurm'],1):
        assert run('S.ch')==w
        run('S.lvl=10;BEMETA.render()')
        if w==6:
            run("S.mq={i:12,goal:63};BEMETA.MODALS.begl()")
            assert run("q('#comps button:nth-child(3)').disabled&&!S.storyComplete")
            run("closeAll()")
        actual=fight()
        print(w, actual, run("[S.ch,S.lvl,S.storyComplete,q('#sagaWin')?.textContent]"))
        assert actual==boss
        assert run("""w=>saved().lvChests[w+'-10']===3&&saved().bpDrop[w+'-10']===1&&
          q('#sagaWin').textContent.includes(w+'/6')&&q('.wrew').textContent.includes('Bonus-EP')&&
          (w===6?saved().storyComplete&&S.lvl===10&&S.ch===6:S.ch===w+1&&S.lvl===1)""",w)
        run("tap('#sagaWin')")
        assert run("document.querySelectorAll('.relicGrid button').length===6")
        if w==6:
            assert run("""q('.sagaText').textContent.includes('Das Tor bleibt offen')&&
              !q('[data-relic="6"]')&&!q('.wrew').textContent.includes('Neue Welt')&&
              q('#ovNext').textContent.includes('wiederholen')&&BEMETA.mq().done""")
        run("closeAll()")
        if w>=4:
            hero=['gorilla','tiger','nilpferd'][w-4]
            run("""k=>{Object.assign(S,{tab:'ausr',asub:'held'});BEMETA.render();
              tap('[data-hero="'+k+'"]');tap('#launchGift');closeAll();
              S.tab='home';BEMETA.render()}""",hero)
            assert run('k=>!!S.owned[k]&&saved().launchChoices===S.ch-4+(S.storyComplete?1:0)',hero)

    run("BEMETA.MODALS.karte()")
    assert run("""document.querySelectorAll('[data-wn]').length===6&&
       q('[data-wn="6"]').textContent.includes('Geschafft')""")
    run("closeAll();BEMETA.MODALS.begl();tap('#comps button:nth-child(3)');tap('[data-k=fliege]')")
    assert run("saved().comp[2]==='fliege'")
    p.reload(wait_until='domcontentloaded')
    init()
    assert run("S.storyComplete&&S.ch===6&&S.lvl===10&&S.comp[2]==='fliege'")
    run("closeAll();S.tab='home';BEMETA.render();window.old=saved()")
    assert fight()=='sandwurm'
    assert run("""!q('.wrew').textContent.includes('Bonus-EP')&&S.ch===6&&S.lvl===10&&
        S.gold===old.gold+4800&&S.faT===old.faT+4&&S.ticketsBP===old.ticketsBP&&
        S.launchChoices===3&&S.storyComplete""")
    print('6-10 erneut ohne Weltbonus, Truhen oder zusätzliche Heldenwahl')
    run('closeAll()')
    for w in [7,8,11]:
        run("""w=>{delete S.storyComplete;Object.assign(S,{ch:w,lvl:4,gold:12345,
          sagaCount:Math.min(8,w-1),mq:{i:12,goal:125}});
          S.lvChests['7-1']=3;BEMETA.saveGame()}""",w)
        p.reload(wait_until='domcontentloaded')
        init()
        assert run("""w=>S.ch===w&&S.lvl===4&&S.gold===12345&&S.lvChests['7-1']===3&&
          S.sagaCount===Math.min(8,w-1)&&S.comp[2]==='fliege'&&BEMETA.mq().goal===125""",w)
        run("closeAll();BEMETA.MODALS.karte()")
        assert run("document.querySelectorAll('[data-wn]').length===8&&!!q('[data-wn=\"'+S.ch+'\"]')")
        run("closeAll()")
        print('Altprofil',w,'erhalten')


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
            try:
                check(p,url)
            finally:
                print('Browserfehler',errors)
                b.close()
            assert not errors
    finally:
        srv.shutdown()
