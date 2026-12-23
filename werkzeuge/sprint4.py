"""Sprint 4: tatsächliche Belohnungsbuchungen, Schutzzeit, Touch, Audio und Manifest."""
from pathlib import Path
from schnelltest import browser, server, sync_playwright, OUT


def test(pg,url,w):
    pg.set_default_timeout(60000)
    pg.set_default_navigation_timeout(90000)
    errors=[]
    pg.on('pageerror',lambda e: errors.append(str(e)))
    # The browser can report vibration calls; don't require physical vibration hardware.
    pg.add_init_script("""window.vibrationCalls=[];Object.defineProperty(navigator,'vibrate',{configurable:true,value:x=>{vibrationCalls.push(x);return true}});""")
    pg.goto(url,wait_until='domcontentloaded')
    pg.tap('#pickGo');pg.tap('#tSkip')
    pg.wait_for_function('window.BE3D && BE3D.ready',timeout=60000)
    def ev(s):return pg.evaluate(s)
    def modal(k):ev(f'BEMETA.MODALS.{k}()')
    def back():pg.tap('#mx')
    def items():return ev("""()=>Object.fromEntries([...document.querySelectorAll('#rewardModal [data-item]')].map(e=>[e.dataset.item,+e.dataset.count]))""")
    def opened(title=None):
        pg.wait_for_selector('#rewardModal')
        if title:assert title in pg.inner_text('#rewardTitle')
        assert ev("""()=>{const r=document.querySelector('#rewardModal').getBoundingClientRect(),f=document.querySelector('.s4-reward-actions').getBoundingClientRect(),g=document.querySelector('.s4-reward-grid');return r.left>=-1&&r.right<=innerWidth+1&&f.bottom<=innerHeight+1&&g.scrollWidth<=g.clientWidth+1&&[...g.children].every(c=>c.scrollWidth<=c.clientWidth+1)}""")
        assert ev("""()=>document.querySelector('#modalRoot').inert&&document.querySelector('#nav').inert""")
        pg.wait_for_function("""()=>[...document.querySelectorAll('#rewardModal .s4-reward-card')].every(c=>{const e=c.querySelector('.s4-reward-art img');return e&&e.complete&&e.naturalWidth>0})""")
        assert ev("""()=>[...document.querySelectorAll('#rewardModal .s4-reward-head>.s4-reward-art,#rewardModal .s4-reward-card>.s4-reward-art')].every(a=>{const r=a.getBoundingClientRect(),i=a.querySelector('img')?.getBoundingClientRect();return i&&i.top>=r.top-1&&i.bottom<=r.bottom+1&&i.left>=r.left-1&&i.right<=r.right+1})""")
    def finish(sel='#rewardDone'):
        pg.wait_for_function("s=>!document.querySelector(s)?.disabled",arg=sel)
        pg.tap(sel);pg.wait_for_selector('#rewardModal',state='detached')
        assert ev("!document.querySelector('#nav').inert")
    def photo(name):pg.screenshot(path=str(Path(OUT)/f'sprint4_{name}_{w}.png'))
    # 3 tasks + newly unlocked activity chest, actual stored awards including XP.
    ev("""()=>{const s=BEMETA.S;s.lv=20;s.pxp=0;s.season.lv=1;s.season.xp=90;s.dailies.slice(0,3).forEach(d=>d[1]=d[2]);window.old=JSON.parse(JSON.stringify(s));BEMETA.MODALS.daily()}""")
    if w==360:
        # Same JS task: submit and click the receipt again before 350ms have elapsed.
        assert ev("""()=>{const b=document.querySelector('#dayAll');b.click();const a=document.querySelector('#rewardModal');if(!a)return false;a.click();b.click();return document.querySelector('#rewardModal')===a&&a.querySelector('#rewardDone').disabled}""")
    else:pg.tap('#dayAll')
    opened('Ziele abgeschlossen');got=items();assert got=={'gold':8000,'dia':20,'stones':5,'faT':3,'picks':5,'seasonXP':30,'xp':111},got
    assert ev("""()=>{const s=JSON.parse(localStorage.be_meta_v1);return s.gold===old.gold+8000&&s.dia===old.dia+20&&s.pxp===111&&s.season.lv===2&&s.season.xp===20}""")
    pg.wait_for_timeout(650);photo('daily');finish()
    # Repeat claim doesn't pay again. All remaining tasks also include guild coins/multiple chest items.
    ev("BEMETA.S.dailies.forEach(d=>d[1]=d[2]);BEMETA.MODALS.daily()")
    pg.tap('#dayAll');opened();got=items();assert got['guild']==20 and got['xp']==375 and got['seasonXP']==60 and got['truheG']==1 and got['truheJ']==1 and got['marks']==3,got
    pg.wait_for_timeout(650);photo('many')
    ev("document.querySelector('.s4-reward-scroll').scrollTop=99999")
    assert ev("()=>{const p=document.querySelector('.s4-reward-scroll'),c=p.querySelector('.s4-reward-card:last-child');return c.getBoundingClientRect().bottom<=p.getBoundingClientRect().bottom+1}")
    finish();back()
    # Repeated chest, bag balance, and exact gold amount. Counter should eventually agree.
    ev("BEMETA.S.bag.truheG=2;BEMETA.MODALS.btab='tru';BEMETA.MODALS.beutel()")
    pg.tap('[data-op=G]');opened('Gold-Truhe');assert items()=={'gold':25000};pg.wait_for_timeout(650);photo('chest')
    pg.wait_for_function("!document.querySelector('#nextChest').disabled");pg.tap('#nextChest');opened('Gold-Truhe');assert items()=={'gold':25000};finish('#chestDone');assert ev('BEMETA.S.bag.truheG===0');back()
    # Login hero and existing hero duplicate actually show what was received.
    ev("BEMETA.S.login={day:7,claimed:{}};delete BEMETA.S.owned.orang;BEMETA.MODALS.dtab='login';BEMETA.MODALS.dailyHub()")
    pg.tap('[data-ld="7"]');opened('Tag 7');assert items()=={'hero:orang':1},items();pg.wait_for_timeout(550);photo('hero');finish();back()
    # Offline: use two hours to guarantee all three reward categories.
    ev("BEMETA.S.offline=Date.now()-120*60000;BEMETA.S.patrolMinutes=0;BEMETA.MODALS.offline()")
    pg.tap('#claim');opened('Offline');got=items();assert got['gold']>0 and got['hammers']==6 and got['faT']==2,got;finish()
    modal('offline');assert pg.is_disabled('#claim');pg.tap('.pop-hint')
    # Slot persisted receipt: forced guaranteed jackpot and phoenix, actual reward IDs.
    ev("""()=>{const s=BEMETA.S;s.marks=1;s.pity=249;s.glPh=124;s.glCloud=false;s.glReceipt=null;delete s.compOwn.phoenix;BEMETA.MODALS.glueck();const rnd=Math.random;Math.random=()=>.01;try{document.querySelector('#spin').click()}finally{Math.random=rnd}}""")
    opened('Hauptpreis');got=items();assert got['cloud']==1 and got['comp:phoenix']==1 and got['hammers']==1,got
    assert ev('JSON.parse(localStorage.be_meta_v1).glReceipt.jackpot');pg.reload(wait_until='domcontentloaded');pg.wait_for_function('window.BEMETA&&BEMETA.S.starterReady');modal('glueck');opened('Hauptpreis');assert items()==got;finish('#glReceiptDone');assert ev('BEMETA.S.glReceipt===null&&BEMETA.S.marks===0');back()
    # Donnerschmiede: payout / bonus sparks, guaranteed mythic, duplicate actual shards.
    ev("BEMETA.S.pev.tickets=3;BEMETA.S.pev.pity=99;BEMETA.S.pev.draws=0;BEMETA.S.pev.claimed={};BEMETA.S.pev.tab='zieh';BEMETA.MODALS.kalender()")
    pg.tap('[data-ce=pev]');pg.tap('#eventScr [data-d="1"]');opened('Mythischer Fund');assert items()=={'sparks':10,'weapon':1},items();finish()
    ev("""()=>{BEMETA.S.pev.pity=99;document.querySelector('#eventScr [data-d="1"]').click()}""");opened('Donnerschmiede');assert items()=={'sparks':10,'hammerShards':10},items();finish()
    # The previously advertised milestone really awards its two resources.
    ev("""()=>{BEMETA.S.pev.draws=80;document.querySelector('#eventScr [data-et=auf]').click();document.querySelector('#eventScr [data-et=zieh]').click()}""")
    pg.tap('#eventScr [data-ms="10"]');opened('Schmiede-Meilenstein');assert items()=={'dia':200,'sparks':50},items();finish()
    for milestone,expected in [(20,{'stones':30,'sparks':50}),(40,{'essenz':60,'sparks':50}),(60,{'truheJ':1,'sparks':50}),(80,{'forgeFrame':1,'sparks':50})]:
        pg.tap(f'#eventScr [data-ms="{milestone}"]');opened('Schmiede-Meilenstein');assert items()==expected,items();finish()
    pg.tap('#evX')
    ev("BEMETA.S.tab='ausr';BEMETA.S.asub='ruest';BEMETA.render()")
    pg.tap('[data-x=frame]');assert pg.get_attribute('[data-e="Schmiedemeister"]','data-o')=='1'
    pg.tap('[data-e="Schmiedemeister"]');modal('profil')
    assert pg.locator('#pfCv.forgeFrame').count()==1 and ev("JSON.parse(localStorage.be_meta_v1).extra.frame==='Schmiedemeister'")
    back()
    # Prior cinematic still works, then the receipt describes the actual weapon duplicate.
    ev("BEMETA.S.tab='zieh';BEMETA.S.weapon.rar=5;BEMETA.S.dia=500;window.__noAnim=true;BEMETA.render()")
    pg.tap('[data-p=waffe][data-n="1"]');pg.tap('#rvOk');opened('Deine Ziehung')
    assert items()=={'stones':3},items();finish()
    # Wheel's prize is booked once before the animation, and shown in the same modal.
    ev("""()=>{BEMETA.S.wheel.free=true;BEMETA.S.wheel.skip=true;BEMETA.MODALS.rad();const r=Math.random;Math.random=()=>.51;try{document.querySelector('#spinF').click()}finally{Math.random=r}}""")
    opened('Glücksrad');assert items()=={'gold':10000},items();finish();back()
    # Arena and village rewards use authoritative balances on a full-screen menu.
    ev("BEMETA.S.arena.done=5;BEMETA.S.arena.chest=false;BEMETA.S.arena.tab='kampf';BEMETA.MODALS.arena()")
    pg.tap('#arChest');opened('Arena-Tageskiste');assert items()=={'dia':50,'ruhm':100},items();finish();pg.tap('#aX')
    ev("BEMETA.S.vil.tab='dorf';BEMETA.S.vil.plots[0]={b:'banane',lv:1,t:Date.now()-600000};BEMETA.MODALS.dorf()")
    pg.tap('#vAll');opened('Dorf-Ernte');assert items()['vcoins']>0;finish();pg.tap('#vX')
    # Audio/haptic switch persistence, no additional AudioContext for mine. Muted/vibration off survives reload.
    modal('menu');assert ev("SoundManager.volume>0 && SFX.ctx!==null")
    pg.tap('#hapticT');assert pg.get_attribute('#hapticT','aria-checked')=='false';ev("GameHaptics.enabled=false;window.vibrationCalls=[];triggerHaptic('success')");assert ev('vibrationCalls.length')==0
    pg.tap('#sndT');assert ev('SoundManager.muted');ev("document.querySelector('#sndVolume').value=35;document.querySelector('#sndVolume').dispatchEvent(new Event('input',{bubbles:true}))")
    assert ev('SoundManager.volume===.35');photo('settings');pg.reload(wait_until='domcontentloaded');pg.wait_for_function('window.BEMETA&&BEMETA.S.starterReady');assert ev('SoundManager.muted&&SoundManager.volume===.35&&!GameHaptics.enabled')
    # Manifest and all local, correctly-sized images, portrait scope compatible with Pages subdirectory.
    assert ev("""async()=>{const link=document.querySelector('link[rel=manifest]'),m=await fetch(link.href).then(r=>r.json());if(m.display!=='standalone'||m.orientation!=='portrait'||m.scope!=='./'||m.start_url!=='./')return false;return (await Promise.all(m.icons.map(async x=>{const i=new Image();i.src=new URL(x.src,link.href);await i.decode();return i.naturalWidth===+x.sizes.split('x')[0]&&i.naturalHeight===i.naturalWidth}))).every(Boolean)}""")
    assert ev("getComputedStyle(document.body).overscrollBehavior==='none'&&getComputedStyle(document.body).touchAction==='manipulation'")
    assert not errors,errors
    print(w,'RewardModal, echte Auszahlung, Schutzzeit, Animation, Spielstand, Touch, Audio/Haptik und PWA OK',flush=True)


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as p:
            b=browser(p)
            for w,h in [(360,640),(390,844),(430,932)]:
                ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='no-preference' if w==360 else 'reduce')
                test(ctx.new_page(),url,w);ctx.close()
            b.close()
    finally:srv.shutdown()
