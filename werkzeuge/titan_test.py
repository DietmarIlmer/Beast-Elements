"""Isolierter Tagesboss-Durchlauf. python werkzeuge/titan_test.py"""
from schnelltest import server, sync_playwright, WEBGL
from pathlib import Path
import shutil

srv, url = server()
with sync_playwright() as pw:
    chrome = next((str(Path(path).resolve()) for path in
                   [shutil.which("google-chrome"), pw.chromium.executable_path,
                    "/usr/lib/chromium/chromium"] if path and Path(path).exists()), None)
    browser = pw.chromium.launch(executable_path=chrome, args=WEBGL)
    page = browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
    page.on("response", lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    # Nur die Testseite bekommt Zugriff auf lokale Funktionen und reproduzierbare Karten.
    def instrument(route):
        src = Path(__file__).resolve().parents[1].joinpath("js/kampf3d.js").read_text()
        src = src.replace("activeOffer=cards;", """activeOffer=cards;
          if(!start && window.fixtureCards){
            cards.splice(0,2,...['move','hp'].map(k=>pool.find(c=>c.s?.k===k)));
            window.fixtureCards=false;
          }""")
        src += """
        window.titanTest={
          speed:()=>moveSpeed({slowT:0}),
          level:()=>{window.fixtureCards=true;gainXP('boss')},
          hit:()=>{
            const e=enemies.find(e=>e.wb);
            dmgEnemy(e,50,{noCrit:true});bodyLight(e,0);
            return [e.pulseEnd-e.nextPulse+155,e.body.material.emissive.r];
          },
          time:()=>WB?.t,damage:()=>WB?.dmg,
          read:()=>enemies.find(e=>e.wb)?.body.material.emissive.r
        };"""
        route.fulfill(content_type="text/javascript",body=src)
    page.route("**/js/kampf3d.js*", instrument)
    page.goto(url,wait_until="domcontentloaded")
    run = page.evaluate
    page.wait_for_function("window.BEMETA")
    run("""()=>{
      const c=s=>document.querySelector(s)?.click();
      c('#picks .pick:nth-child(3)');c('#pickGo');c('#tSkip');c('#scrim');
      const S=BEMETA.S;
      Object.assign(S,{tab:'gilde',ch:5,lvl:1,lv:25});
      Object.assign(S.guild.boss,{tries:2,el:'feuer'});
      BEMETA.render();c('.spot[data-k=boss]');
    }""")
    page.wait_for_function("window.BE3D?.ready")
    page.locator('#campFight').tap()
    page.wait_for_function("document.body.classList.contains('wb')&&__g.ready&&__g.st==='choose'")
    run("()=>{window.__hold=window.__noAnim=true;__g.hero.hp=__g.hero.max=1000000}")
    page.locator('#lvC .lc').first.tap()
    run("__g.sim(.1)")
    assert run("titanTest.time()>59 && __g.E.some(e=>e.wb&&e.kit)")
    boxes = run("""()=>['#quitBtn','#spd','#autoF','#wave','#titanTrack','#bossLife','#toast'].map(s=>{
      const r=document.querySelector(s).getBoundingClientRect();
      return [r.x,r.y,r.width,r.height,r.bottom]
    })""")
    print("HUD", boxes, flush=True)
    assert all(min(w,h)>=44 and x+w<=382 for x,y,w,h,_ in boxes[:3])
    assert all(8<=boxes[i+1][1]-boxes[i][4]<=10 for i in [0,1])
    assert all(boxes[i][4]<boxes[i+1][1] for i in [3,4,5])
    assert run("document.querySelector('#titanTrack').innerText.replace(/\\s/g,'').includes('15k30k65k')")
    pulse, value = run("titanTest.hit()")
    assert pulse==80 and 0<value<=.401
    page.wait_for_function("titanTest.read()<.001")
    speed=run("titanTest.speed()")
    run("()=>{titanTest.level();__g.sim(.9)}")
    page.wait_for_function("document.querySelectorAll('#lvC .statSculpt').length===2 && [...document.querySelectorAll('#lvC .statSculpt')].every(i=>i.naturalWidth)")
    card=page.locator('#lvC .lc').filter(has_text="Flinke Füße")
    assert "+10 % Lauftempo" in card.inner_text()
    card.tap()
    assert abs(run("titanTest.speed()")/speed-1.10)<1e-6
    phases=set()
    for _ in range(190):
        if not run("document.body.classList.contains('wb')"):
            break
        if run("__g.st==='choose'"):
            page.locator('#lvC .lc').first.tap()
        run("__g.sim(.5)")
        phase=run("__g.E.find(e=>e.wb)?.bph")
        if phase is not None:
            phases.add(phase)
        assert run("""()=>[...document.querySelectorAll('.enemyLife:not([hidden])')].every(b=>{
          const m=new DOMMatrix(getComputedStyle(b).transform);
          return m.b===0&&m.c===0
        })""")
    print("Phasen", phases, "Fehler", errors,flush=True)
    assert phases=={0,1,2} and not run("document.body.classList.contains('wb')")
    assert run("BEMETA.S.guild.boss.tries===1 && BEMETA.S.guild.boss.personal>0")
    assert not errors, errors
    browser.close()
srv.shutdown()
