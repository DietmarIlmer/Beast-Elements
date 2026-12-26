/* Nur Test-Instrumentierung: kein Setzen von Gegner-/Spieler-HP,
 * Kampfwerten, Wellen, Belohnungen oder Siegzuständen. */
var diagData=null,diagPlacedLevels=new WeakMap(),diagRng=12345;
function diagDamage(e,d,o){
  if(!diagData||!STORY?.ch||WB)return;
  const source=o.__diagSource||(o.secondary?'reaction':o.tower?'tower':'hero');
  const hp=Math.max(0,Math.min(e.hp,d));
  diagData.damage[source]+=hp;
  if(e.type==='boss')diagData.bossDamage[source]+=hp;
}
function diagBurn(e,dps,source){
  if(!diagData)return;
  if(dps>(e.burnD||0)||!e.__diagBurn)e.__diagBurn=source;
}
function diagBaseHit(amount){
  if(!diagData||!STORY?.ch||WB)return;
  diagData.baseHits++;diagData.baseLost+=Math.max(0,Math.min(base.hp,amount));
  diagData.baseMin=Math.min(diagData.baseMin,Math.max(0,base.hp-amount)/base.max);
}
function diagWallHit(amount){
  if(!diagData||!STORY?.ch||WB)return;
  diagData.wallHits++;diagData.wallLost+=Math.max(0,Math.min(wallHp,amount));
  diagData.wallMin=Math.min(diagData.wallMin??1,Math.max(0,wallHp-amount)/wallMax);
}
function diagHeroHit(amount){
  if(!diagData)return;
  diagData.heroHits++;diagData.heroLost+=Math.max(0,Math.min(hero.hp,amount));
  diagData.heroMin=Math.min(diagData.heroMin,Math.max(0,hero.hp-amount)/hero.max);
  if(hero.hp>0&&hero.hp-amount<=0)diagData.knockouts++;
}
function diagBossStage(e,won){
  if(!diagData||!STORY?.ch||WB)return;
  if(!won)diagData.phases.push({mini:!!e.mini,phase:e.bph+1,hp:Math.round(e.hp/e.max*1000)/10,
    t:Math.round(diagData.seconds*10)/10});
  else {diagData.bossDefeated++;if(!e.mini)diagData.finalBossEnd=Math.round(diagData.seconds*10)/10;}
}
function diagWarning(o){
  if(!diagData||!STORY?.ch||WB)return;
  diagData.warnings++;diagData.warningMin=Math.min(diagData.warningMin??Infinity,o.T);
}
function diagWarnHit(o,hp){
  if(!diagData||!STORY?.ch||WB)return;
  diagData.warnResolved++;
  if(hero.dead<=0&&teleIn(o,hp.x,hp.z))diagData.warnInside++;
}
function diagHazard(){
  if(diagData&&STORY?.ch&&!WB)diagData.hazards++;
}
function diagPlaced(s){
  if(diagPlacedLevels)diagPlacedLevels.set(s,[battleId,s.type,s.lv]);
}
function diagMove(){
  // Manueller erster Tutorialabschnitt: entspricht einer Joystick-Auslenkung.
  const p=hero.obj.position,t=nearest(p,40),
    x=t?t.g.position.x:0,z=t?t.g.position.z:WALL_Z+3;
  const dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
  joy.x=len>(t?4.6:1.2)?dx/len:0;joy.y=len>(t?4.6:1.2)?dz/len:0;
  if(t&&len<8&&hero.s1<=0)skill1();
  if(t&&len<8&&hero.ult>=100)ult();
}
window.campaignProbe={
  reset(seed,stationary=false){
    diagRng=seed>>>0;
    const damage=()=>({hero:0,tower:0,guard:0,reaction:0});
    diagData={seconds:0,damage:damage(),bossDamage:damage(),phases:[],bossDefeated:0,
      finalBossEnd:null,baseHits:0,baseLost:0,baseMin:1,wallHits:0,wallLost:0,wallMin:null,
      heroHits:0,heroLost:0,heroMin:1,knockouts:0,warnings:0,warnResolved:0,warnInside:0,
      warningMin:null,hazards:0,stationary,stationStarted:false,stationSeconds:0,
      stationHeroMin:1,stationHits:0,stationKnockouts:0,cards:0,comboCards:0,
      builds:[],manualFrames:0,autoFrames:0};
  },
  prepareBuild(){
    if(!STORY?.ch||WB||state!=='play'||phase!=='bau')throw Error('Keine Story-Bauphase');
    if(firstBuild()){
      // Reales Baupanel mit normalem Preis, kein geschenktes Gebäude.
      for(const [slot,k] of [[TOWERS[0],'schuss'],[WALL,'wall']]){
        openBau(slot.i);const b=document.querySelector('#bauC [data-k="'+k+'"]');
        if(!b||b.disabled)throw Error('Tutorial-Bau nicht verfügbar '+k);
        b.click();
      }
    }else{
      if(!autoBau){
        if(document.querySelector('#autoBtn').hidden)throw Error('Auto-Bau gesperrt');
        document.querySelector('#autoBtn').click();
      }else autoBuildAll(); // dieselbe Routine wie Start-Kampf/Auto-Countdown.
    }
    diagData.builds.push({wave:wave+1,wall:WALL.lv,towers:TOWERS.map(s=>({k:s.type,lv:s.lv})),lager:lagerLv});
  },
  buildReady(){
    return BP.every(s=>!s.lv||(s.obj&&diagPlacedLevels.get(s)?.join()=== [battleId,s.type,s.lv].join()));
  },
  startBuild(){
    if(!this.buildReady())throw Error('Modelle noch nicht platziert');
    document.querySelector('#fightB').click();
  },
  tick(seconds){
    const original=Math.random;
    Math.random=()=>{diagRng=(Math.imul(diagRng,1664525)+1013904223)>>>0;return diagRng/4294967296};
    try{
      for(let i=0;i<seconds*30;i++){
        if(state==='win'||state==='lose'||state==='menu'||WB?.over)break;
        if(state==='choose'){
          const buttons=Array.from(document.querySelectorAll('#lvC .lc'));
          if(!buttons.length)throw Error('Keine Karte angeboten');
          const partner=buttons.find(b=>b.querySelector('.chainBadge'));
          if(picks<2&&partner){partner.click();diagData.comboCards++;}
          else buttons[autoScore(activeOffer)].click();
          diagData.cards++;continue;
        }
        if(state!=='play')throw Error('Unerwarteter Kampfzustand '+state);
        if(!WB&&phase==='bau')break;
        if(kongShot){document.querySelector('#kongShot').click();continue;}
        // Normale Auto-Kampf-Logik inklusive nativem Ausweichen.
        // Im Gegenversuch ab Auftreten des Wächters: Auto aus, keinerlei
        // Joystick-Bewegung und keine manuelle Fähigkeit. Grundangriff,
        // freigeschaltete Karten, natürliche Stöße und Wachen bleiben aktiv.
        if(diagData.stationary&&!diagData.stationStarted&&enemies.some(e=>e.type==='boss'&&!e.mini&&e.hp>0)){
          diagData.stationStarted=true;
          diagData.stationStartHits=diagData.heroHits;diagData.stationStartKO=diagData.knockouts;
          if(autoF)document.querySelector('#autoF').click();
          joy.x=joy.y=0;joy.id=null;
        }
        if(!diagData.stationStarted){
          if(!autoF&&!document.querySelector('#autoF').hidden){
            joy.x=joy.y=0;joy.id=null;
            document.querySelector('#autoF').click();
          }
          if(!autoF){diagMove();diagData.manualFrames++;}
          else{joy.x=joy.y=0;diagData.autoFrames++;}
        }
        step(1/30);
        diagData.seconds+=1/30;
        if(diagData.stationStarted){
          diagData.stationSeconds+=1/30;
          diagData.stationHeroMin=Math.min(diagData.stationHeroMin,hero.hp/hero.max);
          diagData.stationHits=diagData.heroHits-diagData.stationStartHits;
          diagData.stationKnockouts=diagData.knockouts-diagData.stationStartKO;
        }
        if(STORY?.ch&&!WB){
          diagData.baseMin=Math.min(diagData.baseMin,Math.max(0,base.hp)/base.max);
          if(WALL.lv)diagData.wallMin=Math.min(diagData.wallMin??1,Math.max(0,wallHp)/wallMax);
        }
        // Weltboss beendet sich in step() sofort, Prüfungen via Timer.
      }
    }finally{Math.random=original}
    const report={state,phase,trial:!!WB,trialOver:!!WB?.over,wave,waves:WB?.trial?WB.waves.length:WAVES.length,
      kills,chains,base:Math.max(0,base.hp)/base.max,wall:WALL.lv?Math.max(0,wallHp)/wallMax:null,
      heroHP:hero.hp/hero.max,enemies:enemies.filter(e=>e.hp>0).length,queue:spawnQ.length};
    return {...diagData,...report,seconds:Math.round(diagData.seconds*10)/10};
  }
};