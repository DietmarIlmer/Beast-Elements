"""GDD 7/9 – Modellrechnung mit echten Buchungen, kein Nachweis der Kampfstärke.

Drei Sitzungen um 6, 14 und 22 Uhr. Tag 1 vier Story-Siege, danach einer
täglich, auch nach dem Finale. Ab 2-1 täglich ein Schmiedestein-Dungeon
bis zur empfohlenen KK, übrige Versuche per Blitz. Keine Ziehungen, Videos,
Käufe oder geschenkten Ressourcen. Nur die Kampfergebnisse sind vorgegeben.
Zwei Vergleichsprofile verwenden außerdem erwirtschaftete Tickets, Diamanten,
Schmiedehämmer, Partner, Bauplanfragmente und Turmetagen. Der Würfelgenerator
für Ziehungen und Schmiede ist je Profil reproduzierbar. Die mittlere Route
setzt ab Tag 7 täglich höchstens einen Hammer ein, zieht nur wöchentlich
und versucht nur wöchentlich eine erwirtschaftete Turmetage.
"""
from pathlib import Path
from schnelltest import browser, server, sync_playwright

SETUP = """()=>{
  window.__noAnim=window.__hold=true;
  const seed=window.routeSeed, expanded=seed!==null,middle=window.middleRoute===true;
  let rng=seed;
  function randomAction(fn){
    const original=Math.random;
    Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
    try{return fn()}finally{Math.random=original}
  }
  const counts={forge:0,draw:0,support:0,main:0,plan:0,companion:0,tower:0};
  const {S,MODALS,stats}=BEMETA;
  const q=s=>document.querySelector(s);
  function check(ok,msg){if(!ok)throw Error(msg+' bei '+S.ch+'-'+S.lvl)}
  function tap(s){
    const b=q(s);
    check(b&&!b.disabled,'Aktion fehlt: '+s);
    b.click();
  }
  function close(){RewardModal.cancel();q('#scrim')?.click();q('#ovOk')?.click()}
  function page(tab){close();S.tab=tab;BEMETA.render()}
  const saved=()=>JSON.parse(localStorage.be_meta_v1);
  BE3D.story=BE3D.trial=cfg=>cfg.onEnd({win:true,wave:3,waves:3,kills:0});

  function story(){
    const {gold,ch,lvl,sta}=S,key=ch+'-'+lvl;
    const chest=S.lvChests[key]?0:2000+300*ch;
    tap('#enter');
    check(S.sta===sta-5&&S.lvChests[key]===3,'Story-Einsatz oder Truhen');
    check(S.gold===gold+1800+150*lvl+(lvl%5?0:1500)+chest,'Story-Gold');
    close();
    if(key==='1-10'){
      tap('#rescue');const b=q('[data-rescue=otter]')||q('[data-rescue]');
      check(!!b,'Rettung fehlt');b.click();tap('#backTogether');
    }
  }

  function patrol(minutes,quick=false,free=false){
    MODALS.offline();
    const {gold,hammers,faT,patrolMinutes:carry,sta,ch}=S;
    const ticket=quick?0:carry;
    const expected=Math.floor((38*minutes*(85+15*ch)*(50+S.guild.tech.beute)+2500)/5000);
    const button=q(quick?'#quick':'#claim');
    check(button&&!button.disabled,'Patrouille gesperrt');
    button.click();button.click();
    check(S.gold-gold===expected,'Patrouillengold '+(S.gold-gold)+' statt '+expected);
    check(S.faT-faT===Math.floor((minutes+ticket)/60),'Tickets');
    check(S.hammers-hammers===Math.floor((minutes+ticket%20)/20),'Hämmer');
    check(S.sta===sta-(quick&&!free?10:0),'Ausdauer');
    close();
  }

  function dungeon(){
    MODALS.dun();
    const [lv,tries]=S.dun.stein;
    check(tries===3,'Tageswechsel Dungeon');
    if(stats().kk>=Math.round(9000*1.22**lv)){
      tap('[data-dp=stein]');close();
      check(S.dun.stein[0]===lv+1,'Dungeon-Sieg');
    }
    for(let i=S.dun.stein[1];i>0;i--){
      MODALS.dun();
      const before=S.stones;
      tap('[data-ds=stein]');close();
      check(S.stones-before===5+2*S.dun.stein[0]&&S.dun.stein[1]===i-1,'Blitz');
    }
  }

  function upgrade(){
    const gear=[...S.gear,S.weapon],levels=gear.map(g=>g.lvl);
    const {gold,stones}=S;
    S.asub='ruest';page('ausr');tap('#allUp');
    if(q('#confirmAll'))tap('#confirmAll');
    let g=0,s=0;
    gear.forEach((it,i)=>{
      for(let n=levels[i];n<it.lvl;n++){g+=400+120*n;s+=1+Math.floor(n/5)}
    });
    check(gold-S.gold===g&&stones-S.stones===s,'Verstärkungskosten');
    page('home');
  }

  function research(){
    page('gilde');tap('.spot[data-k=aufg]');
    const G=S.guild,{coins,xp}=G;
    tap('[data-camp="0"]');
    check(saved().guild.xp===xp+25&&G.coins===coins+60,'Auftrag');
    if(G.xp===700)check(saved().guild.lv===2,'Lagerstufe vor Neuladen');
    close();tap('.spot[data-k=tech]');
    for(const k of ['beute','krallen','fell']){
      const n=G.tech[k],cost=100+60*n,stock=G.coins;
      const btn=q('[data-tc='+k+']');
      check(btn.disabled===(n>=G.lv*2||stock<cost),'Forschungsgrenze');
      if(!btn.disabled){
        btn.click();
        check(G.tech[k]===n+1&&G.coins===stock-cost,'Forschung '+k);
        break;
      }
    }
    page('home');
  }

  // Vergleichsroute, ausschließlich reguläre Aktionen: kein direktes Setzen
  // von Währungen, Fortschrittszählern, Inventar, Helden oder Kampfkraft.
  function pull(k,n){
    page('zieh');
    if(!q('.bn-'+k))tap('[data-pool='+k+']');
    const before=S.dia,tickets={held:'ticketsH',begl:'ticketsB',fa:'faT',bau:'ticketsBP'}[k];
    const balance=tickets?S[tickets]:0;
    randomAction(()=>tap('[data-p='+k+'][data-n="'+n+'"]'));
    check(!!q('#reveal'),'Ziehung fehlt '+k);
    check(S.dia===before-(k==='waffe'?150*n:0),'Diamantenverbrauch');
    if(tickets)check(S[tickets]===balance-n,'Ticketverbrauch '+k);
    tap('#rvOk');counts.draw+=n;close();
  }
  function drawWeekly(day){
    for(const [k,t] of [['held','ticketsH'],['begl','ticketsB'],['fa','faT'],['bau','ticketsBP']]){
      if(k==='begl'&&S.ch<3)continue;
      const n=S[t]||0;
      // Am Ende der ersten Woche auch kleinere Ticketrückstände verwenden.
      if(n>=10)pull(k,10);
      else if(n>0)for(let i=0;i<Math.min(n,5);i++)pull(k,1);
    }
    const n=S.dia>=1500?10:S.dia>=150?1:0;
    if(n)pull('waffe',n);
    page('home');
  }
  function gear(limit=3){
    S.asub='ruest';page('ausr');
    for(let i=0;i<limit&&S.hammers>0&&S.stash.length<30;i++){
      const before=S.hammers;
      randomAction(()=>tap('#forge'));
      const it=S.pendingForge,old=S.gear[it.slot],kk=stats().kk;
      check(S.hammers===before-1&&!!it,'Schmiedehammer');
      if(it.rar>old.rar){
        tap('#keep');check(S.gear[it.slot].rar===it.rar&&stats().kk>=kk,'Besseres Teil');
      }else{
        tap('#melt');if(q('#meltY'))tap('#meltY');
      }
      check(!S.pendingForge&&saved().hammers===S.hammers,'Schmiede gespeichert');
      counts.forge++;
    }
    page('home');
  }
  function heroPanel(){
    S.asub='held';page('ausr');
  }
  function heroes(){
    heroPanel();
    for(const k of ['erdmann','pinguin','hase','loewe','biber','gorilla','tiger','nilpferd']){
      if(S.owned[k])continue;
      tap('#heroes [data-hero='+k+']');
      if(q('#launchGift')){
        tap('#launchGift');check(!!saved().owned[k],'Held nicht gespeichert');close();
      }else close();
    }
    // Bei Fragmentüberschuss insbesondere den Haupthelden verbessern.
    tap('#heroes [data-hero='+S.main+']');
    for(let i=0;i<15&&q('#hdUp')&&!q('#hdUp').disabled;i++)tap('#hdUp');
    close();
    // Auswahl aus den tatsächlich erhaltenen Helden, ohne Ressourcenänderung.
    const options=Object.keys(S.owned).filter(k=>k!==S.main);
    if(options.length&&!counts.main){
      const main=S.main;
      tap('#slMain');tap('#mbody [data-k='+options[0]+']');
      check(saved().main===options[0],'Hauptheld nicht sofort gespeichert');
      tap('#slMain');tap('#mbody [data-k='+main+']');
      check(saved().main===main,'Hauptheld Rückwechsel');counts.main++;
    }
    const slots=S.lv>=25?3:S.ch>=3?2:1;
    for(let i=0;i<slots;i++){
      if(S.sup[i])continue;
      const k=options.find(k=>!S.sup.includes(k));if(!k)continue;
      const kk=stats().kk;
      tap('[data-sup="'+i+'"]');tap('#mbody [data-k='+k+']');
      check(saved().sup[i]===k&&stats().kk>kk,'Unterstützer nicht sofort gespeichert');
      counts.support++;
    }
    page('home');
  }
  function plans(){
    S.asub='tuerme';page('ausr');
    for(const k of Object.keys(S.bp)){
      if(S.bp[k].st>=5||S.bp[k].fr<[0,6,12,24,48][S.bp[k].st])continue;
      tap('[data-t='+k+']');
      for(let i=0;i<4&&q('#bpUp')&&!q('#bpUp').disabled;i++){
        const b=q('#bpUp'),before=S.bp[k].st,fr=S.bp[k].fr,kk=stats().kk;
        b.click();b.click();
        check(S.bp[k].st===before+1&&S.bp[k].fr===fr-[0,6,12,24,48][before]&&stats().kk>kk,
            'Bauplan zweimal aufgewertet');
        check(saved().bp[k].st===S.bp[k].st&&saved().bp[k].fr===S.bp[k].fr,'Bauplan nicht sofort gespeichert');
        counts.plan++;
      }
      close();
    }
    page('home');
  }
  function companions(){
    if(S.ch<3)return;
    const available=Object.keys(S.compOwn);
    const slots=S.storyComplete?3:2;
    for(let i=0;i<slots;i++){
      const k=S.comp[i]||available.find(k=>!S.comp.includes(k));
      if(!k)continue;
      // Regulärer Picker, Details und Essenz-Verbesserung.
      MODALS.begl();tap('#comps button:nth-child('+(i+1)+')');
      if(!S.comp[i]){
        tap('#mbody [data-k='+k+']');
        check(saved().comp[i]===k,'Begleiter nicht gespeichert');counts.companion++;
        close();MODALS.begl();tap('#comps button:nth-child('+(i+1)+')');
      }
      tap('#mbody [data-d='+k+']');
      if(q('#cdUp')&&!q('#cdUp').disabled)tap('#cdUp');
      if(q('#cdL10')&&!q('#cdL10').disabled)tap('#cdL10');
      close();
    }
    page('home');
  }
  function tower(){
    if(S.ch<2||stats().kk<Math.round(8000*1.12**S.tower.floor))return;
    MODALS.turm();const floor=S.tower.floor;
    tap('#tFight');
    check(S.tower.floor===floor+1&&saved().tower.floor===floor+1,'Turmetage');
    counts.tower++;close();page('home');
  }

  window.dayRun=day=>{
    for(let session=0;session<3;session++){
      window.now=Date.UTC(2026,0,day,5+8*session);
      MODALS.offline();
      check(S.sta===70&&S.quickUsed===Number(session>0),'Regeneration');
      close();
      if(day>1||session)patrol(day===8&&!session?475:480);
      if(!session){
        if(day<=7){MODALS.loginHome();tap('[data-ld="'+day+'"]');close()}
        patrol(120,true,true);
      }
      patrol(120,true,false);
      if(!session||day===1)story();
      if(day===1&&!session)story();
      if(session===1&&S.ch>=2)dungeon();
      if(session===2){
        if(day===7){window.now+=300000;patrol(5)}
        if(expanded){
          if(!middle||day>=7)gear(middle?1:3);
          if((!middle&&day===1)||day%7===0||day===90){
            drawWeekly(day);
            heroes();
            plans();
            companions();
          }
          if(!middle||day%7===0)tower();
        }
        upgrade();
        if(S.ch>=4)research();
      }
    }
    check(!S.priv&&!S.adFree&&!S.inf&&!S.season.prem,'Profil nicht kostenlos');
    check(saved().gold===S.gold&&saved().stones===S.stones,'Speicherung');
    return [S.ch,S.lvl,stats().kk,S.lv,S.gold,S.stones,S.guild.tech.beute,
            !!S.owned.orang,!!S.storyComplete,S.guild.lv,S.tower.floor];
  };
  window.routeCounts=()=>counts;
  window.legacy=()=>{
    S.guild.lv=9;
    const before=JSON.stringify(S.guild.tech);
    BEMETA.saveGame();
    page('gilde');tap('.spot[data-k=tech]');BEMETA.saveGame();
    return saved().guild.lv===9&&JSON.stringify(saved().guild.tech)===before;
  };
}"""


