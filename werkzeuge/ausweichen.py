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
  // Wer schon in einer Lavapfütze steht, braucht einen Weg aus beiden Gefahren.
  p.set(0,0,4);
  pool(new THREE.Vector3(-.5,0,4),1.25,2,0xff5533);
  let strike=warn('rect',0,0,{w:2,l:10});
  expect('rechts');
  check(groundDanger(p.x,p.z,.2),'Test steht nicht in Lava');
  keys.arrowright=true;
  for(let i=0;i<24;i++)heroUpdate(1/60);
  keys.arrowright=false;
  check(!groundDanger(p.x,p.z,.2)&&!teleIn(strike,p.x,p.z,.2),'Ausweichweg bleibt gefährlich');
  bossClear();
  p.set(0,0,4);
  // Eine zweite Pfütze auf dem kürzesten Weg darf nicht betreten werden.
  pool(new THREE.Vector3(-.5,0,4),1.25,2,0xff5533);
  pool(new THREE.Vector3(1.65,0,4),1.35,2,0xff5533);
  strike=warn('rect',0,0,{w:2,l:10});
  updateDodgeHint(p);
  check(dodgeHint.classList.contains('directed')&&strike.exit?.x<-.5,'Fluchtweg führt zur zweiten Pfütze');
  bossClear();
  // Auch ältere Elementflächen und Einschlagmarkierungen unterscheiden
  // einen Schritt innerhalb der Fläche von einem Schritt hinein.
  for(const list of [fields,marks]){
    list.push({p:p.clone()});
    check(groundDanger(0,4,.2)&&!groundDanger(0,4,.2,-.2,4),'Bestehende Fläche blockiert Flucht');
    check(groundDanger(0,4,.2,-2,4)&&!groundDanger(-2,4,.2,0,4),'Eintritt oder Austritt falsch');
    list.pop();
  }
  pool(p.clone(),8,2,0xff5533);
  warn('rect',0,0,{w:2,l:10});
  expect(null);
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
  // Kegel (Feueratem, Sandspucke, Mehrfachbiss) haben auch direkt vor
  // dem Boss eine sichtbare Vorder- und Rückseite.
  for(const [x,z,hit] of [[0,.4,true],[0,-.4,false],[.4,0,false],[.4,.4,false],[0,6,true]]){
    p.set(x,0,z);
    let landed=null;
    const c=warn('cone',0,0,{r:7,half:.35,hit:inn=>{landed=inn}});
    check(teleIn(c,p.x,p.z)===hit,'Kegelwarnung bei '+x+'/'+z);
    telesUpdate(1.01,p);
    check(landed===hit,'Kegeltreffer bei '+x+'/'+z);
  }
  const close=warn('cone',0,0,{r:7,half:.35});
  check(teleIn(close,0,-.1,.2)&&!teleIn(close,0,-.4,.2),'Sicherheitsabstand am Kegelursprung');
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
window.checkMammoth=async()=>{
  const check=(ok,name)=>{if(!ok)throw Error(name)};
  WI=4;
  enReady['4:boss']=await loadEn(4,'boss');
  const p=heroP(),boss=__g.bossNow({x:0,z:0,l:0});
  check(boss.mdl==='mammut','Frost-Mammut fehlt');
  const start=(phase=0)=>{
    bossClear();
    boss.g.position.set(0,0,0);
    boss.bph=phase;
    p.set(0,0,6);
    hero.push=null;
    boss.kit.moves[0].go(boss);
    return teles[0];
  };
  const advance=n=>{
    for(let i=0;i<n;i++){
      if(boss.bz)boss.bz(boss,1/60);
      telesUpdate(1/60,p);
    }
  };
  // Echte Kollision am seitlichen Rand der Bahn und hinter dem Endpunkt.
  for(const [x,z,hit] of [[1.85,6,true],[2.25,6,false],[0,14,true],[1.8,14.4,false]]){
    const o=start();
    advance(41);
    p.set(x,0,z);
    updateDodgeHint(p);
    const warned=!dodgeHint.hidden;
    advance(80);
    check(!!hero.push===hit,'Kontakt bei '+x+'/'+z);
    check(warned===hit,'Warnung '+warned+' trotz Trefferstatus '+hit+' bei '+x+'/'+z);
    check(!boss.bz&&!teles.length&&!o.g.parent,'Warnung nicht entfernt');
  }
  const o=start(1);
  function checkShape(){
    for(const mesh of [o.base,o.eg]){
      const geo=mesh.geometry;
      geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      check(Math.abs(max.y-o.l-o.r)<.001&&Math.abs(min.y+o.r)<.001&&
        Math.abs(max.x-min.x-2*o.r)<.001,'Form der Warnfläche');
    }
  }
  p.set(4,0,0);
  advance(3);checkShape();
  check(o.l<6&&teleIn(o,3,0)&&!teleIn(o,0,6),'Kurze Bahn am Spielfeldrand');
  p.set(0,0,6);
  advance(24);checkShape();
  check(o.l===13&&o.a===0,'Bahn folgt dem Ziel');
  updateDodgeHint(p);
  check(dodgeHint.classList.contains('directed'),'Kein Ausweg aus der Mitte');
  const dir=o.exit;
  keys[dir.x>0?'arrowright':'arrowleft']=true;
  for(let i=0;i<36;i++){heroUpdate(1/60);advance(1);}
  keys.arrowright=keys.arrowleft=false;
  check(!teleIn(o,p.x,p.z),'Angezeigter Weg führt nicht ins Freie');
  for(let i=0;i<60&&(!teles.length||teles[0]===o);i++)advance(1);
  check(!hero.push,'Treffer trotz Ausweichen');
  const second=teles[0];
  check(second&&second!==o&&second.T===.8,'Zweiter Lauf fehlt');
  advance(8);
  const a=second.a;
  p.set(-p.x,0,6);
  advance(6);
  check(second.a===a&&second.t>.5,'Zweiter Lauf verfolgt den Helden zu lange');
  bossClear();
  boss.bz=null;
  start();advance(30);
  snapCam();updateDodgeHint(p);renderer.render(scene,camera);
};
window.checkPhoenix=async()=>{
  const check=(ok,name)=>{if(!ok)throw Error(name)};
  WI=6;
  enReady['6:boss']=await loadEn(6,'boss');
  const p=heroP(),boss=__g.bossNow({x:0,z:0,l:0});
  check(boss.mdl==='phoenix','Sonnen-Phönix fehlt');
  function start(phase,dir){
    bossClear();
    boss.g.position.set(0,0,0);
    boss.bph=phase;p.set(0,0,6);
    const rand=Math.random;
    try{Math.random=()=>dir<0?.1:.9;boss.kit.moves[0].go(boss);}
    finally{Math.random=rand;}
    return teles[0];
  }
  for(const phase of [0,1])for(const dir of [-1,1]){
    const o=start(phase,dir),sw=dir*(phase?1.75:1.25);
    check(o.sweep===sw&&o.sweepCue?.parent===o.g,'Schwenkrichtung fehlt');
    const arrow=o.sweepCue.children.at(-1),tip=arrow.geometry.attributes.position;
    check(Math.abs(Math.atan2(tip.getX(0),tip.getZ(0))-sw)<.001,'Pfeil zeigt in die falsche Richtung');
    // Grafische Warnung und spätere Kollision beginnen an derselben Stelle.
    const C=o.p.clone(),a=o.a;
    let disposed=0;
    o.sweepCue.traverse(m=>{if(m.geometry)m.geometry.addEventListener('dispose',()=>disposed++)});
    telesUpdate(o.T+.01,p);
    check(!o.g.parent&&disposed===4,'Schwenkhinweis bleibt im Speicher');
    const beam=hazards[0],om=sw/2.3;
    check(beam&&beam.p.distanceTo(C)<.001&&beam.a===a,'Strahl beginnt neben der Warnung');
    // Bei großer Entfernung liegen Lücken zwischen diskreten Stichproben.
    const mid=fwd(C,a+om*.15,17);
    check(beam.danger(mid.x,mid.z),'Lücke in der Schwenkprognose');
    const behind=fwd(C,a-om*.45,17);
    check(!beam.danger(behind.x,behind.z),'Warnung in Gegenrichtung');
    // Der vorhergesagte Zwischenwinkel ist ein echter Trefferpunkt.
    p.copy(mid);hero.dead=0;hero.hp=hero.max;const hpBefore=hero.hp;
    const rand=Math.random;
    try{Math.random=()=>.99;hazardsUpdate(.15,p);}
    finally{Math.random=rand;}
    check(hero.hp<hpBefore,'Vorausgesagter Strahl trifft nicht');
    beam.t=.1;
    const beyond=fwd(C,beam.a+om*.55,17);
    check(!beam.danger(beyond.x,beyond.z),'Warnung nach Ende des Strahls');
    bossClear();check(!beam.o.parent,'Strahl bleibt nach Abbruch');
  }
  clearBattleEffects();
  buildGround(); // Screenshot auf dem tatsächlichen Sonnentempel-Boden.
  const o=start(1,1);
  telesUpdate(.3,p);snapCam();renderer.render(scene,camera);
};
"""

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
            pg.route('**/js/kampf3d.js', lambda r: r.fulfill(content_type='text/javascript', body=code+HOOK))
            pg.goto(url)
            pg.tap('#pickGo')
            pg.tap('#tSkip')
            pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
            pg.evaluate("document.querySelector('#enter').click()")
            pg.wait_for_function("BE3D.playing && __g.st==='play'")
            pg.evaluate('checkDodge()')
            pg.screenshot(path=str(Path(OUT) / f'ausweichen_{w}.png'))
            pg.evaluate('checkMammoth()')
            pg.screenshot(path=str(Path(OUT) / f'mammut_{w}.png'))
            pg.evaluate('checkPhoenix()')
            pg.screenshot(path=str(Path(OUT) / f'phoenix_{w}.png'))
            assert not errors, errors
            pg.close()
            print(f'{w} × {h} Ausweichen OK')
        b.close()
finally:
    srv.shutdown()
