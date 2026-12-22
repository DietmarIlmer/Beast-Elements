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


if __name__ == "__main__":
    srv, url = server()
    try:
        with sync_playwright() as p:
            b = browser(p)
            for test in (pruefen, kombi, wasser):
                page = b.new_page(viewport=dict(width=360, height=760), is_mobile=True, has_touch=True)
                test(page, url)
                page.close()
                print(test.__name__, "OK")
            b.close()
    finally:
        srv.shutdown()