def check(p,url,seed=None):
    src=(Path(__file__).resolve().parents[1]/'js/menues.js').read_text()
    # Nur die Testseite bekommt Zugriff auf die Berechnung.
    p.route('**/js/menues.js*',lambda route:route.fulfill(
        body=src.replace('window.BEMETA={','window.BEMETA={patrolGold,'),
        content_type='application/javascript'))
    p.add_init_script('window.now=Date.UTC(2026,0,1,5);Date.now=()=>window.now;window.routeSeed='+('null' if seed is None else str(seed)))
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
    assert p.evaluate("""()=>{
      for(let w=1;w<=6;w++)for(let n=0;n<=100;n++)for(let m=0;m<=720;m++){
        const num=38*m*(85+15*w)*(50+n);
        if(BEMETA.patrolGold(m,w,n)!==Math.floor((num+2500)/5000))return false;
      }
      return true
    }""")
    print('436926 Goldbeträge geprüft; Route',seed)
    p.evaluate("""()=>{
      const q=s=>document.querySelector(s);
      q('#picks .pick').click();q('#pickGo').click();q('#tSkip')?.click();q('#scrim')?.click();
    }""")
    p.evaluate(SETUP)
    targets={1:(1,5,9000,12000),7:(2,1,13000,22000),
             30:(4,4,37000,55000),90:(6,10,110000,130000)}
    result=[]
    for day in range(1,91):
        state=p.evaluate('d=>dayRun(d)',day)
        if day in targets:
            w,l,lo,hi=targets[day]
            print('Tag',day,'Welt, Level, KK, Spielerlevel, Gold, Steine, Goldsuche, Mandrill, Finale, Lager',state,
                  'KK-Ziel',lo,hi,'erreicht',lo<=state[2]<=hi)
            result.append(state[2])
            assert state[:2]==[w,l]
            assert state[7] if day>=7 else (not state[7] or seed is not None)
            if day>=7:
                assert p.evaluate('BEMETA.S.login.claimed[7]')
            if day>=30:
                assert state[6]>=1
    assert state[8] and state[9]>=2
    counts=p.evaluate('routeCounts()')
    if seed is None:
        assert p.evaluate('legacy()')
    else:
        assert all(counts[k]>0 for k in ['forge','draw','support','main','plan','companion','tower']),counts
    print('Aktionen',counts)
    print('270 Sitzungen abgeschlossen; Route',seed)
    return result


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            try:
                results=[]
                for seed in [None,20261225,20261226]:
                    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,
                                 timezone_id='Europe/Vienna',reduced_motion='reduce')
                    errors=[]
                    p.on('pageerror',lambda e: errors.append(str(e)))
                    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
                    p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
                    try:
                        results.append(check(p,url,seed))
                    finally:
                        print('Browserfehler',errors[:10])
                        p.context.close()
                    assert not errors
                print('Basis und Vergleichsprofile KK an Tag 1/7/30/90:',results)
            finally:
                b.close()
    finally:
        srv.shutdown()
