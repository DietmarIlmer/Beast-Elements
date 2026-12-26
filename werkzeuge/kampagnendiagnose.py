"""GDD 2/3/5/6/7/8/9 – nicht destruktive Kampagnendiagnose.
Alle Story-, Turm- und Dungeon-Ergebnisse entstehen aus dem 3D-Kampf.
Nur die Kalender-/Patrouillenzeit wird für 90 Tage vorgespult. Keine
gesetzten Spielwerte, kein Siegstub, keine HP-Änderung, keine Käufe/Videos.
Ein fester Aktionsrhythmus, kein Nachjustieren am KK-Korridor.
"""
import json
import time
from pathlib import Path
from gratisfortschritt import SETUP
from kampfbalance import page, ready
from schnelltest import browser, server, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'kampagnendiagnose'
SEED=20261227
BOSSES={(w,10) for w in range(1,7)} | {(1,5)}
MAX_SECONDS=600

def replace_once(src,old,new):
    assert src.count(old)==1,old
    return src.replace(old,new,1)

def instrument():
    src=(ROOT/'js/kampf3d.js').read_text()
    hooks=[
      ('e.hp-=d;if(WB&&e.wb)', 'diagDamage(e,d,o);e.hp-=d;if(WB&&e.wb)'),
      ("dmgEnemy(e,e.burnD*.5,{noCrit:1,dot:1,element:'feuer',secondary:tdStory()&&e.burnOrigin==='reaction',tower:tdStory()&&e.burnOrigin==='tower'});",
       "dmgEnemy(e,e.burnD*.5,{noCrit:1,dot:1,element:'feuer',secondary:tdStory()&&e.burnOrigin==='reaction',tower:tdStory()&&e.burnOrigin==='tower',__diagSource:e.burnOrigin||'hero'});"),
      ("base.hp-=loss;SX('wall');", "diagBaseHit(loss);base.hp-=loss;SX('wall');"),
      ("*totMul(p.x,p.z),{tower:1,noCrit:1,guard:1});slow(tgt", "*totMul(p.x,p.z),{tower:1,noCrit:1,guard:1,__diagSource:'guard'});slow(tgt"),
      ("if(!wallUp())return;SX('wall');wallHp-=d;", "if(!wallUp())return;diagWallHit(d);SX('wall');wallHp-=d;"),
      ("n=n/pwH();h.hp-=n;", "n=n/pwH();diagHeroHit(n);h.hp-=n;"),
      ("else base.hp-=6;eSwing(e);", "else{diagBaseHit(6);base.hp-=6;}eSwing(e);"),
      ("else base.hp-=6;toast('Ein Flieger", "else{diagBaseHit(6);base.hp-=6;}toast('Ein Flieger"),
      ("else base.hp-=e.type==='boss'?40:e.type==='elite'?12:6;", "else{const loss=e.type==='boss'?40:e.type==='elite'?12:6;diagBaseHit(loss);base.hp-=loss;}"),
      ("if(!STORY?.ch||WB||ARENA||lab||!e.kit)return;", "if(!STORY?.ch||WB||ARENA||lab||!e.kit)return;diagBossStage(e,won);"),
      ('teles.push(o);teleFill(o,0);', 'teles.push(o);diagWarning(o);teleFill(o,0);'),
      ('teles.splice(i,1);teleEnd(o);try{o.hit', 'teles.splice(i,1);teleEnd(o);diagWarnHit(o,hp);try{o.hit'),
      ('function hazard(h){h.T=h.t;', 'function hazard(h){diagHazard();h.T=h.t;'),
      ('s.obj=o;s.pad.add(o);s.plus.visible=false;', 's.obj=o;diagPlaced(s);s.pad.add(o);s.plus.visible=false;'),
    ]
    for old,new in hooks:
        src=replace_once(src,old,new)
    return src+'\n'+(ROOT/'werkzeuge/kampagnendiagnose_probe.js').read_text()

