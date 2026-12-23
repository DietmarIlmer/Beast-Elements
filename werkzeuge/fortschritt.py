"""Ergänzung zum Schnelltest. Nutzt nur frische lokale Chromium-Profile."""
from schnelltest import browser, server, sync_playwright


def pruefen(pg, url):
    fehler = []
    pg.on("pageerror", lambda e: fehler.append(str(e)))
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("() => window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        const {S, MODALS:m}=BEMETA;
        const click=q=>document.querySelector(q).click();
        const check=(ok,name)=>{if(!ok)throw Error(name)};
        check(S.vil.plots.filter(p=>p.b==='banane').length===1,'Dorf');
        S.vil.coins=120;S.vil.tab='shop';m.dorf();click('[data-vb="0"]');
        check(S.vil.coins===0&&S.hammers===13,'Hammer');
        document.querySelector('#villScr').classList.add('hidden');
        S.arena.ruhm=260;S.arena.tab='shop';m.arena();
        click('[data-ab="4"]');click('[data-ab="6"]');
        check(S.arena.ruhm===0&&S.arena.fights===6&&S.gems.Smaragd===1,'Arena');
        S.ev.tab='auf';m.event();click('[data-t="0"]');click('[data-t="0"]');
        check(S.ev.tickets===1,'Login doppelt');
        document.querySelector('#eventScr').classList.add('hidden');
        S.login.day=5;m.daily();click('[data-dt="login"]');
        click('[data-ld="5"]');click('[data-ld="5"]');
        check(S.bag.truheJ===1,'Juwelen');
        click('#mx');
        const win=()=>BEMETA.storyEnd({win:true,wave:3,waves:3,kills:12,base:1});
        win();click('#chapterAct');click('#chapterAct');
        check(S.gear[0].lvl===7&&S.stones===1&&S.pev.tasks[2][1]===1,'Helm');
        click('#ovOk');
        S.lvl=10;win();click('#chapterAct');click('[data-rescue="otter"]');
        check(S.forestFriend==='otter'&&S.owned.otter===1&&!document.querySelector('#rescue'),'Rettung');
        check(S.guild.gt.c[0][0]===24,'Gilde');
        S.calendarDay--;S.calendarWeek-=7;S.weekly[1][1]=19;
        BEMETA.saveGame();
    }""")
    pg.reload()
    pg.wait_for_function("() => window.BEMETA && BEMETA.S.starterReady")
    assert pg.evaluate("""() => {
        const s=BEMETA.S;
        return s.calendarDay>0&&s.login.day===6&&s.login.claimed[5]&&
          s.weekly[1][1]===0&&s.ev.tickets===1&&!s.ev.claimed.t0&&
          s.forestFriend==='otter'&&s.arena.fights===6;
    }""")
    assert not fehler, fehler


def kombi(pg, url):
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("() => window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        BEMETA.S.lvl=3;BEMETA.render();document.querySelector('#enter').click();
    }""")
    pg.wait_for_function("() => __g.st==='play' && __g.CUR.l===2")
    assert pg.evaluate("""() => {
        window.__noAnim=true;__g.startKampf();
        for(const first of [true,false]){
          __g.offer(first);document.querySelector('#lvC .lc').click();
        }
        const s=BEMETA.S;
        return __g.own.kette===3&&__g.own.spatz===3&&!s.fa.spatz&&
          s.weekly[1][1]===1&&s.ev.tasks[1][1]===1&&s.pev.tasks[3][1]===5;
    }""")


