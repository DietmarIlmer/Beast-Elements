"""Playwright-Regression für die Solo-Navigation und alte lokale Profile."""
from schnelltest import server, browser, sync_playwright

srv, url = server()
with sync_playwright() as p:
    b = browser(p)
    page = b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(e.stack))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 and r.url.startswith(url) else None)
    page.route("https://fonts.**", lambda r: r.abort())
    page.goto(url+'?dev=1', wait_until='domcontentloaded')
    run = page.evaluate
    page.wait_for_selector('#picks .pick')
    run("""() => {
      document.querySelector('#picks .pick').click();
      document.querySelector('#pickGo').click();
      document.querySelector('#tSkip')?.click();
      const S=BEMETA.S;
      if(GameIcons.source('hammer')===GameIcons.source('thunder-hammer')||
         !GameIcons.source('thunderstorm').endsWith('elem_lightning.webp')||
         RewardModal.counted('Schmiedehämmer',1)!=='Schmiedehammer'||
         RewardModal.counted('Schmiedehämmer',2)!=='Schmiedehämmer')throw Error('Gewinnanzeige');
      S.gold=12345;S.guild.coins=1200;S.guild.tech.fell=3;S.guild.boss.my=334;
      delete S.guild.campClaims;delete S.guild.boss.personal;delete S.mine.pickTime;
      S.tab='gilde';S.gtab='war';S.usub='kerker';S.crystals=120;
      BEMETA.saveGame();
    }""")
    page.reload(wait_until='domcontentloaded')
    assert run("""() => {const s=BEMETA.S;return s.gold===12345&&s.guild.coins===1200&&s.guild.tech.fell===3&&
        s.guild.boss.personal===334&&s.tab==='home'&&s.mine.pickTime>0}""")
    run("""() => {BEMETA.MODALS.menu();document.querySelector('#unlockAll').click()}""")
    assert page.locator('#nav [data-tab=gilde]:not(.modeLocked)').is_visible() and run('BEMETA.S.ch===1')
    page.reload(wait_until='domcontentloaded')
    assert page.locator('#nav [data-tab=gilde].modeLocked').is_visible()
    checks = run("""() => {
      const {S,MODALS,render}=BEMETA, q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
      const results=[];
      function check(ok,msg){if(!ok)throw Error(msg);results.push(msg)}
      function click(s){
        const el=q(s);
        check(el&&!el.disabled,s);
        el.click();
        const text=q('#phone').innerText;
        check(!/Dschungeldorf|Kerker|Gildenfestung|Ruhmeshalle|Rangliste|MaxPower|Glücksrad|Arena|Schatzkammer|Discord|Gildenspende|Lina|Koko|Tiki|Rumo/.test(text),s+' Solo '+(text.match(/Arena|Gilde|Lina|Koko|Tiki|Rumo/)||''));
      }
      const close=()=>q('#scrim')?.click();
      const tab=k=>click('#nav [data-tab="'+k+'"]');
      const home=()=>{close();tab('home')};
      const mode=k=>click('[data-m="'+k+'"]');
      const spot=k=>click('.spot[data-k="'+k+'"]');
      for(const [ch,lvl] of [[1,1],[1,4],[1,5],[2,1],[3,1],[4,1]]){
        Object.assign(S,{ch,lvl,tab:'home'});render();
        check(all('#phone .dot').filter(d=>d.offsetWidth).length<=2,'Zu viele Hinweise');
        check(all('#nav .tab').filter(t=>t.offsetWidth).length===5,'Navigation '+ch+'-'+lvl);
        for(const [sel,locked] of [['#nav [data-tab=gilde]',ch<4],['#nav [data-tab=ausr]',ch===1&&lvl<5],['[data-m=modi]',ch<2],['[data-m=unter]',ch<3]]){
          check(!!q(sel+' .modeLock')===locked,'Schloss '+sel);
          if(locked){click(sel);check(S.tab==='home'&&!q('#scrim'),'Vorschau bleibt gesperrt')}
        }
        for(const [k,ok] of Object.entries({begl:ch>=3,events:ch>=4,glueck:ch>=4,daily:ch>1||lvl>=5}))
          check(!!q('[data-m="'+k+'"]')===ok,k+' '+ch+'-'+lvl);
        tab('zieh');check(!!q('.bn-begl')===(ch>=3),'Begleiter-Ziehung');home();
        if(lvl===1&&ch===1){
          for(const k of ['arena','dorf','kerker','rang','chat','news','rad','dun','mine','begl','glueck','events','daily'])MODALS[k]();
          check(!q('#scrim'),'gesperrte Direktaufrufe');
          mode('loginHome');check(q('[data-ld]'),'Login');close();click('#soloHero');check(!q('[data-a]'),'Held ohne Einzel-Tab');home();
        }
      }
      for(const k of ['fa','zieh','ausr','gilde']){tab(k);home()}
      for(const k of ['tagesshop','pass','offline','begl','beutel','ftue','glueck','karte']){mode(k);home()}
      click('#topPost');click('#mailLogin');close();click('#topAva');
      for(const k of ['konto','code','recht','epinfo','menu']){
        click('[data-pm="'+k+'"]');close();click('#topAva');
      }
      close();mode('daily');
      for(const k of ['woche','login','erf','daily'])click('[data-dt="'+k+'"]');
      close();mode('events');check(all('[data-ev]').length===2,'Eventzahl');click('[data-ev="startp"]');close();
      mode('events');click('[data-ev="pay"]');
      for(const k of ['auf','shop','pak','zieh'])click('[data-et="'+k+'"]');
      click('#evX');home();
      for(const k of ['turm','dun','weltboss']){
        mode('modi');check(all('.spot').length===3,'Abenteuer');spot(k);
        if(k==='dun')check(all('[data-dp]').length===3,'Dungeons');
        if(k==='weltboss')check(!q('#honor')&&q('#go'),'Weltboss');
        close();
      }
      tab('ausr');
      for(const k of ['held','tuerme','juwel','buch','ruest'])click('[data-a="'+k+'"]');
      click('#look');for(const k of ['cost','frame','veh','wing'])click('[data-look="'+k+'"]');close();
      home();mode('unter');check(all('.spot').length===2,'Untergrund');spot('staerke');click('[data-tk]');close();
      spot('mine');click('#mineUp summary');click('[data-mine-up="0"]');click('[data-mine-up="1"]');
      check(S.tw.r[0]===1&&S.tw.r[1]===1&&S.crystals===114,'Upgrades');click('.mc.can');close();
      tab('gilde');check(all('.spot').length===4,'Lager');spot('boss');check(q('#campFight'),'Titan');close();
      spot('shop');
      check(q('[data-gbuy="rubin"]').closest('li').querySelector('[data-icon="jewel"]'),'Rubin');
      click('[data-gbuy="steine"]');check(S.guild.coins===1050,'Kauf');close();
      spot('tech');click('[data-tc="krallen"]');check(S.guild.tech.krallen===1&&S.guild.coins===950,'Forschung');close();
      S.dailies[0][1]=1;spot('aufg');click('[data-camp="0"]');check(S.guild.coins===1010,'Lager-Auftrag');
      return results.length;
    }""")
    # Nur die Ergebnisse der 3D-Kämpfe simulieren. Menü, Buchung und Rückweg sind echt.
    run("""async () => {
      const {S,MODALS}=BEMETA, q=s=>document.querySelector(s);
      const click=s=>q(s).click(),close=()=>q('#scrim')?.click();
      const check=(v,m)=>{if(!v)throw Error(m)};
      async function receipt(items){
        for(const [id,n] of Object.entries(items)){
          const card=q('#rewardModal [data-item="'+id+'"] .s4-reward-quantity');
          check(card&&Number(card.textContent.replace(/[^0-9]/g,''))===n,'Belohnung '+id+' erwartet '+n+', erhalten '+card?.textContent);
        }
        await new Promise(resolve=>setTimeout(resolve,420));
        click('#rewardModal footer button');
        check(!q('#rewardModal'),'Belohnungsfenster schließen');
      }
      await receipt({guild:60,guildXP:25});
      const engine=window.BE3D;
      try{
        let fight;
        window.BE3D={ready:true,boss:async o=>{fight=o},trial:o=>{fight=o}};
        close();
        click('[data-k="boss"]');click('#campFight');
        S.lv=10;S.pxp=0;const coins=S.guild.coins,dia=S.dia;
        check(fight.onStart()&&fight.onStart()&&S.guild.boss.tries===1,'Versuch doppelt');
        fight.onEnd({dmg:66000});
        check(S.guild.coins===coins+40&&S.dia===dia+300&&S.guild.boss.personal===66000,'Titan');
        await receipt({guild:40,guildXP:20,dia:300,xp:30});close();click('#nav [data-tab="home"]');
        MODALS.weltboss();click('#go');fight.onEnd({quit:true});
        check(S.wb.tries===3,'Abbruch');
        click('#go');fight.onStart();fight.onEnd({dmg:35000});
        check(S.wb.best===35000&&S.wb.tries===2&&S.dia===dia+450,'Weltboss');
        await receipt({dia:150,kerne:7,xp:30});close();
        MODALS.turm();click('#tFight');fight.onEnd({win:true,kills:5});
        check(S.tower.floor===2,'Turm');await receipt({gold:3000,xp:25});close();
        S.tower.floor=9;MODALS.turm();click('#tFight');fight.onEnd({win:true,kills:12});
        await receipt({dia:200,kerne:10,truheG:1,xp:25});close();
        for(const k of ['gold','stein','juwel']){
          MODALS.dun();click('[data-dp="'+k+'"]');fight.onEnd({win:true,kills:5});
          await receipt({xp:10});click('[data-ds="'+k+'"]');await receipt({xp:10});close();
          check(S.dun[k][0]===1&&S.dun[k][1]===1,k);
        }
        S.calendarDay--;MODALS.daily();
        check(!S.guild.campClaims[0]&&S.guild.boss.personal===0&&S.wb.best===0&&S.wb.record===35000,'Tageswechsel');
        close();
        S.dailies.forEach(t=>t[1]=t[2]);S.lv=1;S.pxp=30;
        MODALS.daily();click('.qlist [data-i="0"]');await receipt({gold:3000,xp:20,seasonXP:10});
        click('#dayAll');
        await receipt({gold:10000,guild:20,xp:466,seasonXP:80,faT:5,truheG:1,truheJ:1,marks:3,stones:23,picks:5,kerne:8,dia:300,ticketsH:5,level:4});
        check(!q('#dayAll')&&Object.keys(S.dailyClaimed).length===9,'Doppelte Abholung');
        close();S.mine.depth=9;S.mine.drills=1;S.mine.mode='drill';
        MODALS.mine();click('.mc[data-i="20"]');await receipt({xp:50});
        check(S.mine.depth===10,'Minen-Meilenstein');
        close();S.pev.draws=10;S.pev.tab='zieh';MODALS.events();click('[data-ev=pay]');
        click('[data-ms="10"]');await receipt({dia:200,sparks:50});
        const paid=S.dia;click('[data-ms="10"]');check(S.dia===paid,'Schmiede doppelt');
        click('#evX');close();
        S.season={lv:5,xp:0,prem:false,claimed:{f1:1}};
        MODALS.ptab='s';MODALS.pass();click('#seasonAll');
        await receipt({gold:15000,ticketsH:2});
        check(!q('#seasonAll')&&!S.season.claimed.p1,'Premium bleibt gesperrt');
        close();S.season.prem=true;MODALS.pass();click('#seasonAll');
        await receipt({dia:150,faT:8});
        check(!q('#seasonAll')&&Object.keys(S.season.claimed).length===10,'Saison vollständig');
        close();MODALS.glueck();S.marks=11;close();MODALS.glueck();
        const rng=Math.random;
        try{Math.random=()=>.08;click('#spin')}finally{Math.random=rng}
        check(S.glReceipt.rewards.some(r=>r.icon==='hammer'&&r.count===1),'Schmiedehammer');
        check(S.marks===10&&S.glReceipt,'Glücksmaschine');
      }finally{window.BE3D=engine;}
    }""")
    page.wait_for_timeout(550)
    assert not errors, errors
    print(checks, 'Prüfungen erfolgreich')
    b.close()
srv.shutdown()