def instrument_meta():
    src=(ROOT/'js/menues.js').read_text()
    # Read-only logging of exact guarantee boundaries; never change a roll.
    src=replace_once(src,'S.pity2[k]++;const b=zlInfo(k).lv;',
        'S.pity2[k]++;if(S.pity2[k]>=ZPITY[k][0])window.campaignPity?.push(k);const b=zlInfo(k).lv;')
    src=replace_once(src,'function faRollQ(){\n  const o=',
        "function faRollQ(){\n  if(S.pity2.fa>=9)window.campaignPity?.push('fa');const o=")
    return src

def make_meta():
    # Reuse the checked economic actions, not the modelled battle functions.
    src=SETUP.split('  window.dayRun=day=>{')[0]
    src=replace_once(src,'  BE3D.story=BE3D.trial=cfg=>cfg.onEnd({win:true,wave:3,waves:3,kills:0});','')
    for start,end in [('  function story(){','  function patrol('),
                      ('  function dungeon(){','  function upgrade('),
                      ('  function tower(){',None)]:
        a=src.index(start)
        src=src[:a]+(src[src.index(end,a):] if end else '')
    # Keep both milestone heroes available to claim from real tower progress.
    src=replace_once(src,"      if(k==='begl'&&S.ch<3)continue;",
       "      if(k==='held'&&S.tower.best<20||k==='begl'&&S.ch<3)continue;")
    src=replace_once(src,"    tap('#rvOk');counts.draw+=n;close();",
       """    const results=n===1?[q('#reveal .spiritTitle').innerText]:
        Array.from(document.querySelectorAll('#reveal .prize'),b=>b.innerText);
    window.campaignDraws.push({k,n,results,pity:S.pity2[k]});
    tap('#rvOk');counts.draw+=n;close();""")
    src+=r'''
    window.campaignDraws=[];window.campaignPity=[];
    const claim=k=>{
      check(!S.owned[k],'Held schon im Besitz '+k);
      heroPanel();tap('#heroes [data-hero='+k+']');
      tap('#launchGift');check(!!saved().owned[k],'Held nicht gespeichert '+k);
      close();page('home');
    };
    const mode=k=>{page('home');tap('[data-m=modi]');tap('#modiv [data-k='+k+']');};
    const free=()=>!S.priv&&!S.adFree&&!S.inf&&!S.season.prem&&!S.staBuys;
    const beforeSession=(day,session)=>{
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
    };
    const endDay=day=>{
      if(day===7){window.now+=300000;patrol(5)}
      if(S.ch>1||S.lvl>=5){
        if(day>=7)gear(1);
        if(day%7===0||day===90){
          drawWeekly(day);heroes();plans();companions();
        }
        upgrade();
      }
      if(S.ch>=4&&S.dailies[0][1]>=S.dailies[0][2])research();
      check(free(),'Kauf/Video/Testmodus');
      check(saved().gold===S.gold&&saved().stones===S.stones,'Speicherung');
      page('home');
    };
    window.campaignMeta={S,q,tap,close,page,saved,stats,mode,claim,
      free,beforeSession,endDay,heroes,counts,companions,pull};
}'''
    return src

def attach(b, url, errors, prior=None):
    p=page(b,errors)
    source=instrument()
    p.route('**/js/kampf3d.js*',lambda route:route.fulfill(body=source,content_type='application/javascript'))
    meta=instrument_meta()
    p.route('**/js/menues.js*',lambda route:route.fulfill(body=meta,content_type='application/javascript'))
    init=("window.__hold=window.__noAnim=true;window.routeSeed="+str(SEED)+";window.middleRoute=true;"
          "window.now="+str(prior['now'] if prior else 1767243600000)+";Date.now=()=>window.now;")
    if prior:
        # Unveränderte Kopie eines tatsächlich erspielten Standes, neues
        # Browserprofil; nur für den separaten Gegenversuch.
        init+="for(const [k,v] of Object.entries("+json.dumps(prior['storage'])+"))localStorage.setItem(k,v);"
    p.add_init_script(init)
    ready(p,url)
    if not prior:
        assert p.evaluate("localStorage.getItem('be_meta_v1')===null")
        # Tatsächliche Startauswahl ansehen; endgültig Schimpansen wählen.
        for i,name in enumerate(['Schimpanse','Roter Panda','Ente']):
            p.evaluate('i=>document.querySelectorAll("#picks .pick")[i].click()',i)
            assert name in p.locator('.pick.on').inner_text(),name
        p.evaluate("""()=>{document.querySelector('#picks .pick').click();
          document.querySelector('#pickGo').click();document.querySelector('#tSkip')?.click();
          document.querySelector('#scrim')?.click()}""")
    p.evaluate(make_meta())
    p.evaluate("campaignMeta.page('home')")
    return p