def wasser(pg, url):
    pg.goto(url)
    pg.locator("#picks button").nth(2).tap()
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("() => window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        BEMETA.S.lvl=3;BEMETA.render();document.querySelector('#enter').click();
    }""")
    pg.wait_for_function("() => __g.st==='play' && __g.CUR.l===2")
    pg.evaluate("""() => {
        const g=__g;
        window.__noAnim=true;g.startKampf();
        for(const first of [true,false]){
          g.offer(first);document.querySelector('#lvC .lc').click();
        }
        if(g.own.flut!==3||g.own.strahl!==3||BEMETA.S.fa.strahl)throw Error('Wasserprobe');
        g.hero.atkCd=10;
        g.abT.flut=g.abT.strahl=10;
        g.spawn('normal',3);
        const targets=g.E.slice(-3),p=g.hero.obj.position;
        targets.forEach((e,i)=>{
            e.g.position.set(p.x+(i===2?1.6:0),0,p.z-[3,5,4][i]);
            e.hp=e.max=10000;e.spd=0;
        });
        if(!g.cast('strahl'))throw Error('Kein Strahl');
        g.sim(.35);
        if(!targets.slice(0,2).every(e=>e.hp<10000)||targets[2].hp!==10000)
            throw Error('Strahl trifft falsche Ziele');
        const before=targets.map(e=>e.hp);
        if(!g.cast('flut'))throw Error('Keine Welle');
        g.sim(.65);
        if(!targets.every((e,i)=>e.hp<before[i]&&e.slowT>0&&e.kb?.z<0))
            throw Error('Wellenwirkung fehlt');
    }""")


def patrouille(pg, url):
    """Simulierte Zeit in einem frischen Profil, ohne echte Wartezeiten."""
    pg.goto(url)
    pg.locator('#pickGo').tap()
    pg.locator('#tSkip').tap()
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        const check=(ok,name)=>{if(!ok)throw Error(name)};
        const click=id=>{MODALS.offline();document.getElementById(id).click()};
        const now=Date.now();
        S.sta=0;S.staT=now-30*60000;S.offline=S.staT;
        click('claim');
        check(S.sta===10&&S.hammers===4&&S.faT===0,'30 Minuten');
        S.offline-=30*60000;click('claim');
        check(S.hammers===6&&S.faT===1,'Zwei halbe Stunden');
        click('quick');
        check(S.quickUsed===1&&S.sta===10&&S.faT===3,'Täglich gratis');
        click('quick');
        check(S.sta===0&&S.faT===5&&S.lv===2&&S.pxp===32,'Bezahlte Patrouille');
        S.calendarDay--;S.staT=now-86400000;S.offline=now-86400000;
        click('claim');
        check(S.sta===70&&S.faT===17&&!S.quickUsed,'Tag und 12-Stunden-Grenze');
        S.priv=true;S.offline=now-2*86400000;
        click('claim');
        check(S.faT===41,'24-Stunden-Grenze');
        S.priv=false;S.calendarWeek-=7;S.calendarDay-=7;
        S.weekly[1][1]=10;S.sta=0;S.staT=now-7*86400000;
        BEMETA.saveGame();
    }""")
    pg.add_init_script("""(() => {
        const original=Date.now;
        Date.now=()=>original()+8*86400000;
    })()""")
    pg.reload()
    pg.wait_for_function("window.BEMETA && BEMETA.S.starterReady")
    assert pg.evaluate("""() => {
        const s=BEMETA.S;
        return s.weekly[1][1]===0 && s.sta===140 && s.faT===51 && s.dia===250;
    }""")
    pg.reload()
    pg.wait_for_function("window.BEMETA && BEMETA.S.starterReady")
    assert pg.evaluate("BEMETA.S.faT===51 && BEMETA.S.dia===250")


