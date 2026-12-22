"""Prüft die acht Ultimates im geladenen Kampfmodul ohne zusätzliche Produktionsschnittstelle."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright

# Nur die lokale Testseite erhält Zugriff auf die Effektlisten und die Simulationszeit.
HOOK = """
window.testEffects=()=>{
  const check=(ok,name)=>{if(!ok)throw Error(name)};
  const advance=frames=>{
    for(let i=0;i<frames;i++){
      timersUpdate(1/30);abilFx(1/30);partsUpdate(1/30);numsUpdate(1/30);visualFx(1/30);
    }
  };
  const b=__g.bossNow({hp:1000000,l:9});
  const old=HERO_EL[curModel],paths=new Set();
  for(const el of Object.keys(KIT)){
    clearBattleEffects();
    HERO_EL[curModel]=el;
    const before=b.hp;
    hero.ult=100;ult();
    advance(24);
    check(b.hp===before,el+' zu früh');
    if(el!=='blitz'){
      const f=fallers.find(x=>x.element===el);
      check(f&&f.s.position.length()>0,el+' fehlt');
      paths.add(f.s.position.toArray().map(x=>x.toFixed(2)).join(','));
    }
    advance(15);
    check(b.hp<before&&!fallers.length,el+' Treffer');
  }
  check(paths.size===7,'Flugbahnen');
  clearBattleEffects();
  __g.spawn('normal',24);
  for(const e of enemies)e.hp=e.max=1000000;
  HERO_EL[curModel]='blitz';hero.ult=100;ult();advance(28);
  HERO_EL[curModel]=old;
  check(enemies.length===25&&enemies.every(e=>e.hp<e.max),'Flächenschaden');
  check(fx.filter(f=>f.mats).length===5,'Blitzbudget');
  check(nums.length<=10&&nums.some(n=>n.target===b),'Bosszahl');
  check(parts.length<=90,'Partikelbudget');
  clearBattleEffects();
  enemyNumber(b,20,false,false);enemyNumber(b,10,true,false);
  check(nums.length===1&&nums[0].el.textContent==='30!','Salve');
  const n=__g.E[1];
  n.g.position.copy(b.g.position);enemyNumber(n,5,false,false);
  nums[1].p.copy(nums[0].p);numsUpdate(.01);
  check(nums[0].target===b&&nums[1].el.style.opacity==='0','Überlappung');
  guardianSeal(b,true);check(parts.some(q=>q.center),'Siegel');
  advance(40);
  check(!nums.length&&!parts.length&&!DL.children.length,'Aufräumen');
};
window.testReduced=()=>{
  const b=__g.E[0];
  guardianSeal(b,true);
  if(parts.some(q=>q.center))throw Error('Bewegung reduzieren');
  hero.ult=100;ult();timersUpdate(1);
  if(parts.length>60||fx.some(f=>f.mats))throw Error('Reduzierter Gewittersturm');
};
"""


def pruefen(pg, url):
    fehler = []
    pg.on("pageerror", lambda e: fehler.append(str(e)))
    code = (Path(__file__).resolve().parents[1] / "js/kampf3d.js").read_text(encoding="utf-8")
    pg.route("**/js/kampf3d.js", lambda route: route.fulfill(content_type="text/javascript", body=code+HOOK))
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("document.querySelector('#enter').click()")
    pg.wait_for_function("BE3D.playing && __g.st==='play'")
    pg.evaluate("() => {window.__hold=true;__g.startKampf();testEffects()}")
    pg.emulate_media(reduced_motion="reduce")
    pg.evaluate("testReduced()")
    assert not fehler, fehler


if __name__ == "__main__":
    srv, url = server()
    try:
        with sync_playwright() as p:
            b = browser(p)
            page = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
            pruefen(page, url)
            b.close()
            print("Elemente OK")
    finally:
        srv.shutdown()