def state(p):
    return p.evaluate("""()=>{
      const s=BEMETA.S;return {ch:s.ch,lvl:s.lvl,lv:s.lv,kk:BEMETA.stats().kk,req:BEMETA.reqKK(s.ch,s.lvl),
        gold:s.gold,stones:s.stones,sta:s.sta,kills:s.storyKills,complete:s.storyComplete,
        floor:s.tower.best,owned:Object.keys(s.owned),pity:{...s.pity2},plans:JSON.parse(JSON.stringify(s.bp)),
        comp:s.comp.slice(),hero:s.main}
    }""")

def snap(p):
    return p.evaluate("""()=>({now:window.now,storage:Object.fromEntries(
       Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).map(k=>[k,localStorage.getItem(k)]))})""")

def actual(p, selector, seed, stationary=False, side=False):
    run=p.evaluate
    t=time.monotonic()
    run('([seed,stationary])=>campaignProbe.reset(seed,stationary)',[seed,stationary])
    run('s=>campaignMeta.tap(s)',selector)
    p.wait_for_function("BE3D.playing&&__g.ready&&!document.querySelector('#ldCover')&&['play','choose'].includes(__g.st)",timeout=120000)
    loaded=time.monotonic()-t
    result=None
    for _ in range(1000):
        result=run('campaignProbe.tick(10)')
        if result['state'] in ('win','lose','menu') or result['trialOver']:
            if result['trialOver'] and result['state']=='play':result['state']='defeated'
            break
        if result['seconds']>=MAX_SECONDS:
            # Zeitlimit bleibt als Befund erhalten, nicht als Sieg.
            run("document.querySelector('#quitBtn').click()")
            result['state']='timeout'
            break
        if result['phase']=='bau' and not side:
            run('campaignProbe.prepareBuild()')
            p.wait_for_function('campaignProbe.buildReady()',timeout=60000)
            run('campaignProbe.startBuild()')
    else:
        raise AssertionError('Kampfschleife hängt')
    p.wait_for_function("!BE3D.playing&&__g.st==='menu'",timeout=25000)
    assert run("!document.body.matches('.wb,.story')&&!document.querySelector('#winFx')")
    result['ci_seconds']=round(time.monotonic()-t,2)
    result['load_seconds']=round(loaded,2)
    return result

def story(p,day,attempt,stationary=False,replay=0):
    before=state(p)
    w,l=before['ch'],before['lvl']
    seed=12345+100*w+l+10000*(attempt-1)+100000*replay
    result=actual(p,'#enter',seed,stationary=stationary)
    after=state(p)
    save=p.evaluate("campaignMeta.saved()")
    win=result['state']=='win'
    assert after['sta']==before['sta']-5 and save['sta']==after['sta'],(before,after)
    assert save['ch']==after['ch'] and save['lvl']==after['lvl'] and save['storyKills']==after['kills']
    if win:
        assert result['base']>0 and result['wave']==result['waves'] and not result['enemies'] and not result['queue'],result
        assert after['kills']==before['kills']+result['kills']
        assert save['lvChests'][f'{w}-{l}']==3
        assert after['gold']>=before['gold']+1800+150*l+(1500 if l%5==0 else 0)
        expected=(w,l+1) if l<10 else (w+1,1) if w<6 else (6,10)
        assert (after['ch'],after['lvl'])==expected
        if l==10 and not stationary:
            assert save['bpDrop'][f'{w}-10']==1
            assert p.evaluate("document.querySelector('#sagaWin')?.textContent.includes("+json.dumps(f'{w}/6')+")")
            if w==6: assert save['storyComplete']
    else:
        assert (after['ch'],after['lvl'])==(w,l)
        if result['state']=='lose': assert result['base']==0
    assert p.evaluate('campaignMeta.free()')
    row={'day':day,'level':f'{w}-{l}','attempt':attempt,'kk':before['kk'],'req':before['req'],
         'kind':'stationary' if stationary else 'story','replay':replay,**result}
    print('FIGHT',json.dumps(row,ensure_ascii=False),flush=True)
    p.evaluate("campaignMeta.close();campaignMeta.page('home')")
    return row