def chronik(pg, url):
    """Erster Weltboss, Sternaufstieg und einmalige Gutschrift auf einem alten Profil."""
    pg.goto(url)
    pg.locator('#pickGo').tap()
    pg.locator('#tSkip').tap()
    pg.evaluate("""() => {
        const {S,storyEnd,saveGame}=BEMETA;
        S.lvl=10;S.lv=40;
        storyEnd({win:true,wave:6,waves:6,base:.8,kills:36});
        delete S.sagaCount;delete S.sagaDay;
        saveGame();
    }""")
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    pg.evaluate("""() => {
        const {S,mq}=BEMETA,click=q=>document.querySelector(q).click();
        click('#sagaOpen');
        const take=document.querySelector('#sagaClaim');
        take.click();take.click();
        if(S.hfr[S.starter]!==65)throw Error('Trophäe oder Tagesbonus');
        click('#sagaHero');click('#hdUp');
        if(S.owned[S.starter]!==3||S.hfr[S.starter]!==5)throw Error('Sternaufstieg');
        S.mq={i:5,goal:5};S.zl.begl=4;S.ticketsB=1;
        if(mq().done)throw Error('Mission zu früh');
        S.tab='zieh';BEMETA.render();click('[data-p=begl][data-n="1"]');
        if(!mq().done)throw Error('Begleiter nicht gezählt');
        S.tab='home';BEMETA.saveGame();
    }""")
    pg.reload()
    pg.wait_for_function('window.BEMETA && BEMETA.S.starterReady')
    pg.locator('#sagaOpen').click()
    assert not pg.locator('#sagaClaim').count()
    assert pg.evaluate('BEMETA.S.hfr[BEMETA.S.starter]===5')
    pg.evaluate("""() => {
        const {S,storyEnd}=BEMETA;
        document.querySelector('#mx').click();
        const now=Date.now();Date.now=()=>now+86400000;
        storyEnd({win:true,wave:3,waves:3,base:1,kills:8});
        document.querySelector('#ovOk').click();
        document.querySelector('#sagaOpen').click();
        document.querySelector('#sagaClaim').click();
        if(S.hfr[S.starter]!==10)throw Error('Tagwechsel');
    }""")


def dorflager(pg, url):
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.evaluate("""() => {
        const {S, MODALS}=BEMETA, v=S.vil;
        let now=Date.now();
        Date.now=()=>now;
        v.coins=500;
        v.plots[0]={b:'banane',lv:1,t:now-9*3600000};
        v.plots[1]={b:'muehle',lv:1,t:now-30000};
        MODALS.dorf();
        const click=q=>document.querySelector(q).click();
        click('#vAll');
        if(v.coins!==500+8*6*12)throw Error('Lagergrenze');
        now+=30000;
        click('#vAll');
        click('#vAll');
        if(v.coins!==1077)throw Error('Restmenge oder Doppelklick');
        now+=600000;
        click('.vplot[data-p="0"]');
        click('#vUp');
        const before=v.coins;
        click('#vAll');
        if(v.plots[0].lv!==2||v.coins-before!==22)throw Error('Rückwirkende Produktion');
    }""")


def schmiedestueck(pg, url):
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.evaluate("""() => {
        const s=BEMETA.S;
        s.hammers=1;s.tab='ausr';s.asub='ruest';
        BEMETA.render();
        document.querySelector('#forge').click();
    }""")
    teil = pg.evaluate("BEMETA.S.pendingForge")
    assert teil and pg.evaluate("BEMETA.S.hammers===0")
    pg.reload()
    pg.wait_for_function("window.BEMETA && BEMETA.S.starterReady")
    pg.evaluate("""() => {
        const s=BEMETA.S;
        s.tab='ausr';s.asub='ruest';
        BEMETA.render();
        document.querySelector('#forge').click();
    }""")
    assert pg.evaluate("BEMETA.S.pendingForge") == teil
    pg.evaluate("""() => {
        const s=BEMETA.S;
        const click=q=>document.querySelector(q).click();
        s.stash=Array.from({length:40},()=>({slot:2,rar:1,bon:[]}));
        const before=JSON.stringify([s.stash,s.gear,s.pendingForge]);
        click('#keep');click('#store');
        if(before!==JSON.stringify([s.stash,s.gear,s.pendingForge]))throw Error('Lager voll');
        s.stash=[];click('#store');
    }""")
    assert pg.evaluate("BEMETA.S.stash") == [teil]
    assert pg.evaluate("!BEMETA.S.pendingForge && BEMETA.S.hammers===0")
    pg.reload()
    pg.wait_for_function("window.BEMETA && BEMETA.S.starterReady")
    assert pg.evaluate("BEMETA.S.stash") == [teil]
    assert pg.evaluate("!BEMETA.S.pendingForge && BEMETA.S.hammers===0")


