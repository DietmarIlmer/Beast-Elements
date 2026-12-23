"""Touch-HUD, erste manuelle Welle, Dev-Zugang und 2D-Rückfallmodus."""
from pathlib import Path
import sys
from schnelltest import browser, server, sync_playwright, OUT
def tippe(pg,selector):
    r=pg.locator(selector).bounding_box()
    pg.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)

HOOK = """
window.hudState=()=>({autoBau,autoF,wave,phase,paid:gold,built:BP.filter(s=>s.lv).length,
    pads:BP.filter(s=>s.plus.visible&&s.plus.parent.visible).length});
window.hudTower=()=>{
  const s=BP.find(s=>s.kind==='turm'&&unlocked(s)&&!s.lv);
  const v=new THREE.Vector3(s.x,.9,s.z).project(camera),r=canvas.getBoundingClientRect();
  return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};
};
window.hudEndWave=()=>{
  // Nur die Wellenzeit verkürzen. Der reguläre Übergang in die Bauphase bleibt aktiv.
  spawnQ.length=0;enemies.splice(0).forEach(e=>scene.remove(e.g));enemiesUpdate(.01,T);
};
"""


def pruefen(b, url, w, h, pick, saved_auto=False, dev=False):
    pg = b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    if saved_auto:
        pg.add_init_script("localStorage.setItem('be_autof','1');localStorage.setItem('be_autobau','1')")
    code=(Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text(encoding='utf-8')
    pg.route('**/js/kampf3d.js',lambda r:r.fulfill(content_type='text/javascript',body=code+HOOK))
    pg.goto(url+('?dev=1' if dev else ''))
    assert 'Mein Licht wird schwächer. Wer kommt mit mir durchs Tor?' in pg.locator('.pipCall').inner_text()
    assert 'Die anderen beiden triffst du auf deiner Reise.' in pg.locator('#starter').inner_text()
    assert pg.evaluate("document.querySelector('#app').inert && document.querySelector('#battle').inert")
    pg.locator('#picks .pick').nth(pick).tap()
    pg.tap('#pickGo')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    pg.evaluate("BEMETA.MODALS.menu()")
    if dev:
        pg.evaluate("const d=document.querySelector('#t3d').closest('details');if(d)d.open=true")
    assert pg.locator('#t3d').is_visible()==dev
    # Settings schließen über die vorhandene Rückkehrfunktion des Modals.
    pg.evaluate("document.querySelector('#modalRoot').innerHTML=''")
    if pg.locator('#tSkip').is_visible(): pg.tap('#tSkip')
    pg.wait_for_function("!document.querySelector('#enter').textContent.includes('⚡5')")
    tippe(pg,'#enter')
    pg.wait_for_function("BE3D.playing && __g.st==='play' && __g.phase==='bau'")
    pg.evaluate('window.__hold=true')
    pg.wait_for_function("!document.querySelector('#app').inert && document.querySelector('#battle').inert")
    assert pg.locator('#devMenu').is_visible()==dev
    assert pg.locator('#quitBtn').inner_text()=='✕ Aufgeben'
    assert pg.locator('#spd').inner_text()=='×1'
    tippe(pg,'#spd');assert pg.locator('#spd').inner_text()=='×1,5'
    tippe(pg,'#spd');assert pg.locator('#spd').inner_text()=='×1'
    if dev:
        pg.locator('#devMenu > summary').tap()
        for sel in ['#autoBtn','#autoF','#bvBtn']:
            assert pg.locator(sel).is_visible(),sel
        # Developing on a fresh profile: settings can be enabled despite the tutorial gate.
        pg.locator('#autoBtn').tap();pg.locator('#autoF').tap()
        assert pg.evaluate("hudState().autoBau && hudState().autoF")
        pg.locator('#autoBtn').tap();pg.locator('#autoF').tap()
        pg.locator('#devMenu > summary').tap()
    else:
        for sel in ['#look','#animBtn','#staffBtn','#skinBtn','#labBtn','#weltBtn','#metaBtn','#autoBtn','#autoF','#bvBtn']:
            assert not pg.locator(sel).is_visible(),sel
        # Even artificial events on hidden controls cannot bypass the first-wave gate.
        pg.evaluate("for(const id of ['autoBtn','autoF','bvBtn'])document.getElementById(id).click()")
        assert not pg.evaluate('hudState().autoBau || hudState().autoF')
    if not dev:
        pg.evaluate('__g.sim(8)')
        assert pg.evaluate("hudState().phase==='bau' && hudState().built===0")
    assert pg.locator('#fightB').is_visible() and pg.locator('#buildHint').is_visible()
    assert not pg.locator('#hint').is_visible() and not pg.locator('#sk1').is_visible()
    assert 'Bauphase' in pg.locator('#wave').inner_text()
    pg.screenshot(path=str(Path(OUT)/f'hud_bau_{w}.png'))
    if not dev:
        point=pg.evaluate('hudTower()');pg.touchscreen.tap(point['x'],point['y'])
        pg.wait_for_selector('#bau',state='visible')
        pg.locator('#bauC [data-k]').first.tap()
        assert pg.evaluate('hudState().built===1')
    tippe(pg,'#fightB');pg.evaluate('__g.sim(.1)')
    assert pg.locator('#sk1').is_visible() and pg.locator('#ult').is_visible()
    assert not pg.locator('#fight').is_visible() and not pg.locator('#near').is_visible()
    assert 'Welle 1' in pg.locator('#wave').inner_text()
    assert pg.evaluate('hudState().pads===0')
    assert ' ' in pg.locator('#sk1').text_content()
    pg.screenshot(path=str(Path(OUT)/f'hud_kampf_{w}.png'))
    # The real level-up selection must remain completely on-screen.
    pg.evaluate('__g.offer(true)')
    pg.wait_for_selector('#lvup',state='visible')
    pg.wait_for_timeout(800)  # Kartenanimation vollständig ansehen.
    assert 'Fähigkeit' in pg.locator('#lvT').inner_text()
    assert 'Neu würfeln' in pg.locator('#lvR').inner_text()
    for sel in ['#lvT','#lvR']:
        rect=pg.locator(sel).bounding_box()
        assert rect['y']>=0 and rect['y']+rect['height']<=h,rect
    pg.screenshot(path=str(Path(OUT)/f'hud_stufe_{w}.png'))
    pg.evaluate('window.__noAnim=true');pg.locator('#lvC .lc').first.tap()
    pg.wait_for_function("__g.st==='play'")
    pg.evaluate('__g.offer(false)');pg.wait_for_selector('#lvup',state='visible');pg.wait_for_timeout(800)
    assert 'Stufenaufstieg!' in pg.locator('#lvT').inner_text()
    rect=pg.locator('#lvR').bounding_box();assert rect['y']+rect['height']<=h,rect
    pg.screenshot(path=str(Path(OUT)/f'hud_aufstieg_{w}.png'))
    pg.locator('#lvC .lc').first.tap();pg.wait_for_function("__g.st==='play'")
    pg.evaluate('hudEndWave()')
    assert pg.evaluate("hudState().phase==='bau' && hudState().wave===1")
    if not dev:
        assert pg.locator('#autoBtn').is_visible() and pg.locator('#bvBtn').is_visible()
        assert not pg.locator('#autoF').is_visible()
        # The saved preference becomes effective only now; an unset preference stays off.
        assert pg.evaluate('hudState().autoBau')==saved_auto
        pg.locator('#bvBtn').tap();assert pg.locator('#bv').is_visible()
        pg.evaluate('__g.sim(8)')
        assert pg.evaluate("hudState().phase==='bau'")
        pg.locator('#bvX').tap()
    tippe(pg,'#fightB');pg.evaluate('__g.sim(.1)')
    assert pg.evaluate('hudState().wave===2')
    if not dev:
        assert pg.locator('#autoF').is_visible() and not pg.locator('#autoBtn').is_visible() and not pg.locator('#bvBtn').is_visible()
        assert pg.evaluate('hudState().autoF')==saved_auto
    tippe(pg,'#quitBtn');pg.wait_for_function('!BE3D.playing && document.querySelector("#app").inert')
    if dev:
        # Enter the existing test mode and make sure its tools are still reachable.
        pg.evaluate("BEMETA.MODALS.menu();const d=document.querySelector('#t3d').closest('details');if(d)d.open=true")
        pg.locator('#t3d').tap();pg.wait_for_selector('#playBtn',state='visible')
        pg.locator('#playBtn').tap();pg.locator('#map .node[data-l="0"]').tap()
        pg.wait_for_function("__g.st==='play' && !document.querySelector('#app').inert")
        pg.locator('#devMenu > summary').tap()
        for sel in ['#look','#animBtn','#heroBtn','#staffBtn','#skinBtn','#elemBtn','#weltBtn','#labBtn','#metaBtn']:
            assert pg.locator(sel).is_visible(),sel
        # Custom model picker is a nested disclosure, not the Dev menu itself.
        assert not pg.locator('#devPanel select').count()
        pg.locator('#heroBtn').tap()
        selected=pg.locator('#heroChoices [aria-pressed=true]')
        assert selected.count()==1 and selected.is_visible()
        model=selected.get_attribute('data-model')
        candidate=pg.locator(f'#heroChoices [data-model]:not([data-model="{model}"])').first
        other=candidate.get_attribute('data-model')
        candidate.tap()
        pg.wait_for_function("(k)=>document.querySelector('#heroChoices [data-model='+k+']').getAttribute('aria-pressed')==='true'",arg=other,timeout=60000)
        assert not pg.locator('#heroChoices').is_visible()
        pg.locator('#heroBtn').tap()
        pg.locator(f'#heroChoices [data-model="{model}"]').tap()
        pg.wait_for_function("(k)=>document.querySelector('#heroChoices [data-model='+k+']').getAttribute('aria-pressed')==='true'",arg=model,timeout=60000)
        assert 'Original' in pg.locator('#look').inner_text()
        pg.locator('#look').tap();assert 'Comic' in pg.locator('#look').inner_text()
        pg.locator('#look').tap();assert 'Original' in pg.locator('#look').inner_text()
        pg.locator('#animBtn').tap();assert pg.locator('#anims').is_visible()
        pg.locator('#devMenu > summary').tap();pg.locator('#animBtn').tap();assert not pg.locator('#anims').is_visible()
        pg.locator('#devMenu > summary').tap();pg.locator('#labBtn').tap();assert pg.locator('#lab').is_visible()
        pg.locator('#devMenu > summary').tap();pg.locator('#labBtn').tap();assert not pg.locator('#lab').is_visible()
        pg.locator('#devMenu > summary').tap();pg.screenshot(path=str(Path(OUT)/'hud_dev.png'))
        pg.locator('#metaBtn').tap();pg.wait_for_function("document.querySelector('#app').inert")
    # Use the actual 2D fallback if WebGL is not marked ready, not a duplicate HUD.
    pg.evaluate('BE3D.ready=false;BEMETA.MODALS.weltboss()')
    pg.locator('#go').tap();pg.wait_for_selector('#battle',state='visible')
    assert pg.evaluate("document.querySelector('#app').inert && !document.querySelector('#battle').inert")
    assert pg.locator('#bExit').inner_text()=='✕ Aufgeben'
    assert pg.locator('#sOneN').inner_text() not in ('Skill','Ultimate')
    pg.locator('#bSpeed').tap();assert pg.locator('#bSpeed').inner_text()=='×2'
    pg.locator('#bExit').tap()
    pg.wait_for_selector('#battle',state='hidden')
    assert pg.evaluate('document.querySelector("#battle").inert')
    assert not errors,errors
    pg.close()
    print(f'{w} × {h}, Dev={dev}, gespeicherte Automatik={saved_auto}: OK')


if __name__=='__main__':
    srv,url=server()
    try:
        Path(OUT).mkdir(exist_ok=True)
        with sync_playwright() as pw:
            b=browser(pw)
            cases=[(360,640,0,False,False),(390,844,1,True,False),(430,932,2,False,False),(360,640,0,False,True)]
            for args in (cases[-1:] if '--dev-only' in sys.argv else cases):
                pruefen(b,url,*args)
            b.close()
    finally:srv.shutdown()