def sidefight(p,kind,day):
    run=p.evaluate
    before=state(p)
    if kind=='tower':
        run("campaignMeta.mode('turm')")
        selector='#tFight'
        pre=before['floor']
    elif kind=='weltboss':
        run("campaignMeta.mode('weltboss')")
        selector='#go'
        pre=run("BEMETA.S.wb.tries")
    elif kind=='titan':
        run("campaignMeta.page('gilde');campaignMeta.tap('.spot[data-k=boss]')")
        selector='#campFight'
        pre=run("BEMETA.S.guild.boss.tries")
    else:
        run("campaignMeta.mode('dun')")
        selector=f'[data-dp={kind}]'
        pre=run(f"BEMETA.S.dun.{kind}.slice()")
    r=actual(p,selector,SEED+day*101+(pre if type(pre)==int else pre[0]),side=True)
    after=state(p)
    if kind=='tower':
        assert after['floor']==pre+int(r['state']=='win')
    elif kind=='weltboss':
        assert run("BEMETA.S.wb.tries")==pre-1 and run("BEMETA.S.wb.best")>0
    elif kind=='titan':
        assert run("BEMETA.S.guild.boss.tries")==pre-1 and run("BEMETA.S.guild.boss.personal")>0
    else:
        d=run(f"BEMETA.S.dun.{kind}.slice()")
        assert d[0]==pre[0]+int(r['state']=='win') and d[1]==pre[1]-1,(kind,pre,d,r)
    print('SIDE',json.dumps({'day':day,'kind':kind,'before':pre,'state':r['state'],'seconds':r['seconds'],
          'kk':before['kk'],'floor':after['floor'],'kills':r['kills'],'chains':r['chains']},ensure_ascii=False),flush=True)
    run("campaignMeta.close();campaignMeta.page('home')")
    return r['state']=='win'

def gates(p,w,l):
    run=p.evaluate
    if (w,l) not in [(1,1),(1,4),(1,5),(1,10),(2,1),(2,10),(3,1),(3,10),(4,1)]:return
    run("campaignMeta.page('home')")
    actual_locks=run("""()=>{
      const q=campaignMeta.q;
      return [!!q('#nav [data-tab=ausr].modeLocked'),
        !!q('[data-m=modi].modeLocked'),!!q('[data-m=unter].modeLocked'),
        !!q('[data-m=begl].modeLocked'),!!q('#nav [data-tab=gilde].modeLocked'),
        !!q('[data-m=events].modeLocked')];
    }""")
    expected=[w==1 and l<5,w<2,w<3,w<3,w<4,w<4]
    assert actual_locks==expected,(w,l,actual_locks,expected)
    print('GATE',w,l,actual_locks,flush=True)
    if (w,l)==(1,5):
        run("campaignMeta.tap('#nav [data-tab=ausr]')")
        assert run("!!campaignMeta.q('[data-a=tuerme]')")
        run("campaignMeta.page('home')")
    if (w,l)==(2,1):
        run("campaignMeta.tap('[data-m=modi]')")
        assert run("Array.from(document.querySelectorAll('#modiv [data-k]'),b=>b.dataset.k).join()==='turm,dun,weltboss'")
        run("campaignMeta.close();campaignMeta.page('home')")
    if (w,l)==(3,1):
        run("campaignMeta.tap('[data-m=unter]');campaignMeta.tap('[data-k=mine]')")
        assert run("document.querySelectorAll('[data-mine-up]').length===2")
        before=run("BEMETA.S.mine.picks")
        run("campaignMeta.tap('.mc.can')")
        assert run("BEMETA.S.mine.picks")==before-1
        run("campaignMeta.close();campaignMeta.page('home');campaignMeta.tap('[data-m=unter]');campaignMeta.tap('[data-k=staerke]')")
        assert run("!!campaignMeta.q('.thain')")
        run("campaignMeta.close();campaignMeta.page('home')")
        print('MODE Untergrund: realer Abbau + Totem-Hain',flush=True)
    if (w,l)==(4,1):
        run("campaignMeta.page('gilde')")
        for spot,selector in [('boss','#campFight'),('shop','.guild-shop-list'),
              ('aufg','.campOrder'),('tech','.labGrid')]:
            run("k=>{campaignMeta.close();campaignMeta.tap('.spot[data-k='+k+']')}",spot)
            assert p.locator(selector).count(),spot
        assert run("document.querySelectorAll('[data-tc]').length===6")
        run("campaignMeta.page('home');campaignMeta.tap('[data-m=events]')")
        assert run("Array.from(document.querySelectorAll('[data-ev]'),b=>b.dataset.ev).join()==='pay,startp'")
        run("campaignMeta.tap('[data-ev=pay]')")
        assert run("!!campaignMeta.q('#eventScr:not(.hidden) .thunderForge')")
        run("campaignMeta.tap('#evX');campaignMeta.close();campaignMeta.page('home')")
        print('MODE Helden-Lager: 4 Stationen, 6 Zweige; Spezial-Event: Donnerschmiede',flush=True)