def waechterbuch(pg, url):
    """Freischaltung ohne neue Speicherfelder, auch in Runde zwei."""
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        const open=(ch,lvl,w)=>{
            Object.assign(S,{ch,lvl});
            MODALS.gegner(w);
            return document.querySelectorAll('.fieldNotes details').length;
        };
        if(open(1,7,0)!==0||open(1,8,0)!==1||open(2,1,0)!==2)
            throw Error('Spur oder Trophäe zu früh');
        if(open(2,1,2)||document.querySelector('.en-boss'))
            throw Error('Unbekannte Welt');
        for(let i=0;i<8;i++){
            if(open(9,1,i)!==2||!document.querySelector('.matchup').textContent.includes('+15 %'))
                throw Error('Wächter oder Element fehlt');
        }
        if(document.querySelectorAll('[data-gw] i').length!==8)
            throw Error('Erinnerungen in zweiter Runde');
    }""")


def dorffragmente(pg, url):
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.vil.tab='shop';S.vil.coins=249;MODALS.dorf();
        const open=()=>document.querySelector('[data-vb="3"]');
        if(!open().disabled)throw Error('Preisgrenze');
        S.vil.coins=500;S.owned.hase=2;S.owned.wolf=15;MODALS.dorf();open().click();
        if(document.querySelector('[data-frag=wolf]'))throw Error('Maximalrang');
        document.querySelector('[data-frag=hase]').click();
        document.querySelector('#mx').click();
        if(S.vil.coins!==500||S.hfr.hase)throw Error('Abbruch');
        open().click();
        const pay=document.querySelector('#fragPay');
        if(!pay.disabled)throw Error('Keine Auswahl');
        document.querySelector('[data-frag=hase]').click();
        pay.click();pay.disabled=false;pay.click();
        if(S.vil.coins!==250||S.hfr.hase!==5)throw Error('Doppelkauf');
    }""")
    pg.reload()
    pg.wait_for_function("window.BEMETA && BEMETA.S.starterReady")
    assert pg.evaluate("BEMETA.S.vil.coins===250 && BEMETA.S.hfr.hase===5")


def rueckkampf(pg, url):
    fehler = []
    pg.on("pageerror", lambda e: fehler.append(str(e)))
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    # Eine echte Niederlage über die 3D-Brücke auslösen.
    pg.evaluate("""() => {
        const s=BEMETA.S;
        s.gold=1120;s.stones=2;s.gear[1].rar=2;
        document.querySelector('#enter').click();
    }""")
    pg.wait_for_function("BE3D.playing && __g.st==='play'")
    pg.evaluate("() => {__g.startKampf();__g.base.hp=0;__g.sim(.1)}")
    pg.wait_for_selector("#retryForge")
    assert pg.locator("#retryForge").get_attribute("data-slot") == "1"
    pg.evaluate("""() => {
        const button=document.querySelector('#retryForge');
        button.click();button.click();
    }""")
    assert pg.locator("#retryForge").is_disabled()
    assert pg.evaluate("""() => {
        const s=JSON.parse(localStorage.be_meta_v1);
        return s.gold===0 && s.stones===0 && s.gear[1].lvl===7 && s.spirit['1-1']===1;
    }""")
    pg.locator(".retryLinks summary").tap()
    assert pg.locator("#ovRetry").evaluate("b=>b.getBoundingClientRect().bottom<=innerHeight")
    sta = pg.evaluate("BEMETA.S.sta")
    pg.locator("#ovRetry").tap()
    pg.wait_for_function("BE3D.playing && __g.st==='play'")
    assert pg.evaluate("BEMETA.S.sta") == sta-5
    pg.evaluate("() => {__g.startKampf();__g.base.hp=0;__g.sim(.1)}")
    pg.wait_for_selector("#ovRetry")
    assert pg.locator("#retryForge").count() == 0
    assert pg.locator(".retryLinks[open] [data-pu]").count() == 4
    assert "6 %" in pg.locator(".retrySpirit").text_content()
    pg.locator('[data-pu="ausr"]').tap()
    assert pg.evaluate("BEMETA.S.tab==='ausr'")
    assert not fehler, fehler


