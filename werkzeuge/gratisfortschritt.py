"""GDD 7/9 – Modellrechnung mit echten Buchungen, kein Nachweis der Kampfstärke.

Drei Sitzungen um 6, 14 und 22 Uhr. Tag 1 vier Story-Siege, danach einer
täglich, auch nach dem Finale. Ab 2-1 täglich ein Schmiedestein-Dungeon
bis zur empfohlenen KK, übrige Versuche per Blitz. Keine Ziehungen, Videos,
Käufe oder geschenkten Ressourcen. Nur die Kampfergebnisse sind vorgegeben.
"""
from pathlib import Path
from schnelltest import browser, server, sync_playwright

SETUP = """()=>{
  window.__noAnim=window.__hold=true;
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
    if(key==='1-10'){tap('#rescue');tap('[data-rescue=otter]');tap('#backTogether')}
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
    page('ausr');tap('#allUp');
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
        upgrade();
        if(S.ch>=4)research();
      }
    }
    check(!S.priv&&!S.adFree&&!S.inf&&!S.season.prem,'Profil nicht kostenlos');
    check(saved().gold===S.gold&&saved().stones===S.stones,'Speicherung');
    return [S.ch,S.lvl,stats().kk,S.lv,S.gold,S.stones,S.guild.tech.beute,
            !!S.owned.orang,!!S.storyComplete,S.guild.lv];
  };
  window.legacy=()=>{
    S.guild.lv=9;
    const before=JSON.stringify(S.guild.tech);
    BEMETA.saveGame();
    page('gilde');tap('.spot[data-k=tech]');BEMETA.saveGame();
    return saved().guild.lv===9&&JSON.stringify(saved().guild.tech)===before;
  };
}"""


def check(p,url):
    src=(Path(__file__).resolve().parents[1]/'js/menues.js').read_text()
    # Nur die Testseite bekommt Zugriff auf die Berechnung.
    p.route('**/js/menues.js*',lambda route:route.fulfill(
        body=src.replace('window.BEMETA={','window.BEMETA={patrolGold,'),
        content_type='application/javascript'))
    p.add_init_script('window.now=Date.UTC(2026,0,1,5);Date.now=()=>window.now')
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function('window.BEMETA&&window.BE3D?.ready',timeout=120000)
    assert p.evaluate("""()=>{
      for(let w=1;w<=6;w++)for(let n=0;n<=100;n++)for(let m=0;m<=720;m++){
        const num=38*m*(85+15*w)*(50+n);
        if(BEMETA.patrolGold(m,w,n)!==Math.floor((num+2500)/5000))return false;
      }
      return true
    }""")
    print('436926 Goldbeträge geprüft')
    p.evaluate("""()=>{
      const q=s=>document.querySelector(s);
      q('#picks .pick').click();q('#pickGo').click();q('#tSkip')?.click();q('#scrim')?.click();
    }""")
    p.evaluate(SETUP)
    targets={1:(1,5,9000,12000),7:(2,1,13000,22000),
             30:(4,4,37000,55000),90:(6,10,110000,130000)}
    for day in range(1,91):
        state=p.evaluate('d=>dayRun(d)',day)
        if day in targets:
            w,l,lo,hi=targets[day]
            print('Tag',day,'Welt, Level, KK, Spielerlevel, Gold, Steine, Goldsuche, Mandrill, Finale, Lager',state,
                  'KK-Ziel',lo,hi,'erreicht',lo<=state[2]<=hi)
            assert state[:2]==[w,l] and state[7]==(day>=7)
            if day>=30:
                assert state[6]>=1
    assert state[8] and state[9]>=2
    assert p.evaluate('legacy()')
    print('270 Sitzungen, 90 Tageswechsel inkl. Starttag, Altprofil mit Lagerstufe 9 erhalten')


if __name__=='__main__':
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,
                         timezone_id='Europe/Vienna',reduced_motion='reduce')
            errors=[]
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
            try:
                check(p,url)
            finally:
                print('Browserfehler',errors[:10])
                b.close()
            assert not errors
    finally:
        srv.shutdown()