def rescue(p,w):
    run=p.evaluate
    if w==1:
        # Neben der GDD-Rettung besteht der alte Lichtungsdialog fort.
        run("campaignMeta.tap('#rescue');campaignMeta.tap('[data-rescue=otter]');campaignMeta.tap('#backTogether')")
        assert 'otter' in state(p)['owned']
    key=['erdmann','pinguin','hase','gorilla','tiger','nilpferd'][w-1]
    run('k=>campaignMeta.claim(k)',key)
    print('HERO',w,key,'realer Weltfortschritt',flush=True)
    if w>=4:
        assert run('BEMETA.S.launchChoices')==w-3
    if w==6:
        run("BEMETA.MODALS.begl()")
        assert run("!document.querySelector('#comps button:nth-child(3)').disabled")
        run("campaignMeta.close();campaignMeta.page('home')")
        print('MODE dritter Begleiterplatz nach Finale frei',flush=True)

def sweep(p):
    run=p.evaluate
    run("""()=>{
      const {S,mode,tap,close,page}=campaignMeta;
      if(S.dun.stein[0]===0)return;
      for(let i=S.dun.stein[1];i>0;i--){
        mode('dun');const before=S.stones;
        tap('[data-ds=stein]');close();
        if(S.stones!==before+5+2*S.dun.stein[0]||S.dun.stein[1]!==i-1)throw Error('Blitzbuchung');
        page('home');
      }
    }""")