def einstieg(pg, url):
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        const {S}=BEMETA;
        S.sta=5;S.staT=Date.now();S.pxp=60;S.lv=1;
        const dia=S.dia,tickets=S.ticketsH;
        const start=document.querySelector('#enter');
        start.click();start.click();
        if(S.sta!==0||S.lv!==2||S.dia!==dia+50||S.ticketsH!==tickets+1)
            throw Error('Start oder Levelaufstieg doppelt');
    }""")
    pg.wait_for_function("BE3D.playing")
    pg.wait_for_timeout(600)
    assert pg.locator("#coachEl,#scrim").count() == 0
    pg.evaluate("document.querySelector('#quitBtn').click()")
    pg.wait_for_function("!BE3D.playing")
    pg.evaluate("""() => {
        const {S,MODALS}=BEMETA;
        S.sta=4;S.staT=Date.now()-178000;MODALS.staBuy();
    }""")
    assert "Gratis" in pg.locator("#staTime").inner_text()
    pg.wait_for_function("document.querySelector('#staTime').textContent==='1 Start möglich'", timeout=6000)
    assert pg.evaluate("BEMETA.S.sta===5")


def wellen(pg, url):
    pg.goto(url)
    pg.locator('#pickGo').tap()
    pg.locator('#tSkip').tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        BEMETA.S.lvl=10;
        document.querySelector('#enter').click();
    }""")
    pg.wait_for_function("BE3D.playing && __g.st==='play'")
    pg.evaluate("() => { window.__hold=true; __g.startKampf() }")
    for typ, hinweis in [('brecher','Brecher vorn'), ('flieger','Flieger im Anflug'),
                         ('elite','Elite vorn')]:
        pg.evaluate("() => __g.skip()")
        if typ == "elite":
            assert pg.locator("#toast").text_content() == "Welle 4"
            pg.evaluate("() => __g.skip()")
        assert hinweis in pg.locator('#toast').text_content()
        pg.evaluate("() => __g.sim(1.3)")
        assert pg.evaluate("__g.E[0].type") == typ
    pg.evaluate("() => __g.skip()")
    assert 'Boss' in pg.locator('#toast').text_content()
    pg.evaluate("() => __g.bossNow({l:4, hp:1000000}) && true")
    assert pg.locator('.bossStage').text_content() == 'Zwischenboss'
    assert pg.locator('.bossTrack.phases').count() == 0
    pg.evaluate("() => __g.bossNow({l:9, hp:1000000}) && true")
    for phase, prozent in enumerate([100, 60, 30], 1):
        pg.evaluate("""p => {
            const boss=__g.E[0];
            boss.hp=boss.max*p/100;
            __g.sim(1/30);
        }""", prozent)
        if phase == 3:
            # Bei einem schnellen zweiten Treffer bleibt die vorige Reaktion
            # zunächst lesbar. Das Leben wird trotzdem sofort aktualisiert.
            assert pg.locator('.bossStage').text_content() == 'Boss · Phase 2/3'
            assert pg.locator('.bossTrack.phases').get_attribute('aria-valuenow') == str(prozent)
            pg.evaluate('() => __g.sim(1.2)')
        assert pg.locator('.bossStage').text_content() == f'Boss · Phase {phase}/3'
        balken = pg.locator('.bossTrack.phases')
        assert balken.get_attribute('aria-valuenow') == str(prozent)
        assert balken.evaluate("el => el.firstChild.offsetWidth>0 && el.getBoundingClientRect().bottom<=document.querySelector('#wave').getBoundingClientRect().bottom")


if __name__ == "__main__":
    srv, url = server()
    try:
        with sync_playwright() as p:
            b = browser(p)
            for test in (pruefen, kombi, wasser, patrouille, chronik, dorflager, schmiedestueck, waechterbuch, dorffragmente, einstieg, wellen):
                page = b.new_page(viewport=dict(width=360, height=760), is_mobile=True, has_touch=True)
                test(page, url)
                page.close()
                print(test.__name__, "OK")
            page = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
            rueckkampf(page, url)
            print("rueckkampf OK")
            b.close()
    finally:
        srv.shutdown()
