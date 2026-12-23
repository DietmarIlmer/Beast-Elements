"""Alle acht Wächter: echte Angriffsserien und Phasenreaktionen in Chromium."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT

# Nur die Testseite bekommt Zugriff auf die internen Kampf-Funktionen.
HOOK = """
window.checkBossPhases=async wi=>{
  window.__hold=true;
  const check=(ok,name)=>{if(!ok)throw Error('Welt '+(wi+1)+': '+name)};
  WI=wi;
  enReady[wi+':boss']=await loadEn(wi,'boss');
  const p=heroP(),dt=1/60;
  const names=['kong','salamander','seeschlange','golem','mammut','sandwurm','phoenix','hydra'];
  const oldMax=hero.max;
  for(const move of [0,1]){
    clearBattleEffects();
    const e=__g.bossNow({l:9,hp:100000,x:0,z:0});
    check(e.mdl===names[wi]&&e.kit,'Bossmodell/Angriff fehlt');
    if(e.worm){e.wst='up';e.wt=10;e.under=0;e.dig=0;}
    hero.max=hero.hp=1000000;hero.dead=hero.slowT=hero.rootT=0;hero.push=null;
    p.set(0,0,6);e.bT=0;e.bi=move;
    const seen=[],phaseFn=e.kit.phase;
    e.kit={...e.kit,phase(b,ph){seen.push(ph);phaseFn(b,ph)}};
    // Wirklich über bossAI starten, nicht bloß eine Warnfläche simulieren.
    bossAI(e,dt,6);
    check(e.bActionT>0&&e.bi===(move+1)%2,'Angriff '+move+' fehlt');
    const tick=()=>{
      if(e.bz)e.bz(e,dt,6);
      const before=e.bph,active=e.bActionT>dt||e.bz||teles.some(o=>o.src===e);
      bossAI(e,dt,6);
      check(e.bph===before||!active,'Phasenwechsel überlagert einen aktiven Angriff');
      telesUpdate(dt,p);hazardsUpdate(dt,p);timersUpdate(dt);
      hero.hp=hero.max;hero.push=null;
      return !active;
    };
    e.hp=e.max*.30;
    tick();
    check(e.bph===0&&e.bNext===2,'Schwellen während Angriff vorgemerkt');
    check(document.querySelector('.bossStage').textContent==='Boss · Phase 1/3',
          'Phase vorzeitig geändert');
    check(document.querySelector('.bossTrack').getAttribute('aria-valuenow')==='30',
          'Lebensanzeige während wartender Phase');
    // Eine Heilung darf keine bereits erreichte Phase rückgängig machen.
    if(move===1)e.hp=e.max*.8;
    let first=-1,second=-1,safeTicks=0;
    for(let i=0;i<60*20&&second<0;i++){
      const before=e.bph;
      const quiet=tick();
      if(before===0&&e.bph===1){
        first=i;
        check(seen.join(',')==='1'&&e.bPhaseWait===1,'Phase 2 fehlt');
        check(document.querySelector('.bossStage').textContent==='Boss · Phase 2/3',
              'Anzeige Phase 2');
      }
      if(before===1){
        if(quiet)safeTicks++;
        else safeTicks=0;
        if(e.bph===2){
          second=i;
          // Andere Bossreaktionen dürfen ihre neue Warnfläche erst jetzt erzeugen.
          check(seen.join(',')==='1,2'&&i-first>=60&&safeTicks>=59,'Phase 3 ohne Reaktionspause');
          check(document.querySelector('.bossStage').textContent==='Boss · Phase 3/3',
                'Anzeige Phase 3');
        }
      }
    }
    check(first>=0&&second>=0,'Phasen hängen fest (Angriff '+move+')');
    if(wi===0)check(e.spd>0&&enemies.length>=4,'Raserei/Verstärkung');
    if(wi===5)check(e.wUp===4.6,'Sandsturm wurde übersprungen');
    if(wi===6){
      check(e.reborn2&&e.inv>0,'Wiedergeburt fehlt');
      for(let j=0;j<180;j++)tick();
      check(!e.inv||e.inv<=0,'Wiedergeburt bleibt unverwundbar');
      check(e.hp>=e.max*.6,'Wiedergeburt heilt nicht');
    }
    if(move===1){
      snapCam();renderer.render(scene,camera);
      const hud=document.querySelector('.bossStage').getBoundingClientRect();
      check(hud.left>=0&&hud.right<=innerWidth&&hud.height>0,'Phasenanzeige passt nicht');
    }
  }
  clearBattleEffects();
  const mini=__g.bossNow({l:4,hp:100000});
  if(mini.worm){mini.wst='up';mini.under=0;}
  mini.hp=mini.max*.1;bossAI(mini,dt,6);
  check(mini.bph===0&&!mini.bNext,'Zwischenboss darf keine Phasen bekommen');
  if(wi===0){
    const e=__g.bossNow({l:9,hp:100000});
    e.hp=e.max*.3;hero.dead=1;bossAI(e,dt,6);
    check(e.bph===0&&e.bNext===undefined,'Phase trotz ausgeschaltetem Helden');
    hero.dead=0;e.hp=0;bossAI(e,dt,6);check(e.bph===0,'Phase trotz besiegtem Boss');
  }
  hero.max=hero.hp=oldMax;hero.dead=0;
};
"""

if __name__ == '__main__':
    Path(OUT).mkdir(exist_ok=True)
    srv, url = server()
    try:
        with sync_playwright() as pw:
            b = browser(pw)
            code = (Path(__file__).resolve().parents[1] / 'js/kampf3d.js').read_text(encoding='utf-8')
            for w, h in [(360, 640), (430, 932)]:
                pg = b.new_page(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True)
                errors = []
                pg.on('pageerror', lambda e: errors.append(str(e)))
                pg.on('console', lambda m: errors.append(m.text) if m.type == 'warning' and ('Error:' in m.text or 'TypeError' in m.text) else None)
                pg.route('**/js/kampf3d.js', lambda r: r.fulfill(content_type='text/javascript', body=code+HOOK))
                pg.goto(url)
                pg.tap('#pickGo')
                pg.tap('#tSkip')
                pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
                pg.evaluate("document.querySelector('#enter').click()")
                pg.wait_for_function("BE3D.playing && __g.st==='play'")
                pg.evaluate('() => {window.__hold=true;__g.startKampf()}')
                for i in range(8):
                    pg.evaluate('checkBossPhases', i)
                    assert not errors, errors
                    print(f'{w} × {h}, Wächter {i+1}: beide Angriffe und Phasen OK', flush=True)
                pg.close()
            b.close()
    finally:
        srv.shutdown()
