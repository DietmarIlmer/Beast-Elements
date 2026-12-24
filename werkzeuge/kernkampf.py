"""GDD 5/9 – Story-Abbruch, Turmsieg und Story-Sieg mit gleichzeitigem Level-up."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright

# Nur die Testseite bekommt Zugriff auf Schadensfunktion und EP-Grenze.
# Keine Abkürzung über win(), storyEnd(), skip() oder eine Ergebnisattrappe.
PROBE = """
window.fightTest = {
  clearWave() {
    for(let i=0;i<600;i++){
      if(state==='choose'){document.querySelector('#lvC .lc').click();continue;}
      if(state==='win'||phase==='bau')return;
      if(state!=='play')throw Error('Unerwarteter Zustand '+state);
      const alive=enemies.filter(e=>e.hp>0);
      if(!WB && wave===WAVES.length && !spawnQ.length && alive.length===1){
        // Der letzte Treffer zahlt genau die für einen Aufstieg fehlenden EP.
        const last=alive[0], before=lvl;
        xp=xpNeed()-1;
        dmgEnemy(last,1e6,{noCrit:true});
        __g.sim(1/30);
        if(last.hp>0||lvl!==before+1)throw Error('Letzter Treffer ohne Aufstieg');
        this.lastKill=kills;
        // Auch während der Fallanimation und nach dem 650-ms-Kartentimer.
        for(let j=0;j<90;j++){
          __g.sim(1/30);
          if(state==='choose'||getComputedStyle(document.querySelector('#lvup')).display!=='none')
            throw Error('Kartenwahl blockiert Abschluss');
        }
        return;
      }
      for(const enemy of alive)dmgEnemy(enemy,1e6,{noCrit:true});
      __g.sim(.1);
    }
    throw Error('Welle hängt: '+JSON.stringify([wave,state,phase,__g.ens]));
  },
  empty(){return !pendLv&&!activeOffer.length&&!timers.length&&!enemies.length&&!spawnQ.length}
};
"""


def check(p):
    run = p.evaluate
    def expect(name, expr):
        ok = run(expr)
        print(name, ok)
        assert ok, name

    def ready(phase):
        p.wait_for_function("""phase=>BE3D.playing&&__g.ready&&__g.phase===phase""", arg=phase)

    def finished():
        p.wait_for_function("!BE3D.playing && __g.st==='menu'")
        expect('Szenenreste entfernt', """!q('.enemyLife')&&!q('#winFx')&&
          !document.body.matches('.wb,.story')&&fightTest.empty()""")

    src = (Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text()
    p.route('**/js/kampf3d.js*', lambda route: route.fulfill(
        body=src+'\n'+PROBE, content_type='application/javascript'))
    p.goto(url, wait_until='domcontentloaded')
    p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
    run("""()=>{
      window.q=s=>document.querySelector(s); window.tap=s=>q(s).click();
      tap('#picks .pick:nth-child(3)');tap('#pickGo');q('#tSkip')?.click();q('#scrim')?.click();
      window.S=BEMETA.S;window.saved=()=>JSON.parse(localStorage.be_meta_v1);
      Object.assign(S,{tab:'home',ch:2,lvl:2,lv:25,sta:40});
      S.tower.floor=0;S.tower.best=0;
      window.__hold=window.__noAnim=true;
      BEMETA.render();tap('#enter');
    }""")
    ready('bau')
    expect('Story mit Turm', """()=>{
      window.initialGold=__g.gold;
      const slot=__g.BP.find(s=>s.kind==='turm'&&s.pad.visible);
      return initialGold>=50&&__g.buildAt(slot.i,'schuss')&&slot.lv===1&&__g.gold<initialGold;
    }""")
    run("__g.startKampf();__g.sim(1.2)")
    expect('Story mit Gegnern', "__g.n>0&&__g.q>0")
    run("tap('#quitBtn')")
    finished()
    expect('Abbruch ohne Sieg', "S.lvl===2&&!S.lvChests['2-2']&&S.sta===35")
    run("BEMETA.MODALS.turm();tap('#tFight')")
    ready('kampf')
    expect('Turm ohne Bauzustand', """__g.st==='choose'&&__g.gold===0&&__g.wallHp===0&&
      __g.BP.every(s=>!s.lv&&!s.obj&&!s.pad.visible&&!s.plus.visible)&&
      q('#gold').hidden&&q('#bvBtn').hidden&&q('#fight').style.display==='none'&&
      __g.xp===0&&!__g.kills&&!__g.q&&!__g.n&&!Object.keys(__g.own).length""")
    p.locator('#lvC .lc').first.tap()
    expect('Startkarte aktiv', "__g.st==='play'&&Object.keys(__g.own).length===1")
    run("window.preGold=S.gold;fightTest.clearWave()")
    expect('Turm gewonnen', "__g.st==='win'&&__g.kills>0")
    finished()
    expect('Etage einmal gutgeschrieben', """S.tower.floor===1&&saved().tower.best===1&&
      S.gold===preGold+1500&&saved().gold===S.gold&&S.sta===35""")
    run("RewardModal.cancel();q('#scrim')?.click();BEMETA.render();tap('#enter')")
    ready('bau')
    expect('Story wieder frisch', """__g.wave===0&&__g.kills===0&&__g.xp===0&&
      !Object.keys(__g.own).length&&__g.gold===initialGold&&!q('#gold').hidden&&
      !__g.n&&!__g.q&&__g.BP.some(s=>s.pad.visible)&&__g.BP.every(s=>!s.lv)&&
      __g.WI===1&&!document.body.classList.contains('wb')""")
    run("window.preTickets=S.faT;window.preKills=S.storyKills")
    for wave in range(1,4):
        run("__g.startKampf();fightTest.clearWave()")
        expect(f'Welle {wave}', f'__g.wave==={wave}')
    expect('Sieg trotz Aufstieg', "__g.st==='win'&&fightTest.lastKill===__g.kills&&!!q('#winFx')")
    finished()
    p.wait_for_timeout(1000)
    expect('Ergebnis und Spielstand genau einmal', """document.querySelectorAll('#resOver .storyPrize').length===1&&
      [S,saved()].every(s=>s.lvl===3&&s.ch===2&&s.lvChests['2-2']===3&&s.sta===30&&
        s.faT===preTickets+4&&s.storyKills===preKills+fightTest.lastKill&&s.tower.floor===1)""")


if __name__ == '__main__':
    srv,url = server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
            try:
                check(p)
            finally:
                print('Browserfehler',errors)
                b.close()
            assert not errors
    finally:
        srv.shutdown()
