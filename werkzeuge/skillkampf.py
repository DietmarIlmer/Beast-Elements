"""Prüft die 16 Kampffähigkeiten in einem lokalen Testlauf mit festen Zielpositionen."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright

# Nur die Testseite bekommt Zugang zu den internen Effektlisten.
HOOK = """
window.skillTest=()=>{
  const check=(ok,name)=>{if(!ok)throw Error(name)};
  window.__hold=true;window.__noXP=true;
  __g.startKampf();
  __g.spawn('normal',6);
  const pos=hero.obj.position;
  function reset(){
    clearBattleEffects();
    for(const k in own)delete own[k];
    enemies.forEach((e,i)=>{
      e.hp=e.max=1e6;e.bladeT=0;
      e.lastElement=e.tintElement=e.kb=null;
      e.tintTime=e.stunT=e.slowT=e.burnT=e.markT=e.burnAcc=0;
      e.g.position.set(pos.x+(i%3-1)*1.6,0,pos.z-3.8-Math.floor(i/3)*1.7);
    });
  }
  function advance(frames){
    const hits=new Set();
    for(let i=0;i<frames;i++){
      const dt=1/60;T+=dt;
      timersUpdate(dt);abilUpdate(dt);abilFx(dt);partsUpdate(dt);numsUpdate(dt);visualFx(dt);
      for(const f of fx)if(f.glyph){
        hits.add(f.glyph);
        check(f.linked===comboOn().includes(f.glyph),'Kombi '+f.glyph);
      }
      for(const p of projs){
        check(!p.s.position.lengthSq()&&!p.h.position.lengthSq(),'Versetztes Geschoss');
        check(Number.isFinite(p.h.material.rotation),'Drehwinkel');
      }
    }
    return hits;
  }
  const ids=Object.keys(AB);
  check(ids.length===16,'Anzahl');
  for(const id of ids){
    reset();
    // Verschobene Partikel simulieren, die als Geschoss wiederverwendet werden.
    for(let i=0;i<2;i++){
      const s=spr(true);s.position.set(6,7,8);s.center.set(.98,.5);recycleSprite(s);
    }
    own[id]=3;abT[id]=100;
    check(id==='klinge'||cast(id),id+' Start');
    const marks=advance(94);
    check(enemies.some(e=>e.hp<e.max&&e.lastElement===AB[id].el),id+' Treffer');
    check(marks.has(AB[id].el),id+' Elementspur');
  }
  for(const el of Object.keys(COMBO)){
    reset();
    const [a,b]=ids.filter(id=>AB[id].el===el);
    own[a]=3;own[b]=2;abT[a]=abT[b]=100;
    const before=abMul(a);
    check(!comboOn().length,el+' zu früh');
    // Simuliert eine gültige Kartenwahl; neuere Kampf-HUDs verwerfen veraltete Karten.
    const choice={t:'ab',id:b};
    state='choose';
    if(typeof activeOffer!=='undefined')activeOffer=[choice];
    choose(choice);abT[b]=100;
    check(Math.abs(abMul(a)/before-(1.25+csv('combo')))<.00001,el+' Bonus');
    check(document.querySelectorAll('#slots .cmb .slot').length===2,el+' Paar');
    for(const id of [a,b])if(id!=='klinge')check(cast(id),id);
    check(advance(90).has(el),el+' Verbindung');
  }
  reset();
  const target=enemies[0],colors=new Set();
  target.inv=1;
  dmgEnemy(target,10,{element:'wind'});
  check(!target.lastElement&&target.hp===target.max,'Unverwundbarkeit');
  target.inv=0;
  for(const el of Object.keys(COMBO)){
    dmgEnemy(target,10,{element:el,noCrit:true});
    bodyLight(target,.01);
    colors.add(target.body.material.emissive.getHex());
  }
  check(colors.size===8,'Trefferfarben');
  target.flash=0;bodyLight(target,2);
  check(!target.body.material.emissive.getHex(),'Nachleuchten');
  dmgEnemy(target,10,{noCrit:true});
  check(!target.lastElement,'Neutraler Folgetreffer');
  reset();
  for(const id of ['ring','meteor','nova','zapfen']){own[id]=3;abT[id]=100;}
  drawSlots();
  const hud=document.querySelector('#slots');
  check(hud.querySelectorAll('.cmb').length===2,'Zwei Paare');
  check(hud.getBoundingClientRect().bottom<document.querySelector('#ult').getBoundingClientRect().top,'HUD');
  const warn=tele({k:'circ',p:enemies[1].g.position,r:2.55,T:3,quiet:true});
  for(const id in own)cast(id);
  advance(40);
  const traces=fx.filter(f=>f.glyph);
  check(traces.length>0&&traces.length<=3,'Spurenlimit');
  check(traces.every(f=>f.o.material.opacity<=.36&&f.o.renderOrder<warn.g.renderOrder),'Warnung');
  check(zones.every(z=>z.m.material.opacity<.35),'Boden');
  teleEnd(teles.pop());
  reset();
  check(!zones.length&&!fx.length&&!projs.length&&!bills.length&&!fallers.length&&!timers.length,'Aufräumen');
  const before=kills;
  target.hp=1;dmgEnemy(target,50,{element:'wind',noCrit:true});
  enemiesUpdate(.03,T);enemiesUpdate(.03,T);
  check(kills===before+1&&target.fallAge>0,'Fallanimation und Wertung');
};
window.quietSkills=()=>{
  const e=enemies[1],count=parts.length,rot=e.g.rotation.y;
  e.sparkAt=0;reactToHit(e,'wind',false);elementFall(e,.08);
  if(parts.length!==count||rot!==e.g.rotation.y)throw Error('Ruhige Reaktion');
  for(const id of ['flut','ring','nova']){own[id]=3;abT[id]=100;cast(id);}
  skillMark('flut',hero.obj.position,1);
  visualFx(.05);
  const marks=fx.filter(f=>f.glyph);
  if(!reduced.matches||marks.length!==2||marks.some(f=>f.o.rotation.z!==0)
      ||projs.some(p=>p.h.center.x!==.5))throw Error('Reduzierte Bewegung');
};
"""

srv, url = server()
try:
    with sync_playwright() as p:
        b = browser(p)
        pg = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        code = (Path(__file__).resolve().parents[1] / 'js/kampf3d.js').read_text(encoding='utf-8')
        pg.route('**/js/kampf3d.js', lambda r: r.fulfill(content_type='text/javascript', body=code+HOOK))
        pg.goto(url)
        pg.tap('#pickGo')
        pg.tap('#tSkip')
        pg.wait_for_function('window.BE3D && BE3D.ready', timeout=60000)
        pg.evaluate("document.querySelector('#enter').click()")
        pg.wait_for_function("BE3D.playing && __g.st==='play'")
        pg.evaluate('skillTest()')
        pg.emulate_media(reduced_motion='reduce')
        pg.evaluate('quietSkills()')
        assert not errors, errors
        print('16 Fähigkeiten, 8 Kombinationen, Warnfläche und reduzierte Bewegung OK')
        b.close()
finally:
    srv.shutdown()
