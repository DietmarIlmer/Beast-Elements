"""Alle 16 echten Auswahlkarten und Detailseiten in drei Handygrößen."""
from pathlib import Path
from schnelltest import browser,server,sync_playwright

# Nur der Test-Server erlaubt eine deterministische Auswahl aller Karten im
# echten Turmkampf; die Auswahl- und Darstellungslogik bleibt die des Spiels.
HOOK = """
window.polishCards=(index,upgrade=false)=>{
  window.__hold=true;window.__noAnim=true;
  const ids=Object.keys(AB).slice(index,index+3);
  STORY.fa=Object.fromEntries(ids.map(id=>[id,{q:1,st:0,mul:1}]));
  Object.keys(own).forEach(id=>delete own[id]);
  if(upgrade)ids.forEach(id=>own[id]=2);
  state='play';
  const rnd=Math.random;Math.random=()=>0;
  try{offer(!upgrade);}finally{Math.random=rnd;}
  return ids.map(id=>AB[id].n);
};
"""
def test(pg,url,code):
    errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('**/js/kampf3d.js',lambda r:r.fulfill(content_type='text/javascript',body=code+HOOK))
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    pg.evaluate("""()=>{const s=BEMETA.S;s.fa.kette={q:1,st:0,fr:20};s.tab='fa';BEMETA.render()}""")
    assert pg.locator('.fa-c').count()==16
    assert pg.evaluate("""()=>{
        for(const c of document.querySelectorAll('.fa-c')){
            const i=c.querySelector('.fa-i'),e=c.querySelector('.fa-e');
            const a=i.getBoundingClientRect(),b=e.getBoundingClientRect();
            if(b.left<a.left||b.top<a.top||b.right>a.right+1||b.bottom>a.bottom+1)return false;
        }
        const rail=document.querySelector('.combos');
        return getComputedStyle(rail).maskImage.includes('linear-gradient') &&
               rail.scrollWidth>rail.clientWidth;
    }""")
    # Letzte Karte vollständig erreichbar, auch auf kurzen Displays.
    pg.eval_on_selector('#view','e=>e.scrollTop=e.scrollHeight')
    assert pg.evaluate("""()=>{
        const c=document.querySelector('[data-f=dolch]').getBoundingClientRect(),
              v=document.querySelector('#view').getBoundingClientRect(),n=document.querySelector('#nav').getBoundingClientRect();
        return c.bottom<=Math.min(v.bottom,n.top)-2&&c.top>=v.top-1;
    }""")
    # Angezeigte Zielzahlen entsprechen den echten Startstufen (4+L / 5+L).
    for k,label in [('hagel','5 Ziele'),('schwarm','6 Ziele')]:
        pg.locator(f'[data-f={k}]').click()
        assert label in pg.inner_text('.skillEffect')
        pg.tap('#mx')
    # Alle Details, ohne versehentliche Freischaltung.
    assert pg.evaluate("""()=>{
        const saved=JSON.stringify(BEMETA.S.fa);
        for(const c of document.querySelectorAll('.fa-c')){
            c.click();
            const t=document.querySelector('.skillEffect');
            if(!t?.textContent.trim()||document.querySelector('#mbody').scrollWidth>document.querySelector('#mbody').clientWidth+2)return false;
            if(c.classList.contains('off')&&document.querySelector('#star'))return false;
            document.querySelector('#mx').click();
        }return saved===JSON.stringify(BEMETA.S.fa);
    }""")
    pg.tap('[data-f=kette]')
    assert '20 / 200' in pg.inner_text('.skillProgress')
    assert 'Noch 180 Fragmente' in pg.inner_text('.skillProgress')
    assert pg.is_disabled('#star')
    pg.tap('[data-t=s]')
    assert '20 / 200' in pg.inner_text('.skillProgress')
    pg.tap('#mx')
    pg.evaluate("()=>{BEMETA.S.fa.kette.fr=220;BEMETA.render()}")
    pg.tap('[data-f=kette]')
    assert pg.is_enabled('#star')
    pg.tap('#star')
    assert '20 / 400' in pg.inner_text('.skillProgress')
    assert pg.evaluate('JSON.parse(localStorage.be_meta_v1).fa.kette.st')==1
    pg.tap('#mx')
    pg.evaluate("()=>{BEMETA.S.tower.floor=12;BEMETA.MODALS.turm()}")
    pg.tap('#tFight')
    pg.wait_for_function('BE3D.playing && __g && __g.st==="choose"',timeout=60000)
    names=set()
    for i in range(0,16,3):
        for upgrade in (False,True):
            expected=pg.evaluate('([i,u])=>polishCards(i,u)',[i,upgrade])
            pg.wait_for_function("[...document.querySelectorAll('#lvC .lc')].every(e=>e.getAnimations().every(a=>a.playState==='finished'))",timeout=12000)
            cards=pg.locator('#lvC .lc')
            if not upgrade:
                assert pg.locator('#lvC .lc em').count()==len(expected)
            else:
                assert not pg.locator('#lvC .lc em').count()
            visible=pg.locator('#lvC .lc:not(.st) .rib').all_text_contents()
            assert sorted(visible)==sorted(expected),(visible,expected)
            names.update(visible)
            result=pg.evaluate("""()=>{
                return [...document.querySelectorAll('#lvC .lc')].map(c=>{
                    const r=c.getBoundingClientRect(),title=c.querySelector('.rib').getBoundingClientRect(),
                          em=c.querySelector('em')?.getBoundingClientRect(),pen=c.querySelector('.pen').getBoundingClientRect(),
                          e=c.querySelector('.pen>.el')?.getBoundingClientRect();
                    const ok=r.x>=0&&r.right<=innerWidth+1&&title.height>0&&
                       (!em||em.bottom<=title.top-1)&&
                       (!e||e.left>=pen.left&&e.right<=pen.right&&e.top>=pen.top&&e.bottom<=pen.bottom)&&
                       c.scrollWidth<=c.clientWidth+2;
                    return {name:c.innerText,ok,r:r.toJSON(),title:title.toJSON(),em:em?.toJSON(),pen:pen.toJSON(),el:e?.toJSON(),sw:c.scrollWidth,cw:c.clientWidth};
                });
            }""")
            assert all(x['ok'] for x in result),(expected,upgrade,result)
    assert len(names)==16
    assert not errs,errs

if __name__=='__main__':
    srv,url=server()
    try:
        code=(Path(__file__).resolve().parents[1]/'js/kampf3d.js').read_text(encoding='utf-8')
        with sync_playwright() as p:
            b=browser(p)
            for w,h in [(360,640),(390,844),(430,932)]:
                pg=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
                pg.set_default_timeout(20000)
                test(pg,url,code)
                print(w,'16 Karten, Details, Fortschritt und Layout OK',flush=True)
                pg.close()
            b.close()
    finally:srv.shutdown()
