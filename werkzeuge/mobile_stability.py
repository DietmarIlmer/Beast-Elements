"""Mobile Abnahme mit nativen Chrome-Gesten und isolierten Testprofilen."""
from pathlib import Path
import shutil, sys
from schnelltest import server, sync_playwright, WEBGL

srv, url = server()
out = Path('handypass_bilder')
out.mkdir(exist_ok=True)


def swipe(p, dx, dy):
    cdp = p.context.new_cdp_session(p)
    box = p.locator('#turnHero').bounding_box()
    x, y = (box[k] + box[d]/2 for k,d in [('x','width'), ('y','height')])
    assert p.evaluate('([x,y])=>document.elementFromPoint(x,y).id', [x,y]) == 'turnHero'
    for i in range(13):
        cdp.send('Input.dispatchTouchEvent', dict(type='touchMove' if i else 'touchStart',
            touchPoints=[dict(x=x+dx*i/12, y=y+dy*i/12, id=1)]))
        p.wait_for_timeout(24)
    p.wait_for_timeout(140)
    cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    cdp.detach()
    p.wait_for_timeout(350)


def test(b, width, height):
    size=f'{width}x{height}'
    p = b.new_page(viewport=dict(width=width,height=height), is_mobile=True,has_touch=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
    p.on('response', lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    run = p.evaluate
    # Messpunkte nur im Testbrowser, ohne Änderung am ausgelieferten Spiel.
    for name, old, new in [
        ('menues','window.BEMETA={','window.BEMETA={toast,'),
        ('kampf3d','  const gestures={','  window.yaw=()=>rot; const gestures={')]:
        src = Path('js/'+name+'.js').read_text()
        assert src.count(old)==1
        if name=='kampf3d':
            src += '\nwindow.rules={applyMark,tickMarks,bossPhase};'
        p.route('**/js/'+name+'.js*',lambda route,request,body=src.replace(old,new):
                route.fulfill(body=body,content_type='application/javascript'))
    try:
        p.goto(url, wait_until='domcontentloaded')
        p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
        run("""()=>{
          window.q=s=>document.querySelector(s); window.c=s=>q(s)?.click();
          c('#picks .pick:nth-child(3)');c('#pickGo');c('#tSkip');c('#scrim');
          window.S=BEMETA.S;
          Object.assign(S,{tab:'home',ch:1,lvl:2,lv:25,sta:30});BEMETA.render();
          window.boxes=()=>['#view','.home','.side','#enter'].map(s=>{
            const {x,y,width,height}=q(s).getBoundingClientRect();return [x,y,width,height]});
        }""")
        p.wait_for_timeout(2500)
        p.wait_for_selector('#toastRoot:empty',state='attached')
        before=run('boxes()')
        print(size,'Home',before)
        run("BEMETA.toast(q('.forestLine').textContent)")
        p.wait_for_function("q('.toast')?.innerText.startsWith('Pip ·')&&getComputedStyle(q('.toast')).opacity==='1'")
        current = run('boxes()')
        print('Vergleich',current)
        assert current == before
        assert run("getComputedStyle(q('.forestLine')).opacity==='0'")
        assert run("q('#toastRoot').getBoundingClientRect().bottom<=q('#nav').getBoundingClientRect().top+1")
        p.screenshot(path=str(out/f'pip{size}.png'))
        p.wait_for_selector('#toastRoot:empty',state='attached')
        current = run('boxes()')
        print('Vergleich',current)
        assert current == before
        run("()=>{Object.assign(S,{tab:'ausr',asub:'held',ch:5});BEMETA.render()}")
        p.wait_for_function("window.yaw&&q('#stillHero').hidden")
        p.wait_for_timeout(500)
        run("window.v=q('#view');v.scrollTop=0;window.angle=yaw()")
        swipe(p,3,-185)
        print('Scroll',run('v.scrollTop'),run('yaw()-angle'))
        assert run('v.scrollTop>0 && yaw()===angle')
        print(run("['#view','#view>.menuBar','.slot.sup'].map(s=>q(s)?.getBoundingClientRect().toJSON())"))
        p.screenshot(path=str(out/f'held{size}.png'))
        assert run("""()=>{
          const r=v.getBoundingClientRect(), h=q('#view>.menuBar'), t=h.getBoundingClientRect();
          console.log(t.top,r.top);
          return t.top===r.top && [.1,.5,.9].map(k=>r.left+r.width*k).every(x=>h.contains(document.elementFromPoint(x,r.top+1))
            && !v.contains(document.elementFromPoint(x,r.top-1))) &&
            [...document.querySelectorAll('.slot.sup')].every(el=>{
              const a=el.getBoundingClientRect();return a.top>=t.bottom && a.bottom<=r.bottom});
        }""")
        run('v.scrollTop=0;window.angle=yaw()')
        p.wait_for_timeout(200)
        swipe(p,95,2)
        print('Drehung',run('yaw()-angle'))
        assert run('yaw()-angle>0.8 && v.scrollTop===0')
        run("()=>{Object.assign(S,{tab:'home',ch:1,lvl:6});BEMETA.render();c('#enter')}")
        p.wait_for_function("window.__g&&__g.ready&&__g.phase==='bau'&&BE3D.playing")
        run("window.__hold=window.__noAnim=true;if(__g.st==='choose')c('#lvC .lc');__g.startKampf()")
        hud=run("""()=>['#quitBtn','#spd','#autoF'].map(s=>{
          const el=q(s),r=el.getBoundingClientRect();return [s,r.x,r.y,r.width,r.height,
            !el.hidden&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight]
        })""")
        print(size,'Kampf-HUD',hud)
        assert all(w>=44 and h>=44 and inside for _,x,y,w,h,inside in hud),hud
        assert all(y2>=y1+h1+8 or x2>=x1+w1+8
                   for (_,x1,y1,w1,h1,_),(_,x2,y2,_,_,_) in zip(hud,hud[1:])),hud
        if (width,height)==(390,844):
            assert run("""()=>{
              __g.sim(1.7);
              const e=__g.E[0],{applyMark,tickMarks,bossPhase}=rules;
              e.hp=e.max=100000;
              if([.701,.7,.351,.35].map(bossPhase).join()!=='0,1,1,2')return false;
              for(const [x,y] of [['wasser','blitz'],['feuer','wind'],['wasser','eis'],
                  ['erde','feuer'],['licht','schatten']]){
                for(const [a,b] of [[x,y],[y,x]]){
                  e.marks=new Map();applyMark(e,a);tickMarks(e,5);
                  if(e.marks.size)return false;
                  const n=__g.chains;
                  applyMark(e,a);tickMarks(e,4.9);applyMark(e,b);
                  if(e.marks.size||__g.chains!==n+1)return false;
                }
              }
              return true;
            }""")
            print('10 Reaktionen, Ablauf und Bossphasen OK')
    finally:
        print('Fehler',errors)
        p.screenshot(path=str(out/f'ende{size}.png'))
        p.close()
    assert not errors


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('google-chrome'),args=WEBGL)
    sizes=[tuple(map(int,s.split('x'))) for s in sys.argv[1:]] or [(390,680),(390,844)]
    for width,height in sizes:
        test(browser,width,height)
    browser.close()
srv.shutdown()

