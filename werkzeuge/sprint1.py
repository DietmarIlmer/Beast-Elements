"""Sprint 1: gezielte Touch-Regressionsprüfungen bei 360–430 px, ohne echte Käufe."""
from schnelltest import browser,server,sync_playwright,OUT
from pathlib import Path

def test(pg,url,w):
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.route('**/img/dorftal.webp',lambda route:route.abort())
    pg.goto(url)
    pg.tap('#pickGo')
    pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    def ev(code): return pg.evaluate(code)
    def modal(k): ev(f'BEMETA.MODALS.{k}()')
    def back(): pg.tap('#mx')
    ev("""()=>{const s=BEMETA.S;s.vil.tab='dorf';s.vil.lv=2;s.vil.coins=1200;s.vil.plots=['banane','muehle','ofen','steinbruch','eishaus','windrad','rathaus',null,null].map(b=>({b,lv:b==='rathaus'?2:3,t:Date.now()-7*3600000,w:null}));s.owned.luchs=1;BEMETA.MODALS.dorf()}""")
    # Slow/failed image is a green fallback; building layout does not depend on image decode.
    assert pg.locator('.sc-dorf').evaluate("e=>getComputedStyle(e).backgroundColor")=='rgb(53, 110, 67)'
    assert pg.locator('.vplot.locked:disabled').count()==2
    assert 'Ab Rathaus Lv. 3' in pg.locator('.vplot.locked').first.inner_text()
    assert ev("""()=>{const map=document.querySelector('.villMap').getBoundingClientRect(),top=document.querySelector('.vtop').getBoundingClientRect();return [...document.querySelectorAll('.vbub')].every(e=>{const r=e.getBoundingClientRect(),b=e.closest('.vplot').getBoundingClientRect();return r.top>=map.top-1&&r.top>top.bottom&&r.bottom<=map.bottom&&Math.abs((r.left+r.right-b.left-b.right)/2)<2})}""")
    assert '1.200' in pg.inner_text('.vtop')
    pg.unroute('**/img/dorftal.webp')
    pg.tap('[data-vt=bew]')
    assert pg.is_visible('[data-assign=luchs]')
    assert ev("""()=>{const b=document.querySelector('.scr-body'),p=b.querySelector('p');return p.getBoundingClientRect().top>b.getBoundingClientRect().top+5}""")
    pg.tap('[data-assign=luchs]')
    pg.tap('[data-vassign="0"]')
    assert ev("BEMETA.S.vil.plots[0].w==='luchs' && JSON.parse(localStorage.be_meta_v1).vil.plots[0].w==='luchs'")
    assert 'arbeitet in:' in pg.inner_text('#villScr')
    pg.tap('[data-vt=info]')
    assert 'Später:' not in pg.inner_text('#villScr')
    pg.tap('[data-vt=dorf]')
    pg.wait_for_function("document.querySelector('.sc-dorf .stage>img').complete")
    pg.screenshot(path=str(Path(OUT)/f'sprint_dorf_{w}.png'))
    pg.tap('#vX')
    ev("BEMETA.S.tab='unter';BEMETA.S.statues.erde=0;BEMETA.render()")
    pg.tap('[data-k=staerke] .plate')
    pg.tap('[data-tk=erde]')
    pg.wait_for_selector('.tdet')
    assert '0 % → +1 %' in pg.inner_text('.tdb').replace('\xa0',' ')
    pg.wait_for_selector('#modalRoot .ib')
    pg.tap('#modalRoot .ib')
    assert pg.locator('#infoOverlay .infoDialog').evaluate("""e=>{const r=e.getBoundingClientRect(),p=document.querySelector('#phone').getBoundingClientRect();return r.left>=p.left&&r.right<=p.right&&r.top>=p.top&&r.bottom<=p.bottom&&getComputedStyle(e.querySelector('.infoScroll')).overflowY==='auto'}""")
    pg.tap('#infoClose')
    back()
    ev("""()=>{const s=BEMETA.S;s.tab='ausr';s.asub='ruest';s.stones=1300;s.gear[0].rar=2;s.gear[0].bon=['Krit +3 %'];s.stash=[{slot:0,rar:2,bon:[]},{slot:6,rar:3,bon:[]}];BEMETA.render()}""")
    assert pg.locator('.stonechip').count()==0 and '1.300' in pg.inner_text('.smithInventory')
    pg.tap('[data-g="0"]')
    assert 'Seltener Helm' in pg.inner_text('.smithHead')
    assert 'Bonus wählen' in pg.inner_text('label[for=reforgeSlot]')
    assert ev("""()=>[...document.querySelectorAll('.smithValues b')].every(e=>/^[-\\d.]+$/.test(e.textContent))""")
    back()
    pg.tap('#stashB')
    assert 'Seltener Helm' in pg.inner_text('#mbody') and 'Episches Amulett' in pg.inner_text('#mbody')
    back()
    pg.tap('#statsB')
    assert not ev("""()=>/\\d+\\.\\d{1,2}\\s*%/.test(document.querySelector('#mbody').textContent)""")
    back()
    ev("BEMETA.S.bag.truheG=0;BEMETA.S.bag.truheJ=1;BEMETA.MODALS.btab='tru';BEMETA.MODALS.beutel()")
    assert pg.locator('.chestBag .bag-it').count()==1
    assert pg.locator('[data-op=J]').locator('..').get_attribute('class').startswith('bag-it chest')
    pg.tap('[data-op=J]')
    pg.tap('#chestDone')
    assert pg.locator('.chestBag .bag-it').count()==0
    back()
    ev("BEMETA.S.passes.monat=false;BEMETA.S.priv=false;BEMETA.S.adFree=false;BEMETA.MODALS.ptab='p';BEMETA.MODALS.pass()")
    assert pg.locator('[data-buy]').count()==3 and pg.locator('[data-cl]').count()==0
    back()
    ev("BEMETA.S.passes.monat=true;BEMETA.S.passes.claimedM=false;BEMETA.MODALS.pass()")
    assert pg.locator('[data-buy]').count()==2 and pg.locator('[data-cl=M]').count()==1
    assert pg.inner_text('[data-cl=M]')=='Täglich abholen'
    back()
    ev("""()=>{const s=BEMETA.S;s.dailies.forEach((d,i)=>d[1]=i===0||i===2?d[2]:0);s.dailyClaimed={0:1};BEMETA.MODALS.dtab='daily';BEMETA.MODALS.dailyHub()}""")
    assert pg.locator('.qlist .q').first.locator('[data-i="2"]').count()==1
    assert 'Abgeholt' in pg.locator('.qlist .q').last.inner_text()
    pg.tap('.qlist [data-i="2"]')
    assert ev('!!BEMETA.S.dailyClaimed[2]')
    assert pg.locator('.qlist .q.cl').count()==2
    pg.tap('#rewardDone')
    pg.tap('[data-dt=woche]')
    back()
    modal('begl')
    assert pg.locator('.wishSlot[data-wish]').count()==2
    pg.tap('[data-wish="2"]')
    k=pg.locator('[data-wk]').first.get_attribute('data-wk')
    pg.locator('[data-wk]').first.tap()
    assert ev(f"BEMETA.S.cwish[2]==='{k}' && JSON.parse(localStorage.be_meta_v1).cwish[2]==='{k}'")
    pg.tap('[data-wish="2"]')
    pg.tap('#wishClear')
    assert ev('BEMETA.S.cwish[2]===null')
    back()
    modal('dun')
    pg.screenshot(path=str(Path(OUT)/f'sprint_dungeon_{w}.png'))
    pg.wait_for_function("""()=>[...document.querySelectorAll('.dungeonActions')].every(r=>{const [a,b]=r.children,x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return Math.abs(x.top-y.top)<2&&x.right<=y.left&&x.width>100&&y.width>100})""")
    back()
    ev("BEMETA.S.pev.tickets=1240;BEMETA.S.pev.tab='zieh';BEMETA.MODALS.events()")
    pg.tap('[data-ev=pay]')
    assert '1.240' in pg.inner_text('.keyPill')
    assert ev("""()=>{const t=document.querySelector('#eventScr .menuBar h2');return t.scrollWidth<=t.clientWidth+1&&t.scrollHeight<=t.clientHeight+1}""")
    pg.screenshot(path=str(Path(OUT)/f'sprint_schmiede_{w}.png'))
    pg.tap('#evX')
    if pg.is_visible('#mx'):back()
    ev("BEMETA.S.arena.pts=1240;BEMETA.S.arena.tab='kampf';BEMETA.MODALS.modi()")
    pg.tap('[data-k=arena] .plate')
    assert '1.240 Punkte' in pg.inner_text('.ar-head')
    assert 'Automatischer Kampf gegen Herausforderer.' in pg.inner_text('#eventScr')
    assert 'Lokal' not in pg.inner_text('#eventScr .menuBar')
    pg.tap('#aX')
    if pg.is_visible('#mx'):back()
    ev("BEMETA.S.tab='zieh';BEMETA.render()")
    assert '1.500' in pg.inner_text('.bn-waffe [data-n="10"]')
    ev("BEMETA.S.weapon.rar=5;BEMETA.S.dia=2500;window.__noAnim=true;BEMETA.render()")
    before=ev('BEMETA.S.stones')
    pg.tap('.bn-waffe [data-n="1"]')
    pg.wait_for_selector('#reveal img[src$="i_ore.webp"]')
    assert ev('BEMETA.S.stones')==before+3
    assert 'drop-shadow' in pg.locator('#reveal img[src$="i_ore.webp"]').evaluate('e=>getComputedStyle(e).filter')
    pg.tap('#rvOk')
    pg.tap('#rewardDone')
    ev("""()=>{const s=BEMETA.S;s.tab='home';s.homeLayoutSet=true;s.fullHome=true;s.freePack=true;s.wheel.free=false;s.bag.truheG=s.bag.truheJ=0;s.offline=Date.now();s.bpChoices=0;s.ticketsH=100;s.gold=100000;s.stones=900;BEMETA.render()}""")
    assert not pg.locator('.trail #moreHome,.trail .en-open').count()
    for k in ('tagesshop','rad','beutel','offline','modi','news'):
        assert pg.locator(f'[data-m={k}] .dot').count()==0,k
    assert pg.locator('#nav [data-tab=zieh] .dot').count()==0
    ev("BEMETA.S.wheel.free=true;BEMETA.render()")
    assert pg.locator('[data-m=rad] .dot').count()==1
    pg.tap('[data-m=rad]')
    pg.tap('#spinF')
    assert not ev('BEMETA.S.wheel.free')
    pg.tap('#rewardDone');back()
    assert pg.locator('[data-m=rad] .dot').count()==0
    ev("BEMETA.S.freePack=false;BEMETA.render()")
    assert pg.locator('[data-m=tagesshop] .dot').count()==1
    pg.tap('[data-m=tagesshop]')
    assert '5× Helden-Ticket' in pg.inner_text('#shopc')
    pg.tap('#free')
    assert ev('BEMETA.S.freePack && JSON.parse(localStorage.be_meta_v1).freePack')
    pg.tap('#rewardDone')
    pg.tap('#nav [data-tab=home]')
    assert pg.locator('[data-m=tagesshop] .dot').count()==0
    assert pg.inner_text('#topFr')=='Freunde' and pg.inner_text('#topPost')=='Post'
    assert not errors,errors
    print(w,'Dorf, Statuen, Ausrüstung, Truhen, Pässe, Ziele, Wünsche, Dungeons, Arena, Währungen und Hinweise OK')

if __name__=='__main__':
    srv,url=server()
    try:
        Path(OUT).mkdir(exist_ok=True)
        with sync_playwright() as pw:
            b=browser(pw)
            for w,h in [(360,640),(390,844),(430,932)]:
                pg=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
                test(pg,url,w)
                pg.close()
            b.close()
    finally:srv.shutdown()
