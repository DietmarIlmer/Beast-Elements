/* Presentation only: a receipt is granted by its caller, never by this modal. */
(function(){'use strict';
  const pref=(key,def)=>{try{return localStorage.getItem(key)??def;}catch(_){return def;}};
  const setPref=(key,value)=>{try{localStorage.setItem(key,String(value));}catch(_){}};
  const reduced=()=>window.__noAnim||matchMedia('(prefers-reduced-motion: reduce)').matches;
  let haptics=pref('be_haptics','1')!=='0';
  window.triggerHaptic=function(kind='light'){
    if(!haptics||document.hidden||typeof navigator.vibrate!=='function')return;
    try{navigator.vibrate(({arc:[9,24,9],vortex:[22,32,14],frost:24,lava:[14,40,14],eclipse:[32,22,18],light:8,medium:16,success:[14,30,22]})[kind]||8);}catch(_){}
  };
  window.GameHaptics={get enabled(){return haptics;},set enabled(v){haptics=!!v;setPref('be_haptics',haptics?'1':'0');if(!haptics&&typeof navigator.vibrate==='function')try{navigator.vibrate(0);}catch(_){}}};
  const RAR={common:['Gewöhnlich','#aebfb3'],uncommon:['Ungewöhnlich','#85dd84'],rare:['Selten','#64c7ff'],epic:['Episch','#d599ff'],legendary:['Legendär','#ffd36b'],mythic:['Mythisch','#ff7d73']};
  const fmt=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:0});
  const make=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!=null)e.textContent=value;return e;};
  function art(item,size){const el=make('span','s4-reward-art');
    if(item.src&&/^img\/[a-zA-Z0-9_.-]+\.(?:webp|png)$/.test(item.src)){const im=make('img');im.alt='';im.src=item.src;im.width=size;im.height=size;el.append(im);}
    else el.innerHTML=GameIcon(item.icon||'gift',size);
    return el;
  }
  let active=null;
  const targets={gold:'#rGold',dia:'#rDia',xp:'#pXpBar',guild:'#view .sc-gilde .sc-top span'};
  function flyToHud(a,origins){
    if(reduced())return;
    const host=document.getElementById('phone'),base=host.getBoundingClientRect();
    const layer=make('div','s4-hud-flight');layer.setAttribute('aria-hidden','true');let amount=0;
    for(const {item,from} of origins){const target=document.querySelector(targets[item?.currency]||'#s4-no-target');
      if(!target||!target.isConnected)continue;
      const to=target.getBoundingClientRect();
      if(!to.width||!to.height||from.top<base.top||from.bottom>base.bottom)continue;
      const hit=document.elementFromPoint(to.left+to.width/2,to.top+to.height/2);
      if(!hit||!target.contains(hit)&&!hit.contains(target))continue; // a full-screen menu hides the real HUD: the receipt's own currency rail is the target instead
      const x=from.left+from.width/2-base.left,y=from.top+from.height/2-base.top,dx=to.left+to.width/2-base.left-x,dy=to.top+to.height/2-base.top-y;
      for(let j=0;j<2;j++){const p=art(item,22);p.className+=' s4-fly';p.style.left=x+'px';p.style.top=y+'px';layer.append(p);amount++;
        if(!p.animate){p.remove();continue;}const anim=p.animate([{transform:'scale(1)',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(.5)`,opacity:.9}],{duration:500,delay:j*70,easing:'cubic-bezier(.25,.55,.3,1)',fill:'both'});anim.finished.then(()=>p.remove()).catch(()=>p.remove());}
    }
    if(amount){host.querySelector(':scope>.s4-hud-flight')?.remove();host.append(layer);setTimeout(()=>layer.remove(),700);}
  }
  function remove(ack=false){if(!active)return;const a=active;active=null;
    const origins=ack?[...a.root.querySelectorAll('.s4-reward-card')].map(card=>({item:a.options.items.find(i=>i.id===card.dataset.item),from:card.querySelector('.s4-reward-art').getBoundingClientRect()})).filter(o=>o.item?.currency):[];
    for(const timer of a.timers)clearTimeout(timer);for(const anim of a.anims)anim.cancel();for(const id of a.rafs)cancelAnimationFrame(id);
    a.root.remove();for(const [el,inert] of a.inert)if(el.isConnected)el.inert=inert;
    if(ack){a.options.onClose?.();if(origins.length)flyToHud(a,origins);}
    if(a.previous?.isConnected&&!a.previous.closest('[inert]'))a.previous.focus({preventScroll:true});
  }
  function track(a,f,ms){const id=setTimeout(()=>{if(active===a)f();},ms);a.timers.push(id);return id;}
  function animateCounter(a,el,from,to){if(reduced()){el.textContent=fmt(to);return;}
    const begin=performance.now();const run=t=>{if(active!==a)return;const p=Math.min(1,(t-begin)/500);el.textContent=fmt(Math.round(from+(to-from)*(1-(1-p)**3)));if(p<1)a.rafs.push(requestAnimationFrame(run));};a.rafs.push(requestAnimationFrame(run));
  }
  function fly(a,item,card,target){if(reduced()||!card.isConnected||!target.isConnected)return;
    const from=card.querySelector('.s4-reward-art').getBoundingClientRect(),to=target.getBoundingClientRect(),root=a.root.getBoundingClientRect();
    if(from.top<root.top||from.bottom>root.bottom||!from.width||!to.width)return;
    const x=from.left+from.width/2-root.left,y=from.top+from.height/2-root.top,dx=to.left+to.width/2-root.left-x,dy=to.top+to.height/2-root.top-y;
    for(let i=0;i<3;i++){const p=art(item,22);p.className+=' s4-fly';p.style.left=x+'px';p.style.top=y+'px';a.root.append(p);
      if(!p.animate){p.remove();continue;}const anim=p.animate([{transform:'translate(-50%,-50%) scale(.8)',opacity:0},{transform:`translate(${(i-1)*32-11}px,-15px) scale(1.1)`,opacity:1,offset:.19},{transform:`translate(${dx}px,${dy}px) scale(.43)`,opacity:.95}],{duration:480+i*60,delay:i*38,easing:'cubic-bezier(.28,.65,.25,1)',fill:'both'});a.anims.push(anim);anim.finished.then(()=>p.remove()).catch(()=>p.remove());}
  }
  function show(options){
    const items=(options.items||[]).filter(i=>i&&Number.isFinite(i.count)&&i.count>0);
    if(!items.length)return false;
    remove(false);const host=document.getElementById('phone');if(!host||document.getElementById('meta').classList.contains('off'))return false;
    const root=make('div','s4-reward',null);root.id='rewardModal';if(reduced())root.classList.add('s4-no-motion');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','rewardTitle');
    const a=active={root,options,previous:document.activeElement,inert:[],timers:[],rafs:[],anims:[],start:performance.now(),ready:false};
    // Leave the actual menu as-is, but disable pointer and keyboard interaction until dismissal.
    for(const el of host.children){a.inert.push([el,el.inert]);el.inert=true;}
    const burst=make('div','s4-sunburst');burst.setAttribute('aria-hidden','true');root.append(burst);
    const rail=make('div','s4-reward-rail');rail.setAttribute('aria-label','Ressourcenstand');const rails=new Map();
    for(const item of items){if(!item.currency||!Number.isFinite(item.total)||rails.has(item.currency))continue;
      const p=make('div','s4-reward-balance');p.dataset.balance=item.currency;p.append(art(item,23));const txt=make('div');txt.append(make('small','',item.balanceLabel||counted(item.label,item.total)),make('strong','s4-counter',fmt(item.total-item.count)));p.append(txt);rail.append(p);rails.set(item.currency,{p,num:txt.lastChild,item});}
    if(rails.size)root.append(rail);
    const header=make('header','s4-reward-head');header.append(art({icon:options.emblem||'treasure-chest'},80));const h=make('h2','',options.title||'Belohnung erhalten');h.id='rewardTitle';header.append(h);if(options.subtitle)header.append(make('p','',options.subtitle));root.append(header);
    const body=make('div','s4-reward-scroll');const cards=make('div','s4-reward-grid');const cardsFor=[];
    items.forEach((item,i)=>{const r=RAR[item.rarity]||RAR.common,card=make('article','s4-reward-card');card.dataset.item=item.id||item.icon;card.dataset.count=String(item.count);card.dataset.rarity=item.rarity||'common';card.style.setProperty('--reward-rarity',r[1]);card.style.setProperty('--wait',Math.min(i,8)*45+'ms');
      card.append(art(item,53),make('b','s4-reward-quantity','+'+fmt(item.count)),make('strong','s4-reward-label',counted(item.label,item.count)),make('small','s4-reward-rarity',r[0]));cards.append(card);cardsFor.push([item,card]);});
    body.append(cards);root.append(body);
    const footer=make('footer','s4-reward-actions');const finish=make('button','btn gold',options.doneLabel||'Weiter');finish.id=options.doneId||'rewardDone';finish.type='button';finish.disabled=true;footer.append(finish);
    for(const action of options.actions||[]){const b=make('button','btn blue',action.label);b.id=action.id;b.disabled=true;b.onclick=e=>{e.stopPropagation();if(!a.ready)return;remove(false);action.run();};footer.append(b);}
    const hint=make('small','','Tippe zum Schließen');footer.append(hint);root.append(footer);host.append(root);
    const updateHint=()=>{hint.textContent=body.scrollTop+body.clientHeight<body.scrollHeight-3?'Weitere Belohnungen nach unten scrollen':'Tippe zum Schließen';};body.addEventListener('scroll',updateHint,{passive:true});updateHint();
    // Do not let the pointer event that started the claim dismiss its receipt.
    const close=()=>{if(active===a&&a.ready)remove(true);};finish.onclick=e=>{e.stopPropagation();close();};
    let pointer=null;root.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY};},{passive:true});
    root.addEventListener('click',e=>{if(e.target.closest('button'))return;if(pointer&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>12)return;close();});
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const bs=[...footer.querySelectorAll('button:not(:disabled)')];if(!bs.length){e.preventDefault();return;}if(e.shiftKey&&document.activeElement===bs[0]){e.preventDefault();bs.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===bs.at(-1)){e.preventDefault();bs[0].focus();}}});
    root.tabIndex=-1;root.focus({preventScroll:true});
    track(a,()=>{a.ready=true;footer.querySelectorAll('button').forEach(b=>b.disabled=false);},350);
    for(const [item,card] of cardsFor){const target=rails.get(item.currency);if(target){if(!reduced())track(a,()=>fly(a,item,card,target.p),170);}}
    if(rails.has('gold')||rails.has('dia')||rails.has('guild'))track(a,()=>window.SoundManager?.play('coin'),480);
    for(const {num,item,p} of rails.values()){if(reduced())num.textContent=fmt(item.total);else track(a,()=>{animateCounter(a,num,item.total-item.count,item.total);p.classList.add('s4-balance-bump');},400);}
    window.triggerHaptic('success');window.SoundManager?.play(options.sound||'reward');return true;
  }
  function transition(el){if(!el||reduced())return;el.querySelector(':scope>.s4-curtain')?.remove();const d=make('div','s4-curtain');d.setAttribute('aria-hidden','true');el.append(d);d.addEventListener('animationend',()=>d.remove(),{once:true});setTimeout(()=>d.remove(),250);}
  const singular={
    Schmiedehämmer:'Schmiedehammer',Schmiedesteine:'Schmiedestein',Diamanten:'Diamant',
    Spitzhacken:'Spitzhacke',Bomben:'Bombe',Glücksmarken:'Glücksmarke',Elementkerne:'Elementkern',
    Tiefenkristalle:'Tiefenkristall',Heldenrufe:'Heldenruf',Münzen:'Münze',Funken:'Funke',Versuche:'Versuch',
    Fragmente:'Fragment',Tickets:'Ticket',Truhen:'Truhe',Hämmer:'Hammer'
  };
  function counted(label,count){
    if(count!==1)return label==='Schmiedehammer'?'Schmiedehämmer':label.replace(/-Truhe$/, '-Truhen');
    return label.replace(/[^\s-]+(?= \(|$)/u,w=>singular[w]||w.replace(/münzen$/,'münze'));
  }
  window.RewardModal={counted,show,cancel:()=>remove(false),get open(){return !!active;},transition};
})();
