"""Bosswarnungen auf zwei Handygrößen, mit echten Trefferflächen und Heldenbewegung."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT

# Nur im Test auf das Kampfmodul zugreifen.
HOOK = """
window.checkDodge=()=>{
  const check=(ok,name)=>{if(!ok)throw Error(name)};
  window.__hold=true;
  __g.startKampf();
  const boss=__g.bossNow({chase:1}),p=hero.obj.position;
  autoF=false;
  const warn=(k,x,z,opts={})=>tele({k,p:new THREE.Vector3(x,0,z),T:1,src:boss,quiet:true,...opts});
  function expect(dir){
    updateDodgeHint(p);
    check(!dodgeHint.hidden,'Warnung fehlt');
    const directed=dodgeHint.classList.contains('directed');
    check(directed===(dir!=null)&&(!directed||dodgeHint.textContent.endsWith('Nach '+dir)),
          'Erwartet '+dir+' bei '+dodgeHint.textContent);
  }
  p.set(4,0,4);
  const lane=warn('rect',4,0,{l:10,w:2,auto:false});
  expect('links');
  check(!dangerAt(4,4),'Manueller Hinweis beeinflusst Auto-Kampf');
  autoF=true;updateDodgeHint(p);check(dodgeHint.hidden,'Auto-Kampf');
  autoF=false;hero.rootT=.5;expect(null);hero.rootT=0;
  hero.slowT=1;lane.t=.4;expect(null);
  hero.slowT=0;expect('links');
  lane.t=.1;expect(null);
  bossClear();
  p.set(0,0,4);
  const cone=warn('cone',0,0,{half:.3,r:9,track:.4,auto:true});
  expect(null);
  cone.t=.55;
  pool(new THREE.Vector3(1.3,0,3.8),1.1,2,0xff5533);
  expect('links');
  bossClear();
  warn('rect',0,0,{w:2,l:10});
  warn('circ',1.8,4,{r:1.2,T:1.1,auto:false});
  expect('links');
  bossClear();
  warn('circ',-.8,4.8,{r:2});
  expect('rechts oben');
  const btn=document.querySelector('#ult').getBoundingClientRect();
  check(dodgeHint.getBoundingClientRect().right<=btn.left-6,'Hinweis über Kampftaste');
  bossClear();
  const wall=[WALL.obj,WALL.lv,wallHp];
  WALL.obj={};WALL.lv=wallHp=1;
  p.set(2,0,WALL_Z+1);
  warn('circ',2,WALL_Z+1,{r:1});
  expect('rechts');
  bossClear();
  p.x=0;warn('circ',0,p.z,{r:1});expect('oben');
  [WALL.obj,WALL.lv,wallHp]=wall;
  bossClear();
  p.set(2.4,0,4);
  let hit=null;
  warn('donut',0,4,{r2:2,r:6,hit:inside=>{hit=inside}});
  expect('links');
  keys.arrowleft=true;
  for(let i=0;i<12;i++)heroUpdate(1/60);
  keys.arrowleft=false;
  updateDodgeHint(p);
  check(dodgeHint.hidden,'Sicheres Ringzentrum');
  telesUpdate(1.01,p);
  check(hit===false,'Trotz Ausweichen getroffen');
  p.set(0,0,6);snapCam();
  BOSS_KIT.kong.moves[0].go(boss);
  telesUpdate(.4,p);expect('oben');
  renderer.render(scene,camera);
  const box=dodgeHint.getBoundingClientRect();
  check(box.left>=0&&box.right<=innerWidth&&box.height>0&&box.bottom<innerHeight,'Layout');
};
"""

srv, url = server()
try:
    with sync_playwright() as pw:
        b = browser(pw)
        code = (Path(__file__).resolve().parents[1] / 'js/kampf3d.js').read_text(encoding='utf-8')
        for w, h in [(360, 640), (430, 932)]:
            pg = b.new_page(viewport=dict(width=w, height=h), is_mobile=True, has_touch=True)
            errors = []
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.route('**/js/kampf3d.js', lambda r: r.fulfill(content_type='text/javascript', body=code+HOOK))
            pg.goto(url)
            pg.tap('#pickGo')
            pg.tap('#tSkip')
            pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
            pg.evaluate("document.querySelector('#enter').click()")
            pg.wait_for_function("BE3D.playing && __g.st==='play'")
            pg.evaluate('checkDodge()')
            pg.screenshot(path=str(Path(OUT) / f'ausweichen_{w}.png'))
            assert not errors, errors
            pg.close()
            print(f'{w} × {h} Ausweichen OK')
        b.close()
finally:
    srv.shutdown()