def campaign(b,url,report):
    errors=[]
    p=attach(b,url,errors)
    run=p.evaluate
    snapshots={}
    attempts={}
    visited=set()
    wins=[]
    did=set()
    try:
        assert state(p)['ch']==1 and state(p)['lvl']==1 and state(p)['owned']==['schimpanse']
        for day in range(1,91):
            for session in range(3):
                run('([d,s])=>campaignMeta.beforeSession(d,s)',[day,session])
                n=2 if day==1 and session==0 else 1 if day==1 or session==0 else 0
                for _ in range(n):
                    before=state(p)
                    if before['complete']:break
                    pos=(before['ch'],before['lvl'])
                    if pos not in visited:
                        gates(p,*pos);visited.add(pos)
                    if pos in BOSSES and pos[1]==10:
                        candidate=snap(p)
                    attempts[pos]=attempts.get(pos,0)+1
                    row=story(p,day,attempts[pos])
                    report['story'].append(row)
                    if row['state']=='win':
                        wins.append(pos)
                        if pos[1]==10:
                            snapshots[pos]=(candidate,day,attempts[pos])
                            rescue(p,pos[0])
                    # Folgeentscheidungen nur aus dem erspielten Profil.
                    if row['state']=='win' and pos==(1,4):
                        gates(p,1,5);visited.add((1,5))
                    if row['state']!='win':break
                after=state(p)
                pos=(after['ch'],after['lvl'])
                if pos not in visited:
                    gates(p,*pos);visited.add(pos)
                if session==1 and after['ch']>=2:
                    if 'weltboss' not in did:
                        sidefight(p,'weltboss',day);did.add('weltboss')
                    # Steinlevel höchstens einmal/Woche oder bis zum ersten
                    # Sieg; alle verbleibenden Versuche nur echter Blitz.
                    stones=run("BEMETA.S.dun.stein.slice()")
                    if (stones[0]==0 or day%7==0) and stones[1]>0:
                        sidefight(p,'stein',day)
                    sweep(p)
                    for kind in ['gold','juwel']:
                        if kind not in did:
                            sidefight(p,kind,day);did.add(kind)
                    if 'titan' not in did and after['ch']>=4:
                        sidefight(p,'titan',day);did.add('titan')
                if session==2:
                    if after['ch']>=2 and after['floor']<20 and (day%2==0 or after['floor']==0):
                        # Ein Versuch je zweitem Tag. KK ist kein Eintrittstor.
                        if sidefight(p,'tower',day):
                            floor=state(p)['floor']
                            if floor in (10,20):
                                key='loewe' if floor==10 else 'biber'
                                run('k=>campaignMeta.claim(k)',key)
                                print('HERO tower',floor,key,flush=True)
                    run('d=>campaignMeta.endDay(d)',day)
            if day in (1,7,30,56,60,90):
                report['days'][str(day)]=state(p)
                print('DAY',day,json.dumps(report['days'][str(day)],ensure_ascii=False),flush=True)
            assert not errors,errors[:10]
            report['won']=len(wins)
            report['last_day']=day
            (OUT/'campaign.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
        complete=wins==[(w,l) for w in range(1,7) for l in range(1,11)] and state(p)['complete']
        assert run("BEMETA.S.login.claimed[7]&&BEMETA.S.owned.orang&&campaignMeta.free()")
        report['complete']=complete
        report['final']=state(p)
        report['draws']=run('window.campaignDraws')
        report['pity_triggers']=run('window.campaignPity')
        report['counts']=run('campaignMeta.counts')
        report['errors']=errors[:]
        print('SUMMARY',json.dumps({k:v for k,v in report.items() if k not in ('story','stress','draws','days')},ensure_ascii=False),flush=True)
    finally:
        print('CAMPAIGN ERRORS',errors[:20],flush=True)
        p.context.close()
    # Unveränderte Vor-Boss-Profile: Auto-Fahrt wurde in der Kampagne
    # gemessen, Gegenprobe ohne Ausweichen ab Boss-Spawn.
    for pos,(prior,day,attempt) in sorted(snapshots.items()):
        # Reproduzierbar dieselbe Vor-Kampf-Profilkopie; eine Niederlage vor
        # dem Boss-Spawn ist kein Stillsteh-Bosstest. Nur für diesen Fall
        # wiederholen, alle Vorwellen-Niederlagen separat dokumentieren.
        for replay in range(4):
            errors=[]
            p=attach(b,url,errors,prior)
            try:
                assert (state(p)['ch'],state(p)['lvl'])==pos
                row=story(p,day,attempt,stationary=True,replay=replay)
                started=row['stationStarted']
                report['stress' if started else 'stressPreBoss'].append(row)
                assert not errors,errors
            finally:
                print('STRESS ERRORS',pos,replay,errors[:20],flush=True)
                p.context.close()
            (OUT/'campaign.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
            if started:
                break
            assert row['state']=='lose',row
            print('STRESS PRE-BOSS',pos,replay,'reguläre Niederlage, kein Boss-Test',flush=True)
        else:
            raise AssertionError(f'Kein gültiger Stillsteh-Bosstest für {pos}')
    assert complete, f'Nur {len(wins)}/60 Story-Siege bis Tag 90'

if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    report={'story':[],'stress':[],'stressPreBoss':[],'days':{},'won':0}
    srv,url=server()
    try:
        with sync_playwright() as pw:
            b=browser(pw)
            try:
                campaign(b,url,report)
            finally:
                b.close()
    finally:
        (OUT/'campaign.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
        srv.shutdown()
