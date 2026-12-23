"""Echte WebGL-Kämpfe, reproduzierbare Treffer und Grenzfälle im lokalen Testprofil."""
from schnelltest import server, browser, sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory

hooks = """
// Bei angehaltener Simulation nur auf Anforderung zeichnen.
const renderFrame=renderer.render.bind(renderer);
renderer.render=(...args)=>{if(!window.__hold||preparing)renderFrame(...args)};
window.testCombat={
 frame:()=>renderFrame(scene,camera),
 hit:dmgEnemy, tick:tickMarks, zone:zonesUpdate, sync:syncVitals,
 get fields(){return zones}, get range(){return rangeRing.visible},
 get cards(){return skillArt},
 targets(){
   const p=hero.obj.position;
   return Array.from({length:6},(_,i)=>{
     const e=makeBug('normal');e.hp=e.max=20000;
     e.g.position.set(p.x+(i%3-1)*1.6,0,p.z-3-Math.floor(i/3)*1.7);
     return e;
   });
 },
 last(){
   spawnQ=[];wave=WAVES.length;xp=xpNeed()-1;hero.atkCd=10;
   enemies.splice(0).forEach(e=>scene.remove(e.g));
   const e=makeBug('normal');e.hp=1;dmgEnemy(e,100);
 },
 position(i){
   const s=BP[i],p=new THREE.Vector3(s.x,.9,s.z).project(camera);
   const r=canvas.getBoundingClientRect();
   return [r.left+(1+p.x)*r.width/2,r.top+(1-p.y)*r.height/2];
 }
}
"""
srv,url=server()
with sync_playwright() as pw, TemporaryDirectory() as out:
    print('Screenshots',out)
    b=browser(pw)
    t=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    t.set_default_timeout(100000)
    errors=[]
    def error(msg):
        print('ERROR',msg)
        errors.append(msg)
    t.on('pageerror',lambda e:error(e.stack))
    t.on('console',lambda m:error(m.text[:360]) if m.type=='error' else None)
    t.on('response',lambda r:error(r.url) if r.status>=400 else None)
    t.route('https://fonts.googleapis.com/**',lambda route:route.fulfill(content_type='text/css',body=''))
    t.route('**/kampf3d.js*',lambda route:route.fulfill(content_type='text/javascript',
        body=(Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text()+hooks))
    t.goto(url,wait_until='domcontentloaded')
    run=t.evaluate
    def snap(name):
        print(name)
        run('h.frame()')
        t.screenshot(path=out+'/'+name+'.png')
    t.wait_for_function('window.BE3D?.ready')
    run("""()=>{
      window.q=s=>document.querySelector(s);window.c=s=>q(s).click();
      c('#picks .pick:nth-child(3)');c('#pickGo');q('#tSkip')?.click();
      window.S=BEMETA.S;window.g=__g;window.h=testCombat;
      window.__noAnim=true;window.__hold=true;
      Object.assign(S,{ch:2,lvl:1});S.tower.floor=12;
      S.fa={hagel:{q:1,st:0},kette:{q:1,st:0},nova:{q:1,st:0}};
      BEMETA.render();BEMETA.MODALS.turm();
    }""")
    def start(sel):
        run("sel=>{window.at=performance.now();c(sel)}",sel)
        t.wait_for_function("g.ready && BE3D.playing && !q('#ldCover')")
        print(sel,'ms',run('Math.round(performance.now()-at)'))
    t.wait_for_timeout(2500)  # Vorschau der aktuellen Etage lesen
    start('#tFight')
    assert run("""g.st==='choose'&&g.gold===0&&!g.BP.some(s=>s.pad.visible)&&!q('#gold').offsetWidth&&
        q('#wave').innerText.includes('13')&&Object.keys(h.cards).length===16&&
        ['hagel','kette'].every(k=>q('#lvC img[src*="ab_'+k+'"]').naturalWidth>0)&&!!q('.chainBadge')""")
    snap('tower')
    run("()=>{c('#lvC button');g.sim(2.4)}")
    assert run('g.E.length>0')
    snap('towerFight')
    run("""()=>{c('#quitBtn');q('#scrim')?.click();S.ch=1;S.lvl=1;S.tab='home';BEMETA.render()}""")
    start('#enter')
    assert run("g.kills===0&&g.phase==='bau'&&g.wave===0&&!Object.keys(g.own).length&&!q('#wave').textContent.includes('Etage')&&!q('#lvup').offsetWidth")
    snap('story')
    t.touchscreen.tap(*run('h.position(0)'))
    assert run("g.st==='build'&&h.range&&!!q('.blueprint')")
    snap('build')
    run("c('.blueprint')")
    assert run("g.BP[0].lv===1")
    run("()=>{g.openBau(6);c('.blueprint');g.openBau(6)}")
    assert run("q('#bauC').innerText.includes('120 → 220')")
    snap('wall')
    run("()=>{g.closeBau();g.gold=0;g.openBau(4)}")
    assert run("q('.blueprint').disabled")
    run("()=>{g.closeBau();c('#fightB');window.targets=h.targets();g.own.kette=1;g.cast('kette');g.sim(1.1);g.hero.s1=4;g.hero.ult=63;h.sync()}")
    print('chain',run('[g.chains,g.st,g.phase,g.E.map(e=>[...e.marks?.keys()||[]])]'))
    assert run("g.chains>0")
    snap('chain')
    run("""()=>{
      function check(ok,msg){if(!ok)throw Error(msg)}
      const [a,b,c,d,e,f]=targets;
      for(const x of targets)x.marks?.clear();
      const hit=(t,element)=>h.hit(t,1,{element,noCrit:true});
      hit(a,'wasser');h.tick(a,5);check(!a.marks.size,'Ablauf');
      const count=g.chains;
      const before=targets.map(x=>x.hp);hit(a,'blitz');hit(a,'wasser');
      check(targets.slice(1).filter((x,i)=>x.hp<before[i+1]).length===4,'Vier Sprünge');
      check(g.chains===count+1,'Elektro');
      hit(b,'feuer');hit(b,'wind');hit(c,'erde');hit(c,'feuer');
      check(h.fields.some(z=>z.T===4),'Lava');
      h.zone(.1);check(a.burnT>0,'Brand');
      hit(d,'eis');hit(d,'wasser');check(d.frost===2&&d.ice.visible,'Frost');
      g.hero.hp=40;hit(e,'licht');hit(e,'schatten');check(g.hero.hp>40,'Heilung');
      check(g.chains===count+5,'Kettenzahl');
    }""")
    snap('frost')
    run("()=>{h.last();g.sim(1.7)}")
    assert run("g.st==='win'&&!q('#lvup').offsetWidth&&q('#winFx')")
    t.wait_for_selector('#resOver',state='attached',timeout=10000)
    if run("!!q('#rewardModal')"):
        t.locator('#rewardModal footer button').first.click(timeout=10000)
    t.wait_for_selector('#resOver .ocard',timeout=10000)
    assert run("q('#resOver').textContent.includes('Kettenreaktionen')")
    assert not errors,errors
    print('OK')
    b.close()
srv.shutdown()
