"""Vergleicht die Vorschau mit den echten Werten und dem gespeicherten Spielstand."""
from schnelltest import browser, server, sync_playwright


def pruefen(pg, url):
    fehler = []
    pg.on("pageerror", lambda e: fehler.append(str(e)))
    pg.goto(url)
    pg.locator("#pickGo").tap()
    pg.locator("#tSkip").tap()
    pg.wait_for_function("window.BE3D && BE3D.ready", timeout=60000)
    pg.evaluate("""() => {
        const {S:s,stats,render}=BEMETA;
        const click=q=>document.querySelector(q).click();
        const check=(ok,name)=>{if(!ok)throw Error(name)};
        const read=()=>JSON.stringify([s.gold,s.stones,s.gear,s.weapon]);
        const preview=()=>Array.from(document.querySelectorAll('.smithValues b'),b=>b.textContent);
        const verify=(values,name)=>{
            const st=stats();
            const actual=[st.kk,st.atk,st.hp].map(n=>n.toLocaleString('de-DE',{maximumFractionDigits:2}));
            check(JSON.stringify(values)===JSON.stringify(actual),name);
        };
        s.tab='ausr';s.asub='ruest';s.stones=3;s.gold=2680;
        s.gear[0].lvl=19;s.gear[0].gems=[{n:'Rubin',lv:2}];render();
        click('[data-g="0"]');
        check(document.querySelector('#slUp').disabled,'Steine fehlen');
        click('#mx');s.stones=4;
        const before=read();
        click('[data-g="0"]');
        check(before===read(),'Vorschau verändert Inventar');
        const helm=preview();click('#slUp');verify(helm,'Helm');
        check(s.gold===0&&s.stones===0&&s.gear[0].lvl===20,'Kosten');
        check(document.querySelectorAll('.skt').length===2,'Zweiter Sockel');
        click('#mx');s.gold=40000;s.stones=45;
        click('[data-g="w"]');
        const weapon=preview(),hp=stats().hp;
        click('#slUp');verify(weapon,'Stab');
        check(stats().hp===hp,'Leben beim Stab');
        click('#mx');
        const inventory=read();
        click('#allUp');click('#cancelAll');
        check(inventory===read(),'Abbruch');
        click('#allUp');
        const all=preview(),button=document.querySelector('#confirmAll');
        button.click();verify(all,'Alle verstärken');
        const after=read();button.click();
        check(after===read()&&after!==inventory,'Doppeltipp');
        s.pendingForge={slot:0,rar:3,bon:['Krit +3 %']};
        click('#forge');
        const forged=preview();
        click('#melt');click('#meltN');click('#keep');
        verify(forged,'Schmiedestück');
        check(s.gear[0].gems[0].n==='Rubin'&&s.gear[0].rar===3,'Juwel erhalten');
        const saved=JSON.parse(localStorage.be_meta_v1);
        check(read()===JSON.stringify([saved.gold,saved.stones,saved.gear,saved.weapon]),'Speichern');
    }""")
    assert not fehler, fehler


if __name__ == "__main__":
    srv, url = server()
    try:
        with sync_playwright() as p:
            b = browser(p)
            page = b.new_page(viewport=dict(width=360, height=640), is_mobile=True, has_touch=True)
            pruefen(page, url)
            b.close()
            print("Schmiede OK")
    finally:
        srv.shutdown()
