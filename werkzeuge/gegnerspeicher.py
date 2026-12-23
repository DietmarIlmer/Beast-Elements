"""Prüft WebGL-Ressourcen nach Gegnerwellen, Begleiterwechsel und Abbruch."""
from base64 import b64decode
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT

HOOK = """
window.waves=async()=>{
  window.__hold=true;
  window.__noXP=true;
  __g.startKampf();
  await preloadEnemies(WI);
  const p=hero.obj.position;
  const draw=()=>renderer.render(scene,camera);
  const counts=[];
  let sharedFreed=0;
  // Die geladenen Vorlagen müssen für den nächsten Gegner erhalten bleiben.
  const shared=new Set();
  for(const type of Object.keys(ROLE)){
    enReady[WI+':'+type].o.traverse(n=>{
      if(n.isMesh){
        shared.add(n.geometry);
        shared.add(n.material);
        if(n.material.map)shared.add(n.material.map);
      }
    });
  }
  for(const obj of shared)obj.addEventListener('dispose',()=>sharedFreed++);
  for(let round=0;round<5;round++){
    __g.bossNow({chase:1});
    for(const type of ['normal','brecher','flieger','werfer','elite'])__g.spawn(type,1);
    enemies.forEach((e,i)=>{
      e.g.position.set(p.x+(i%3-1)*2.1,0,p.z-3-Math.floor(i/3)*3);
      e.mixer?.update(.05);
      e.hb.lookAt(camera.position);
    });
    draw();
    if(!round)window.waveImage=canvas.toDataURL().split(',')[1];
    const alive={...renderer.info.memory};
    for(const e of enemies){e.hp=0;e.leaked=true}
    enemiesUpdate(.016,T);
    if(enemies.length)throw Error('Gegner übrig');
    draw();
    counts.push([alive.geometries,alive.textures,renderer.info.memory.geometries,renderer.info.memory.textures]);
  }
  // Fallanimation eines einzelnen Gegners, danach Abbruch mit lebendem Zwilling.
  const a=makeBug('normal'),b=makeBug('normal');
  a.g.position.copy(p);b.g.position.copy(p);b.g.position.z-=4;
  draw();
  let first=0,second=0,fallback=0;
  a.body.material.addEventListener('dispose',()=>first++);
  b.body.material.addEventListener('dispose',()=>second++);
  a.hp=0;
  enemiesUpdate(.016,T);
  if(first||!a.g.parent)throw Error('Zu früh entfernt');
  for(let i=0;i<45;i++)enemiesUpdate(1/30,T);
  draw();
  if(first!==1||second||!b.g.parent||a.g.parent)throw Error('Fallanimation');
  const key=WI+':flieger',cached=enReady[key];
  delete enReady[key];
  const bug=makeBug('flieger');
  enReady[key]=cached;
  bug.body.material.addEventListener('dispose',()=>fallback++);
  // Modellvorlagen bleiben erhalten, jede Kopie besitzt eigene Flügel- und Konturmaterialien.
  const team=['biene','libelle','gluehw'];
  const templates=await Promise.all(team.map(cpLoad));
  for(const model of templates)model.o.traverse(n=>{
    if(!n.isMesh)return;
    for(const obj of [n.geometry,n.material,n.material.map])
      obj?.addEventListener('dispose',()=>sharedFreed++);
  });
  const active=()=>Object.values(cpLive).filter(c=>c?.root);
  const equip=async slots=>{
    BEMETA.S.comp=slots;
    compUpdate(.016);
    await Promise.resolve();
    compUpdate(.016);
    draw();
  };
  let created=0,freed=0;
  const watch=c=>c.root.traverse(n=>{
    if(!n.isMesh)return;
    created++;
    n.material.addEventListener('dispose',()=>freed++);
  });
  for(let i=0;i<4;i++){
    await equip(team);
    const group=active();
    if(group.length!==3||!group.every(c=>c.init&&c.root.parent===scene))throw Error('Begleiter fehlen');
    group.forEach(watch);
    if(!i)window.teamImage=canvas.toDataURL().split(',')[1];
    await equip([null,null,null]);
    if(group.some(c=>c.root.parent))throw Error('Begleiter blieb in Szene');
  }
  if(!created||freed!==created||sharedFreed)throw Error('Begleitermaterialien freigegeben: '+freed+'/'+created);
  // Netzfehler nur einmal pro Belegung versuchen, beim Wiedereinsetzen erneut laden.
  const fetchModel=fetchGlb;
  let attempts=0;
  try{
    fetchGlb=async file=>{
      if(!file.endsWith('cp_fliege.glb.txt'))return fetchModel(file);
      if(++attempts===1)throw Error('Simulierter Ladefehler');
      return fetchModel(file);
    };
    BEMETA.S.comp=['fliege'];compUpdate(.016);
    await cpGl.fliege;
    for(let i=0;i<10;i++)compUpdate(.016);
    if(attempts!==1||cpGl.fliege||active().length)throw Error('Wiederholung pro Bild');
    BEMETA.S.comp=[];compUpdate(.016);
    BEMETA.S.comp=['fliege'];compUpdate(.016);
    await cpGl.fliege;
    if(attempts!==2||active()[0]?.k!=='fliege')throw Error('Erneutes Laden');
    BEMETA.S.comp=[];compUpdate(.016);
  }finally{fetchGlb=fetchModel;}
  // Ein später Ladevorgang darf bei identischer Neubelegung keine zweite Kopie erzeugen.
  let finish;
  const cachedBee=cpGl.biene;
  cpGl.biene=new Promise(resolve=>finish=resolve);
  const before=scene.children.length;
  BEMETA.S.comp=['biene'];compUpdate(.016);
  BEMETA.S.comp=[];compUpdate(.016);
  BEMETA.S.comp=['biene'];compUpdate(.016);
  finish(templates[0]);await Promise.resolve();
  cpGl.biene=cachedBee;
  if(scene.children.length!==before+1||active().length!==1)throw Error('Doppelter Begleiter');
  active().forEach(watch);
  // Zweiter Platz ist beim Abbruch noch nicht geladen.
  cpGl.libelle=new Promise(resolve=>finish=resolve);
  BEMETA.S.comp=['biene','libelle'];compUpdate(.016);
  const bee=active()[0].root;
  storyFinish(false,true);
  const after=scene.children.length;
  finish(templates[1]);await Promise.resolve();
  if(bee.parent||active().length||scene.children.length!==after||freed!==created)
    throw Error('Begleiter nach Abbruch');
  window.teamMaterials=[freed,created];
  if(first!==1||second!==1||fallback!==1||sharedFreed||enemies.length)
    throw Error('Freigabe beim Verlassen');
  return counts;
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
            counts = pg.evaluate('waves()')
            print(w, counts, 'Begleitermaterialien frei/gesamt', pg.evaluate('window.teamMaterials'))
            # Nach der ersten Welle dürfen die Zähler nicht weiter steigen.
            assert len({tuple(row[2:]) for row in counts}) == 1, counts
            assert counts[-1][1] > counts[-1][3], 'Keine Skelett-Texturen getestet'
            Path(OUT).mkdir(exist_ok=True)
            (Path(OUT) / f'gegner_{w}.png').write_bytes(b64decode(pg.evaluate('window.waveImage')))
            (Path(OUT) / f'begleiter_{w}.png').write_bytes(b64decode(pg.evaluate('window.teamImage')))
            assert not errors, errors
            pg.close()
        b.close()
finally:
    srv.shutdown()
