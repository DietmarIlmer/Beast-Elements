"""Landschafts-/Arena-Ressourcen und vorgewärmte Gegner bei 360 und 430 px."""
from base64 import b64decode
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT

HOOK = """
window.landscapes=async()=>{
  window.__hold=true;
  const check=(ok,name)=>{if(!ok)throw Error(name)};
  __g.startKampf();
  const original=WI,shader=gradTex;
  let sharedFreed=0;
  shader.addEventListener('dispose',()=>sharedFreed++);
  softTex.addEventListener('dispose',()=>sharedFreed++);
  function watch(root){
    const objs=new Map(),sprites=[];
    const add=o=>{
      if(!o||objs.has(o))return;
      objs.set(o,0);
      o.addEventListener('dispose',()=>objs.set(o,objs.get(o)+1));
    };
    root.traverse(n=>{
      if(n.isSprite){sprites.push(n);return;}
      if(n.isInstancedMesh)add(n);
      add(n.geometry);
      for(const m of Array.isArray(n.material)?n.material:[n.material]){
        if(!m)continue;
        add(m);
        if(m.map!==shader)add(m.map);
      }
    });
    return {objs,sprites};
  }
  function released(rec,label){
    let freed=0,repeat=0;
    for(const n of rec.objs.values()){if(n===1)freed++;else if(n>1)repeat++;}
    check(freed===rec.objs.size&&repeat===0,label+': einmal frei '+freed+'/'+rec.objs.size+', mehrfach '+repeat);
    check(rec.sprites.every(s=>!s.parent&&ppool.filter(p=>p===s).length===1),label+': Sprites nicht getrennt');
    return freed;
  }
  const counts=[];
  for(const w of [4,6,original]){
    const old=worldG,rec=watch(old);
    WI=w;buildGround();
    check(!old.parent&&worldG.parent===scene,'Landschaft nicht ersetzt');
    counts.push(released(rec,'Weltwechsel'));
    renderer.render(scene,camera);
  }
  const ar=[];
  for(let i=0;i<3;i++){
    buildArena();worldG.visible=false;
    const old=ARENA.g,rec=watch(old);
    camera.position.set(ARX,24,ARZ+20);camera.lookAt(ARX,0,ARZ-5);
    renderer.render(scene,camera);
    if(!i)window.arenaImage=canvas.toDataURL().split(',')[1];
    leaveArena();
    check(!old.parent&&worldG.visible&&!ARENA,'Arena nicht verlassen');
    ar.push(released(rec,'Arenawechsel'));
  }
  snapCam();renderer.render(scene,camera);
  window.groundImage=canvas.toDataURL().split(',')[1];
  check(!sharedFreed,'Globale Textur freigegeben');

  // Jede vorbereitete Modellkopie muss entweder real in der Welle landen
  // oder inklusive ihrer privaten Materialien freigegeben werden.
  await preloadEnemies(WI);
  const oldInst=enInst,oldCompile=renderer.compile,created=[];
  const tracked=[];
  enInst=(type)=>{
    const m=oldInst(type);if(!m)return m;
    const state={m,type,freed:0};created.push(state);
    const release=m.release;
    m.release=()=>{state.freed++;release();};
    tracked.push(state);
    return m;
  };
  try{
    warmEnemies();
    const first=created.find(x=>x.type==='normal');
    check(first&&!first.m.o.parent,'Vorbereitete Kopie hängt in der Szene');
    const before=created.length,e=makeBug('normal');
    check(e.model===first.m.o&&created.length===before,'Vorbereiteter Gegner nicht wiederverwendet');
    scene.remove(e.g);enemies.splice(enemies.indexOf(e),1);
    check(first.freed===1,'Gespielter Gegner nicht freigegeben');
    const round=created.slice();
    warmEnemies();
    check(round.every(x=>x.freed===1),'Nicht verbrauchte Modelle bei erneutem Vorladen');
    renderer.compile=()=>{throw Error('Simulierter Shaderfehler')};
    const children=scene.children.length;
    warmEnemies();
    check(tracked.every(x=>x.freed===1&&(x===first?!e.g.parent:!x.m.o.parent)),'Kopien nach Shaderfehler übrig');
    check(scene.children.length===children,'Vorladegruppe nach Shaderfehler übrig');
    renderer.compile=oldCompile;
    warmEnemies();
    storyFinish(false,true);
    check(tracked.every(x=>x.freed===1&&(x===first?!e.g.parent:!x.m.o.parent)),'Kopien nach Abbruch übrig');
  }finally{enInst=oldInst;renderer.compile=oldCompile;}
  check(!sharedFreed,'Gemeinsame Texturen freigegeben');
  return {landschaft:counts,arena:ar,vorgeladen:tracked.length,freigegeben:tracked.filter(x=>x.freed===1).length};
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
            pg.route('**/js/kampf3d.js',lambda r:r.fulfill(content_type='text/javascript',body=code+HOOK))
            pg.goto(url)
            pg.tap('#pickGo')
            pg.tap('#tSkip')
            pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
            pg.evaluate("document.querySelector('#enter').click()")
            pg.wait_for_function("BE3D.playing && __g.st==='play'")
            print(w,pg.evaluate('landscapes()'))
            Path(OUT).mkdir(exist_ok=True)
            for name,key in [('arena','arenaImage'),('landschaft','groundImage')]:
                (Path(OUT)/f'{name}_{w}.png').write_bytes(b64decode(pg.evaluate('window.'+key)))
            assert not errors,errors
            pg.close()
        b.close()
finally:
    srv.shutdown()
