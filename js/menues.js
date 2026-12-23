
(function(){
"use strict";
const $=s=>document.querySelector(s);
const devMode=new URLSearchParams(location.search).get('dev')==='1';
document.body.classList.toggle('dev-mode',devMode);
// 3D- und 2D-HUD sind getrennte Modi; verdeckte Tasten dürfen keinen Fokus bekommen.
function syncFightScreens(){
  const app=$('#app'),fallback=$('#battle');
  const in3D=$('#meta').classList.contains('off');
  app.inert=!in3D;app.setAttribute('aria-hidden',String(!in3D));
  const in2D=!in3D&&!fallback.classList.contains('hidden');
  fallback.inert=!in2D;fallback.setAttribute('aria-hidden',String(!in2D));
}
const modeObserver=new MutationObserver(syncFightScreens);
for(const el of [$('#meta'),$('#battle')])modeObserver.observe(el,{attributes:true,attributeFilter:['class']});
syncFightScreens();
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const numDE=(n,d=0)=>Number(n||0).toLocaleString('de-DE',{maximumFractionDigits:d});
const pctDE=n=>numDE(n,2)+' %';
// Sort only a view of the records, retaining the original reward/claim IDs.
const goalOrder=(rows,ready,claimed)=>rows.map((row,i)=>({row,i,state:claimed(row,i)?2:ready(row,i)?0:1})).sort((a,b)=>a.state-b.state||a.i-b.i);
const fmt=n=>{n=+n||0;const a=Math.abs(n),d=(v,u)=>(Math.abs(v)>=100?Math.round(v):(Math.round(v*10)/10).toLocaleString('de-DE',{maximumFractionDigits:1}))+'\u00a0'+u;
  return a>=999.5e12?d(n/1e15,'Brd'):a>=999.5e9?d(n/1e12,'Bio'):a>=999.5e6?d(n/1e9,'Mrd'):a>=999500?d(n/1e6,'Mio'):numDE(n);};

// Alte feste Belohnungs- und Ranglistenbezeichnungen beim Anzeigen vereinheitlichen.
const fmtLabel=s=>String(s).replace(/\b\d{1,3}(?:[ .]\d{3})+\b/g,v=>numDE(+v.replace(/[ .]/g,'')))
  .replace(/(?<![\d.,])\d{4,}(?![\d.,])/g,v=>numDE(+v));
const percentLabel=s=>String(s).replace(/(\d+(?:[.,]\d+)?)\s*%/g,(_,n)=>pctDE(Number(n.replace(',','.'))));
// Shop display only: unchanged item IDs, reward callbacks and costs.
const shopAmount=s=>fmtLabel(s).split(' + ').map(part=>{
  const names={'Helden-Tickets':'Helden-Ticket','Begleiter-Tickets':'Begleiter-Ticket','Fähigkeiten-Tickets':'Fähigkeiten-Ticket','Schmiedesteine':'Schmiedestein','Schmiedehämmer':'Schmiedehammer','Spitzhacken':'Spitzhacke','Bomben':'Bombe','Bohrer':'Bohrer','Elementkerne':'Elementkern','Glücksmarken':'Glücksmarke'};
  const m=part.match(/^([\d.]+) (.+)$/)||null,tail=part.match(/^(.+?) ×([\d.]+)(.*)$/);
  if(tail)return tail[2]+'× '+(names[tail[1]]||tail[1])+tail[3];
  if(m)return m[1]+'× '+(names[m[2]]||m[2]);
  return percentLabel(part);
}).join(' + ');
/* ---------- Daten ---------- */
const ELEM={blitz:{n:'Blitz',c:'#ffe45c',g:'\u26a1'},feuer:{n:'Feuer',c:'#ff8a3d',g:'\ud83d\udd25'},wasser:{n:'Wasser',c:'#5cc8ff',g:'\ud83d\udca7'},erde:{n:'Erde',c:'#c79a5b',g:'\ud83e\udea8'},eis:{n:'Eis',c:'#aeeaff',g:'\u2744\ufe0f'},wind:{n:'Wind',c:'#9cf0b8',g:'\ud83c\udf2a\ufe0f'},licht:{n:'Licht',c:'#fff3b0',g:'\u2728'},schatten:{n:'Schatten',c:'#a98be0',g:'\ud83c\udf11'}};
const HEROES={
  schimpanse:{n:'Schimpanse',el:'blitz',fur:'#6b4426',face:'#dcae82',ear:'round',pas:'Betäubung +3 %',sk:['Blitzwurf','Gewittersturm'],sig:'kette'},
  luchs:{n:'Katze',el:'feuer',fur:'#e0a35a',face:'#f8e2c0',ear:'tuft',pas:'Krit-Chance +4 %',sk:['Krallenfunke','Feuerpfote'],sig:'ring'},
  otter:{n:'Ente',el:'wasser',fur:'#f2c94c',face:'#fff1b8',ear:'none',pas:'Wasserschaden +6 %',sk:['Wasserstrahl','Flutwelle'],sig:'strahl',fx:'beak'},
  erdmann:{n:'Erdmännchen',el:'erde',fur:'#c7a26a',face:'#ead2a6',ear:'small',pas:'DEF +6 %',sk:['Steinwurf','Erdbeben'],sig:'hagel'},
  pinguin:{n:'Pinguin',el:'eis',fur:'#1d2433',face:'#f2f4f8',ear:'none',pas:'Gegner −5 % Tempo',sk:['Eissplitter','Blizzard'],sig:'zapfen'},
  hase:{n:'Kolibri',el:'wind',fur:'#2fb39a',face:'#e6f7f1',ear:'none',pas:'Ausweichen +4 %',sk:['Windklinge','Wirbelsturm'],sig:'pfeil',fx:'beak'},
  orang:{n:'Orang-Utan',el:'blitz',fur:'#b9592a',face:'#e7b08a',ear:'round',pas:'Kettenblitz +1',sk:['Donnerfaust','Himmelszorn'],rar:3,sig:'spatz'},
  gorilla:{n:'Gorilla',el:'blitz',fur:'#3b3b46',face:'#8a8a99',ear:'round',pas:'Blitzschaden +15 %',sk:['Donnerschlag','Weltgewitter'],rar:5,sig:'kette'},
  loewe:{n:'Luchs',el:'feuer',fur:'#d39a45',face:'#f5dcae',ear:'tuft',pas:'ATK +8 %',sk:['Flammensprung','Feuersturm'],rar:3,sig:'meteor'},
  tiger:{n:'Löwe',el:'feuer',fur:'#d9a446',face:'#f4d79d',ear:'round',pas:'Brand +25 % · Feuerschaden +15 %',sk:['Brüller','Sonnenfeuer'],rar:5,sig:'meteor',fx:'mane'},
  biber:{n:'Biber',el:'wasser',fur:'#8a5a33',face:'#d8b48c',ear:'small',pas:'Schild 8 % der HP',sk:['Dammbau','Sturzflut'],rar:3,sig:'welle',fx:'teeth'},
  nilpferd:{n:'Krokodil',el:'wasser',fur:'#4f8a4a',face:'#b5d39a',ear:'none',pas:'HP +10 % · Wasserschaden +15 %',sk:['Kieferschnapp','Tsunami'],rar:5,sig:'welle',fx:'snout'},
  wildschwein:{n:'Wildschwein',el:'erde',fur:'#5e4a3a',face:'#9c8470',ear:'small',pas:'Ansturm betäubt 1 s',sk:['Ansturm','Erdstoss'],rar:3,sig:'hagel',fx:'tusk'},
  nashorn:{n:'Nashorn',el:'erde',fur:'#8b8f96',face:'#b8bcc2',ear:'small',pas:'DEF +20 % · Erdschaden +15 %',sk:['Rammbock','Bergsturz'],rar:5,sig:'puls',fx:'horn'},
  robbe:{n:'Polarfuchs',el:'eis',fur:'#e9eff4',face:'#ffffff',ear:'tuft',pas:'Einfrieren 5 %',sk:['Frostschweif','Frostwelle'],rar:3,sig:'zapfen'},
  eisbaer:{n:'Eisbär',el:'eis',fur:'#eef3f7',face:'#ffffff',ear:'round',pas:'Gegner −15 % Tempo · Eisschaden +15 %',sk:['Frostpranke','Ewiges Eis'],rar:5,sig:'schild'},
  kaenguru:{n:'Fennek',el:'wind',fur:'#e6c28c',face:'#f8e9cc',ear:'long',pas:'Doppelschlag 10 %',sk:['Sandwirbel','Böenschlag'],rar:3,sig:'klinge'},
  adler:{n:'Sturmdrache',el:'wind',fur:'#4f78b5',face:'#c9dcf2',ear:'none',pas:'+2 Mehrfachtreffer · Windschaden +15 %',sk:['Sturmatem','Orkan'],rar:5,sig:'pfeil',fx:'horn'},
  lamm:{n:'Lamm',el:'licht',fur:'#f3efe6',face:'#e9d7c3',ear:'small',pas:'Heilt Unterstützer 2 %',sk:['Lichtstrahl','Segen'],sig:'strahl',fx:'wool',later:1},
  hirsch:{n:'Hirsch',el:'licht',fur:'#a8703f',face:'#e8cfae',ear:'small',pas:'ATK aller Helden +5 %',sk:['Geweihstoss','Morgenlicht'],rar:3,sig:'pfeil',fx:'antler',later:1},
  einhorn:{n:'Weißer Tiger',el:'licht',fur:'#f4f4f7',face:'#ffffff',ear:'round',pas:'Wiederbelebung 1× pro Level',sk:['Lichtpranke','Heiliges Licht'],rar:5,sig:'strahl',fx:'stripes',later:1},
  waschbaer:{n:'Schwarzer Hund',el:'schatten',fur:'#2a2a31',face:'#55555f',ear:'tuft',pas:'Krit +5 %',sk:['Schattenbiss','Nachtgebell'],sig:'pfeil',later:1},
  wolf:{n:'Wolf',el:'schatten',fur:'#5b5f6b',face:'#c7c9cf',ear:'tuft',pas:'Lebensraub 5 %',sk:['Biss','Mondgeheul'],rar:3,sig:'klinge',later:1},
  panther:{n:'Werwolf',el:'schatten',fur:'#454852',face:'#8d909a',ear:'tuft',pas:'Krit-Schaden +40 % · Lebensraub 8 %',sk:['Mondklaue','Blutmond'],rar:5,sig:'spatz',fx:'mane',later:1}
};
// Prototyp-Schlüssel → 3D-Modell, Name und Signatur wie im 3D-Spiel
const HM={schimpanse:['schimpanse','Schimpanse'],luchs:['panda','Roter Panda'],otter:['ente','Ente'],erdmann:['erdmann','Erdmännchen'],pinguin:['pinguin','Pinguin'],hase:['hase','Hase'],lamm:['lamm','Lamm'],waschbaer:['waschbaer','Waschbär'],
  orang:['mandrill','Mandrill'],loewe:['luchs','Luchs'],biber:['otter','Otter'],wildschwein:['wildschwein','Wildschwein'],robbe:['polarfuchs','Polarfuchs'],kaenguru:['fennek','Fennek'],hirsch:['hirsch','Hirsch'],wolf:['wolf','Wolf'],
  gorilla:['gorilla','Gorilla'],tiger:['loewe','Löwe'],nilpferd:['krokodil','Krokodil'],nashorn:['nashorn','Nashorn'],eisbaer:['eisbaer','Eisbär'],adler:['drache','Sturmdrache'],einhorn:['tiger','Weißer Tiger'],panther:['werwolf','Werwolf']};
const SIG3={schimpanse:'kette',panda:'meteor',ente:'flut',erdmann:'hagel',pinguin:'zapfen',hase:'pfeil',lamm:'sonne',waschbaer:'dolch',mandrill:'spatz',luchs:'ring',otter:'strahl',wildschwein:'stoss',polarfuchs:'nova',fennek:'klinge',hirsch:'lanze',wolf:'schwarm',
  gorilla:'kette',loewe:'meteor',krokodil:'flut',nashorn:'hagel',eisbaer:'nova',drache:'klinge',tiger:'sonne',werwolf:'schwarm'};
Object.keys(HEROES).forEach(k=>{const m=HM[k];if(!m)return;HEROES[k].n=m[1];HEROES[k].m3=m[0];HEROES[k].sig=SIG3[m[0]];});
const HERO_BASE=Object.keys(HEROES).filter(k=>!HEROES[k].rar&&!HEROES[k].later),HERO_EPIC=Object.keys(HEROES).filter(k=>HEROES[k].rar===3),HERO_MYTH=Object.keys(HEROES).filter(k=>HEROES[k].rar===5);
const COMPS={
  fliege:{n:'Fliege',c:'#7fd0a0',rar:0,fam:'ins',el:'erde',st:[['atk',3]],g:['',[['aspd',3]]]},
  marien:{n:'Marienkäfer',c:'#ff4a4a',rar:0,fam:'ins',el:'erde',st:[['hp',3]],g:['',[['ls',1.5]]]},
  biene:{n:'Biene',c:'#ffc93a',rar:1,fam:'ins',el:'erde',st:[['atk',2],['aspd',2]],g:['fam',[['aspd',4]]]},
  falter:{n:'Schmetterling',c:'#ff9ad5',rar:1,fam:'ins',el:'licht',st:[['hp',3],['dodge',2]],g:['',[['dodge',3]]]},
  funkenkaefer:{n:'Funkenkäfer',c:'#ffe23a',rar:2,fam:'ins',el:'blitz',st:[['blitz',6],['aspd',3]],g:['el',[['blitz',10]]]},
  glutmotte:{n:'Glutmotte',c:'#ff8a3d',rar:2,fam:'ins',el:'feuer',st:[['feuer',6],['atk',2]],g:['el',[['feuer',10]]]},
  libelle:{n:'Libelle',c:'#5cc8ff',rar:2,fam:'ins',el:'wasser',st:[['wasser',6],['aspd',3]],g:['el',[['wasser',10]]]},
  mooskaefer:{n:'Mooskäfer',c:'#6fbf4a',rar:2,fam:'ins',el:'erde',st:[['erde',6],['atk',2]],g:['el',[['erde',10]]]},
  frostfalter:{n:'Frostfalter',c:'#aeeaff',rar:2,fam:'ins',el:'eis',st:[['eis',6],['crit',2]],g:['el',[['eis',10]]]},
  schwaermer:{n:'Windschwärmer',c:'#8ff0d0',rar:2,fam:'ins',el:'wind',st:[['wind',6],['aspd',3]],g:['el',[['wind',10]]]},
  gluehw:{n:'Glühwürmchen',c:'#ffe45c',rar:2,fam:'ins',el:'licht',st:[['licht',6],['crit',2]],g:['el',[['licht',10]]]},
  nachtfalter:{n:'Nachtfalter',c:'#8a6ab8',rar:2,fam:'ins',el:'schatten',st:[['schatten',6],['crit',2]],g:['el',[['schatten',10]]]},
  kolibri:{n:'Kolibri',c:'#5cf0a0',rar:2,fam:'vog',el:'wind',st:[['crit',2],['aspd',3]],g:['fam',[['critDmg',10]]]},
  donnervogel:{n:'Donnervogel',c:'#ffd84a',rar:3,fam:'vog',el:'blitz',st:[['atk',4],['crit',3]],g:['el',[['blitz',8],['atk',3]]]},
  drache:{n:'Mini-Drache',c:'#ff7a4a',rar:3,fam:'fab',el:'feuer',st:[['atk',4],['crit',3]],g:['el',[['feuer',8],['atk',3]]]},
  quallenfee:{n:'Quallenfee',c:'#6ad0ff',rar:3,fam:'fab',el:'wasser',st:[['atk',4],['crit',3]],g:['el',[['wasser',8],['atk',3]]]},
  mooswichtel:{n:'Mooswichtel',c:'#8fcf5a',rar:3,fam:'fab',el:'erde',st:[['atk',4],['crit',3]],g:['el',[['erde',8],['atk',3]]]},
  schneegeist:{n:'Schneegeist',c:'#e6f6ff',rar:3,fam:'fab',el:'eis',st:[['atk',4],['crit',3]],g:['el',[['eis',8],['atk',3]]]},
  windgeist:{n:'Windgeist',c:'#b8ffe6',rar:3,fam:'fab',el:'wind',st:[['atk',4],['crit',3]],g:['el',[['wind',8],['atk',3]]]},
  lichtfee:{n:'Lichtfee',c:'#fff3b0',rar:3,fam:'fab',el:'licht',st:[['atk',4],['crit',3]],g:['el',[['licht',8],['atk',3]]]},
  'krähe':{n:'Schattenkrähe',c:'#3a3a4a',rar:3,fam:'vog',el:'schatten',st:[['atk',4],['crit',3]],g:['el',[['schatten',8],['atk',3]]]},
  fledermaus:{n:'Fledermaus',c:'#6b5a8a',rar:3,fam:'fab',el:'schatten',st:[['ls',3],['atk',4]],g:['',[['boss',12]]]},
  falke:{n:'Wappenfalke',c:'#ffd27a',rar:3,fam:'vog',el:'wind',st:[['atk',5],['tower',8]],g:['',[['boss',10]]]},
  phoenix:{n:'Phönixküken',c:'#ff5a2a',rar:4,fam:'vog',el:'feuer',st:[['atk',6],['feuer',8],['ls',2]],g:['el',[['critDmg',20]]],src:'Glücksmaschine'},
  eule:{n:'Sturmeule',c:'#9cf0b8',rar:4,fam:'vog',el:'wind',st:[['atk',6],['wind',8],['crit',2]],g:['fam',[['aspd',6]]],src:'Sprint-Shop'},
  sternfunke:{n:'Sternenfunke',c:'#ff5a8a',rar:5,fam:'fab',el:'blitz',st:[['atk',8],['critDmg',15],['blitz',10]],g:['el',[['atk',10]]],src:'Spezial-Event'}
};
const CSTN={atk:'ATK',hp:'HP',crit:'Krit',critDmg:'Krit-Schaden',boss:'Bossschaden',aspd:'Tempo',ls:'Lebensraub',tower:'Turmschaden',dodge:'Ausweichen',stun:'Betäubung',combo:'Kombo'};
const CFAM={ins:['\ud83e\udd8b','Insekten',[['aspd',6]]],vog:['\ud83e\udeb6','Vögel',[['critDmg',15]]],fab:['\u2728','Fabelwesen',[['atk',5],['hp',5]]]};
const cNum=v=>numDE(v,1);
function cTxt(L,m){m=m||1;return L.map(([k,v])=>(CSTN[k]||((ELEM[k]?ELEM[k].n:k)+'schaden'))+' +'+cNum(v*m)+' %').join(' · ');}
Object.keys(COMPS).forEach(k=>{COMPS[k].b=cTxt(COMPS[k].st);});
const COMP_BY=r=>Object.keys(COMPS).filter(k=>COMPS[k].rar===r&&!COMPS[k].src);
const FAEH=[
  ['kette','Kettenblitz','blitz','<img class="fai" src="img/ab_kette.webp" alt="">','Blitz springt zu 4 Zielen. +1 Ziel je Stufe.','AoE'],
  ['spatz','Donnerspatz','blitz','<img class="fai" src="img/ab_spatz.webp" alt="">','Trifft den stärksten Gegner und betäubt kurz.','Einzel'],
  ['meteor','Meteor','feuer','<img class="fai" src="img/ab_meteor.webp" alt="">','Einschlag in eine Gruppe. Setzt Gegner in Brand.','AoE'],
  ['ring','Flammenring','feuer','<img class="fai" src="img/ab_ring.webp" alt="">','Flammenkranz verbrennt Gegner mehrere Sekunden.','Nahbereich'],
  ['flut','Flutwelle','wasser','<img class="fai" src="img/ab_flut.webp" alt="">','Welle stößt Gegner zurück und verlangsamt.','AoE'],
  ['strahl','Wasserstrahl','wasser','<img class="fai" src="img/ab_strahl.webp" alt="">','Strahl durchschlägt Gegner in einer Linie.','Einzel'],
  ['nova','Frostnova','eis','<img class="fai" src="img/ab_nova.webp" alt="">','Frostfläche verlangsamt; ab Stufe 3 friert sie ein.','AoE'],
  ['zapfen','Frostzapfen','eis','<img class="fai" src="img/ab_zapfen.webp" alt="">','Eiszapfen trifft und verlangsamt stark.','Einzel'],
  ['hagel','Steinhagel','erde','<img class="fai" src="img/ab_hagel.webp" alt="">','Felsen treffen 5 Ziele. +1 Ziel je Stufe.','AoE'],
  ['stoss','Erdstoß','erde','<img class="fai" src="img/ab_stoss.webp" alt="">','Felsspitzen treffen in einer Linie und betäuben.','AoE'],
  ['klinge','Wirbelklinge','wind','<img class="fai" src="img/ab_klinge.webp" alt="">','2 Wirbelklingen. +1 auf Stufe 3 und 5.','Nahbereich'],
  ['pfeil','Windpfeil','wind','<img class="fai" src="img/ab_pfeil.webp" alt="">','Pfeil trifft den stärksten Gegner und Ziele dahinter.','Einzel'],
  ['sonne','Sonnenstrahl','licht','<img class="fai" src="img/ab_sonne.webp" alt="">','Lichtsäule trifft mehrfach und verlangsamt.','AoE'],
  ['lanze','Lichtlanze','licht','<img class="fai" src="img/ab_lanze.webp" alt="">','Markiert den stärksten Gegner: +20 % Schaden.','Einzel'],
  ['schwarm','Schattenschwarm','schatten','<img class="fai" src="img/ab_schwarm.webp" alt="">','6 Ziele (+1 je Stufe) schwächen: +20 % Schaden.','AoE'],
  ['dolch','Schattendolch','schatten','<img class="fai" src="img/ab_dolch.webp" alt="">','50 % Krit-Chance. Krits: 2,5-facher Schaden.','Einzel']
];
const QUAL=[['Selten','#4aa8ff',1,10],['Episch','#b47dff',1.4,30],['Mythisch','#ff5a5a',1.9,100]];
const COMBOS=[['Gewitterfront','kette','spatz','+25 % Schaden beider'],['Glutsturm','meteor','ring','+25 % Schaden beider'],['Sturmflut','flut','strahl','+25 % Schaden beider'],['Gletscher','nova','zapfen','+25 % Schaden beider'],['Bergsturz','hagel','stoss','+25 % Schaden beider'],['Orkan','klinge','pfeil','+25 % Schaden beider'],['Morgenröte','sonne','lanze','+25 % Schaden beider'],['Finsternis','schwarm','dolch','+25 % Schaden beider']];
const faOf=k=>FAEH.find(f=>f[0]===k);
// Qualitäts- und Sterne-Effekte der Fähigkeiten (wirken im 3D-Kampf)
const FA_STD=[0,.10,.10,.20,.20,.35];
const FA_2={blitz:'lädt den Superangriff bei jeder Auslösung um 3 % auf',feuer:'lädt den Superangriff bei jeder Auslösung um 3 % auf',wind:'lädt den Superangriff bei jeder Auslösung um 3 % auf',wasser:'schwächt Gegner im Umkreis bei jeder Auslösung: +20 % Schaden für 2,5 s',licht:'schwächt Gegner im Umkreis bei jeder Auslösung: +20 % Schaden für 2,5 s',schatten:'schwächt Gegner im Umkreis bei jeder Auslösung: +20 % Schaden für 2,5 s',eis:'verlangsamt Gegner im Umkreis bei jeder Auslösung um 25 %',erde:'verlangsamt Gegner im Umkreis bei jeder Auslösung um 25 %'};
function faQEff(k){const n=faOf(k)[1];return [['Selten','Im Kampf '+n+' freischalten'],['Episch','Echo: 15 % Chance, dass '+n+' sofort ein zweites Mal auslöst'],['Mythisch','Erweckt: startet im Kampf direkt auf Stufe 2 · Echo-Chance 30 %']];}
function faSEff(k){const fd=faOf(k),n=fd[1],E=ELEM[fd[2]].n;return [[1,n+'-Schaden +10 %',0],[2,n+' '+FA_2[fd[2]],1],[3,n+'-Schaden +10 %',0],[4,'Abklingzeit von '+n+' −15 %',1],[5,n+'-Schaden +15 % · alle '+E+'-Fähigkeiten +10 %',1]];}
const FA_LV=[[0,70,25,5],[40,68,26,6],[100,66,27,7],[200,64,28,8],[350,62,29,9],[550,60,30,10],[800,58,31,11],[1100,56,32,12],[1500,54,33,13],[2000,52,34,14],[2700,48,36,16],[3600,46,37,17],[4800,44,38,18],[6300,42,39,19],[8200,40,40,20],[10500,38,41,21],[13500,36,42,22],[17500,34,43,23],[23000,32,44,24],[30000,30,45,25]];
const faLv=()=>{let i=0;FA_LV.forEach((l,j)=>{if(S.pz.fa>=l[0])i=j;});return i;};
const faOdds=()=>FA_LV[faLv()];
function faRollQ(){const o=faOdds(),r=Math.random()*100;return r<o[3]?2:r<o[3]+o[2]?1:0;}
function faLvHtml(){const i=faLv(),o=FA_LV[i],nx=FA_LV[i+1];return `<div class="card stack" style="margin-bottom:8px"><div class="row"><b class="grow">Ziehungslevel ${i+1}/${FA_LV.length} <span class="sm" style="color:var(--leaf)">+${i} % Fähigkeiten-Schaden</span></b><span class="sm num">\ud83d\udd35 ${o[1]} % · \ud83d\udfe3 ${o[2]} % · \ud83d\udd34 ${o[3]} %</span></div>${nx?`<div class="bar gold"><i style="width:${(S.pz.fa-o[0])/(nx[0]-o[0])*100}%"></i></div><span class="sm muted num">${S.pz.fa}/${nx[0]} Ziehungen bis Level ${i+2} (dann \ud83d\udd34 ${nx[3]} %)</span>`:'<span class="sm muted">Maximales Level erreicht</span>'}</div>`;}
const DUOS=[['schimpanse','otter','Gewitterregen','Blitze und 30 % Heilung'],['luchs','hase','Feuersturm','Feuerregen mit Windstößen'],['pinguin','erdmann','Gletscherbruch','Alle Gegner kurz eingefroren'],['otter','pinguin','Eisflut','Flutwelle, die Gegner verlangsamt'],['erdmann','luchs','Vulkan','Glühende Felsen auf alle Gegner'],['hase','schimpanse','Donnersturm','Sturm mit Kettenblitzen']];
const duoOf=()=>DUOS.find(d=>d[0]===S.main&&S.owned[d[1]]&&S.sup.includes(d[1]));
const duoTalk={
  schimpanse:['Was, wenn der Donner mich übertönt?','Dann klopfe ich mit dem Schnabel den Takt.'],
  luchs:['Letztes Mal hast du mir den Schweif angesengt.','Diesmal lauf ich voraus und puste die Funken weg.'],
  pinguin:['Auf dem Eis sehe ich nicht, wo es dünn wird.','Ich hör das Knacken. Halt meine Pfote.'],
  otter:['Kommst du mit ins tiefe Wasser?','Nur wenn du mich beim Tauchen nicht wieder kitzelst.'],
  erdmann:['Ich hab dir einen warmen Stein aufgehoben.','Der passt genau unter meine kalten Pfoten!'],
  hase:['Du springst beim Donner immer so hoch!','Ich übe. Irgendwann lande ich vor dir.']
};
function storyDuo(){
  const d=duoOf();
  if(!d)return null;
  return {key:d[0],name:d[2],partner:HEROES[d[1]].m3,portraits:d.slice(0,2).map(k=>heroArt(k))};
}
function bondCard(){
  const d=DUOS.find(x=>x[0]===S.main);
  if(!d)return '';
  const [a,b,name,action]=d,active=!!duoOf();
  return `<div class="card bondCard"><b>${name} · ${active?'Duo aktiv':HEROES[b].n+' als Partner'}</b>
    <div><img src="${heroArt(a)}" alt="${HEROES[a].n}"><img src="${heroArt(b)}" alt="${HEROES[b].n}">
    <span>${active?action+' · +50 % direkter Superangriff-Schaden in der Story':S.owned[b]?'Wähle '+HEROES[b].n+' als Unterstützer für die gemeinsamen Superangriff.':'Sammle '+HEROES[b].n+' für die gemeinsamen Superangriff.'}</span></div>
    ${active?'<small>Im Dorf erzählen die beiden ihre Geschichte.</small>':''}</div>`;
}

const RAR=[{n:'Gewöhnlich',c:'#9aa5a1'},{n:'Ungewöhnlich',c:'#5ccf6c'},{n:'Selten',c:'#4aa8ff'},{n:'Episch',c:'#b47dff'},{n:'Legendär',c:'#ff9d3a'},{n:'Mythisch',c:'#ff5a5a'}];
const SLOTS=[['Helm','<img class="gi" src="img/i_helm.webp" alt="">'],['Brust','<img class="gi" src="img/i_armor.webp" alt="">'],['Handschuhe','<img class="gi" src="img/i_glove.webp" alt="">'],['Hose','<img class="gi" src="img/i_pants.webp" alt="">'],['Schuhe','<img class="gi" src="img/i_boot.webp" alt="">'],['Gürtel','<img class="gi" src="img/i_belt.webp" alt="">'],['Amulett','<img class="gi" src="img/i_amulet.webp" alt="">'],['Ring','<img class="gi" src="img/i_ring.webp" alt="">']];
const BONI=['Krit +3 %','Kombo +2 %','Bossschaden +5 %','Blitzschaden +6 %','Ausweichen +2 %','Lebensraub +2 %','Angriffstempo +3 %','Betäubung +2 %'];
const GEMS=[['Rubin','ATK','#ff4d5e'],['Saphir','HP','#3d7bff'],['Smaragd','Krit-Chance','#2fd17a'],['Topas','Krit-Schaden','#ffb02e'],['Onyx','Bossschaden','#5b5f73'],['Mondstein','Kombo','#d9e6ff'],['Perle','Begleiter-Werte','#f6eef0'],['Achat','Gebäudeschaden','#c86b3c']];

// Musterwerte aus v136 bleiben für lokale Tests verfügbar.
const S={
  name:'Spieler',renames:0,starterReady:false,bpChoices:0,quickUsed:0,patrolMinutes:0,sagaCount:0,sagaDay:0,
  starter:'schimpanse', main:'schimpanse', owned:{schimpanse:1,erdmann:1,pinguin:1}, sup:[null,null,null],
  gold:18450, dia:1260, sta:45, staMax:70, lv:12, ch:1, lvl:1, sp:34, ticketsH:3, ticketsB:2, hammers:12, marks:23, pity:57, eventPity:12,
  train:{atk:18,hp:15,def:9,spd:6}, skills:{chain:3,one:2,ult:1,pas:2},
  gear:SLOTS.map((s,i)=>({rar:[1,2,1,1,2,0,1,1][i],lvl:[24,12,10,11,9,6,8,7][i],reforgeCount:0,bon:[pick(BONI)],gems:i===1?[{n:'Saphir',lv:1}]:[]})),
  weapon:{n:'Blitzstab',rar:2,lvl:12,reforgeCount:0,bon:['Blitzschaden +10 %','Krit +3 %'],gems:[{n:'Rubin',lv:2},null]},
  gems:{Rubin:5,Saphir:3,Smaragd:4,Topas:1,Onyx:2,Mondstein:3,Perle:1,Achat:2}, gemLv:{Rubin:2,Saphir:1,Smaragd:1,Topas:1,Onyx:1,Mondstein:1,Perle:1,Achat:1},
  offline:Date.now()-(2*3600+14*60)*1000, dailies:[['Story-Level schaffen',1,1],['3× Schmieden',3,3],['Mine: 10 Felder graben',10,10],['Arena: 2 Kämpfe',0,2],['Gildenspende',0,1],['Schnell-Patrouille',1,1],['Weltboss angreifen',0,1],['Rüstung 3× aufwerten',0,3],['Dungeon: 2 Kämpfe',0,2]], pev:{day:3,tickets:6,draws:31,coins:210,pity:31,hammerShards:0,forgeFrame:false,tab:'zieh',claimed:{},tasks:[['Login heute',1,1,1],['3× Schmieden',3,3,1],['Rüstung 5× aufwerten',2,5,1],['50 Ausdauer verbrauchen',50,50,1]],last:'',bought:{}}, weekly:[['5 Tage alle Tagesaufgaben abholen',3,5,'\ud83d\udc8e 100'],['30 Story-Level betreten',22,30,'\ud83d\udc8e 50 · Spitzhacken ×20'],['15× Weltboss angreifen',9,15,'\ud83d\udc8e 50 · Elementkerne ×10'],['20 Arena-Kämpfe',12,20,'\ud83d\udc8e 50 · Ruhmesmünzen ×100'],['100 Mine-Felder graben',100,100,'\ud83d\udc8e 50 · Schmiedesteine ×20'],['20 Züge im Heldenevent',23,20,'\ud83d\udc8e 50 · Helden-Ticket ×2']], wkClaimed:{}, ftue:{c:{},cl:{}}, dshop:{}, glDia:0, glPh:0, glCloud:false, glReceipt:null, dcm:{}, lvChests:{}, spirit:{}, staBuys:0, sprintGoal:null, rangCat:'kk', rangTop:'list', serverFeed:[{id:'a1',who:'MaxPower',tx:'hat als 1. Spieler 200 m tief gegraben',v:20},{id:'a2',who:'Lina',tx:'hat als 2. Spieler 200 m tief gegraben',v:10},{id:'a5',who:'Lina',tx:'hat im Heldenevent den mythischen \ud83e\udd8d Gorilla gezogen! Geschenk für den Server',v:10,drop:1},{id:'a3',who:'MaxPower',tx:'hat als 1. Spieler Spielerlevel 30 erreicht',v:20},{id:'a6',who:'Tiki',tx:'hat in der Glücksmaschine die \u2601\ufe0f Gewitterwolke gewonnen! Geschenk für den Server',v:10,drop:1},{id:'a4',who:'Koko',tx:'hat als 1. Spieler Kapitel 10 geschafft',v:20}],
  dailyClaimed:{}, achClaimed:{}, tab:'home', freePack:false, donated:false, bossTries:2,
  fa:{klinge:{q:0,st:1,fr:120},meteor:{q:2,st:3,fr:900},kette:{q:1,st:2,fr:260},zapfen:{q:0,st:0,fr:40},ring:{q:1,st:0,fr:80}}, faT:35,
  stones:60, stash:[{slot:0,rar:2,bon:['Krit +3 %','Bossschaden +5 %']},{slot:6,rar:3,bon:['Blitzschaden +6 %','Kombo +2 %']}], rerolls:{}, adFree:false, priv:false, bag:{truheG:2,truheJ:1,bombs:0}, gear2:{wing:{lv:3,st:1},veh:{lv:2,st:0}}, sprintC:12, sprintTab:'rang', sprintBought:{},
  guild:{boss:{el:'feuer',lv:4,dealt:0.58,tries:2,my:0,claimed:{},log:[['Lina',4.1e6],['MaxPower',6.8e6],['Koko',3.2e6],['Zara',1.9e6],['Tiki',1.1e6]]},gt:{c:[[6120,10000],[38,60],[1240,2000],[18,30],[146,200]],cl:{},d:{}},lv:5,xp:9800,coins:840,don:{g:false,d:false},gifts:3,shopDay:0,shopBought:{},shopLog:[],tech:{krallen:2,fell:1,beute:1,dorf:0}},discord:false,
  pz:{fa:120,held:17,begl:9,waffe:4,hP:17,bP:9,wP:4}, wheel:{free:true,ads:3}, code:{used:{}}, invite:{n:2,claimed:{}}, linked:{g:false,a:false}, book:{claimed:{}}, gHelp:[['Lina','Wassermühle Stufe 3',2,5],['Koko','Rathaus Stufe 4',4,5],['Tiki','Lehmofen Stufe 2',0,5]], newsSeen:false,
  dun:{gold:[5,3],dia:[3,3],stein:[4,3],kern:[2,3],juwel:[2,3]}, tower:{floor:12,best:12}, kerne:40,
  statues:{blitz:2,feuer:1,wasser:1,erde:0,eis:0,wind:0,licht:0,schatten:0}, mastery:{blitz:3,feuer:0,wasser:1,erde:0,eis:0,wind:0,licht:0,schatten:0},
  storyKills:0, forgedItems:0,
  arenaStreak:0, arenaRecord:0, forestFriend:null, fullHome:true, homeLayoutSet:false, calendarDay:0, calendarWeek:0, pxp:340, login:{day:3,claimed:{1:1,2:1}}, season:{lv:7,xp:40,prem:false,claimed:{}}, fund:{bought:false,claimed:{}}, achClaimed2:{}, tut:0,
  arena:{pts:1240,ruhm:180,fights:5,done:0,chest:false,tab:'kampf',opps:null,log:[],bought:{},bestPts:0,leagueClaims:{}},
  wb:{tries:3,best:0,honored:false,ehre:0,likes:0},
  ev:{day:2,tickets:9,draws:23,coins:140,pity:23,stage:0,feat:'gorilla',tab:'zieh',claimed:{},tasks:[['Login heute',1,1,1],['5 Story-Level betreten',3,5,1],['100 Ausdauer verbrauchen',60,100,1],['3× Weltboss angreifen',1,3,1],['10× Schmieden',10,10,1],['2 Arena-Kämpfe',0,2,1],['Alle 6 Aufgaben erledigt',2,6,1]],last:'',bought:{}},
  passes:{monat:false,claimedM:false,claimedP:false,claimedW:false},
  vil:{coins:320,lv:2,plots:[{b:'banane',lv:2,w:'schimpanse',t:Date.now()-40*60000},{b:'muehle',lv:1,w:null,t:Date.now()-25*60000},{b:'lager',lv:1},{b:null},{b:null},{b:null},{b:'rathaus',lv:2},{b:null},{b:null}],tab:'dorf'}, asub:'ruest', usub:'mine', lastPull:'', extra:{wing:'Blätterflügel',cost:'Standard',veh:'Fliegender Teppich',frame:'Goldranke'},
  comp:['gluehw',null,null], compOwn:{gluehw:2,fliege:1,libelle:1}, essenz:240,
  mine:{depth:86,picks:31,bombs:3,drills:2,grid:null,mode:null}, crystals:140, erz:35,
  tw:{l:[0,0,0],r:[0,0,0],j:0},
  kerker:{cells:[{n:'Koko',kk:12400},{n:'Tiki',kk:15100},null,null,null],coins:420,last:Date.now()},
  friends:[['Lina',1,0],['MaxPower',1,0],['Koko',0,0],['Tiki',0,0],['Rumo',0,0],['Pip',0,0],['Zara',1,0],['Bo',0,0]], giftsSent:0, giftsRecv:12, giftsClaimed:0
};
// Nur vor der ersten Wahl aufrufen. Geladene Profile bleiben unangetastet.
function newPlayer(){
  Object.assign(S,{
    name:'Abenteurer',lv:1,pxp:0,sta:70,gold:500,dia:0,sp:0,offline:Date.now(),
    ticketsH:1,ticketsB:0,hammers:3,marks:0,pity:0,glDia:0,glPh:0,glCloud:false,glReceipt:null,eventPity:0,faT:0,stones:0,
    owned:{schimpanse:1},comp:[null,null,null],compOwn:{},essenz:0,stash:[],
    bag:{truheG:0,truheJ:0,bombs:0},train:{atk:0,hp:0,def:0,spd:0},
    gear:SLOTS.map(()=>({rar:1,lvl:6,reforgeCount:0,bon:[],gems:[]})),
    weapon:{n:'Blitzstab',rar:1,lvl:10,reforgeCount:0,bon:['Blitzschaden +10 %'],gems:[]},
    extra:{wing:'',cost:'Standard',veh:'',frame:''},gear2:{wing:{lv:1,st:0},veh:{lv:1,st:0}},
    tower:{floor:1,best:0},kerne:0,crystals:0,erz:0,
    login:{day:1,claimed:{}},season:{lv:1,xp:0,prem:false,claimed:{}},giftsRecv:0
  });
  for(const obj of [S.pz,S.statues,S.mastery,S.gems,S.guild.tech])
    for(const k of Object.keys(obj))obj[k]=0;
  S.gemLv.Rubin=1;
  S.guild.gt.c.forEach(t=>t[0]=0);S.guild.gt.cl={};S.guild.gt.d={};S.guild.don={};
  S.guild.coins=S.invite.n=S.mine.depth=S.mine.bombs=S.mine.drills=0;
  S.kerker={cells:[null,null,null],coins:0,last:Date.now(),productionV:1,carry:0};
  S.arena.pts=S.arena.ruhm=0;
  S.vil.lv=1;S.vil.coins=0;
  S.vil.plots=S.vil.plots.map(p=>({b:p.b==='rathaus'?'rathaus':null,lv:1}));
  for(const task of [...S.dailies,...S.weekly])task[1]=0;
  for(const ev of [S.ev,S.pev]){
    Object.assign(ev,{day:1,tickets:0,draws:0,coins:0,pity:0,stage:0});
    ev.tasks.forEach((t,i)=>t[1]=i===0?1:0);
  }
}
const heroOf=()=>HEROES[S.main];
const elOf=()=>ELEM[heroOf().el];
// Training entfernt: die Grundwerte wachsen jetzt automatisch mit dem Spielerlevel (Stand Lv 12 ≈ alte Trainingswerte)
function trainEq(){const L=S.lv||1;return {atk:L*1.5,hp:L*1.25,def:L*.75,spd:L*.5};}
function stats(gear=S.gear,weapon=S.weapon){
  const t=trainEq(), gearAtk=gear.reduce((a,g)=>a+(g.rar+1)*g.lvl*1.6,0)+ (weapon.rar+1)*weapon.lvl*3;
  const gearHp=gear.reduce((a,g)=>a+(g.rar+1)*g.lvl*9,0);
  let atk=22+t.atk*1.6+gearAtk*0.12+(S.gemLv.Rubin||1)*2, hp=200+t.hp*12+gearHp*0.1+(S.gemLv.Saphir||1)*15;
  [...gear.flatMap(g=>g.gems||[]),...(weapon.gems||[])].forEach(x=>{if(!x)return;if(x.n==='Rubin')atk+=x.lv*4;else if(x.n==='Saphir')hp+=x.lv*30;else atk+=x.lv*1.5;});
  const supPct=[.10,.08,.06]; S.sup.forEach((k,i)=>{if(k){atk*=1+supPct[i]*0.5;hp*=1+supPct[i]*0.5;}});
  {const ca=compAgg();atk*=1+(ca.atk||0)/100;hp*=1+(ca.hp||0)/100;}
  const el0=HEROES[S.main].el,stAll=Object.values(S.statues).reduce((a,b)=>a+b,0)*0.01+(S.statues[el0]||0)*0.02;atk*=1+stAll+(S.mastery[el0]||0)*0.015;hp*=1+stAll;atk*=1+S.lv*0.01;hp*=1+S.lv*0.01;if(S.extra.wing)atk*=1+S.gear2.wing.lv*0.03;if(S.extra.veh)hp*=1+S.gear2.veh.lv*0.02;atk*=1+S.guild.tech.krallen*0.01;hp*=1+S.guild.tech.fell*0.01;
  atk*=1+S.tw.l[0]*0.01; hp*=1+S.tw.l[1]*0.01;
  {const ms=S.owned[S.main]||1,tot=Object.values(S.owned).reduce((a,b)=>a+b,0);atk*=1+0.04*(ms-1);hp*=(1+0.04*(ms-1))*(1+0.003*tot);}
  const kk=Math.round(atk*95+hp*6+t.def*40+t.spd*60+Object.keys(S.owned).length*400+bpKK());
  return {atk,hp,kk,spd:1/(0.85-Math.min(t.spd,30)*0.012)};
}

/* ---------- Zeichnen: Tiere ---------- */
// Heldenbilder aus dem 3D-Spiel (gerendert); bis sie geladen sind, wird die alte Zeichnung benutzt
const HIMG={};
// Die Form folgt den vorhandenen Sternen, auch bei älteren Spielständen.
const ranks=[0,3,5,10,15],rankNames=['Gefährte','Pfadfinder','Wächter','Hüter','Legende'];
function formRank(k){return ranks.filter(n=>n<=(S.owned[k]||0)).length-1;}
function heroArt(k,rank=formRank(k)){
  const model=HEROES[k]?.m3||'schimpanse';
  const prefix=rank?'form'+Math.min(2,rank):'h';
  return 'img/'+prefix+'_'+model+'.webp';
}
const heroTales={
  schimpanse:['Beim ersten Donner hab ich mich versteckt. Heute klopfe ich zurück.','Zähl mit! Eins, zwei … Blitz!','Mein Umhang knistert. Gleich kracht’s!'],
  panda:['Ich hüte die letzte Glut aus unserem Dorf. Ein Funke reicht für ein ganzes Lagerfeuer.','Kalte Pfoten? Komm näher!','Meine Glut ist heute besonders hell.'],
  ente:['Als der Fluss über die Ufer trat, war ich die kleinste Fähre der Welt.','Quak! Wer kommt mit ans andere Ufer?','Ich hab uns einen Weg durch die Wellen gesucht.']
};
const greetings={
  erdmann:'Von hier oben sehe ich bis zum Tor!',pinguin:'Rutschen wir um die Wette?',hase:'Ich höre Schritte hinter dem Hügel.',lamm:'In meiner Wolle steckt noch ein Stern.',
  waschbaer:'Die Karte? Gut versteckt. Zu gut.',mandrill:'Der Donner hält den Takt!',luchs:'Die Glut verrät uns ihre Spur.',otter:'Mein Glücksstein ist wieder da!',
  wildschwein:'Ich schieb den Felsen weg!',polarfuchs:'Frischer Schnee. Wir sind die Ersten.',fennek:'Der Wind erzählt von dir.',hirsch:'Folg dem Licht zwischen den Ästen.',
  wolf:'Heute Nacht halte ich Wache.',gorilla:'Komm auf meine Schulter!',loewe:'Hörst du mein Herz brüllen?',krokodil:'Ich zeig dir die flachen Stellen.',
  nashorn:'Hinter mir bist du sicher.',eisbaer:'Der erste Schnee gehört dir.',drache:'Siehst du die Welt von hier oben?',tiger:'Die Sonne wärmt meine Streifen.',werwolf:'Der Mond kennt unseren Weg.'
};
function formPanel(k){
  const h=HEROES[k],rank=formRank(k),next=ranks[rank+1],tale=heroTales[h.m3];
  return `<div class="formPanel"><b>${rankNames[rank]} · ${S.owned[k]} ★</b>
    <div>„${tale?.[0]||greetings[h.m3]||'Wir halten zusammen.'}“</div>
    ${next?`<small>Ab ${next} ★ · ${rankNames[rank+1]} · ${rank<2?'Neues Outfit und Zeichen':'Neues Kampfzeichen'}</small>`:'<small>Höchste Form erreicht</small>'}</div>`;
}
const portraitWatch=new WeakMap();
function heroImg(key){
  const path=HEROES[key]?heroArt(key):'img/h_'+key+'.webp';
  if(!HIMG[path]){
    const img=HIMG[path]=new Image();
    img.decoding='async';
    img.src=path;
  }
  const img=HIMG[path];
  return img.complete&&img.naturalWidth?img:null;
}
// Spätes Laden darf weder die Seite neu aufbauen noch eine neue Auswahl überschreiben.
function watchPortrait(cv,key,draw){
  const path=HEROES[key]?heroArt(key):'img/h_'+key+'.webp';
  const img=HIMG[path];
  if(!img||img.complete){portraitWatch.delete(cv);return;}
  const token={};
  portraitWatch.set(cv,token);
  img.addEventListener('load',()=>{
    if(cv.isConnected&&portraitWatch.get(cv)===token)draw();
  },{once:true});
}
function drawHero(ctx,key,x,y,s,t,opt){
  opt=opt||{};{const IM=heroImg(key);if(IM&&!opt.proc){const k=s/30,bob=Math.sin(t*3)*1.2*s/30,S2=s*2.6,sq=opt.hit?.92:1;
    ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(0,30*k,16*k,5*k,0,0,7);ctx.fill();
    ctx.translate(0,bob);if(opt.flip)ctx.scale(-1,1);if(opt.walk)ctx.rotate(Math.sin(t*10)*.06);ctx.scale(1,sq);ctx.drawImage(IM,-S2/2,30*k-S2*.985,S2,S2);ctx.restore();return;}}
  const h=HEROES[key]||HEROES.schimpanse; const el=ELEM[h.el];
  const walk=opt.walk?Math.sin(t*10)*0.5:0, bob=Math.sin(t*3)*1.2*s/30;
  ctx.save(); ctx.translate(x,y+bob); if(opt.flip) ctx.scale(-1,1); const k=s/30; ctx.scale(k,k);
  ctx.fillStyle='rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0,30-bob/k,16,5,0,0,7); ctx.fill();
  const dark=shade(h.fur,-25);
  // Beine
  ctx.fillStyle=dark; [ -1,1 ].forEach((d,i)=>{ctx.save();ctx.translate(d*6,14);ctx.rotate((i?walk:-walk));rr(ctx,-3.5,0,7,15,3.5);ctx.fill();ctx.restore();});
  // Schwanz
  if(!['pinguin','adler','robbe','nilpferd'].includes(key)){ctx.strokeStyle=h.fur;ctx.lineWidth=key==='otter'?6:3.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-8,14);ctx.quadraticCurveTo(-22,12+Math.sin(t*4)*3,-20,-2);ctx.stroke();}
  // Körper
  ctx.fillStyle=h.fur; ctx.beginPath(); ctx.ellipse(0,6,12,13,0,0,7); ctx.fill();
  ctx.fillStyle=h.face; ctx.beginPath(); ctx.ellipse(1,9,7,8,0,0,7); ctx.fill();
  // Arm + Waffe
  if(!opt.noWeapon){ctx.save();ctx.translate(9,4);ctx.rotate(-0.5+Math.sin(t*2)*0.08+(opt.cast||0));
    ctx.strokeStyle='#7a4d22';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(0,-22);ctx.stroke();
    const gl=ctx.createRadialGradient(0,-24,0,0,-24,9);gl.addColorStop(0,'#fff');gl.addColorStop(.35,el.c);gl.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gl;ctx.beginPath();ctx.arc(0,-24,9+Math.sin(t*8),0,7);ctx.fill();
    ctx.fillStyle=h.fur;ctx.beginPath();ctx.ellipse(0,2,4,6,0,0,7);ctx.fill();ctx.restore();}
  ctx.fillStyle=h.fur; ctx.beginPath(); ctx.ellipse(-10,6,3.5,7,0.4,0,7); ctx.fill();
  // Kopf
  ctx.save(); ctx.translate(0,-14);
  const ear=h.ear; ctx.fillStyle=h.fur;
  if(ear==='round'){circ(ctx,-11,0,5);circ(ctx,11,0,5);ctx.fillStyle=h.face;circ(ctx,-11,0,2.6);circ(ctx,11,0,2.6);}
  if(ear==='tuft'){ctx.beginPath();ctx.moveTo(-10,-4);ctx.lineTo(-7,-17);ctx.lineTo(-2,-8);ctx.fill();ctx.beginPath();ctx.moveTo(10,-4);ctx.lineTo(7,-17);ctx.lineTo(2,-8);ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,-17);ctx.lineTo(-7,-21);ctx.moveTo(7,-17);ctx.lineTo(7,-21);ctx.stroke();}
  if(ear==='small'){circ(ctx,-9,-6,3.2);circ(ctx,9,-6,3.2);}
  if(ear==='long'){ctx.save();ctx.rotate(-.15);rr(ctx,-8,-24,6,18,3);ctx.fill();ctx.restore();ctx.save();ctx.rotate(.15);rr(ctx,2,-24,6,18,3);ctx.fill();ctx.restore();}
  if(h.fx==='mane'){ctx.fillStyle=shade(h.fur,-35);for(let a=0;a<12;a++){circ(ctx,Math.cos(a*.52)*12,Math.sin(a*.52)*12+1,5.5);}}
  if(h.fx==='wool'){ctx.fillStyle='#fffaf0';for(let a=0;a<9;a++){circ(ctx,Math.cos(a*.7-2.6)*10,Math.sin(a*.7-2.6)*9-2,4.5);}}
  if(h.fx==='antler'){ctx.strokeStyle='#7a5530';ctx.lineWidth=2;ctx.lineCap='round';[-1,1].forEach(d=>{ctx.beginPath();ctx.moveTo(d*5,-8);ctx.lineTo(d*9,-20);ctx.moveTo(d*7,-14);ctx.lineTo(d*13,-17);ctx.moveTo(d*8,-18);ctx.lineTo(d*5,-23);ctx.stroke();});}
  ctx.fillStyle=h.fur; circ(ctx,0,0,11);
  if(h.fx==='unihorn'){const g2=ctx.createLinearGradient(0,-24,0,-8);g2.addColorStop(0,'#fff6b0');g2.addColorStop(1,'#ffc93a');ctx.fillStyle=g2;ctx.beginPath();ctx.moveTo(-2.5,-9);ctx.lineTo(2.5,-9);ctx.lineTo(0,-25);ctx.fill();}
  if(h.fx==='stripes'){ctx.strokeStyle='#2a1a10';ctx.lineWidth=1.6;[[-7,-8,-4,-3],[7,-8,4,-3],[0,-11,0,-6],[-10,0,-6,1],[10,0,6,1]].forEach(l=>{ctx.beginPath();ctx.moveTo(l[0],l[1]);ctx.lineTo(l[2],l[3]);ctx.stroke();});}
  ctx.fillStyle=h.face; ctx.beginPath(); ctx.ellipse(0,3,8,7,0,0,7); ctx.fill();
  if(h.fx==='snout'){ctx.fillStyle=shade(h.face,-12);ctx.beginPath();ctx.ellipse(0,6,9,5.5,0,0,7);ctx.fill();ctx.fillStyle='#5a3a4a';circ(ctx,-3,5,1.2);circ(ctx,3,5,1.2);}
  if(h.fx==='mask'){ctx.fillStyle='#2b2b33';ctx.beginPath();ctx.ellipse(0,-2,10,3.6,0,0,7);ctx.fill();}
  if(key==='pinguin'||h.fx==='beak'){ctx.fillStyle='#ffb02e';ctx.beginPath();ctx.moveTo(-3.5,2);ctx.lineTo(3.5,2);ctx.quadraticCurveTo(3,8,0,9);ctx.fill();}
  else if(h.fx==='snout'){}
  else {ctx.fillStyle='#2a1a10';ctx.beginPath();ctx.ellipse(0,4,2.4,1.6,0,0,7);ctx.fill();}
  ctx.fillStyle='#fff'; circ(ctx,-4,-2,2.8); circ(ctx,4,-2,2.8); ctx.fillStyle='#111'; circ(ctx,-3.6,-1.6,1.6); circ(ctx,4.4,-1.6,1.6);
  if(h.fx==='horn'){ctx.fillStyle='#e8e2d4';ctx.beginPath();ctx.moveTo(-2.5,4);ctx.lineTo(2.5,4);ctx.lineTo(0,-6);ctx.fill();}
  if(h.fx==='tusk'){ctx.fillStyle='#fffbe8';ctx.beginPath();ctx.moveTo(-4,6);ctx.lineTo(-6,2);ctx.lineTo(-3,6);ctx.fill();ctx.beginPath();ctx.moveTo(4,6);ctx.lineTo(6,2);ctx.lineTo(3,6);ctx.fill();}
  if(h.fx==='teeth'){ctx.fillStyle='#fff';ctx.fillRect(-1.6,6,1.5,2.6);ctx.fillRect(0.2,6,1.5,2.6);}
  if(key==='otter'||key==='luchs'||key==='tiger'||h.fx==='whisk'){ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(3,5);ctx.lineTo(10,4);ctx.moveTo(3,6);ctx.lineTo(10,7);ctx.moveTo(-3,5);ctx.lineTo(-10,4);ctx.moveTo(-3,6);ctx.lineTo(-10,7);ctx.stroke();}
  ctx.restore();
  if(opt.hit){ctx.globalAlpha=.5;ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(0,0,16,30,0,0,7);ctx.fill();}
  ctx.restore();
}
function drawComp(c,k,x,y,s,t,i){const d=COMPS[k];c.save();c.translate(x,y);c.scale(s/10,s/10);
  const fl=Math.sin(t*22+i)*0.6;c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.ellipse(-6,-4,6,3+fl,-.6,0,7);c.fill();c.beginPath();c.ellipse(6,-4,6,3+fl,.6,0,7);c.fill();
  if(k==='drache'){c.fillStyle=d.c;c.beginPath();c.moveTo(-4,-8);c.lineTo(-2,-13);c.lineTo(0,-8);c.lineTo(2,-13);c.lineTo(4,-8);c.fill();}
  const g=c.createRadialGradient(-2,-2,1,0,0,8);g.addColorStop(0,'#fff');g.addColorStop(.35,d.c);g.addColorStop(1,shade(d.c,-60));c.fillStyle=g;circ(c,0,0,6.5);
  if(k==='gluehw'){c.globalAlpha=.35+Math.sin(t*6+i)*.2;c.fillStyle=d.c;circ(c,0,3,10);c.globalAlpha=1;}
  c.fillStyle='#fff';circ(c,-2.2,-1,1.8);circ(c,2.2,-1,1.8);c.fillStyle='#111';circ(c,-2,-.8,1);circ(c,2.4,-.8,1);c.restore();}
function drawComps(c,pos,t){S.comp.forEach((k,i)=>{if(!k)return;const ox=[-24,24,0][i],oy=[0,0,-16][i];drawComp(c,k,pos.x+ox+Math.cos(t*1.5+i*2)*4,pos.y-48+oy+Math.sin(t*3+i)*4,9,t,i);});}
const CIMG={gluehw:1,fliege:1,marien:1,biene:1,falter:1,glutmotte:1,frostfalter:1,nachtfalter:1,schwaermer:1,libelle:1,funkenkaefer:1,mooskaefer:1,kolibri:1,falke:1,eule:1,donnervogel:1,phoenix:1,fledermaus:1,drache:1,sternfunke:1,mooswichtel:1,windgeist:1,lichtfee:1,quallenfee:1,schneegeist:1,'krähe':'kraehe'},CIMC={};
function compPortrait(cv,k){if(CIMG[k]){const c=cv.getContext('2d');const draw=im=>{c.clearRect(0,0,cv.width,cv.height);c.drawImage(im,0,0,cv.width,cv.height);};let im=CIMC[k];if(!im){im=CIMC[k]=new Image();im.src='img/c_'+(typeof CIMG[k]==='string'?CIMG[k]:k)+'.webp';}if(im.complete&&im.naturalWidth)draw(im);else im.addEventListener('load',()=>draw(im),{once:true});return;}compPortrait0(cv,k);}
function compPortrait0(cv,k){const c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);drawComp(c,k,cv.width/2,cv.height/2,cv.width/3.2,0.4,0);}
function circ(c,x,y,r){c.beginPath();c.arc(x,y,r,0,7);c.fill();}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function shade(hex,p){const n=parseInt(hex.slice(1),16);let r=(n>>16)+p,g=(n>>8&255)+p,b=(n&255)+p;return 'rgb('+clamp(r,0,255)+','+clamp(g,0,255)+','+clamp(b,0,255)+')';}
// Kopfmitte aus der Bildmaske (obere 39 %), damit der Avatar den ganzen Kopf zeigt
const HCX={};function headCx(IM){const k=IM.src;if(HCX[k]!=null)return HCX[k];const W=IM.naturalWidth,H=Math.round(W*.39);let cx=W/2;
  try{const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');g.drawImage(IM,0,0);const d=g.getImageData(0,0,W,H).data;let x0=W,x1=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>40){if(x<x0)x0=x;if(x>x1)x1=x;}if(x1>x0)cx=(x0+x1)/2;}catch(e){}
  return HCX[k]=Math.max(W*.293,Math.min(W*.707,cx));}
function portrait(cv,key,bg,zm){{const r=cv.getBoundingClientRect();if(r.width>4){const W=Math.round(r.width*Math.min(3,window.devicePixelRatio||1));if(W>cv.width){cv.style.width=r.width+'px';cv.style.height=r.height+'px';cv.width=cv.height=W;}}}const c=cv.getContext('2d');const w=cv.width;c.clearRect(0,0,w,w);if(bg){const g=c.createRadialGradient(w/2,w*.4,2,w/2,w/2,w*.7);g.addColorStop(0,bg);g.addColorStop(1,'#101642');c.fillStyle=g;c.fillRect(0,0,w,w);}
  const IM=heroImg(key);watchPortrait(cv,key,()=>portrait(cv,key,bg,zm));if(IM){const W=IM.naturalWidth;if(zm){const sw=W*.586,cx=headCx(IM);c.drawImage(IM,cx-sw/2,0,sw,sw,w*.04,w*.08,w*.92,w*.92);return;}c.drawImage(IM,W*.17,W*.0,W*.66,W*.66,0,w*.04,w,w);return;}drawHero(c,key,w*.5,w*.55,w*.42,0.3,{noWeapon:true});}

/* Gegner */
function drawBug(c,e,t){
  const s=e.r; c.save(); c.translate(e.x,e.y);
  c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(0,s*.8,s*1.1,s*.35,0,0,7);c.fill();
  const leg=Math.sin(t*14+e.ph)*s*.25; c.strokeStyle=e.leg;c.lineWidth=Math.max(1.5,s*.15);c.lineCap='round';
  for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(-s*.5,i*s*.4);c.lineTo(-s*1.1,i*s*.5+leg*(i%2?1:-1));c.moveTo(s*.5,i*s*.4);c.lineTo(s*1.1,i*s*.5-leg*(i%2?1:-1));c.stroke();}
  const g=c.createRadialGradient(-s*.3,-s*.4,1,0,0,s*1.1);g.addColorStop(0,e.hi);g.addColorStop(1,e.col);c.fillStyle=g;c.beginPath();c.ellipse(0,0,s*.8,s,0,0,7);c.fill();
  c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=1;c.beginPath();c.moveTo(0,-s*.6);c.lineTo(0,s);c.stroke();
  c.fillStyle=e.col;c.beginPath();c.ellipse(0,s*.95,s*.45,s*.32,0,0,7);c.fill();
  c.fillStyle='#fff';circ(c,-s*.18,s*1.05,s*.12);circ(c,s*.18,s*1.05,s*.12);c.fillStyle='#e22';circ(c,-s*.18,s*1.07,s*.06);circ(c,s*.18,s*1.07,s*.06);
  if(e.type!=='n'){c.fillStyle='#ffd34d';c.beginPath();c.moveTo(-s*.35,s*1.15);c.lineTo(-s*.15,s*1.5);c.lineTo(0,s*1.2);c.lineTo(s*.15,s*1.5);c.lineTo(s*.35,s*1.15);c.fill();}
  if(e.flash>0){c.globalAlpha=e.flash*2;c.fillStyle='#fff';c.beginPath();c.ellipse(0,0,s*.8,s,0,0,7);c.fill();c.globalAlpha=1;}
  c.restore();
  const w=s*2.2; c.fillStyle='rgba(0,0,0,.6)';c.fillRect(e.x-w/2,e.y-s-9,w,4);c.fillStyle=e.type==='b'?'#ff5a5a':e.type==='e'?'#b47dff':'#7ee07a';c.fillRect(e.x-w/2,e.y-s-9,w*Math.max(0,e.hp/e.max),4);
}

/* ---------- UI Helfer ---------- */
// Eine Meldung gehört genau zu dem Screen, auf dem sie entstanden ist.
const toastRoot=$('#toastRoot'),toastPhone=$('#phone');
toastRoot.setAttribute('role','status');toastRoot.setAttribute('aria-live','polite');toastRoot.setAttribute('aria-atomic','true');
let toastScope=null,toastTimer=0,toastFadeTimer=0,menuVisit=0;
function toastDestination(){
  if($('#meta').classList.contains('off')||$('#reveal'))return null;
  const dialog=$('#scrim :is(.sheet,.popw)');
  if(dialog)return {key:'dialog:'+dialog.getAttribute('aria-label'),host:dialog};
  const result=$('#resOver .ocard');
  if(result)return {key:result,host:result};
  const screen=$('#phone>.screen:not(.hidden)');
  if(screen)return {key:'screen:'+screen.id+':'+screen.dataset.toastPage,host:screen,before:screen.querySelector('.scr-tabs')};
  const battle=$('#battle:not(.hidden)');
  if(battle)return {key:battle,host:battle,battle:true};
  return {key:'view:'+$('#view').dataset.toastPage,host:toastPhone,before:$('#nav')};
}
function clearToast(){
  clearTimeout(toastTimer);clearTimeout(toastFadeTimer);toastScope=null;
  toastRoot.replaceChildren();toastRoot.classList.remove('toast-battle');
  if(toastRoot.parentNode!==toastPhone||toastRoot.nextElementSibling!==$('#nav'))toastPhone.insertBefore(toastRoot,$('#nav'));
}
function leaveToastScope(){RewardModal.cancel();closeInfo();menuVisit++;clearToast();}
function syncToast(){
  if(!toastRoot.firstElementChild){if(!toastRoot.isConnected)clearToast();return;}
  const dst=toastDestination();
  if(!dst||dst.key!==toastScope){leaveToastScope();return;}
  toastRoot.classList.toggle('toast-battle',!!dst.battle);
  if(toastRoot.parentNode!==dst.host||(dst.before&&toastRoot.nextElementSibling!==dst.before)){
    dst.host.insertBefore(toastRoot,dst.before||null);
  }
}
function toast(t){
  t=String(t).replace(/Pay-Event/g,"Spezial-Event");
  if(/Nicht genug|nicht verfügbar|ungültig|gesperrt|fehlt/i.test(t))window.SoundManager?.play('error');
  clearToast();
  const dst=toastDestination();if(!dst)return;
  const msg=document.createElement('div');msg.className='toast';msg.textContent=t;
  toastScope=dst.key;toastRoot.appendChild(msg);syncToast();
  toastTimer=setTimeout(()=>{
    if(toastRoot.firstElementChild!==msg)return;
    msg.classList.add('toast-out');
    toastFadeTimer=setTimeout(()=>{if(toastRoot.firstElementChild===msg)clearToast();},200);
  },1900);
}
// Auch programmgesteuerte Screen-Wechsel (Kampfende, Ergebnis, Ziehung)
// und neu gerenderte Event-Inhalte werden vor dem nächsten Bild abgeglichen.
const toastObserver=new MutationObserver(syncToast);
toastObserver.observe(toastPhone,{childList:true});
toastObserver.observe($('#modalRoot'),{childList:true});
for(const el of [$('#eventScr'),$('#villScr'),$('#battle'),$('#meta')]){
  toastObserver.observe(el,{childList:true,attributes:true,attributeFilter:['class']});
}
document.addEventListener('click',e=>{
  if(e.target.closest?.('#meta :is(#nav,.seg,.scr-tabs) button,#meta :is(.menuBar,.scr-head) .x'))leaveToastScope();
},true);
let EMB=null;
function menuBar(title,id,extra=''){
  const primary=id==='backHome',sheet=id==='mx';
  const tag=sheet?'h3':'h2';
  return `<header class="menuBar ${primary?'mainBar':sheet?'':'scr-head'}">
    <button class="x" id="${id}" aria-label="${primary?'Zurück zum Kampf':'Zurück'}">‹</button>
    <${tag}>${title}</${tag}>${extra}</header>`;
}
function modal(title,html,mount){
  if(EMB&&EMB.title===title&&document.body.contains(EMB.el)){closeModal();EMB.el.innerHTML=html;if(mount)mount(EMB.el);return;}
  const previous=$('#mbody'),same=previous&&CURT===title;
  if(!same)leaveToastScope();
  if(!previous)MST=[];
  else if(!same&&DISPM&&!NOPUSH)MST.push({show:DISPM,y:previous.scrollTop});
  CURT=title;
  if(PENDM)DISPM=PENDM;
  PENDM=null;
  const motion=NOPUSH?'back':same?'refresh':previous?'forward':'enter';
  const r=$('#modalRoot');r.innerHTML='<div class="scrim" id="scrim" data-motion="'+motion+'"><div class="sheet" role="dialog" aria-label="'+title+'">'+menuBar(title,'mx')+'<div class="body" id="mbody">'+html+'</div></div></div>';
  if(window.SFX&&!same&&!NOPUSH)SFX.open();  $('#mx').onclick=modalBack; $('#scrim').onclick=e=>{if(e.target.id==='scrim')closeModal();};
  if(mount) mount($('#mbody'));
  if(!same)RewardModal.transition($('#scrim .sheet'));syncToast();
}
let MST=[],DISPM=null,PENDM=null,CURT=null,NOPUSH=0;
function popup(title,html,mount){leaveToastScope();closeModal();const r=$('#modalRoot');r.innerHTML=`<div class="scrim pop-scrim" id="scrim"><div class="popw" role="dialog" aria-label="${title}"><div class="pop-rings"><i></i><i></i><i></i><i></i></div><h3 class="pop-t">${title}</h3><div class="pop-b" id="mbody">${html}</div></div><div class="pop-hint">Zum Schließen auf eine freie Stelle tippen</div></div>`;if(window.SFX)SFX.open();$('#scrim').onclick=e=>{if(e.target.id==='scrim'||e.target.classList.contains('pop-hint'))closeModal();};if(mount)mount($('#mbody'));}
function closeModal(){if($('#scrim'))leaveToastScope();$('#modalRoot').innerHTML='';SUB=null;MST=[];DISPM=null;CURT=null;syncSceneCounters();}
function modalBack(){
  if(!MST.length){closeModal();return;}
  const {show,y}=MST.pop();
  NOPUSH=1;
  try{
    DISPM=show;
    show();
    const body=$('#mbody');
    if(body)body.scrollTop=y;
  }finally{NOPUSH=0;}
}
const pxpNeed=()=>Math.round(18*Math.pow(S.lv,1.5)+50);
const lvPer=ch=>10;
const gIdx=(ch,lv)=>{let L=0;for(let c=1;c<ch;c++)L+=lvPer(c);return L+lv-1;};
const epSta=()=>10+Math.floor(S.ch/5);
/* Schwierigkeit: benötigte KK für Level L (F2P-Zieltempo: Kap 6 nach 1 Woche, Kap 14 nach 1 Monat, Kap 23 nach 3 Monaten, Kap 46 nach 1 Jahr) */
function reqKK(ch,lv){const L=gIdx(ch,lv),d=Math.pow(L/17.3,1/0.639);let r=8000*Math.pow(1+d,1.25);
  if(lv===5||lv===10)r*=1.06; return Math.round(r);}
const FT=[['win','\u2694\ufe0f','Erstes Level schaffen','100 \ud83d\udc8e',()=>S.dia+=100],['pull','\ud83c\udf9f\ufe0f','Erste Helden-Ziehung','5 Helden-Tickets',()=>S.ticketsH+=5],['up','\ud83d\udee1\ufe0f','Rüstung einmal aufwerten','Schmiedesteine ×20',()=>S.stones+=20],['begl','\ud83d\udc1d','Begleiter ansehen','5.000 Gold',()=>S.gold+=5000],['daily','\ud83d\udccb','Tagesaufgabe abholen','Begleiter „Marienkäfer“',()=>{compGive('marien');}]];
const ft=k=>{if(S.ftue&&!S.ftue.c[k]){S.ftue.c[k]=1;}};
const spiritOf=()=>Math.min(.3,.03*((S.spirit||{})[S.ch+'-'+S.lvl]||0));
const ROM=['','',' II',' III',' IV',' V',' VI',' VII',' VIII',' IX',' X'];
const WINFO=[['\ud83c\udf34','Donner-Dschungel','blitz','Donnerkong','Seuchen-Ratte','Ausgeglichen: gut zum Kennenlernen'],['\ud83c\udf0b','Glutvulkan','feuer','Magma-Salamander','Glut-Wiesel','Schnelle Wiesel, Käfer brennen den Wall nieder'],
  ['\ud83c\udfdd\ufe0f','Nebellagune','wasser','Seeschlangen-König','Axolotl-Krieger','Axolotl-Krieger heilen sich'],['\ud83c\udfdc\ufe0f','Felsschlucht','erde','Felsgolem','Maulwurf','Maulwürfe graben sich bis vor den Wall'],
  ['\ud83c\udfd4\ufe0f','Frostgipfel','eis','Frost-Mammut','Lemming','Langsamer, aber zäher'],['\ud83c\udf2a\ufe0f','Sturmsteppe','wind','Sandwurm','Springmaus','Alles ist schneller, der Sandwurm taucht ab'],
  ['\u2600\ufe0f','Sonnentempel','licht','Sonnen-Phönix','Goldkäfer','Schildkröten heilen Gegner'],['\ud83c\udf11','Schattensumpf','schatten','Schattenhydra','Sumpfspinne','Spinnen kommen in Schwärmen']];
const chName=n=>{const c=WINFO[(n-1)%8],r=Math.floor((n-1)/8)+1;return [c[0],c[1]+(r>1?(ROM[r]||' '+r):''),c[2]];};
const chInfo=n=>WINFO[(n-1)%8];
const WMOD3=[['ratte','kaefer','echse','wespe','kong'],['wiesel','lavakaefer','kroete','feuerfalter','salamander'],['axolotl','hummer','krabbe','muecke','seeschlange'],['maulwurf','guerteltier','stachelschwein','geier','golem'],
  ['lemming','walross','schneeaffe','eule','mammut'],['springmaus','bison','kobra','falke','sandwurm'],['goldkaefer','schildkroete','ibis','sonnenfalter','phoenix'],['spinne','sumpfbestie','kraehe','fledermaus','hydra']];
const EIMG={};function enImg(m){let im=EIMG[m];if(!im){im=EIMG[m]=new Image();im.src='img/e_'+m+'.webp';}return im.complete&&im.naturalWidth?im:null;}
const ENN=[['Seuchen-Ratte','Panzerkäfer','Sumpf-Echse','Giftwespe','Donnerkong'],['Glut-Wiesel','Lava-Nashornkäfer','Asche-Kröte','Feuerfalter','Magma-Salamander'],['Axolotl-Krieger','Panzer-Hummer','Krabben-Speerwerfer','Stechmücke','Seeschlangen-König'],['Maulwurf','Gürteltier','Stachelschwein','Geier','Felsgolem'],['Lemming','Walross','Schneeaffe','Schnee-Eule','Frost-Mammut'],['Springmaus','Bison','Kobra-Krieger','Sturmfalke','Sandwurm'],['Goldkäfer','Tempelwächter-Schildkröte','Ibis-Priester','Sonnenfalter','Sonnen-Phönix'],['Sumpfspinne','Sumpfbestie','Krähen-Schamane','Schattenfledermaus','Schattenhydra']];
const ENR=[['\ud83c\udfc3','Läufer','Schnell und in Massen. Flächen-Fähigkeiten räumen sie weg.'],['\ud83d\udee1\ufe0f','Brecher','Viel Leben, haut auf den Wall. Einzelziel-Fähigkeiten und Türme helfen.'],['\ud83c\udff9','Werfer','Greift aus der Ferne an. Geh nah ran oder lass Türme schießen.'],['\ud83e\udebd','Flieger','Fliegt über den Wall. Blitz- und Windtürme treffen ihn gut.']];
const isBossLv=l=>l===5||l===10;
/* ---------- Baupläne für Türme ---------- */
// Qualität: Name, Farbe, Gewicht für KK. Gewöhnlich/Ungewöhnlich gibt es im normalen Spiel, Episch aus Welt-Truhen und Dailies,
// Legendär aus normalen Ziehungen und dem Fragment-Shop, Mythisch (Element-Türme) aus Event-Ziehungen.
const BPQ={gew:['Gewöhnlich','#9aa5a1',1],ung:['Ungewöhnlich','#5ccf6c',2],epi:['Episch','#b47dff',3],leg:['Legendär','#ff9d3a',4],myt:['Mythisch','#ff5a5a',5]};
const BPD=[['schuss','Schussturm','\ud83c\udff9','gew','Starker Einzelschuss'],['bambus','Bambus-Speerturm','\ud83c\udf8b','ung','Speere durchbohren alle Gegner in einer Linie'],['kanone','Kanonenturm','\ud83d\udca3','epi','Explosion: Flächenschaden und Rückstoß'],['jade','Jade-Wächter','\ud83d\uddff','leg','Augenstrahl, wird auf einem Ziel immer stärker'],
  ['blitz','Blitzturm','\u26a1','myt','Kettenblitz auf mehrere Gegner'],['feuer','Feuerturm','\ud83d\udd25','myt','Setzt Gegner in Brand'],['wasser','Wasserturm','\ud83d\udca7','myt','Stößt Gegner zurück'],['erde','Erdturm','\ud83e\udea8','myt','Felsbrocken mit Flächenschaden'],
  ['eis','Eisturm','\u2744\ufe0f','myt','Verlangsamt Gegner'],['wind','Windturm','\ud83c\udf2a\ufe0f','myt','Schnelle Mehrfachschüsse'],['licht','Lichtturm','\u2600\ufe0f','myt','Heilt Lager und Held'],['schatten','Schattenturm','\ud83c\udf11','myt','Hohe Krit-Chance'],
  ['g_lager','Lager','\ud83c\udfd5\ufe0f','ung','Baugold aus dem Lager +5 % je Stern'],['g_mine','Goldmine','\u26cf\ufe0f','ung','Baugold aus Minen +8 % je Stern'],['g_wall','Palisade','\ud83e\udeb5','ung','Leben der Palisade +12 % je Stern'],['g_kas','Kaserne','\ud83d\udc12','ung','Mini-Affen: Leben und Schaden +10 % je Stern'],['g_tot','Kriegstotem','\ud83d\uddff','ung','Totem-Bonus +3 % Schaden je Stern']];
const BPBLD=['g_lager','g_mine','g_wall','g_kas','g_tot'],BLDIMG={g_lager:'b_lager1',g_mine:'b_mine1',g_wall:'b_palisade',g_kas:'b_kaserne',g_tot:'b_totem'};
const bpOf=k=>BPD.find(b=>b[0]===k);
const BP_STAR=[0,6,12,24,48];   // Fragmente für Stern 2, 3, 4, 5 (1 Duplikat = 6 Fragmente)
const BP_MYT=BPD.filter(b=>b[3]==='myt').map(b=>b[0]);const BP_TW=BPD.filter(b=>!b[0].startsWith('g_')).map(b=>b[0]);
function bpDaily(){bpEnsure();const d=new Date().toDateString();if(S.bpDay!==d){S.bpDay=d;S.bpEvT+=2;return true;}return false;}
function bpEnsure(){if(!S.bp)S.bp={schuss:{st:1,fr:0}};BPBLD.forEach(k=>{if(!S.bp[k])S.bp[k]={st:1,fr:0};});if(S.ticketsBP==null)S.ticketsBP=5;if(S.bpEvT==null)S.bpEvT=3;if(S.pz.bau==null)S.pz.bau=0;if(S.pz.bauEv==null)S.pz.bauEv=0;if(!S.bpDrop)S.bpDrop={};}
function bpGive(k,fr){bpEnsure();const b=S.bp[k];if(b){b.fr+=fr||6;return false;}S.bp[k]={st:1,fr:0};return true;}
function bpKK(){bpEnsure();return Object.keys(S.bp).reduce((a,k)=>{const d=bpOf(k);return d?a+BPQ[d[3]][2]*(k.startsWith('g_')?S.bp[k].st-1:S.bp[k].st)*350:a;},0);}
function bpCanStar(k){const b=S.bp[k];return b&&b.st<5&&b.fr>=BP_STAR[b.st];}
function bpStar(k){const b=S.bp[k];if(!bpCanStar(k))return;b.fr-=BP_STAR[b.st];b.st++;toast(bpOf(k)[1]+' ★'+b.st+'! '+(k.startsWith('g_')?'Gebäude stärker':'Schaden +15 %')+', mehr Kampfkraft');render();}
const bpImg=k=>'img/'+(BLDIMG[k]||'t_'+k)+'.webp';
// Ziehungen: normal (Tickets) und Event (nur hier gibt es Mythisch)
function bpRoll(ev){const r=Math.random()*100;if(ev){if(r<.5)return pick(BP_MYT);if(r<14)return 'jade';if(r<44)return 'kanone';return 'bambus';}const o=zlOdds('bau');if(r<o.le)return 'jade';if(r<o.le+o.ep)return 'kanone';return Math.random()<.45?pick(BPBLD):'bambus';}
function bpPrice(ev,n){
  const tk=ev?'bpEvT':'ticketsBP',tickets=Math.min(S[tk],n);
  return {tk,tickets,gems:(n-tickets)*(ev?200:120)};
}
function bpPull(ev,n,approved=0){
  bpEnsure();
  const {tk,tickets,gems}=bpPrice(ev,n);
  if(S.dia<gems){toast('Es fehlen '+(gems-S.dia)+' Diamanten.');return;}
  if(gems>approved){
    modal('Baupläne ziehen',`<div class="card stack"><b>${n}× ziehen</b>
      <span>${tickets} Tickets + ${gems} Diamanten</span>
      <small>Danach bleiben ${S.dia-gems} Diamanten.</small></div>
      <button class="btn gold" id="bpPay">Für ${gems} \ud83d\udc8e ziehen</button>`,body=>{
      body.querySelector('#bpPay').onclick=()=>{closeModal();bpPull(ev,n,gems);};
    });
    return;
  }
  const before=rewardSnapshot();S[tk]-=tickets;S.dia-=gems;
  const out=[];let choose=false;
  zlEnsure();for(let i=0;i<n;i++){const pk=ev?'bauEv':'bau';S.pz[pk]++;let k;
    if(ev){if(S.pz[pk]%50===0){choose=true;continue;}k=bpRoll(ev);}else{const g=zlStep('bau');k=g?'jade':bpRoll(false);if(k==='jade')zlHit('bau');}
    const d=bpOf(k),nw=bpGive(k);out.push([d[2],d[1]+(nw?' neu!':' +6 \ud83e\udde9'),BPQ[d[3]][1],bpImg(k)]);}
  S.lastPull=out.map(o=>`<div style="--qc:${o[2]}"><span class="g">${o[0]}</span><span>${o[1]}</span></div>`).join('');
  if(choose)S.bpChoices++;
  pullRefresh();
  if(out.length)showReveal(out,choose,before);
  else if(choose)bpChoose();}
function bpChoose(){if(!S.bpChoices)return;modal('\ud83c\udf1f Wahl-Bauplan',`<p class="sm muted" style="margin-top:0">Wähle einen mythischen Element-Turm. Offene Wahlen: ${S.bpChoices}</p><div class="fgrid">${BP_MYT.map(k=>{const d=bpOf(k);return `<button class="fcard" data-c="${k}"><div class="ficon" style="--qc:${BPQ.myt[1]};background:#1a2a3a"><img src="${bpImg(k)}" style="width:100%;height:100%;object-fit:contain"></div><b>${d[1]}</b><span>${S.bp[k]?'★'+S.bp[k].st+' · +6 \ud83e\udde9':'neu'}</span></button>`;}).join('')}</div>`,
  b=>b.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{if(!x.isConnected||!S.bpChoices)return;
    const before=rewardSnapshot(),k=x.dataset.c;bpGive(k);S.bpChoices--;saveGame();closeModal();
    render();showRewards(before,'Bauplan erhalten');}));}
// Erstes Schaffen eines Boss-Levels: Bauplan (Level 5 Ungewöhnlich, Level 10 = Welt-Truhe Episch)
function bpLevelDrop(ch,lvl){
  if(lvl!==5&&lvl!==10)return '';
  bpEnsure();
  const key=ch+'-'+lvl;
  if(S.bpDrop[key])return '';
  S.bpDrop[key]=1;
  const tower=lvl===5?'bambus':'kanone',fresh=bpGive(tower);
  if(lvl===10)S.ticketsBP+=2;
  const reward=fresh?'Neuer Bauplan':'+6 Fragmente';
  return `<img src="${bpImg(tower)}" alt="" width="34" height="34"><span>${bpOf(tower)[1]}<small>${reward}${lvl===10?' · +2 Bauplan-Tickets':''}</small></span>`;
}
function viewTuerme(v){bpEnsure();const own=Object.keys(S.bp).length;
  v.innerHTML=`<div class="card stack" style="margin-bottom:8px"><div class="row"><b class="grow">Baupläne ${own}/${BPD.length}</b><span class="sm num" style="color:var(--gold)">+${fmt(bpKK())} KK</span></div><span class="sm muted">Im Kampf kannst du nur Türme bauen, deren Bauplan du hast. Jeder Stern: +15 % Turmschaden und mehr Kampfkraft. Doppelte Baupläne werden zu 6 \ud83e\udde9 Fragmenten.</span></div>
   ${[['Türme',BPD.filter(d=>!d[0].startsWith('g_'))],['Gebäude',BPD.filter(d=>d[0].startsWith('g_'))]].map(([tt,L])=>`<h2 class="sec" style="margin-top:6px">${tt}</h2><div class="fgrid">${L.map(d=>{const b=S.bp[d[0]],q=BPQ[d[3]];const need=b&&b.st<5?BP_STAR[b.st]:0;
     return `<button class="fcard ${b?'':'off'}" data-t="${d[0]}"><div class="ficon" style="--qc:${q[1]};background:radial-gradient(circle at 50% 35%,#2b3367,#121630)"><img src="${bpImg(d[0])}" style="width:100%;height:100%;object-fit:contain" alt=""></div><b>${d[1]}</b><span style="color:${q[1]};font-weight:900">${q[0]}</span>${b?`<span class="stars" style="font-size:12px">${'★'.repeat(b.st)}${'☆'.repeat(5-b.st)}</span><div class="fbar"><i style="width:${b.st<5?Math.min(100,b.fr/need*100):100}%"></i><span>${b.st<5?b.fr+'/'+need+' \ud83e\udde9':'max'}</span></div>`:'<span>noch nicht gezogen</span>'}</button>`;}).join('')}</div>`).join('')}`;
  v.querySelectorAll('[data-t]').forEach(x=>x.onclick=()=>bpDetail(x.dataset.t));}
function bpDetail(k){const d=bpOf(k),b=S.bp[k],q=BPQ[d[3]];
  const isB=k.startsWith('g_');const src=isB?'Von Anfang an gebaut · Fragmente aus der Bauplan-Ziehung':d[3]==='gew'?'Startbauplan':d[3]==='ung'?'Boss in Level 5 jeder Welt, Bauplan-Ziehung':d[3]==='epi'?'Welt-Truhe (Level 10), Bauplan-Ziehung':d[3]==='leg'?'Bauplan-Ziehung (alle 50 Züge garantiert), Fragment-Shop':'Turm-Event (alle 50 Event-Züge freie Wahl)';
  modal(d[1],`<div class="card stack" style="text-align:center;box-shadow:inset 0 0 0 2px ${q[1]}"><img src="${bpImg(k)}" style="width:150px;height:150px;object-fit:contain;margin:0 auto"><b style="color:${q[1]}">${q[0]}</b><span class="sm">${d[2]} ${d[4]}</span>${b?`<span class="stars" style="font-size:20px">${'★'.repeat(b.st)}${'☆'.repeat(5-b.st)}</span><span class="sm muted">${isB?d[4].replace('je Stern','')+' · jetzt +'+Math.round((b.st-1)*({g_lager:5,g_mine:8,g_wall:12,g_kas:10,g_tot:3}[k]))+' %':'Turmschaden +'+(b.st-1)*15+' %'} · +${fmt(q[2]*b.st*350)} KK</span>`:'<span class="sm muted">Noch nicht freigeschaltet</span>'}</div>
    <div class="card stack" style="margin-top:8px"><span class="sm"><b>Woher:</b> ${src}</span><span class="sm muted">Stern 2/3/4/5 kosten 6/12/24/48 Fragmente. Ein doppelter Bauplan gibt 6 Fragmente.</span></div>
    ${b&&b.st<5?`<button class="btn ${bpCanStar(k)?'gold':''}" id="bpUp" style="width:100%;margin-top:10px" ${bpCanStar(k)?'':'disabled'}>\u2b50 Stern ${b.st+1} · ${b.fr}/${BP_STAR[b.st]} \ud83e\udde9</button>`:''}`,
    m=>{const u=m.querySelector('#bpUp');if(u)u.onclick=()=>{bpStar(k);closeModal();bpDetail(k);};});}
function bpForBattle(){bpEnsure();const o={};Object.keys(S.bp).forEach(k=>o[k]={st:S.bp[k].st});return o;}
function addPxp(n,inline=false){S.pxp+=n;let up=0;while(S.pxp>=pxpNeed()){S.pxp-=pxpNeed();S.lv++;up++;S.dia+=50;S.ticketsH++;}
  if(inline)return up;
  if(up){const visit=menuVisit,scope=toastDestination()?.key,level=S.lv;
    setTimeout(()=>{if(scope==null||visit!==menuVisit||toastDestination()?.key!==scope)return;
      modal('Spielerlevel '+level+'!',`<div class="card stack" style="text-align:center"><b class="disp" style="font-size:26px;color:var(--gold)">Level ${level}</b><span class="sm">+${50*up} \ud83d\udc8e · +${up} Helden-Ticket · +1 % ATK und HP · keine Obergrenze</span>${[10,15,20,25,35,40,50].includes(level)?'<span class="sm" style="color:var(--leaf)">Neuer Modus freigeschaltet!</span>':''}${level%10===0?'<span class="sm">Neuer Avatarrahmen „Level '+level+'“</span>':''}</div><p class="sm muted">Story und Schnell-Patrouille geben je ${epSta()} EP pro Ausdauer. Auch Tagesaufgaben bringen EP.</p>`);},300);}}
// Reward accounting reads the authoritative state, never the translated display text.
const rewardRarity=r=>['common','uncommon','rare','epic','legendary','mythic'][r]||'common';
function rewardSnapshot(){
  const items=new Map(),add=(id,count,label,icon,rarity='common',more={})=>items.set(id,{id,count:Number(count)||0,label,icon,rarity,...more});
  const currency=(id,count,label,icon,rarity='common')=>add(id,count,label,icon,rarity,{currency:id});
  currency('gold',S.gold,'Gold','gold-coins');currency('dia',S.dia,'Diamanten','diamond','rare');currency('guild',S.guild.coins,'Gildenmünzen','guild-coin','rare');
  add('guildXP',S.guild.xp,'Gilden-EP','shield','rare');add('seasonXP',(S.season.lv||0)*100+(S.season.xp||0),'Saison-EP','trophy','rare');
  for(const [id,value,label,icon,rarity] of [
    ['sta',S.sta,'Ausdauer','lightning','common'],['hammers',S.hammers,'Schmiedehämmer','hammer','common'],['stones',S.stones,'Schmiedesteine','smith-stone','rare'],['ticketsH',S.ticketsH,'Helden-Tickets','hero-ticket','rare'],['ticketsB',S.ticketsB,'Begleiter-Tickets','bee','rare'],['faT',S.faT,'Fähigkeiten-Tickets','ability-scroll','rare'],['ticketsBP',S.ticketsBP,'Bauplan-Tickets','clipboard','rare'],['marks',S.marks,'Glücksmarken','clover','rare'],['essenz',S.essenz,'Essenz','light','rare'],['kerne',S.kerne,'Elementkerne','element-core','rare'],['crystals',S.crystals,'Tiefenkristalle','crystal','epic'],['picks',S.mine.picks,'Spitzhacken','pickaxe','common'],['bombs',S.mine.bombs,'Bomben (Mine)','bomb','epic'],['drills',S.mine.drills,'Bohrer (Mine)','drill','epic'],['ruhm',S.arena.ruhm,'Ruhmesmünzen','medal','rare'],['arenaFights',S.arena.fights,'Arena-Versuche','swords','rare'],['truheG',S.bag.truheG,'Gold-Truhe','treasure-chest','legendary'],['truheJ',S.bag.truheJ,'Juwelen-Truhe','diamond-chest','epic'],['sparks',S.pev.coins,'Funken','spark','rare'],['keys',S.pev.tickets,'Schatzschlüssel','treasure-key','rare'],['hammerShards',S.pev.hammerShards,'Donnerhammer-Splitter','fragment','epic'],['storm',S.ev.coins,'Sturmmünzen','thunderstorm','rare'],['calls',S.ev.tickets,'Heldenrufe','horn','rare'],['sprintC',S.sprintC,'Sprintmünzen','medal','rare'],['vcoins',S.vil.coins,'Dorfmünzen','gold-coins','rare']])add(id,value,label,icon,rarity);
  for(const [k,h] of Object.entries(HEROES)){const rar=rewardRarity(h.rar);add('hero:'+k,S.owned[k]>0?1:0,h.n+' freigeschaltet','monkey',rar,{src:heroArt(k,0)});add('hfr:'+k,S.hfr?.[k],h.n+'-Fragmente','fragment',rar,{src:heroArt(k,0)});}
  for(const [k,c] of Object.entries(COMPS)){const rar=rewardRarity(c.rar),src=CIMG[k]?'img/c_'+(CIMG[k]===1?k:CIMG[k])+'.webp':undefined;add('comp:'+k,S.compOwn?.[k]>0?1:0,c.n+' freigeschaltet','bee',rar,{src});add('cfr:'+k,S.cfr?.[k],c.n+'-Fragmente','fragment',rar,{src});}
  for(const [n] of GEMS)add('gem:'+n,S.gems[n],n,'jewel','epic');
  for(const fd of FAEH){const f=S.fa[fd[0]];add('fa:'+fd[0],f?1:0,fd[1]+' freigeschaltet','ability-scroll',f?['rare','epic','mythic'][f.q]:'rare',{src:'img/ab_'+fd[0]+'.webp'});add('faf:' +fd[0],f?.fr,fd[1]+'-Fragmente','fragment','rare',{src:'img/ab_'+fd[0]+'.webp'});add('faq:'+fd[0],f?f.q+1:0,fd[1]+' · neue Qualität','ability-scroll',f?['rare','epic','mythic'][f.q]:'rare',{src:'img/ab_'+fd[0]+'.webp'});}
  for(const d of BPD){const b=S.bp?.[d[0]],rar=({gew:'common',ung:'uncommon',sel:'rare',epi:'epic',leg:'legendary',myt:'mythic'})[d[3]]||'rare';add('bp:'+d[0],b?1:0,d[1]+' freigeschaltet','blueprint',rar,{src:bpImg(d[0])});add('bpf:'+d[0],b?.fr,d[1]+'-Fragmente','fragment',rar,{src:bpImg(d[0])});}
  add('cloud',S.glCloud?1:0,'Gewitterwolke freigeschaltet','thunderstorm','legendary');add('bookFrame',bookHas(50)?1:0,'Sammlerrahmen freigeschaltet','frame','epic');add('bookTitle',bookHas(100)?1:0,'Titel „Sammler“ erreicht','crown','legendary');add('forgeFrame',S.pev.forgeFrame?1:0,'Rahmen „Schmiedemeister“','frame','epic');
  return {items,lv:S.lv,xp:S.pxp,weapon:{n:S.weapon.n,rar:S.weapon.rar}};
}
function rewardDiff(before){
  const after=rewardSnapshot(),out=[];
  for(const [id,it] of after.items){const n=it.count-(before.items.get(id)?.count||0);if(n<=0)continue;
    if(id.startsWith('faq:')&&!before.items.get(id)?.count)continue; // fresh skill already has its own card
    out.push({...it,count:id.startsWith('faq:')?1:n,...(it.currency?{total:it.count}:{})});}
  let xp=after.xp-before.xp;for(let lv=before.lv;lv<after.lv;lv++)xp+=Math.round(18*Math.pow(lv,1.5)+50);
  if(xp>0)out.push({id:'xp',label:'Spieler-EP',icon:'growth',rarity:'rare',count:xp,currency:'xp',total:after.xp,balanceLabel:'EP auf Stufe '+after.lv,...(after.lv!==before.lv?{total:xp,balanceLabel:'Spieler-EP erhalten'}:{})});
  if(after.lv>before.lv)out.push({id:'level',label:'Spielerstufe '+after.lv+' erreicht',icon:'star-glow',rarity:'epic',count:after.lv-before.lv});
  if(after.weapon.rar>before.weapon.rar||after.weapon.n!==before.weapon.n)out.push({id:'weapon',label:after.weapon.n,icon:after.weapon.n==='Donnerhammer'?'hammer':'magic-staff',rarity:rewardRarity(after.weapon.rar),count:1});
  return out;
}
function showRewards(before,title,options={}){
  const items=rewardDiff(before);saveGame();refreshTop();syncSceneCounters();clearToast();
  return RewardModal.show({title,items,...options});
}
function countTo(el,v,pre){if(!el)return;const o=el._shown??el._v;const old=el._v;el._v=v;
  if(old===v&&el._r)return;cancelAnimationFrame(el._r);el._r=0;
  if(o===undefined||o===v||window.__noAnim||matchMedia('(prefers-reduced-motion: reduce)').matches){el._shown=v;el.textContent=(pre||'')+fmt(v);return;}
  const t0=performance.now(),D=500;if(v>o){const c=el.closest('.chip')||el;c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');}
  const f=n=>{const k=Math.min(1,(n-t0)/D),e=1-Math.pow(1-k,3);el._shown=Math.round(o+(v-o)*e);el.textContent=(pre||'')+fmt(el._shown);if(k<1)el._r=requestAnimationFrame(f);else{el._r=0;if(el.closest('.top'))fitTop();}};el._r=requestAnimationFrame(f);}
/* TESTMODUS: unendlich Ressourcen – vor Release entfernen */
const INF_KEYS=[[S,'gold',9e8],[S,'dia',9e6],[S,'sta',9999],[S,'ticketsH',999],[S,'ticketsB',999],[S,'hammers',999],[S,'marks',99999],[S,'stones',99999],[S,'crystals',99999],[S,'essenz',99999],[S,'kerne',99999],[S,'faT',999],[S,'sprintC',99999],[S,'erz',99999]];
function infPaths(){const L=INF_KEYS.slice(),M=S.mine,V=S.vil,G=S.guild,A=S.arena;
  if(M)L.push([M,'picks',9999],[M,'bombs',999],[M,'drills',999]);if(V)L.push([V,'coins',99999]);if(G)L.push([G,'coins',99999],[G,'gifts',99]);
  if(A)L.push([A,'ruhm',99999],[A,'fights',99]);if(S.wb)L.push([S.wb,'tries',99]);[S.ev,S.pev].forEach(E=>E&&L.push([E,'tickets',999],[E,'coins',99999]));
  Object.keys(S.gems||{}).forEach(k=>L.push([S.gems,k,999]));return L;}
function infFill(){if(!S.inf)return;infPaths().forEach(([o,k,v])=>{if(typeof o[k]==='number'&&o[k]<v)o[k]=v;});}
function infToggle(){if(!S.inf){S.infBak=infPaths().map(([o,k])=>o[k]);S.inf=true;infFill();toast('\u267e\ufe0f Testmodus: unendlich Ressourcen an');}
  else{const B=S.infBak||[];infPaths().forEach(([o,k],i)=>{if(B[i]!==undefined)o[k]=B[i];});S.inf=false;S.infBak=null;toast('Testmodus aus · alte Werte zurück');}
  refreshTop();saveGame();}
setInterval(()=>{if(S.inf){infFill();try{refreshTop();}catch(e){}}},700);
const pName=()=>S.name||'Spieler';
function refreshTop(){{const n=document.getElementById('topNm');if(n&&n.textContent!==pName())n.textContent=pName();}
  const st=stats(); countTo($('#kk'),st.kk,'KK '); countTo($('#rGold'),S.gold); countTo($('#rDia'),S.dia);
  syncRewardDots();
  $('#rSta').textContent=S.sta+'/'+S.staMax; $('#pLv').textContent='Lv '+S.lv;const ab=$('#pXpBar');if(ab){ab.style.width=(S.pxp/pxpNeed()*100)+'%';ab.parentElement.setAttribute('role','progressbar');ab.parentElement.setAttribute('aria-label','Spieler-EP');ab.parentElement.setAttribute('aria-valuemin','0');ab.parentElement.setAttribute('aria-valuemax',String(pxpNeed()));ab.parentElement.setAttribute('aria-valuenow',String(S.pxp));} portrait($('#avaCv'),S.main,'#36449e',1.45);fitTop();
}
/* passt die obere Leiste an, wenn Name, Kampfkraft und Zahlen zusammen zu breit werden */
function fitTop(){const t=document.querySelector('.top');if(!t)return;const k=document.getElementById('kk');t.classList.remove('fit1','fit2');const over=()=>t.scrollWidth>t.clientWidth+1||(k&&k.scrollWidth>k.parentElement.clientWidth+1);if(over()){t.classList.add('fit1');if(over())t.classList.add('fit2');}}
window.addEventListener('resize',()=>{try{fitTop();}catch(e){}});

/* ---------- Ansichten ---------- */
let pvRAF=0;
function render(){
  const view=$('#view'),page=S.tab+(S.tab==='ausr'?':'+S.asub:S.tab==='shop'?':'+shopSeg:'');
  const changed=view.dataset.toastPage!==page;if(changed&&toastRoot.parentNode===toastPhone)leaveToastScope();
  view.dataset.toastPage=page;
  cancelAnimationFrame(pvRAF);
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  {const nb={zieh:S.bpChoices>0,ausr:bookReady().length>0};document.querySelectorAll('.tab').forEach(b=>{let d=b.querySelector('.tdot');const on=!!nb[b.dataset.tab]&&b.dataset.tab!==S.tab;if(on&&!d){d=document.createElement('i');d.className='dot tdot';b.appendChild(d);}else if(!on&&d)d.remove();});}
  const v=$('#view'); v.scrollTop=0; v.dataset.tab=S.tab;
  ({fa:viewFa,home:viewHome,ausr:viewAusrHub,zieh:viewZieh,unter:viewUnter,gilde:viewGilde,shop:viewShop})[S.tab](v);
  const heading={fa:'Fähigkeiten',ausr:'Ausrüstung',zieh:'Ziehungen',shop:'Shop'}[S.tab];
  if(heading){
    v.insertAdjacentHTML('afterbegin',menuBar(heading,'backHome'));
    $('#backHome').onclick=()=>document.querySelector('#nav [data-tab="home"]').click();
  }
  for(const tab of document.querySelectorAll('#nav .tab')){
    if(tab.classList.contains('on'))tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  {const sv=document.getElementById('subv');if(SUB&&sv)SUB(sv);}
  refreshTop();syncToast();if(changed)RewardModal.transition(view);
}
/* ---------- Szenen (Untergrund, Gilde): gerenderte Karte mit Gebäuden zum Antippen ---------- */
const SCSPOTS={"untergrund": [{"k": "mine", "n": "Mine", "x": 30, "y": 28, "ty": 12}, {"k": "tief", "n": "Tiefenwerk", "x": 74, "y": 34, "ty": 10}, {"k": "staerke", "n": "Statuen", "x": 24, "y": 82, "ty": 60}, {"k": "kerker", "n": "Kerker", "x": 77, "y": 80, "ty": 62}], "gilde": [{"k": "boss", "n": "Gildenboss", "x": 55, "y": 24, "ty": 9}, {"k": "shop", "n": "Gildenshop", "x": 20, "y": 36, "ty": 24}, {"k": "spende", "n": "Schatzkammer", "x": 82, "y": 40, "ty": 27}, {"k": "aufg", "n": "Aufgaben", "x": 45, "y": 40, "ty": 32}, {"k": "mit", "n": "Mitglieder", "x": 17, "y": 56, "ty": 45}, {"k": "home", "n": "Gildenhalle", "x": 48, "y": 62, "ty": 52}, {"k": "tech", "n": "Technik", "x": 20, "y": 86, "ty": 72}, {"k": "war", "n": "Festung", "x": 80, "y": 88, "ty": 73}], "modi": [{"k": "turm", "n": "Turm der Pr\u00fcfungen", "x": 27.75, "y": 28.41, "ty": 13.43}, {"k": "dun", "n": "Dungeons", "x": 72.5, "y": 29.98, "ty": 21.88}, {"k": "weltboss", "n": "Weltboss", "x": 26.97, "y": 50, "ty": 39.83}, {"k": "arena", "n": "Arena", "x": 74.39, "y": 53.18, "ty": 46.41}, {"k": "fort", "n": "Gildenfestung", "x": 25.91, "y": 79.48, "ty": 72.31}, {"k": "dorf", "n": "Dschungeldorf", "x": 76.39, "y": 80.95, "ty": 75.62}], "dorf": [{"k": "p0", "n": "", "x": 23.56, "y": 34.59, "ty": 29.14}, {"k": "p1", "n": "", "x": 48.4, "y": 34.59, "ty": 29.14}, {"k": "p2", "n": "", "x": 73.24, "y": 34.59, "ty": 29.14}, {"k": "p3", "n": "", "x": 25.2, "y": 50, "ty": 44.86}, {"k": "p4", "n": "", "x": 52.66, "y": 50, "ty": 44.86}, {"k": "p5", "n": "", "x": 80.12, "y": 50, "ty": 44.86}, {"k": "p6", "n": "", "x": 17.32, "y": 69.04, "ty": 64.54}, {"k": "p7", "n": "", "x": 48.02, "y": 69.04, "ty": 64.54}, {"k": "p8", "n": "", "x": 78.72, "y": 69.04, "ty": 64.54}]};
let SUB=null;
function openSub(title,fn){modal(title,'<div id="subv"></div>');SUB=fn;fn($('#subv'));}
const SCBOX={modi:{turm:[8,50,2,38],dun:[54,98,2,33],weltboss:[4,50,41,63],arena:[54,97,39,63],fort:[4,50,67,93],dorf:[53,99,68,97]}};
function sceneView(v,key,img,dots,on,top){const L=SCSPOTS[key],BX=SCBOX[key]||{};
  v.innerHTML=`<div class="scene sc-${key}"><div class="stage"><img src="img/${img}" alt="" draggable="false">${L.map(s=>{const bx=BX[s.k];const st=bx?`left:${bx[0]}%;width:${bx[1]-bx[0]}%;top:${bx[2]}%;height:${bx[3]-bx[2]}%`:`left:${Math.max(21,Math.min(79,s.x))}%;top:${s.ty}%;height:${s.y-s.ty+5}%`;return `<button class="spot${bx?' isle':''}" data-k="${s.k}" aria-label="${s.n}" style="${st}"><span class="plate">${s.n}${dots[s.k]?'<i class="dot"></i>':''}</span></button>`;}).join('')}</div>${top||''}</div>`;
  v.querySelectorAll('.spot').forEach(b=>b.onclick=()=>{b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),400);on(b.dataset.k);});
  // Bei kurzen Displays kann die Bühne über den sichtbaren Kartenausschnitt hinausragen.
  const scene=v.querySelector('.scene');
  const fit=()=>{
    if(!scene.isConnected)return;
    const sr=scene.getBoundingClientRect();if(!sr.width)return;
    const labels=Array.from(scene.querySelectorAll('.plate'));
    for(const p of labels){p.style.left='';p.style.top='';}
    const boxes=labels.map(p=>p.getBoundingClientRect());
    labels.forEach((p,i)=>{
      const r=boxes[i];
      p.style.left=Math.round(clamp(r.left,sr.left+8,sr.right-r.width-14)-r.left)+'px';
      p.style.top=Math.round(clamp(r.top,sr.top+8,sr.bottom-r.height-14)-r.top)+'px';
    });
  };
  requestAnimationFrame(fit);setTimeout(fit,650);
  if(window.ResizeObserver)new ResizeObserver(fit).observe(scene);
}
function viewUnter(v){const M=S.mine||{};sceneView(v,'untergrund','sc_untergrund.webp',{},k=>{
  if(k==='mine')MODALS.mine();else if(k==='tief')MODALS.tiefenwerk();else if(k==='kerker')MODALS.kerker();else{TOT_OPEN=null;openSub('Statuen',viewStaerke);}},
  `<div class="sc-top"><b>\u26cf\ufe0f Untergrund</b><span>Tiefe ${fmt(M.depth||0)} m · \ud83d\udd2e ${fmt(S.crystals||0)}</span></div>`);}
// Jeder Bereich hat genau einen Einstieg vom illustrierten Hub.
const GUILD_SECTIONS={home:'Gildenhalle',boss:'Gildenboss',shop:'Gildenshop',spende:'Schatzkammer',aufg:'Gilden-Aufgaben',tech:'Gilden-Technik',mit:'Mitglieder',stufen:'Gildenstufen'};
function openGuildSection(gt){
  if(!GUILD_SECTIONS[gt])return;
  PENDM=()=>openGuildSection(gt);
  openSub(GUILD_SECTIONS[gt],w=>{S.gtab=gt;viewGildeOld(w);});
}
function syncSceneCounters(){
  const mine=document.querySelector('#view .sc-untergrund .sc-top span');
  if(mine)mine.textContent='Tiefe '+fmt(S.mine.depth||0)+' m · \ud83d\udd2e '+fmt(S.crystals||0);
  const guild=document.querySelector('#view .sc-gilde .sc-top span');
  if(guild)guild.textContent='Gildenstufe '+S.guild.lv+' · \ud83e\ude99 '+fmt(S.guild.coins);
}
/* ---------- Gilde lebt: Mitglieder greifen den Gildenboss über den Tag an ---------- */
const GMEM=[['MaxPower',1.5,'\ud83e\udd8d'],['Lina',1.25,'\ud83e\udd8a'],['Koko',1.05,'\ud83d\udc3c'],['Zara',.85,'\ud83d\udc27'],['Tiki',.75,'\ud83d\udc30'],['Rumo',.65,'\ud83e\udda6'],['Bo',.55,'\ud83d\udc17'],['Pip',.5,'\ud83d\udc11'],['Nala',.45,'\ud83e\udd81'],['Juri',.4,'\ud83d\udc3a']];
const GB_HIT=['Volltreffer!','Weiter so!','Für die Krone! \ud83d\udc51','Der wackelt schon!','Gemeinsam schaffen wir das!','Boss, du bist dran! \ud83d\udca5'];
const gbHP=GB=>20e6*Math.pow(1.6,GB.lv-1);
function gbEnsure(){const GB=S.guild.boss;if(!GB.feed)GB.feed=[];if(!GB.simT)GB.simT=Date.now();if(!S.guild.chat)S.guild.chat=[['Lina','Boss bei 42 % Leben, wer hat noch Versuche?']];return GB;}
function gbHit(name,dmg,me){const GB=gbEnsure(),hp=gbHP(GB);if(GB.dead)return;GB.dealt=Math.min(1,GB.dealt+dmg/hp);const r=GB.log.find(x=>x[0]===name);if(me)GB.my+=dmg;else if(r)r[1]+=dmg;else GB.log.push([name,dmg]);
  GB.feed.unshift([Date.now(),name,dmg,0,me?1:0]);GB.feed.length=Math.min(GB.feed.length,25);if(GB.dealt>=1){GB.dead=1;S.guild.chat.push([me?'Lina':'MaxPower',me?'DU hast ihn erledigt!! \ud83c\udf89\ud83c\udf89':'Boss liegt! GG an alle \ud83c\udf89']);}}
function gbSim(){const GB=gbEnsure(),now=Date.now(),el=now-GB.simT;if(el<60000)return;GB.simT=now;let n=Math.min(25,Math.floor(el/86400000*GMEM.length*2+Math.random()));
  for(let i=0;i<n&&!GB.dead;i++){const g=GMEM[Math.floor(Math.random()*GMEM.length)];gbHit(g[0],Math.round(gbHP(GB)*.012*g[1]*rnd(.7,1.3)));}}
function gbChat(name,tx){gbEnsure();S.guild.chat.push([name,tx]);if(S.guild.chat.length>30)S.guild.chat.shift();}
function gbRally(after){const G=S.guild,GB=gbEnsure();const today=new Date().toDateString();if(G.rally===today){toast('Die Gilde wurde heute schon gerufen.');return;}G.rally=today;gbChat('Du','\ud83d\udce3 Alle zum Gildenboss! Jetzt angreifen!');
  const who=GMEM.slice().sort(()=>Math.random()-.5).slice(0,4);who.forEach((g,i)=>setTimeout(()=>{if(GB.dead)return;const d=Math.round(gbHP(GB)*.015*g[1]*rnd(.8,1.3));gbHit(g[0],d);gbChat(g[0],pick(['Bin dabei! \u2694\ufe0f','Komme!','Los geht’s!','Ich hau rein!']));toast(g[2]+' '+g[0]+' greift an: '+fmt(d)+' Schaden');if(after)after();},1200+i*1500));}
let guildBattlePending=false;
function gbAttack(){
  calendar();const GB=gbEnsure();
  if(guildBattlePending||GB.tries<1||GB.dead)return;
  if(!(window.BE3D&&BE3D.ready)){toast('Kampf lädt noch …');return;}
  guildBattlePending=true;let started=false;
  const st=stats(),h=heroOf(),el=GB.el;
  closeModal();$('#meta').classList.add('off');
  BE3D.boss({mountKey:XIMG[S.extra.veh]||null,cskin:csk(),sups:S.sup.filter(Boolean).map(k=>HEROES[k]&&HEROES[k].m3).filter(Boolean),cs:combatStats(),bp:bpForBattle(),el,w:WB_ELS.indexOf(el),name:'Urzeit-Titan Stufe '+GB.lv,t:60,msg:'60 Sekunden für deine Gilde!',hero:h.m3||'schimpanse',st,fa:faForBattle(),weaponRar:S.weapon.rar,
    onStart:()=>{
      if(started)return true;
      calendar();if(GB!==S.guild.boss||GB.tries<1||GB.dead)return false;
      started=true;GB.tries--;saveGame();return true;
    },
    onEnd:r=>{
      guildBattlePending=false;
      if(!started){$('#meta').classList.remove('off');S.tab='gilde';render();openGuildSection('boss');return;}
      gbEnd(r);
    }
  }).catch(e=>{guildBattlePending=false;$('#meta').classList.remove('off');render();toast('Gildenboss konnte nicht geladen werden.');console.warn(e);});
}
function gbEnd(r){$('#meta').classList.remove('off');const G=S.guild,GB=gbEnsure();if(r.quit){S.tab='gilde';render();openGuildSection('boss');return;}const hp=gbHP(GB),d=Math.round(r.dmg*14);const before=GB.dealt;gbHit((pName()+' (du)'),d,1);
  contribute(1);G.xp+=20;G.coins+=40;addPxp(30);const pct=d/hp*100;saveGame();S.tab='gilde';render();
  const re=GMEM.slice().sort(()=>Math.random()-.5).slice(0,2);re.forEach((g,i)=>setTimeout(()=>gbChat(g[0],pick(GB_HIT)),600+i*900));
  const dv=document.createElement('div');dv.id='resOver';dv.innerHTML=`<div class="over"><div class="ocard"><h3 style="color:var(--gold)">${GB.dead?'\ud83c\udf89 Boss besiegt!':'Angriff beendet'}</h3><span class="sm muted">Urzeit-Titan Stufe ${GB.lv} · 60 Sekunden</span>
    <div class="gb-bar big"><i style="width:${(1-before)*100}%" class="old"></i><i style="width:${(1-GB.dealt)*100}%"></i><span class="num">${Math.round((1-GB.dealt)*100)} % Leben</span></div>
    <div class="card stack" style="text-align:left"><div class="row"><span class="grow">Dein Schaden</span><b class="num">${fmt(d)}</b></div><div class="row"><span class="grow">Anteil am Boss</span><b class="num">${pct.toFixed(1).replace('.',',')} %</b></div><div class="row"><span class="grow">Belohnung</span><b class="num">+40 \ud83e\ude99 · +20 Gilden-EP</b></div></div>
    <button class="btn gold" id="ovOk">Zur Gilde</button></div></div>`;$('#phone').appendChild(dv);dv.querySelector('#ovOk').onclick=()=>{dv.remove();if(GB.dead)gbVictory();else openGuildSection('boss');};}
function gbVictory(){const G=S.guild,GB=gbEnsure();if(!GB.dead)return;const rows=[...GB.log,[(pName()+' (du)'),GB.my]].sort((a,b)=>b[1]-a[1]),tot=rows.reduce((a,r)=>a+r[1],0)||1,me=rows.findIndex(r=>r[0]===(pName()+' (du)'));
  const coins=me===0?300:me<3?200:100;
  modal('\ud83c\udf89 Gemeinsamer Sieg!',`<div class="gb-win"><div class="gb-crown"><img src="img/gb_titan.webp" alt="" style="width:120px;height:120px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 3px var(--gold),0 6px 14px rgba(0,0,0,.5);filter:grayscale(.5) brightness(.8)"></div><b class="disp">Urzeit-Titan Stufe ${GB.lv} besiegt!</b><span class="sm muted">${rows.length} Mitglieder haben zusammen ${fmt(tot)} Schaden gemacht.</span></div>
    <div class="gb-pod">${rows.slice(0,3).map((r,i)=>`<div class="p${i}"><span class="g">${(GMEM.find(g=>g[0]===r[0])||[0,0,'\ud83d\udc12'])[2]}</span><b>${r[0]}</b><small class="num">${(r[1]/tot*100).toFixed(1).replace('.',',')} %</small><i>${i+1}</i></div>`).join('')}</div>
    <div class="card stack"><div class="row"><span class="grow">Dein Platz</span><b class="num">#${me+1} · ${(GB.my/tot*100).toFixed(1).replace('.',',')} %</b></div><div class="row"><span class="grow">Für alle</span><b class="num">500 \ud83e\ude99 · 2 Helden-Tickets</b></div><div class="row"><span class="grow">Platz-Bonus</span><b class="num">+${coins} \ud83e\ude99</b></div></div>
    <button class="btn gold" id="gbNext" style="width:100%;margin-top:10px">Belohnung holen · nächster Boss</button>`,b=>b.querySelector('#gbNext').onclick=()=>{if(!b.isConnected||!GB.dead)return;const before=rewardSnapshot();G.coins+=500+coins;S.ticketsH+=2;GB.lv++;GB.el=WB_ELS[(WB_ELS.indexOf(GB.el)+1)%8];GB.dealt=0;GB.claimed={};GB.my=0;GB.dead=0;GB.log=GMEM.slice(0,5).map(g=>[g[0],0]);GB.feed=[];gbChat('Lina','Neuer Boss: Stufe '+GB.lv+'! Auf geht’s \ud83d\udcaa');refreshTop();closeModal();S.gtab='boss';render();showRewards(before,'Gildenboss besiegt!');});}
function viewGilde(v){gbSim();if(S.guild.boss.dead)setTimeout(()=>{if(!document.querySelector('#modalRoot .scrim')&&!document.getElementById('resOver'))gbVictory();},300);const G=S.guild;G.lv=GL.filter(l=>G.xp>=l[0]).length;
  sceneView(v,'gilde','sc_gilde.webp',{home:G.gifts>0},k=>{
    if(k==='war'){if(typeof openFort==='function')openFort();}else openGuildSection(k);
  },`<div class="sc-top"><b>\ud83e\udd81 Dschungelkrone</b><span>Gildenstufe ${G.lv} · \ud83e\ude99 ${fmt(G.coins)}</span></div>`);}
/* ---------- Mine: Texturen und Grab-Effekte ---------- */
function mineTexCss(){if(document.getElementById('mineTex'))return;const mk=(base,dots,cracks,seed)=>{const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');let sd=seed;const R=(a,b)=>{sd=(sd*16807)%2147483647;return a+(sd/2147483647)*(b-a);};
    g.fillStyle=base;g.fillRect(0,0,96,96);for(let i=0;i<140;i++){g.fillStyle=`rgba(${dots[0]+R(-25,25)|0},${dots[1]+R(-25,25)|0},${dots[2]+R(-20,20)|0},${R(.25,.6)})`;g.beginPath();g.ellipse(R(0,96),R(0,96),R(2,9),R(1.5,6),R(0,3),0,7);g.fill();}
    for(let i=0;i<14;i++){g.fillStyle=`rgba(255,255,255,${R(.08,.18)})`;g.beginPath();g.arc(R(0,96),R(0,96),R(1,2.5),0,7);g.fill();}
    if(cracks){g.strokeStyle='rgba(30,30,40,.35)';g.lineWidth=2;for(let i=0;i<5;i++){let x=R(0,96),y=R(0,96);g.beginPath();g.moveTo(x,y);for(let k=0;k<3;k++){x+=R(-20,20);y+=R(-20,20);g.lineTo(x,y);}g.stroke();}}
    return c.toDataURL('image/png');};
  const rows=[0,1,2,3,4].map(r=>{const k=1-r*.07;const d=[Math.round(150*k),Math.round(98*k),Math.round(58*k)];return `#meta .mc.dirt.r${r}{background-image:url(${mk(`rgb(${d})`,d,false,11+r)})}`;}).join('');
  const st=`#meta .mc.stone{background-image:url(${mk('#8c8a94',[150,148,160],true,77)})}`;const css=document.createElement('style');css.id='mineTex';css.textContent=rows+st;document.head.appendChild(css);}
let fxL=null;const fxLayer=()=>{if(!fxL||!fxL.isConnected){fxL=document.createElement('div');fxL.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden';document.body.appendChild(fxL);}return fxL;};
function thud(big){window.SoundManager?.play(big?'mineHeavy':'mine');}
function digFx(rects,kinds,mode,hitR){const L=fxLayer();const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let IMP=0;if(hitR&&mode==='pick'||mode==='hit'){const r=hitR||rects[0];if(r){
    /* Spitze der Hacke (82 % / 50 % im Bild) trifft beim Einschlag (+25°) genau die Blockmitte; Drehpunkt = Griffende (22 % / 88 %) */
    const Z=Math.max(46,r.width*1.25),cx=r.left+r.width/2,cy=r.top+r.height/2,px=cx-.705*Z,py=cy+.09*Z;
    const p=document.createElement('img');p.src='img/icons/tool_pickaxe.webp';p.style.cssText=`position:absolute;left:${px-.22*Z}px;top:${py-.88*Z}px;width:${Z}px;height:${Z}px;transform-origin:22% 88%;z-index:2;filter:drop-shadow(0 4px 2px rgba(0,0,0,.35))`;L.appendChild(p);IMP=RM?0:170;
    p.animate([{transform:'rotate(-55deg)',opacity:0},{transform:'rotate(-70deg)',opacity:1,offset:.3},{transform:'rotate(25deg)',offset:.5,easing:'ease-out'},{transform:'rotate(14deg)',offset:.62},{transform:'rotate(25deg)',offset:.72},{transform:'rotate(18deg)',opacity:1,offset:.85},{transform:'rotate(10deg)',opacity:0}],{duration:340,easing:'ease-in'}).onfinish=()=>p.remove();
    const tile=[...document.querySelectorAll('#meta .mc')].find(e=>{const q=e.getBoundingClientRect();return Math.abs(q.left-r.left)<2&&Math.abs(q.top-r.top)<2;});if(tile){const t=tile;t&&setTimeout(()=>t.animate([{transform:'translate(0,0)'},{transform:'translate(2px,2px) scale(.96)'},{transform:'translate(-1px,0)'},{transform:'none'}],{duration:180}),IMP);}}}
  const rest=()=>{
  triggerHaptic(mode==='bomb'?'success':'medium');thud(mode==='bomb');
  const COL={erde:['#9a6234','#7a4a26','#b07a46','#5a3a20'],stein:['#9a98a4','#74727e','#c0bec8','#5a5864'],erz:['#9a98a4','#5ac8ff','#74727e'],kristall:['#b47dff','#d8a0ff','#7a5ad8'],juwel:['#4cc8ff','#bff0ff','#9a98a4'],truhe:['#9a6234','#ffc93a','#7a4a26']};
  if(mode==='bomb'&&rects.length){const xs=rects.map(r=>r.left+r.width/2),ys=rects.map(r=>r.top+r.height/2),cx=xs.reduce((a,b)=>a+b)/xs.length,cy=ys.reduce((a,b)=>a+b)/ys.length;const f=document.createElement('i');f.style.cssText=`position:absolute;left:${cx-90}px;top:${cy-90}px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,#fff 0,#ffe27a 25%,#ff8a2a 50%,rgba(255,80,0,0) 70%)`;L.appendChild(f);f.animate([{transform:'scale(.2)',opacity:1},{transform:'scale(1.4)',opacity:0}],{duration:520,easing:'ease-out'}).onfinish=()=>f.remove();
    const root=document.querySelector('#meta .sheet');root&&root.animate([{transform:'translate(0,0)'},{transform:'translate(-6px,4px)'},{transform:'translate(6px,-3px)'},{transform:'translate(-4px,2px)'},{transform:'translate(0,0)'}],{duration:320});}
  rects.forEach((r,ri)=>{if(!r)return;const cols=COL[kinds[ri]]||COL.erde,cx=r.left+r.width/2,cy=r.top+r.height/2,n=RM?0:(mode==='hit'?5:kinds[ri]==='stein'?12:10);
    const du=document.createElement('i');du.style.cssText=`position:absolute;left:${cx-r.width*.7}px;top:${cy-r.height*.7}px;width:${r.width*1.4}px;height:${r.height*1.4}px;border-radius:50%;background:radial-gradient(circle,${mode==='hit'?'rgba(220,220,230,.6)':'rgba(190,150,100,.75)'} 0,rgba(160,120,80,0) 65%)`;L.appendChild(du);
    du.animate([{transform:'scale(.3)',opacity:.9},{transform:'scale(1.3)',opacity:0}],{duration:520,easing:'ease-out'}).onfinish=()=>du.remove();
    for(let k=0;k<n;k++){const sz=4+Math.random()*(mode==='hit'?5:9),q=document.createElement('i'),c=cols[k%cols.length];const pts=Math.random()<.5?'polygon(50% 0,100% 40%,80% 100%,15% 90%,0 35%)':'polygon(20% 0,100% 20%,85% 85%,30% 100%,0 60%)';
      q.style.cssText=`position:absolute;left:${cx+(Math.random()-.5)*r.width*.6}px;top:${cy+(Math.random()-.5)*r.height*.6}px;width:${sz}px;height:${sz}px;background:${c};clip-path:${pts};box-shadow:inset -2px -2px 0 rgba(0,0,0,.25)`;L.appendChild(q);
      const vx=(Math.random()-.5)*(mode==='bomb'?320:200),vy=-(80+Math.random()*(mode==='bomb'?260:160)),G=900,T=.55+Math.random()*.35,rot=(Math.random()-.5)*900,fr=[];for(let s2=0;s2<=8;s2++){const t=T*s2/8;fr.push({transform:`translate(${vx*t}px,${vy*t+G*t*t/2}px) rotate(${rot*t}deg)`,opacity:s2<6?1:1-(s2-5)/3});}
      q.animate(fr,{duration:T*1000,easing:'linear'}).onfinish=()=>q.remove();}});};
  IMP?setTimeout(rest,IMP):rest();}
function lootFx(out,r){const L=fxLayer();out.slice(0,3).forEach((t,i)=>{const d=document.createElement('div');d.textContent=t;d.style.cssText=`position:absolute;left:${r.left+r.width/2}px;top:${r.top}px;transform:translateX(-50%);white-space:nowrap;font:900 13px Nunito,sans-serif;color:#fff;padding:3px 10px;border-radius:10px;background:linear-gradient(180deg,#36419a,#1d2460);box-shadow:0 0 0 2px #0a0c28,0 0 0 4px #ffc93a`;L.appendChild(d);
  d.animate([{transform:'translate(-50%,10px) scale(.5)',opacity:0},{transform:'translate(-50%,-26px) scale(1.1)',opacity:1,offset:.25},{transform:'translate(-50%,-40px) scale(1)',opacity:1,offset:.75},{transform:'translate(-50%,-70px) scale(.9)',opacity:0}],{duration:1500,delay:i*180,easing:'ease-out',fill:'backwards'}).onfinish=()=>d.remove();});}
/* Patrouille: Gold pro Minute wächst mit dem Kapitel (wie die Level-Truhen: +15 % je Kapitel) */
const patGold=()=>38*(1+(S.ch-1)*.15);
const offlineHours=()=>S.priv?24:12;
function offlineMin(){return Math.max(0,Math.min(offlineHours()*60,Math.floor((Date.now()-S.offline)/60000)));}
function patrolReward(minutes,carry=0){
  return {gold:Math.round(minutes*patGold()),ham:Math.floor((minutes+carry%20)/20),tk:Math.floor((minutes+carry)/60)};
}
function grantPatrol({gold,ham,tk}){
  S.gold+=gold;S.hammers+=ham;S.faT+=tk;
}


/* ---------- Hauptmissionen: endlose Zielkette, immer genau ein nächstes Ziel ---------- */
const lvName=g=>{let ch=1,L=g;while(L>=lvPer(ch)){L-=lvPer(ch);ch++;}return ch+'-'+(L+1);};
const MQK=[
  ['lvl',()=>gIdx(S.ch,S.lvl),(c,t)=>c+3+Math.min(4,Math.floor(t/2)),g=>'Schaffe Level '+lvName(g-1),'\u2694\ufe0f'],
  ['fa',()=>S.pz.fa,(c,t)=>c+10*(1+Math.min(3,t)),g=>'Fähigkeiten ziehen ('+g+' gesamt)','\ud83d\udcdc'],
  ['kk',()=>stats().kk,(c,t)=>Math.ceil(c*1.12/500)*500,g=>'Erreiche '+fmt(g)+' Kampfkraft','\ud83d\udcaa'],
  ['up',()=>S.gear.reduce((a,x)=>a+x.lvl,0),(c,t)=>c+5+t,g=>'Rüstung aufwerten ('+g+' Stufen gesamt)','\ud83d\udee1\ufe0f'],
  ['plv',()=>S.lv,(c,t)=>c+1,g=>'Erreiche Spielerlevel '+g,'\u2b50'],
  ['begl',()=>S.zl?.begl??S.pz.begl??0,(c,t)=>c+5,g=>'Begleiter ziehen ('+g+' gesamt)','\ud83d\udc1d']];
const MQR=[['\ud83d\udc8e',t=>30+t*5,n=>S.dia+=n],['\ud83d\udcdc',t=>5+t,n=>S.faT+=n],['\ud83d\udfe1',t=>5000+t*2500,n=>S.gold+=n],['\ud83d\udd29',t=>15+t*3,n=>S.stones+=n],['\ud83c\udf9f\ufe0f',t=>2+Math.floor(t/3),n=>S.ticketsB+=n],['\ud83c\udfab',t=>1+Math.floor(t/3),n=>S.ticketsH+=n]];
function mq(){if(!S.mq||S.mq.goal==null){const i=S.mq?S.mq.i:0,k=MQK[i%MQK.length],t=Math.floor(i/MQK.length);S.mq={i,goal:k[2](k[1](),t)};}
  const i=S.mq.i,k=MQK[i%MQK.length],t=Math.floor(i/MQK.length),r=MQR[i%MQR.length],cur=k[1]();
  return {i,k,cur,goal:S.mq.goal,done:cur>=S.mq.goal,tx:k[3](S.mq.goal),g:k[4],rw:[r[0],r[1](t),r[2]]};}
function mqClaim(){const m=mq();if(!m.done){const go={kk:'ausr',up:'ausr',fa:'zieh',begl:'zieh'}[m.k[0]];
    if(go){
      if(go==='ausr')S.asub='ruest';
      S.tab=go;render();
      if(go==='zieh')$('#view .bn-'+m.k[0])?.scrollIntoView({block:'center'});
      toast(m.tx);
    }else toast(m.k[0]==='plv'?'Jedes Level bringt Spieler-EP':'Starte das nächste Level!');return;}
  const before=rewardSnapshot();m.rw[2](m.rw[1]);S.mq={i:m.i+1};mq();saveGame();render();showRewards(before,'Mission '+(m.i+1)+' geschafft!');}
function mqTag(){const m=mq(),p=Math.max(0,Math.min(1,m.cur/m.goal));
  return `<button class="mqtag ${m.done?'ok':''}" id="mqT"><span class="mq-g">${m.g}</span><span class="mq-b"><b>Mission ${m.i+1}: ${m.tx}</b><span class="mq-bar"><i style="width:${p*100}%"></i></span></span><span class="mq-r">${m.done?'Abholen!':m.rw[0]+' '+fmt(m.rw[1])}</span></button>`;}
function syncRewardDots(){
  const set=(sel,on)=>{const b=document.querySelector(sel);if(!b)return;const d=b.querySelector('.dot');if(on&&!d){const dot=document.createElement('i');dot.className='dot';b.appendChild(dot);}else if(!on&&d)d.remove();};
  set('#view [data-m="tagesshop"]',!S.freePack);
  set('#view [data-m="offline"]',offlineMin()>0);
  set('#view [data-m="daily"]',dailyDot());
  set('#view [data-m="rad"]',S.wheel.free);
  set('#view [data-m="beutel"]',S.bag.truheG+S.bag.truheJ>0);
  updateMailDot();
}
const achievementRows=()=>[['a','100 Story-Gegner besiegen',S.storyKills,100,'Kampf'],['b','Kapitel 3 abschließen',S.ch>3?1:0,1,'Story'],['c','5 Helden sammeln',Object.keys(S.owned).length,5,'Sammlung'],['d','Mine: 200 m tief',S.mine.depth,200,'Mine'],['e','Spielerlevel 15',S.lv,15,'Level'],['f','10 Arena-Siege',S.arena.log.filter(l=>l[0]).length,10,'Arena'],['g','50 Teile schmieden',S.forgedItems,50,'Ausrüstung'],['h','Weltboss: 50k Schaden',S.wb.best,50000,'Weltboss']];
function dailyDot(){try{const n=Object.keys(S.dailyClaimed).length;return achievementRows().some(a=>a[2]>=a[3]&&!S.achClaimed2[a[0]])||S.weekly.some((w,i)=>w[1]>=w[2]&&!S.wkClaimed[i])||Array.from({length:S.login.day},(_,i)=>i+1).some(d=>!S.login.claimed[d])||S.dailies.some((d,i)=>d[1]>=d[2]&&!S.dailyClaimed[i])||[3,6,9].some(c=>n>=c&&!S.dcm[c]);}catch(e){return false;}}
const forestCast=['schimpanse','luchs','otter'];
function friendPending(){return S.ch>1&&!S.forestFriend;}
const campTalk=[
  ['Ich habe immer wieder geklopft. Hast du mich gehört?','Ich weiß. Die letzten drei Schläge waren von mir.'],
  ['Unter meinem Schal ist noch Platz für dich.','Lass eine Ecke frei. Für den Heimweg.'],
  ['Da war noch eine Stimme in der Muschel. Kennst du sie?','Sie hat früher immer für mich gesungen.'],
  ['Soll ich den Handschuh tragen?','Nur bis zur Brücke. Dann möchte ich ihn selbst halten.'],
  ['Die Glocke klingt wie ein winziger Löffel.','Lumi hat uns damit zum Frühstück gerufen.'],
  ['Du kannst auf meiner Schulter schlafen.','Weck mich, wenn der Wind nach Zuhause riecht.'],
  ['Drei kurze Blitze. Dann eine Pause.','Unser Geheimzeichen! Sie hat es nicht vergessen.'],
  ['Wer fliegt heute voraus?','Heute bleiben wir nebeneinander.']
];
function meeting(i,key){
  const k=HEROES[key]?key:S.main;
  const [line,reply]=campTalk[i];
  return `<div class="meeting">
    <div><img src="${heroArt(k)}" alt=""><p><b>${HEROES[k].n}</b>${line}</p></div>
    <div><i class="pipLight" aria-hidden="true"></i><p><b>Pip</b>${reply}</p></div>
    ${i===7?'<div><i class="pipLight lumi" aria-hidden="true"></i><p><b>Lumi</b>Und wenn einer müde wird, warten die anderen.</p></div>':''}
  </div>`;
}
function welcomeFriend(k){
  const team=k==='team',guest=team?forestCast.find(x=>x!==S.main):k;
  modal(team?'Alle wieder da':HEROES[k].n+' ist frei!',`
    <div class="reunion"><img src="${heroArt(S.main)}" alt=""><i class="pipLight"></i><img src="${heroArt(guest)}" alt=""></div>
    ${meeting(0,guest)}
    <p class="sm">${team?'Alle drei sind vereint. Du erhältst zwei Helden-Tickets.':HEROES[k].n+' kann dich jetzt im Kampf unterstützen.'}</p>
    <button class="btn gold" id="backTogether">Gemeinsam weiter</button>`,body=>{
      body.querySelector('#backTogether').onclick=closeModal;
      window.SFX?.greet(HEROES[guest].m3);
    });
}
function rescue(){
  if(!friendPending())return;
  const missing=forestCast.filter(k=>!S.owned[k]);
  modal('Die Lichtung ist frei',`<p>Hinter Donnerkongs Tor raschelt es. „Du bist wirklich zurückgekommen!“</p>
  <div class="stack">${missing.length?missing.map(k=>`<button class="btn row" data-rescue="${k}"><img width="48" height="48" src="img/h_${HEROES[k].m3}.webp" alt="">${HEROES[k].n} retten</button>`).join(''):'<button class="btn" data-rescue="team">Alle vereint · 2 Helden-Tickets</button>'}</div>`,b=>{
    b.querySelectorAll('[data-rescue]').forEach(x=>x.onclick=()=>{
      const k=x.dataset.rescue;if(!friendPending())return;
      if(k==='team'&&!missing.length)S.ticketsH+=2;
      else if(missing.includes(k)&&!S.owned[k]){
        S.owned[k]=1;
        S.fa[HEROES[k].sig]??={q:0,st:0,fr:0};
      }else return;
      S.forestFriend=k;saveGame();closeModal();render();
      welcomeFriend(k);
    });
  });
}
const forestLines=[
  'Die Käfer sind am Tor. Hilf mir!',
  'Pip klopft am Tor. Sein Licht ist aus!',
  'Zwei Kräfte, ein Element. Versuch es!',
  'Flügel über den Bäumen! Schau nach oben.',
  'Die Spur führt zum Bambushain.',
  'Der Bambus durchbohrt ganze Reihen.',
  'Diese Pfotenabdrücke kenne ich …',
  'Sie führen bis zum alten Tor.',
  'Da! Ein Hilferuf hinter dem Tor!',
  'Halt durch! Wir holen dich da raus.'
];
const forgeLines=[
  'Pip friert. Wer hat die Glut versteckt?',
  'Schau! Glühende Spuren im Staub.',
  'Sie führen zur alten Brücke.',
  'Vorsicht, die Planken glühen!',
  'Da drüben! Etwas huscht in die Höhle.',
  'Hörst du das Niesen?',
  'Bei jedem Nieser sprühen Funken!',
  'Eine Schuppe. Sie ist noch warm.',
  'Er hat die Glut im Maul!',
  'Hol die Glut für die Schmiede zurück!'
];
const travelLines=[forestLines,forgeLines,
  ['Pip hat eine Flaschenpost entdeckt!','Da steckt eine Karte drin!','Folge den rosa Seerosen.','Der Steg ist verschwunden.','Der Nebel schluckt jede Spur.','Hörst du die kleine Glocke?','Sie klingt unter dem Wasser.','Da! Das Dach des Pavillons!','Ein Schuppenschwanz am Steg …','Befreien wir den Pavillon!'],
  ['Die Brücke hängt schief.','Jemand hat die Seile gelöst.','Hier liegt ein Stück davon.','Pfoten im roten Sand!','Der ganze Fels vibriert.','Das Seil führt in den Spalt.','Ziehen wir zusammen!','Etwas zieht zurück …','Ein Finger aus Stein!','Golem, lass das Seil los!'],
  ['Lumis Handschuh! Wo steckt sie?','Ganz schön groß für eine Pfote.','Eine Spur führt bergauf.','Das Eis knackt unter uns.','Siehst du das Nordlicht?','Da oben leuchtet ein Fenster.','Jemand winkt uns zu!','Die Tür ist zugeschneit.','Ein Rüssel ragt aus dem Schnee.','Machen wir den Eingang frei!'],
  ['Ohne Wind schafft Pip es nicht.','Dabei weht so viel Wind!','Sand rieselt aus dem Getriebe.','Der Boden hebt sich …','Schnell, auf die Steine!','Ein Tunnel unter der Mühle!','Da unten knirscht es.','Jetzt wackelt das ganze Haus.','Achtung, er taucht gleich auf!','Rettet das Mühlrad!'],
  ['Pip sucht ein Stück Sonne für Lumi.','Eine goldene Feder!','Sie zeigt zur großen Treppe.','Noch eine, hinter der Säule.','Die Federn werden heiß.','Ein Flügelschlag über uns!','Die Sonne wird dunkel.','Siehst du die Glut im Nest?','Aus der Asche steigt ein Vogel.','Bring das Licht zurück!'],
  ['Drei Laternen sind erloschen.','Folge den blauen Funken.','Hier ist der erste Docht.','Eine Laterne leuchtet wieder!','Zwei Augen im Wasser …','Die zweite Flamme brennt!','Die letzte Laterne fehlt.','Drei Schatten, ein Körper.','Die Hydra bewacht das Licht.','Lumi ist in der Laterne! Hilf ihr!']
];
const finales=['','Das Schmiedefeuer lodert wieder!','Der Steg ist wieder frei!','Die Brücke hält!','Die Tür ist frei!','Die Mühle dreht sich!','Die Sonnenuhr läuft wieder!','Alle drei Laternen leuchten!'];
// Die acht Trophäen gehören zum ersten Durchlauf. Der Kapitelstand genügt als Nachweis.
const relics=[
  ['Donnertrommel','Pip, das kleinste Glühwürmchen der Lichtung, hat sein Licht verloren. Seitdem klopft es nachts am Tor. Wer antwortet aus dem Dschungel?',
   'Donnerkong legt die Trommel vor Pip. „Ich habe dich gehört. Wir alle haben dich gehört.“ Auf dem Fell glimmt der Abdruck eines Hammers.'],
  ['Gluthammer','Die Trommel ruft nach dem Schmied. Doch in der Esse liegt nur kalte Asche. Pip kriecht in deine Tasche und zittert.',
   'Der Salamander niest die letzte Glut aus. Der Schmied schlägt den Hammer auf den Amboss. Im Funkenregen hörst du das Rauschen des Meeres.'],
  ['Gezeitenmuschel','„Vielleicht ist mein Licht ins Wasser gefallen“, flüstert Pip. Eine Flaschenpost führt euch zum versunkenen Steg.',
   'In der Muschel hörst du Pips Stimme. Dann eine zweite. Sie ruft aus einer Schlucht weit hinter dem Nebel.'],
  ['Felsenfaust','Jenseits der Brücke ruft jemand um Hilfe. Pip will vorausfliegen. Doch der Golem hält das letzte Seil fest.',
   'Der Golem öffnet seine Faust. Darin liegt ein winziger Handschuh. „Das ist der von meiner Schwester Lumi!“, ruft Pip.'],
  ['Frostglocke','Lumis Spuren enden vor einer zugeschneiten Tür. Die Glocke dahinter ist eingefroren. Das Mammut scharrt schon im Schnee.',
   'Die Tür springt auf. Ein Mäuschen gibt euch Lumis Glocke. „Sie wollte die Mühle retten. Damit der Wind euch nach Hause trägt.“'],
  ['Windrad','Ohne Wind kommt Pip kaum noch voran. Du trägst es bis zur Mühle. Unter euren Füßen knirscht der Sand.',
   'Das kleine Windrad dreht sich. Es zeigt geradewegs nach oben. Am Himmel zieht ein goldener Vogel seine Kreise.'],
  ['Sonnenfeder','Pip hält sich an deinem Ohr fest. „Wenn wir schon so hoch oben sind, könnten wir ein Stück Sonne mitnehmen?“',
   'Der Phönix schenkt Pip eine Feder. In ihrem Licht seht ihr unter den Wolken drei Laternen. Eine blinkt in Pips altem Klopfrhythmus.'],
  ['Heimlicht','Die Hydra hat die letzte Laterne umschlungen. Aus ihrem Inneren hörst du drei leise Schläge. Pip klopft zurück.',
   'Lumi purzelt aus der Laterne. Pip schließt sie in die Arme. Erst leuchtet ein winziger Punkt, dann der ganze Sumpf. Auf dem Heimweg fliegen zwei kleine Lichter vor dir her.']
];
function relicIcon(i){
  return `<i class="relicIcon" aria-hidden="true" style="background-position:${i%4*100/3}% ${i<4?0:100}%"></i>`;
}
// Erstbegegnung und Folgetrophäen werden auch für alte Kapitelstände anerkannt.
function sagaProgress(){
  const count=Math.min(S.ch-1,relics.length);
  const daily=S.sagaDay!==S.calendarDay&&S.dailies[0][1]>0?5:0;
  const trophies=Math.max(0,count-S.sagaCount)*20+(count>0&&!S.sagaCount?40:0);
  const k=S.owned[S.starter]?S.starter:S.main;
  return {count,daily,trophies,total:daily+trophies,k};
}
// Ein Fund pro Welt. Der höchste erreichte Level genügt auch für alte Profile.
const visitors=[
  ['waschbaer','Die Karte im Baumstumpf','Ich kenne einen kürzeren Weg ins Dorf!','Hab den Weg markiert. Diesmal auf beiden Seiten der Bäume.'],
  ['wildschwein','Der warme Kiesel','Ein Stein, der nie kalt wird. Für eure Küche!','Der Stein hält die Suppe warm. Wer möchte noch eine Kelle?'],
  ['biber','Die kleine Fähre','Steig ein! Pip darf das Ruder halten.','Pip hat uns im Kreis gefahren. Wir sind alle noch mal eingestiegen.'],
  ['kaenguru','Die singende Brücke','Hörst du, wie die Seile im Wind singen?','Das Lied von der Brücke klappt auch mit einer Wäscheleine.'],
  ['robbe','Die Spur im Schnee','Zwei kleine Flügel haben hier im Schnee gelegen.','Ich habe die Spuren für Pip abgezeichnet.'],
  ['adler','Der verlorene Drachen','Dein Papierdrache hängt an meinem Horn!','Der Kleine fliegt jetzt höher als ich.'],
  ['hirsch','Der goldene Mittag','Ein Sonnenstrahl hat sich in meinem Geweih verfangen.','Ich hab den Strahl bis zum Dorf getragen. Jetzt wärmt er die Bank.'],
  ['wolf','Das Licht am Steg','Bleib bei mir. Ich kenne jede morsche Planke.','Wir haben die letzte Planke ersetzt. Heute geht keiner baden.']
];
function visitCount(){
  return Math.min(visitors.length,S.ch-1+(S.lvl>7?1:0));
}
function fieldNotes(w){
  const [k,title,words]=visitors[w],won=S.ch>w+1,found=w<visitCount();
  const el=WINFO[w][2],counter=Object.keys(ELEM).find(a=>window.BE3D?.elemMul?.(a,el)>1);
  const weak=Object.keys(ELEM).find(a=>window.BE3D?.elemMul?.(a,el)<1);
  return `<div class="fieldNotes">
    ${counter?`<div class="matchup"><b>${ELEM[counter].n} +15 %</b>${weak?' · '+ELEM[weak].n+' −10 %':''} · Heldenschaden</div>`:''}
    ${won?`<details><summary>${relicIcon(w)}${relics[w][0]} · Erinnerung</summary><p>${relics[w][2]}</p></details>`:''}
    ${found?`<details class="encounter"><summary><img src="${heroArt(k)}" alt="">${title}</summary><p>${HEROES[k].n} · „${words}“</p></details>`:
      `<div class="trace">Geheime Spur · Gewinne ${w+1}-7</div>`}
  </div>`;
}
function sagaGoals(){
  const {count,daily,trophies,total,k}=sagaProgress(),max=S.owned[k]>=HMAX;
  const unit=max?'Diamanten':'Fragmente';
  const need=max?0:Math.max(0,HSTAR[S.owned[k]]-(S.hfr[k]||0));
  const next=need===0?'Aufstieg bereit':need<=total?'Nach dem Abholen aufwertbar':'Noch '+need+' bis '+(S.owned[k]+1)+' ★';
  const activity=daily?'Heute geschafft · +5':S.sagaDay===S.calendarDay?'Heute abgeholt ✓':'Heute ein Story-Level gewinnen · +5';
  const boss=trophies?'Trophäen · +'+trophies:count===8?'Alle Trophäen gesammelt ✓':'Sieg in '+(count+1)+'-10 · +'+(count?20:60);
  return `<div class="sagaGoals">
    <img src="${heroArt(k)}" alt="">
    <div><b>${max?'Maximalrang':HEROES[k].n} · ${unit}</b><br>${activity}<br>${boss}${max?'':'<br><strong>'+next+'</strong>'}</div>
    ${total?`<button id="sagaClaim" class="btn gold">+${total} ${unit} abholen</button>`:
      `<button id="sagaHero" class="btn small blue">${heroCan(k)?'Stern aufwerten':'Heldenprofil'}</button>`}
    </div>`;
}
function sagaClaim(selected){
  if(calendar()){render();chronicle(selected);return;}
  const {count,daily,total,k}=sagaProgress();
  if(!total)return;
  const before=rewardSnapshot();S.sagaCount=Math.max(S.sagaCount,count);
  if(daily)S.sagaDay=S.calendarDay;
  const max=S.owned[k]>=HMAX;
  if(max)S.dia+=total;
  else S.hfr[k]=(S.hfr[k]||0)+total;
  saveGame();render();chronicle(selected);showRewards(before,'Chronik-Belohnung');
}
function chronicle(selected=Math.min(S.ch-1,7)){
  zlEnsure();
  const count=Math.min(S.ch-1,8),won=selected<count;
  const [name,opening,ending]=relics[selected],world=WINFO[selected];
  modal('Pips Heimweg',`<div class="chronicle">
    <div class="relicGrid">${relics.map(([n],i)=>`<button data-relic="${i}" aria-label="Welt ${i+1} · ${n}" aria-pressed="${i===selected}" ${i>count?'disabled':''}>
      ${relicIcon(i)}<small>${i<count?'✓':i+1}</small></button>`).join('')}</div>
    <div class="sagaScene" style="--vista:url(img/${['donnerlichtung','glutvulkan'][selected]||'heim'+(selected+1)}.webp)">
      <b>${selected+1} · ${world[1]}</b>${relicIcon(selected)}
      <strong>${name}</strong><small>${won?'Gesammelt · '+count+'/8':'Besiege '+world[3]+' in '+(selected+1)+'-10'}</small>
    </div>
    ${sagaGoals()}
    <div class="card sagaText"><p>${opening}</p>${won?`<p>${ending}</p>`:''}</div>
    ${won&&(selected>0||S.forestFriend)?meeting(selected,S.forestFriend):''}
    ${won&&selected<7?`<button class="btn gold" data-relic="${selected+1}">Weiter · ${WINFO[selected+1][1]}</button>`:''}
    </div>`,body=>{
      body.querySelectorAll('[data-relic]').forEach(b=>b.onclick=()=>chronicle(+b.dataset.relic));
      const claim=body.querySelector('#sagaClaim');
      if(claim)claim.onclick=()=>{if(claim.isConnected)sagaClaim(selected);};
      else body.querySelector('#sagaHero').onclick=()=>heroDetail(sagaProgress().k);
    });
}
const returnLines=[
  'Pip trommelt. Der Dschungel antwortet.',
  'Lumi wärmt sich am Schmiedefeuer.',
  'Zwei Lichter spiegeln sich im Wasser.',
  'Die Brücke hält. Auch bei Gegenwind.',
  'Zwei winzige Spuren im Neuschnee!',
  'Vom Mühlrad winken Pip und Lumi.',
  'Pip putzt die goldene Feder.',
  'Heute leuchten fünf Laternen.'
];
// Erst die Bestätigung wechselt den Haupthelden, Blättern bleibt eine Vorschau.
function heroClearing(selected=S.main){
  const keys=Object.keys(HEROES).filter(k=>S.owned[k]>0);
  let index=keys.indexOf(selected);
  if(index<0)return;
  PENDM=()=>heroClearing(keys[index]);
  modal('Meine Helden','',body=>{
    body.classList.add('heroClearing');
    function showHero(){
      const k=keys[index],h=HEROES[k],el=ELEM[h.el],skill=faOf(h.sig);
      const active=k===S.main,swap=S.sup.includes(k),stars=S.owned[k];
      const lines=heroTales[h.m3]?.slice(1)||[greetings[h.m3]||'Ich bin bereit!'];
      body.style.setProperty('--aura',el.c);
      body.innerHTML=`
        <div class="hcTitle" aria-live="polite"><small>${el.n} · ${rankNames[formRank(k)]} · ${stars} ★</small>
          <div>${h.n}</div></div>
        <div class="hcStage">
          <img class="hcStill" src="${heroArt(k)}" alt="">
          <canvas aria-label="${h.n} drehen"></canvas>
          ${keys.length>1?`<button data-step="-1" aria-label="Vorheriger Held">‹</button>
            <button data-step="1" aria-label="Nächster Held">›</button>`:''}
        </div>
        <small class="hcHint">${index+1} / ${keys.length}</small>
        <div class="hcQuote">„${lines[0]}“</div>
        <div class="hcSkill">${skill[3]}<span><b>${skill[1]}</b>${skill[4]}</span></div>
        <div class="hcRole">${active?'Dein Hauptheld':swap?heroOf().n+' übernimmt den Unterstützerplatz.':'Als Hauptheld einsetzen?'}</div>
        <div class="hcActions"><button class="btn blue" id="hcRank">${heroCan(k)?'Aufwerten':'Ränge'}</button>
          <button class="btn gold" id="hcSelect">${active?'Zurück':swap?'Tauschen':'Einsetzen'}</button></div>`;
      window.SFX?.greet(h.m3);
      const cv=body.querySelector('canvas'),stage=body.querySelector('.hcStage');
      // Beim schnellen Blättern nur das zuletzt gewählte Modell laden.
      setTimeout(()=>{
        if(!cv.isConnected||!window.BE3D?.ready)return;
        BE3D.heroView(cv,h.m3,{cskin:csk()}).then(()=>{
          if(!cv.isConnected)return;
          body.querySelector('.hcStill').hidden=true;
          body.querySelector('.hcHint').textContent+=' · Zum Drehen ziehen';
        }).catch(()=>cv.remove());
      },180);
      let line=0,start;
      stage.onpointerdown=e=>{start=e.clientX;};
      stage.onclick=e=>{
        if(e.target.closest('button')||Math.abs(e.clientX-start)>8)return;
        window.SFX?.greet(h.m3);
        body.querySelector('.hcQuote').textContent='„'+lines[++line%lines.length]+'“';
      };
      body.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>{
        index=(index+Number(btn.dataset.step)+keys.length)%keys.length;
        showHero();
        body.querySelector('[data-step="'+btn.dataset.step+'"]').focus({preventScroll:true});
      });
      body.querySelector('#hcRank').onclick=()=>heroDetail(k);
      body.querySelector('#hcSelect').onclick=()=>{
        if(!active&&S.owned[k]){
          S.sup=S.sup.map(s=>s===k?S.main:s);
          S.main=k;saveGame();render();
        }
        closeModal();$('#friend')?.focus({preventScroll:true});
      };
    }
    showHero();
  });
}

let villagePreload;
function warmVillage(){if(!villagePreload){villagePreload=new Image();villagePreload.decoding='async';villagePreload.src='img/dorftal.webp';villagePreload.decode?.().catch(()=>{});}}
function viewHome(v){
  warmVillage();
  const first=S.ch===1,world=(S.ch-1)%8+1,quiet=S.homeLayoutSet&&!S.fullHome;
  v.dataset.land=world>=3?String(world):'';
  v.dataset.volcano=world===2?'yes':'no';
  v.dataset.jungle='yes';
  const storyLine=S.ch<=8?travelLines[world-1][S.lvl-1]:
    isBossLv(S.lvl)?chInfo(S.ch)[3]+' kehrt zurück!':returnLines[world-1];
  const h=heroOf(),el=elOf();
  const ready=FT.some(f=>S.ftue.c[f[0]]&&!S.ftue.cl[f[0]]);
  const goal=friendPending()?'<button class="tag sm ftuetag" id="rescue">Freund retten</button>':ready||first&&S.lvl===1?`<button class="tag sm ftuetag" data-m="ftue">${ready?'Startgeschenk abholen':'Verteidige die Lichtung'}</button>`:mqTag();
  const om=offlineMin();
  v.innerHTML=`<div class="home ${quiet?'calm':''}">
   <div class="side">
     <button class="sbtn" data-m="events"><span class="g"><img class="ii" src="img/icons/item_gift_pack.webp" alt=""></span>Events</button>
     <button class="sbtn" data-m="tagesshop"><span class="g"><img class="ii" src="img/icons/nav_shop.webp" alt=""></span>Shop${S.freePack?'':'<i class="dot"></i>'}</button>
     <button class="sbtn" data-m="pass"><span class="g"><img class="ii" src="img/i_crown.webp" alt=""></span>Pässe</button>
     <button class="sbtn" data-m="rang"><span class="g"><img class="ii" src="img/icons/mode_trophy.webp" alt=""></span>Rang</button>
   </div>
   <div class="center">
     <div class="preview" style="--ec:${ELEM[chName(S.ch)[2]].c}"><div class="dio"><span aria-hidden="true" class="weather weather-${world}">${Array.from({length:9},(_,i)=>`<i style="left:${5+(i*37)%90}%;animation-delay:-${i*1.73}s;animation-duration:${4+i%4}s"></i>`).join('')}</span>
      ${S.ch>8?'<button id="lumiGuide" aria-label="Lumis Heimkehr"><i class="pipLight lumi"></i></button>':''}<button id="pipGuide" aria-label="Pips Tipp"><i class="pipLight"></i></button><button id="friend" aria-label="${h.n} · Meine Helden" style="--shine:${el.c}"><img src="${heroArt(S.main)}" alt="${h.n}"><span class="hcBadge">Helden ›</span></button></div>
<div class="pv-top hd"><button class="wtag" id="sagaOpen">${ELEM[chName(S.ch)[2]].g} Welt ${S.ch} · Chronik ${sagaProgress().total?'✦':'›'}</button><div class="wtitle">${chName(S.ch)[1]}</div>
   <button class="lvpath" data-m="karte">${Array.from({length:lvPer(S.ch)},(_,i)=>{const L=i+1,b=isBossLv(L);return `<i class="${L<S.lvl?'ok':L===S.lvl?'cur':''} ${b?'boss':''}">${L<S.lvl?'✓':b?'\ud83d\udc79':L}</i>`;}).join('<u></u>')}</button></div>
       <div class="pv-bottom"><span class="forestLine">${storyLine}</span><button class="btn big-start" id="enter" ${window.BE3D&&BE3D.ready?"":"style=\"filter:grayscale(.6)\""}><span class="bs-t">${window.BE3D&&BE3D.ready?(isBossLv(S.lvl)?"\ud83d\udc79 Boss":"\u2694\ufe0f Start"):"3D lädt …"}</span><span class="bs-c">\u26a15</span></button>${goal}<button class="tag sm en-open">${isBossLv(S.lvl)?'\ud83d\udc79 Boss-Level: '+chInfo(S.ch)[3]:'\ud83d\udc3e '+chInfo(S.ch)[4]+' & Co. · '+chInfo(S.ch)[5]} <b>›</b></button><span class="tag sm num">${(()=>{const r=reqKK(S.ch,S.lvl),k=stats().kk,q=k/r;return `<span style="color:${q>=1?'var(--leaf)':q>=.8?'var(--gold)':'var(--danger)'}">Empfohlen ${fmt(r)} KK</span>`;})()}${spiritOf()?' · \ud83d\udd25 Kampfgeist +'+Math.round(spiritOf()*100)+' %':''}</span></div>
     </div>
     <div class="quick">
       <button class="qbtn" data-m="offline"><span class="g"><img class="ii" src="img/icons/chest_wood.webp" alt=""></span><span>Offline<small class="num">${Math.floor(om/60)} h ${om%60} min</small></span>${om>0?'<i class="dot"></i>':''}</button>
       <button class="qbtn" data-m="modi"><span class="g"><img class="ii" src="img/icons/nav_adventure.webp" alt=""></span><span>Abenteuer<small>Modi</small></span></button>
       <button class="qbtn" data-m="begl"><span class="g"><img class="ii" src="img/c_drache.webp" alt="" style="border-radius:8px"></span><span>Begleiter<small class="num">${S.comp.filter(Boolean).length}/3 aktiv</small></span></button>
     </div>
   </div>
   <div class="side">
     <button class="sbtn" data-m="daily"><span class="g"><img class="ii" src="img/icons/nav_quests.webp" alt=""></span>Ziele${dailyDot()?'<i class="dot"></i>':''}</button>
     <button class="sbtn" data-m="rad"><span class="g"><img class="ii" src="img/icons/mode_lucky_wheel.webp" alt=""></span>Glücksrad${S.wheel.free?'<i class="dot"></i>':''}</button>
     <button class="sbtn" data-m="beutel"><span class="g"><img class="ii" src="img/i_bag.webp" alt=""></span>Beutel${S.bag.truheG+S.bag.truheJ>0?'<i class="dot"></i>':''}</button>
     <button class="sbtn" data-m="news"><span class="g"><img class="ii" src="img/i_mega.webp" alt=""></span>News</button>
   </div></div>
   <div class="trail">${quiet?'<button class="tag" data-m="daily">Ziele</button>':''}
   ${!first?'<button class="tag" data-m="chat">Chat</button>':''}
   ${FT.every(([k])=>S.ftue.cl[k])?'':'<button class="tag" data-m="ftue">Startziele</button>'}
   </div>`;
  if(friendPending())$('#rescue').onclick=rescue;
  $('#pipGuide').onclick=()=>{window.SFX?.fx('pip');toast('Pip · '+(friendPending()?'Hinter dem Tor wartet ein Freund!':ready?'Hol dein Startgeschenk ab!':isBossLv(S.lvl)?'Bleib in Bewegung und meide rote Flächen!':stats().kk<reqKK(S.ch,S.lvl)?'Verstärke deinen Helden vor dem Kampf.':storyLine));};
  if(S.ch>8)$('#lumiGuide').onclick=()=>{window.SFX?.fx('pip');chronicle(7);};
  $('#sagaOpen').onclick=()=>chronicle();
  $('#friend').onclick=()=>heroClearing();
  v.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>MODALS[b.dataset.m]());
  {const mt=$('#mqT');if(mt)mt.onclick=mqClaim;}
  $('#enter').onclick=enterStory;
  // Vorschau-Szene
  const cv=$('#pv')||document.createElement('canvas'), c=cv.getContext('2d'); let t0=performance.now();
  const bugs=[{x:.2,y:.32},{x:.78,y:.28},{x:.62,y:.4}];
  function fr(now){
    const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
    if(cv.width!==Math.round(r.width*dpr)){cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);}
    const W=cv.width,H=cv.height,t=(now-t0)/1000;c.setTransform(1,0,0,1,0,0);
    jungleBg(c,W,H,t);
    c.save();c.scale(dpr,dpr);const w=W/dpr,h=H/dpr;
    {const M=WMOD3[(S.ch-1)%8],boss=isBossLv(S.lvl);const L=boss?[[4,.5,.3,.42],[0,.2,.42,.16],[0,.8,.4,.16]]:[[0,.22,.34,.17],[1,.78,.3,.22],[3,.6,.18,.17],[0,.42,.24,.14]];
      let ok=true;L.forEach(([k,x,y,sz],i)=>{const im=enImg(M[k]);if(!im){ok=false;return;}const S2=Math.min(w,h)*sz*2,yy=y*h+Math.sin(t*2+i)*3;c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(x*w,yy+S2*.45,S2*.25,S2*.07,0,0,7);c.fill();c.drawImage(im,x*w-S2/2,yy-S2/2,S2,S2);});
      if(!ok)bugs.forEach((b,i)=>drawBug(c,{x:b.x*w,y:b.y*h+Math.sin(t*2+i)*3,r:9,col:'#3f7f3a',hi:'#9ee38a',leg:'#253',type:'n',hp:1,max:1,ph:i,flash:0},t));}
    drawExtras(c,w*.5,h*.58,Math.min(w,h)*.16,t);drawHero(c,S.main,w*.5,h*.58,Math.min(w,h)*.16,t,{});
    drawComps(c,{x:w*.5,y:h*.58+Math.min(w,h)*.16*.4},t);
    c.restore(); pvRAF=requestAnimationFrame(fr);
  }
}
function jungleBg(c,W,H,t){const A=(typeof AREA!=='undefined'&&AREA[chName(S.ch)[2]])||null;
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,A?A[0]:'#2f7a4a');g.addColorStop(.5,A?A[1]:'#3f8f4d');g.addColorStop(1,A?A[0]:'#2a6a3c');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='rgba(255,255,255,.04)';for(let i=0;i<40;i++){const x=(i*97%W),y=(i*53%H);c.beginPath();c.ellipse(x,y,W*.03,W*.015,i,0,7);c.fill();}
  c.fillStyle='#c9a86a';c.globalAlpha=.35;c.beginPath();c.moveTo(W*.42,0);c.bezierCurveTo(W*.3,H*.3,W*.7,H*.5,W*.45,H);c.lineTo(W*.6,H);c.bezierCurveTo(W*.85,H*.5,W*.45,H*.3,W*.58,0);c.fill();c.globalAlpha=1;
  for(let i=0;i<10;i++){const x=(i%2?W*rndS(i)*.18:W-W*rndS(i)*.18),y=H*(i/10)+H*.04;A?deco(c,A[3],x,y,W*.07,i):bush(c,x,y,W*.07,t+i);}
}
function rndS(i){return (Math.sin(i*12.9898)*43758.5453)%1*Math.sign(Math.sin(i*12.9898))||.5;}
function bush(c,x,y,r,t){c.fillStyle='#1f5a33';circ(c,x,y,r);c.fillStyle='#2b7a40';circ(c,x-r*.4,y-r*.3,r*.7);c.fillStyle='#46a356';circ(c,x+r*.2,y-r*.45,r*.45);}

/* Ziehungslevel (alle Ziehungen), Garantie-Zähler, Helden-Fragmente & Sterne bis 15 */
const ZL_KINDS={held:'Helden',begl:'Begleiter',waffe:'Waffen',bau:'Bauplan'};
function zlEnsure(){if(!S.zl)S.zl={held:S.pz.held||0,begl:S.pz.begl||0,waffe:S.pz.waffe||0,bau:S.pz.bau||0};if(!S.pity2){S.pity2={held:(S.pz.hP||0)%100,begl:(S.pz.bP||0)%100,waffe:(S.pz.wP||0)%100,bau:(S.pz.bau||0)%50};}if(!S.hfr)S.hfr={};}
const zlNeed=L=>Math.round(20*Math.pow(1.22,L-1));
function zlInfo(k){zlEnsure();let n=S.zl[k]||0,L=1;while(n>=zlNeed(L)){n-=zlNeed(L);L++;}return {lv:L,cur:n,need:zlNeed(L)};}
function zlOdds(k,Lv){const L=(Lv||zlInfo(k).lv)-1;const m=(a,b,c)=>+Math.min(c,a+b*L).toFixed(2);
  if(k==='held')return {ep:m(1.5,.35,8)};
  if(k==='begl'){const ep=m(1,.25,6),se=m(12,1,30);return {ep,se,un:30,ge:+(100-ep-se-30).toFixed(2)};}
  if(k==='waffe'){const le=m(.8,.2,5),ep=m(3,.6,15),se=m(12,1.2,35);return {le,ep,se,un:+(100-le-ep-se).toFixed(2),ge:0};}
  if(k==='bau'){const le=m(3,.35,10),ep=m(25,.8,40);return {le,ep,un:+(100-le-ep).toFixed(2)};}}
const ZPITY={held:[100,'Episch-Held'],begl:[100,'Episch-Begleiter'],waffe:[100,'Epische Waffe'],bau:[50,'Legendär-Bauplan']};
function zlStep(k){const a=zlInfo(k).lv;S.zl[k]++;S.pity2[k]++;const b=zlInfo(k).lv;if(b>a)setTimeout(()=>toast('\u2b06\ufe0f '+ZL_KINDS[k]+'-Ziehungslevel '+b+'! Bessere Chancen.'),400);return S.pity2[k]>=ZPITY[k][0];}
const zlHit=k=>{S.pity2[k]=0;};
function zlHtml(k){const z=zlInfo(k),P=ZPITY[k];return `<div class="zl"><span class="zl-lv">Lv ${z.lv}</span><div class="zl-bar"><i style="width:${z.cur/z.need*100}%"></i><span class="num">${numDE(z.cur)}/${numDE(z.need)}</span></div></div><small class="num" style="color:var(--gold)">${P[1]} garantiert in ${P[0]-S.pity2[k]} Zügen</small>`;}
// Helden-Sterne: 1–5 gold, 6–10 lila, 11–15 rot
const HSTAR=[0,30,60,100,170,250,350,450,550,650,800,1000,1200,1400,1600],HMAX=15,HDUP=10;
const STC=['#ffd23a','#c06bff','#ff4d4d'];
function starHtml(s,cls){s=s||0;if(s<1)return '';const t=Math.floor((s-1)/5),n=(s-1)%5+1;let h='';for(let i=0;i<5;i++){const c=i<n?STC[t]:(t?STC[t-1]:'');h+=c?`<i style="color:${c}">★</i>`:`<i class="off">★</i>`;}return `<span class="hst ${cls||''}">${h}</span>`;}
const heroCan=k=>S.owned[k]&&S.owned[k]<HMAX&&(S.hfr?.[k]||0)>=HSTAR[S.owned[k]];
function heroGive(k,fr){zlEnsure();if(!S.owned[k]){S.owned[k]=1;return true;}S.hfr[k]=(S.hfr[k]||0)+(fr||HDUP);return false;}
function heroStar(k){if(!heroCan(k))return;S.hfr[k]-=HSTAR[S.owned[k]];S.owned[k]++;saveGame();if(window.SFX&&SFX.reward)SFX.reward();toast(HEROES[k].n+' → '+S.owned[k]+'★!');}
function formPreview(k){
  const current=formRank(k);
  return `<div class="formSelect" aria-label="Rang ansehen">${ranks.map((n,i)=>
    `<button data-form="${i}" aria-label="${rankNames[i]} ab ${n||1} Sternen" aria-pressed="${i===current}">${n||1} ★<small>${i===current?'Aktiv':i>current?'Vorschau':'✓'}</small></button>`).join('')}</div>
    <div class="practice" aria-live="polite"></div>`;
}
function previewRank(b,k,i){
  const h=HEROES[k],current=formRank(k),stage=b.querySelector('.hd-img');
  stage.querySelector('img').src=heroArt(k,i);
  stage.querySelector('canvas')?.remove();
  if(i&&window.BE3D?.crestArt){
    const c=BE3D.crestArt(i,ELEM[h.el].c);
    c.setAttribute('aria-hidden','true');stage.prepend(c);
  }
  const cost=HSTAR.slice(S.owned[k],ranks[i]).reduce((a,v)=>a+v,0);
  const left=Math.max(0,cost-(S.hfr[k]||0));
  const status=i===current?'Aktiv':i<current?'Erreicht':left?'Noch '+left.toLocaleString('de-DE')+' Fragmente':'Genug Fragmente';
  b.querySelector('.practice').textContent=rankNames[i]+' · '+status;
  b.querySelectorAll('[data-form]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.form===i)));
}
function heroDetail(k,unlocked=false,gain=null){zlEnsure();const h=HEROES[k],st=S.owned[k]||0,fr=S.hfr[k]||0,need=st&&st<HMAX?HSTAR[st]:0;
  modal(h.n,`<div class="hdet" style="--rc:${RAR[h.rar||1].c}">${gain!==null?`<div class="starWin">★ ${st-1} → ${st} Sterne${gain>0?' · +'+fmt(gain)+' KK':''}${unlocked?' · Neue Form!':''}</div>`:''}<div class="hd-img ${unlocked?'formUp':''}"><img src="${heroArt(k)}" alt="${h.n}"></div>
   ${st?formPreview(k)+formPanel(k):''}
   <div class="hd-st">${st?starHtml(st,'big'):'<span class="muted">noch nicht gezogen</span>'}</div>
   <div class="sm muted" style="text-align:center">${ELEM[h.el].g} ${ELEM[h.el].n} · <span style="color:${RAR[h.rar||1].c}">${RAR[h.rar||1].n}</span> · Passive: ${h.pas}</div>
   ${st?`<div class="fbar hd-fr"><i style="width:${need?Math.min(100,fr/need*100):100}%"></i><span class="num">${need?fr+' / '+need+' \ud83e\udde9 Fragmente':'Max. Sterne'}</span></div>
   <div class="sm" style="text-align:center">Jeder Stern: <b>+4 % ATK und HP</b> wenn er kämpft · +0,3 % HP für das ganze Team</div>
   <button class="btn gold" id="hdUp" style="width:100%" ${heroCan(k)?'':'disabled'}>${st>=HMAX?'Maximal':'\u2b06\ufe0f Aufwerten auf '+(st+1)+'★'}</button>
   <p class="sm muted" style="margin:0;text-align:center">Doppelte Helden aus Ziehungen werden zu ${HDUP} Fragmenten. Nach 5 goldenen Sternen werden sie lila, nach 10 rot.</p>`:''}</div>`,
  b=>{
    if(st)previewRank(b,k,formRank(k));
    b.querySelectorAll('[data-form]').forEach(x=>x.onclick=()=>previewRank(b,k,+x.dataset.form));
    const u=b.querySelector('#hdUp');if(u)u.onclick=()=>{if(!u.isConnected||!heroCan(k))return;const before=formRank(k),kk=stats().kk;heroStar(k);render();heroDetail(k,formRank(k)>before,stats().kk-kk);};});}
function viewHeld(v){
  const st=stats(); const supTxt=['5 %','4 %','3 %'], lock=[null,'Kapitel 8','Level 50'];
  v.innerHTML=`   <div class="heroHall">
     <header><b>${heroOf().n}</b><span>${ELEM[heroOf().el].g} ${rankNames[formRank(S.main)]} · ${S.owned[S.main]} ★</span></header>
     <div class="hallStage">
       <img id="stillHero" src="${heroArt(S.main)}" alt="">
       <canvas id="turnHero" aria-label="Held zum Drehen"></canvas>
       <div class="hallGear">
         <button data-item="w" aria-label="Waffe"><img src="img/i_staff1.webp" alt=""><b>+${S.weapon.lvl}</b></button>
         ${[0,1].map(i=>`<button data-item="${i}" aria-label="${SLOTS[i][0]}">${gIco(i,S.gear[i].rar)}<b>+${S.gear[i].lvl}</b></button>`).join('')}
       </div>
     </div>
     <div class="hallActions"><button id="slMain" class="btn small blue">Held wechseln</button><button id="evolution" class="btn small gold">Entwicklung</button></div>
   </div>
   <div class="squad" id="ring">
     ${[0,1,2].map(i=>lock[i]?`<div class="slot sup s${i+1} locked">\ud83d\udd12<br>${lock[i]}</div>`:
       `<button class="slot sup s${i+1}" data-sup="${i}">${S.sup[i]?'<canvas width="120" height="120"></canvas>':'<span class="add">+</span>'}<span class="pct">${supTxt[i]}</span></button>`).join('')}
   </div>
   <p class="sm muted" style="text-align:center;margin:14px 0 8px">Unterstützer verstärken deinen Helden und teilen einen Teil ihrer passiven Fähigkeiten.</p>
   ${bondCard()}
   <div class="card stack" style="margin-bottom:10px">
     <div class="row"><b class="grow">Verstärkungen</b><span class="num" style="color:var(--gold)">KK ${fmt(st.kk)}</span></div>
     ${verst().map(r=>`<div class="row sm"><span class="grow muted">${r[0]}</span><span class="num">${r[1]}</span></div>`).join('')}
   </div>
   <h2 class="sec" style="margin-top:12px">Helden</h2>
   <div class="row" style="margin-bottom:8px"><span class="grow sm muted">Helden-Tickets: <b class="num" style="color:var(--ink)">${S.ticketsH}</b></span><button class="btn small blue" id="pull">\ud83c\udf9f\ufe0f Zu den Ziehungen</button></div>
   <div class="heroes" id="heroes"></div>`;
  const cv=$('#turnHero'),still=$('#stillHero');
  if(window.BE3D?.ready&&BE3D.heroView){
    BE3D.heroView(cv,heroOf().m3,{cskin:csk()}).then(()=>{
      if(cv.isConnected)still.hidden=true;
    }).catch(()=>{cv.hidden=true;still.hidden=false;});
  }else cv.hidden=true;
  $('#evolution').onclick=()=>heroDetail(S.main);
  v.querySelectorAll('[data-item]').forEach(x=>x.onclick=()=>slotDetail(x.dataset.item));

  v.querySelectorAll('[data-sup]').forEach(b=>{const i=+b.dataset.sup;const cv=b.querySelector('canvas');if(cv)portrait(cv,S.sup[i],'#29368c');b.onclick=()=>pickSup(i);});
  $('#slMain').onclick=()=>pickMain();
  const hs=$('#heroes');Object.keys(HEROES).forEach(k=>{const h=HEROES[k],own=S.owned[k];const d=document.createElement('div');d.className='hcard'+(own?'':' off');d.style.setProperty('--rc',RAR[h.rar||1].c);
    const need=own&&own<HMAX?HSTAR[own]:0,fr=(S.hfr||{})[k]||0;
    d.innerHTML=`<canvas width="128" height="128"></canvas>${heroCan(k)?'<span class="h-up">▲</span>':''}<span>${h.n}</span>${own?starHtml(own)+`<span class="h-fr"><i style="width:${need?Math.min(100,fr/need*100):100}%"></i></span>`:`<span class="stars">\ud83d\udd12 ${h.rar===5?'Heldenevent':h.rar?'Ziehung':'Story'}${h.later?' · Monat 2–3':''}</span>`}`;
    d.onclick=()=>heroDetail(k);if(heroCan(k))d.classList.add('can');hs.appendChild(d);portrait(d.querySelector('canvas'),k);});
  $('#pull').onclick=()=>{document.querySelector('#modalRoot .scrim')&&closeModal();document.querySelector('[data-tab=zieh]').click();};
}
function verst(){const st=stats();return [['Spielerlevel '+S.lv,'+'+fmt(trainEq().atk*1.6)+' ATK'],['Ausrüstung & Waffe','+'+S.gear.reduce((a,g)=>a+g.lvl,0)+' Stufen'],['Unterstützer',S.sup.filter(Boolean).length?'+'+S.sup.filter(Boolean).length*5+' %':'–'],['Juwelen (Resonanz)','Gesamtstufe '+Object.values(S.gemLv).reduce((a,b)=>a+b,0)],['Sammlung ('+Object.keys(S.owned).length+' Helden)','+'+Object.keys(S.owned).length*2+' % HP'],['Rahmen & Kostüme (Besitz)','+3 % ATK']];}
function pickSup(i){
  const keys=Object.keys(S.owned).filter(k=>k!==S.main);
  modal('Unterstützer wählen',`<p class="sm muted" style="margin-top:0">Platz ${i+1} gibt +${['5','4','3'][i]} % ATK und HP sowie die halbe Passive.</p><ul class="list">${keys.map(k=>`<li><button class="up" style="width:100%" data-k="${k}"><canvas width="80" height="80" style="width:44px;height:44px;border-radius:50%"></canvas><span>${HEROES[k].n} ${starHtml(S.owned[k])}<small>${DUOS.find(d=>d[0]===S.main&&d[1]===k)?'Duo möglich · ':''}${ELEM[HEROES[k].el].g} ${ELEM[HEROES[k].el].n} · Passive: ${HEROES[k].pas} (abgeschwächt)</small></span></button></li>`).join('')}<li><button class="up" style="width:100%" data-k=""><span class="g">✕</span><span>Platz leeren</span></button></li></ul>`,
  b=>{b.querySelectorAll('[data-k]').forEach(x=>{const k=x.dataset.k;const cv=x.querySelector('canvas');if(cv)portrait(cv,k,'#29368c');x.onclick=()=>{S.sup=S.sup.map(s=>s===k?null:s);S.sup[i]=k||null;closeModal();toast(k?HEROES[k].n+' unterstützt jetzt':'Platz geleert');render();};});});
}
/* ---------- Begleiter: Sterne (Fragmente) + Level (Essenz) ---------- */
const CDUP=10,CDUPE=5,CDUPR=[10,15,25,90,200,300],CWISH=.5;const cDup=k=>CDUPR[COMPS[k].rar];
function cEnsure(){if(!S.cwish)S.cwish={};if(!S.clv){S.clv={};S.cfr={};Object.keys(S.compOwn).forEach(k=>{S.clv[k]=Math.max(1,S.compOwn[k]|0);S.compOwn[k]=1;});}if(!S.cfr)S.cfr={};}
const cMax=k=>(S.compOwn[k]||1)*10;
const cCost=L=>3+L;
const cMul=k=>{cEnsure();const st=S.compOwn[k]||1,lv=S.clv[k]||1;return cMulF(st,lv);};
const cMulF=(st,lv)=>(1+0.02*(lv-1))*(1+0.10*(st-1));
const cGM=st=>st>=3?1+0.10*(st-3):0;
const CCOND={'':'immer','el':'wenn dein Hauptheld dasselbe Element hat','wel':'wenn deine Waffe dasselbe Element hat','fam':'wenn ein weiterer Begleiter seiner Familie mitfliegt'};
function cGabeOn(k){const d=COMPS[k],c=d.g[0];if((S.compOwn[k]||0)<3)return false;if(c==='el')return HEROES[S.main].el===d.el;if(c==='wel')return (S.weapon.el||HEROES[S.main].el)===d.el;if(c==='fam')return S.comp.filter(x=>x&&x!==k&&COMPS[x].fam===d.fam).length>0;return true;}
function cFamSets(){const n={};S.comp.forEach(k=>{if(k)n[COMPS[k].fam]=(n[COMPS[k].fam]||0)+1;});return Object.keys(n).filter(f=>n[f]>=2).map(f=>[f,n[f],n[f]>=3?2:1]);}
function compAgg(){cEnsure();const a={};const add=(L,m)=>L.forEach(([k,v])=>a[k]=(a[k]||0)+v*m);S.comp.forEach(k=>{if(!k||!S.compOwn[k])return;add(COMPS[k].st,cMul(k));if(cGabeOn(k))add(COMPS[k].g[1],cGM(S.compOwn[k]));});cFamSets().forEach(([f,n,m])=>add(CFAM[f][2],m));const pm=1+cPerle()/100;if(pm>1)Object.keys(a).forEach(k=>a[k]*=pm);return a;}
function cPerle(){let L=0;[...S.gear.flatMap(g=>g.gems||[]),...(S.weapon.gems||[])].forEach(x=>{if(x&&x.n==='Perle')L+=x.lv;});return 3*L;} // Perle: +3 % Begleiter-Werte je Stufe
function compB(k,m){return cTxt(COMPS[k].st,m==null?cMul(k):m);}
const compCan=k=>{cEnsure();const st=S.compOwn[k];return st&&st<HMAX&&(S.cfr[k]||0)>=HSTAR[st];};
function compGive(k,fr){cEnsure();if(!S.compOwn[k]){S.compOwn[k]=1;S.clv[k]=1;return true;}S.cfr[k]=(S.cfr[k]||0)+(fr||cDup(k));S.essenz+=CDUPE;return false;}
function compStar(k){if(!compCan(k))return;S.cfr[k]-=HSTAR[S.compOwn[k]];S.compOwn[k]++;if(window.SFX&&SFX.reward)SFX.reward();toast(COMPS[k].n+' → '+S.compOwn[k]+'★!');}
function compLv(k,n){cEnsure();let d=0;while(d<n&&S.clv[k]<cMax(k)&&S.essenz>=cCost(S.clv[k])){S.essenz-=cCost(S.clv[k]);S.clv[k]++;d++;}
  if(!d)toast(S.clv[k]>=cMax(k)?'Max. Level – erst einen Stern aufwerten.':'Nicht genug Essenz.');return d;}
function compRoll(){const g=zlStep('begl'),o=zlOdds('begl'),r=Math.random()*100,ep=g||r<o.ep;if(ep)zlHit('begl');
  const rr=ep?3:r<o.ep+o.se?2:r<o.ep+o.se+o.un?1:0;cEnsure();const w=S.cwish[rr];const k=w&&COMPS[w]&&Math.random()<CWISH?w:pick(COMP_BY(rr));return [k,g,compGive(k)];}
function compDetail(k,upgraded=false){cEnsure();const d=COMPS[k],st=S.compOwn[k]||0,fr=S.cfr[k]||0,need=st&&st<HMAX?HSTAR[st]:0,lv=S.clv[k]||1,mx=cMax(k),rc=RAR[d.rar].c,slot=S.comp.indexOf(k);
  modal(d.n,`<div class="hdet" style="--rc:${rc}"><div class="hd-img ${upgraded?'formUp':''}"><canvas width="360" height="360" id="cdCv" style="width:96%;height:96%;animation:icbob 3s ease-in-out infinite"></canvas></div>
   <div class="hd-st">${st?starHtml(st,'big'):'<span class="muted">noch nicht gezogen</span>'}</div>
   <div class="sm muted" style="text-align:center"><span style="color:${rc}">${RAR[d.rar].n}</span>${d.src?' · '+d.src:''}${st?' · Level <b class="num" style="color:var(--ink)">'+lv+' / '+mx+'</b>':''}</div>
   <div class="cd-b"><span class="sm muted">Werte</span><b>${st?compB(k):d.b}</b>${st&&(st<HMAX||lv<mx)?`<span class="sm muted">nächstes Level: ${compB(k,cMulF(st,Math.min(lv+1,mx)))}</span>`:''}</div>
   <div class="cd-g ${st&&cGabeOn(k)?'on':''}"><span class="sm"><b>Gabe</b> · ${st<3?'\ud83d\udd12 ab 3★':cGabeOn(k)?'\u2705 aktiv':'\u23f8\ufe0f inaktiv'}</span><b>${cTxt(d.g[1],st>=3?cGM(st):1)}</b><span class="sm muted">${CCOND[d.g[0]]}${d.g[0]==='el'||d.g[0]==='wel'?' ('+ELEM[d.el].g+' '+ELEM[d.el].n+')':''} · ab 3★, jeder weitere Stern +10 %</span></div>
   <div class="sm muted" style="text-align:center">${CFAM[d.fam][0]} Familie ${CFAM[d.fam][1]} · 2 gleiche: ${cTxt(CFAM[d.fam][2])} · 3 gleiche: doppelt</div>
   ${d.rar===2||d.rar===3?`<button class="btn small ${S.cwish[d.rar]===k?'gold':''}" id="cdW" style="width:100%">${S.cwish[d.rar]===k?'\u2b50 Dein '+RAR[d.rar].n+'-Wunsch':'☆ Als '+RAR[d.rar].n+'-Wunsch setzen'}</button><p class="sm muted" style="margin:-4px 0 0;text-align:center">Ziehst du einen ${RAR[d.rar].n}en Begleiter, ist es zu ${Math.round(CWISH*100)} % dein Wunsch.</p>`:''}
   ${st?`<div class="row" style="gap:6px"><button class="btn blue grow" id="cdL1" ${lv<mx&&S.essenz>=cCost(lv)?'':'disabled'}>Level +1 <span class="cost">${lv<mx?cCost(lv)+' \u2728':'max.'}</span></button><button class="btn blue" id="cdL10" ${lv<mx&&S.essenz>=cCost(lv)?'':'disabled'}>+10</button></div>
   <div class="sm muted" style="text-align:center">Essenz: <b class="num" style="color:var(--ink)">${S.essenz}</b> · jedes Level +2 % Werte · max. Level = Sterne × 10</div>
   <div class="fbar hd-fr"><i style="width:${need?Math.min(100,fr/need*100):100}%"></i><span class="num">${need?fr+' / '+need+' \ud83e\udde9 Fragmente':'Max. Sterne'}</span></div>
   <button class="btn gold" id="cdUp" style="width:100%" ${compCan(k)?'':'disabled'}>${st>=HMAX?'Maximal':'\u2b06\ufe0f Aufwerten auf '+(st+1)+'★'}</button>
   <div class="row" style="gap:6px">${[0,1].map(i=>`<button class="btn small grow ${slot===i?'gold':''}" data-sl="${i}">${slot===i?'✓ fliegt auf Platz '+(i+1):'Auf Platz '+(i+1)}</button>`).join('')}</div>
   <p class="sm muted" style="margin:0;text-align:center">Jeder Stern: +10 % Werte und +10 max. Level. Doppelte ${RAR[d.rar].n}e werden zu ${cDup(k)} Fragmenten + ${CDUPE} Essenz. Nach 5 goldenen Sternen werden sie lila, nach 10 rot.</p>`:''}</div>`,
  b=>{compPortrait(b.querySelector('#cdCv'),k);const q=x=>b.querySelector(x);
    if(q('#cdW'))q('#cdW').onclick=()=>{S.cwish[d.rar]=S.cwish[d.rar]===k?null:k;saveGame();toast(S.cwish[d.rar]?d.n+' ist dein '+RAR[d.rar].n+'-Wunsch':'Wunsch entfernt');render();compDetail(k);};
    if(q('#cdUp'))q('#cdUp').onclick=()=>{if(!b.isConnected||!compCan(k))return;compStar(k);saveGame();render();compDetail(k,true);};
    if(q('#cdL1'))q('#cdL1').onclick=()=>{if(b.isConnected&&compLv(k,1)){saveGame();render();compDetail(k,true);}};
    if(q('#cdL10'))q('#cdL10').onclick=()=>{if(!b.isConnected)return;const n=compLv(k,10);if(n){saveGame();toast(d.n+' +'+n+' Level');render();compDetail(k,true);}};
    b.querySelectorAll('[data-sl]').forEach(x=>x.onclick=()=>{const i=+x.dataset.sl;if(S.comp[i]===k){S.comp[i]=null;toast('Platz geleert');}else{S.comp=S.comp.map(s=>s===k?null:s);S.comp[i]=k;toast(d.n+' fliegt jetzt mit');}render();compDetail(k);});});}
function pickComp(i){
  cEnsure();const keys=Object.keys(S.compOwn).sort((a,b)=>COMPS[b].rar-COMPS[a].rar);
  modal('Begleiter wählen',`<p class="sm muted" style="margin-top:0">Begleiter kämpfen nicht, sie fliegen mit und geben Werte. Höhere Seltenheit = 2 Werte. Antippen setzt ihn auf diesen Platz.</p><ul class="list">${keys.map(k=>`<li class="rank" style="grid-template-columns:44px 1fr auto"><canvas width="88" height="88" style="width:44px;height:44px" data-c="${k}"></canvas><button style="text-align:left" data-k="${k}"><b style="color:${RAR[COMPS[k].rar].c}">${COMPS[k].n}</b> <span class="sm" style="color:${RAR[COMPS[k].rar].c}">${RAR[COMPS[k].rar].n}</span> ${starHtml(S.compOwn[k])} <span class="muted num">Lv ${S.clv[k]||1}</span><br><span class="sm muted">${compB(k)}</span></button><button class="btn small" data-d="${k}">Details</button></li>`).join('')}<li><button class="up" style="width:100%" data-k=""><span class="g">✕</span><span>Platz leeren</span></button></li></ul>`,
  function m(b){b.querySelectorAll('[data-c]').forEach(x=>compPortrait(x,x.dataset.c));
    b.querySelectorAll('[data-k]').forEach(x=>x.onclick=()=>{const k=x.dataset.k;S.comp=S.comp.map(s=>s===k?null:s);S.comp[i]=k||null;closeModal();toast(k?COMPS[k].n+' fliegt jetzt mit':'Platz geleert');render();});
    b.querySelectorAll('[data-d]').forEach(x=>x.onclick=()=>compDetail(x.dataset.d));});
}
function pickMain(){
  const keys=Object.keys(S.owned);
  modal('Hauptheld wählen',`<ul class="list">${keys.map(k=>`<li><button class="up" style="width:100%" data-k="${k}"><canvas width="80" height="80" style="width:44px;height:44px;border-radius:50%"></canvas><span>${HEROES[k].n}<small>${ELEM[HEROES[k].el].g} ${ELEM[HEROES[k].el].n} · Fähigkeiten: ${HEROES[k].sk.join(', ')}</small></span></button></li>`).join('')}</ul>`,
  b=>{b.querySelectorAll('[data-k]').forEach(x=>{const k=x.dataset.k;portrait(x.querySelector('canvas'),k,'#29368c');x.onclick=()=>{S.main=k;S.sup=S.sup.map(s=>s===k?null:s);closeModal();render();};});});
}

function viewAusrHub(v){
  const T=[['ruest','Rüstung'],['held','Held'],['tuerme','Türme'],['juwel','Juwelen'],['buch','Sammelbuch']];
  if(S.asub==='staerke'||S.asub==='begl')S.asub='ruest';
  zlEnsure();
  v.innerHTML=`<div class="seg" style="margin-top:4px">${T.map(x=>`<button data-a="${x[0]}" class="${S.asub===x[0]?'on':''}" style="position:relative">${x[1]}${x[0]==='buch'&&bookReady().length?'<i class="dot" style="top:-2px;right:-2px;width:9px;height:9px"></i>':''}</button>`).join('')}</div><div id="asub"></div>`;
  v.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{S.asub=b.dataset.a;render();});
  ({ruest:viewRuest,held:viewHeld,tuerme:viewTuerme,begl:viewBegl,juwel:viewJuwel,buch:viewBuch})[S.asub]($('#asub'));
}
const gearName=(i,r)=>RAR[r].n+['er','e','e','e','e','er','es','er'][i]+' '+SLOTS[i][0];
const GKEY=['helm','brust','hand','hose','schuh','guertel','amulett','ring'];const gIco=(i,rar)=>`<img class="gi gi-g" src="img/g_${GKEY[i]}${rar<=2?1:rar<=4?2:3}.webp" alt="">`;
const XIMG={'Riesenblatt':'m_blatt','Lotusblüte':'m_lotus','Schildkrötenpanzer':'m_panzer','Runenplattform':'m_runen','Eisscholle':'m_eis','Lavaplatte':'m_lava','Mondsichel':'m_mond','Sonnenscheibe':'m_sonne','Wirbelsturm':'m_wirbel','Drachenrücken':'m_drache','Phönixfeder':'m_feder','Kristallthron':'m_kristall','Blätterflügel':'wing1','Sturmflügel':'wing2','Dschungelkönig':'cost1','Sturmfürst':'cost2','Fliegender Teppich':'veh1','Raketenbrett':'veh2','Gewitterwolke':'veh3','Goldranke':'frame1','Sprint-Champion':'frame2'};
const CSKN={'Element-Aura':['aura'],'Goldglanz':['gold'],'Kristall':['kristall'],'Schattenform':['schatten']};
const csk=()=>(CSKN[S.extra.cost]||[])[0]||null;
const COSMETIC_ICON={'Element-Aura':'cosmetic-aura','Goldglanz':'cosmetic-gold','Kristall':'cosmetic-crystal','Schattenform':'cosmetic-shadow'};
const xImg=(n,fb)=>COSMETIC_ICON[n]?GameIcon(COSMETIC_ICON[n]):XIMG[n]?`<img class="gi xi" src="img/x_${XIMG[n]}.webp" alt="">`:fb;
const stashMax=()=>S.priv?40:30;
const upCost=it=>1+Math.floor(it.lvl/5);
const goldCost=it=>Math.round(400+it.lvl*120);const canUp=it=>S.stones>=upCost(it)&&S.gold>=goldCost(it);const payUp=it=>{S.stones-=upCost(it);S.gold-=goldCost(it);};
const sockN=it=>Math.min(4,1+Math.floor(it.lvl/20));
const gemCol=n=>(GEMS.find(g=>g[0]===n)||[0,0,'#888'])[2];
function sockDots(it,n){let h='';for(let k=0;k<n;k++){const x=(it.gems||[])[k];h+=`<i style="${x?'background:'+gemCol(x.n):''}"></i>`;}return h;}
const EXTRA={wing:['Flügel','<img class="gi" src="img/i_wings.webp" alt="">',[['Blätterflügel','+2 % ATK',1],['Sturmflügel','Kettenblitz +1 · +20 % Blitzschaden',0]]],cost:['Kostüm','<img class="gi" src="img/i_costume.webp" alt="">',[['Standard','–',1],['Dschungelkönig','+2 % ATK · Besitzbonus +1 %',1],['Sturmfürst','+5 % ATK (Spezial-Event)',0],['Element-Aura','Farb-Skin · Held leuchtet in seiner Elementfarbe · ab 3 Sternen',1],['Goldglanz','Farb-Skin · goldener Held mit Glanz · ab 5 Sternen',1],['Kristall','Farb-Skin · schimmernder Kristall-Held · Event-Shop',0],['Schattenform','Farb-Skin · dunkler Held mit lila Glut · Spezial-Event',0]]],veh:['Fahrzeug','<img class="gi" src="img/i_carpet.webp" alt="">',[['Fliegender Teppich','+10 % Patrouille · Start',1],['Riesenblatt','+5 % HP · Dschungeldorf',0],['Lotusblüte','+5 % Wasserschaden · Saisonpass',0],['Schildkrötenpanzer','+8 % Verteidigung · Turm Etage 50',0],['Gewitterwolke','+20 % Blitzschaden · Glücksmaschine',0],['Runenplattform','+8 % Erdschaden · Untergrund 300 m',0],['Eisscholle','+8 % Eisschaden · Weltboss',0],['Raketenbrett','+10 % Angriffstempo · Ruhmesshop',0],['Lavaplatte','+12 % Feuerschaden · Donnerschmiede',0],['Mondsichel','+12 % Schattenschaden · Heldenevent',0],['Sonnenscheibe','+12 % Lichtschaden · Saisonpass',0],['Wirbelsturm','+12 % Windschaden · Sprint Top 3',0],['Drachenrücken','+15 % ATK · Spezial-Event',0],['Phönixfeder','+15 % HP, Wiederbelebung · Startpaket',0],['Kristallthron','+10 % alle Werte · Jahres-Event',0]]],frame:['Rahmen','<img class="gi" src="img/i_frame.webp" alt="">',[['Goldranke','+1 % HP',1],['Sprint-Champion','+2 % ATK (14 Tage)',0]]]};
function viewRuest(v){
  const W=S.weapon,st=stats();
  const slot=i=>{const it=S.gear[i];return `<button class="gslot" aria-label="${SLOTS[i][0]} · ${RAR[it.rar].n} +${it.lvl}" data-g="${i}" style="--rc:${RAR[it.rar].c}"><span class="g">${gIco(i,it.rar)}</span><span class="lv num">+${it.lvl}</span>${SLOTS[i][0]}<span class="sock">${sockDots(it,sockN(it))}</span>${canUp(it)?`<span class="uparr" data-up="${i}" role="button" aria-label="Schnell verstärken">▲</span>`:''}</button>`;};
  v.innerHTML=`<div class="doll"><div class="dcol">${[0,1,2,3].map(slot).join('')}</div>
    <div class="dmid" style="position:relative"><canvas id="dollCv" class="doll3d"></canvas><div class="dstat num">ATK ${fmt(st.atk)} · HP ${fmt(st.hp)}</div>
      <button class="gslot" aria-label="${W.n} · ${RAR[W.rar].n} +${W.lvl}" data-g="w" style="--rc:${RAR[W.rar].c};width:76px"><span class="g"><img class="gi" src="img/i_staff1.webp" alt=""></span><span class="lv num">+${W.lvl}</span>${W.n}<span class="sock">${sockDots(W,2)}</span>${canUp(W)?'<span class="uparr" data-up="w" role="button" aria-label="Schnell verstärken">▲</span>':''}</button></div>
    <div class="dcol">${[4,5,6,7].map(slot).join('')}</div></div>
   <div class="extras">${Object.keys(EXTRA).map(k=>`<button class="xbtn" data-x="${k}"><span class="g">${xImg(S.extra[k],EXTRA[k][1])}</span>${EXTRA[k][0]}<small>${S.extra[k]||'–'}</small></button>`).join('')}</div>
   <div class="smithInventory num"><img src="img/icons/mat_forge_stone.webp" alt=""> Schmiedesteine <b>${numDE(S.stones)}</b></div><div class="equipmentActions"><button class="btn gold small" data-ui="primary" id="forge">${S.pendingForge?'Teil ansehen':'\ud83d\udd28 Schmieden <span class="cost num">'+S.hammers+'</span>'}</button><button class="btn small" data-ui="secondary" id="allUp">\u2b06\ufe0f Alle verstärken</button>
   <button class="btn small" data-ui="neutral" id="stashB">\ud83c\udf92 Lager ${S.stash.length}/${stashMax()}</button><button class="btn small" data-ui="neutral" id="statsB">\ud83d\udcca Alle Werte</button></div>
   <p class="sm muted num" style="text-align:center">Grüner Pfeil = mit Schmiedesteinen verstärkbar · Slot antippen für Juwelen</p>`;
  {const cv=$('#dollCv'),fb=()=>{cv.width=240;cv.height=300;drawDoll(cv);};if(window.BE3D&&BE3D.ready&&BE3D.heroView)BE3D.heroView(cv,heroOf().m3||'schimpanse',{cskin:csk(),mountKey:XIMG[S.extra.veh]||null}).catch(fb);else fb();}
  v.querySelectorAll('[data-up]').forEach(x=>x.onclick=e=>{e.stopPropagation();const k=x.dataset.up,it=k==='w'?W:S.gear[+k];if(!canUp(it))return;payUp(it);it.lvl++;dq(7);saveGame();window.SFX?.fx('anvil');toast((k==='w'?W.n:SLOTS[+k][0])+' +'+it.lvl+(k!=='w'&&it.lvl<=60&&it.lvl%20===0?' · neuer Juwelen-Sockel!':''));render();});
  v.querySelectorAll('[data-g]').forEach(x=>x.onclick=()=>slotDetail(x.dataset.g));
  v.querySelectorAll('[data-x]').forEach(x=>x.onclick=()=>pickExtra(x.dataset.x));
  $('#forge').onclick=forge;$('#stashB').onclick=openStash;$('#statsB').onclick=openStats;
  $('#allUp').onclick=upgradeAll;
}
function drawDoll(cv){const c=cv.getContext('2d');c.clearRect(0,0,240,300);const g=c.createRadialGradient(120,140,10,120,150,150);g.addColorStop(0,'#29368c');g.addColorStop(1,'rgba(18,58,48,0)');c.fillStyle=g;c.fillRect(0,0,240,300);
  drawHero(c,S.main,120,170,90,0.3,{});watchPortrait(cv,S.main,()=>drawDoll(cv));}
function showcase(ic,col,title,sub,stars){return `<div class="show" style="--rc:${col}"><div class="show-rays"></div><span class="show-ic">${ic}</span><b class="show-t">${title}</b>${stars!=null?`<span class="show-st">${'★'.repeat(stars)}<i>${'★'.repeat(Math.max(0,5-stars))}</i></span>`:''}${sub?`<small>${sub}</small>`:''}</div>`;}
const smithNum=numDE;
const stoneCount=n=>smithNum(n)+(n===1?' Schmiedestein':' Schmiedesteine');
function smithCompare(before,after){
  return `<div class="smithValues num">${[['kk','Kampfkraft'],['atk','Angriff'],['hp','Leben']].map(([key,title])=>{
    const a=before[key],b=after[key];
    return `<div data-stat="${key}"><span>${title}</span><span>${smithNum(a)}</span><i>→</i><b class="${b>a?'gain':b<a?'loss':''}">${smithNum(b)}</b></div>`;
  }).join('')}</div>`;
}
function slotStats(k,item){
  if(k==='w')return stats(S.gear,item);
  const gear=S.gear.slice();gear[+k]=item;
  return stats(gear);
}
function upgradeCard(k,it,receipt){
  const before=stats(),after=slotStats(k,{...it,lvl:it.lvl+1});
  const gold=goldCost(it),stones=upCost(it),rar=RAR[it.rar];
  const missing=[];
  if(gold>S.gold)missing.push(smithNum(gold-S.gold)+' Gold');
  if(stones>S.stones)missing.push(stoneCount(stones-S.stones));
  const icon=k==='w'?'<img src="img/i_staff1.webp" alt="">':gIco(+k,it.rar);
  return `<div class="smithPanel ${receipt?'struck':''}" style="--metal:${rar.c}">
    <div class="smithHead">${icon}<div><b>${k==='w'?rar.n:gearName(+k,it.rar)} · +${it.lvl}</b>
      <div>${percentLabel(it.bon.join(' · '))||'Kein Zusatzbonus'}</div></div></div>
    ${receipt?`<div class="smithReceipt" role="status">+${it.lvl} erreicht · +${before.kk-receipt.kk} KK${receipt.socket?' · Sockel geöffnet':''}</div>`:''}
    <div class="smithNext">Nächste Stufe +${it.lvl+1} · +${after.kk-before.kk} KK</div>
    ${smithCompare(before,after)}
    <div class="smithCost">Kosten · ${smithNum(gold)} Gold · ${stoneCount(stones)}</div>
    <button id="slUp" class="btn gold" ${missing.length?'disabled':''}>Verstärken auf +${it.lvl+1}</button>
    <div class="smithStock">${missing.length?'Fehlt noch · '+missing.join(' · '):'Vorrat · '+smithNum(S.gold)+' Gold · '+stoneCount(S.stones)}</div>
  </div>`;
}
// Die Vorschau arbeitet auf Kopien. Die Reihenfolge bei gleichen Stufen bleibt erhalten.
function upgradeAll(){
  const items=[...S.gear,S.weapon],plan=items.map(it=>({...it}));
  const queue=plan.slice();
  let gold=0,stones=0,count=0;
  while(true){
    queue.sort((a,b)=>a.lvl-b.lvl);
    const it=queue[0],g=goldCost(it),s=upCost(it);
    if(gold+g>S.gold||stones+s>S.stones)break;
    gold+=g;stones+=s;it.lvl++;count++;
  }
  if(!count){toast('Nicht genug Schmiedesteine oder Gold');return;}
  const before=stats(),after=stats(plan.slice(0,-1),plan.at(-1));
  const rows=plan.map((it,i)=>it.lvl===items[i].lvl?'':`<span>${SLOTS[i]?.[0]||S.weapon.n} +${it.lvl}</span>`).join('');
  modal('Alle verstärken',`<div class="smithPanel" style="--metal:#ffdd8e">
    <div class="smithNext">${count} ${count===1?'Stufe':'Stufen'} · +${after.kk-before.kk} KK</div>
    ${smithCompare(before,after)}<div class="smithItems">${rows}</div>
    <div class="smithCost">Kosten · ${smithNum(gold)} Gold · ${stoneCount(stones)}</div>
    <div class="smithStock">Übrig · ${smithNum(S.gold-gold)} Gold · ${stoneCount(S.stones-stones)}</div>
    <button class="btn gold" id="confirmAll">Jetzt verstärken</button>
    <button class="btn blue" id="cancelAll">Abbrechen</button></div>`,body=>{
    body.querySelector('#cancelAll').onclick=closeModal;
    body.querySelector('#confirmAll').onclick=e=>{
      if(!body.isConnected||e.currentTarget.disabled)return;
      if(S.gold<gold||S.stones<stones){closeModal();return;}
      e.currentTarget.disabled=true;
      S.gold-=gold;S.stones-=stones;
      items.forEach((it,i)=>it.lvl=plan[i].lvl);
      dq(7,count);saveGame();closeModal();render();window.SFX?.fx('anvil');
      toast('Verstärkt · +'+(after.kk-before.kk)+' KK');
    };
  });
}
const reforgeCost=it=>{const n=Math.max(0,Math.floor(+it.reforgeCount||0));return {gold:1000+500*n,stones:2+n};};
const reforgePrice=c=>smithNum(c.gold)+' Gold · '+stoneCount(c.stones);
function slotDetail(k,receipt=null){
  const W=S.weapon,it=k==='w'?W:S.gear[+k],name=k==='w'?W.n:SLOTS[+k][0],n=k==='w'?2:sockN(it);if(!it.gems)it.gems=[];
  const sk=[];for(let s2=0;s2<n;s2++){const x=it.gems[s2];sk.push(x?`<button class="skt" data-s="${s2}"><i style="background:${gemCol(x.n)}"></i><b>${x.n}</b><span class="muted">Stufe ${x.lv}</span></button>`:`<button class="skt empty" data-s="${s2}"><i></i><span class="muted">+ Juwel</span></button>`);}
  const next=k==='w'||n===4?'':` · nächster bei +${n*20}`;
  const detailHtml=()=>`${upgradeCard(k,it,receipt)}${k==='w'?`<div class="smithSockets">${synText()}</div><h2 class="sec" style="margin-top:10px">Element der Waffe</h2><div class="row" style="gap:4px;flex-wrap:wrap">${Object.keys(ELEM).map(e=>`<button class="btn small ${e===(W.el||heroOf().el)?'gold':''}" data-el="${e}" style="padding:6px 8px">${ELEM[e].g}</button>`).join('')}</div><span class="sm muted" style="display:block;margin-top:8px">Element wechseln kostet 50 \ud83d\udc8e. Passt es zum Helden, wirkt die Symbiose.</span>`:''}
   <div class="smithSockets">Sockel · ${n} offen${next}</div><div class="sockets">${sk.join('')}</div>
   <div class="smithPanel" style="margin-top:12px;--metal:#88b9ff"><b>Zusatzbonus umschmieden</b>
   ${it.bon.length?`<div class="bonusChoice"><label for="reforgeSlot" class="sm muted">Bonus wählen</label><button type="button" class="bonusTrigger" id="reforgeSlot" aria-expanded="false" aria-controls="reforgeOptions">${percentLabel(it.bon[0])}</button><div id="reforgeOptions" class="bonusOptions" role="group" aria-label="Zusatzbonus auswählen" hidden>${it.bon.map((v,i)=>`<button type="button" data-reforge-option="${i}" aria-pressed="${i===0}">${percentLabel(v)}</button>`).join('')}</div></div>`:'<span class="sm muted">Neuen Zusatzbonus würfeln.</span>'}
   <button class="btn" data-ui="primary" id="reroll" ${S.gold<reforgeCost(it).gold||S.stones<reforgeCost(it).stones?'disabled':''}>Umschmieden <span class="cost num">${reforgePrice(reforgeCost(it))}</span></button>
   <div class="smithStock">Du entscheidest danach. Die Kosten fallen auch an, wenn du den alten Bonus behältst.</div></div>`;
  const equipped=()=>it===(k==='w'?S.weapon:S.gear[+k]);
  const compare=bb=>{
    const offer=it.reforgeOffer;if(!offer)return;
    const rows=arr=>arr.map((v,i)=>`<div class="${i===offer.index?'reforge-changed':''}">${v}</div>`).join('')||'Kein Zusatzbonus';
    bb.innerHTML=`<div class="smithPanel reforge-compare" style="--metal:#88b9ff"><b class="disp">Bonus vergleichen</b><div class="fg-cmp"><div><span class="sm muted">Alt · angelegt</span>${rows(offer.old)}</div><i>→</i><div><span class="sm muted">Neu · Angebot</span>${rows(offer.next)}</div></div>
    <div class="smithCost">Bezahlt · ${reforgePrice(offer)}</div><div class="smithStock">Nächster Wurf · ${reforgePrice(reforgeCost(it))}</div><button class="btn" data-ui="neutral" id="reforgeKeep">Alt behalten</button><button class="btn gold" id="reforgeAccept">Neu übernehmen</button></div>`;
    const finish=(e,accept)=>{
      if(!e.currentTarget.isConnected||!equipped()||it.reforgeOffer!==offer)return;
      if(accept)it.bon=offer.next.slice();
      delete it.reforgeOffer;saveGame();
      bb.innerHTML=detailHtml();bind(bb);render();refreshTop();
      toast(accept?'Neuer Bonus übernommen':'Alter Bonus behalten');
    };
    bb.querySelector('#reforgeKeep').onclick=e=>finish(e,false);
    bb.querySelector('#reforgeAccept').onclick=e=>finish(e,true);
  };
  const bind=bb=>{
   let bonusIndex=0;
   const trigger=bb.querySelector('#reforgeSlot'),choices=bb.querySelector('#reforgeOptions');
   if(trigger&&choices){
     const toggle=(open,focus=false)=>{choices.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(focus)(open?choices.querySelector('[aria-pressed="true"]'):trigger)?.focus();};
     trigger.onclick=()=>toggle(choices.hidden);
     choices.querySelectorAll('[data-reforge-option]').forEach(x=>x.onclick=()=>{
       const i=+x.dataset.reforgeOption;if(!Number.isInteger(i)||i<0||i>=it.bon.length)return;
       bonusIndex=i;trigger.textContent=percentLabel(it.bon[i]);
       choices.querySelectorAll('[data-reforge-option]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.reforgeOption===i)));toggle(false,true);
     });
     choices.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();toggle(false,true);}};
   }
   bb.querySelectorAll('[data-s]').forEach(x=>x.onclick=()=>{const si=+x.dataset.s;const cur=it.gems[si];if(cur){S.gems[cur.n]++;it.gems[si]=null;toast(cur.n+' entfernt');slotDetail(k);return;}
     const av=GEMS.filter(g=>S.gems[g[0]]>0);
     modal('Juwel einsetzen',`<ul class="list">${av.map(g=>`<li><button class="up" style="width:100%" data-n="${g[0]}"><span class="gem" style="background:none;padding:0"><i style="background:${g[2]}"></i></span><span><b>${g[0]}</b> Stufe ${S.gemLv[g[0]]} · ×${S.gems[g[0]]}<small>${g[1]}</small></span></button></li>`).join('')||'<li class="muted sm">Keine Juwelen im Inventar. Mine und Juwelen-Dungeon liefern welche.</li>'}</ul>`,b3=>b3.querySelectorAll('[data-n]').forEach(y=>y.onclick=()=>{const gn=y.dataset.n;S.gems[gn]--;it.gems[si]={n:gn,lv:S.gemLv[gn]};toast(gn+' eingesetzt');render();slotDetail(k);}));});
   bb.querySelectorAll('[data-el]').forEach(x=>x.onclick=()=>{const e=x.dataset.el;if(e===W.el)return;if(S.dia<50){toast('Nicht genug Diamanten.');return;}S.dia-=50;W.el=e;W.n=({blitz:'Blitzstab',feuer:'Flammenstab',wasser:'Wasserstab',erde:'Erdstab',eis:'Froststab',wind:'Windstab',licht:'Lichtstab',schatten:'Schattenstab'})[e];W.bon[0]=ELEM[e].n+'schaden +10 %';render();slotDetail(k);});
   bb.querySelector('#slUp').onclick=e=>{
     if(!bb.isConnected||!canUp(it)||e.currentTarget.disabled)return;
     e.currentTarget.disabled=true;
     const kk=stats().kk;
     payUp(it);it.lvl++;dq(7);saveGame();window.SFX?.fx('anvil');
     render();slotDetail(k,{kk,socket:k!=='w'&&sockN(it)>n});
   };
   bb.querySelector('#reroll').onclick=e=>{
     if(!e.currentTarget.isConnected||!equipped()||it.reforgeOffer)return;
     const c=reforgeCost(it),old=it.bon.slice(),index=bonusIndex;
     if(S.gold<c.gold||S.stones<c.stones||!Number.isInteger(index)||index<0||index>=Math.max(1,old.length))return;
     const next=old.slice();next[index]=pick(BONI.filter(v=>v!==old[index]));
     S.gold-=c.gold;S.stones-=c.stones;it.reforgeCount=Math.max(0,Math.floor(+it.reforgeCount||0))+1;
     it.reforgeOffer={index,old,next,...c};saveGame();refreshTop();window.SFX?.fx('anvil');compare(bb);
   };
  };
  modal(name,detailHtml(),bb=>it.reforgeOffer?compare(bb):bind(bb));
}
const G2={wing:['Flügel','ATK',3],veh:['Fahrzeug','HP',2]};
const g2Cost=x=>20+x.lv*8;
function drawExtras(c,x,y,s,t){const k=s/30;
  if(S.extra.wing){c.save();c.translate(x,y-4*k);const f=Math.sin(t*6)*0.12;[-1,1].forEach(d=>{c.save();c.scale(d,1);c.rotate(-0.35+f);const g=c.createLinearGradient(0,0,34*k,-10*k);g.addColorStop(0,'rgba(140,240,160,.95)');g.addColorStop(1,'rgba(200,255,210,.35)');c.fillStyle=g;c.beginPath();c.moveTo(4*k,0);c.quadraticCurveTo(30*k,-26*k,40*k,-6*k);c.quadraticCurveTo(28*k,2*k,34*k,10*k);c.quadraticCurveTo(18*k,6*k,4*k,6*k);c.fill();c.restore();});c.restore();}
  if(S.extra.veh){c.save();c.translate(x,y+29*k+Math.sin(t*3)*1.5*k);c.fillStyle='rgba(0,0,0,.2)';c.beginPath();c.ellipse(0,10*k,26*k,4*k,0,0,7);c.fill();c.fillStyle='#b8323a';c.beginPath();c.moveTo(-26*k,0);for(let i=0;i<=8;i++){const xx=-26*k+i*6.5*k;c.lineTo(xx,Math.sin(t*5+i)*1.5*k);}c.lineTo(26*k,5*k);c.lineTo(-26*k,5*k);c.fill();c.strokeStyle='#ffc93a';c.lineWidth=1.5*k;c.stroke();c.restore();}}
function pickExtra(k){const base=EXTRA[k],E=k==='frame'?[base[0],base[1],[...base[2],['Sammlerrahmen','50 % einer Sammlung · kosmetisch',bookHas(50)?1:0],['Schmiedemeister','Donnerschmiede · kosmetisch',S.pev.forgeFrame?1:0]]]:base;if(G2[k])return pickG2(k);
  modal(E[0],`<div class="coll">${E[2].map((x,i)=>`<button class="coll-it ${x[2]?'':'lock'} ${S.extra[k]===x[0]?'on':''}" data-e="${x[0]}" data-o="${x[2]}" style="--rc:${['#5fb0ff','#b47dff','#ff9d3a','#ff5a5a'][Math.min(3,i)]}"><div class="coll-ic">${xImg(x[0],E[1])}${x[2]?'':'<i class="coll-lk">\ud83d\udd12</i>'}${S.extra[k]===x[0]?'<i class="coll-eq">angelegt</i>':''}</div><b>${x[0]}</b><small>${percentLabel(x[1])}</small></button>`).join('')}</div><p class="sm muted" style="text-align:center;margin-top:10px">${k==='frame'?'Rahmen aus Sammelbuch und Donnerschmiede schmücken dein Profil.':'Jedes besessene Teil zählt dauerhaft als Besitzbonus.'}</p>`,
   b=>b.querySelectorAll('[data-e]').forEach(x=>x.onclick=()=>{if(x.dataset.o!=='1'&&!S.inf){toast('Noch nicht im Besitz · Sammelbuch oder Events');return;}S.extra[k]=x.dataset.e;saveGame();closeModal();render();}));}
function pickG2(k){if(k==='veh'&&S.extra.veh==='Gewitterwolke')S.glCloud=true;const E=k==='veh'?EXTRA[k].map((x,i)=>i===2?x.map(r=>r[0]==='Gewitterwolke'?[r[0],r[1],(S.glCloud||S.extra.veh===r[0])?1:0]:r):x):EXTRA[k],X=S.gear2[k],G=G2[k];
  const g=()=>{const c=g2Cost(X),need=(X.st+1)*3;return `<div class="card stack" style="text-align:center"><span class="xbig">${xImg(S.extra[k],E[1])}</span><b class="disp" style="font-size:20px">${S.extra[k]||'–'}</b><span class="stars">${'★'.repeat(X.st)}${'☆'.repeat(5-X.st)}</span>
    <div class="stat" style="text-align:left"><span>Stufe</span><b class="num">${X.lv}</b><span>${G[1]}</span><b class="num">+${X.lv*G[2]} %</b> ${X.st>0?`<span>Kampfbonus</span><b>${k==='wing'?'Ausweichen +'+pctDE(X.st*2):'Tempo +'+pctDE(X.st*3)}</b>`:''}</div>
    <div class="row" style="gap:8px;justify-content:center"><button class="btn small" id="gU" ${S.essenz<c?'disabled':''}>Stufe +1 <span class="cost num">${c} \u2728 Essenz</span></button><button class="btn small blue" id="gS" ${X.st>=5?'disabled':''}>Stern +1 <span class="cost">${need} Duplikate</span></button></div>
    <span class="sm muted num">Essenz: ${S.essenz} · Duplikate aus Events, Glücksmaschine, Sprint- und Event-Shop</span></div>
    <h2 class="sec" style="margin-top:10px">Aussehen wählen</h2>
    ${k==='veh'&&S.extra.veh?'<button class="btn small blue" data-e="" data-o="1">Reittier ablegen</button>':''}<ul class="list">${E[2].map(x=>`<li><button class="up" style="width:100%;${x[2]?'':'opacity:.45'}" data-e="${x[0]}" data-o="${x[2]}"><span class="g">${xImg(x[0],E[1])}</span><span><b>${x[0]}</b> ${S.extra[k]===x[0]?'<span class="tag">angelegt</span>':''}<small>${percentLabel(x[1])}${x[2]?'':' · \ud83d\udd12 noch nicht im Besitz'}</small></span></button></li>`).join('')}</ul><p class="sm muted">Im Kampf und auf dem Startbildschirm sichtbar. Jedes besessene Teil zählt als Besitzbonus.</p>`;};
  modal(E[0],g(),function m(b){b.querySelector('#gU').onclick=()=>{const c=g2Cost(X);if(S.essenz<c)return;S.essenz-=c;X.lv++;toast(E[0]+' Stufe '+X.lv);b.innerHTML=g();m(b);refreshTop();};
    b.querySelector('#gS').onclick=()=>toast('Duplikate erhältst du aus Events und Shops.');
    b.querySelectorAll('[data-e]').forEach(x=>x.onclick=()=>{if(x.dataset.o!=='1'&&!S.inf){toast('Noch nicht im Besitz · kommt aus Events oder Spezial-Events');return;}S.extra[k]=x.dataset.e;saveGame();b.innerHTML=g();m(b);render();});});
}
// Feste Gruppen- und Etappen-IDs aus den alten Spielständen beibehalten.
const BOOK_GROUPS=[
  {name:'Helden',keys:Object.keys(HEROES),label:k=>HEROES[k].n,owns:k=>!!S.owned[k],ticket:'ticketsH',ticketName:'Helden-Ticket',art:k=>`<canvas width="96" height="96" data-bh="${k}"></canvas>`},
  {name:'Begleiter',keys:Object.keys(COMPS),label:k=>COMPS[k].n,owns:k=>!!S.compOwn[k],ticket:'ticketsB',ticketName:'Begleiter-Ticket',art:k=>`<canvas width="96" height="96" data-bc="${k}"></canvas>`},
  {name:'Fähigkeiten',keys:FAEH.map(f=>f[0]),label:k=>faOf(k)[1],owns:k=>!!S.fa[k],ticket:'faT',ticketName:'Fähigkeiten-Ticket',art:k=>`<img src="img/ab_${k}.webp" alt="" loading="lazy">`}
];
const BOOK_TIERS=[
  {pct:25,dia:50,tickets:1},{pct:50,dia:100,tickets:2,extra:'Sammlerrahmen'},
  {pct:75,dia:150,tickets:3},{pct:100,dia:300,tickets:5,extra:'Titel „Sammler“'}
];
let bookTab=0;
function bookClaimed(){
  // Einige alte Profile enthalten nur einen Teil des verschachtelten Objekts.
  if(!S.book||typeof S.book!=='object'||Array.isArray(S.book))S.book={};
  if(!S.book.claimed||typeof S.book.claimed!=='object'||Array.isArray(S.book.claimed))S.book.claimed={};
  return S.book.claimed;
}
function bookHas(pct){const claims=bookClaimed();return BOOK_GROUPS.some((_,i)=>!!claims[i+'-'+pct]);}
function bookProfile(b){
  const avatar=b.querySelector('#pfCv');avatar.classList.toggle('bookFrame',S.extra.frame==='Sammlerrahmen'&&bookHas(50));
  avatar.classList.toggle('forgeFrame',S.extra.frame==='Schmiedemeister'&&S.pev.forgeFrame);
  if(bookHas(100)&&!b.querySelector('.bookTitle')){
    const title=document.createElement('span');title.className='bookTitle';title.textContent='★ Sammler';
    b.querySelector('.pf-id .tag').after(title);
  }
}
function bookProgress(){
  const claims=bookClaimed();
  return BOOK_GROUPS.map((g,i)=>{
    const total=g.keys.length,have=g.keys.filter(g.owns).length;
    return {g,i,total,have,tiers:BOOK_TIERS.map(t=>{
      const id=i+'-'+t.pct,need=Math.ceil(total*t.pct/100),claimed=!!claims[id];
      return {...t,id,need,claimed,ready:!claimed&&have>=need,g};
    })};
  });
}
function bookReady(){return bookProgress().flatMap(g=>g.tiers).filter(t=>t.ready);}
function bookLoot(icon,txt){return `<span class="bookLoot"><img src="img/${icon}.webp" alt=""><b>${txt}</b></span>`;}
function bookTickets(g,n){return n+' '+g.ticketName+(n===1?'':'s');}
function claimBook(ids){
  // Immer am aktuellen Besitz prüfen, nicht an veralteten DOM-Buttons.
  const ready=bookReady().filter(t=>ids.includes(t.id));
  if(!ready.length)return;
  const before=rewardSnapshot(),claims=bookClaimed();
  const added={dia:0,ticketsH:0,ticketsB:0,faT:0};
  for(const t of ready){
    claims[t.id]=1;
    added.dia+=t.dia;added[t.g.ticket]+=t.tickets;
  }
  for(const k of Object.keys(added))S[k]=(Number(S[k])||0)+added[k];
  const y=$('#view').scrollTop;saveGame();render();$('#view').scrollTop=y;
  showRewards(before,ready.length===1?'Etappe geschafft!':ready.length+' Etappen geschafft!',{doneId:'bookContinue',emblem:'book',subtitle:'Sammelbelohnung'});
}
function viewBuch(v){
  const progress=bookProgress(),{g,total,have,tiers}=progress[bookTab];
  const all=progress.flatMap(p=>p.tiers),ready=all.filter(t=>t.ready);
  const got=progress.reduce((n,p)=>n+p.have,0),max=progress.reduce((n,p)=>n+p.total,0);
  const next=tiers.find(t=>!t.claimed&&!t.ready);
  const reward=t=>bookLoot('i_gem',t.dia+' Diamanten')+bookLoot('i_ticket',bookTickets(t.g,t.tickets))+
    (t.extra?`<span class="bookLoot">${t.pct===50?'<img src="img/i_frame.webp" alt="">':'<i>★</i>'}<b>${t.extra}</b></span>`:'');
  v.innerHTML=`<section class="collectionBook">
    <div class="card bookSummary"><div><b>Sammelbuch</b><span>${got} / ${max} entdeckt · ${all.filter(t=>t.claimed).length} / ${all.length} Etappen abgeholt</span></div>
      ${ready.length?`<button class="btn gold" id="bookAll">Alle abholen (${ready.length})</button>`:''}</div>
    <div class="bookTabs seg">${progress.map(p=>`<button data-book-tab="${p.i}" class="${p.i===bookTab?'on':''}" aria-pressed="${p.i===bookTab}" aria-label="${p.g.name}: ${p.have} von ${p.total}, ${p.tiers.filter(t=>t.ready).length} Belohnungen verfügbar"><b>${p.g.name}</b><small>${p.have}/${p.total}${p.tiers.some(t=>t.ready)?' · !':''}</small></button>`).join('')}</div>
    <div class="card stack bookTarget"><div class="row"><b class="grow">${g.name}</b><b class="num">${have}/${total} · ${Math.floor(100*have/total)} %</b></div>
      <div class="bar gold" role="progressbar" aria-label="${g.name} gesammelt" aria-valuenow="${have}" aria-valuemax="${total}" aria-valuemin="0"><i style="width:${100*have/total}%"></i></div>
      <span class="bookNext">${have===total?'Sammlung vollständig!':next?'Noch '+(next.need-have)+' bis zur '+next.pct+'-%-Etappe.':'Alle erreichbaren Etappen geschafft.'}</span>
      <div class="bookTiers">${tiers.map(t=>`<div class="bookTier ${t.ready?'ready':t.claimed?'done':''}"><div class="bookTierHead"><b>${t.pct} %</b><small>${t.need}/${total}</small></div>
        <div class="bookTierLoot">${reward(t)}</div>
        <button class="btn small ${t.ready?'gold':''}" data-bk="${t.id}" ${!t.ready?'disabled':''}>${t.claimed?'✓ Abgeholt':t.ready?'Abholen':(t.need-have)+(t.need-have===1?' fehlt':' fehlen')}</button></div>`).join('')}</div>
    </div>
    <div class="card stack bookGallery"><div class="row"><b class="grow">Entdeckte und fehlende ${g.name}</b><small class="num">${have}/${total}</small></div>
      <div class="bk-grid">${g.keys.map(k=>`<div class="${g.owns(k)?'got':'no'}" aria-label="${g.label(k)} · ${g.owns(k)?'Im Besitz':'Fehlt'}"><span class="bookPortrait">${g.art(k)}${g.owns(k)?'<i aria-hidden="true">✓</i>':'<i aria-hidden="true">\ud83d\udd12</i>'}</span><b>${shy(g.label(k))}</b></div>`).join('')}</div>
    </div></section>`;
  v.querySelectorAll('[data-bh]').forEach(c=>portrait(c,c.dataset.bh));
  v.querySelectorAll('[data-bc]').forEach(c=>compPortrait(c,c.dataset.bc));
  v.querySelectorAll('[data-book-tab]').forEach(b=>b.onclick=()=>{if(!b.isConnected)return;bookTab=+b.dataset.bookTab;viewBuch(v);});
  v.querySelectorAll('[data-bk]').forEach(b=>b.onclick=()=>{if(b.isConnected&&!b.disabled)claimBook([b.dataset.bk]);});
  const claim=v.querySelector('#bookAll');if(claim)claim.onclick=()=>{if(claim.isConnected)claimBook(bookReady().map(t=>t.id));};
}
let TOT_OPEN=null,TOT_FX=null;
function viewStaerke(v){
  const els=Object.keys(ELEM);
  v.innerHTML=`<div class="thain"><div class="th-top"><span><img src="img/icons/curr_depth_crystal.webp" alt=""><b class="num">${fmt(S.crystals)}</b></span><b class="th-t">Totem-Hain</b><span>\u269b\ufe0f <b class="num">${S.kerne}</b></span></div>
   <div class="th-grid">${els.map((k,i)=>{const lv=S.statues[k],ma=S.mastery[k],c=10+lv*5;return `<button class="totem${TOT_FX===k?' tup':''}" data-tk="${k}" aria-label="${ELEM[k].n}-Totem" style="--ec:${ELEM[k].c};--d:${(i*-.45).toFixed(2)}s"><i class="t-aura" style="opacity:${Math.min(1,.3+lv*.07).toFixed(2)}"></i><img src="img/i_t_${k}.webp" alt="" draggable="false"><span class="t-pl"><b>${ELEM[k].n}</b><span class="num">Stufe ${lv}</span></span>${S.crystals>=c?'<i class="tcan">▲</i>':''}${ma?`<span class="t-ma num">★${ma}</span>`:''}</button>`;}).join('')}</div>
   <p class="th-hint">Tippe ein Totem an</p></div>`;
  const open=k=>{TOT_OPEN=k;const lv=S.statues[k],ma=S.mastery[k],c=10+lv*5,cm=5+ma*3,E=ELEM[k];
    const d=document.createElement('div');d.className='tdet';d.style.setProperty('--ec',E.c);
    d.innerHTML=`<div class="tdp"><button class="tdx" aria-label="Schließen">✕</button><div class="tdh"><div class="tdi"><i class="t-aura"></i><img src="img/i_t_${k}.webp" alt=""></div><div><b class="tdn">${E.n}-Totem</b><span class="num">Stufe ${lv}</span>
      <span class="tdb num">${lv?'+'+pctDE(lv):'0 % → +1 %'} ATK/HP alle Helden<br>${lv?'+'+pctDE(lv*2):'0 % → +2 %'} für ${E.n}-Helden</span></div></div>
      <button class="btn gold" data-st="${k}" data-c="${c}" ${S.crystals<c?'disabled':''}>Erwecken +1 <span class="cost num"><img src="img/icons/curr_depth_crystal.webp" alt="" style="width:18px;height:18px;vertical-align:-4px"> ${c}</span></button>
      <div class="tdm"><span><b>Meisterschaft</b> <span class="num">Stufe ${ma}/20</span><span class="sm muted">+3 % Schaden für ${E.n}-Fähigkeiten pro Stufe</span><div class="bar" style="margin-top:3px"><i style="width:${ma*5}%"></i></div></span>
      <button class="btn small blue" data-ma="${k}" data-c="${cm}" ${S.kerne<cm||ma>=20?'disabled':''}>+1 <span class="cost num">${cm} Kerne</span></button></div>
      <p class="sm muted" style="margin:6px 2px 0">Kristalle aus der Mine · Elementkerne aus Dungeons, Weltboss, Turm und Shops.</p></div>`;
    v.querySelector('.thain').appendChild(d);
    const close=()=>{TOT_OPEN=null;d.remove();};d.onclick=e=>{if(e.target===d)close();};d.querySelector('.tdx').onclick=close;
    d.querySelector('[data-st]').onclick=()=>{if(S.crystals<c)return;S.crystals-=c;S.statues[k]++;TOT_FX=k;if(window.SFX)SFX.reward();toast(E.n+'-Totem erwacht · Stufe '+S.statues[k]);render();};
    d.querySelector('[data-ma]').onclick=()=>{if(S.kerne<cm)return;S.kerne-=cm;S.mastery[k]++;TOT_FX=k;if(window.SFX)SFX.cta();toast('Meisterschaft '+E.n+' Stufe '+S.mastery[k]);render();};};
  v.querySelectorAll('[data-tk]').forEach(b=>b.onclick=()=>{if(window.SFX)SFX.tap();b.classList.remove('tw');void b.offsetWidth;b.classList.add('tw');setTimeout(()=>open(b.dataset.tk),160);});
  if(TOT_OPEN)open(TOT_OPEN);TOT_FX=null;
}
const wishArt=k=>CIMG[k]?'img/c_'+(CIMG[k]===1?k:CIMG[k])+'.webp':'img/icons/item_gift_pack.webp';
function wishPicker(r){
  if(r!==2&&r!==3)return;
  cEnsure();const keys=COMP_BY(r);
  modal(RAR[r].n+' · Wunsch-Slot',`<div class="wishChoices">${keys.map(k=>`<button class="wishSlot ${S.cwish[r]===k?'selected':''}" data-wk="${k}" style="--rc:${RAR[r].c}"><img src="${wishArt(k)}" alt=""><b>${COMPS[k].n}</b></button>`).join('')}</div>
    ${S.cwish[r]?'<button class="btn small blue" id="wishClear">Wunsch entfernen</button>':''}
    <p class="sm muted">Bei einer Ziehung dieser Seltenheit ist es zu 50 % dein Wunsch.</p>`,root=>{
    const choose=k=>{if(k&&!keys.includes(k))return;S.cwish[r]=k;saveGame();closeModal();render();MODALS.begl();toast(k?COMPS[k].n+' als Wunsch gesetzt':'Wunsch entfernt');};
    root.querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>choose(b.dataset.wk));
    const clear=root.querySelector('#wishClear');if(clear)clear.onclick=()=>choose(null);
  });
}
function viewBegl(v){
  cEnsure();
  v.innerHTML=`<h2 class="sec">Begleiter</h2><p class="sm muted" style="margin:0 2px 8px">Bis zu 3 Begleiter fliegen mit und geben Werte. Seltenheit: Gewöhnlich, Ungewöhnlich, Selten, Episch, Legendär, Mythisch. Höhere Seltenheit = stärkere und mehr Werte. Doppelte geben Fragmente für Sterne, Essenz gibt Level. Ab 3★ wird die Gabe frei, die oft an Element, Waffe oder Familie hängt. Antippen für Details.</p>
   <div class="comps" id="comps"></div>${(()=>{cEnsure();const fs=cFamSets();return `<div class="cd-set sm">${fs.length?fs.map(([f,n,m])=>`${CFAM[f][0]} <b>${CFAM[f][1]} ×${n}</b>: ${cTxt(CFAM[f][2],m)}`).join('<br>'):'Familien-Bonus: 2 Begleiter derselben Familie (\ud83e\udd8b Insekten · \ud83e\udeb6 Vögel · \u2728 Fabelwesen) geben einen Extra-Bonus.'}${cPerle()?`<br>\ud83d\udca0 <b>Perle</b>: alle Begleiter-Werte +${cPerle()} %`:'<br>\ud83d\udca0 Tipp: Perlen in der Rüstung verstärken alle Begleiter-Werte (+3 % je Stufe).'}</div>`;})()}
   <div class="wishList"><b>Wunschliste</b><div class="wishSlots">${[2,3].map(r=>{const k=S.cwish[r],c=COMPS[k];return `<button class="wishSlot" data-wish="${r}" style="--rc:${RAR[r].c}">${c?'<img src="' +wishArt(k)+'" alt="">':'<span class="wishPlus">+</span>'}<span><small>${RAR[r].n}</small><b>${c?c.n:'Wunsch-Slot'}</b></span></button>`;}).join('')}</div></div><div class="row" style="margin:10px 0 4px"><span class="grow sm muted">Begleiter-Tickets: <b class="num" style="color:var(--ink)">${S.ticketsB}</b> · Essenz: <b class="num" style="color:var(--ink)">${S.essenz}</b></span><button class="btn small blue" id="cpull">\ud83c\udfab Zu den Ziehungen</button></div>
   <h2 class="sec" style="margin-top:10px">Sammlung</h2><div class="comps" id="call"></div>`;
  cEnsure();const cs=$('#comps');[0,1,2].forEach(i=>{const d=document.createElement('button');const k=S.comp[i];
    if(i===2){d.className='cslot locked';d.innerHTML='\ud83d\udd12<span>Kapitel 7</span>';cs.appendChild(d);return;}
    d.className='cslot';if(k){d.style.setProperty('--rc',RAR[COMPS[k].rar].c);d.innerHTML=`<canvas width="112" height="112"></canvas><b>${COMPS[k].n}</b>${starHtml(S.compOwn[k])}<span class="muted">Lv ${S.clv[k]||1} · ${compB(k)}</span>`;}
    else d.innerHTML='<span class="add" style="font-size:24px;color:var(--muted)">+</span><span class="muted">Begleiter wählen</span>';
    d.onclick=()=>pickComp(i);cs.appendChild(d);if(k)compPortrait(d.querySelector('canvas'),k);});
  v.querySelectorAll('[data-wish]').forEach(x=>x.onclick=()=>wishPicker(+x.dataset.wish));
  $('#cpull').onclick=()=>{closeModal&&document.querySelector('#modalRoot .scrim')&&closeModal();document.querySelector('[data-tab=zieh]').click();};
  const ca=$('#call');Object.keys(COMPS).sort((a,b)=>(!!S.compOwn[b]-!!S.compOwn[a])||COMPS[b].rar-COMPS[a].rar).forEach(k=>{const d=document.createElement('button');d.className='cslot';const own=S.compOwn[k];d.style.setProperty('--rc',own?RAR[COMPS[k].rar].c:'#3c4479');if(!own)d.style.opacity=.45;const need=own&&own<HMAX?HSTAR[own]:0,fr=S.cfr[k]||0;d.innerHTML=`<canvas width="112" height="112"></canvas>${compCan(k)?'<span class="h-up">▲</span>':''}<b>${COMPS[k].n}</b><span style="color:${RAR[COMPS[k].rar].c};font-size:10px">${RAR[COMPS[k].rar].n}${COMPS[k].src?' · '+COMPS[k].src:''}</span>${own?starHtml(own)+`<span class="h-fr"><i style="width:${need?Math.min(100,fr/need*100):100}%"></i></span>`:''}<span class="muted">${own?'Lv '+(S.clv[k]||1):'\ud83d\udd12'} · ${own?compB(k):COMPS[k].b}</span>`;if(compCan(k))d.classList.add('can');d.style.cursor='pointer';d.onclick=()=>compDetail(k);ca.appendChild(d);compPortrait(d.querySelector('canvas'),k);});
}
function viewJuwel(v){
  const tot=Object.values(S.gemLv).reduce((a,b)=>a+b,0);
  v.innerHTML=`<h2 class="sec">Juwelen</h2>
   <div class="card stack"><div class="row sm"><span class="grow muted">Resonanz-Gesamtstufe</span><b class="num">${tot} / 50</b></div><div class="bar gold"><i style="width:${tot*2}%"></i></div><span class="sm muted">Bei 50: +10 % ATK. 3 gleiche Juwelen verschmelzen zur nächsten Stufe. Einsetzen: Rüstung → Slot antippen.</span></div>
   <div class="gems" id="gems" style="margin-top:8px"></div>
   <button class="btn blue" id="merge" style="width:100%;margin-top:10px">Alle verschmelzen</button>`;
  const gm=$('#gems');GEMS.forEach(([n,stat,col])=>{const d=document.createElement('div');d.className='gem';d.innerHTML=`<i style="background:${col}"></i><b>${n}</b><span class="muted">${stat}</span><span class="num">Stufe ${S.gemLv[n]} · ×${S.gems[n]}</span>`;gm.appendChild(d);});
  $('#merge').onclick=()=>{let m=0;GEMS.forEach(([n])=>{while(S.gems[n]>=3){S.gems[n]-=2;S.gemLv[n]++;m++;}});toast(m?m+' Verschmelzung'+(m>1?'en':'')+'! Resonanz steigt.':'Noch keine 3 gleichen Juwelen.');render();};
}
const PITY={held:[100,'Episch-Held garantiert','hP'],begl:[100,'Episch-Begleiter garantiert','bP'],waffe:[100,'Epische Waffe garantiert','wP'],bau:[50,'Legendär garantiert','bau'],baue:[50,'mythischer Wahl-Turm','bauEv']};
const ODDS={held:'Basis-Held 94 % · Episch 6 % · alle 100 Züge Episch garantiert · Mythische Helden gibt es nur im Heldenevent',begl:'Gewöhnlich 40 % · Ungewöhnlich 30 % · Selten 25 % · Episch 5 % · alle 100 Züge Episch garantiert · Legendär und Mythisch nur aus Shops und Spezial-Event',waffe:'Ungewöhnlich 55 % · Selten 30 % · Episch 12 % · Legendär 3 % · alle 100 Züge Episch garantiert'};
const ZART={held:['h_panda','h_gorilla','h_loewe'],begl:['c_lichtfee','c_drache','c_phoenix'],fa:['ab_kette','ab_meteor','ab_nova'],waffe:['i_staff2','i_staff1','i_staff3'],bau:['t_bambus','t_kanone','t_schuss'],baue:['t_eis','t_feuer','t_schatten']};
function viewZieh(v){
  bpEnsure();zlEnsure();const zi=(f,x='')=>`<img class="zico" src="${({ticket:'img/icons/item_hero_ticket.webp',scroll:'img/icons/item_skill_ticket.webp',gem:'img/icons/curr_diamond.webp'})[f]||'img/i_'+f+'.webp'}" alt="" style="${x}">`;const P=[['held','Helden-Ziehung','ticketsH',zi('ticket')],['begl','Begleiter-Ziehung','ticketsB',zi('ticket','filter:hue-rotate(80deg) saturate(1.2)')],['fa','Fähigkeiten-Ziehung','faT',zi('scroll')],['waffe','Waffen-Ziehung','dia',zi('gem')],['bau','Bauplan-Ziehung','ticketsBP',zi('blueprint')],['baue','Turm-Event · Mythische Türme','bpEvT',zi('cards')]];
  const lvChip=p=>{if(p[0]==='fa'){const i=faLv(),o=FA_LV[i],nx=FA_LV[i+1];return `<button class="zl zl-btn" data-o="fa"><span class="zl-lv">Lv ${i+1}</span><div class="zl-bar"><i style="width:${nx?(S.pz.fa-o[0])/(nx[0]-o[0])*100:100}%"></i><span class="num">${nx?numDE(S.pz.fa)+'/'+numDE(nx[0]):'MAX'}</span></div><span class="zl-i">ⓘ</span></button>`;}
    if(ZPITY[p[0]]){const z=zlInfo(p[0]);return `<button class="zl zl-btn" data-o="${p[0]}"><span class="zl-lv">Lv ${z.lv}</span><div class="zl-bar"><i style="width:${z.cur/z.need*100}%"></i><span class="num">${numDE(z.cur)}/${numDE(z.need)}</span></div><span class="zl-i">ⓘ</span></button>`;}
    return `<button class="zl zl-btn" data-o="${p[0]}"><span class="zl-lv">Chancen</span><span class="zl-i">ⓘ</span></button>`;};
  const pityTx=p=>{if(p[0]==='fa'){const o=faOdds();return `\ud83d\udd35 ${pctDE(o[1])} · \ud83d\udfe3 ${pctDE(o[2])} · \ud83d\udd34 ${pctDE(o[3])}`;}if(ZPITY[p[0]])return `<span>${numDE(ZPITY[p[0]][0]-S.pity2[p[0]])}×</span> bis ${ZPITY[p[0]][1]} garantiert`;const P2=PITY[p[0]],c=S.pz[P2[2]]%P2[0];return `<span>${P2[0]-c}×</span> bis ${P2[1]}`;};
  const have=p=>S[p[2]]||0;
  const price=(p,n)=>{
    const plan=p[0]==='bau'||p[0]==='baue';
    const {tickets,gems}=plan?bpPrice(p[0]==='baue',n):p[0]==='waffe'?{tickets:0,gems:150*n}:{tickets:n,gems:0};
    const parts=[tickets&&p[3]+' '+numDE(tickets),gems&&zi('gem')+' '+numDE(gems)].filter(Boolean);
    return `<button class="zbtn ${n===10?'gold':'blue'}" data-p="${p[0]}" data-n="${n}" ${have(p)<tickets||S.dia<gems?'data-low="1"':''}
      aria-label="${n}× ziehen für ${tickets} Tickets und ${gems} Diamanten"><b>${n}× ziehen</b><small class="num">${parts.join(' + ')}</small></button>`;
  };
  v.innerHTML=`${S.bpChoices?`<button class="btn gold" id="bpClaim">Mythischen Turm wählen · ${S.bpChoices}</button>`:''}<div class="stack" style="gap:16px">${P.map(p=>`<div class="pcard bn bn-${p[0]}"><div class="bn-art">${(ZART[p[0]]||[]).map((a,i)=>`<img src="img/${a}.webp" alt="" style="--i:${i}">`).join('')}</div>
    <div class="bn-t">${p[1]}</div><div class="bn-info"><span class="bn-have">${p[3]} <b class="num">${fmt(have(p))}</b></span>${lvChip(p)}<small class="num">${pityTx(p)}</small></div>
    <div class="bn-btns">${[1,10].map(n=>price(p,n)).join('')}</div></div>`).join('')}</div>`;
  if(S.bpChoices)v.querySelector('#bpClaim').onclick=bpChoose;
  {const ev=[...v.querySelectorAll('.pcard')].pop();if(ev){const pk=document.createElement('button');pk.className='btn small';pk.dataset.ui='neutral';pk.textContent='\ud83d\udcb3 Paket';ev.appendChild(pk);pk.onclick=()=>modal('\ud83c\udf1f Mythischer Turm sofort',`<div class="card stack" style="text-align:center;box-shadow:inset 0 0 0 2px var(--danger)"><b class="disp" style="font-size:22px;color:#ff9b9b">Mythischer Turm nach Wahl</b><span class="sm">Sofort einen der 8 Element-Türme aussuchen · dazu 20 Event-Tickets</span><b class="disp" style="font-size:26px">14,99 €</b><span class="sm muted">Im Test wird nichts abgebucht.</span></div><button class="btn gold" id="buyM" style="width:100%;margin-top:10px">Kaufen (Test)</button>`,m=>m.querySelector('#buyM').onclick=()=>{S.bpEvT+=20;S.bpChoices++;saveGame();closeModal();render();bpChoose();});}}
  v.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>doPull(b.dataset.p,+b.dataset.n));
  v.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>zlChances(b.dataset.o));
}
// Chancen-Übersicht je Ziehung, mit Level-Pfeilen zum Blättern
function zlChances(k,Lv){zlEnsure();const cur=k==='fa'?faLv()+1:ZPITY[k]?zlInfo(k).lv:1,maxL=k==='fa'?FA_LV.length:ZPITY[k]?40:1;Lv=Math.max(1,Math.min(maxL,Lv||cur));
  const pool=(imgs)=>`<div class="zc-pool">${imgs.map(s=>`<img src="${s}" alt="">`).join('')}</div>`;
  const tier=(n,c,p,imgs)=>`<div class="zc-t" style="--qc:${c}"><div class="zc-h"><b>${n}</b><span class="num">${String(p).replace('.',',')} %</span></div>${imgs&&imgs.length?pool(imgs):''}</div>`;
  const hImg=k=>'img/h_'+(HEROES[k].m3||'schimpanse')+'.webp',cImg=k=>CIMG[k]?'img/c_'+(CIMG[k]===1?k:CIMG[k])+'.webp':null;
  let body='',note='';
  if(k==='fa'){const o=FA_LV[Lv-1],all=FAEH.map(f=>'img/ab_'+f[0]+'.webp');body=tier('Selten',QUAL[0][1],o[1],all)+tier('Episch',QUAL[1][1],o[2],all)+tier('Mythisch',QUAL[2][1],o[3],all);note=`Jedes Level gibt zusätzlich +1 % Fähigkeiten-Schaden. Level ${Lv} ab ${o[0]} Ziehungen. Doppelte werden zu Fragmenten (Selten 10 · Episch 30 · Mythisch 100).`;}
  else if(k==='held'){const o=zlOdds('held',Lv);body=tier('Basis-Held',RAR[1].c,(100-o.ep).toFixed(2),HERO_BASE.map(hImg))+tier('Episch',RAR[3].c,o.ep,HERO_EPIC.map(hImg));note=`Episch garantiert nach ${ZPITY.held[0]} Zügen ohne Episch. Doppelte Helden = ${HDUP} Fragmente. Mythische Helden nur im Heldenevent.`;}
  else if(k==='begl'){const o=zlOdds('begl',Lv),im=r=>COMP_BY(r).map(cImg).filter(Boolean);body=tier('Gewöhnlich',RAR[0].c,o.ge,im(0))+tier('Ungewöhnlich',RAR[1].c,o.un,im(1))+tier('Selten',RAR[2].c,o.se,im(2))+tier('Episch',RAR[3].c,o.ep,im(3));note=`Episch garantiert nach ${ZPITY.begl[0]} Zügen ohne Episch. Wunschliste: Ist ein Seltener oder Epischer gezogen, ist es zu 50 % dein Wunsch. Doppelte = Fragmente + ${CDUPE} Essenz.`;}
  else if(k==='waffe'){const o=zlOdds('waffe',Lv);body=tier('Gewöhnlich',RAR[0].c,o.ge)+tier('Ungewöhnlich',RAR[1].c,o.un)+tier('Selten',RAR[2].c,o.se)+tier('Episch',RAR[3].c,o.ep)+tier('Legendär',RAR[4].c,o.le);note=`Episch garantiert nach ${ZPITY.waffe[0]} Zügen ohne Episch. Ist die Waffe nicht besser als deine, gibt es Schmiedesteine.`;}
  else if(k==='bau'){const o=zlOdds('bau',Lv);body=tier('Ungewöhnlich · Bambus-Speerturm',RAR[1].c,(o.un*.55).toFixed(2),['img/t_bambus.webp'])+tier('Ungewöhnlich · Gebäude-Fragmente',RAR[1].c,(o.un*.45).toFixed(2),BPBLD.map(bpImg))+tier('Episch · Kanonenturm',RAR[3].c,o.ep,['img/t_kanone.webp'])+tier('Legendär · Jadeturm',RAR[4].c,o.le,['img/t_jade.webp']);note=`Legendär garantiert alle ${ZPITY.bau[0]} Züge. Ein Duplikat gibt 6 Fragmente für Sterne.`;}
  else {body=tier('Mythischer Element-Turm',RAR[5].c,'0.5',['blitz','feuer','wasser','erde','eis','wind','licht','schatten'].map(e=>'img/t_'+e+'.webp'))+tier('Legendär · Jadeturm',RAR[4].c,'13.5',['img/t_jade.webp'])+tier('Episch · Kanonenturm',RAR[3].c,30,['img/t_kanone.webp'])+tier('Ungewöhnlich · Bambus',RAR[1].c,56,['img/t_bambus.webp']);note='Alle 50 Züge ein mythischer Turm deiner Wahl. Event-Tickets bleiben fürs nächste Event erhalten.';}
  modal('Chancen-Übersicht',`<div class="zc-lv">${maxL>1?`<button class="zc-a" data-l="${Lv-1}" ${Lv<=1?'disabled':''}>‹</button>`:''}<b>${maxL>1?'Lv '+Lv:''}${Lv===cur&&maxL>1?' <small>(dein Level)</small>':''}</b>${maxL>1?`<button class="zc-a" data-l="${Lv+1}" ${Lv>=maxL?'disabled':''}>›</button>`:''}</div>${body}<p class="sm muted" style="margin:10px 2px 0">${note}</p>${maxL>1?'<p class="sm muted" style="margin:6px 2px 0">Mit jeder Ziehung steigt das Ziehungslevel, und die Chancen werden besser.</p>':''}`,b=>b.querySelectorAll('[data-l]').forEach(x=>x.onclick=()=>zlChances(k,+x.dataset.l)));}
// Ein Ergebnis wird einmal verbucht. Die Inszenierung ändert nur die Anzeige.
function pullRefresh(){
  const y=$('#view').scrollTop;
  saveGame();render();
  if(!S.bpChoices)$('#view').scrollTop=y;
}
function showReveal(out,choice=false,before=null){
  if(!out.length)return;
  const rank=o=>Math.max(0,RAR.findIndex(r=>r.c===o[2]));
  const score=o=>rank(o)*2+Number(/neu!/i.test(o[1]));
  const best=out.reduce((a,b)=>score(b)>score(a)?b:a);
  const instant=window.__noAnim||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const d=document.createElement('div'),multi=out.length>1;
  d.id='reveal';d.setAttribute('role','dialog');d.setAttribute('aria-label','Ergebnis der Ziehung');
  const art=o=>o[3]?`<img src="${o[3]}" alt="">`:`<span>${o[0]}</span>`;
  const line=o=>o[1].replace('\ud83e\udde9','Fragmente').replace(/ neu!$/,' · Neu!');
  d.innerHTML='<div class="summonStage"></div><button class="btn gold" id="rvOk">Überspringen</button>';
  $('#phone').appendChild(d);
  const stage=d.querySelector('.summonStage'),next=d.querySelector('#rvOk');
  let timer,scroll=0;
  function detail(o){
    const guest=HEROES[o[4]],rare=rank(o)>=3;
    d.classList.remove('allPrizes');
    d.style.setProperty('--rc',o[2]);
    d.classList.toggle('rareArrival',rare);
    d.dataset.element=guest?.el||'';
    d.dataset.rank=rank(o);
    d.style.setProperty('--accent',guest?ELEM[guest.el].c:o[2]);
    const quote=guest&&(greetings[guest.m3]||heroTales[guest.m3]?.[1]);
    const motes=Array.from({length:rare?16:8},(_,i)=>
      `<i style="--turn:${i*137}deg;--delay:${i%5*.08}s"></i>`).join('');
    const st=guest&&S.owned[o[4]],fr=guest&&S.hfr[o[4]]||0;
    const goal=st&&st<HMAX?HSTAR[st]:0;
    stage.innerHTML=`<div class="arrival" aria-hidden="true">${motes}</div>
      <div class="spirit">${art(o)}</div>
      ${guest?`<div class="arrivalName">${ELEM[guest.el].g} ${ELEM[guest.el].n} · ${faOf(guest.sig)?.[1]||guest.sk[1]}</div>`:''}
      <div class="spiritTitle"><b>${RAR[rank(o)].n}</b><h3>${line(o)}</h3>
      ${quote?`<p>„${quote}“</p>`:''}
      ${st?`<div class="starGoal">${goal?(fr>=goal?'Aufstieg bereit':fr+' / '+goal+' Fragmente')+' · '+(st+1)+' ★':'Maximale Sterne'}</div>`:''}</div>`;
    next.textContent=multi?'Alle anzeigen':'Weiter';
    next.onclick=multi?list:finish;
    next.focus({preventScroll:true});
  }
  function list(){
    d.classList.add('allPrizes');
    const fresh=out.filter(o=>/neu!/i.test(o[1])).length;
    stage.innerHTML=`<h3>${choice?'Turmwahl frei!':out.length+' Funde'}</h3>
      <div class="pullHint">${fresh?fresh+' neu · ':''}Für Details antippen</div>
      <div class="prizes">${out.map((o,i)=>`<button class="prize" style="--qc:${o[2]};--delay:${i*35}ms">
        ${art(o)}<div><small>${RAR[rank(o)].n}</small><b>${line(o)}</b></div></button>`).join('')}</div>`;
    stage.scrollTop=scroll;
    stage.querySelectorAll('.prize').forEach((btn,i)=>btn.onclick=()=>{
      scroll=stage.scrollTop;detail(out[i]);
    });
    next.textContent=choice?'Turm wählen':'Weiter';
    next.onclick=finish;
  }
  function finish(){
    d.remove();
    const next=()=>{if(S.bpChoices&&choice)bpChoose();};
    if(!before||!showRewards(before,'Deine Ziehung',{emblem:'star-glow',onClose:next}))next();
  }
  function highlight(){
    clearTimeout(timer);
    d.classList.add('summoned');
    window.SFX?.summon(rank(best));
    if(best[4]&&rank(best)>=3&&!instant)window.SFX?.greet(HEROES[best[4]].m3);
    if(multi&&instant)list();
    else next.textContent=multi?'Alle anzeigen':'Weiter';
    next.onclick=multi&&!instant?list:finish;
  }
  detail(best);
  if(instant)highlight();
  else{
    next.textContent='Überspringen';
    next.onclick=()=>{highlight();if(multi)list();};
    timer=setTimeout(highlight,rank(best)>=3?860:530);
  }
}
function openBagChest(kind){
  const key='truhe'+kind,gold=kind==='G';if(!(S.bag[key]>0))return;
  const before=rewardSnapshot();S.bag[key]--;
  const [name]=gold?['Gold']:pick(GEMS);
  if(gold)S.gold+=25000;else S.gems[name]+=2;
  const left=S.bag[key];saveGame();
  showRewards(before,gold?'Gold-Truhe geöffnet':'Juwelen-Truhe geöffnet',{doneId:'chestDone',doneLabel:'Zum Beutel',sound:'chest',onClose:()=>MODALS.beutel(),actions:left?[{id:'nextChest',label:'Nächste öffnen ('+left+')',run:()=>openBagChest(kind)}]:[]});
}
function doPull(kind,n){if($('#reveal'))return;zlEnsure();if(kind==='bau'||kind==='baue')return bpPull(kind==='baue',n);const out=[],before=rewardSnapshot();
  const cost={held:'ticketsH',begl:'ticketsB',fa:'faT'}[kind];
  if(kind==='waffe'){if(S.dia<150*n){toast('Nicht genug Diamanten.');return;}S.dia-=150*n;}
  else{if(S[cost]<n){toast('Nicht genug Tickets.');return;}S[cost]-=n;}
  if(kind==='held')ft('pull');
  const lv0=faLv();
  for(let i=0;i<n;i++){
    const pity=k=>{const P2=PITY[k];S.pz[P2[2]]++;return S.pz[P2[2]]%P2[0]===0;};
    if(kind==='held'){const g=zlStep('held');const ep=g||Math.random()*100<zlOdds('held').ep;if(ep)zlHit('held');const k=pick(ep?HERO_EPIC:HERO_BASE);
      const hi=heroArt(k);if(heroGive(k)){out.push([g?'\u2b50':'\ud83d\udc3e',HEROES[k].n+' neu!',RAR[HEROES[k].rar||1].c,hi,k]);}else{out.push([g?'\u2b50':'\ud83e\udde9',HEROES[k].n+' +'+HDUP+' \ud83e\udde9',RAR[HEROES[k].rar||1].c,hi,k]);}}
    if(kind==='begl'){const [k,g,nw]=compRoll();out.push([g?'\u2b50':'\u2728',nw?COMPS[k].n+' neu!':COMPS[k].n+' +'+cDup(k)+' \ud83e\udde9 · +'+CDUPE+' Essenz',RAR[COMPS[k].rar].c,CIMG[k]?'img/c_'+(CIMG[k]===1?k:CIMG[k])+'.webp':null]);}
    if(kind==='fa'){S.pz.fa++;const q=faRollQ(),fd=pick(FAEH),k=fd[0],f=S.fa[k];let t;if(!f){S.fa[k]={q,st:0,fr:0};t='Neu!';}else if(q>f.q){f.q=q;t='Qualität ↑';}else{f.fr+=QUAL[q][3];t='Fragment ×'+QUAL[q][3];}out.push([fd[3],fd[1]+' · '+t,QUAL[q][1],'img/ab_'+k+'.webp']);}
    if(kind==='waffe'){const g=zlStep('waffe'),o=zlOdds('waffe'),r=Math.random()*100;let rar=r<o.le?4:r<o.le+o.ep?3:r<o.le+o.ep+o.se?2:1;if(g)rar=Math.max(3,rar);if(rar>=3)zlHit('waffe');if(rar>S.weapon.rar){S.weapon.rar=rar;S.weapon.n=pick(['Donnerstab','Sturmzepter','Funkenstab']);out.push(['\ud83e\ude84',S.weapon.n+' · Neu!',RAR[rar].c,'img/i_staff'+rar+'.webp']);}else{S.stones+=3;out.push([g?'\u2b50':'\ud83d\udd29','+3 Schmiedesteine',RAR[rar].c,'img/icons/mat_forge_stone.webp']);}}
  }
  if(kind==='fa'&&faLv()>lv0)toast('Ziehungslevel '+(faLv()+1)+'! Bessere Chancen auf Lila und Rot.');
  pullRefresh();showReveal(out,false,before);
}
function viewFa(v){
  v.innerHTML='<div id="skillList"></div>';
  EMB={title:'Fähigkeiten',el:v.firstElementChild};MODALS.skills();
}
function viewUnterOld(v){
  const T=[['mine','Mine'],['tief','Tiefenwerk'],['staerke','Stärke'],['kerker','Kerker']];
  if(S.usub==='staerke'){v.innerHTML=`<div class="seg" style="margin-top:4px">${T.map(x=>`<button data-u="${x[0]}" class="${S.usub===x[0]?'on':''}">${x[1]}</button>`).join('')}</div><div id="usub"></div>`;v.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{S.usub=b.dataset.u;render();});viewStaerke($('#usub'));return;}
  v.innerHTML=`<div class="seg" style="margin-top:4px">${T.map(x=>`<button data-u="${x[0]}" class="${S.usub===x[0]?'on':''}">${x[1]}</button>`).join('')}</div><h2 class="sec">${T.find(x=>x[0]===S.usub)[1]}</h2><div id="usub"></div>`;
  v.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{S.usub=b.dataset.u;render();});
  const titles={mine:'Mine',tief:'Tiefenwerk',kerker:'Kerker'};EMB={title:titles[S.usub],el:$('#usub')};
  MODALS[{mine:'mine',tief:'tiefenwerk',kerker:'kerker'}[S.usub]]();
}
const itemScore=it=>(it.rar+1)*10+it.bon.length*3;
function kkDelta(i,it){return slotStats(i,{...S.gear[i],rar:it.rar,bon:it.bon}).kk-stats().kk;}
function kkArrow(dk,big){return dk>0?`<span class="kka up${big?' big':''}"><i>▲</i><b class="num">+${fmt(dk)} KK</b></span>`:dk<0?`<span class="kka dn${big?' big':''}"><i>▼</i><b class="num">−${fmt(-dk)} KK</b></span>`:`<span class="kka eq${big?' big':''}"><i>=</i><b>gleiche KK</b></span>`;}
function forge(){
  const fresh=!S.pendingForge;
  if(fresh){
    if(S.hammers<1){toast('Keine Hämmer mehr. Patrouille und Mine liefern neue.');return;}
    S.hammers--;S.forgedItems++;dq(1);
    const slot=Math.floor(Math.random()*8),r=Math.random(),rar=r<.03?3:r<.15?2:r<.45?1:0;
    S.pendingForge={slot,rar,bon:[pick(BONI),...(rar>=2?[pick(BONI)]:[])]};
    saveGame();
    window.SFX?.fx('anvil');
  }
  const pending=S.pendingForge,{slot:i,rar,bon}=pending,old=S.gear[i];
  const it={rar,lvl:old.lvl,bon,gems:old.gems||[],reforgeCount:0};
  const finish=action=>{
    if(S.pendingForge!==pending)return;
    if(action!=='melt'&&S.stash.length>=stashMax()){
      toast('Lager voll. Schaffe Platz und öffne das Schmiedestück erneut.');return;
    }
    if(action==='keep'){
      if(old.reforgeOffer){toast('Bitte zuerst den Umschmiede-Bonus des angelegten Teils wählen.');return;}
      S.stash.unshift({slot:i,rar:old.rar,bon:old.bon,reforgeCount:old.reforgeCount||0});
      S.gear[i]=it;
    }else if(action==='store')S.stash.unshift(pending);
    else S.gold+=120;
    delete S.pendingForge;
    saveGame();closeModal();render();
    toast(action==='keep'?'Angelegt · altes Teil liegt im Lager':action==='store'?'Eingelagert':'+120 Gold');
  };
  const before=stats(),after=slotStats(i,it),dk=after.kk-before.kk;
  const better=dk>0||(dk===0&&itemScore(it)>itemScore(old));
  const g=warn=>`<div class="fgres" style="--rc:${RAR[rar].c}"><div class="anvil ${rar>=2?'rareMetal':''}"><div class="fg-ic"><i class="fg-rays"></i>${gIco(i,rar)}${kkArrow(dk)}</div>${Array.from({length:rar>=2?18:9},(_,j)=>`<i class="ember" style="--dx:${Math.cos(j*2.4)*108}px;--dy:${-36-j%5*12}px;--wait:${j%4*36}ms"></i>`).join('')}</div><b class="fg-n" style="color:${RAR[rar].c}">${gearName(i,rar)} +${old.lvl}</b>${kkArrow(dk,1)}
   ${smithCompare(before,after)}
   <div class="fg-cmp"><div><span class="sm muted">Angelegt</span><b style="color:${RAR[old.rar].c}">${RAR[old.rar].n}</b><span class="sm">${old.bon.join(', ')||'Kein Zusatzbonus'}</span></div><i>→</i><div><span class="sm muted">Neu</span><b style="color:${RAR[rar].c}">${RAR[rar].n}</b><span class="sm">${it.bon.join(', ')}</span></div></div></div>
   ${warn?`<div class="card" style="margin-top:10px;box-shadow:inset 0 0 0 2px var(--danger)"><b style="color:var(--danger)">Achtung: Dieses Teil ist besser als dein angelegtes!</b><div class="sm muted">Wirklich zerlegen? Du kannst es auch einlagern.</div><div class="row" style="gap:8px;margin-top:8px"><button class="btn small red" id="meltY">Ja, zerlegen</button><button class="btn small" id="meltN">Abbrechen</button></div></div>`
   :`<div class="smithActions"><button class="btn small" id="keep">Anlegen</button><button class="btn small blue" id="store">Einlagern</button><button class="btn small red" id="melt">Zerlegen <span>+120 Gold</span></button></div>`}<div class="forgeStock num">Hämmer · ${S.hammers}　 Lager · ${S.stash.length}/${stashMax()}</div></div>`;
  modal(fresh?'Frisch geschmiedet':'Dein Schmiedestück',g(false),b=>{
    const bind=warn=>{
      if(warn){
        b.querySelector('#meltY').onclick=()=>finish('melt');
        b.querySelector('#meltN').onclick=()=>{b.innerHTML=g(false);bind(false);};
      }else{
        b.querySelector('#keep').onclick=()=>finish('keep');
        b.querySelector('#store').onclick=()=>finish('store');
        b.querySelector('#melt').onclick=()=>{
          if(!better)return finish('melt');
          b.innerHTML=g(true);bind(true);
        };
      }
    };
    bind(false);
    if(fresh)b.querySelector('.fgres').classList.add('forgeStrike');
  });
}
function openStash(){
  const rows=S.stash.map((x,j)=>{const cur=S.gear[x.slot],dk=kkDelta(x.slot,x),better=dk>0;return `<li class="rank" style="grid-template-columns:30px 1fr auto auto"><span style="font-size:22px">${gIco(x.slot,x.rar)}</span><span><b style="color:${RAR[x.rar].c}">${gearName(x.slot,x.rar)}</b> ${kkArrow(dk)}<br><span class="sm muted">${x.bon.join(', ')}</span></span><button class="btn small" data-on="${j}">Anlegen</button><button class="btn small red" data-del="${j}">✕</button></li>`;}).join('');
  modal('Lager',`<p class="sm muted" style="margin-top:0">Hier bewahrst du Rüstung auf, um später andere Sets zusammenzustellen. Juwelen und Slot-Stufen bleiben immer am Slot. ${S.stash.length}/${stashMax()}</p><ul class="list">${rows||'<li class="sm muted">Noch leer. Beim Schmieden „Einlagern“ wählen.</li>'}</ul>`,b=>{
    b.querySelectorAll('[data-on]').forEach(x=>x.onclick=()=>{const j=+x.dataset.on,it=S.stash[j],cur=S.gear[it.slot];if(cur.reforgeOffer){toast('Bitte zuerst den Umschmiede-Bonus des angelegten Teils wählen.');return;}S.stash[j]={slot:it.slot,rar:cur.rar,bon:cur.bon,reforgeCount:cur.reforgeCount||0};S.gear[it.slot]={rar:it.rar,lvl:cur.lvl,bon:it.bon,gems:cur.gems||[],reforgeCount:it.reforgeCount||0};toast('Angelegt · getauscht');render();openStash();});
    b.querySelectorAll('[data-del]').forEach(x=>x.onclick=()=>{const j=+x.dataset.del,it=S.stash[j];
      if(itemScore(it)>itemScore(S.gear[it.slot])&&!x.dataset.ok){x.dataset.ok=1;x.textContent='Sicher?';toast('Achtung: besser als dein angelegtes Teil. Nochmal tippen zum Zerlegen.');return;}
      S.stash.splice(j,1);S.gold+=120;toast('Zerlegt · +120 Gold');render();openStash();});});
}
/* ---------- Kampfwerte für den 3D-Kampf ---------- */
// Liest Bonuszeilen aus Rüstung, Waffe, Begleitern, Unterstützern und Juwelen und rechnet sie zu echten Kampfwerten zusammen.
const ELW={blitz:'blitz',feuer:'feuer',wasser:'wasser',erde:'erde',eis:'eis',wind:'wind',licht:'licht',schatten:'schatten'};
function addBonus(c,txt,mul){mul=mul||1;String(txt).split('·').forEach(t=>{t=t.trim();const m=t.match(/([+−-]?)\s*(\d+(?:[.,]\d+)?)\s*%/);if(!m)return;const v=parseFloat(m[2].replace(',','.'))/100*mul;const L=t.toLowerCase();
  if(/krit-schaden/.test(L))c.critDmg+=v;else if(/krit/.test(L))c.crit+=v;else if(/boss/.test(L))c.boss+=v;else if(/kombo/.test(L))c.combo+=v;else if(/ausweich/.test(L))c.dodge+=v;
  else if(/lebensraub/.test(L))c.ls+=v;else if(/angriffstempo|^tempo/.test(L))c.aspd+=v;else if(/betäub/.test(L))c.stun+=v;else if(/heilung/.test(L))c.heal+=v;else if(/gebäude|turm/.test(L))c.tower+=v;
  else{const e=Object.keys(ELW).find(k=>L.startsWith(k));if(e&&/schaden/.test(L))c.elem[e]+=v;}});}
function combatStats(){const st=stats(),h=heroOf();const c={atk:st.atk,hp:st.hp,kk:st.kk,crit:0,critDmg:0,boss:0,combo:0,dodge:0,ls:0,aspd:0,stun:0,heal:0,tower:0,elem:{blitz:0,feuer:0,wasser:0,erde:0,eis:0,wind:0,licht:0,schatten:0}};
  S.gear.forEach(g=>(g.bon||[]).forEach(b=>addBonus(c,b)));(S.weapon.bon||[]).forEach(b=>addBonus(c,b));
  {const ca=compAgg();Object.keys(ca).forEach(k=>{if(k==='atk'||k==='hp')return;if(c.elem[k]!=null)c.elem[k]+=ca[k]/100;else if(c[k]!=null)c[k]+=ca[k]/100;});}S.sup.forEach((k,i)=>{if(k)addBonus(c,HEROES[k].pas,.5);});addBonus(c,h.pas);
  [...S.gear.flatMap(g=>g.gems||[]),...(S.weapon.gems||[])].forEach(x=>{if(!x)return;const L=x.lv;({Smaragd:()=>c.crit+=.01*L,Topas:()=>c.critDmg+=.04*L,Onyx:()=>c.boss+=.03*L,Mondstein:()=>c.combo+=.02*L,Achat:()=>c.tower+=.04*L})[x.n]?.();});
  {const t=trainEq();c.aspd+=Math.min(t.spd,30)*.012;c.dodge+=t.def*.002;}
  // Der erspielte Hauptpreis gewährt den bereits beschriebenen Reittierbonus.
  if(S.glCloud&&S.extra.veh==='Gewitterwolke')c.elem.blitz+=.20;
  if(!S.weapon.el)S.weapon.el=h.el;c.wEl=S.weapon.el;c.wRar=S.weapon.rar;c.wMatch=S.weapon.el===h.el;
  ['crit','dodge','ls','stun'].forEach(k=>c[k]=Math.min(k==='crit'?.6:.35,c[k]));return c;}
// Waffe \u2194 Held: gleiches Element +10 % auf alle Fähigkeiten dieses Elements; ab Episch wird die Signatur-Fähigkeit stärker
const WSYN=['','','','Signatur +20 %','Signatur +35 %','Signatur +50 % · Superangriff lädt 30 % schneller'];
function synText(){const c=combatStats(),E=ELEM[c.wEl];return c.wMatch?`${E.g} Waffe passt zum Helden: +10 % ${E.n}-Fähigkeiten${WSYN[c.wRar]?' · '+WSYN[c.wRar]:''}`:`${E.g} ${E.n}-Waffe passt nicht zum Helden (${ELEM[heroOf().el].n}) · keine Symbiose`;}
function openStats(){const cs=combatStats();const st=stats();const has=k=>S.comp.includes(k);
  const crit=5+(compAgg().crit||0)+S.tw.l[2]*0.3+S.gear.reduce((a,g)=>a+g.bon.filter(b=>b.startsWith('Krit')).length*3,0);
  const gemsIn=[...S.gear.flatMap(g=>g.gems||[]),...(S.weapon.gems||[])].filter(Boolean);
  const P=v=>pctDE(v*100);const els=Object.keys(cs.elem).filter(k=>cs.elem[k]>0).map(k=>`<span>${ELEM[k].g} ${ELEM[k].n}schaden</span><b class="num">+${P(cs.elem[k])}</b>`).join('');
  modal('Alle Werte',`<div class="card stat"><span>ATK</span><b class="num">${fmt(st.atk)}</b><span>HP</span><b class="num">${fmt(st.hp)}</b><span>Krit-Chance</span><b class="num">${P(.15+cs.crit)}</b><span>Krit-Schaden</span><b class="num">${P(2+cs.critDmg)}</b><span>Angriffstempo</span><b class="num">+${P(cs.aspd)}</b><span>Bossschaden</span><b class="num">+${P(cs.boss)}</b><span>Ausweichen</span><b class="num">${P(cs.dodge)}</b><span>Lebensraub</span><b class="num">${P(cs.ls)}</b><span>Betäubung</span><b class="num">${P(cs.stun)}</b><span>Turmschaden</span><b class="num">+${P(cs.tower)}</b><span>Kombo</span><b class="num">+${P(cs.combo)}</b>${els}<span>Kampfkraft (Richtwert)</span><b class="num" style="color:var(--gold)">${fmt(st.kk)}</b></div>
   <div class="card" style="margin-top:8px;box-shadow:inset 0 0 0 2px ${cs.wMatch?'var(--gold)':'#3c4479'}"><b>Waffen-Symbiose</b><br><span class="sm">${synText()}</span></div>
   <p class="sm muted">Im Kampf zählt jeder Wert einzeln. Die Kampfkraft ist nur ein Richtwert, ob ein Level zu schaffen ist.</p>
   <h2 class="sec" style="margin-top:10px">Woher die Werte kommen</h2><div class="card stat">
   <span>Spielerlevel</span><b class="num">Lv ${S.lv} · Grundwerte wachsen mit</b>
   <span>Ausrüstung</span><b class="num">${S.gear.reduce((a,g)=>a+g.lvl,0)} Slot-Stufen</b>
   <span>Waffe</span><b>${S.weapon.n} +${S.weapon.lvl}</b>
   <span>Juwelen eingesetzt</span><b class="num">${gemsIn.length} · Resonanz ${Object.values(S.gemLv).reduce((a,b)=>a+b,0)}</b>
   ${S.comp.filter(Boolean).map(k=>`<span>Begleiter ${COMPS[k].n}</span><b>${compB(k)}${cGabeOn(k)?' · '+cTxt(COMPS[k].g[1],cGM(S.compOwn[k])):''}</b>`).join('')}${cFamSets().map(([f,n,m])=>`<span>${CFAM[f][0]} ${CFAM[f][1]} ×${n}</span><b>${cTxt(CFAM[f][2],m)}</b>`).join('')}
   ${S.sup.map((k,i)=>k?`<span>Unterstützer ${HEROES[k].n}</span><b>${['10','8','6'][i]} % · ${HEROES[k].pas}</b>`:'').join('')}
   <span>Tiefenwerk</span><b class="num">ATK +${S.tw.l[0]} % · HP +${S.tw.l[1]} %</b>
   <span>Besitzboni</span><b>Kostüme, Rahmen, ${Object.keys(S.owned).length} Helden</b></div>`);}

const GL=Array.from({length:50},(_,i)=>{const lv=i+1;return [i===0?0:Math.round(650*Math.pow(i,1.6)/100)*100,30+Math.floor(lv/2)+Math.floor(lv/10),lv>=30?3:lv>=10?2:1,2+Math.floor(lv/8)];});
const GTECH=[['krallen','\ud83d\udc3e','Krallen','+1 % ATK für alle'],['fell','\ud83d\udee1\ufe0f','Dickes Fell','+1 % HP für alle'],['beute','\ud83d\udcb0','Schnelle Beute','+2 % Offline-Belohnung'],['dorf','\ud83c\udfe1','Dorf-Handwerk','+3 % Dorfmünzen']];
const GSHOP=[
  ['orang','\ud83e\udde9',()=>HEROES.orang.n+'-Fragmente ×5',300,()=>{zlEnsure();S.hfr.orang=(S.hfr.orang||0)+5;}],
  ['rubin','\ud83d\udc8e',()=> 'Juwel Rubin',180,()=>S.gems.Rubin++],
  ['essenz','\u2728',()=> 'Essenz ×50',120,()=>S.essenz+=50],
  ['steine','\ud83d\udd29',()=> 'Schmiedesteine ×10',150,()=>S.stones+=10],
  ['kerne','\ud83c\udf00',()=> 'Elementkerne ×10',200,()=>S.kerne+=10]
];
function guildShopEnsure(){
  calendar();const G=S.guild;
  if(G.shopDay!==S.calendarDay){G.shopDay=S.calendarDay;G.shopBought={};}
  if(!G.shopBought)G.shopBought={};
  if(!Array.isArray(G.shopLog))G.shopLog=[];
  return G;
}
function viewGildeOld(v){const G=S.guild;G.lv=GL.filter(l=>G.xp>=l[0]).length;const cur=GL[G.lv-1],nx=GL[G.lv];
  const gtab=S.gtab||'home';
  const head=`<div class="card stack" style="margin-top:4px"><div class="row"><span style="font-size:40px">\ud83e\udd81</span><div class="grow"><b class="disp" style="font-size:20px">Dschungelkrone</b><div class="sm muted num">Gildenstufe ${G.lv} · 28/${cur[1]} Mitglieder · Gilden-KK 4,8 Mio</div></div><span class="chip num" data-guild-coins aria-label="Gildenmünzen">\ud83e\ude99 ${fmt(G.coins)}</span></div>
    ${nx?`<div class="bar gold"><i style="width:${(G.xp-cur[0])/(nx[0]-cur[0])*100}%"></i></div><span class="sm muted num">${fmt(G.xp)}/${fmt(nx[0])} Gilden-EP bis Stufe ${G.lv+1}: ${nx[1]} Plätze · ${nx[2]} Vize · ${nx[3]} Älteste</span>`:'<span class="sm">Maximale Gildenstufe</span>'}</div>`;
  let body='';
  if(gtab==='home')body=`<div class="card stack"><b>Spenden <span class="sm muted" style="font-family:var(--font-b)">· lässt die Gilde wachsen</span></b><div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small" id="dG" ${G.don.g?'disabled':''}>\ud83d\udcb0 5.000 Gold <span class="cost">+50 EP · +50 \ud83e\ude99</span></button><button class="btn small gold" id="dD" ${G.don.d?'disabled':''}>\ud83d\udc8e 100 <span class="cost">+200 EP · +250 \ud83e\ude99</span></button></div><span class="sm muted">Je 1× täglich. Gilden-EP bringen neue Stufen: mehr Plätze, mehr Vize und Älteste, stärkere Technologie.</span></div>
   <button class="card row guild-level-link" id="gLevels" style="width:100%;margin-top:8px;text-align:left"><span class="sh-ic"><img src="img/i_crown.webp" alt=""></span><span class="grow"><b>Gildenstufen</b><br><span class="sm muted">Stufe ${G.lv} · Fortschritt und Freischaltungen</span></span><span>›</span></button>
   <div class="card row" style="margin-top:8px;box-shadow:inset 0 0 0 2px var(--gold)"><span style="font-size:30px">\ud83c\udf81</span><div class="grow"><b>Gildengeschenke</b><div class="sm muted">Kauft ein Mitglied ein Paket, bekommt die ganze Gilde ein Geschenk.</div></div><button class="btn small gold" id="gGift" ${G.gifts<1?'disabled':''}>Öffnen (${G.gifts})</button></div>
   <h2 class="sec" style="margin-top:12px">Gilden-Hilfe</h2>
   <ul class="list">${S.gHelp.map((h,i)=>`<li class="rank" style="grid-template-columns:1fr auto"><span><b>${h[0]}</b> · ${h[1]}<br><span class="sm muted num">${h[2]}/${h[3]} Hilfen</span></span><button class="btn small blue" data-gh="${i}" ${h[2]>=h[3]||h[4]?'disabled':''}>${h[4]?'✓':'Helfen'}</button></li>`).join('')}</ul>
   <button class="btn small" id="gAsk" style="margin-top:6px">Selbst um Hilfe bitten</button>`;
  if(gtab==='shop'){
    guildShopEnsure();
    body=`<div class="guild-shop-note">Einmal pro Angebot und Tag · nur Gildenmünzen.</div><ul class="list guild-shop-list">${GSHOP.map(([id,ic,name,price])=>`<li class="rank"><span class="sh-ic">${icoOf(ic,name())}</span><span><b>${shopAmount(name())}</b><small class="muted">${G.shopBought[id]?'Heute abgeholt':G.coins<price?'Nicht genug Münzen':'Heute verfügbar'}</small></span><button class="btn small ${G.shopBought[id]||G.coins<price?'':'gold'}" data-gbuy="${id}" ${G.shopBought[id]||G.coins<price?'disabled':''}>${G.shopBought[id]?'Gekauft':price+' \ud83e\ude99'}</button></li>`).join('')}</ul>`;
  }
  if(gtab==='spende'){
    guildShopEnsure();
    body=`<div class="card stack guild-treasury"><b>Dein Guthaben</b><div class="row"><img src="img/icons/curr_guild_coin.webp" alt=""><b class="disp num">${fmt(G.coins)} Gildenmünzen</b></div><span class="sm">Verdiene Münzen durch Spenden, Hilfe, Aufgaben und Gildenboss. Nutze sie für Material und Gildentechnik.</span></div>
      <h2 class="sec" style="margin-top:12px">Letzte Einkäufe</h2>${G.shopLog.length?`<ul class="list">${G.shopLog.map(o=>`<li class="rank"><span>${shopAmount(GSHOP.find(i=>i[0]===o.id)?.[2]()||'Gildenangebot')}</span><b class="num">−${numDE(o.price)} \ud83e\ude99</b></li>`).join('')}</ul>`:'<div class="empty">Noch keine Einkäufe seit der Umstellung.</div>'}`;
  }
  if(gtab==='boss'){gbSim();const GB=gbEnsure(),E2=ELEM[GB.el],hpM=gbHP(GB),MS=[[.25,'\ud83c\udf81','Truhe I','100 \ud83e\ude99 · 5 Steine'],[.5,'\ud83e\uddf0','Truhe II','200 \ud83e\ude99 · Essenz ×30'],[.75,'\ud83d\udca0','Truhe III','300 \ud83e\ude99 · Juwelen-Truhe'],[1,'\ud83d\udc51','Boss besiegt','500 \ud83e\ude99 · 2 Helden-Tickets']];
    const rows=[...GB.log,[(pName()+' (du)'),GB.my]].sort((a,b)=>b[1]-a[1]),tot=rows.reduce((s,r)=>s+r[1],0)||1;const rallied=S.guild.rally===new Date().toDateString();
    const ago=t=>{const s=(Date.now()-t)/1000;return s<60?'gerade eben':s<3600?Math.floor(s/60)+' min':Math.floor(s/3600)+' h';};
    body=`<div class="gb-card" style="--ec:${E2.c}"><div class="gb-top"><img class="gb-ic" src="img/gb_titan.webp" alt=""><div class="grow"><b class="disp">Urzeit-Titan · Stufe ${GB.lv}</b><div class="sm">${E2.g} ${E2.n} · alle Mitglieder kämpfen gegen denselben Boss</div></div></div>
      <div class="gb-bar"><i style="width:${(1-GB.dealt)*100}%"></i><span class="num">${fmt(hpM*(1-GB.dealt))} / ${fmt(hpM)}</span></div>
      <div class="gb-btns"><button class="zbtn gold" id="gbAtk" ${GB.tries<1||GB.dead?'disabled':''}><b>\u2694\ufe0f Angreifen</b><small>3D-Kampf · ${GB.tries}/2 heute</small></button><button class="zbtn blue" id="gbRally" ${rallied||GB.dead?'disabled':''}><b>\ud83d\udce3 Gilde rufen</b><small>${rallied?'heute schon gerufen':'4 Mitglieder greifen an'}</small></button></div></div>
     <h2 class="sec" style="margin-top:12px">Belohnungen für alle</h2>
     <div class="track">${MS.map(x=>{const ok=GB.dealt>=x[0],cl=GB.claimed[x[0]];return `<button class="ms ${cl?'done':ok?'ready':''}" data-gbm="${x[0]}"><span class="num" style="color:var(--gold)">${x[0]*100} %</span><span class="g">${x[1]}</span>${x[3]}</button>`;}).join('')}</div>
     <h2 class="sec">Was die Gilde gerade macht</h2>
     <div class="gb-feed">${GB.feed.length?GB.feed.slice(0,8).map((f,i)=>`<div class="gb-f ${f[4]?'me':''}"><span class="g">${f[4]?'\ud83d\udc12':(GMEM.find(g=>g[0]===f[1])||[0,0,'\ud83d\udc3e'])[2]}</span><span class="grow"><b>${f[4]?'Du':f[1]}</b> hat ${fmt(f[2])} Schaden gemacht<br><small class="muted">${ago(f[0])}</small></span>${f[4]?'':`<button class="btn small ${f[3]?'':'gold'}" data-thx="${i}" ${f[3]?'disabled':''}>${f[3]?'\u2764\ufe0f':'\ud83d\udc4f Danke'}</button>`}</div>`).join(''):'<div class="empty">Noch keine Angriffe auf diesen Boss. Mach den ersten!</div>'}</div>
     <h2 class="sec">Schaden in der Gilde</h2>${rankRows(rows.map((r,i)=>[r[0]+' · '+(r[1]/tot*100).toFixed(0)+' %',fmt(r[1]),['#ff5a5a','#ff9d3a','#b47dff'][i]||'#4aa8ff']))}
     <div class="gb-chat">${S.guild.chat.slice(-4).map(c=>`<div class="msg"><b>${c[0]}:</b> ${c[1]}</div>`).join('')}</div>
     <p class="sm muted">Platz-Bonus beim Sieg: Platz 1: 300 \ud83e\ude99 · 2–3: 200 · alle anderen: 100.</p>`;}
  if(gtab==='aufg'){const T=G.gt,TT=[['\u2694\ufe0f','Gemeinsam 10.000 Gegner besiegen','500 \ud83e\ude99 · Juwelen-Truhe'],['\ud83e\udd96','Gildenboss 60× angreifen','400 \ud83e\ude99 · +2.000 Gilden-EP'],['\u26cf\ufe0f','Gemeinsam 2.000 Mine-Felder','300 \ud83e\ude99 · Spitzhacken ×20'],['\ud83c\udff0','30 Angriffe in der Festung','400 \ud83e\ude99 · 2 Helden-Tickets'],['\ud83d\udcb0','200 Spenden','600 \ud83e\ude99 · +3.000 Gilden-EP']],DT=[['\ud83e\udd96','1× Gildenboss angreifen',G.boss.tries<2],['\ud83d\udcb0','1× spenden',G.don.g||G.don.d],['\ud83e\udd1d','1 Mitglied helfen',S.gHelp.some(x=>x[4])]];
    body=`<h2 class="sec" style="margin-top:6px">Täglich für dich <span class="sm muted" style="font-family:var(--font-b)">· je 30 \ud83e\ude99 + 50 Gilden-EP</span></h2><ul class="list">${goalOrder(DT,d=>d[2],(_,i)=>T.d[i]).map(({row:d,i})=>`<li class="rank" style="grid-template-columns:28px 1fr auto"><span style="font-size:18px">${d[0]}</span><span>${d[1]}</span><button class="btn small ${T.d[i]?'':'gold'}" data-gd="${i}" ${!d[2]||T.d[i]?'disabled':''}>${T.d[i]?'✓ Abgeholt':d[2]?'Abholen':'Offen'}</button></li>`).join('')}</ul>
     <h2 class="sec" style="margin-top:10px">Wochenaufgaben der Gilde <span class="sm muted" style="font-family:var(--font-b)">· alle helfen zusammen, alle bekommen die Belohnung</span></h2>
     <ul class="list">${goalOrder(TT,(_,i)=>T.c[i][0]>=T.c[i][1],(_,i)=>T.cl[i]).map(({row:t,i})=>{const [cur,need]=T.c[i],ok=cur>=need,cl=T.cl[i];return `<li class="rank" style="grid-template-columns:28px 1fr auto"><span style="font-size:18px">${t[0]}</span><span>${t[1]}<br><span class="sm muted num">${fmt(cur)} / ${fmt(need)} · ${t[2]}</span><div class="bar" style="margin-top:4px"><i style="width:${Math.min(100,cur/need*100)}%"></i></div></span><button class="btn small ${cl?'':'gold'}" data-gw="${i}" ${!ok||cl?'disabled':''}>${cl?'✓ Abgeholt':ok?'Abholen':'Offen'}</button></li>`;}).join('')}</ul>
     <p class="sm muted">Neu jeden Montag. Je aktiver die Gilde, desto schneller wächst sie.</p>`;}
  if(gtab==='tech')body=`<p class="sm muted" style="margin:6px 2px 8px">Gildentechnologie wirkt für alle Mitglieder. Höchststufe = Gildenstufe × 2.</p><ul class="list">${GTECH.map(t=>{const lv=G.tech[t[0]],c=100+lv*60,max=G.lv*2;return `<li class="rank" style="grid-template-columns:34px 1fr auto"><span style="font-size:22px">${t[1]}</span><span><b>${t[2]}</b> <span class="muted num">Stufe ${lv}/${max}</span><br><span class="sm muted">${t[3]} pro Stufe</span></span><button class="btn small gold" data-tc="${t[0]}" data-c="${c}" ${G.coins<c||lv>=max?'disabled':''}>${c} \ud83e\ude99</button></li>`;}).join('')}</ul>`;
  if(gtab==='mit'){const vz=cur[2],al=cur[3];body=`<div class="card row" style="margin:6px 0 8px"><span class="grow sm">Rollen bei Stufe ${G.lv}</span><b class="sm num">\ud83d\udc51 1 · \u2b50 Vize ${Math.min(1,vz)}/${vz} · \ud83d\udee1\ufe0f Älteste 2/${al}</b></div>
    <ul class="list">${[['Lina','Leiterin','\ud83d\udc51',61],['MaxPower','Vize','\u2b50',82],['Koko','Älteste','\ud83d\udee1\ufe0f',51],['Zara','Älteste','\ud83d\udee1\ufe0f',19],[(pName()+' (du)'),'Mitglied','',Math.round(stats().kk/1000)],['Tiki','Mitglied','',38],['Rumo','Mitglied','',27]].map(m=>`<li class="rank" style="grid-template-columns:28px 1fr auto"><span style="font-size:18px">${m[2]}</span><span><b>${m[0]}</b><br><span class="sm muted">${m[1]}</span></span><span class="num sm">KK ${m[3]}k</span></li>`).join('')}</ul>
    <p class="sm muted">Leiter: alles · Vize: aufnehmen, entfernen, Festung planen · Älteste: aufnehmen, Nachrichten anpinnen · Mitglied</p>`;}
  if(gtab==='stufen')body=`<div class="card stack" style="margin:6px 0 8px"><span class="sm">Start mit 30 Plätzen. Jede 2. Stufe +1 Platz, jede 10. Stufe nochmal +1 extra (Stufe 50: 60 Plätze). Eine aktive Gilde schafft Stufe 50 in etwa 3 Monaten.</span><span class="sm muted">Ab Stufe 50 sammelt die Gilde weiter <b style="color:var(--gold)">Reserve-EP</b>. Sie zählen sofort, wenn ein Update neue Stufen bringt.${G.lv>=50?' Reserve: '+fmt(G.xp-GL[49][0])+' EP':''}</span></div><ul class="list">${GL.map((l,i)=>`<li class="rank" style="grid-template-columns:44px 1fr auto;${i+1===G.lv?'box-shadow:inset 0 0 0 2px var(--gold)':''}${i+1>G.lv?';opacity:.55':''}"><b class="num">St. ${i+1}</b><span class="sm">${l[1]} Plätze${i>0&&l[1]>GL[i-1][1]?' <b style="color:var(--leaf)">(+'+(l[1]-GL[i-1][1])+')</b>':''} · ${l[2]} Vize · ${l[3]} Älteste${[10,30].includes(i+1)?' · <b style="color:var(--gold)">neuer Vize-Platz</b>':''}${(i+1)%8===0?' · <b style="color:var(--leaf)">neuer Ältesten-Platz</b>':''}${(i+1)%10===0?' · \ud83c\udf81 Gildentruhe für alle':''}</span><span class="sm muted num">${fmt(l[0])} EP</span></li>`).join('')}</ul>`;
  v.innerHTML=head+body;
  v.querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>{S.gtab=b.dataset.gt;render();});
  const q=id=>v.querySelector(id);
  if(q('#dG'))q('#dG').onclick=()=>{if(S.gold<5000){toast('Nicht genug Gold.');return;}S.gold-=5000;G.don.g=true;dq(4);addPxp(30);G.xp+=50;G.coins+=50;toast('Gespendet · +50 Gilden-EP');render();};
  if(q('#dD'))q('#dD').onclick=()=>{if(S.dia<100){toast('Nicht genug Diamanten.');return;}S.dia-=100;G.don.d=true;dq(4);addPxp(30);G.xp+=200;G.coins+=250;toast('Gespendet · +200 Gilden-EP');render();};
  if(q('#gbRally'))q('#gbRally').onclick=()=>gbRally(()=>{if(S.gtab==='boss'&&S.tab==='gilde'&&document.querySelector('#gbRally'))render();});
  v.querySelectorAll('[data-thx]').forEach(b=>b.onclick=()=>{const f=G.boss.feed[+b.dataset.thx];if(!f||f[3])return;f[3]=1;G.coins+=3;gbChat(f[1],pick(['Danke dir! \ud83d\ude0a','Gerne! \ud83d\udcaa','Immer für die Gilde!','\u2764\ufe0f']));toast(f[1]+' freut sich · +3 \ud83e\ude99');render();});
  if(q('#gbAtk'))q('#gbAtk').onclick=()=>gbAttack();
  v.querySelectorAll('[data-gbm]').forEach(b=>b.onclick=()=>{const GB=G.boss,k=+b.dataset.gbm;if(!b.isConnected||GB.dealt<k||GB.claimed[k])return;const before=rewardSnapshot();GB.claimed[k]=1;G.coins+=k*400;S.stones+=5;saveGame();render();showRewards(before,'Gildenboss-Truhe');});
  v.querySelectorAll('[data-gd]').forEach(b=>b.onclick=()=>{const i=+b.dataset.gd;if(!b.isConnected||G.gt.d[i])return;const before=rewardSnapshot();G.gt.d[i]=1;G.coins+=30;G.xp+=50;saveGame();render();showRewards(before,'Gilden-Aufgabe');});
  v.querySelectorAll('[data-gw]').forEach(b=>b.onclick=()=>{const i=+b.dataset.gw;if(!b.isConnected||G.gt.cl[i]||G.gt.c[i][0]<G.gt.c[i][1])return;const before=rewardSnapshot();G.gt.cl[i]=1;G.coins+=[500,400,300,400,600][i];[()=>S.bag.truheJ++,()=>G.xp+=2000,()=>S.mine.picks+=20,()=>S.ticketsH+=2,()=>G.xp+=3000][i]();
    saveGame();render();showRewards(before,'Gildenbelohnung');});
  if(q('#gLevels'))q('#gLevels').onclick=()=>openGuildSection('stufen');
  v.querySelectorAll('[data-gbuy]').forEach(b=>b.onclick=()=>{
    if(!b.isConnected||b.disabled)return;
    const G=guildShopEnsure(),item=GSHOP.find(x=>x[0]===b.dataset.gbuy);
    if(!item||G.shopBought[item[0]]||G.coins<item[3])return;
    b.disabled=true;G.coins-=item[3];item[4]();G.shopBought[item[0]]=true;
    G.shopLog.unshift({id:item[0],price:item[3]});G.shopLog.length=Math.min(10,G.shopLog.length);
    saveGame();syncSceneCounters();viewGildeOld(v);refreshTop();toast('Gekauft: '+item[2]());
  });
  if(q('#gGift'))q('#gGift').onclick=()=>{if(G.gifts<1)return;const before=rewardSnapshot();G.gifts--;const r=pick([['\ud83d\udc8e 30 Diamanten',()=>S.dia+=30],['\ud83c\udf9f\ufe0f Helden-Ticket',()=>S.ticketsH++],['\ud83d\udd29 5 Schmiedesteine',()=>S.stones+=5],['\ud83d\udcdc 3 Fähigkeiten-Tickets',()=>S.faT+=3]]);r[1]();saveGame();refreshTop();render();showRewards(before,'Gildengeschenk');};
  v.querySelectorAll('[data-gh]').forEach(b=>b.onclick=()=>{const h=S.gHelp[+b.dataset.gh];h[2]++;h[4]=1;G.coins+=10;toast('Geholfen · +10 \ud83e\ude99');render();});
  if(q('#gAsk'))q('#gAsk').onclick=()=>toast('Hilfe-Anfrage im Gilden-Chat gepostet');
  v.querySelectorAll('[data-tc]').forEach(b=>b.onclick=()=>{const c=+b.dataset.c;if(G.coins<c)return;G.coins-=c;G.tech[b.dataset.tc]++;toast('Technologie verbessert · wirkt für alle');render();});
}
function shopList(items,cur,variant=''){return `<ul class="list ${variant}">${items.map(i=>`<li class="rank" style="grid-template-columns:34px 1fr auto"><span class="sh-ic">${i[3]?GameIcon(i[3],50):icoOf(i[0],i[1])}</span><span>${shopAmount(i[1])}</span><button class="btn small gold" onclick="this.disabled=true;this.textContent='Gekauft'">${i[2]} <span class="cost">${cur}</span></button></li>`).join('')}</ul>`;}

let shopSeg='tag';
const DSHOP=[['\ud83c\udf9f\ufe0f','Helden-Ticket',150,5,()=>S.ticketsH++],['\ud83d\udc1d','Begleiter-Ticket',120,5,()=>S.ticketsB++],['\ud83d\udcdc','Fähigkeiten-Tickets ×10',100,3,()=>S.faT+=10],['\ud83d\udd28','Schmiedehämmer ×20',150,2,()=>S.hammers+=20],['\u26cf\ufe0f','Spitzhacken ×15',120,2,()=>S.mine.picks+=15],['\ud83d\udd29','Schmiedesteine ×20',120,2,()=>S.stones+=20],['\u2728','Essenz ×30',100,2,()=>S.essenz+=30]];
function viewShop(v){
  v.innerHTML=`<div class="seg" style="margin-top:4px"><button data-s="tag">Tagesshop</button><button data-s="dia">Diamanten</button></div><div id="shopc"></div>`;
  v.querySelectorAll('[data-s]').forEach(b=>{b.classList.toggle('on',b.dataset.s===shopSeg);b.onclick=()=>{shopSeg=b.dataset.s;render();};});
  const c=$('#shopc');
  if(shopSeg==='tag'){c.innerHTML=`<div class="card row" style="margin-bottom:8px"><span style="font-size:30px">\ud83c\udf81</span><div class="grow"><b>Gratis-Paket</b><div class="sm muted">Jeden Tag neu</div></div><button class="btn small" id="free" ${S.freePack?'disabled':''}>${S.freePack?'Abgeholt':'Abholen'}</button></div>
    <h2 class="sec">Echtgeld <span class="sm muted" style="font-family:var(--font-b)">· wechselt täglich</span></h2>${shopList([['\ud83c\udf9f\ufe0f','5 Helden-Tickets + Schmiedesteine ×10','1,99 €'],['\ud83d\udc1d','3 Begleiter-Tickets + Essenz ×20','0,99 €'],['\ud83d\udc8e','600 Diamanten + 5 Fähigkeiten-Tickets','4,99 €']],'')}
    <h2 class="sec" style="margin-top:12px">Gegen Diamanten <span class="sm muted" style="font-family:var(--font-b)">· Tageslimit, jeden Tag neu</span></h2><ul class="list">${DSHOP.map((x,i)=>{const left=x[3]-(S.dshop[i]||0);return `<li class="rank" style="grid-template-columns:34px 1fr auto"><span class="sh-ic">${icoOf(x[0],x[1])}</span><span>${shopAmount(x[1])}<br><span class="sm muted num">heute noch ${left}×</span></span><button class="btn small gold" data-ds="${i}" ${left<1||S.dia<x[2]?'disabled':''}>${numDE(x[2])} \ud83d\udc8e</button></li>`;}).join('')}</ul><p class="sm muted">Ausdauer kaufst du, sobald sie leer ist (beim Betreten eines Levels).</p>`;
    c.querySelectorAll('[data-ds]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ds,x=DSHOP[i];if(S.dia<x[2]||(S.dshop[i]||0)>=x[3])return;S.dia-=x[2];S.dshop[i]=(S.dshop[i]||0)+1;x[4]();toast('Gekauft: '+x[1]);render();});
    const f=$('#free');if(f)f.onclick=()=>{if(S.freePack||!f.isConnected)return;const before=rewardSnapshot();S.freePack=true;S.hammers+=3;S.dia+=20;saveGame();render();showRewards(before,'Gratis-Paket');};}
  if(shopSeg==='dia'){c.innerHTML=`
    <h2 class="sec">Diamanten kaufen <span class="sm muted" style="font-family:var(--font-b)">· erster Kauf je Paket doppelt</span></h2>${shopList([['\ud83d\udc8e','80 Diamanten','0,99 €','diamond-small'],['\ud83d\udc8e','500 Diamanten','4,99 €','diamond-pouch'],['\ud83d\udc8e','1.100 Diamanten','9,99 €','diamond-chest'],['\ud83d\udc8e','2.400 Diamanten','19,99 €','diamond-chest'],['\ud83d\udc8e','6.500 Diamanten','49,99 €','diamond-vault'],['\ud83d\udc8e','14.000 Diamanten','99,99 €','diamond-vault']],'','diamond-shop')}`;}
}

/* ---------- Modals ---------- */
/* Platzhalter-Ranglisten: die Werte der Mitspieler wachsen mit dem eigenen Fortschritt mit, damit die Plätze stimmig bleiben */
const rivals=(mine,base,fs)=>base.map((b,i)=>Math.max(b,Math.round((mine||0)*fs[i])));
const wbRivals=()=>rivals(S.wb.best,[82e3,64e3,51e3,38e3,27e3,19e3],[1.9,1.45,1.1,.8,.55,.35]).map((v,i)=>[['MaxPower','Lina','Koko','Tiki','Rumo','Zara'][i],v]);
const shy=n=>String(n).replace(/^(Schmiede|Tiefen|Element|Fähigkeiten|Begleiter|Helden|Juwelen|Rüstungs|Wind|Glüh|Schmetter|Funken|Marien|Moos|Frost|Nacht|Phönix|Schnee|Donner|Kristall|Sturm|Schatten|Sternen|Wasser|Sonnen|Flammen|Wirbel|Stein|Ketten|Wappen|Quallen|Fleder|Licht)(?=[a-zäöü]{4})/,'$1\u00ad');
const pTitle=()=>{const l=S.lv;return l<10?'Dschungel-Neuling':l<25?'Pfadfinder':l<50?'Fährtenleser':l<100?'Dschungelwächter':l<200?'Bestienmeister':'Legende des Dschungels';};
const LOGIN_REWARDS=[['\ud83d\udc8e','100 Diamanten'],['\ud83c\udf9f\ufe0f','3 Helden-Tickets'],['\ud83d\udd28','20 Schmiedehämmer'],['\ud83d\udc1d','3 Begleiter-Tickets'],['\ud83d\udca0','Juwelen-Truhe'],['\ud83d\udcdc','10 Fähigkeiten-Tickets'],['\ud83e\udda7','Epischer Held: Mandrill']];
const MAIL_GIFTS=[
  {id:'m1',title:'Willkommenspaket',icon:'i_chest',dia:300,tickets:5},
  {id:'m2',title:'Wartungsgeschenk',icon:'i_gift',dia:200,tickets:0}
];
const openMail=()=>MAIL_GIFTS.filter(m=>!S.mailCl?.[m.id]);
function updateMailDot(){
  $('#topPost .dot').hidden=!openMail().length;
}
const MODALS={
  kalender(sel){
    const DAYS=14,now=new Date(),date=d=>new Date(now.getFullYear(),now.getMonth(),now.getDate()+d),dateText=d=>date(d).toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'});
    if(calendar())saveGame();const g=Math.max(1,7-S.ev.day),pv=Math.max(1,7-S.pev.day);
    const E=[
      ['hev','Heldenevent: '+(HEROES[S.ev.feat]?.n||'Gorilla'),0,g,'bn_ev_held','Mythische Helden · Garantie nach '+EV_PITY+' Ziehungen',()=>{closeModal();openEvent();}],
      ['hev2','Heldenevent: Löwe',14,7,'bn_ev_held','Heldenevent mit eigenem Event-Shop'],
      ['pev','Schmiede-Event: Donnerschmiede',0,pv,'bn_ev_schmiede','Mythische Waffen, Reittiere und Flügel',()=>{closeModal();openPay();}],
      ['pev2','Spezial-Event: Gewittervogel',14,7,'bn_ev_schmiede','Gewittervogel und Sturmflügel'],
      ['gm','Glücksmaschine',0,9,'bn_ev_glueck','Hauptpreis: Gewitterwolke',()=>MODALS.glueck()],
      ['sp1','Start-Sprint',0,3,'bn_ev_arena','Sprintmünzen sammeln und in der Rangliste aufsteigen',()=>MODALS.sprint()],
      ['sp2','Schmiede-Sprint',3,3,'bn_ev_schmiede','Punkte fürs Schmieden und Verstärken'],
      ['sp3','Gebäude-Sprint',7,3,'bn_bau','Punkte für Baupläne und Turmstufen'],
      ['sp4','Arena-Sprint',11,3,'bn_ev_arena','Punkte für Arena-Siege']
    ];
    for(let d=0;d<DAYS;d++){const dt=date(d),el=WB_ELS[Math.floor((dt.getTime()-dt.getTimezoneOffset()*6e4)/864e5)%8];E.push(['wb'+d,'Weltboss: '+WB_NAMES[el].replace('Ur-',''),d,1,'bn_dn_kern','Drei tägliche Versuche · Ranglistenbelohnungen',d===0?()=>MODALS.weltboss():null]);if(dt.getDay()===6&&d<DAYS-1)E.push(['ga'+d,'Gilden-Arena',d,2,'bn_ev_arena','Am Wochenende: Jeder Sieg zählt für die Gilde']);}
    const future=sel==='future',events=E.filter(e=>future?e[2]>0:e[2]===0).sort((a,b)=>a[2]-b[2]);
    modal('Event-Kalender',`<div class="seg s3-calendar-tabs"><button data-calfilter="now" class="${!future?'on':''}">Heute</button><button data-calfilter="future" class="${future?'on':''}">Ausblick</button></div><section class="s3-scene s3-calendar"><div class="s3-board-head"><span class="s3-kicker">${future?'Nächste 14 Tage':'Heute · '+dateText(0)}</span><h2>${future?'Was kommt als Nächstes?':'Aktive Events'}</h2></div>
      ${events.map(e=>{const [id,name,start,days,art,desc,go]=e;return `<article class="s3-event-card"><img src="img/${art}.webp" alt="" loading="lazy" decoding="async"><div class="s3-event-content"><span class="s3-time ${start?'future':'live'}">${start?'In '+start+(start===1?' Tag':' Tagen')+' · '+dateText(start):id==='wb0'?'Heute':(id==='gm'||id==='sp1')?'Läuft':'Läuft · noch '+days+(days===1?' Tag':' Tage')}</span><h3>${name}</h3><span>${desc}</span>${go&&!start?`<button class="btn small gold" data-ce="${id}">Zum Event</button>`:'<small>'+ (start?'Vorschau':'Kein direkter Zugang')+'</small>'}</div></article>`;}).join('')}<div class="s3-note">Die Vorschau zeigt geplante Events des aktuellen Spielstands.</div></section>`,b=>{
      b.querySelectorAll('[data-calfilter]').forEach(x=>x.onclick=()=>MODALS.kalender(x.dataset.calfilter));
      b.querySelectorAll('[data-ce]').forEach(x=>x.onclick=()=>{const ev=E.find(e=>e[0]===x.dataset.ce);if(b.isConnected&&ev&&ev[2]===0)ev[6]?.();});
    });},
  gegner(w){const cw=(S.ch-1)%8;if(w==null)w=cw;const open=i=>S.ch>8||i<=cw;
    const seg=`<div class="bookCount">Wächter ${Math.min(8,S.ch-1)}/8 · Begegnungen ${visitCount()}/8</div><div class="en-w">${WINFO.map((x,i)=>`<button aria-label="${open(i)?x[1]:'Welt '+(i+1)+' gesperrt'}" aria-pressed="${i===w}" data-gw="${i}" class="${i===w?'on':''} ${open(i)?'':'lock'}" style="--ec:${ELEM[x[2]].c}">${open(i)?`<img alt="" src="img/e_${WMOD3[i][4]}.webp">${i<S.ch-1?'<i>✓</i>':''}`:'\ud83d\udd12'}</button>`).join('')}</div>`;
    const W=WINFO[w],m=WMOD3[w],nm=ENN[w],B=BOSSES[W[2]];let body;
    if(!open(w))body=`<div class="card sm muted" style="text-align:center">Erreiche Welt ${w+1}, um diese Gegner zu sehen.</div>`;
    else body=`<div class="en-h"><b>${W[1]}</b><span class="sm muted">${ELEM[W[2]].g} ${ELEM[W[2]].n} · ${W[5]}</span></div>
      <div class="en-boss" style="--ec:${ELEM[W[2]].c}"><img src="img/e_${m[4]}.webp" alt=""><div><span class="en-tag">${S.ch>w+1?'✓ Besiegt':'Wächter · '+(w+1)+'-10'}</span><b>${nm[4]}</b><small>${B?B[2]:''}</small></div></div>
      ${fieldNotes(w)}<div class="en-mv">${(BOSS_MOVES[W[2]]||[]).map((x,i)=>`<div class="${i===2?'late':''}"><b>${x[0]}</b><small>${x[1]}</small></div>`).join('')}</div><p class="sm muted en-mvn">In Level 5 zeigt der Boss nur seinen ersten Angriff, in Level 10 alle.</p>
      <div class="en-g">${[0,1,2,3].map(i=>`<div class="en-c"><img src="img/e_${m[i]}.webp" alt=""><b>${nm[i]}</b><span class="en-tag">${ENR[i][0]} ${ENR[i][1]}</span><small>${ENR[i][2]}</small></div>`).join('')}</div>`;
    modal('Wächter & Gegner',seg+body,el=>el.querySelectorAll('[data-gw]').forEach(b=>b.onclick=()=>MODALS.gegner(+b.dataset.gw)));},
  sprint(){const t=S.sprintTab,me=gIdx(S.ch,S.lvl)+1;const seg=`<div class="seg">${[['rang','Rangliste'],['bel','Belohnungen'],['shop','Sprint-Shop']].map(x=>`<button data-sw="${x[0]}" class="${t===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>`;
   const PL=[['Platz 1','15','#ff5a5a'],['Platz 2','10','#ff9d3a'],['Platz 3','8','#ffc93a'],['Platz 4–10','6','#b47dff'],['Platz 11–50','4','#4aa8ff'],['Platz 51–100','3','#5ccf6c'],['Teilnahme','2','#9aa5a1']];
   const SH=[['\ud83d\udc09','Mythisches Reittier „Sturmdrache“ (+8 % ATK, +6 % Tempo)',150,1,'#ff5a5a',1],['\ud83d\udd25','Mythische Flügel „Phönixschwingen“ (+8 % HP, Wiederbelebung 1×)',120,1,'#ff5a5a',1],['\ud83e\udd81','Epischer Held nach Wahl (Luchs · Orang-Utan · Biber)',60,1,'#b47dff',1],['\ud83e\udd89','Legendärer Begleiter „Sturmeule“',45,1,'#ff9d3a',1],['\ud83d\uddbc\ufe0f','Rahmen „Sprinter“ (+1 % ATK)',15,1,'#4aa8ff',0],['\ud83e\udda7','Orang-Utan-Fragmente ×10',6,3,'#9aa5a1',0],['\ud83e\udebd','Flügel-Duplikat',10,2,'#9aa5a1',0],['\ud83d\udca0','Juwel Topas Stufe 2',4,3,'#9aa5a1',0],['\ud83d\udd28','Schmiedehämmer ×30',2,5,'#9aa5a1',0],['\ud83d\udcd6','Wissensrolle (+2.000 Spieler-EP)',4,3,'#9aa5a1',0],['\ud83d\udcdc','Fähigkeiten-Tickets ×10',3,5,'#9aa5a1',0]];
   let body='';
   if(t==='rang')body=`<div class="card stack"><div class="row sm"><span class="grow muted">Start-Sprint · Tag 3 von 5 · Wer am weitesten in der Story ist, gewinnt</span></div><div class="row"><b class="grow">Dein Fortschritt</b><b class="num" style="color:var(--gold)">Kapitel ${S.ch} · Level ${S.lvl}</b></div><div class="bar gold"><i style="width:${Math.min(100,me/70*100)}%"></i></div><div class="row sm muted"><span class="grow">Meilenstein: Kapitel 3</span><span>\ud83c\udf81 50 \ud83d\udc8e + Helden-Ticket</span></div></div>
     <h2 class="sec" style="margin-top:12px">Server-Rangliste</h2>${rankRows([['Koko','Kap. 6-4','#ff5a5a'],['MaxPower','Kap. 6-1','#ff9d3a'],['Lina','Kap. 5-9','#b47dff'],['…',''],[(pName()+' (du)'),'Kap. '+S.ch+'-'+S.lvl,'#5ccf6c',47]])}<p class="sm muted">Endet in 2T 4h · danach alle 3–7 Tage ein neuer Sprint (Schmiede, Mine, Helden …)</p>`;
   if(t==='bel')body=`<p class="sm muted" style="margin-top:0">Am Ende jedes Sprints gibt es je nach Platz <b style="color:var(--ink)">Sprintmünzen</b> für den Sprint-Shop. Die Top 3 bekommen zusätzlich einen Avatarrahmen. Münzen verfallen nie: ein Platz-1-Spieler braucht ca. 10 Sprints für das mythische Reittier, Top 10 ca. 25.</p><ul class="list">${PL.map(p=>`<li class="rank" style="grid-template-columns:1fr auto"><b style="color:${p[2]}">${p[0]}</b><b class="num">\ud83c\udfc1 ${p[1]}</b></li>`).join('')}</ul>`;
   if(t==='shop'){const G=S.sprintGoal!=null?SH[S.sprintGoal]:null;const row=(x,i)=>{const left=x[3]-(S.sprintBought[i]||0);return `<li class="rank" style="grid-template-columns:34px 1fr auto;${x[5]?'box-shadow:inset 0 0 0 2px '+x[4]:''}"><span style="font-size:22px">${x[0]}</span><span><span style="color:${x[5]?x[4]:'inherit'}">${shopAmount(x[1])}</span><br><span class="sm muted num">noch ${left}×${x[5]?' · <button class="sm" data-goal="'+i+'" style="color:var(--gold);text-decoration:underline">'+(S.sprintGoal===i?'✓ Sparziel':'als Sparziel')+'</button>':''}</span></span><button class="btn small gold" data-sb="${i}" ${left<1||S.sprintC<x[2]?'disabled':''}>${x[2]} \ud83c\udfc1</button></li>`;};
     body=`<div class="card stack" style="margin-bottom:8px"><div class="row"><span style="font-size:26px">\ud83c\udfc1</span><b class="grow">Sprintmünzen</b><b class="num" style="color:var(--gold)">${S.sprintC}</b></div><span class="sm muted">Münzen verfallen nie. Wer spart und oft vorne landet, holt sich die Spitzenklasse.</span>${G?`<div class="row sm"><span class="grow">Sparziel: ${G[0]} ${G[1].split(' (')[0]}</span><b class="num">${Math.min(S.sprintC,G[2])}/${G[2]}</b></div><div class="bar gold"><i style="width:${Math.min(100,S.sprintC/G[2]*100)}%"></i></div><span class="sm muted num">Noch ca. ${Math.max(0,Math.ceil((G[2]-S.sprintC)/15))} Sprints als Platz 1 · ${Math.max(0,Math.ceil((G[2]-S.sprintC)/6))} als Top 10</span>`:'<span class="sm muted">Tippe bei einem Spitzen-Item auf „als Sparziel“.</span>'}</div>
     <h2 class="sec">Spitzenklasse <span class="sm muted" style="font-family:var(--font-b)">· wechselt alle 8 Wochen</span></h2><ul class="list">${SH.map((x,i)=>x[5]?row(x,i):'').join('')}</ul><h2 class="sec">Standard</h2><ul class="list">${SH.map((x,i)=>x[5]?'':row(x,i)).join('')}</ul>`;}
   modal('Sprint',seg+body,b=>{b.querySelectorAll('[data-sw]').forEach(x=>x.onclick=()=>{S.sprintTab=x.dataset.sw;MODALS.sprint();});b.querySelectorAll('[data-goal]').forEach(x=>x.onclick=()=>{S.sprintGoal=+x.dataset.goal;MODALS.sprint();});b.querySelectorAll('[data-sb]').forEach(x=>x.onclick=()=>{const i=+x.dataset.sb;if(S.sprintC<SH[i][2])return;S.sprintC-=SH[i][2];S.sprintBought[i]=(S.sprintBought[i]||0)+1;if(SH[i][0]==='\ud83d\udcd6')addPxp(2000);toast('Gekauft: '+SH[i][1]);MODALS.sprint();});});},
  glueck(){
    // Das Ergebnis wird vor der Animation genau einmal gewährt. Ein abgebrochener
    // Bildschirmwechsel oder Reload lässt die gespeicherte Gewinnquittung offen.
    const prizes=[
      ['hammer','Schmiedehämmer',1,n=>S.hammers+=n],
      ['pickaxe','Spitzhacken',1,n=>S.mine.picks+=n],
      ['diamond','Diamanten',5,n=>S.dia+=n],
      ['light','Essenz',5,n=>S.essenz+=n],
      ['fragment',HEROES[S.main].n+'-Fragmente',1,n=>heroGive(S.main,n)],
      ['smith-stone','Schmiedesteine',2,n=>S.stones+=n]
    ];
    const counter=(v,max)=>Math.min(max-1,Math.max(0,Number.isFinite(v)?Math.floor(v):0));
    S.pity=counter(S.pity,250);S.glPh=counter(S.glPh,125);
    S.glDia=Math.min(10,Math.max(0,Number.isFinite(S.glDia)?Math.floor(S.glDia):0));
    const makeReceipt=n=>{
      const before=rewardSnapshot(),results=[],items=new Map();let jackpot=false;
      const add=(icon,label,count)=>{const k=icon+'|'+label;items.set(k,{icon,label,count:(items.get(k)?.count||0)+count});};
      S.marks-=n;
      for(let i=0;i<n;i++){
        S.pity++;S.glPh++;
        const r=pick(prizes);r[3](r[2]);results.push(r[0]);add(r[0],r[1],r[2]);
        if(S.glPh>=125){S.glPh=0;
          if(compGive('phoenix'))add('chick','Phönixküken freigeschaltet',1);
          else{add('fragment','Phönixküken-Fragmente',cDup('phoenix'));add('light','Essenz',CDUPE);}
        }
        if(Math.random()<.004||S.pity>=250){
          S.pity=0;jackpot=true;
          if(!S.glCloud&&S.extra.veh!=='Gewitterwolke'){
            S.glCloud=true;add('thunderstorm','Gewitterwolke freigeschaltet',1);
            feedDrop('hat die Gewitterwolke in der Glücksmaschine gewonnen!');
          }else{S.glCloud=true;S.essenz+=20;add('light','Essenz (Gewitterwolken-Duplikat)',20);}
        }
      }
      return {n,jackpot,rewards:rewardDiff(before),reels:jackpot?['cloud','lightning','cloud']:n===1?[results[0],results[0],results[0]]:results.slice(-3),items:[...items.values()]};
    };
    const icon=(k,size=48)=>GameIcon(k,size);
    const g=()=>{
      const r=S.glReceipt,shown=!!r;
      const reels=r?.reels||['hammer','diamond','thunderstorm'];
      return `<section class="s3-scene s3-slot">
        <div class="s3-slot-hero"><span class="s3-kicker">Hauptpreis</span><h2>Gewitterwolke</h2>${icon('thunderstorm',82)}<small>0,4 % pro Drehung · Garantie bei 250</small></div>
        <div class="s3-machine ${shown?'s3-hit':''}" aria-label="Drei Gewinnwalzen">
          <div class="s3-lamps" aria-hidden="true">${'<i></i>'.repeat(9)}</div><div class="s3-reels" id="reel">${reels.map((k,i)=>`<div class="s3-reel"><div class="s3-reel-track" data-reel="${i}"><span>${icon(k,46)}</span></div></div>`).join('')}</div>
          <div class="s3-lamps" aria-hidden="true">${'<i></i>'.repeat(9)}</div>
          <div class="s3-mark">${icon('clover',24)} <b>${numDE(S.marks)}</b> Glücksmarken</div>
          <div class="s3-spin-actions"><button class="btn gold" id="spin" ${r||S.marks<1?'disabled':''}>Drehen · 1 Marke</button><button class="btn blue" id="spin10" ${r||S.marks<10?'disabled':''}>10×</button></div>
        </div>
        <div class="s3-panel s3-slot-guarantee"><div><span>${icon('thunderstorm',24)} Gewitterwolke</span><b>${S.pity}/250</b></div><div class="s3-meter"><i style="width:${S.pity/2.5}%"></i></div>
          <div><span>${icon('chick',24)} Phönixküken</span><b>${S.glPh}/125</b></div><div class="s3-meter purple"><i style="width:${S.glPh/1.25}%"></i></div>
        </div>
        <button class="btn small blue s3-wide" id="buyM" ${r||S.glDia>=10||S.dia<100?'disabled':''}>${icon('clover',21)} 1 Marke · 100 Diamanten <small>Noch ${10-S.glDia}/10</small></button>
        <div class="s3-note">Glücksmarken aus Tagesaufgaben verfallen nicht. Jede Drehung bringt einen kleinen Gewinn.</div>

      </section>`;
    };
    modal('Glücksmaschine',g(),function mnt(b){
      let busy=false;
      const receipt=S.glReceipt;if(receipt){
        const legacyRarity={diamond:'rare',light:'rare',fragment:'rare','smith-stone':'rare',thunderstorm:'legendary',chick:'legendary'};
        const items=receipt.rewards||receipt.items.map(it=>({...it,id:it.icon,rarity:legacyRarity[it.icon]||'common'}));
        RewardModal.show({title:receipt.jackpot?'Hauptpreis!':'Dein Gewinn',items,emblem:receipt.jackpot?'thunderstorm':'slot-machine',subtitle:receipt.n+'× gedreht · bereits gutgeschrieben',doneId:'glReceiptDone',onClose:()=>{if(!b.isConnected||S.glReceipt!==receipt)return;S.glReceipt=null;saveGame();b.innerHTML=g();mnt(b);}});
      }
      b.querySelector('#buyM').onclick=()=>{if(!b.isConnected||busy||S.glReceipt||S.glDia>=10||S.dia<100)return;S.dia-=100;S.glDia++;S.marks++;saveGame();refreshTop();b.innerHTML=g();mnt(b);};
      const go=async n=>{
        if(!b.isConnected||busy||S.glReceipt||S.marks<n)return;
        busy=true;const receipt=makeReceipt(n);S.glReceipt=receipt;saveGame();refreshTop();
        const machine=b.querySelector('.s3-machine');machine.classList.add('spinning');b.querySelectorAll('button').forEach(x=>x.disabled=true);
        const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const tracks=[...b.querySelectorAll('[data-reel]')];
        if(!reduce&&tracks[0]?.animate){
          // Prepare all tracks before synchronizing the clocks. Even if a slow
          // device delivers several animation promises in one frame, locks and
          // sound cues are consumed in reel order, never in callback order.
          const animations=tracks.map((track,i)=>{
            const cell=track.firstElementChild.getBoundingClientRect().height||70,steps=10+i*5,keys=Array.from({length:steps},()=>pick(prizes)[0]).concat(receipt.reels[i]);
            track.innerHTML=keys.map(k=>'<span>'+icon(k,46)+'</span>').join('');
            const end=-cell*steps;
            return track.animate([{transform:'translateY(0)',easing:'cubic-bezier(.45,0,.8,.45)'},{transform:'translateY('+end*.22+'px)',offset:.24,easing:'cubic-bezier(.15,.55,.3,1)'},{transform:'translateY('+(end-7)+'px)',offset:.87},{transform:'translateY('+(end+3)+'px)',offset:.95},{transform:'translateY('+end+'px)'}],{duration:950+i*330,easing:'linear',fill:'forwards'});
          });
          const start=document.timeline.currentTime;if(start!=null)animations.forEach(anim=>{anim.startTime=start;});
          const finished=animations.map(anim=>anim.finished.catch(()=>{}));let last=0;
          for(let i=0;i<finished.length;i++){
            await finished[i];
            if(!machine.isConnected){animations.forEach(a=>a.cancel());return;}
            const gap=120-(performance.now()-last);if(last&&gap>0)await new Promise(r=>setTimeout(r,gap));
            if(!machine.isConnected){animations.forEach(a=>a.cancel());return;}
            tracks[i].closest('.s3-reel')?.classList.add('landed');window.SoundManager?.play('reel');triggerHaptic('light');last=performance.now();
          }
        }
        if(!b.isConnected||!machine.isConnected)return;
        b.innerHTML=g();b.scrollTop=0;mnt(b);
      };
      b.querySelector('#spin').onclick=()=>go(1);b.querySelector('#spin10').onclick=()=>go(10);
    });},
  event(){openEvent();},
  dorf(){openVillage();},
  tagesshop(){S.tab='shop';shopSeg='tag';render();},
  pass(){MODALS.ptab=MODALS.ptab||'p';const seg=`<div class="seg">${[['p','Pässe'],['s','Saisonpass'],['f','Wachstumsfonds']].map(x=>`<button data-pt="${x[0]}" class="${MODALS.ptab===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>`;const bind=b=>b.querySelectorAll('[data-pt]').forEach(x=>x.onclick=()=>{MODALS.ptab=x.dataset.pt;MODALS.pass();});if(MODALS.ptab==='s')return MODALS.season(seg,bind);if(MODALS.ptab==='f')return MODALS.fund(seg,bind);MODALS.passOld(seg,bind);},
  passOld(seg,bind){
    if(calendar())saveGame();const P=S.passes;
    const rows=[
      ['M','Monatspass','4,99 €','diamond-vault','Höchste Tagesbelohnung',100,()=>P.monat,()=>{P.monat=true;S.dia+=300;},'claimedM','Sofort 300 Diamanten','blue'],
      ['P','Privilegienpass','9,99 €','crown','Mehr Komfort',60,()=>S.priv,()=>{S.priv=true;S.staMax=100;},'claimedP','100 Ausdauer-Maximum · Modi 4× · Tempo ×2 · 24 Std Offline · Lager 40','gold'],
      ['W','Werbefrei-Karte','7,99 €','shield','Dauerhaft',20,()=>S.adFree,()=>{S.adFree=true;},'claimedW','Werbe-Belohnungen ohne Werbung · +10 % Patrouille','jade']
    ];
    const g=()=>`<section class="s3-scene s3-passes">${rows.map(r=>{const own=r[6](),cl=P[r[8]];return `<article class="s3-pass-card"><div class="s3-pass-banner ${r[10]}"><div><span class="s3-kicker">${r[4]}</span><h2>${r[1]}</h2>${own?'<span class="s3-active">Aktiv</span>':''}</div>${GameIcon(r[3],78)}</div><div class="s3-pass-benefits"><div>${GameIcon(r[0]==='M'?'gift':'shield',32)}<div><small>${r[0]==='M'?'Sofort-Belohnung':'Extras'}</small><b>${r[9]}</b></div></div><div>${GameIcon('diamond',32)}<div><small>Täglich</small><b>+${r[5]} Diamanten</b></div></div></div><div class="s3-pass-action">${own?`<button class="btn gold" data-cl="${r[0]}" ${cl?'disabled':''}>${cl?'✓ Heute abgeholt':'Täglich abholen'}</button>`:`<button class="btn gold" data-buy="${r[0]}">${r[2]}</button>`}</div></article>`;}).join('')}<div class="s3-note">Testversion: Es wird kein Geld abgebucht.</div></section>`;
    modal('Pässe',seg+g(),function m(b){bind(b);const redraw=()=>{saveGame();refreshTop();b.innerHTML=seg+g();m(b);};
      b.querySelectorAll('[data-buy]').forEach(x=>x.onclick=()=>{const r=rows.find(y=>y[0]===x.dataset.buy);if(!b.isConnected||!r||r[6]())return;r[7]();redraw();toast('Testpass freigeschaltet');});
      b.querySelectorAll('[data-cl]').forEach(x=>x.onclick=()=>{const r=rows.find(y=>y[0]===x.dataset.cl);if(!b.isConnected||!r||!r[6]())return;if(calendar()){redraw();return;}if(P[r[8]])return;const before=rewardSnapshot();P[r[8]]=true;S.dia+=r[5];redraw();showRewards(before,r[1]);});
    });},
  offline(){
   calendar();staTick();
   const om=offlineMin(),mx=offlineHours(),{gold,ham,tk}=patrolReward(om,S.patrolMinutes);
   const free=S.quickUsed===0;
   const R=[['img/icons/curr_gold.webp',fmt(gold),'Gold'],['img/icons/item_skill_ticket.webp',tk,'Fähigkeiten-Tickets'],['img/icons/tool_thunder_hammer.webp',ham,'Hämmer']];
   popup('Offline-Belohnung',`<div class="off-top"><div class="off-chest"><img src="img/icons/chest_gold.webp" alt=""><i></i></div><div class="off-time"><small>Dein Trupp hat gesammelt</small><b class="num">${Math.floor(om/60)} Std ${om%60} Min</b><div class="bar gold"><i style="width:${Math.min(100,om/(mx*60)*100)}%"></i></div><small>Speicher voll nach ${mx} Std${S.priv?'':' · 24 Std mit Privilegienpass'}</small></div></div>
    <div class="off-rw">${R.map(r=>`<div><img src="${r[0]}" alt=""><b class="num">+${r[1]}</b><small>${r[2]}</small></div>`).join('')}</div>
    <div class="off-btns"><button class="btn ${om?'gold':'off-empty'}" id="claim" ${om?'':'disabled'}>${om?'Abholen':'Nichts abzuholen'}</button><button class="btn blue" id="quick">Schnell-Patrouille<small>2 Std · ${free?'Heute gratis':'10 Ausdauer'}</small></button></div>`,b=>{
    b.querySelector('#claim').onclick=()=>{
      if(!b.isConnected||!om)return;
      const before=rewardSnapshot();grantPatrol({gold,ham,tk});
      S.patrolMinutes=(S.patrolMinutes+om)%60;
      S.offline=om===mx*60?Date.now():S.offline+om*60000;
      saveGame();closeModal();render();showRewards(before,'Offline-Belohnung',{emblem:'treasure-chest'});
    };
    b.querySelector('#quick').onclick=()=>{
      if(!b.isConnected)return;
      calendar();staTick();const before=rewardSnapshot();
      if(S.quickUsed){
        if(free)return;
        if(S.sta<10){toast('Nicht genug Ausdauer.');return;}
        spendEnergy(10);addPxp(10*epSta(),true);
      }
      S.quickUsed=1;dq(5);
      const goods=patrolReward(120);
      grantPatrol(goods);saveGame();closeModal();render();showRewards(before,'Schnell-Patrouille');
    };
   });},
  skills(){
   const need=f=>100*(f.st+1)*(f.q+1);
   const qc=q=>QUAL[q][1];
   const card=fd=>{const k=fd[0],f=S.fa[k],el=ELEM[fd[2]];const own=!!f;const nd=own?need(f):0,canS=own&&f.st<5&&f.fr>=nd;
     return `<button class="fa-c ${own?'':'off'}" data-f="${k}" style="--el:${el.c};--qc:${own?qc(f.q):'#56607a'}"><b class="fa-n">${fd[1]}</b><span class="fa-i"><img src="img/ab_${k}.webp" alt=""><i class="fa-e">${el.g}</i>${canS?'<i class="fa-up">▲</i>':''}</span>
      <span class="fa-st">${own?[0,1,2,3,4].map(j=>`<i class="${j<f.st?'on':''}">★</i>`).join(''):'<small>Vorschau</small>'}</span>${own?`<span class="fa-fr"><i style="width:${f.st>=5?100:Math.min(100,f.fr/nd*100)}%"></i><span class="num">${f.st>=5?'MAX':f.fr+'/'+nd}</span></span>`:''}</button>`;};
   const g=()=>`<div class="combos">${COMBOS.map(c=>{const on=S.fa[c[1]]&&S.fa[c[2]];return `<div class="combo ${on?'on':''}"><b>\u2728 ${c[0]}</b><br><img class="fai" src="img/ab_${c[1]}.webp" alt=""> + <img class="fai" src="img/ab_${c[2]}.webp" alt=""> · beide im Kampf auf Stufe 3: +25 %</div>`;}).join('')}</div>
    <div class="fa-grid">${FAEH.map(card).join('')}</div>
    <p class="sm muted" style="text-align:center">Neue Fähigkeiten und Fragmente gibt es bei <b>Ziehungen → Fähigkeiten</b>.</p>`;
   modal('Fähigkeiten',g(),function mnt(b){
     b.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>faDetail(x.dataset.f,'q'));});},
  arena(){openArena();},
  discord(){if(!S.discord){S.discord=true;S.dia+=100;refreshTop();}modal('Discord',`<div class="card stack" style="text-align:center;box-shadow:inset 0 0 0 3px #7289da"><span style="font-size:40px">\ud83d\udcac</span><b class="disp" style="font-size:20px">Beast Elements Community</b><span class="sm">Im echten Spiel öffnet sich hier die Einladung zu eurem Discord-Server. Beim ersten Tipp gibt es einmalig 100 \ud83d\udc8e.</span><span class="sm" style="color:var(--leaf)">+100 \ud83d\udc8e erhalten</span><span class="sm muted">Der Server und sein Einladungslink müssen noch angelegt werden.</span></div>`);},
  beutel(){let t=MODALS.btab||'mat';const B=S.bag;
    const cats={
      mat:[
        ['hammer','Schmiedehämmer',S.hammers,'Gewöhnlich','Zum Schmieden neuer Ausrüstungsstücke.'],
        ['smith-stone','Schmiedesteine',S.stones,'Selten','Zur Verstärkung deiner Ausrüstung.'],
        ['light','Essenz',S.essenz,'Selten','Zum Aufwerten von Begleitern und Kosmetik.'],
        ['pickaxe','Spitzhacken',S.mine.picks,'Gewöhnlich','Zum Freilegen von Feldern in der Mine.'],
        ['crystal','Tiefenkristalle',S.crystals,'Episch','Für permanente Verbesserungen im Tiefenwerk.'],
        ['element-core','Elementkerne',S.kerne,'Selten','Zum Stärken der Elemente im Totem-Hain.'],
        ['bomb','Bomben (Mine)',S.mine.bombs,'Episch','Räumen mehrere Felder in der Mine.'],
        ['drill','Bohrer (Mine)',S.mine.drills,'Episch','Zum Bohren in der Mine.'],...(S.pev.hammerShards?[['fragment','Donnerhammer-Splitter',S.pev.hammerShards,'Episch','Gesammelte Splitter aus der Donnerschmiede.']]:[])
      ],
      tru:[
        ['treasure-chest','Gold-Truhe',B.truheG,'Legendär','Enthält Gold. Öffne sie, um den Inhalt zu erhalten.','G'],
        ['diamond-chest','Juwelen-Truhe',B.truheJ,'Episch','Enthält Juwelen. Öffne sie, um den Inhalt zu erhalten.','J']
      ]};
    if(!['mat','tru'].includes(t))t='mat';
    const items=cats[t].filter(x=>t!=='tru'||x[2]>0),rar=r=>({'Gewöhnlich':'common','Selten':'rare','Episch':'epic','Legendär':'legendary'}[r]);
    const g=()=>`<div class="seg">${[['mat','Material'],['tru','Truhen']].map(x=>`<button data-bt="${x[0]}" class="${t===x[0]?'on':''}">${x[1]}</button>`).join('')}</div><section class="s3-scene s3-inventory"><div class="s3-inv-head"><span>${t==='mat'?'Materiallager':'Schatztruhen'}</span><b>${items.filter(x=>x[2]>0).length} im Bestand</b></div><div class="bag s3-bag ${t==='tru'?'chestBag':''}">${items.map((x,i)=>`<div class="bag-it ${x[5]?'chest':''} ${x[2]>0?'':'empty'} s3-item ${rar(x[3])}" data-bi="${x[1]}"><button class="s3-item-detail" data-bdetail="${i}" aria-label="${x[1]} · ${numDE(x[2])} · Details"><span class="s3-item-amount">${numDE(x[2])}</span><span class="s3-item-art">${GameIcon(x[0],56)}</span><b>${shy(x[1])}</b><small>${x[3]}</small></button>${x[5]?'<button class="btn small gold" data-op="'+x[5]+'">Öffnen</button>':''}</div>`).join('')}</div>${!items.length?'<div class="s3-note">Keine Truhe im Beutel.</div>':''}<div class="s3-note">Tippe auf ein Item für Details. Währungen findest du in den Shops, Tickets bei den Ziehungen und Juwelen unter Ausrüstung. Materialfarben dienen der Orientierung.</div></section>`;
    modal('Beutel',g(),function m(b){
      b.querySelectorAll('[data-bt]').forEach(x=>x.onclick=()=>{MODALS.btab=x.dataset.bt;MODALS.beutel();});
      b.querySelectorAll('[data-op]').forEach(x=>x.onclick=()=>{if(x.isConnected)openBagChest(x.dataset.op);});
      b.querySelectorAll('[data-bdetail]').forEach(x=>x.onclick=()=>{
        if(!b.isConnected)return;const item=items[+x.dataset.bdetail],sheet=b.closest('.sheet');if(!item||!sheet)return;
        sheet.querySelector('.s3-drawer-back')?.remove();const el=document.createElement('div');el.className='s3-drawer-back';el.innerHTML=`<section class="s3-drawer ${rar(item[3])}" role="dialog" aria-modal="true" aria-labelledby="s3ItemTitle"><div class="s3-drawer-grip"></div><div class="s3-item-heading">${GameIcon(item[0],76)}<div><small>${item[3]} · Materialklasse</small><h2 id="s3ItemTitle">${item[1]}</h2><b>Bestand: ${numDE(item[2])}</b></div></div><p>${item[4]}</p>${item[5]?'<button class="btn gold s3-wide" id="bagOpenDetail">Öffnen</button>':''}<button class="btn s3-wide" data-ui="neutral" id="bagCloseDetail">Schließen</button></section>`;
        sheet.appendChild(el);const close=()=>{el.remove();if(x.isConnected)x.focus({preventScroll:true});};
        el.onclick=e=>{if(e.target===el)close();};el.querySelector('#bagCloseDetail').onclick=close;
        el.querySelector('#bagOpenDetail')?.addEventListener('click',()=>{close();openBagChest(item[5]);});
        el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}else if(e.key==='Tab'){const buttons=[...el.querySelectorAll('button')],first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});el.querySelector('#bagCloseDetail').focus({preventScroll:true});
      });
    });},
  rad(){const W=S.wheel;if(W.skip==null)W.skip=false;
   const P=[['img/icons/curr_diamond.webp','50 Diamanten',()=>S.dia+=50,'#ff5a8a','#c02a5a','50×'],['img/icons/item_hero_ticket.webp','1 Helden-Ticket',()=>S.ticketsH++,'#ffb02e','#d0700a','1×'],['img/icons/tool_thunder_hammer.webp','10 Schmiedehämmer',()=>S.hammers+=10,'#ffe14a','#c8a00a','10×'],['img/icons/item_skill_ticket.webp','3 Fähigkeiten-Tickets',()=>S.faT+=3,'#7ae05a','#2f9a2a','3×'],
     ['img/icons/curr_gold.webp','10.000 Gold',()=>S.gold+=1e4,'#3fd8c8','#1a8a8a','10.000'],['img/icons/tool_pickaxe.webp','10 Spitzhacken',()=>S.mine.picks+=10,'#4aa8ff','#1a5ad0','10×'],['\ud83c\udf40','5 Glücksmarken',()=>S.marks+=5,'#9a7aff','#5a3ad0','5×'],['img/icons/mat_jewel.webp','1 Juwel',()=>S.gems[pick(GEMS)[0]]++,'#ff7ad8','#b03aa0','1×']];
   const ico=p=>p[0].startsWith('img/')?`<img src="${p[0]}" alt="">`:`<span>${p[0]}</span>`;
   const g=(rot,win)=>`<div class="whl-wrap"><div class="whl-glow"></div><div class="whl-rim">${Array.from({length:24},(_,i)=>`<i style="--a:${i*15}deg;--d:${(i%2)*.45}s"></i>`).join('')}</div>
     <div class="whl" id="wh" style="--counter:${-(rot||0)}deg;transform:rotate(${rot||0}deg);background:conic-gradient(${P.map((p,i)=>`${p[3]} ${i*45}deg,${p[4]} ${(i+1)*45-.5}deg,#fff3 ${(i+1)*45-.5}deg ${(i+1)*45}deg`).join(',')})">${P.map((p,i)=>{const a=(i*45+22.5)*Math.PI/180;return `<div class="whl-s" aria-label="${p[1]}" style="left:${50+37*Math.sin(a)}%;top:${50-37*Math.cos(a)}%">${ico(p)}<b>${p[5]}</b></div>`;}).join('')}</div>
     <div class="whl-hub">${W.free?'GRATIS':'DREH'}</div><div class="whl-ptr"></div></div>
     ${win!=null?`<div class="whl-win" style="--c:${P[win][3]}">${ico(P[win])}<div><small>Gewonnen!</small><b>${P[win][1]}</b></div></div>`:''}
     <div class="whl-btns"><button class="zbtn gold" id="spinF" ${W.free?'':'disabled'}><b>${W.free?'Gratis drehen':'Morgen wieder'}</b><small>1× täglich</small></button><button class="zbtn blue" id="spinA" ${W.ads<1?'disabled':''}><b>${S.adFree?'Extra-Dreh':'\ud83d\udcfa Extra-Dreh'}</b><small>${S.adFree?'werbefrei':'Werbung ansehen'} · ${W.ads}/3</small></button></div>
     <button type="button" class="fantasySwitch whl-skip" id="wSkip" role="switch" aria-checked="${!!W.skip}" aria-label="Animation überspringen"><span>Animation überspringen</span><span class="switchState" aria-hidden="true">${W.skip?'An':'Aus'}</span><span class="switchTrack" aria-hidden="true"></span></button>`;
   let rot=0;modal('Glücksrad',g(),function m(b){
     const spin=()=>{const before=rewardSnapshot(),win=Math.floor(Math.random()*8);rot+=360*6+(360-win*45-22.5)-(rot%360);P[win][2]();saveGame();refreshTop();const done=()=>{if(!b.isConnected)return;b.innerHTML=g(rot,win);m(b);showRewards(before,'Glücksrad · gewonnen!');};
       if(W.skip||window.__noAnim||matchMedia('(prefers-reduced-motion: reduce)').matches){done();return;}const wh=b.querySelector('#wh');wh.classList.add('go');wh.style.transform=`rotate(${rot}deg)`;wh.style.setProperty('--counter',-rot+'deg');b.querySelectorAll('button').forEach(x=>x.disabled=true);setTimeout(done,3300);};
     b.querySelector('#wSkip').onclick=e=>{W.skip=!W.skip;e.currentTarget.setAttribute('aria-checked',String(W.skip));e.currentTarget.querySelector('.switchState').textContent=W.skip?'An':'Aus';saveGame();};
     b.querySelector('#spinF').onclick=()=>{if(!W.free)return;W.free=false;spin();};
     b.querySelector('#spinA').onclick=()=>{if(!b.isConnected||W.ads<1)return;W.ads--;if(S.adFree||W.skip||window.__noAnim){spin();return;}b.querySelectorAll('button').forEach(x=>x.disabled=true);
       const ad=document.createElement('div');ad.className='whl-ad';ad.innerHTML='<b>\ud83d\udcfa Werbung</b><span>Im echten Spiel läuft hier ein kurzes Video.</span><i id="adT">3</i>';b.appendChild(ad);let t=3;const iv=setInterval(()=>{t--;const e=ad.querySelector('#adT');if(e)e.textContent=t;if(t<=0){clearInterval(iv);ad.remove();spin();}},1000);};});},
  news(){S.newsSeen=true;modal('News',`<div class="stack"><button class="card stack news-cal" id="nCal"><b>\ud83d\udcc5 Event-Kalender</b><span class="sm">Sieh auf einen Blick, wann welches Event startet: Heldenevents, Sprints, Weltbosse und Gilden-Arena.</span><span class="btn small gold" style="align-self:flex-start">Kalender öffnen</span></button>
    <div class="card stack"><b>\ud83d\udee0\ufe0f Wartung</b><span class="sm">Do 06:00–07:00 Uhr. Als Entschuldigung: 200 \ud83d\udc8e per Post.</span></div>
    <div class="card stack"><b>\u2728 Update 1.2</b><span class="sm">Neu: Gildenfestung, Duo-Superangriffe, 2 neue Fähigkeiten (Flutwelle, Windpfeil).</span></div>
    <div class="card stack" style="box-shadow:inset 0 0 0 2px #7289da"><b>\ud83d\udcac Discord</b><span class="sm">Tritt der Community bei: Tipps, Gilden-Suche, Codes zuerst. Einmalig +100 \ud83d\udc8e.</span><button class="btn small blue" id="nDc" style="align-self:flex-start" ${S.discord?'disabled':''}>${S.discord?'✓ Beigetreten':'Discord öffnen'}</button></div>
    <div class="card stack"><b>\ud83c\udf81 Geschenk-Code</b><span class="sm">Folge uns auf Social Media: Code <b>BEAST2026</b> im Menü einlösen.</span></div></div>`,b=>{b.querySelector('#nCal').onclick=()=>MODALS.kalender();const d=b.querySelector('#nDc');if(d)d.onclick=()=>MODALS.discord();render();});},
  profil(){const st=stats();const T=[['\ud83c\udfc5','Spielerlevel',S.lv],['\ud83d\udcaa','Kampfkraft',fmt(st.kk)],['\ud83d\uddfa\ufe0f','Story','Kap. '+S.ch+'-'+S.lvl],[lgImg(S.arena.pts,22),'Arena',leagueOf(S.arena.pts)[0]],['\ud83d\udee1\ufe0f','Gilde','Dschungelkrone'],['\ud83d\udc4d','Ehre',S.wb.likes]];
   const G=[['konto','\ud83d\udcbe','Spielstand'],['freunde','\ud83d\udc65','Freunde'],['code','\ud83c\udf81','Codes'],['news','\ud83d\udcf0','News'],['discord','\ud83d\udcac','Discord'],['recht','\u2696\ufe0f','Hilfe'],['menu','\u2699\ufe0f','Einstellungen'],['epinfo','\ud83d\udcc8','EP-Quellen']];
   modal('Profil',`<div class="pf-card"><canvas id="pfCv" width="160" height="160"></canvas><div class="pf-id"><b class="disp">${pName()}</b><span class="tag">Titel: ${pTitle()}</span><button class="btn small blue" id="pfRen">\u270f\ufe0f Umbenennen <small>${S.renames?'\ud83d\udc8e 200':'gratis'}</small></button></div></div>
     <div class="pf-lv"><span class="sm"><b>Spielerlevel ${S.lv}</b> · ${fmt(S.pxp)}/${fmt(pxpNeed())} EP</span><div class="bar gold"><i style="width:${S.pxp/pxpNeed()*100}%"></i></div></div>
     <div class="pf-st">${T.map(t=>`<div><span>${t[0]}</span><small>${t[1]}</small><b class="num">${t[2]}</b></div>`).join('')}</div>
     <div class="pf-g">${G.map(x=>`<button data-pm="${x[0]}"><span>${x[1]}</span><b>${x[2]}</b></button>`).join('')}</div>
     <h2 class="sec" style="margin-top:12px">Aufstellung</h2><div class="row" style="justify-content:center;gap:8px">${[S.main,...S.sup].map((k,i)=>k?`<canvas data-pa="${k}" width="${i?80:120}" height="${i?80:120}" style="width:${i?44:64}px;height:${i?44:64}px;border-radius:50%;box-shadow:0 0 0 3px #b07a2a"></canvas>`:'').join('')}</div>
     <div class="sm muted" style="text-align:center;margin-top:10px">Server 17 · Spieler-ID 17-482913</div>`,b=>{bookProfile(b);portrait(b.querySelector('#pfCv'),S.main,'#36449e');b.querySelectorAll('[data-pa]').forEach(c=>portrait(c,c.dataset.pa,'#29368c'));b.querySelectorAll('[data-pm]').forEach(x=>x.onclick=()=>MODALS[x.dataset.pm]());b.querySelector('#pfRen').onclick=()=>MODALS.rename();});},
  rename(){const cost=S.renames?200:0;modal('Umbenennen',`<div class="card stack" style="text-align:center"><span class="sm">${cost?'Jede weitere Namensänderung kostet <b>\ud83d\udc8e 200</b>.':'Die erste Namensänderung ist <b>gratis</b>. Danach kostet sie \ud83d\udc8e 200.'}</span><input id="rnIn" maxlength="14" value="${pName()}" style="font:800 18px var(--font-b);text-align:center;padding:10px;border-radius:12px;border:2px solid #c9a674;background:#fffaf0;color:#3e2610"><button class="btn gold" id="rnGo">${cost?'\ud83d\udc8e 200 · ':''}Name übernehmen</button></div>`,b=>{const i=b.querySelector('#rnIn');i.focus();i.select();b.querySelector('#rnGo').onclick=()=>{const v=i.value.trim().replace(/[<>&"']/g,'');if(v.length<3){toast('Mindestens 3 Zeichen');return;}if(v===pName()){modalBack();return;}if(cost&&S.dia<cost){toast('Nicht genug Diamanten');return;}if(cost)S.dia-=cost;S.name=v;S.renames++;saveGame();refreshTop();toast('Du heißt jetzt '+v);modalBack();};});},
  epinfo(){modal('EP-Quellen',`<div class="stack">${[['\u26a1','Ausdauer (Story & Schnell-Patrouille)',epSta()+' EP pro Ausdauer'],['\ud83d\uddfa\ufe0f','Kapitel zum ersten Mal geschafft','100 EP × Kapitel'],['\ud83d\udccb','Dailies','20 EP je Aufgabe'],['\ud83d\udc32','Weltboss-Versuch','30 EP'],['\ud83d\uddfc','Neue Turm-Etage','25 EP'],['\u26cf\ufe0f','Alle 10 m Minentiefe','50 EP'],['\ud83c\udfdf\ufe0f','Arena-Kampf · Dungeon-Lauf','10 EP'],['\ud83d\udee1\ufe0f','Gildenspende','30 EP'],['\ud83d\udcd6','Wissensrolle','+2.000 EP']].map(x=>`<div class="card row"><span style="font-size:22px">${x[0]}</span><span class="grow">${x[1]}</span><b class="num sm">${x[2]}</b></div>`).join('')}</div>`);},
  code(){modal('Geschenk-Code',`<p class="sm muted" style="margin-top:0">Codes gibt es auf Social Media, bei Influencern und nach Wartungen.</p><div class="row" style="gap:8px"><input id="cIn" aria-label="Code" placeholder="Code eingeben" style="flex:1;min-width:0;background:rgba(0,0,0,.3);border:1px solid #3c4479;border-radius:12px;padding:10px;color:var(--ink);font:inherit;text-transform:uppercase"><button class="btn small gold" id="cGo">Einlösen</button></div><p class="sm muted">Zum Testen: BEAST2026 oder DSCHUNGEL</p>`,b=>{b.querySelector('#cGo').onclick=()=>{const c=b.querySelector('#cIn').value.trim().toUpperCase();const C={BEAST2026:[300,'300 Diamanten',()=>S.dia+=300],DSCHUNGEL:[0,'5 Helden-Tickets',()=>S.ticketsH+=5]};
     if(!C[c]){toast('Code ungültig oder abgelaufen.');return;}if(S.code.used[c]){toast('Diesen Code hast du schon eingelöst.');return;}const before=rewardSnapshot();S.code.used[c]=1;C[c][2]();closeModal();showRewards(before,'Geschenk-Code eingelöst');};});},
  konto(){modal('Spielstand',`<div class="card stack"><b>Nur in diesem Browser</b>
    <span>Dein Spielstand wird aktuell lokal in diesem Browser gespeichert. Beim Löschen der Browserdaten oder im privaten Modus kann er verloren gehen. Eine Cloud-Sicherung ist in Vorbereitung.</span></div>`);},
  recht(){modal('Rechtliches & Hilfe',`<ul class="list">${[['\ud83d\udd1e','Altersfreigabe','USK 12 · PEGI 12 (Vorschlag)'],['\ud83d\udd12','Datenschutz','Datenschutzerklärung, Daten exportieren oder löschen (DSGVO)'],['\ud83d\udcca','Wahrscheinlichkeiten','Alle Ziehungs-Chancen offen einsehbar'],['\ud83d\udcb3','Kauflimits','Monatliches Ausgabelimit selbst festlegen'],['\ud83e\uddd1\u200d\ud83d\udcbc','Kundendienst','Ticket schreiben, Antwort per Post im Spiel'],['\ud83d\udcdc','Nutzungsbedingungen','AGB und Fair-Play-Regeln']].map(x=>`<li class="rank" style="grid-template-columns:30px 1fr"><span style="font-size:20px">${x[0]}</span><span><b>${x[1]}</b><br><span class="sm muted">${x[2]}</span></span></li>`).join('')}</ul>`);},

  login(seg,bind){const L=S.login,R7=LOGIN_REWARDS,icons=['diamond','hero-ticket','hammer','bee','diamond-chest','ability-scroll'];
    const state=d=>L.claimed[d]?'done':d<=L.day?'ready':'future';
    const label=d=>L.claimed[d]?'Abgeholt':d<=L.day?'Abholen':'Tag '+d+' abwarten';
    const status=d=>L.claimed[d]?GameIcon('success',18):d===L.day?'<span class="s3-now">Heute</span>':d>L.day?GameIcon('lock',17):'';
    const g=()=>`<section class="s3-scene s3-login"><div class="s3-board-head"><div class="s3-kicker">7-Tage-Login</div><h2>Deine Reise beginnt</h2><div class="s3-meter gold"><i style="width:${Math.min(7,L.day)/7*100}%"></i></div><small>Tag ${L.day}/7 · ${R7.filter((_,i)=>L.claimed[i+1]).length} abgeholt</small></div>
      <div class="s3-login-grid">${R7.slice(0,6).map((r,i)=>{const d=i+1;return `<button class="day s3-day ${state(d)} ${d===L.day?'today':''}" data-ld="${d}" ${state(d)!=='ready'?'disabled':''}><span class="s3-day-top"><b>Tag ${d}</b>${status(d)}</span>${GameIcon(icons[i],48)}<strong>${d===3?'20 Hämmer':r[1]}</strong><span class="s3-day-action">${label(d)}</span></button>`;}).join('')}</div>
      <button class="day s3-hero-day ${state(7)} ${L.day===7?'today':''}" data-ld="7" ${state(7)!=='ready'?'disabled':''}><img src="img/h_mandrill.webp" alt=""><span class="s3-hero-day-copy"><span class="s3-day-top"><b>Tag 7</b>${status(7)}</span><span class="s3-rarity-pill">Epischer Held</span><strong>Mandrill</strong><small>Dein großes Reisegeschenk</small><span class="s3-day-action">${label(7)}</span></span></button></section>`;
    modal('Ziele',seg+g(),function m(b){bind(b);b.querySelectorAll('[data-ld]').forEach(x=>x.onclick=()=>{const d=+x.dataset.ld;if(!b.isConnected||d<1||d>7||L.claimed[d]||d>L.day)return;const before=rewardSnapshot();L.claimed[d]=1;
      if(d===1)S.dia+=100;if(d===2)S.ticketsH+=3;if(d===3)S.hammers+=20;if(d===4)S.ticketsB+=3;if(d===5)S.bag.truheJ++;if(d===6)S.faT+=10;if(d===7)heroGive('orang');
      saveGame();refreshTop();b.innerHTML=seg+g();m(b);showRewards(before,'Login-Geschenk · Tag '+d,{emblem:d===7?'crown':'gift'});});});},
  erfolge(seg,bind){const A=achievementRows();
   const g=()=>`<p class="sm muted" style="margin:0 2px 8px">Persönliche Erfolge geben Diamanten. Die ersten 3 Spieler des Servers erscheinen zusätzlich im Erfolgs-Chat.</p><ul class="list">${goalOrder(A,a=>a[2]>=a[3],a=>S.achClaimed2[a[0]]).map(({row:a})=>{const done=a[2]>=a[3],cl=S.achClaimed2[a[0]];return `<li class="rank milestone" style="grid-template-columns:1fr auto"><span>${a[1]} <span class="tag sm">${a[4]}</span><br><span class="sm muted num">${fmt(Math.min(a[2],a[3]))}/${fmt(a[3])} · +80 \ud83d\udc8e</span>${goalBar(a[2],a[3])}</span><button class="btn small ${cl?'':'gold'}" data-ac="${a[0]}" ${!done||cl?'disabled':''}>${cl?'✓ Abgeholt':done?'Abholen':'Offen'}</button></li>`;}).join('')}</ul>`;
   modal('Ziele',seg+g(),function m(b){bind(b);b.querySelectorAll('[data-ac]').forEach(x=>x.onclick=()=>{const a=A.find(row=>row[0]===x.dataset.ac);
       if(!a||a[2]<a[3]||S.achClaimed2[a[0]])return;
       const before=rewardSnapshot();S.achClaimed2[a[0]]=1;S.dia+=80;saveGame();refreshTop();b.innerHTML=seg+g();m(b);showRewards(before,'Erfolg geschafft');});});},
  season(seg,bind){
    const Z=S.season,fr=l=>l%5===0?['hero-ticket','2 Helden-Tickets']:['gold-coins','5.000 Gold'],pr=l=>l%5===0?['diamond','150 Diamanten']:['ability-scroll','2 Fähigkeiten-Tickets'];
    const g=()=>`<section class="s3-scene s3-passes"><article class="s3-pass-card"><div class="s3-pass-banner gold"><div><span class="s3-kicker">Saison 1</span><h2>Stufe ${Z.lv}/30</h2><small>${Z.lv===30?'Höchste Stufe erreicht':Z.xp+'/100 Saison-EP'}</small></div>${GameIcon('trophy',78)}</div><div class="s3-pass-progress"><div class="s3-meter"><i style="width:${Z.lv===30?100:Z.xp}%"></i></div><small>+10 Saison-EP je Tagesaufgabe</small></div>
      <div class="s3-pass-action">${Z.prem?'<span class="s3-active">Premium aktiv</span>':'<button class="btn gold" id="sPrem">Premium · 9,99 €</button>'}</div></article>
      <div class="sprow s3-season-label"><span></span><b>Gratis</b><b>Premium</b></div><div class="s3-season-track">${Array.from({length:30},(_,i)=>i+1).map(l=>{const ok=l<=Z.lv,f=fr(l),p=pr(l),cf=Z.claimed['f'+l],cp=Z.claimed['p'+l];const cell=(r,done,ready,key)=>`<button class="spc ${done?'done':ready?'ok':'lock'}" data-s${key}="${l}" ${!ready||done?'disabled':''}>${GameIcon(r[0],26)}<span>${r[1]}</span><small>${done?'✓ Abgeholt':ready?'Abholen':'Gesperrt'}</small></button>`;return `<div class="sprow s3-season-row ${l%5===0?'milestone':''}"><span class="n">${l}</span>${cell(f,cf,ok,'f')}${cell(p,cp,ok&&Z.prem,'p')}</div>`;}).join('')}</div>
      ${devMode?'<button class="btn small" id="sXp">Test: +1 Stufe</button>':''}<div class="s3-note">Testversion: Es wird kein Geld abgebucht.</div></section>`;
    modal('Pässe',seg+g(),function m(b){bind(b);const rr=()=>{saveGame();refreshTop();b.innerHTML=seg+g();m(b);};const p2=b.querySelector('#sPrem');if(p2)p2.onclick=()=>{if(!b.isConnected||Z.prem)return;Z.prem=true;rr();toast('Premium-Testpass freigeschaltet');};
      const test=b.querySelector('#sXp');if(test)test.onclick=()=>{Z.lv=Math.min(30,Z.lv+1);rr();};
      b.querySelectorAll('[data-sf]').forEach(x=>x.onclick=()=>{const l=+x.dataset.sf;if(!b.isConnected||l<1||l>30||l>Z.lv||Z.claimed['f'+l])return;const before=rewardSnapshot();Z.claimed['f'+l]=1;if(l%5===0)S.ticketsH+=2;else S.gold+=5000;rr();showRewards(before,'Saisonbelohnung');});
      b.querySelectorAll('[data-sp]').forEach(x=>x.onclick=()=>{const l=+x.dataset.sp;if(!b.isConnected||!Z.prem||l<1||l>30||l>Z.lv||Z.claimed['p'+l])return;const before=rewardSnapshot();Z.claimed['p'+l]=1;if(l%5===0)S.dia+=150;else S.faT+=2;rr();showRewards(before,'Premium-Saisonbelohnung');});
    });},
  fund(seg,bind){
    const F=S.fund,steps=[[3,500],[5,800],[8,1200],[10,1600],[15,2500],[20,3500]],total=steps.reduce((a,x)=>a+x[1],0);
    const g=()=>{const reached=steps.filter(x=>S.ch>x[0]).length;
      return `<section class="s3-scene s3-passes"><article class="s3-pass-card"><div class="s3-pass-banner blue"><div><span class="s3-kicker">Kapitel-Meilensteine</span><h2>Wachstumsfonds</h2><b>${numDE(total)} Diamanten insgesamt</b></div>${GameIcon('diamond-vault',78)}</div><div class="s3-pass-progress"><div class="s3-meter"><i style="width:${reached/steps.length*100}%"></i></div><div class="s3-fund-marks">${steps.map(x=>`<span class="${S.ch>x[0]?'reached':''}">${GameIcon(S.ch>x[0]?'success':'diamond',22)}<small>${x[0]}</small></span>`).join('')}</div><small>${reached}/${steps.length} Kapitel-Meilensteine erreicht</small></div><div class="s3-pass-action">${F.bought?'<span class="s3-active">Aktiv</span>':'<button class="btn gold" id="fBuy">9,99 €</button>'}</div></article>
      <div class="s3-fund-list">${steps.map(([chapter,value])=>{const ok=S.ch>chapter,cl=F.claimed[chapter];return `<div class="s3-fund-step ${cl?'claimed':ok?'reached':''}">${GameIcon(cl?'success':'diamond',36)}<div><b>Kapitel ${chapter} geschafft</b><small>${numDE(value)} Diamanten</small></div><button class="btn small gold" data-fc="${chapter}" ${!F.bought||!ok||cl?'disabled':''}>${cl?'✓ Abgeholt':!ok?'Offen':!F.bought?'Pass nötig':'Abholen'}</button></div>`;}).join('')}</div><div class="s3-note">Testversion: Es wird kein Geld abgebucht.</div></section>`;};
    modal('Pässe',seg+g(),function m(b){bind(b);const rr=()=>{saveGame();refreshTop();b.innerHTML=seg+g();m(b);};const fb=b.querySelector('#fBuy');if(fb)fb.onclick=()=>{if(!b.isConnected||F.bought)return;F.bought=true;rr();toast('Testpass freigeschaltet');};
      b.querySelectorAll('[data-fc]').forEach(x=>x.onclick=()=>{const step=steps.find(y=>y[0]===+x.dataset.fc);if(!b.isConnected||!step||!F.bought||S.ch<=step[0]||F.claimed[step[0]])return;const before=rewardSnapshot();F.claimed[step[0]]=1;S.dia+=step[1];rr();showRewards(before,'Wachstumsfonds');});
    });},
  ftue(){
    const labels={win:'Zum Start',pull:'Ziehen',up:'Rüstung',begl:'Ansehen',daily:'Zu den Zielen'};
    const g=()=>`<div class="firstGoals">
      <b>${FT.filter(([k])=>S.ftue.cl[k]).length} von ${FT.length} Geschenken abgeholt</b>
      ${goalOrder(FT,([k])=>S.ftue.c[k],([k])=>S.ftue.cl[k]).map(({row:[k,icon,name,prize],i})=>{
        const done=S.ftue.c[k],taken=S.ftue.cl[k];
        return `<div><span aria-hidden="true">${icon}</span><div><b>${name}</b><small>${prize}</small></div>
          <button class="btn small ${done?'gold':'blue'}" data-f="${i}" ${taken?'disabled':''}>${taken?'✓ Abgeholt':done?'Abholen':labels[k]}</button></div>`;
      }).join('')}</div>`;
    modal('Startziele',g(),function bind(body){
      body.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>{
        const [k,,,prize,give]=FT[+x.dataset.f];
        if(!x.isConnected||S.ftue.cl[k])return;
        if(!S.ftue.c[k]){
          closeModal();
          if(k==='daily')return MODALS.daily();
          if(k==='begl'){MODALS.begl();saveGame();render();return;}
          if(k==='up')S.asub='ruest';
          S.tab=k==='up'?'ausr':k==='pull'?'zieh':'home';render();
          if(k==='win')$('#enter')?.focus();
          return;
        }
        const before=rewardSnapshot();S.ftue.cl[k]=1;give();saveGame();render();
        body.innerHTML=g();bind(body);showRewards(before,'Startziel geschafft!');
      });
    });
  },
  staBuy(){
    calendar();staTick();
    const prices=[50,100,200],i=S.staBuys,c=prices[i];
    modal('Ausdauer',`<div class="card stack">
      <div class="row"><span class="grow">Ausdauer</span><b class="num" id="staAmount"></b></div>
      <b class="staminaTimer" id="staTime"></b>
      <span class="sm">Ein Story-Start kostet 5 Ausdauer und bringt sofort ${5*epSta()} Spieler-EP. Alle 3 Minuten kommt 1 Ausdauer dazu, auch offline.</span></div>
      <div class="card stack" style="margin-top:8px"><b>+30 Ausdauer</b><span class="sm muted">Heute ${i}/3 gekauft · Preise 50 → 100 → 200 \ud83d\udc8e</span>
      <button class="btn gold" id="sb" ${i>=3||S.dia<c?'disabled':''}>${i>=3?'Für heute ausverkauft':'Kaufen · '+c+' \ud83d\udc8e'}</button></div>
      <p class="sm muted">Auch Freunde, Gildengeschenke und Tagesaufgaben bringen Ausdauer.</p>`,body=>{
      const out=body.querySelector('#staTime'),amount=body.querySelector('#staAmount');
      function update(){
        const sec=Math.max(0,Math.ceil(((5-S.sta)*STA_MS-(Date.now()-S.staT))/1000));
        const count=Math.floor(S.sta/5);
        amount.textContent=S.sta+'/'+S.staMax;
        out.textContent=count?count+(count===1?' Start möglich':' Starts möglich'):
          'Gratis starten in '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
      }
      update();
      const timer=setInterval(()=>{
        if(!out.isConnected){clearInterval(timer);return;}
        if(document.hidden)return;
        if(calendar()){MODALS.staBuy();return;}
        staTick();update();
      },1000);
      body.querySelector('#sb').onclick=()=>{
        if(!out.isConnected)return;
        if(calendar()||S.staBuys!==i){MODALS.staBuy();return;}
        if(i>=3||S.dia<c)return;
        staTick();S.dia-=c;S.staBuys++;S.sta+=30;saveGame();
        refreshTop();toast('+30 Ausdauer');MODALS.staBuy();
      };
    });
  },
  events(){const EVB={event:'ev_held',pay:'ev_schmiede',glueck:'ev_glueck'};const t=(k,g,n,sm,cd)=>`<button class="tile ${EVB[k]?'ev-ban':''}" data-ev="${k}" ${EVB[k]?`style="background-image:linear-gradient(90deg,rgba(20,10,4,.78),rgba(20,10,4,.15) 70%),url(img/bn_${EVB[k]}.webp)!important"`:''}><span class="g">${g}</span><span class="grow"><b class="disp" style="font-size:18px">${n}</b><small>${sm}</small></span><span class="tag sm num">${cd}</span></button>`;
   modal('Events',`<p class="sm">Täglich neue Aufgaben. Deine Schlüssel, Heldenrufe und Ziehungen bleiben erhalten.</p><div class="tiles">
    ${t('event','\ud83e\udd8d','Heldenevent: Gorilla','Mythische Helden · Garantie · Wahlheld','Tag '+S.ev.day+'/6')}
    ${t('pay','\ud83d\udd28','Schmiede-Event: Donnerschmiede','Mythische Waffen, Reittiere, Flügel','Tag '+S.pev.day+'/6')}
    ${t('glueck','\ud83c\udfb0','Glücksmaschine','Hauptpreis: Gewitterwolke','Spiel')}
    ${t('startp','\ud83c\udf81','Startpakete',S.ch>=4?'3 Tage je eine Belohnung':'\ud83d\udd12 nach Kapitel 3',S.ch>=4?'3T':'–')}</div>`,b=>b.querySelectorAll('[data-ev]').forEach(x=>x.onclick=()=>{const k=x.dataset.ev;if(k==='event'||k==='pay')fromMenu('events',k==='event'?openEvent:openPay);else MODALS[k]();}));},
  modi(){modal('Abenteuer','<div id="modiv"></div>');sceneView($('#modiv'),'modi','sc_modi.webp',{},k=>{const open={fort:openFort,dorf:openVillage,arena:openArena}[k];if(open)fromMenu('modi',open);else MODALS[k]();},'<div class="sc-top"><b>\ud83e\udded Abenteuer</b><span>Wähle ein Ziel</span></div>');},
  modiList(){const T=S.tower;const g=()=>`<h2 class="sec" style="margin-top:0">\u2694\ufe0f Abenteuer <span class="sm muted" style="font-family:var(--font-b)">· PvE, Ressourcen & Rekorde</span></h2><div class="tiles">
    <button class="tile" data-mo="dun"><span class="g">\ud83c\udfdb\ufe0f</span><span class="grow"><b class="disp" style="font-size:18px">Ressourcen-Dungeons</b><small>Gold · Diamanten · Schmiedesteine · Elementkerne · Juwelen</small></span></button>
    <button class="tile" data-mo="turm"><span class="g">\ud83d\uddfc</span><span class="grow"><b class="disp" style="font-size:18px">Turm der Prüfungen</b><small class="num">Etage ${T.floor+1} · Einmalbelohnungen</small></span></button>
    <button class="tile" data-mo="weltboss"><span class="g">\ud83d\udc32</span><span class="grow"><b class="disp" style="font-size:18px">Weltboss</b><small class="num">${S.wb.tries}/3 Versuche · täglich neues Element</small></span></button></div>
    <h2 class="sec">\ud83c\udfdf\ufe0f PvP <span class="sm muted" style="font-family:var(--font-b)">· gegen andere Spieler</span></h2><div class="tiles">
    <button class="tile" data-mo="arena"><span class="g">\ud83c\udfdf\ufe0f</span><span class="grow"><b class="disp" style="font-size:18px">Arena</b><small class="num">Liga ${leagueOf(S.arena.pts)[0]} · ${S.arena.fights}/5 Kämpfe</small></span></button>
    <button class="tile" data-mo="fort"><span class="g">\ud83c\udff0</span><span class="grow"><b class="disp" style="font-size:18px">Gildenfestung</b><small>Gildenkrieg</small></span></button>
    <button class="tile" data-mo="kerker"><span class="g">\u26d3\ufe0f</span><span class="grow"><b class="disp" style="font-size:18px">Kerker</b><small>Gefangene machen · auch unter Untergrund</small></span></button></div>
    <h2 class="sec">\ud83c\udfe1 Aufbau</h2><div class="tiles">
    <button class="tile" data-mo="dorf"><span class="g">\ud83c\udfe1</span><span class="grow"><b class="disp" style="font-size:18px">Dschungeldorf</b><small>${vReady()?'Münzen bereit zum Einsammeln':'Aufbau · Dorfmünzen'}</small></span></button>
</div>`;
   modal('Modi',g(),b=>b.querySelectorAll('[data-mo]').forEach(x=>x.onclick=()=>{const k=x.dataset.mo;if(k==='fort'){closeModal();openFort();}else if(k==='kerker'){closeModal();S.tab='unter';S.usub='kerker';render();}else if(k==='dorf'){closeModal();openVillage();}else MODALS[k]();}));},
  dun(){const D=S.dun,max=S.priv?4:3;const L=[['gold','\ud83d\udcb0','Gold-Dungeon',l=>fmt(4000*l)+' Gold'],['dia','\ud83d\udc8e','Diamanten-Dungeon',l=>10+l*2+' Diamanten'],['stein','\ud83d\udd29','Schmiedestein-Dungeon',l=>5+l*2+' Schmiedesteine'],['kern','\ud83c\udf00','Elementkern-Dungeon',l=>3+l+' Elementkerne'],['juwel','\ud83d\udca0','Juwelen-Dungeon',l=>1+Math.floor(l/2)+' Juwelen']];
   const give=(k,l)=>{if(k==='gold')S.gold+=4000*l;if(k==='dia')S.dia+=10+l*2;if(k==='stein')S.stones+=5+l*2;if(k==='kern')S.kerne+=3+l;if(k==='juwel'){for(let i=0;i<1+Math.floor(l/2);i++)S.gems[pick(GEMS)[0]]++;}};
   const g=()=>`<p class="sm muted" style="margin-top:0">Jeder Dungeon ${max}× pro Tag${S.priv?' (Privilegienpass)':''}. Nächstes Level spielen (schwerer, mehr Belohnung) oder das höchste geschaffte überspringen und sofort kassieren.</p><div class="stack">${L.map(d=>{const [lv,tr]=D[d[0]];const need=Math.round(9000*Math.pow(1.22,lv));const ch=Math.round(clamp(stats().kk/need*0.75,.05,.95)*100);return `<div class="card stack dn-card"><div class="dn-ban" style="background-image:url(img/bn_dn_${d[0]}.webp)"><b>${d[2]}</b><span class="num">Level ${lv} · Versuche ${tr}/${max}</span></div>
     <div class="row dungeonActions"><button class="btn small" data-dp="${d[0]}" ${tr<1?'disabled':''}><span>\u2694\ufe0f Kämpfen</span><small>Level ${lv+1} · ${fmt(need)} KK</small></button><button class="btn small blue" data-ds="${d[0]}" ${tr<1||lv<1?'disabled':''}><span>\u26a1 Blitz</span><small>${lv?d[3](lv):'Level 1 schaffen'}</small></button></div></div>`;}).join('')}</div>`;
   modal('Ressourcen-Dungeons',g(),function m(b){
     b.querySelectorAll('[data-dp]').forEach(x=>x.onclick=()=>{const k=x.dataset.dp,lv=D[k][0];if(D[k][1]<1)return;
       {const d=L.find(q=>q[0]===k),WM={gold:0,dia:4,stein:3,kern:7,juwel:6},need=Math.round(9000*Math.pow(1.22,lv));
        if(startTrial({title:d[2]+' · Level '+(lv+1),short:d[1]+' Level '+(lv+1),icon:d[1],req:need,w:WM[k],lv:Math.min(9,lv),waves:trialWaves(3,4+Math.floor(lv/3),[['brecher',lv>=2?1:0],['werfer',lv>=4?1:0]],'elite'),back:()=>MODALS.dun(),
          done:r=>{D[k][1]--;dq(8);addPxp(10);if(!r.win)return [];D[k][0]++;const before={g:S.gold,d:S.dia,s:S.stones,k:S.kerne};give(k,lv+1);return [['Belohnung',d[3](lv+1)],['Spieler-EP','+10']];}}))return;}D[k][1]--;dq(8);addPxp(10);const need=9000*Math.pow(1.22,lv);if(Math.random()<clamp(stats().kk/need*0.75,.05,.95)){D[k][0]++;give(k,lv+1);toast('Level '+(lv+1)+' geschafft!');}else toast('Nicht geschafft. Versuch verbraucht.');refreshTop();b.innerHTML=g();m(b);});
     b.querySelectorAll('[data-ds]').forEach(x=>x.onclick=()=>{const k=x.dataset.ds;if(!x.isConnected||D[k][1]<1||D[k][0]<1)return;const before=rewardSnapshot();D[k][1]--;dq(8);addPxp(10,true);give(k,D[k][0]);b.innerHTML=g();m(b);showRewards(before,'Dungeon-Beute');});});},
  turm(){const T=S.tower;
    const rew=f=>f%50===0?['crown','500 Diamanten + 10 Elementkerne + 2 Gold-Truhen']:f%10===0?['treasure-chest','200 Diamanten + 10 Elementkerne + Gold-Truhe']:f%5===0?['ability-scroll','5 Fähigkeiten-Tickets']:['gold-coins',numDE(1500*f)+' Gold'];
    const g=()=>{const f=T.floor+1,need=Math.round(8000*Math.pow(1.12,T.floor)),w=(f-1)%8,big=f%5===0,k=big?4:1,kk=stats().kk;
      const path=Array.from({length:5},(_,i)=>f+4-i).map(n=>{const r=rew(n),boss=n%5===0,milestone=n%10===0,now=n===f;
        return `<article class="s3-platform ${now?'current':'future'} ${boss?'boss-floor':''} ${milestone?'treasure-floor':''}" ${now?'id="s3CurrentFloor"':''}><div class="s3-floor-pin">${GameIcon(milestone?'treasure-chest':boss?'boss':now?'swords':'tower',35)}</div>
          <div class="s3-floor-body"><div class="s3-floor-title"><h3>Etage ${n}</h3><span>${now?'Aktuell':milestone?'Schatz-Meilenstein':boss?'Boss':'Gesperrt'}</span></div>
          <div class="s3-floor-reward">${GameIcon(r[0],23)}<span>${r[1]}</span></div>
          ${now?`<div class="s3-enemy-preview"><img src="img/e_${WMOD3[w][k]}.webp" alt=""><div><small>${big?'Boss':'Gegner-Vorschau'} · ${big?4:3} Wellen</small><b>${ENN[w][k]}</b><span>Empfohlen: <strong>${numDE(need)} KK</strong></span><span class="${kk>=need?'good':'warn'}">Deine KK: ${numDE(kk)}</span></div></div><button class="btn gold s3-wide" id="tFight">${GameIcon('swords',23)} Herausfordern</button>`:''}</div></article>`;
      }).join('');
      return `<section class="s3-scene s3-tower"><div class="s3-board-head"><span class="s3-kicker">Dein Aufstieg</span><h2>${numDE(Math.max(T.best||0,T.floor))} Etagen bezwungen</h2><small>Jede 5. Etage ein Boss · jede 10. ein Schatz</small></div><div class="s3-tower-track">${path}${T.floor>0?`<div class="s3-platform passed"><div class="s3-floor-pin">${GameIcon('success',28)}</div><div class="s3-floor-body"><b>Etage ${T.floor}</b><small>Geschafft</small></div></div>`:''}</div><div class="s3-note">Belohnungen sind einmalig. Du kannst jede Etage ohne Versuchslimit erneut angehen.</div></section>`;
    };
    modal('Turm der Prüfungen',g(),function m(b){const cur=b.querySelector('#s3CurrentFloor');if(cur) b.scrollTop=Math.max(0,cur.offsetTop-b.offsetTop-18);b.querySelector('#tFight').onclick=()=>{
     {const f=T.floor+1,need=Math.round(8000*Math.pow(1.12,T.floor)),big=f%5===0;
      if(startTrial({title:'Turm · Etage '+f,short:'\ud83d\uddfc Etage '+f,icon:'\ud83d\uddfc',req:need,w:(f-1)%8,lv:Math.min(9,Math.floor(f/3)),waves:trialWaves(big?4:3,3+Math.floor(f/8),[['brecher',f>=3?1:0],['werfer',f>=6?1:0],['flieger',f>=10?1:0]],big?'boss':'elite'),
        back:()=>MODALS.turm(),done:r=>{if(!r.win)return [];T.floor++;T.best=Math.max(T.best||0,T.floor);addPxp(25);const out=[['Etage',f+' geschafft']];
          if(f%10===0){const d=f%50===0?500:200;S.dia+=d;S.kerne+=10;S.bag.truheG+=f%50===0?2:1;out.push(['Diamanten','+'+d],['Elementkerne','+10'],['Gold-Truhe','+'+(f%50===0?2:1)]);}
          else if(f%5===0){S.faT+=5;out.push(['Fähigkeiten-Tickets','+5']);}else{S.gold+=1500*f;out.push(['Gold','+'+fmt(1500*f)]);}out.push(['Spieler-EP','+25']);return out;}}))return;}const need=8000*Math.pow(1.12,T.floor);if(Math.random()<clamp(stats().kk/need*0.8,.05,.95)){T.floor++;T.best=Math.max(T.best||0,T.floor);const f=T.floor;addPxp(25);if(f%10===0){S.dia+=f%50===0?500:200;S.kerne+=10;S.bag.truheG+=f%50===0?2:1;}else if(f%5===0)S.faT+=5;else S.gold+=1500*f;toast('Etage '+f+' geschafft! '+rew(f)[1]);}else toast('Niederlage. Werde stärker und versuch es nochmal.');saveGame();refreshTop();b.innerHTML=g();m(b);};});},
  karte(){
    const round=Math.floor((S.ch-1)/8),base=round*8;
    const points=[27,67,31,72,29,69,32,70].map((x,i)=>[x,56+i*124]);
    const chests=n=>Array.from({length:lvPer(n)},(_,i)=>
      n<S.ch||n===S.ch&&i+1<S.lvl?3:S.lvChests[n+'-'+(i+1)]||0
    ).reduce((a,b)=>a+b,0);
    const route=points.slice(1).map(([x,y],i)=>{
      const [a,b]=points[i],mid=(y+b)/2;
      return `<path d="M${a} ${b} C${a} ${mid} ${x} ${mid} ${x} ${y}" vector-effect="non-scaling-stroke" class="${base+i+1<S.ch?'visited':''}"/>`;
    }).join('');
    const pins=points.map(([x,y],i)=>{
      const n=base+i+1,c=chName(n),state=n<S.ch?'done':n===S.ch?'cur':'lock';
      return `<button class="wnode ${state}" data-wn="${n}" aria-pressed="${n===S.ch}" style="left:${x}%;top:${y}px;--ec:${ELEM[c[2]].c}">
        <span class="wm"><img src="img/e_${WMOD3[i][4]}.webp" alt=""></span><b>${c[1]}</b>
        <small>${n<S.ch?'Geschafft':n===S.ch?'Level '+S.lvl+' / '+lvPer(n):'\ud83d\udd12 Welt '+(i+1)}</small>
      </button>`;
    }).join('');
    modal('Weltkarte · Runde '+(round+1),`
      <div id="mapFocus" aria-live="polite"></div>
      <div class="wpath journey"><svg viewBox="0 0 100 992" preserveAspectRatio="none" aria-hidden="true">${route}</svg>${pins}</div>
      <details class="mapGuide"><summary>Truhen und Kapitel</summary>
        <p>In Level 5 und 10 wartet der Wächter. Nach acht Welten beginnt eine schwierigere Runde.</p>
        <p>Schaffe die halbe Strecke für die erste Truhe, erreiche die letzte Welle für die zweite und gewinne für die dritte. Jede Truhe gibt es einmal pro Level.</p>
        <div class="map">${Array.from({length:Math.max(15,S.ch+6)},(_,i)=>{
          const n=i+1,c=chName(n);
          return `<div class="chap ${n===S.ch?'cur':''} ${n>S.ch?'lock':''}" style="--cc:${ELEM[c[2]].c}"><span class="g">${c[0]}</span><span><b>${n} · ${c[1]}</b><br><small>${chInfo(n)[3]} · ${fmt(reqKK(n,1))} KK</small></span><b>${chests(n)}/${lvPer(n)*3}</b></div>`;
        }).join('')}</div>
      </details>`,body=>{
        const focus=body.querySelector('#mapFocus'),nodes=body.querySelectorAll('[data-wn]');
        function select(n){
          nodes.forEach(p=>p.setAttribute('aria-pressed',String(+p.dataset.wn===n)));
          const info=chInfo(n);
          focus.innerHTML=`<b>${chName(n)[1]} · ${chests(n)}/${lvPer(n)*3} Truhen</b>
            <span>${info[3]} · ${n>S.ch?'Nach Level '+(n-1)+'-10':n<S.ch?'Besiegt':fmt(reqKK(n,S.lvl))+' KK empfohlen'}</span>
            <small>${n===S.ch?'Level '+S.lvl+' · ':''}Baupläne in Level 5 und 10</small>`;
        }
        nodes.forEach(p=>p.onclick=()=>select(+p.dataset.wn));
        select(S.ch);
        const here=body.querySelector('.wnode.cur');
        body.scrollTop=Math.max(0,here.offsetTop-body.clientHeight*.34);
      });
  },
  weltboss(){const el=wbToday(),E=ELEM[el],W=S.wb;
   const today=wbRivals().concat([[(pName()+' (du)'),W.best]]).sort((a,b)=>b[1]-a[1]);
   const yest=rivals(W.best,[88e3,79e3,61e3,40e3,31e3,22e3],[2,1.6,1.2,.9,.6,.4]).map((v,i)=>[['Koko','MaxPower','Lina','Tiki','Bo','Pip'][i],v]);const chance=[50,20,12,8,6,4];
   const g=()=>`<div class="card stack" style="box-shadow:inset 0 0 0 3px ${E.c}"><div class="row"><span style="font-size:36px">\ud83d\udc32</span><div class="grow"><b class="disp" style="font-size:20px">${WB_NAMES[el]}</b><div class="sm muted">${E.g} Element ${E.n} · jeden Tag ein anderes Element</div></div></div>
     <span class="sm">2 Minuten, so viel Schaden wie möglich. Der Boss ist unbesiegbar und nutzt seine eigenen Angriffe (siehe Gegner-Übersicht); mit der Zeit wird er stärker. Seine Helfer kommen in immer größeren Schüben und geben EP für neue Fähigkeiten.</span>
     <div class="row"><span class="grow sm muted">Versuche heute</span><b class="num">${W.tries} / 3</b></div><div class="row"><span class="grow sm muted">Dein Bestwert</span><b class="num">${fmt(W.best)}</b></div>
     <div class="row" style="gap:8px">${W.tries>0?'<button class="btn" id="go">Angreifen</button>':''}<button class="btn small blue" id="ad">${S.adFree?'+1 Versuch (werbefrei)':'\ud83d\udcfa Werbung: +1 Versuch'}</button></div></div>
    <h2 class="sec" style="margin-top:10px">Rangliste heute</h2>${rankRows(today.slice(0,7).map((r,i)=>[r[0],fmt(r[1]),['#ff5a5a','#ff9d3a','#b47dff','#4aa8ff','#5ccf6c','#9aa5a1','#9aa5a1'][i]]))}
    <h2 class="sec" style="margin-top:10px">Gestern ehren</h2><p class="sm muted" style="margin:0 2px 8px">Einmal pro Tag. Dein Like geht per Zufall an einen der Top 6 (Platz 1: 50 %, 2: 20 %, 3: 12 %, 4: 8 %, 5: 6 %, 6: 4 %). Du bekommst 20 \ud83d\udc8e dafür.</p>
    <ul class="list">${yest.map((r,i)=>`<li class="rank"><span class="p num">${i+1}</span><div class="frame" style="--fc:${['#ff5a5a','#ff9d3a','#b47dff','#4aa8ff','#5ccf6c','#9aa5a1'][i]}"></div><span>${r[0]} <span class="sm muted num">${fmt(r[1])}</span></span><b class="num sm">${chance[i]} %</b></li>`).join('')}</ul>
    <button class="btn gold" id="honor" style="width:100%;margin-top:8px" ${W.honored?'disabled':''}>${W.honored?'Heute schon geehrt':'\ud83d\udc4d Ehren'}</button>`;
   modal('Weltboss',g(),function m(b){
     const go=b.querySelector('#go');if(go)go.onclick=()=>{closeModal();cancelAnimationFrame(pvRAF);startBoss();};
     b.querySelector('#ad').onclick=()=>{if(S.adFree){W.tries++;b.innerHTML=g();m(b);return;}let n=3;b.innerHTML=`<div class="card" style="text-align:center"><b class="disp" style="font-size:20px">Werbung</b><p class="muted num" id="adc">Video läuft … ${n}</p></div>`;const iv=setInterval(()=>{n--;const a=document.getElementById('adc');if(a)a.textContent='Video läuft … '+n;if(n<=0){clearInterval(iv);W.tries++;toast('+1 Versuch');b.innerHTML=g();m(b);}},600);};
     b.querySelector('#honor').onclick=()=>{if(W.honored)return;let r=Math.random()*100,i=0;while(r>chance[i]){r-=chance[i];i++;}W.honored=true;S.dia+=20;refreshTop();toast('Dein Like ging an Platz '+(i+1)+': '+yest[i][0]+'! +20 \ud83d\udc8e');b.innerHTML=g();m(b);};});},
  begl(){ft('begl');openSub('Begleiter',w=>viewBegl(w));},
  startp(){if(S.ch<4){toast('Startpakete gibt es nach Kapitel 3.');return;}const c=document.createElement('div');const p=[['0,99 €','Startpaket 1','Kleiner Begleiter (Glühwürmchen)','Diamanten + Hämmer','Helden-Tickets'],['4,99 €','Startpaket 2','Stufe-2-Held deines Elements: '+(S.starter==='schimpanse'?'Orang-Utan':S.starter==='luchs'?'Luchs':'Biber'),'Fragmente für den nächsten Stern','Epische Element-Waffe'],['9,99 €','Startpaket 3','Exklusives Kostüm mit Werten','Epische Rüstung + Schmiedesteine','Seltenes Fahrzeug']];
    c.innerHTML=`<p class="sm muted" style="margin:0 2px 8px">Nach dem Kauf gibt es 3 Tage lang je eine Belohnung.</p><div class="stack">${p.map((x,i)=>`<div class="card stack" style="box-shadow:inset 0 0 0 2px ${['#5ccf6c','#b47dff','#ff9d3a'][i]}"><div class="row"><b class="grow disp" style="font-size:18px">${x[1]}</b><button class="btn small gold" data-buy>${x[0]}</button></div>${[2,3,4].map(j=>`<div class="row sm"><span class="tag num">Tag ${j-1}</span><span class="grow">${x[j]}</span></div>`).join('')}</div>`).join('')}</div>`;
    c.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>toast('Käufe sind in dieser Testversion noch nicht verfügbar.'));modal('Startpakete',c.innerHTML,b=>b.querySelectorAll('[data-buy]').forEach(x=>x.onclick=()=>toast('Käufe sind in dieser Testversion noch nicht verfügbar.')));},
  chat(){let ch='erfolge';const ach=S.serverFeed.map(f=>[f.id,f.who,f.tx,f.v,f.drop]);
   const g=()=>`<div class="seg">${[['server','Server'],['gilde','Gilde'],['privat','Privat'],['erfolge','Erfolge']].map(x=>`<button data-c="${x[0]}" class="${ch===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>`+
    (ch==='erfolge'?`<p class="sm muted" style="margin:0 2px 8px">Die ersten 3 Spieler pro Meilenstein und jeder Top-Drop aus Events oder Glücksmaschine werden gemeldet. Jede Meldung ist ein Geschenk für den ganzen Server: antippen und abholen.</p><div class="stack">${ach.map(a=>`<button class="ach ${S.achClaimed[a[0]]?'done':''}" data-a="${a[0]}" data-v="${a[3]}"><div class="frame" style="--fc:${a[4]?'#ff5a5a':'#ffc93a'}"></div><span class="grow">${a[4]?'<span class="tag sm" style="color:#ff5a5a">Top-Drop</span> ':''}<b>${a[1]}</b> ${a[2]}</span><span class="num">${S.achClaimed[a[0]]?'✓':'+'+a[3]+' \ud83d\udc8e'}</span></button>`).join('')}</div>`
    :ch==='server'?`<div class="stack"><div class="msg"><b>Koko:</b> Wie schafft man Kapitel 3 Level 7?</div><div class="msg"><b>Lina:</b> Früh eine Goldmine bauen, dann 2 Türme an den Weg.</div><div class="msg"><b>MaxPower:</b> Gilde Dschungelkrone sucht Mitglieder ab KK 30k!</div></div>`
    :ch==='gilde'?`<div class="stack">${(gbEnsure(),S.guild.chat).slice(-12).map(c=>`<div class="msg"><b>${c[0]}:</b> ${c[1]}</div>`).join('')}</div>`:`<div class="stack"><div class="msg"><b>Koko → du:</b> Danke für die Ausdauer! \ud83d\ude4c</div></div>`)+
    (ch==='erfolge'?'<p class="sm muted" style="margin:8px 2px 0">In diesem Kanal kann man nicht schreiben.</p>':`<div class="row" style="margin-top:10px"><input id="chatIn" aria-label="Nachricht" placeholder="Nachricht schreiben…" style="flex:1;min-width:0;background:rgba(0,0,0,.3);border:1px solid #3c4479;border-radius:12px;padding:9px 10px;color:var(--ink);font:inherit"><button class="btn small" id="send">Senden</button></div>`);
   modal('Chat',g(),function m(b){b.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{ch=x.dataset.c;b.innerHTML=g();m(b);});
     b.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>{const id=x.dataset.a;if(!x.isConnected||S.achClaimed[id])return;const before=rewardSnapshot();S.achClaimed[id]=1;S.dia+=+x.dataset.v;b.innerHTML=g();m(b);showRewards(before,'Server-Geschenk');});
     const sb=b.querySelector('#send');if(sb)sb.onclick=()=>{const i=b.querySelector('#chatIn');if(!i.value.trim())return;const d=document.createElement('div');d.className='msg';d.innerHTML='<b>Du:</b> '+i.value.replace(/</g,'&lt;');b.querySelector('.stack').appendChild(d);i.value='';};});},
  daily(){MODALS.dtab='daily';MODALS.dailyHub();},
  dailyHub(){const t=MODALS.dtab||'daily';const seg=`<div class="seg">${[['daily','Täglich'],['woche','Woche'],['login','7-Tage-Login'],['erf','Erfolge']].map(x=>`<button data-dt="${x[0]}" class="${t===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>`;
   const bind=b=>b.querySelectorAll('[data-dt]').forEach(x=>x.onclick=()=>{MODALS.dtab=x.dataset.dt;MODALS.dailyHub();});
   if(t==='woche')return MODALS.woche(seg,bind);if(t==='login')return MODALS.login(seg,bind);if(t==='erf')return MODALS.erfolge(seg,bind);MODALS.dailyOld(seg,bind);},
  woche(seg,bind){const g=()=>`<p class="sm muted" style="margin:0 2px 8px">Neu jeden Montag. Zusammen ca. 350 \ud83d\udc8e pro Woche plus Ressourcen.</p><ul class="list">${goalOrder(S.weekly,w=>w[1]>=w[2],(_,i)=>S.wkClaimed[i]).map(({row:w,i})=>{const done=w[1]>=w[2],cl=S.wkClaimed[i];return `<li class="rank" style="grid-template-columns:1fr auto"><span>${w[0]}<br><span class="sm muted num">${Math.min(w[1],w[2])}/${w[2]} · ${w[3]}</span>${goalBar(w[1],w[2])}</span><button class="btn small ${cl?'':'gold'}" data-w="${i}" ${!done||cl?'disabled':''}>${cl?'✓ Abgeholt':done?'Abholen':'Offen'}</button></li>`;}).join('')}</ul>`;
   modal('Ziele',seg+g(),function m(b){bind(b);b.querySelectorAll('[data-w]').forEach(x=>x.onclick=()=>{const i=+x.dataset.w;if(S.wkClaimed[i])return;if(S.weekly[i][1]<S.weekly[i][2])return;const before=rewardSnapshot();
     [()=>{},()=>S.mine.picks+=20,()=>S.kerne+=10,()=>S.arena.ruhm+=100,()=>S.stones+=20,()=>S.ticketsH+=2][i]();
     S.wkClaimed[i]=1;S.dia+=+S.weekly[i][3].match(/\ud83d\udc8e (\d+)/)[1];addPxp(100,true);saveGame();refreshTop();b.innerHTML=seg+g();m(b);showRewards(before,'Wochenziel geschafft');});});},
  dailyOld(seg,bind){const tot=S.dailies.length;
   if(calendar())saveGame();
   const DR=[['\ud83d\udcb0','3.000 Gold',()=>S.gold+=3000],['\ud83d\udd29','5 Schmiedesteine',()=>S.stones+=5],['\u26cf\ufe0f','5 Spitzhacken',()=>S.mine.picks+=5],['\ud83c\udf00','3 Elementkerne',()=>S.kerne+=3],['\ud83e\ude99','20 Gildenmünzen',()=>S.guild.coins+=20],['\ud83d\udcdc','2 Fähigkeiten-Tickets',()=>S.faT+=2],['\ud83c\udf00','5 Elementkerne',()=>S.kerne+=5],['\ud83d\udd29','8 Schmiedesteine',()=>S.stones+=8],['\ud83d\udcb0','5.000 Gold',()=>S.gold+=5000]];
   const CH=[[3,'\ud83c\udf81','5.000 Gold · 3 Fähigkeiten-Tickets · 20 \ud83d\udc8e',()=>{S.gold+=5000;S.faT+=3;S.dia+=20;}],[6,'\ud83e\uddf0','10 Schmiedesteine · Gold-Truhe · 30 \ud83d\udc8e',()=>{S.stones+=10;S.bag.truheG++;S.dia+=30;}],[9,'\ud83d\udc51','Helden-Ticket · Juwelen-Truhe · 3 Marken · 50 \ud83d\udc8e',()=>{S.ticketsH++;S.bag.truheJ++;S.marks+=3;S.dia+=50;}]];
   const left=()=>{const d=new Date(),m=(24*60)-(d.getHours()*60+d.getMinutes());return Math.floor(m/60)+' Std '+(m%60)+' Min';};
   const ready=i=>!S.dailyClaimed[i]&&S.dailies[i][1]>=S.dailies[i][2];
   let receipt='';
   const g=()=>{
    const n=Object.keys(S.dailyClaimed).length;
    const tasks=S.dailies.filter((_,i)=>ready(i)).length;
    const chests=CH.filter(([k])=>!S.dcm[k]&&n+tasks>=k).length;
    const next=CH.find(([k])=>n+tasks<k);
    const available=[tasks&&(tasks===1?'1 Aufgabe':tasks+' Aufgaben'),chests&&(chests===1?'1 Truhe':chests+' Truhen')].filter(Boolean).join(' + ');
    return `<div class="act dayPlan"><div class="act-h"><b>Abgeholt · ${n}/${tot}</b><span class="act-t">Noch ${left()}</span></div>
    <div class="dayCollect">${available?`<span>${available}</span><button class="btn gold" id="dayAll">Alles abholen</button>`:`<b>${next?'Noch '+(next[0]-n)+((next[0]-n)===1?' Aufgabe':' Aufgaben')+' bis zur Truhe':'Heute alles geschafft!'}</b>`}</div>
    ${receipt}
    <div class="act-row"><div class="act-med"><img src="img/i_medal.webp" alt=""><b class="num">${n}</b></div><div class="act-bar"><i style="width:${n/tot*100}%"></i>${CH.map(c=>`<button class="act-ch ${S.dcm[c[0]]?'done':n>=c[0]?'ready':''}" data-ch="${c[0]}" style="left:${c[0]/tot*100}%" title="${c[2]}"><img src="img/icons/chest_wood.webp" alt=""><span class="num">${c[0]}</span></button>`).join('')}</div></div>
    <div class="act-rw">${CH.map(c=>`<span class="${S.dcm[c[0]]?'done':''}"><b>${c[0]}:</b> ${c[2]}</span>`).join('')}</div></div>
    <div class="qlist">${goalOrder(S.dailies,d=>d[1]>=d[2],(_,i)=>S.dailyClaimed[i]).map(({row:d,i})=>{const done=d[1]>=d[2],cl=S.dailyClaimed[i];return `<div class="q ${cl?'cl':done?'rd':''}"><div class="q-tx"><b>${d[0]} <span class="num">(${Math.min(d[1],d[2])}/${d[2]})</span></b>${goalBar(d[1],d[2])}<div class="q-rw"><span>${DR[i][0]} ${DR[i][1]}</span><span>+20 EP</span></div></div>${cl?'<span class="q-btn ok">✓ Abgeholt</span>':done?`<button class="q-btn gold" data-i="${i}">Abholen</button>`:`<button class="q-btn go" data-go="${i}" aria-label="Hingehen">➜</button>`}</div>`;}).join('')}</div>`;};
   modal('Ziele',seg+g(),function m(b){bind(b);const n=()=>Object.keys(S.dailyClaimed).length;
     function collect(button,task,chest){
       if(!button.isConnected)return;
       if(calendar()){
         saveGame();refreshTop();receipt='';b.innerHTML=seg+g();m(b);
         toast('Ein neuer Tag hat begonnen.');return;
       }
       const before=rewardSnapshot(),all=button.id==='dayAll',items=[];
       let xp=0,tasks=0;
       S.dailies.forEach((_,i)=>{
         if((!all&&task!==i)||!ready(i))return;
         S.dailyClaimed[i]=1;
         DR[i][2]();items.push(DR[i][1]);tasks++;xp+=20;
       });
       if(tasks){
         ft('daily');
         if(n()===tot)week(0);
       }
       // Erst nach den Aufgaben prüfen, welche Truhen jetzt offen sind.
       for(const [k,,label,give] of CH){
         if((!all&&chest!==k)||S.dcm[k]||n()<k)continue;
         S.dcm[k]=1;give();items.push(label);xp+=k*17;
       }
       if(!xp)return;
       const seasonXP=advanceSeason(tasks*10);
       addPxp(xp,true);
       if(all)$('#toastRoot').replaceChildren();
       saveGame();refreshTop();
       if(!dailyDot())$('#view [data-m="daily"] .dot')?.remove();
       receipt=`<details class="dayReceipt"><summary>Erhalten · +${xp} EP${seasonXP?' · +'+seasonXP+' Saison-EP':''}</summary>
         <ul>${items.map(label=>`<li>${label}</li>`).join('')}</ul></details>`;
       b.innerHTML=seg+g();m(b);
       if(all)b.scrollTop=0;
       showRewards(before,all?'Ziele abgeschlossen':'Zielbelohnung',{emblem:'treasure-chest'});
     }
     const all=b.querySelector('#dayAll');
     if(all)all.onclick=()=>collect(all);
     b.querySelectorAll('[data-i]').forEach(x=>x.onclick=()=>collect(x,+x.dataset.i));
     b.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>dailyGo(S.dailies[+x.dataset.go][0]));
     b.querySelectorAll('[data-ch]').forEach(x=>{
       x.disabled=!x.classList.contains('ready');
       x.setAttribute('aria-label','Truhe für '+x.dataset.ch+' Aufgaben · '+x.title);
       x.onclick=()=>collect(x,null,+x.dataset.ch);
     });
   });},
  post(){
    if(calendar())saveGame();
    const prize=(dia,tickets)=>dia+' Diamanten'+(tickets?' · '+tickets+' Helden-Tickets':'');
    const total=gifts=>gifts.reduce((sum,m)=>({dia:sum.dia+m.dia,tickets:sum.tickets+m.tickets}),{dia:0,tickets:0});
    const view=(receipt='')=>{
      const open=openMail(),L=S.login,pts=S.arena.pts,next=LEAGUES.find(l=>l[1]>pts);
      const {dia,tickets}=total(open);
      const ready=LOGIN_REWARDS.findIndex((r,i)=>i<L.day&&!L.claimed[i+1]);
      const login=ready>=0?'Tag '+(ready+1)+' · '+LOGIN_REWARDS[ready][1]:
        L.day<7?'Morgen · '+LOGIN_REWARDS[L.day][1]:'Alle sieben Geschenke abgeholt';
      return `<div class="mail">
        <div class="mail-head">
          <div class="mail-tx" role="status"><b>${open.length?open.length+(open.length===1?' Paket bereit':' Pakete bereit'):'Alle Pakete abgeholt'}</b>
            <small>${receipt||(open.length?prize(dia,tickets):'Dein Postfach ist aktuell')}</small></div>
          ${open.length>1?'<button class="btn gold small" id="mlAll">Alle abholen</button>':''}
        </div>
        ${MAIL_GIFTS.map(m=>`<div class="mail-it ${open.includes(m)?'new':''}">
          <img class="mail-ic" src="img/${m.icon}.webp" alt="">
          <div class="mail-tx"><b>${m.title}</b><small>${prize(m.dia,m.tickets)}</small></div>
          ${open.includes(m)?`<button class="btn small gold" data-ml="${m.id}" aria-label="${m.title} abholen">Abholen</button>`:'<span class="mail-ok">✓ Erhalten</span>'}
        </div>`).join('')}
        <div class="mail-it"><img class="mail-ic" src="img/icons/nav_quests.webp" alt="">
          <div class="mail-tx"><b>7-Tage-Login</b><small>${login}</small></div>
          <button class="btn small" id="mailLogin">Ansehen</button>
        </div>
        <div class="mail-it">${lgImg(pts,40)}
          <div class="mail-tx"><b>Arena · ${leagueOf(pts)[0]}</b><small>${pts} Punkte · ${next?'Noch '+(next[1]-pts)+' bis '+next[0]:'Höchste Liga'}</small></div>
        </div>
      </div>`;
    };
    modal('Postfach',view(),function bind(b){
      const claim=button=>{
        if(!button.isConnected)return;
        const gifts=openMail().filter(m=>button.id==='mlAll'||m.id===button.dataset.ml);
        if(!gifts.length)return;
        S.mailCl??={};
        const before=rewardSnapshot(),{dia,tickets}=total(gifts);
        for(const m of gifts)S.mailCl[m.id]=1;
        S.dia+=dia;S.ticketsH+=tickets;
        saveGame();refreshTop();updateMailDot();
        b.innerHTML=view('Erhalten · '+prize(dia,tickets));bind(b);
        showRewards(before,'Postfach-Belohnung');
      };
      b.querySelectorAll('[data-ml],#mlAll').forEach(x=>x.onclick=()=>claim(x));
      b.querySelector('#mailLogin').onclick=()=>{MODALS.dtab='login';MODALS.dailyHub();};
    });
  },
  rang(){const me=n=>[(pName()+' (du)'),n];
   const CAT=[['kk','\u2694\ufe0f KK','Wöchentlich: Top 1 Rahmen „Champion“ + 500 \ud83d\udc8e · Top 10: 200 \ud83d\udc8e'],['lv','\u2b50 Level','Saisonende: Top 3 Titel „Veteran“'],['story','\ud83d\uddfa\ufe0f Story','Gebietsherr: Rahmen + 5 % Patrouille für die ganze Gilde'],['mine','\u26cf\ufe0f Mine','Monatlich: Top 3 Juwelen-Truhe'],['turm','\ud83d\uddfc Turm','Monatlich: Top 1 Rahmen „Turmbezwinger“'],['arena','\ud83c\udfdf\ufe0f Arena','Lokale Arena: einmalige Aufstiegsprämien + Ruhmesmünzen'],['wb','\ud83d\udc32 Weltboss','Täglich: Top 6 werden geehrt'],['gilde','\ud83d\udee1\ufe0f Gilden','Wöchentlich: Top 3 Gildentruhe für alle Mitglieder']];
   const data={kk:[['MaxPower','412k',1],['Lina','371k',0],['Koko','358k',2],['Tiki','290k',-1],['Rumo','244k',0],[(pName()+' (du)'),fmt(stats().kk),3,38]],lv:[['MaxPower','Lv 34',0],['Koko','Lv 33',1],['Lina','Lv 31',-1],['Tiki','Lv 28',0],['Bo','Lv 26',0],[(pName()+' (du)'),'Lv '+S.lv,2,58]],story:[['Koko','Kap. 13-4',0],['MaxPower','Kap. 12-11',0],['Lina','Kap. 12-2',1],['Zara','Kap. 11-8',-1],['Tiki','Kap. 10-9',0],[(pName()+' (du)'),'Kap. '+S.ch+'-'+S.lvl,4,52]],mine:[['Lina','412 m',0],['MaxPower','388 m',1],['Tiki','301 m',-1],['Koko','287 m',0],['Pip','240 m',2],[(pName()+' (du)'),S.mine.depth+' m',-2,61]],turm:[['Koko','Etage 84',0],['MaxPower','Etage 80',0],['Lina','Etage 71',1],['Rumo','Etage 66',-1],['Bo','Etage 60',0],[(pName()+' (du)'),'Etage '+S.tower.floor,5,44]],arena:[['MaxPower','2 980',0],['Zara','2 610',1],['Koko','2 540',-1],['Lina','2 390',0],['Tiki','2 210',0],[(pName()+' (du)'),fmt(S.arena.pts),1,33]],wb:[['MaxPower','82k',0],['Lina','64k',1],['Koko','51k',-1],['Tiki','38k',0],['Rumo','27k',0],[(pName()+' (du)'),fmt(S.wb.best),0,61]],gilde:[['Dschungelkrone','St. 18',0],['Vulkanfaust','St. 15',1],['Eisklaue','St. 14',-1],['Wolkenreiter','St. 12',0],['Lagunenwacht','St. 10',0],['Deine Gilde','St. '+S.guild.lv,1,9]]};
   {const F=[2.6,2.3,2.1,1.9,1.75],set=(k,vals,f)=>vals.forEach((v,i)=>{data[k][i][1]=f(v);});
    set('kk',rivals(stats().kk,[412e3,371e3,358e3,290e3,244e3],F),fmt);set('lv',rivals(S.lv,[34,33,31,28,26],[1.3,1.25,1.2,1.15,1.1]),v=>'Lv '+v);
    set('mine',rivals(S.mine.depth,[412,388,301,287,240],[1.7,1.55,1.4,1.3,1.2]),v=>fmt(v)+' m');set('turm',rivals(S.tower.floor,[84,80,71,66,60],[1.5,1.4,1.32,1.24,1.16]),v=>'Etage '+v);
    set('arena',rivals(S.arena.pts,[2980,2610,2540,2390,2210],[1.28,1.22,1.17,1.12,1.07]),fmt);set('gilde',rivals(S.guild.lv,[18,15,14,12,10],[1.5,1.4,1.3,1.2,1.1]).map(v=>Math.min(50,v)),v=>'St. '+v);
    const c0=Math.max(10,S.ch);[[c0+3,4],[c0+2,11],[c0+2,2],[c0+1,8],[c0+1,3]].forEach((x,i)=>{data.story[i][1]='Kap. '+x[0]+'-'+Math.min(x[1],lvPer(x[0]));});
    const wr=wbRivals(),above=wr.filter(r=>r[1]>S.wb.best).length;(S.wb.best>19e3?wr.concat([[pName()+' (du)',S.wb.best]]).sort((x,y)=>y[1]-x[1]):wr).slice(0,5).forEach((r,i)=>{data.wb[i][0]=r[0];data.wb[i][1]=fmt(r[1]);});data.wb[5][3]=S.wb.best>19e3?above+1:61;
    data.mine[5][1]=fmt(S.mine.depth)+' m';}
   const HALL=[['\ud83d\uddfa\ufe0f','Kapitel 10 geschafft',[['Koko','09.10.'],['MaxPower','10.10.'],['Lina','11.10.']],'Alle: 20 \ud83d\udc8e'],['\ud83c\udf96\ufe0f','Spielerlevel 30',[['MaxPower','10.10.'],['Koko','11.10.'],['Lina','12.10.']],'Alle: 20 \ud83d\udc8e'],['\u26cf\ufe0f','Mine 200 m',[['MaxPower','08.10.'],['Lina','09.10.'],['Tiki','12.10.']],'Alle: 20 \ud83d\udc8e'],['\ud83e\udd8d','Erster mythischer Held',[['Lina','05.10.']],'Alle: 10 \ud83d\udc8e'],['\ud83d\udee1\ufe0f','Gilde Stufe 10',[['Dschungelkrone','10.10.'],['Vulkanfaust','12.10.']],'Alle: 30 \ud83d\udc8e'],['\ud83d\uddfa\ufe0f','Kapitel 15 geschafft',[],'Alle: 30 \ud83d\udc8e'],['\ud83c\udf96\ufe0f','Spielerlevel 50',[],'Alle: 30 \ud83d\udc8e'],['\ud83c\udfdf\ufe0f','Liga Legende',[],'Alle: 20 \ud83d\udc8e'],['\u26cf\ufe0f','Mine 500 m',[],'Alle: 30 \ud83d\udc8e'],['\ud83d\uddfc','Turm Etage 100',[],'Alle: 30 \ud83d\udc8e'],['\u2694\ufe0f','Kampfkraft 1 Mio',[],'Alle: 30 \ud83d\udc8e'],['\ud83d\uddfa\ufe0f','Kapitel 25 geschafft',[],'Alle: 50 \ud83d\udc8e'],['\ud83c\udf96\ufe0f','Spielerlevel 100',[],'Alle: 50 \ud83d\udc8e'],['\ud83d\udee1\ufe0f','Gilde Stufe 50',[],'Alle: 100 \ud83d\udc8e']];
   const col=i=>['#ff5a5a','#ff9d3a','#b47dff'][i]||'#4aa8ff';
   const arrow=d=>d>0?`<span style="color:var(--leaf)">▲${d}</span>`:d<0?`<span style="color:var(--danger)">▼${-d}</span>`:'<span class="muted">–</span>';
   const g=()=>{const top=S.rangTop,t=S.rangCat;let h=`<div class="seg">${[['list','\ud83c\udfc6 Ranglisten'],['hall','\ud83c\udfdb\ufe0f Ruhmeshalle']].map(x=>`<button data-rt="${x[0]}" class="${top===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>`;
    if(top==='list'){const C=CAT.find(c=>c[0]===t),rows=data[t],mine=rows[rows.length-1];
     h+=`<div class="row" style="gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:4px">${CAT.map(c=>`<button class="tag sm" data-rc="${c[0]}" style="white-space:nowrap;${c[0]===t?'box-shadow:inset 0 0 0 2px var(--gold);color:var(--gold)':''}">${c[1]}</button>`).join('')}</div>
     <div class="card sm" style="margin-bottom:8px;box-shadow:inset 0 0 0 2px var(--gold)">\ud83c\udf81 ${C[2]}</div>
     <ul class="list">${rows.slice(0,-1).map((r,i)=>`<li class="rank" style="grid-template-columns:28px 34px 1fr auto 34px"><span class="p num">${i+1}</span><div class="frame" style="--fc:${col(i)}"></div><span>${r[0]}</span><b class="num">${r[1]}</b><span class="sm num" style="text-align:right">${arrow(r[2])}</span></li>`).join('')}
     <li class="sm muted" style="text-align:center">…</li>
     <li class="rank" style="grid-template-columns:28px 34px 1fr auto 34px;box-shadow:inset 0 0 0 2px var(--leaf)"><span class="p num">${mine[3]}</span><div class="frame" style="--fc:#5ccf6c"></div><span><b>Mein Platz</b></span><b class="num">${mine[1]}</b><span class="sm num" style="text-align:right">${arrow(mine[2])}</span></li></ul>
     <p class="sm muted">Server 17 · ▲▼ = Veränderung seit gestern · getrennte Ranglisten pro Server</p>`;}
    else h+=`<p class="sm muted" style="margin:0 2px 8px">Für immer gespeichert: wer auf diesem Server etwas als Erster geschafft hat. Jeder neue Eintrag schickt ein Geschenk für alle in den Erfolge-Chat.</p><div class="stack">${HALL.map(e=>`<div class="card stack" style="${e[2].length?'box-shadow:inset 0 0 0 2px var(--gold)':'opacity:.7'}"><div class="row"><span style="font-size:24px">${e[0]}</span><b class="grow">${e[1]}</b><span class="sm muted">${e[3]}</span></div>${e[2].length?e[2].map((p,i)=>`<div class="row sm"><span class="num" style="color:${col(i)};width:28px">${['\ud83e\udd47','\ud83e\udd48','\ud83e\udd49'][i]}</span><span class="grow">${p[0]}</span><span class="muted num">${p[1]}2026</span></div>`).join(''):'<span class="sm" style="color:var(--gold)">Noch frei. Wirst du der Erste?</span>'}</div>`).join('')}</div>`;
    return h;};
   modal('Ranglisten',g(),function m(b){b.querySelectorAll('[data-rt]').forEach(x=>x.onclick=()=>{S.rangTop=x.dataset.rt;b.innerHTML=g();m(b);});b.querySelectorAll('[data-rc]').forEach(x=>x.onclick=()=>{S.rangCat=x.dataset.rc;b.innerHTML=g();m(b);});});},
  unter(){S.tab='unter';render();},
  unterOld(){modal('Untergrund',`<div class="tiles">
    <button class="tile" data-u="mine"><span class="g">\u26cf\ufe0f</span><span class="grow"><b class="disp" style="font-size:18px">Mine</b><small class="num">Tiefe ${S.mine.depth} m · ${S.mine.picks}/50 Spitzhacken</small></span></button>
    <button class="tile" data-u="tiefenwerk"><span class="g">\ud83d\udd2e</span><span class="grow"><b class="disp" style="font-size:18px">Tiefenwerk</b><small class="num">${fmt(S.crystals)} Tiefenkristalle · zwei Bahnen</small></span></button>
    <button class="tile" data-u="kerker"><span class="g">\u26d3\ufe0f</span><span class="grow"><b class="disp" style="font-size:18px">Kerker</b><small class="num">${S.kerker.cells.filter(Boolean).length}/${S.kerker.cells.length} Gefangene · Ruhmesmünzen</small></span></button></div>`,b=>b.querySelectorAll('[data-u]').forEach(x=>x.onclick=()=>MODALS[x.dataset.u]()));},
  mine(){const M=S.mine;let digging=false;
   const kc=.06;const kAmt=()=>3+Math.floor(Math.min(M.depth,5000)/200);const gen=()=>{const v=Math.random();return {t:v<.05?'juwel':v<.05+kc?'kristall':v<.2?'erz':v<.24?'truhe':v<.45?'stein':'erde',hp:v>=.24&&v<.45?2:1,open:false};};
   if(!M.grid){M.grid=[];for(let i=0;i<25;i++){const c=gen();if(i<5){c.open=true;}M.grid.push(c);}}
   const IC={juwel:'<img class="mi" src="img/icons/curr_diamond.webp" alt="">',kristall:'<img class="mi" src="img/icons/curr_depth_crystal.webp" alt="">',erz:'<img class="mi" src="img/icons/mat_forge_stone.webp" alt="">',truhe:'<img class="mi" src="img/icons/chest_wood.webp" alt="">',stein:'',erde:''};mineTexCss();
   const canDig=i=>{const g=M.grid;if(g[i].open)return false;const r=i/5|0,c=i%5;return (r>0&&g[i-5].open)||(c>0&&g[i-1].open)||(c<4&&g[i+1].open)||(r<4&&g[i+5].open);};
   const loot=c=>{if(c.t==='erz'){const a=Math.max(1,Math.ceil(kAmt()/3));S.crystals+=a;return '+'+fmt(a)+(a===1?' Tiefenkristall':' Tiefenkristalle')+' (Splitter)';}if(c.t==='juwel'){const n=pick(GEMS)[0];S.gems[n]++;return 'Juwel: '+n;}if(c.t==='kristall'){const a=kAmt();S.crystals+=a;return '+'+fmt(a)+(a===1?' Tiefenkristall':' Tiefenkristalle');}if(c.t==='truhe'){if(Math.random()<.5){M.bombs++;return 'Truhe: +1 Bombe';}S.gold+=800;return 'Truhe: +800 Gold';}return '';};
   const openCell=(i,out)=>{const c=M.grid[i];if(c.open)return;c.open=true;dq(2);const l=loot(c);if(l)out.push(l);};
   const shift=()=>{while(M.grid.slice(20,25).some(c=>c.open)){M.grid=M.grid.slice(5);for(let k=0;k<5;k++)M.grid.push(gen());M.depth++;if(M.depth%10===0)addPxp(50);}};
   const g=()=>`<div class="row sm" style="margin-bottom:6px"><span class="grow">Tiefe <b class="num">${fmt(M.depth)} m</b> · \ud83d\udd2e ${kAmt()} pro Kristall (+1 alle 200 m)</span><span class="num">\u26cf\ufe0f ${M.picks}/50</span></div>
    <div class="mshaft"><div class="mruler">${[0,1,2,3,4].map(r=>`<span>${fmt(M.depth+r)} m</span>`).join('')}</div><div class="mgrid">${M.grid.map((c,i)=>`<button class="mc r${i/5|0} ${c.open?'open':c.t==='stein'?'stone':'dirt'} ${canDig(i)&&!M.mode?'can':''} ${!c.open&&c.t==='stein'&&c.hp<2?'cracked':''} ${c.open&&i>=5&&M.grid[i-5].open?'':'mtop'}" data-i="${i}" aria-label="Feld">${c.open?'':IC[c.t]}</button>`).join('')}</div></div>
    <div class="items"><button class="item ${M.mode==='bomb'?'on':''}" data-it="bomb"><img src="img/icons/tool_bomb.webp" alt=""><span>Bombe ×${M.bombs}<br><span class="sm muted">räumt 3×3</span></span></button><button class="item ${M.mode==='drill'?'on':''}" data-it="drill"><img src="img/icons/tool_drill.webp" alt=""><span>Bohrer ×${M.drills}<br><span class="sm muted">5 Felder senkrecht</span></span></button></div>
    ${M.mode?'<div class="mine-mode" role="status">Tippe auf ein Feld, um das Item einzusetzen.</div>':''}
    <div class="mine-balance num" role="status"><img src="img/icons/curr_depth_crystal.webp" alt=""> <span>Tiefenkristalle</span><b>${fmt(S.crystals)}</b></div>
    <p class="sm muted">Grabe nach unten: nur Felder neben offenen sind erreichbar (gelber Rand). Erreichst du die unterste Reihe, rutscht alles eine Reihe hoch. Bomben und Bohrer sind im Beutel unter Material sichtbar; einsetzen kannst du sie in der Mine. Tiefenkristalle brauchst du für Statuen und Tiefenwerk.</p>`;
   modal('Mine',g(),function m(b){
     b.querySelectorAll('[data-it]').forEach(x=>x.onclick=()=>{if(digging||!x.isConnected)return;const it=x.dataset.it;if((it==='bomb'?M.bombs:M.drills)<1){toast('Keine '+(it==='bomb'?'Bomben':'Bohrer')+' mehr.');return;}M.mode=M.mode===it?null:it;b.innerHTML=g();m(b);});
     b.querySelectorAll('[data-i]').forEach(x=>x.onclick=()=>{if(digging||!x.isConnected)return;const i=+x.dataset.i,r=i/5|0,c=i%5,out=[];const rects=[...b.querySelectorAll('.mc')].map(t=>t.getBoundingClientRect()),kinds=M.grid.map(q=>q.open?null:q.t),mode=M.mode;
       if(M.mode==='bomb'){if(M.bombs<1)return;digging=true;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr2=r+dr,cc=c+dc;if(rr2>=0&&rr2<5&&cc>=0&&cc<5)openCell(rr2*5+cc,out);}M.bombs--;M.mode=null;out.unshift('Bumm! 3×3 frei');}
       else if(M.mode==='drill'){if(M.drills<1)return;digging=true;for(let k=0;k<5;k++)openCell(k*5+c,out);M.drills--;M.mode=null;out.unshift('Bohrer: Spalte frei');}
       else{if(!canDig(i))return;if(M.picks<1){toast('Keine Spitzhacken. Sie füllen sich mit der Zeit auf.');return;}digging=true;M.picks--;const cell=M.grid[i];cell.hp--;if(cell.hp>0){saveGame();digFx([rects[i]],['stein'],'hit');setTimeout(()=>{digging=false;if(!b.isConnected)return;b.innerHTML=g();m(b);},240);return;}openCell(i,out);}
       const opened=M.grid.map((q,j)=>kinds[j]&&q.open?j:-1).filter(j=>j>=0);const d0=M.depth;digFx(opened.map(j=>rects[j]),opened.map(j=>kinds[j]),mode||'pick',rects[i]);
       shift();saveGame();syncSceneCounters();const sh=M.depth>d0;setTimeout(()=>{digging=false;if(!b.isConnected)return;b.innerHTML=g();m(b);refreshTop();if(sh){const gr=b.querySelector('.mgrid');gr&&gr.animate([{transform:'translateY(20%)'},{transform:'translateY(0)'}],{duration:420,easing:'cubic-bezier(.2,1.3,.4,1)'});}
         if(out.length)lootFx(out,rects[i]);},mode?260:240);});});},
  tiefenwerk(){const T=S.tw;const L=[['ATK für alle Helden','+1 % ATK je Stufe'],['HP für alle Helden','+1 % HP je Stufe'],['Krit-Chance','+0,3 % je Stufe']],Rr=[['Spitzhacken schneller','−3 % Produktionszeit'],['Größeres Lager','+2 Spitzhacken max.'],['Mehr Bomben & Bohrer','+5 % Chance in Truhen']];
   const cost=lv=>3+lv;
   const node=(side,i,d,max)=>{const lv=T[side][i];const lock=i>0&&T[side][i-1]<1;return `<button class="node ${lv>=max?'max':''} ${lock?'lock':''}" data-n="${side}${i}"><b>${d[0]}</b><span class="muted">${d[1]}</span><span class="num">Stufe ${lv}/${max} ${lock?'· \ud83d\udd12 oben 1 Stufe nötig':lv>=max?'· Max.':'· \ud83d\udd2e '+cost(lv)}</span></button>`;};
   const allMax=()=>T.l.every(v=>v>=10)&&T.r.every(v=>v>=5);
   const g=()=>`<div class="sm depthBalance">Tiefenkristalle: <b class="num" style="color:var(--ink)">${fmt(S.crystals)}</b> · aus der Mine</div><div class="tw"><div class="lane"><h4>Stärke · bis 10</h4>${L.map((d,i)=>node('l',i,d,10)).join('')}</div><div class="lane"><h4>Minenbetrieb · bis 5</h4>${Rr.map((d,i)=>node('r',i,d,5)).join('')}</div></div>
    <button class="junc" id="junc">${T.j?'<b>Treffpunkt freigeschaltet</b> · neue Bahnen offen':allMax()?'<b>Treffpunkt freischalten</b> · \ud83d\udd2e 50':'<b>\ud83d\udd12 Treffpunkt</b><br><span class="muted">Alle Felder oben auf Max. nötig ('+(T.l.filter(v=>v>=10).length+T.r.filter(v=>v>=5).length)+'/6)</span>'}</button>
    <div class="tw" style="margin-top:8px;opacity:${T.j?1:.35}"><div class="node"><b>Neue Bahn Stärke</b><span class="muted">${T.j?'Bossschaden +':'gesperrt'}</span></div><div class="node"><b>Neue Bahn Minenbetrieb</b><span class="muted">${T.j?'Doppelte Funde':'gesperrt'}</span></div></div>`;
   modal('Tiefenwerk',g(),function m(b){b.querySelectorAll('[data-n]').forEach(x=>x.onclick=()=>{const side=x.dataset.n[0],i=+x.dataset.n[1],max=side==='l'?10:5;const lv=T[side][i];if(lv>=max)return;if(i>0&&T[side][i-1]<1){toast('Erst das Feld darüber auf Stufe 1 bringen.');return;}if(S.crystals<cost(lv)){toast('Nicht genug Tiefenkristalle.');return;}S.crystals-=cost(lv);T[side][i]++;saveGame();syncSceneCounters();b.innerHTML=g();m(b);refreshTop();});
     b.querySelector('#junc').onclick=()=>{if(T.j)return;if(!allMax()){toast('Der Treffpunkt braucht alle Felder darüber auf Maximalstufe.');return;}if(S.crystals<50){toast('Nicht genug Tiefenkristalle.');return;}S.crystals-=50;T.j=1;saveGame();syncSceneCounters();toast('Treffpunkt frei! Neue Bahnen offen.');b.innerHTML=g();m(b);};});},
  kerker(){
    const K=S.kerker,rate=p=>Math.max(0,Math.round(p.kk/1000))/10;
    const safe=v=>Number.isFinite(v)?Math.max(0,v):0;
    const portrait={Koko:'schimpanse',Tiki:'erdmann',Rumo:'wolf',Pip:'pinguin',Zara:'luchs',Bo:'gorilla'};
    // Ältere Saves hatten automatisch ausgezahlte ganze Münzen + einen Bruchteil.
    // Bis zur Migration bleibt diese alte Buchung gültig; danach werden neu
    // erzeugte Münzen in den Zellen gesammelt. Keine Übernahme des alten Demo-K.coins.
    const tick=()=>{
      const now=Date.now(),last=Number.isFinite(K.last)&&K.last>0?K.last:now,min=Math.max(0,now-last)/60000;
      if(K.productionV!==1){
        const legacy=safe(K.acc)+K.cells.reduce((a,p)=>a+(p?rate(p):0),0)*min;
        const whole=Math.floor(legacy);S.arena.ruhm+=whole;K.carry=legacy-whole;K.acc=0;
        K.productionV=1;K.cells.forEach(p=>{if(p)p.pending=0;});
      }else K.cells.forEach(p=>{if(p)p.pending=safe(p.pending)+rate(p)*min;});
      const first=K.cells.find(Boolean);if(first&&safe(K.carry)>0){first.pending=safe(first.pending)+K.carry;K.carry=0;}
      K.last=Math.max(now,last);
    };
    tick();saveGame();
    const collect=p=>{const n=Math.floor(safe(p.pending));if(n){p.pending-=n;S.arena.ruhm+=n;}return n;};
    const g=()=>`<section class="s3-scene s3-dungeon"><div class="s3-dungeon-head"><span>${GameIcon('medal',43)}<div><small>Ruhmesmünzen</small><h2 id="kkC">${numDE(S.arena.ruhm)}</h2></div></span><strong>+${numDE(K.cells.reduce((a,p)=>a+(p?rate(p):0),0),1)} / Min.</strong></div>
      <div class="s3-note">Gefangene erzeugen automatisch Ruhmesmünzen. Mit Einsammeln wandern sie in deinen Ruhmesshop.</div>
      <div class="s3-cell-list">${K.cells.map((p,i)=>`<article class="s3-cell ${p?'occupied':'vacant'}"><div class="s3-cell-portrait">${p?`<img alt="" src="img/h_${portrait[p.n]||'wolf'}.webp">`:GameIcon('chains',54)}<div class="s3-bars" aria-hidden="true"></div><span class="s3-cell-index">Zelle ${i+1}</span></div><div class="s3-cell-info">${p?`<h3>${p.n}</h3><small>${numDE(p.kk)} KK · ${numDE(rate(p),1)} / Min.</small><div class="s3-meter" data-kbar="${i}" role="progressbar" aria-label="Fortschritt zur nächsten Ruhmesmünze" aria-valuenow="${Math.floor(safe(p.pending)%1*100)}"><i style="width:${safe(p.pending)%1*100}%"></i></div><button class="btn gold small" data-kcollect="${i}" ${p.pending<1?'disabled':''}>${GameIcon('medal',19)} <span>Einsammeln · ${numDE(Math.floor(safe(p.pending)))}</span></button><button class="btn small" data-ui="neutral" data-c="${i}">Freilassen</button>`:`<h3>Leere Zelle</h3><small>Fange einen Rivalen im Duell.</small><button class="btn gold small" data-c="${i}">Fangen</button>`}</div></article>`).join('')}</div>
      <button class="btn blue s3-wide" id="kshop">${GameIcon('medal',24)} Ruhmesshop</button></section>`;
    modal('Kerker',g(),function m(b){
      const repaint=()=>{b.innerHTML=g();m(b);};
      b.querySelectorAll('[data-kcollect]').forEach(x=>x.onclick=()=>{const p=K.cells[+x.dataset.kcollect];if(!b.isConnected||!p)return;tick();const before=rewardSnapshot(),n=collect(p);if(!n)return;saveGame();repaint();showRewards(before,'Kerker-Beute');});
      b.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{if(!b.isConnected)return;const i=+x.dataset.c;
        if(K.cells[i]){tick();collect(K.cells[i]);K.carry=safe(K.carry)+safe(K.cells[i].pending);K.cells[i]=null;tick();saveGame();refreshTop();repaint();return;}
        const cand=[['Rumo',9800],['Pip',13200],['Zara',21500],['Bo',17600]].filter(c=>!K.cells.some(p=>p&&p.n===c[0])),my=stats().kk;
        modal('Wen fangen?',`<div class="s3-note">Besiege den Rivalen im PvP-Kampf. Deine KK: ${numDE(my)}</div><ul class="list">${cand.map(c=>`<li class="rank" style="grid-template-columns:1fr auto"><span><b>${c[0]}</b><br><span class="sm muted num">KK ${numDE(c[1])} · ${numDE(rate({kk:c[1]}),1)} Ruhm/min · Chance ${Math.round(clamp(my/c[1]*.7,.1,.95)*100)} %</span></span><button class="btn small gold" data-p="${c[0]}" data-k="${c[1]}">PvP-Kampf</button></li>`).join('')}</ul>`,bb=>bb.querySelectorAll('[data-p]').forEach(y=>y.onclick=()=>{if(!bb.isConnected||K.cells[i])return;const kk=+y.dataset.k;if(Math.random()<clamp(my/kk*.7,.1,.95)){tick();K.cells[i]={n:y.dataset.p,kk,pending:0};saveGame();toast('Sieg! '+y.dataset.p+' sitzt jetzt im Kerker.');}else toast('Niederlage. Werde stärker und versuch es nochmal.');MODALS.kerker();}));
      });
      b.querySelector('#kshop').onclick=()=>{tick();saveGame();closeModal();S.arena.tab='shop';openArena();};
      clearInterval(MODALS.kt);const iv=setInterval(()=>{
        const el=b.querySelector('#kkC');if(!b.isConnected||!el){clearInterval(iv);return;}
        tick();el.textContent=numDE(S.arena.ruhm);
        b.querySelectorAll('[data-kcollect]').forEach(x=>{const p=K.cells[+x.dataset.kcollect];if(!p)return;const n=Math.floor(safe(p.pending)),pct=safe(p.pending)%1*100,bar=b.querySelector('[data-kbar="'+x.dataset.kcollect+'"]');
          x.disabled=n<1;x.querySelector('span').textContent='Einsammeln · '+numDE(n);bar.setAttribute('aria-valuenow',Math.floor(pct));bar.firstElementChild.style.width=pct+'%';});
      },1000);MODALS.kt=iv;
    });},
  freunde(){const F=S.friends;
   const g=()=>`<div class="card stack" style="margin-bottom:8px"><div class="row sm"><span class="grow">Geschenkt heute</span><b class="num">${S.giftsSent}/20</b></div><div class="row sm"><span class="grow">Erhalten</span><b class="num">${S.giftsRecv}/20 · abgeholt ${S.giftsClaimed}</b></div>
     <div class="giftActions"><button class="btn small gold" id="quick">Schnell schenken</button><button class="btn small" id="recv" ${S.giftsClaimed>=S.giftsRecv?'disabled':''}>Alle abholen (+${S.giftsRecv-S.giftsClaimed} \u26a1)</button></div></div>
    <div class="card stack" style="margin-bottom:8px"><b>Freunde einladen</b><span class="sm">Dein Einladungscode: <b class="num" style="color:var(--gold)">BE-482913</b> <button class="btn small" id="cpy" style="padding:4px 8px">Kopieren</button></span><span class="sm muted">Wer mit deinem Code startet, bekommt ein Startgeschenk. Du bekommst Belohnungen, wenn er Meilensteine erreicht.</span>
     <div class="invitePrizes">${[[1,'1 Freund: 200 \ud83d\udc8e'],[3,'3 Freunde: Begleiter Libelle'],[5,'5 Freunde: Kostüm']].map(t=>`<button class="btn small ${S.invite.n>=t[0]&&!S.invite.claimed[t[0]]?'gold':''}" data-iv="${t[0]}" ${t[0]===5||S.invite.n<t[0]||S.invite.claimed[t[0]]?'disabled':''}>${t[1]}${S.invite.claimed[t[0]]?' ✓':''}</button>`).join('')}</div><span class="sm muted num">Eingeladen: ${S.invite.n}</span></div>
    <p class="sm muted" style="margin:0 2px 8px">★ = Favorit, wird beim Schnell schenken zuerst beschenkt. Je Freund 1 Ausdauer pro Tag.</p>
    <ul class="list">${F.map((f,i)=>`<li class="fr"><button aria-pressed="${!!f[1]}" class="star ${f[1]?'on':''}" data-f="${i}" aria-label="${f[0]} als Favorit">★</button><div class="frame" style="--fc:${['#ff5a5a','#ff9d3a','#b47dff','#4aa8ff'][i%4]}"></div><span>${f[0]}</span><button class="btn small ${f[2]?'':'blue'}" data-g="${i}" ${f[2]||S.giftsSent>=20?'disabled':''}>${f[2]?'✓':'+1 \u26a1'}</button></li>`).join('')}</ul>`;
   modal('Freunde',g(),function m(b){
     b.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>{F[+x.dataset.f][1]^=1;b.innerHTML=g();m(b);});
     b.querySelector('#cpy').onclick=()=>{try{navigator.clipboard.writeText('BE-482913').then(()=>toast('Code kopiert'),()=>toast('Code: BE-482913'));}catch(e){toast('Code: BE-482913');}};
     b.querySelectorAll('[data-iv]').forEach(x=>x.onclick=()=>{const t=+x.dataset.iv;if(!x.isConnected||S.invite.n<t||S.invite.claimed[t])return;if(t===5){toast('Dieses Kostüm ist noch nicht verfügbar.');return;}const before=rewardSnapshot();S.invite.claimed[t]=1;if(t===1)S.dia+=200;if(t===3)compGive('libelle');b.innerHTML=g();m(b);showRewards(before,'Einladungs-Belohnung');});
     b.querySelectorAll('[data-g]').forEach(x=>x.onclick=()=>{const f=F[+x.dataset.g];if(f[2]||S.giftsSent>=20)return;f[2]=1;S.giftsSent++;b.innerHTML=g();m(b);});
     b.querySelector('#quick').onclick=()=>{let n=0;[...F].sort((a,c)=>c[1]-a[1]).forEach(f=>{if(!f[2]&&S.giftsSent<20){f[2]=1;S.giftsSent++;n++;}});toast(n?n+' Freunde beschenkt (Favoriten zuerst)':'Heute schon allen geschenkt');b.innerHTML=g();m(b);};
     b.querySelector('#recv').onclick=()=>{const n=S.giftsRecv-S.giftsClaimed;if(n<=0||!b.isConnected)return;const before=rewardSnapshot();S.giftsClaimed=S.giftsRecv;S.sta+=n;b.innerHTML=g();m(b);showRewards(before,'Geschenke von Freunden');};});},
  menu(){
    const toggle=(id,label,on)=>`<button class="audioToggle" id="${id}" role="switch" aria-checked="${on}" aria-label="${label}">${label}<span aria-hidden="true">${on?'An':'Aus'}</span></button>`;
    modal('Einstellungen',`<div class="prefs">
      <section class="card"><h3>Audio</h3>
        ${toggle('sndT','Soundeffekte',!SFX.mute)}
        ${toggle('musT','Musik',SFX.music)}
        <label class="s4-volume" for="sndVolume">Effektlautstärke <output id="sndVolumeText">${Math.round(SoundManager.volume*100)} %</output><input id="sndVolume" type="range" min="0" max="100" value="${Math.round(SoundManager.volume*100)}"></label>
      </section>
      <section class="card"><h3>Spiel</h3>
        <button class="btn small blue" data-mm="konto">Spielstand ansehen</button>
        <button class="btn small blue" data-mm="gegner">Wächter & Gegner</button>
        ${toggle('hapticT','Vibration',GameHaptics.enabled)}
        ${toggle('moreHome','Kompakte Startansicht',S.homeLayoutSet&&!S.fullHome)}
        <button class="btn small blue" id="restart">Starthelden neu wählen</button>
        <small>Deutsch · Server 17</small>
      </section>
      <details class="card" ${S.inf?'open':''}><summary>Testfunktionen</summary>
        <div class="testActions">
          <button class="btn small ${S.inf?'red':'gold'}" id="infR">Unendlich Ressourcen · ${S.inf?'An':'Aus'}</button>
          <button class="btn small" id="adf">Werbefrei-Karte · ${S.adFree?'An':'Aus'}</button>
          <button class="btn small" id="prv">Privilegienpass · ${S.priv?'An':'Aus'}</button>
          <button class="btn small" id="ch4">Zu Kapitel 4 (Startpakete)</button>
          <button class="btn small blue" id="t3d">3D-Testmodus</button>
        </div>
      </details>
      <button class="btn small red" id="rst">Spielstand löschen</button>
    </div>`,b=>{
      for(const id of ['sndT','musT']){
        const btn=b.querySelector('#'+id);
        btn.onclick=()=>{
          if(id==='sndT')SFX.mute=!SFX.mute;else SFX.music=!SFX.music;
          const on=id==='sndT'?!SFX.mute:SFX.music;
          btn.setAttribute('aria-checked',String(on));
          btn.querySelector('span').textContent=on?'An':'Aus';
        };
      }
      const vib=b.querySelector('#hapticT');vib.onclick=()=>{GameHaptics.enabled=!GameHaptics.enabled;vib.setAttribute('aria-checked',String(GameHaptics.enabled));vib.querySelector('span').textContent=GameHaptics.enabled?'An':'Aus';if(GameHaptics.enabled)triggerHaptic('light');};
      const vol=b.querySelector('#sndVolume');vol.oninput=()=>{SoundManager.volume=+vol.value/100;b.querySelector('#sndVolumeText').textContent=vol.value+' %';};
      vol.onchange=()=>SoundManager.play('click');
      const refresh=()=>{
        const y=b.scrollTop;
        MODALS.menu();
        $('#mbody details').open=true;
        $('#mbody').scrollTop=y;
      };
      b.querySelector('#moreHome').onclick=()=>{const quiet=S.homeLayoutSet&&!S.fullHome;S.homeLayoutSet=true;S.fullHome=quiet;saveGame();render();MODALS.menu();};
      b.querySelector('#infR').onclick=()=>{infToggle();refresh();};
      b.querySelector('#t3d').onclick=()=>{if(!window.BE3D||!BE3D.ready){toast('3D lädt noch …');return;}closeModal();$('#meta').classList.add('off');BE3D.testMode();};
      b.querySelector('#rst').onclick=()=>{if(confirm('Spielstand wirklich löschen?'))resetGame();};
      b.querySelectorAll('[data-mm]').forEach(x=>x.onclick=()=>MODALS[x.dataset.mm]());
      b.querySelector('#adf').onclick=()=>{S.adFree=!S.adFree;refresh();};
      b.querySelector('#prv').onclick=()=>{S.priv=!S.priv;S.staMax=S.priv?100:70;refreshTop();refresh();};
      b.querySelector('#ch4').onclick=()=>{S.ch=Math.max(4,S.ch);S.lvl=1;closeModal();S.tab='home';render();toast('Kapitel 3 geschafft · Startpakete sind da!');};
      b.querySelector('#restart').onclick=()=>{closeModal();$('#starter').classList.remove('hidden');};});}
};
function dailyGo(t){const tab=k=>{closeModal();S.tab=k;render();};
  if(/Story|Level/i.test(t))tab('home');else if(/Schmied|Rüstung|aufwert/i.test(t)){S.asub='ruest';tab('ausr');}else if(/Mine|graben/i.test(t)){closeModal();S.tab='unter';render();}
  else if(/Arena/i.test(t))fromMenu('dailyHub',openArena);else if(/Gilde/i.test(t))tab('gilde');else if(/Patrouille/i.test(t))MODALS.offline();else if(/Weltboss/i.test(t))MODALS.weltboss();else if(/Dungeon/i.test(t))MODALS.dun();else if(/Zieh|Ticket/i.test(t))tab('zieh');else tab('home');}
function icoOf(e,n){
  const key=/Bohrer/.test(n||'')?'drill':/Schmiedestein/.test(n||'')?'smith-stone':/Elementkern/.test(n||'')?'element-core':/Juwelen-Truhe/.test(n||'')?'diamond-chest':/Gold-Truhe/.test(n||'')?'treasure-chest':GameIcons.keyFor(e);
  return key?GameIcon(key):`<i>${GameIcons.plain(e)}</i>`;
}
function feedDrop(tx){S.serverFeed.unshift({id:'d'+Date.now(),who:(pName()+' (du)'),tx,v:10,drop:1});}
// Ortszeit als Kalendertag, unabhängig von Sommerzeit und Tageslänge.
function calendar(){
  const d=new Date(Date.now()),day=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  const monday=day-(d.getDay()+6)%7;
  if(day<=S.calendarDay)return false;
  if(S.calendarDay){
    S.login.day=Math.min(7,S.login.day+1);
    S.staBuys=0;S.quickUsed=0;S.wheel.free=true;S.wheel.ads=3;
    S.passes.claimedM=S.passes.claimedP=S.passes.claimedW=false;
    S.guild.boss.tries=2;S.guild.gt.d={};S.gHelp.forEach(x=>x[4]=false);
    for(const ev of [S.ev,S.pev]){
      ev.day=1+(ev.day-1+day-S.calendarDay)%6;
      ev.tasks.forEach((t,i)=>{t[1]=i===0?1:0;delete ev.claimed['t'+i];});
    }
    tallyEvent();
    S.dailies.forEach(t=>t[1]=0);
    S.dailyClaimed={};S.dcm={};S.dshop={};S.freePack=false;S.guild.don={};
    S.arena.fights=Math.max(5,S.arena.fights);S.arena.done=0;S.arena.chest=false;
    S.wb.tries=3;S.wb.honored=false;
    Object.values(S.dun).forEach(t=>t[1]=S.priv?4:3);
    if(monday>S.calendarWeek){
      S.weekly.forEach(t=>t[1]=0);S.wkClaimed={};
      S.guild.gt.c.forEach(t=>t[0]=0);S.guild.gt.cl={};
    }
  }
  S.calendarDay=day;S.calendarWeek=monday;
  return true;
}
function tallyEvent(){
  const tasks=S.ev.tasks;
  tasks[6][1]=tasks.slice(0,6).filter(t=>t[1]>=t[2]).length;
}
function eventProgress(ev,i,n=1){
  const t=ev.tasks[i];t[1]=Math.min(t[2],t[1]+n);
  if(ev===S.ev)tallyEvent();
}
function spendEnergy(n){
  calendar();if(S.sta>=S.staMax)S.staT=Date.now();S.sta-=n;
  eventProgress(S.ev,2,n);eventProgress(S.pev,3,n);
}
function contribute(i,n=1){
  const t=S.guild.gt.c[i];t[0]=Math.min(t[1],t[0]+n);
}
// Ältere Spielstände können mehr als 100 Saison-EP auf einer Stufe enthalten.
function advanceSeason(points){
  const z=S.season;
  z.xp??=0;
  const earned=Math.max(0,Math.min(points,(30-z.lv)*100-z.xp));
  const total=z.xp+earned;
  z.lv=Math.min(30,z.lv+Math.floor(total/100));
  z.xp=z.lv===30?0:total%100;
  return earned;
}
function week(i,n=1){calendar();const w=S.weekly[i];w[1]=Math.min(w[2],w[1]+n);}
function dq(i,n=1){calendar();
  if(i===1){eventProgress(S.ev,4,n);eventProgress(S.pev,1,n);}
  if(i===2)contribute(2,n);
  if(i===3)eventProgress(S.ev,5,n);
  if(i===4)contribute(4,n);
  if(i===6)eventProgress(S.ev,3,n);
  if(i===7)eventProgress(S.pev,2,n);
  if(i===2)week(4,n);if(i===3)week(3,n);if(i===7)ft('up');const d=S.dailies[i];if(d)d[1]=Math.min(d[2],d[1]+n);}
function rankRows(rows){return `<ul class="list">${rows.map((r,i)=>r[1]===''?`<li class="sm muted" style="text-align:center">…</li>`:`<li class="rank"><span class="p num">${r[3]||i+1}</span><div class="frame" style="--fc:${r[2]}"></div><span>${r[0]}</span><b class="num">${fmtLabel(r[1]).replace(/^(\d+)( Pkt)?$/,(_,n,u)=>fmt(+n)+(u||"")).replace(/^(\d+)k$/,(_,n)=>fmt(+n*1000))}</b></li>`).join('')}</ul>`;}

/* ---------- Starterwahl ---------- */
let chosen='schimpanse';
function buildStarter(){const p=$('#picks');p.innerHTML='';['schimpanse','luchs','otter'].forEach(k=>{const h=HEROES[k],el=ELEM[h.el];const b=document.createElement('button');b.className='pick'+(k===chosen?' on':'');b.innerHTML=`<canvas width="192" height="192"></canvas><b>${h.n}</b><span class="el" style="background:${el.c}22;color:${el.c}">${el.g} ${el.n}</span>`;b.onclick=()=>{chosen=k;buildStarter();};p.appendChild(b);portrait(b.querySelector('canvas'),k,'#29368c');});
  const h=HEROES[chosen];$('#pickInfo').textContent='Signatur-Fähigkeit: '+(faOf(h.sig)||['',''])[1]+' · Passive: '+h.pas;}
$('#pickGo').onclick=()=>{delete S.owned[S.starter];S.starter=chosen;S.main=chosen;S.owned[chosen]=Math.max(S.owned[chosen]||0,2);S.sup=S.sup.map(s=>s===chosen?null:s);
  S.weapon.el=HEROES[chosen].el;S.weapon.n=chosen==='schimpanse'?'Blitzstab':chosen==='luchs'?'Flammenstab':'Wasserstab';S.fa={};const sg=HEROES[chosen].sig;S.fa[sg]={q:1,st:0,fr:0};['kette','meteor','zapfen','pfeil','hagel'].filter(k=>k!==sg).slice(0,3).forEach(k=>S.fa[k]={q:0,st:0,fr:0});S.weapon.bon[0]=ELEM[HEROES[chosen].el].n+'schaden +10 %';$('#starter').classList.add('hidden');S.tab='home';S.tut=1;S.starterReady=true;mq();saveGame();render();coach();};
function closeCoach(){
  $('#coachEl')?.remove();
  S.tut=0;
}
function coach(){
  const el=document.createElement('div');
  el.id='coachEl';el.className='coach';
  el.innerHTML=`<canvas width="112" height="112"></canvas><div class="grow">
    <p>Hörst du die Käfer am Tor? Tippe auf „Start“. Zieh im Kampf zum Laufen. Ich greife von selbst an.</p>
    <button class="btn small gold" id="tSkip">Verstanden</button></div>`;
  $('#phone').appendChild(el);
  portrait(el.querySelector('canvas'),S.main,'#29368c');
  $('#tSkip').onclick=closeCoach;
}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{const ch=S.tab!==b.dataset.tab;if(!ch&&!document.querySelector('#modalRoot .scrim')){$('#view').scrollTop=0;return;}leaveToastScope();S.tab=b.dataset.tab;closeModal();render();});
document.querySelectorAll('[data-plus]').forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.plus;if(k==='sta')MODALS.staBuy();else MODALS.tagesshop();});
$('#topAva').onclick=()=>MODALS.profil();
$('#topFr').onclick=()=>MODALS.freunde();
$('#topPost').onclick=()=>MODALS.post();

/* ================= KAMPF ================= */
const cv=$('#cv'),cx=cv.getContext('2d');
const WW=360,WH=600;
const SPOTS=[[180,150,'wall'],[70,225,'turm'],[290,225,'turm'],[78,335,'totem'],[282,335,'kas'],[102,535,'mine'],[258,535,'mine']];
function initB(b){b.max=b.k==='wall'?300*b.lv:b.k==='turm'?120*b.lv:0;b.hp=b.max;}
const BLD={mine:{n:'Goldmine',g:'\u26cf\ufe0f',c:40,d:'+20 Baugold pro Welle'},turm:{n:'Schussturm',g:'\ud83d\uddfc',c:50,d:'Schiesst auf Gegner'},wall:{n:'Wall',g:'\ud83e\uddf1',c:40,d:'Sperrt das ganze Feld, bis er zerstört ist'},kas:{n:'Kaserne',g:'\ud83d\uded6',c:70,d:'Schickt Mini-Affen'},totem:{n:'Buff-Totem',g:'\ud83d\uddff',c:60,d:'+20 % Schaden im Umkreis'}};
const UPS0=[['chain','\u26a1','Kette +1 Sprung','Dein Normalangriff springt auf einen Gegner mehr'],['dmg','\ud83d\udca5','+25 % Schaden','Gilt für alle Angriffe des Helden'],['spd','\ud83d\udca8','+20 % Angriffstempo','Schnellere Normalangriffe'],['rng','\ud83c\udfaf','+30 % Reichweite','Triffst Gegner aus grösserer Entfernung'],['shield','\ud83d\udee1\ufe0f','Elementschild','+60 max. HP und volle Heilung'],['tower','\ud83d\uddfc','Türme +30 %','Mehr Schaden für alle Gebäude'],['cd','\u23f1\ufe0f','−25 % Abklingzeit','Fähigkeit öfter einsetzen'],['gold','\ud83d\udcb0','+40 Baugold','Sofort mehr bauen']];
let B=null, raf=0, last=0, joy=null, keys={};
function startBattle(mode){
  cancelAnimationFrame(pvRAF); closeModal();
  const st=stats(),h=heroOf();
  B={fs:{},fsT:{},xp:0,xpNeed:30,phase:'build',wave:0,gold:100,base:100,t:0,spawnQ:[],spawnT:0,enemies:[],blds:SPOTS.map(p=>({x:p[0],y:p[1],t:p[2],k:null,lv:0,cd:0})),fx:[],fl:[],minis:[],
     hero:{x:180,y:470,hp:st.hp,max:st.hp,atk:st.atk,aspd:st.spd,rng:120,chain:S.skills.chain,cd:0,s1:0,s1max:6,ult:0,dead:0,hitT:0,face:1,walk:false,cast:0},
     mods:{tower:1,dmg:1},auto:false,speed:1,el:elOf(),over:null,menu:null,picked:0};
  if(!mode){const sp=spiritOf();B.dm=clamp(reqKK(S.ch,S.lvl)/st.kk,.7,2.5);B.hero.atk*=1+sp;B.hero.hp*=1+sp;B.hero.max*=1+sp;}
  $('#sOneN').textContent=h.sk[0];$('#sUltN').textContent=duoOf()?duoOf()[2]:h.sk[1];$('#sUlt').style.boxShadow=duoOf()?'0 0 0 3px #ff9d3a,0 4px 0 #070a1d':'';$('#sOne .g').textContent=elOf().g;
  const sups=$('#hSups');sups.innerHTML='';S.sup.forEach(k=>{if(k){const c=document.createElement('canvas');c.width=56;c.height=56;sups.appendChild(c);portrait(c,k,'#29368c');}else{const e=document.createElement('span');e.className='e';sups.appendChild(e);}});
  $('#battle').classList.remove('hidden');$('#bAuto').classList.remove('on');$('#bAuto').textContent='Auto-Kampf aus';$('#bSpeed').textContent='×1';$('#bSpeed').classList.remove('on');
  $('#hBaseL').textContent='Lager';$('#hGoldL').textContent='Baugold';$('#buildGoldIcon').classList.add('building');
  resize();setPhase('build');last=performance.now();raf=requestAnimationFrame(loop);
}
function resize(){const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);}
addEventListener('resize',()=>{if(B)resize();});
function view(){const sc=Math.min(cv.width/WW,cv.height/WH);return {sc,ox:(cv.width-WW*sc)/2,oy:(cv.height-WH*sc)/2};}
function toWorld(px,py){const r=cv.getBoundingClientRect(),d=cv.width/r.width,v=view();return {x:((px-r.left)*d-v.ox)/v.sc,y:((py-r.top)*d-v.oy)/v.sc};}
function setPhase(p){
  B.phase=p;$('#bAuto').hidden=!devMode&&S.ch===1&&S.lvl===1&&(p==='build'?B.wave===0:B.wave<=1)&&B.mode!=='boss';const panel=$('#bPanel');$('#skillBtns').classList.toggle('hidden',p!=='fight');
  if(p==='build'){panel.classList.remove('hidden');$('#bStart').textContent=B.wave===0?'\u2694\ufe0f Kampf starten':'\u2694\ufe0f Welle '+(B.wave+1)+' starten';
    $('#bHint').textContent=B.wave===0?'Aufbauphase: vorne der Wall, dahinter die Türme, Mitte Totem und Kaserne, hinten beim Lager Goldminen. Tippe auf einen Bauplatz.':'Alle Gegner besiegt! Baue nach oder starte die nächste Welle.';
    if(B.auto)autoBuild();}
  else panel.classList.add('hidden');
  updHud();
}
function updHud(){if(B.mode==='boss'){if($('#hXp'))$('#hXp').style.width=Math.min(100,B.xp/B.xpNeed*100)+'%';const fsl=$('#hFa');if(fsl)fsl.innerHTML=[0,1,2,3].map(i=>{const k=Object.keys(B.fs)[i];return k?`<span style="--qc:${QUAL[S.fa[k].q][1]}">${faOf(k)[3]}<b>${B.fs[k]}</b></span>`:'<span></span>';}).join('');const tm=Math.ceil(B.timer);$('#hWave').textContent='Weltboss · '+Math.floor(tm/60)+':'+String(tm%60).padStart(2,'0');$('#hBase').style.width=(B.timer/120*100)+'%';$('#hGold').textContent=fmt(B.dmgTotal);return;}if($('#hXp'))$('#hXp').style.width=Math.min(100,B.xp/B.xpNeed*100)+'%';const fsl=$('#hFa');if(fsl)fsl.innerHTML=[0,1,2,3].map(i=>{const k=Object.keys(B.fs)[i];return k?`<span style="--qc:${QUAL[S.fa[k].q][1]}">${faOf(k)[3]}<b>${B.fs[k]}</b></span>`:'<span></span>';}).join('');$('#hWave').textContent='Welle '+Math.max(1,B.wave)+'/5'+(B.phase==='build'?' · Aufbau':'');$('#hBase').style.width=B.base+'%';$('#hGold').textContent=B.gold;}
$('#bStart').onclick=()=>{if(B.over)return;startWave();};
function startWave(){
  B.wave++;closeBMenu();const w=B.wave,n=6+w*2;B.spawnQ=[];
  for(let i=0;i<n;i++)B.spawnQ.push('n');
  if(w===4){B.spawnQ.splice(3,0,'e');B.spawnQ.push('e');}
  if(w===5){B.spawnQ.splice(4,0,'e');B.spawnQ.push('b');}
  B.spawnT=0.6;setPhase('fight');
}
function spawn(type){
  const w=B.wave;let hp=type==='b'?950:type==='e'?160*Math.pow(1.3,w-1):30*Math.pow(1.33,w-1);
  const dm=B.dm||1;hp*=dm;const ar=areaEl(),AE=AREA_EN[ar]||AREA_EN.blitz,BO=BOSSES[ar]||BOSSES.blitz,cb=type==='b'&&S.lvl===lvPer(S.ch);if(cb)hp*=1.5;
  B.enemies.push({x:rnd(110,250),y:-20,type,hp,max:hp,r:type==='b'?24:type==='e'?15:9,spd:type==='b'?17:type==='e'?22:26+w*2,dmg:(type==='b'?28:type==='e'?14:7)*Math.sqrt(dm),
    col:type==='b'?'#5a2a6e':type==='e'?'#6a3fb0':'#3f7f3a',hi:type==='b'?'#d58cff':type==='e'?'#c7a3ff':'#9ee38a',leg:type==='b'?'#2a1233':'#253',ph:Math.random()*6,flash:0,atkT:0,gold:type==='b'?60:type==='e'?20:5,trait:type==='n'?AE[3]:null,mech:type==='b'?BO[1]:null,mT:3,bn:type==='b'?BO[0]+(cb?' · Kapitel-Boss':''):null,chapterBoss:cb});
  const ne=B.enemies[B.enemies.length-1];if(type==='n'){ne.col=AE[1];ne.hi=AE[2];}if(type==='b'){toast('\ud83d\udc79 '+BO[0]+(cb?' (Kapitel-Boss)':'')+': '+BO[2]);}
}
function dmgEnemy(e,d,crit){if(e.hidden>0)return;if(e.shield>0)d*=.2;if(e.trait==='armor')d*=.7;if(e.isBoss)B.dmgTotal+=d;e.hp-=d;e.flash=.12;B.fl.push({x:e.x+rnd(-6,6),y:e.y-e.r-6,t:.8,s:crit?'\ud83d\udca5'+Math.round(d):Math.round(d),c:crit?'#ffe45c':'#fff',big:crit});
  if(B.hero)B.hero.ult=Math.min(100,B.hero.ult+2.2);
  if(S.main==='otter'||S.sup.includes('otter'))B.hero.hp=Math.min(B.hero.max,B.hero.hp+d*0.01);}
function nearest(x,y,r,ex){let best=null,bd=r*r;for(const e of B.enemies){if(e.hp<=0||(ex&&ex.includes(e)))continue;const d=(e.x-x)**2+(e.y-y)**2;if(d<bd){bd=d;best=e;}}return best;}
function totemBoost(x,y){return B.blds.some(b=>b.k==='totem'&&(b.x-x)**2+(b.y-y)**2<110*110)?1.2:1;}
function bolt(x1,y1,x2,y2,col,w){const pts=[[x1,y1]];const n=6;for(let i=1;i<n;i++){const t=i/n;pts.push([x1+(x2-x1)*t+rnd(-7,7),y1+(y2-y1)*t+rnd(-7,7)]);}pts.push([x2,y2]);B.fx.push({k:'bolt',pts,col,w:w||2.5,t:.14});}
function heroAttack(){
  const h=B.hero;let t=nearest(h.x,h.y,h.rng);if(!t)return false;h.face=t.x<h.x?-1:1;h.cast=.2;
  let px=h.x+h.face*10,py=h.y-26,hit=[],mul=1;const crit=()=>Math.random()<.15+(S.sup.includes('luchs')||S.main==='luchs'?.04:0);
  for(let i=0;i<h.chain&&t;i++){bolt(px,py,t.x,t.y,B.el.c);const c=crit();dmgEnemy(t,h.atk*mul*B.mods.dmg*totemBoost(h.x,h.y)*(c?1.5:1),c);hit.push(t);px=t.x;py=t.y;mul*=.75;t=nearest(px,py,90,hit);}
  return true;
}
function castOne(){const h=B.hero;if(h.s1>0||h.dead>0||B.phase!=='fight')return;const t=nearest(h.x,h.y,220);if(!t)return;h.s1=h.s1max;h.cast=.4;
  B.fx.push({k:'boom',x:t.x,y:t.y,r:0,R:60,t:.4,col:B.el.c});for(let i=0;i<5;i++)bolt(h.x,h.y-26,t.x+rnd(-30,30),t.y+rnd(-30,30),B.el.c,3.5);
  B.enemies.forEach(e=>{if((e.x-t.x)**2+(e.y-t.y)**2<60*60)dmgEnemy(e,h.atk*3*B.mods.dmg,false);});}
function castUlt(){const h=B.hero;if(h.ult<100||h.dead>0||B.phase!=='fight')return;h.ult=0;h.cast=.6;const d=duoOf();const mul=d?6:4;
  B.fx.push({k:'flash',t:d?.6:.35,col:B.el.c});
  if(d){const sup=d[1],el=ELEM[HEROES[sup].el];B.fx.push({k:'duo',t:1.4,a:S.main,b:sup,n:d[2]});toast('Duo-Superangriff: '+d[2]+'!');
    B.enemies.forEach(e=>{bolt(e.x+rnd(-10,10),-10,e.x,e.y,B.el.c,4);bolt(e.x+rnd(-20,20),-10,e.x,e.y,el.c,3);dmgEnemy(e,h.atk*mul*B.mods.dmg,true);if(d[2]==='Gletscherbruch'||d[2]==='Eisflut')e.slow=3;});
    if(d[2]==='Gewitterregen')h.hp=Math.min(h.max,h.hp+h.max*.3);}
  else B.enemies.forEach(e=>{bolt(e.x+rnd(-10,10),-10,e.x,e.y,B.el.c,4);dmgEnemy(e,h.atk*mul*B.mods.dmg,true);});}
$('#sOne').onclick=castOne;$('#sUlt').onclick=castUlt;
$('#bAuto').onclick=()=>{if(!B||$('#bAuto').hidden)return;B.auto=!B.auto;$('#bAuto').textContent=B.auto?'Auto-Kampf an':'Auto-Kampf aus';$('#bAuto').classList.toggle('on',B.auto);toast(B.auto?'Auto an: Held kämpft, baut und wählt Upgrades selbst':'Auto aus');if(B.auto&&!B.over){if($('#bOver .up'))autoPickUp();else if(B.phase==='build')autoBuild();}};
$('#bSpeed').onclick=()=>{B.speed=B.speed===1?2:1;$('#bSpeed').textContent='×'+B.speed;$('#bSpeed').classList.toggle('on',B.speed===2);};
$('#bExit').onclick=()=>endBattle(false,true);

/* Aufbau: Bauplätze */
cv.addEventListener('pointerdown',e=>{
  if(!B||B.over)return;const p=toWorld(e.clientX,e.clientY);
  if(B.phase==='build'){const i=B.blds.findIndex(b=>(b.x-p.x)**2+(b.y-p.y)**2<30*30);if(i>=0)openBMenu(i,e);else closeBMenu();return;}
  if(B.phase==='fight'){joy={id:e.pointerId,sx:p.x,sy:p.y,x:p.x,y:p.y};cv.setPointerCapture(e.pointerId);}
});
cv.addEventListener('pointermove',e=>{if(joy&&e.pointerId===joy.id){const p=toWorld(e.clientX,e.clientY);joy.x=p.x;joy.y=p.y;}});
const endJoy=e=>{if(joy&&e.pointerId===joy.id)joy=null;};cv.addEventListener('pointerup',endJoy);cv.addEventListener('pointercancel',endJoy);
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=1;if(B&&B.phase==='fight'){if(e.key==='1')castOne();if(e.key==='2')castUlt();}});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);
function openBMenu(i,ev){
  closeBMenu();const b=B.blds[i];const m=document.createElement('div');m.className='bmenu';
  if(!b.k){m.innerHTML=[b.t].map(k=>`<button data-k="${k}" ${B.gold<BLD[k].c?'disabled':''}><span class="g">${BLD[k].g}</span><span>${BLD[k].n}<br><span class="sm muted">${BLD[k].d}</span></span><span class="c num">${BLD[k].c}</span></button>`).join('');}
  else{const c=Math.round(BLD[b.k].c*1.5*b.lv);m.innerHTML=`<div class="sm" style="padding:4px 6px"><b>${BLD[b.k].n} Stufe ${b.lv}</b><br><span class="muted">${BLD[b.k].d}</span></div><button data-up ${B.gold<c||b.lv>=3?'disabled':''}><span class="g">\u2b06\ufe0f</span><span>${b.lv>=3?'Max. Stufe':'Verbessern'}</span><span class="c num">${b.lv>=3?'':c}</span></button>`;}
  const r=$('#battle').getBoundingClientRect(),v=view(),d=cv.width/cv.getBoundingClientRect().width;let sx=(b.x*v.sc+v.ox)/d,sy=(b.y*v.sc+v.oy)/d;
  m.style.left=clamp(sx-100,8,r.width-208)+'px';m.style.top=clamp(sy+(sy>r.height/2?-250:26),60,r.height-260)+'px';
  m.querySelectorAll('[data-k]').forEach(x=>x.onclick=()=>{const k=x.dataset.k;if(B.gold<BLD[k].c)return;B.gold-=BLD[k].c;b.k=k;b.lv=1;initB(b);closeBMenu();updHud();});
  const up=m.querySelector('[data-up]');if(up)up.onclick=()=>{const c=Math.round(BLD[b.k].c*1.5*b.lv);if(B.gold<c)return;B.gold-=c;b.lv++;initB(b);closeBMenu();updHud();};
  $('#battle').appendChild(m);B.menu=m;
}
function closeBMenu(){if(B&&B.menu){B.menu.remove();B.menu=null;}}
function autoBuild(){const order=['turm','wall','mine','turm','mine','totem','kas'];
  for(const k of order){const b=B.blds.find(x=>!x.k&&x.t===k);if(b&&B.gold>=BLD[k].c){B.gold-=BLD[k].c;b.k=k;b.lv=1;initB(b);}}
  B.blds.forEach(b=>{if(b.k&&b.lv<3){const c=Math.round(BLD[b.k].c*1.5*b.lv);if(B.gold>=c&&b.k==='turm'){B.gold-=c;b.lv++;}}});
  updHud();setTimeout(()=>{if(B&&B.auto&&B.phase==='build'&&!B.over&&!$('#bOver').innerHTML)startWave();},1100);}
function faMult(k){const f=S.fa[k];if(!f)return 1;return QUAL[f.q][2]*(1+0.08*f.st)*(faOf(k)[2]===heroOf().el?1.15:1);}
function comboMult(k){return COMBOS.some(c=>(c[1]===k||c[2]===k)&&B.fs[c[1]]&&B.fs[c[2]])?1.2:1;}
function faMult(k){const f=S.fa[k];if(!f)return 1;const el=faOf(k)[2];let m=QUAL[f.q][2]*(1+0.08*f.st)*(1+faLv()*0.01);if(el===heroOf().el)m*=1.15;if(heroOf().sig===k)m*=1.3;m*=1+0.05*S.sup.filter(x=>x&&HEROES[x].el===el).length;return m;}
function comboMult(k){return COMBOS.some(c=>(c[1]===k||c[2]===k)&&B.fs[c[1]]&&B.fs[c[2]])?1.2:1;}
function faOptions(){const taken=Object.keys(B.fs);const ups=taken.filter(k=>B.fs[k]<5);const fresh=taken.length<4?Object.keys(S.fa).filter(k=>!B.fs[k]):[];
  let pool=[...ups,...fresh].sort(()=>Math.random()-.5);const pref=pool.find(k=>k===heroOf().sig)||pool.find(k=>faOf(k)[2]===heroOf().el);if(pref)pool=[pref,...pool.filter(x=>x!==pref)];
  return [...pool.map(k=>'fa:'+k),...['dmg','spd','rng','cd'].sort(()=>Math.random()-.5)].slice(0,3);}
function showFaChoice(opts){opts=opts||faOptions();B.opts=opts;const used=S.rerolls[S.ch]||0;
  const html=opts.map(u=>{if(u.startsWith('fa:')){const k=u.slice(3),fd=faOf(k),f=S.fa[k],lv=B.fs[k]||0;const tag=heroOf().sig===k?' · <span style="color:var(--gold)">Signatur</span>':fd[2]===heroOf().el?' · Element +15 %':'';return `<button class="up" data-u="${u}" style="box-shadow:inset 0 0 0 2px ${QUAL[f.q][1]}"><span class="g">${fd[3]}</span><span><b>${fd[1]} ${lv?'Stufe '+lv+' → '+(lv+1):'(neu)'}</b><small>${fd[5]} · ${fd[4]} · <span style="color:${QUAL[f.q][1]}">${QUAL[f.q][0]} ${'★'.repeat(f.st)}</span>${tag}</small></span></button>`;}
    const g=UPS0.find(x=>x[0]===u);return `<button class="up" data-u="${u}"><span class="g">${g[1]}</span><span><b>${g[2]}</b><small>${g[3]}</small></span></button>`;}).join('');
  $('#bOver').innerHTML=`<div class="over"><div class="ocard"><span class="tag" style="align-self:center">Level-up! · Fähigkeiten ${Object.keys(B.fs).length}/4</span><h3>Wähle eine Fähigkeit</h3><div class="ups">${html}</div>
   <div class="rr"><button class="btn small blue" id="reroll" ${used>=3?'disabled':''}>\ud83d\udd04 Neu würfeln ${S.adFree?'':'\ud83d\udcfa'}</button><span class="sm muted num">${3-used}/3 in Kapitel ${S.ch}${S.adFree?' · ohne Werbung':''}</span></div></div></div>`;
  $('#bOver').querySelectorAll('[data-u]').forEach(x=>x.onclick=()=>applyUp(x.dataset.u));
  $('#reroll').onclick=()=>{if((S.rerolls[S.ch]||0)>=3)return;S.rerolls[S.ch]=(S.rerolls[S.ch]||0)+1;
    if(S.adFree){showFaChoice(faOptions());return;}let n=3;$('#bOver').innerHTML=`<div class="over"><div class="ocard"><h3>Werbung</h3><p class="muted num" id="adc">Video läuft … ${n}</p><span class="sm muted">Mit der Werbefrei-Karte entfällt das</span></div></div>`;
    const iv=setInterval(()=>{n--;const a=document.getElementById('adc');if(a)a.textContent='Video läuft … '+n;if(n<=0){clearInterval(iv);if(B)showFaChoice(faOptions());}},600);};
  if(B.auto)setTimeout(autoPickUp,700);
}
function autoPickUp(){if(!B||!$('#bOver .up'))return;const opts=[...$('#bOver').querySelectorAll('[data-u]')].map(x=>x.dataset.u);
  const fa=opts.filter(u=>u.startsWith('fa:')).sort((a,b)=>faMult(b.slice(3))-faMult(a.slice(3)));applyUp(fa[0]||(opts.includes('dmg')?'dmg':opts[0]));}
function applyUp(u){const h=B.hero;let msg='';
  if(u.startsWith('fa:')){const k=u.slice(3),m=faMult(k);B.fs[k]=(B.fs[k]||0)+1;msg=faOf(k)[1]+' Stufe '+B.fs[k];
    if(k==='kette')h.chain++;if(k==='schild'){h.max+=Math.round(50*m);h.hp=h.max;}if(k==='puls')B.mods.tower*=1+0.3*m;}
  else{if(u==='dmg')B.mods.dmg*=1.25;if(u==='spd')h.aspd*=1.2;if(u==='rng')h.rng*=1.3;if(u==='cd')h.s1max*=.75;msg=UPS0.find(x=>x[0]===u)[2];}
  $('#bOver').innerHTML='';toast(msg);updHud();}
function faUpdate(dt){const h=B.hero;if(h.dead>0)return;const A=h.atk*B.mods.dmg;
  for(const k in B.fs){const lv=B.fs[k],m=faMult(k)*comboMult(k)*(1+0.25*(lv-1));B.fsT[k]=(B.fsT[k]||0)-dt;const ready=B.fsT[k]<=0;
    if(k==='klinge'){B.enemies.forEach(e=>{if(e.hp>0&&Math.hypot(e.x-h.x,e.y-h.y)<48+e.r){e.hp-=A*0.6*m*dt;if(e.isBoss)B.dmgTotal+=A*0.6*m*dt;e.flash=.05;}});continue;}
    if(!ready)continue;
    if(k==='spatz'){const t=nearest(h.x,h.y,180);if(t){bolt(h.x-20,h.y-50,t.x,t.y,'#ffe45c',2);dmgEnemy(t,A*0.8*m,false);}B.fsT[k]=1.1;}
    if(k==='zapfen'){const t=nearest(h.x,h.y,230);if(t){B.fx.push({k:'shot',x1:h.x,y1:h.y-30,x2:t.x,y2:t.y,t:.15,col:'#bff3ff'});dmgEnemy(t,A*1.8*m,false);t.slow=comboMult(k)>1?3.5:2;}B.fsT[k]=2.4;}
    if(k==='meteor'){const al=B.enemies.filter(e=>e.hp>0);if(al.length){const t=pick(al);B.fx.push({k:'boom',x:t.x,y:t.y,r:0,R:60,t:.4,col:'#ff8a3d'});bolt(t.x+30,-10,t.x,t.y,'#ff8a3d',6);B.enemies.forEach(e=>{if(Math.hypot(e.x-t.x,e.y-t.y)<60)dmgEnemy(e,A*2.4*m,false);});}B.fsT[k]=4;}
    if(k==='hagel'){B.enemies.filter(e=>e.hp>0).sort(()=>Math.random()-.5).slice(0,4).forEach(t=>{B.fx.push({k:'boom',x:t.x,y:t.y,r:0,R:22,t:.3,col:'#c79a5b'});dmgEnemy(t,A*1.2*m,false);});B.fsT[k]=3.5;}
    if(k==='ring'){B.fx.push({k:'boom',x:h.x,y:h.y-10,r:0,R:78,t:.4,col:'#ff5a2a'});B.enemies.forEach(e=>{if(Math.hypot(e.x-h.x,e.y-h.y)<78)dmgEnemy(e,A*1.4*m,false);});B.fsT[k]=3;}
    if(k==='welle'){B.fx.push({k:'wave',y:h.y,t:.5});B.enemies.forEach(e=>{if(e.y<h.y+20&&e.y>h.y-260)dmgEnemy(e,A*1.3*m,false);});B.fsT[k]=5;}
    if(k==='pfeil'){const al=B.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-h.x,e.y-h.y)<280).sort((a,b)=>b.hp-a.hp);const t=al[0];if(t){B.fx.push({k:'shot',x1:h.x,y1:h.y-30,x2:t.x,y2:t.y,t:.18,col:'#9cf0b8'});dmgEnemy(t,A*2.4*m,Math.random()<.3);}B.fsT[k]=1.6;}
    if(k==='schild'){B.fx.push({k:'boom',x:h.x,y:h.y-10,r:0,R:80,t:.35,col:'#aeeaff'});B.enemies.forEach(e=>{if(Math.hypot(e.x-h.x,e.y-h.y)<80){e.slow=1.5;dmgEnemy(e,A*0.4*m,false);}});B.fsT[k]=5;}
    if(k==='puls'){const t=B.enemies.filter(e=>e.hp>0).sort((a,b)=>b.hp-a.hp)[0];if(t){B.fx.push({k:'boom',x:t.x,y:t.y,r:0,R:26,t:.3,col:'#c79a5b'});dmgEnemy(t,A*1.6*m,false);}B.fsT[k]=3;}
    if(k==='strahl'){B.fx.push({k:'beam',x:h.x,y:h.y-30,t:.25});B.enemies.forEach(e=>{if(Math.abs(e.x-h.x)<24+e.r&&e.y<h.y)dmgEnemy(e,A*2*m,false);});B.fsT[k]=4;}
  }
}

function loop(now){
  if(!B)return;let dt=Math.min(.05,(now-last)/1000);last=now;dt*=B.speed;
  if(!B.over&&!$('#bOver').innerHTML)update(dt);else B.t+=dt*0.3;
  draw();raf=requestAnimationFrame(loop);
}
function update(dt){
  if(B.mode==='boss'){updateBoss(dt);return;}
  B.t+=dt;const h=B.hero;
  if(B.phase==='fight'){
    B.spawnT-=dt;if(B.spawnQ.length&&B.spawnT<=0){spawn(B.spawnQ.shift());B.spawnT=.75;}
    // Held
    if(h.dead>0){h.dead-=dt;if(h.dead<=0){h.hp=h.max;toast('Held wieder bereit, volle HP');}}
    {
      let mx=0,my=0;
      if(joy){const dx=joy.x-joy.sx,dy=joy.y-joy.sy,l=Math.hypot(dx,dy);if(l>4){mx=dx/Math.max(l,30);my=dy/Math.max(l,30);}}
      if(keys.a||keys.arrowleft)mx=-1;if(keys.d||keys.arrowright)mx=1;if(keys.w||keys.arrowup)my=-1;if(keys.s||keys.arrowdown)my=1;
      if(B.auto&&!joy&&!mx&&!my){const t=nearest(h.x,h.y,999);if(t){const d=Math.hypot(t.x-h.x,t.y-h.y);if(d>h.rng*.8){mx=(t.x-h.x)/d;my=(t.y-h.y)/d;}}
        else{const d=Math.hypot(180-h.x,470-h.y);if(d>8){mx=(180-h.x)/d*.6;my=(470-h.y)/d*.6;}}
        if(h.s1<=0&&nearest(h.x,h.y,200))castOne();if(h.ult>=100&&B.enemies.length>=4)castUlt();}
      const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l;}h.walk=l>.1;if(mx)h.face=mx<0?-1:1;
      h.slowT=Math.max(0,(h.slowT||0)-dt);const hs=(h.dead>0?60:120)*(h.slowT>0?.6:1);h.x=clamp(h.x+mx*hs*dt,20,WW-20);h.y=clamp(h.y+my*hs*dt,40,WH-40);
      h.cd-=dt;if(h.cd<=0&&h.dead<=0){if(heroAttack())h.cd=1/h.aspd;else h.cd=.1;}
      faUpdate(dt);
      h.s1=Math.max(0,h.s1-dt);h.cast=Math.max(0,h.cast-dt);h.hitT=Math.max(0,h.hitT-dt);
    }
    // Gegner: zuerst Wall, dann Türme, dann Lager
    const towers=B.blds.filter(b=>b.k==='turm'&&b.hp>0),wallB=B.blds.find(b=>b.k==='wall'&&b.hp>0);
    for(const e of B.enemies){if(e.hp<=0)continue;e.flash=Math.max(0,e.flash-dt);e.atkT-=dt;
      const sl=(e.slow>0?.55:1)*(S.sup.includes('pinguin')?.95:1);e.slow=(e.slow||0)-dt;
      if(e.mech)bossMech(e,dt,h,towers);
      const nearHero=h.dead<=0&&Math.hypot(h.x-e.x,h.y-e.y)<18+e.r;
      let tw=null;towers.forEach(b=>{if(b.hp>0&&(!tw||Math.hypot(b.x-e.x,b.y-e.y)<Math.hypot(tw.x-e.x,tw.y-e.y)))tw=b;});
      const move=(tx,ty)=>{const d=Math.hypot(tx-e.x,ty-e.y)||1;e.x+=(tx-e.x)/d*e.spd*dt*sl;e.y+=(ty-e.y)/d*e.spd*dt*sl;};
      if(nearHero){if(e.atkT<=0){h.hp-=e.dmg;h.hitT=.15;e.atkT=1;if(e.trait==='chill')h.slowT=1.5;if(h.hp<=0){h.hp=0;h.dead=4;toast('Held erschöpft · 4 s kein Angriff');}}}
      else if(wallB&&e.trait!=='fly'&&!e.jumped){if(e.y+e.r>=wallB.y-16){if(e.atkT<=0){wallB.hp-=e.dmg;e.atkT=1;if(wallB.hp<=0){wallB.k=null;wallB.lv=0;toast('Der Wall ist gefallen!');}}}else move(e.x,wallB.y);}
      else if(tw){if(Math.hypot(tw.x-e.x,tw.y-e.y)<24+e.r){if(e.atkT<=0){tw.hp-=e.dmg;e.atkT=1;if(tw.hp<=0){tw.k=null;tw.lv=0;toast('Ein Turm wurde zerstört!');}}}else move(tw.x,tw.y);}
      else{const tx=180,ty=WH-20;move(tx,ty);const d=Math.hypot(tx-e.x,ty-e.y);
        if(d<24){e.hp=0;e.leaked=1;B.base-=e.type==='b'?50:e.type==='e'?20:8;if(B.base<=0){B.base=0;endBattle(false);}}}
    }
    // Gefahrenzonen der Bosse
    B.haz=(B.haz||[]).filter(z=>{z.t-=dt;if(z.k==='mark'&&z.t<=0){if(Math.hypot(h.x-z.x,h.y-z.y)<z.r)hurtH(z.dmg);B.blds.forEach(b=>{if(b.k&&b.hp>0&&Math.hypot(b.x-z.x,b.y-z.y)<z.r)b.hp-=z.dmg;});bolt(z.x,-10,z.x,z.y,'#ffe45c',5);return false;}if(z.k==='lava'&&Math.hypot(h.x-z.x,h.y-z.y)<z.r)hurtH(z.dps*dt);return z.t>0;});
    // Gebäude
    for(const b of B.blds){if(!b.k)continue;if(b.frozen>0){b.frozen-=dt;continue;}b.cd-=dt;
      if(b.k==='turm'&&b.cd<=0){const t=nearest(b.x,b.y,135);if(t){b.cd=.8;const d=14*b.lv*B.mods.tower*totemBoost(b.x,b.y);B.fx.push({k:'shot',x1:b.x,y1:b.y-22,x2:t.x,y2:t.y,t:.12});dmgEnemy(t,d,false);}}
      if(b.k==='kas'&&b.cd<=0){b.cd=5;if(B.minis.filter(m=>m.hp>0).length<2+b.lv)B.minis.push({x:b.x,y:b.y,hp:30*b.lv,cd:0});}}
    for(const m of B.minis){if(m.hp<=0)continue;const t=nearest(m.x,m.y,400);if(!t)continue;const d=Math.hypot(t.x-m.x,t.y-m.y);if(d>t.r+6){m.x+=(t.x-m.x)/d*70*dt;m.y+=(t.y-m.y)/d*70*dt;}else{m.cd-=dt;if(m.cd<=0){m.cd=.6;dmgEnemy(t,6,false);m.hp-=t.dmg*.3;}}}
    // Aufräumen
    for(const e of B.enemies)if(e.hp<=0&&!e.dead){e.dead=1;if(!e.leaked&&e.trait==='explode'){B.fx.push({k:'boom',x:e.x,y:e.y,r:0,R:45,t:.4,col:'#ff8a3d'});if(Math.hypot(h.x-e.x,h.y-e.y)<45)hurtH(e.dmg*1.5);}if(!e.leaked){B.gold+=e.gold;B.xp+=e.type==='b'?0:e.type==='e'?25:6;B.fx.push({k:'pop',x:e.x,y:e.y,t:.35,r:e.r});}}
    B.enemies=B.enemies.filter(e=>!e.dead);updHud();
    if(B.xp>=B.xpNeed&&!B.over&&!$('#bOver').innerHTML){B.xp-=B.xpNeed;B.xpNeed=Math.round(B.xpNeed*1.3);showFaChoice();}
    if(!B.spawnQ.length&&!B.enemies.length&&!B.over){
      if(B.wave>=5)endBattle(true);
      else{B.gold+=B.blds.filter(b=>b.k==='mine').reduce((a,b)=>a+20*b.lv,0);B.minis=[];setPhase('build');}
    }
  }
  B.fx.forEach(f=>f.t-=dt);B.fx=B.fx.filter(f=>f.t>0);B.fl.forEach(f=>{f.t-=dt;f.y-=28*dt;});B.fl=B.fl.filter(f=>f.t>0);
  // Fähigkeitstasten
  $('#pcd1').style.transform='scaleY('+(B.hero.s1/B.hero.s1max)+')';$('#pcdU').style.transform='scaleY('+(1-B.hero.ult/100)+')';$('#sUlt').classList.toggle('ready',B.hero.ult>=100);
}
function draw(){
  const v=view(),c=cx;c.setTransform(1,0,0,1,0,0);c.fillStyle='#0a0e28';c.fillRect(0,0,cv.width,cv.height);
  c.setTransform(v.sc,0,0,v.sc,v.ox,v.oy);
  // Boden
  jungleBgWorld(c);
  if(B.mode==='boss')drawBossLayer(c);
  // Lager
  if(B.mode!=='boss'){c.fillStyle='#7a5530';rr(c,140,WH-44,80,36,8);c.fill();c.fillStyle='#a8743d';c.beginPath();c.moveTo(132,WH-44);c.lineTo(180,WH-70);c.lineTo(228,WH-44);c.fill();
  c.fillStyle='#ffe9b3';c.font='bold 11px Nunito';c.textAlign='center';c.fillText('Lager',180,WH-20);}
  // Bauplätze
  B.blds.forEach(b=>{
    if(!b.k){if(B.phase==='build'){c.strokeStyle='rgba(255,233,160,'+(.55+Math.sin(B.t*4)*.25)+')';c.setLineDash([5,4]);c.lineWidth=2;c.beginPath();c.arc(b.x,b.y,20,0,7);c.stroke();c.setLineDash([]);c.globalAlpha=.75;c.font='17px sans-serif';c.textAlign='center';GameIcons.draw(c,BLD[b.t].g,b.x,b.y,18);c.globalAlpha=1;}
      else{c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.ellipse(b.x,b.y+6,18,7,0,0,7);c.fill();}return;}
    drawBld(c,b);
  });
  if(B.phase==='build')B.blds.forEach(b=>{if(b.k==='totem'){c.strokeStyle='rgba(255,201,58,.35)';c.lineWidth=1.5;c.beginPath();c.arc(b.x,b.y,110,0,7);c.stroke();}if(b.k==='turm'){c.strokeStyle='rgba(76,194,255,.25)';c.beginPath();c.arc(b.x,b.y,135,0,7);c.stroke();}});
  (B.haz||[]).forEach(z=>{if(z.k==='mark'){const k=1-z.t/z.T;c.fillStyle='rgba(255,60,60,'+(.15+k*.35)+')';c.beginPath();c.arc(z.x,z.y,z.r*k,0,7);c.fill();c.strokeStyle='rgba(255,80,80,.9)';c.lineWidth=2;c.setLineDash([6,4]);c.beginPath();c.arc(z.x,z.y,z.r,0,7);c.stroke();c.setLineDash([]);}if(z.k==='lava'){c.fillStyle='rgba(255,110,30,'+Math.min(.7,z.t/6+.25)+')';c.beginPath();c.ellipse(z.x,z.y,z.r,z.r*.6,0,0,7);c.fill();c.fillStyle='rgba(255,220,120,.6)';c.beginPath();c.ellipse(z.x-6,z.y-3,z.r*.35,z.r*.2,0,0,7);c.fill();}});
  B.blds.forEach(b=>{if(b.frozen>0){c.fillStyle='rgba(174,234,255,.55)';rr(c,b.x-18,b.y-40,36,52,8);c.fill();c.font='14px sans-serif';c.textAlign='center';GameIcons.draw(c,'ice',b.x,b.y-48,17);}});
  // Minis
  B.minis.forEach(m=>{if(m.hp>0)drawHero(c,S.main,m.x,m.y,9,B.t,{walk:true,noWeapon:true});});
  // Gegner + Held nach y sortiert
  const ents=[...B.enemies.map(e=>({y:e.y,f:()=>{if(e.hidden>0)c.globalAlpha=.25;drawBug(c,e,B.t);c.globalAlpha=1;if(e.shield>0){c.strokeStyle='rgba(200,170,120,.9)';c.lineWidth=4;c.beginPath();c.arc(e.x,e.y,e.r+10,0,7);c.stroke();}if(e.bn){c.fillStyle='#ffd0d0';c.font='bold 11px Nunito';c.textAlign='center';c.strokeStyle='rgba(0,0,0,.7)';c.lineWidth=3;c.strokeText(e.bn,e.x,e.y-e.r-14);c.fillText(e.bn,e.x,e.y-e.r-14);}}})),{y:B.hero.y,f:()=>{const h=B.hero;if(h.dead>0){c.globalAlpha=.55;}drawExtras(c,h.x,h.y-14,22,B.t);drawHero(c,S.main,h.x,h.y-14,22,B.t,{walk:h.walk,flip:h.face<0,cast:-h.cast*2,hit:h.hitT>0});drawComps(c,{x:h.x,y:h.y+6},B.t);if(h.dead>0){c.globalAlpha=1;c.font='16px sans-serif';c.textAlign='center';c.fillText('\ud83d\udcab '+Math.ceil(h.dead),h.x,h.y-66);}if(B.fs.klinge&&h.dead<=0){for(let i=0;i<2;i++){const a=B.t*6+i*Math.PI;c.save();c.translate(h.x+Math.cos(a)*42,h.y-12+Math.sin(a)*42);c.rotate(a*2);c.fillStyle='#dfe7ee';c.beginPath();c.moveTo(-9,0);c.lineTo(0,-4);c.lineTo(9,0);c.lineTo(0,4);c.fill();c.restore();}}c.globalAlpha=1;
    const w=40;c.fillStyle='rgba(0,0,0,.6)';c.fillRect(h.x-w/2,h.y-62,w,5);c.fillStyle='#62d36b';c.fillRect(h.x-w/2,h.y-62,w*Math.max(0,h.hp/h.max),5);}}].sort((a,b)=>a.y-b.y);
  ents.forEach(o=>o.f());
  // Effekte
  B.fx.forEach(f=>{
    if(f.k==='bolt'){c.save();c.shadowColor=f.col;c.shadowBlur=12;c.strokeStyle=f.col;c.lineWidth=f.w*(f.t/.14+.3);c.lineJoin='round';c.beginPath();f.pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();c.strokeStyle='#fff';c.lineWidth=1;c.stroke();c.restore();}
    if(f.k==='wave'){const k2=1-f.t/.5,y=f.y-k2*260;c.fillStyle='rgba(92,200,255,'+(.55*(1-k2)+.15)+')';c.fillRect(0,y-12,WW,24);c.fillStyle='rgba(255,255,255,.5)';c.fillRect(0,y-12,WW,4);}
    if(f.k==='duo'){const a=Math.min(1,f.t*2);c.globalAlpha=a;c.fillStyle='rgba(0,0,0,.45)';c.fillRect(0,210,WW,140);drawHero(c,f.a,110,300,40,B.t,{});drawHero(c,f.b,250,300,40,B.t,{flip:true});c.fillStyle='#ffc93a';c.font='bold 22px Lilita One, sans-serif';c.textAlign='center';c.fillText(f.n,180,238);c.globalAlpha=1;}
    if(f.k==='beam'){c.fillStyle='rgba(92,200,255,'+Math.min(.8,f.t*3)+')';c.fillRect(f.x-10,0,20,f.y);c.fillStyle='rgba(255,255,255,'+Math.min(.8,f.t*3)+')';c.fillRect(f.x-3,0,6,f.y);}
    if(f.k==='shot'){c.strokeStyle=f.col||'#bfe8ff';c.lineWidth=3;c.beginPath();c.moveTo(f.x1,f.y1);c.lineTo(f.x2,f.y2);c.stroke();}
    if(f.k==='boom'){const k=1-f.t/.4;c.strokeStyle=f.col;c.globalAlpha=1-k;c.lineWidth=6;c.beginPath();c.arc(f.x,f.y,f.R*k+6,0,7);c.stroke();c.globalAlpha=1;}
    if(f.k==='pop'){const k=1-f.t/.35;c.fillStyle='rgba(255,255,255,'+(1-k)+')';for(let i=0;i<6;i++){const a=i/6*6.28;circ(c,f.x+Math.cos(a)*f.r*1.6*k,f.y+Math.sin(a)*f.r*1.6*k,3);}}
  });
  B.fl.forEach(f=>{c.globalAlpha=Math.min(1,f.t*2);c.fillStyle=f.c;c.strokeStyle='rgba(0,0,0,.7)';c.lineWidth=3;c.font=(f.big?'bold 16px':'bold 11px')+' Nunito';GameIcons.drawText(c,f.s,f.x,f.y,true);c.globalAlpha=1;});
  // Joystick
  if(joy){c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.arc(joy.sx,joy.sy,34,0,7);c.fill();const dx=joy.x-joy.sx,dy=joy.y-joy.sy,l=Math.min(30,Math.hypot(dx,dy))/(Math.hypot(dx,dy)||1);c.fillStyle='rgba(255,255,255,.4)';circ(c,joy.sx+dx*l,joy.sy+dy*l,15);}
  B.fx.forEach(f=>{if(f.k==='flash'){c.setTransform(1,0,0,1,0,0);c.fillStyle=f.col;c.globalAlpha=f.t*1.2;c.fillRect(0,0,cv.width,cv.height);c.globalAlpha=1;}});
}
const AREA={blitz:['#2b6d43','#3b8a4b','rgba(201,168,106,.38)','bush'],feuer:['#4a2a22','#6b3423','rgba(255,120,40,.35)','rock'],wasser:['#2a7a86','#e0cf98','rgba(255,240,200,.55)','palm'],erde:['#a8673a','#c98a4f','rgba(110,70,40,.35)','rock'],eis:['#cfe6f2','#eaf6fb','rgba(150,200,230,.45)','ice'],wind:['#6cae7a','#a6d8a0','rgba(255,255,255,.35)','bush'],licht:['#e9dfb8','#fff6d8','rgba(255,220,120,.4)','bush'],schatten:['#2a2238','#3c3150','rgba(140,110,200,.35)','rock']};
const AREA_EN={blitz:['Dschungelkäfer','#3f7f3a','#9ee38a',null],feuer:['Glutschnecke','#8a3a1a','#ffb070','explode'],wasser:['Panzerkrebs','#2a6a8a','#8fd8ff','armor'],erde:['Felsskorpion','#7a5a3a','#e0b080','armor'],eis:['Frostkäfer','#5a8aa8','#e0f6ff','chill'],wind:['Sturmwespe','#8a8a2a','#fff27a','fly'],licht:['Lichtmotte','#a89a5a','#fff6c8','fly'],schatten:['Schattenspinne','#3a2a5a','#b090ff','chill']};
const TRAIT_TXT={explode:'explodieren beim Tod',armor:'Panzer: 30 % weniger Schaden',chill:'verlangsamen deinen Helden',fly:'fliegen über den Wall'};
const BOSSES={blitz:['Donnerkong','mark','Springt auf dich und schickt dir Blitze hinterher. Bleib in Bewegung!'],feuer:['Magma-Echse','lava','Feueratem im Kegel und Lavapfützen, die lange liegen bleiben.'],wasser:['Flutkrake','heal','Flutwellen spülen dich weg, der Strudel zieht dich an.'],erde:['Felsbrecher','shield','Erdspalten halten dich fest. Bei Steinhaut den Erdbeben-Ringen ausweichen!'],eis:['Frostkönigin','freeze','Stürmt in gerader Linie los. Lock ihn gegen den Rand, dann ist er benommen!'],wind:['Sturmgreif','jump','Taucht unter dir auf. Sandteufel verfolgen dich.'],licht:['Sonnenhirsch','heal','Ein Sonnenstrahl schwenkt über das Feld. Er steht einmal aus der Asche wieder auf!'],schatten:['Nachtmahr','hide','Beißt mehrmals nach. Lock sie weg von den Schattenpfützen, sonst heilt sie sich.']};
/* Angriffe je Boss für die Gegner-Übersicht: [Name, Beschreibung] · letzter Eintrag = was ab 2/3 und 1/3 Leben dazukommt */
const BOSS_MOVES={blitz:[['Sprungschlag','Springt auf deine Position. Raus aus dem Kreis!'],['Blitzkette','Mehrere Blitze folgen dir nacheinander. Bleib in Bewegung.'],['Raserei','Später: Nachbeben-Ring nach dem Sprung, dann ruft er Verstärkung.']],
 feuer:[['Feueratem','Feuer im Kegel, der Boden brennt danach kurz weiter.'],['Lavabrocken','Brocken schlagen ein, die Lavapfützen bleiben lange liegen.'],['Glutpanzer','Später: atmet zwei- und dreimal hintereinander Feuer.']],
 wasser:[['Flutwelle','Breiter Streifen, der dich wegspült. Zur Seite!'],['Strudel','Zieht dich zur Mitte und platzt am Ende.'],['Gezeitenruf','Später: zwei Seitenwellen nach der Flutwelle, dann zwei Strudel.']],
 erde:[['Erdspalte','Schmaler Riss im Boden, hält dich kurz fest.'],['Felsregen','Brocken fallen dorthin, wo du stehst.'],['Steinhaut','Später: 5 Sekunden kaum Schaden, dazu drei Erdbeben-Ringe.']],
 eis:[['Sturmlauf','Rennt in gerader Linie. Prallt er gegen Rand oder Wall, ist er benommen und nimmt mehr Schaden.'],['Eiszapfen','Fächer aus Eiszapfen. Stell dich in die Lücken, Treffer machen langsam.'],['Frostnova','Später: stürmt zweimal hintereinander.']],
 wind:[['Auftauchen','Taucht unter dir auf. Raus aus dem Kreis!'],['Sandspucke','Sand im Kegel, macht dich langsam.'],['Sandteufel','Wirbel verfolgen dich und schleudern dich weg. Später taucht er schneller ab und auf.']],
 licht:[['Sonnenstrahl','Ein Strahl schwenkt über das Feld. Nah am Boss läufst du ihm leicht davon.'],['Federsturm','Erst ist nur die Mitte sicher, gleich danach nur noch außen.'],['Wiedergeburt','Steht einmal aus der Asche wieder auf. Raus aus dem Feuerkreis!']],
 schatten:[['Mehrfachbiss','Beißt drei- bis fünfmal und zielt jedes Mal neu.'],['Schattenpfützen','Bleiben liegen. Steht die Hydra darin, heilt sie sich.'],['Neuer Kopf','Später: wächst ein Kopf nach · Heilung und ein Biss mehr.']]};
function hurtH(n){const h=B.hero;if(h.dead>0)return;h.hp-=n;h.hitT=.15;if(h.hp<=0){h.hp=0;h.dead=4;toast('Held erschöpft · 4 s kein Angriff');}}
function bossMech(e,dt,h,towers){const k=e.mech;e.mT-=dt;e.shield=Math.max(0,(e.shield||0)-dt);e.hidden=Math.max(0,(e.hidden||0)-dt);if(e.mT>0)return;const fast=e.chapterBoss?.7:1;
  if(k==='mark'){e.mT=4*fast;[[h.x,h.y],...towers.slice(0,2).map(b=>[b.x,b.y])].forEach(p=>B.haz.push({k:'mark',x:p[0],y:p[1],r:38,t:1.3,T:1.3,dmg:e.dmg*1.6}));}
  if(k==='lava'){e.mT=2.2*fast;B.haz.push({k:'lava',x:e.x,y:e.y,r:30,t:6,dps:e.dmg*.9});}
  if(k==='heal'){e.mT=7*fast;B.enemies.forEach(o=>{if(o.hp>0)o.hp=Math.min(o.max,o.hp+o.max*.15);});h.y=Math.min(WH-40,h.y+70);B.fx.push({k:'wave',y:h.y+40,t:.5});toast(BOSSES[areaEl()][0]+' heilt alle Gegner!');}
  if(k==='shield'){e.mT=10*fast;e.shield=4;}
  if(k==='freeze'){e.mT=6*fast;const t=towers[Math.floor(Math.random()*towers.length)];if(t){t.frozen=4;B.fx.push({k:'boom',x:t.x,y:t.y,r:0,R:40,t:.4,col:'#aeeaff'});}h.slowT=2;}
  if(k==='jump'){e.mT=8*fast;const t=towers[Math.floor(Math.random()*towers.length)];if(t){B.fx.push({k:'boom',x:e.x,y:e.y,r:0,R:40,t:.4,col:'#9cf0b8'});e.x=t.x;e.y=t.y-20;e.jumped=1;}}
  if(k==='hide'){e.mT=8*fast;e.hidden=2;}}
function areaEl(){return B&&B.mode==='boss'?wbToday():chName(S.ch)[2];}
function deco(c,kind,x,y,r,i){if(kind==='bush')return bush(c,x,y,r,i);
  if(kind==='rock'){c.fillStyle='#3a2a24';c.beginPath();c.ellipse(x,y,r,r*.7,0,0,7);c.fill();c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.ellipse(x-r*.3,y-r*.25,r*.4,r*.25,0,0,7);c.fill();}
  if(kind==='ice'){c.fillStyle='#bfe3f5';c.beginPath();c.moveTo(x-r,y+r*.5);c.lineTo(x-r*.2,y-r);c.lineTo(x+r*.3,y-r*.3);c.lineTo(x+r,y+r*.5);c.fill();c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.moveTo(x-r*.2,y-r);c.lineTo(x,y);c.lineTo(x-r*.5,y+r*.3);c.fill();}
  if(kind==='palm'){c.strokeStyle='#7a5530';c.lineWidth=r*.18;c.beginPath();c.moveTo(x,y+r);c.quadraticCurveTo(x+r*.2,y,x,y-r*.4);c.stroke();c.fillStyle='#2f9a55';for(let a=0;a<5;a++){c.beginPath();c.ellipse(x+Math.cos(a*1.26)*r*.5,y-r*.4+Math.sin(a*1.26)*r*.25,r*.55,r*.16,a*1.26,0,7);c.fill();}}}
function jungleBgWorld(c){const A=AREA[areaEl()]||AREA.blitz;
  const g=c.createLinearGradient(0,0,0,WH);g.addColorStop(0,A[0]);g.addColorStop(1,A[1]);c.fillStyle=g;c.fillRect(0,0,WW,WH);
  c.fillStyle=A[2];c.beginPath();c.moveTo(110,0);c.bezierCurveTo(90,200,270,300,150,WH);c.lineTo(210,WH);c.bezierCurveTo(330,300,150,200,250,0);c.fill();
  c.fillStyle='rgba(255,255,255,.05)';for(let i=0;i<50;i++){circ(c,(i*73)%WW,(i*131)%WH,2+(i%3));}
  [[18,60],[342,90],[14,250],[346,260],[20,520],[340,520],[30,400],[330,410]].forEach((p,i)=>deco(c,A[3],p[0],p[1],26,i));
}
function jungleBgWorldOld(c){
  const g=c.createLinearGradient(0,0,0,WH);g.addColorStop(0,'#2b6d43');g.addColorStop(1,'#3b8a4b');c.fillStyle=g;c.fillRect(0,0,WW,WH);
  c.fillStyle='rgba(201,168,106,.38)';c.beginPath();c.moveTo(110,0);c.bezierCurveTo(90,200,270,300,150,WH);c.lineTo(210,WH);c.bezierCurveTo(330,300,150,200,250,0);c.fill();
  c.fillStyle='rgba(255,255,255,.05)';for(let i=0;i<50;i++){circ(c,(i*73)%WW,(i*131)%WH,2+(i%3));}
  [[18,60],[342,90],[14,250],[346,260],[20,520],[340,520],[30,400],[330,410]].forEach((p,i)=>bush(c,p[0],p[1],26,i));
}
function drawBld(c,b){
  c.save();c.translate(b.x,b.y);c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(0,10,20,7,0,0,7);c.fill();
  const k=b.k;
  if(k==='turm'){c.fillStyle='#8a8f9a';rr(c,-12,-26,24,36,4);c.fill();c.fillStyle='#6a707c';rr(c,-15,-34,30,10,3);c.fill();const gl=c.createRadialGradient(0,-40,1,0,-40,10);gl.addColorStop(0,'#fff');gl.addColorStop(.4,'#4cc2ff');gl.addColorStop(1,'rgba(76,194,255,0)');c.fillStyle=gl;circ(c,0,-40,10+Math.sin(B.t*6));if(b.max){c.fillStyle='rgba(0,0,0,.6)';c.fillRect(-16,14,32,4);c.fillStyle='#62d36b';c.fillRect(-16,14,32*b.hp/b.max,4);}}
  if(k==='mine'){c.fillStyle='#6b4a2b';c.beginPath();c.arc(0,4,18,Math.PI,0);c.fill();c.fillStyle='#1d140b';c.beginPath();c.arc(0,6,10,Math.PI,0);c.fill();c.fillStyle='#ffc93a';circ(c,-10,8,3.5);circ(c,8,9,3);circ(c,0,10,3.5);}
  if(k==='wall'){for(let x=-168;x<=168;x+=12){c.fillStyle=x%24?'#9b7a55':'#8a6a48';rr(c,x-5,-18,11,26,3);c.fill();c.fillStyle='#b8946a';c.beginPath();c.moveTo(x-5,-18);c.lineTo(x+.5,-25);c.lineTo(x+6,-18);c.fill();}c.fillStyle='#6b4a2b';c.fillRect(-170,-6,340,5);
    if(b.max){c.fillStyle='rgba(0,0,0,.6)';c.fillRect(-40,-36,80,5);c.fillStyle='#ffc93a';c.fillRect(-40,-36,80*b.hp/b.max,5);}}
  if(k==='kas'){c.fillStyle='#7a5530';rr(c,-16,-12,32,22,3);c.fill();c.fillStyle='#c98e3a';c.beginPath();c.moveTo(-20,-12);c.lineTo(0,-28);c.lineTo(20,-12);c.fill();c.fillStyle='#2a1a10';rr(c,-5,-2,10,12,2);c.fill();}
  if(k==='totem'){c.fillStyle='#7d6a52';rr(c,-9,-34,18,44,4);c.fill();c.fillStyle='#ffc93a';circ(c,-4,-24,2.5);circ(c,4,-24,2.5);c.fillRect(-5,-14,10,3);c.strokeStyle='rgba(255,201,58,'+(.4+Math.sin(B.t*4)*.3)+')';c.lineWidth=2;c.beginPath();c.arc(0,-24,14,0,7);c.stroke();}
  c.fillStyle='#ffc93a';c.font='bold 9px Nunito';c.textAlign='center';c.fillText('★'.repeat(b.lv),0,22);
  c.restore();
}
/* ================= PAY-EVENT ================= */
const EV_MS=[[10,'\ud83d\udc8e','200 Diamanten'],[20,'\ud83c\udf9f\ufe0f','5 Helden-Tickets'],[30,'\ud83e\udde9','Gorilla-Fragmente ×20'],[50,'\ud83d\udca0','Juwelen-Truhe'],[70,'\ud83d\uddbc\ufe0f','Rahmen „Donnerkrone“'],[90,'\ud83e\udebd','Flügel „Gewitterschwingen“']];
const EV_PITY=80;
const EV_SHOP=[['\ud83e\udd8d','Gorilla-Fragmente ×10',120,5],['\ud83e\udebd','Rückenschmuck „Gewitterschwingen“',600,1],['\ud83d\uddbc\ufe0f','Rahmen „Donnerkrone“',300,1],['\ud83d\udc8e','Juwel Topas Stufe 3',150,3],['\ud83c\udf9f\ufe0f','Fähigkeiten-Tickets ×5',80,10],['\ud83d\udd29','Schmiedesteine ×20',60,10]];
const EV_POOL=[['\ud83c\udf9f\ufe0f','Helden-Ticket','#4aa8ff',.18,()=>S.ticketsH++],['\ud83d\udc1d','Begleiter-Ticket','#4aa8ff',.14,()=>S.ticketsB++],['\ud83d\udcdc','Fähigkeiten-Ticket ×2','#4aa8ff',.16,()=>S.faT+=2],['\ud83d\udc8e','50 Diamanten','#4aa8ff',.12,()=>S.dia+=50],['\ud83d\udd29','Schmiedesteine ×5','#5ccf6c',.14,()=>S.stones+=5],['\ud83e\udde9','Gorilla-Fragmente ×3','#b47dff',.12,()=>{}],['\ud83d\udca0','Juwel Rubin','#b47dff',.08,()=>S.gems.Rubin++],['\ud83c\udf29\ufe0f','Sturmmünzen ×20','#ff9d3a',.06,()=>S.ev.coins+=20]];
function pickWahl(n){modal('\ud83d\udc51 Wahlheld',`<p class="sm muted" style="margin-top:0">160 Züge in diesem Event: such dir einen mythischen Helden aus allen bisherigen Heldenevents aus.</p><div class="heroes">${HERO_MYTH.map(k=>`<button class="hcard" data-w="${k}" style="--rc:#ff5a5a"><canvas width="128" height="128"></canvas><span>${HEROES[k].n}</span><span class="stars">${ELEM[HEROES[k].el].g} ${S.owned[k]?'+40 \ud83e\udde9':'neu'}</span></button>`).join('')}</div>`,b=>{b.querySelectorAll('[data-w]').forEach(x=>{portrait(x.querySelector('canvas'),x.dataset.w);x.onclick=()=>{const k=x.dataset.w;heroGive(k,40);closeModal();toast('Wahlheld: '+HEROES[k].n+'!');feedDrop('hat sich im Heldenevent den mythischen '+HEROES[k].n+' als Wahlheld geholt! Geschenk für den Server');if(n>1)pickWahl(n-1);else renderEvent();};});});}
const PE_PITY=100,PE_MS=[[10,'\ud83d\udc8e','200 Diamanten'],[20,'\ud83d\udd29','Schmiedesteine ×30'],[40,'\u2728','Essenz ×60'],[60,'\ud83d\udca0','Juwelen-Truhe'],[80,'\ud83d\uddbc\ufe0f','Rahmen „Schmiedemeister“']];
const PE_SHOP=[['\ud83d\udd28','Donnerhammer-Splitter ×10',150,5],['\ud83c\udf20','Mythischer Begleiter „Sternenfunke“',900,1],['\ud83d\udc09','Reittier-Essenz ×30',120,3],['\ud83e\udebd','Epische Flügel „Funkenschwingen“',500,1],['\ud83d\uddbc\ufe0f','Rahmen „Funkenschmied“',300,1],['\ud83d\udca0','Juwel Topas Stufe 3',150,3],['\ud83d\udd29','Schmiedesteine ×20',60,10]];
const PE_POOL=[['\ud83d\udd29','Schmiedesteine ×5','#5ccf6c',.24,()=>S.stones+=5],['\u2728','Essenz ×10','#4aa8ff',.18,()=>S.essenz+=10],['\ud83d\udc8e','50 Diamanten','#4aa8ff',.14,()=>S.dia+=50],['\ud83d\udcdc','Fähigkeiten-Ticket ×2','#4aa8ff',.14,()=>S.faT+=2],['\ud83d\udd28','Donnerhammer-Splitter ×2','#b47dff',.14,()=>S.pev.hammerShards=(S.pev.hammerShards||0)+2],['\ud83d\udca0','Juwel Rubin','#b47dff',.08,()=>S.gems.Rubin++],['\u2734\ufe0f','Funken ×20','#ff9d3a',.08,()=>S.pev.coins+=20]];
// Den aufrufenden Dialog beim Zurückgehen wiederherstellen, auch nach einem Reiterwechsel.
function showMenuScreen(id){
  leaveToastScope();
  for(const screen of toastPhone.querySelectorAll(':scope>.screen')){
    const active=screen.id===id;screen.classList.toggle('hidden',!active);
    if(!active)delete screen.dataset.parentMenu;
  }
}
function prepareMenuScreen(el,page){
  if(el.dataset.toastPage!==page){leaveToastScope();el.dataset.toastPage=page;queueMicrotask(()=>{if(el.dataset.toastPage===page&&!el.classList.contains('hidden'))RewardModal.transition(el);});}
  // Bei einer Aktualisierung derselben Seite den reservierten Bereich wieder einsetzen.
  queueMicrotask(syncToast);
}
function fromMenu(parent,open){
  closeModal();open();
  const screen=$('#phone .screen:not(.hidden)');
  if(screen)screen.dataset.parentMenu=parent;
}
function leaveScreen(el){
  leaveToastScope();const parent=el.dataset.parentMenu;
  delete el.dataset.parentMenu;
  el.classList.add('hidden');el.style.background='';render();
  if(parent)MODALS[parent]();
}
function openPay(){showMenuScreen('eventScr');renderPay();}
function renderPay(){const E=S.pev,el=$('#eventScr');prepareMenuScreen(el,'pay:'+E.tab);const tabs=[['zieh','\ud83c\udfb0','Ziehen'],['auf','\ud83d\udccb','Aufgaben'],['shop','\ud83c\udfea','Funken-Shop'],['pak','\ud83c\udf81','Pakete']];let body='';
  if(E.tab==='zieh')body=`<div class="hero-ev thunderForge" style="background:linear-gradient(180deg,rgba(255,157,58,.2),rgba(0,0,0,.25));box-shadow:inset 0 0 0 2px #ff9d3a"><div style="font-size:72px;line-height:1.1">\ud83d\udd28\u26a1</div><b class="disp" style="font-size:22px;display:block;color:#ffd08a">Mythische Waffe „Donnerhammer“</b><span class="sm muted">+40 % ATK · Kettenblitz +2 · Blitzschaden +20 %</span>
     <div class="row sm" style="margin-top:8px"><span class="grow" style="text-align:left">Garantiert in</span><b class="num">${PE_PITY-E.pity} Zügen</b></div><div class="bar"><i style="width:${E.pity}%;background:linear-gradient(90deg,#ff9d3a,#ffe0a8)"></i></div>
     <span class="sm muted" style="display:block;margin-top:6px">Jeder Zug 0,5 % Chance auf den Hauptpreis. Der Zähler gilt nur in diesem Event. Nächstes Spezial-Event: Mythisches Reittier „Gewittervogel“.</span></div>
    <h2 class="sec" style="margin-top:10px">Meilensteine <span class="sm muted" style="font-family:var(--font-b)">· ${numDE(E.draws)} Züge</span></h2>
    <div class="track">${PE_MS.map(m=>{const done=E.claimed[m[0]],ready=!done&&E.draws>=m[0];return `<button class="ms ${done?'done':ready?'ready':''}" data-ms="${m[0]}"><span class="num" style="color:var(--gold)">${m[0]}</span><span class="g">${m[1]}</span><span class="msName">${shopAmount(m[2])}</span></button>`;}).join('')}</div>
    ${E.last?`<div class="card" style="margin-bottom:8px"><b>Erhalten:</b><div class="fres">${E.last}</div></div>`:''}
    <div class="row" style="justify-content:center;gap:8px"><button class="btn gold" data-d="1">Ziehen ×1 <span class="cost num">\ud83d\udddd\ufe0f 1</span></button><button class="btn gold" data-d="10">×10 <span class="cost num">\ud83d\udddd\ufe0f 10</span></button></div>
    <p class="sm muted" style="text-align:center">Schatzschlüssel aus Event-Aufgaben, Paketen oder für Diamanten · Tag ${E.day}/6</p><button class="btn small blue" id="buyK" style="display:block;margin:0 auto" ${(E.diaBuy||0)>=10?'disabled':''}>\ud83d\udddd\ufe0f 1 Schatzschlüssel für 150 \ud83d\udc8e · noch ${10-(E.diaBuy||0)}/10 in diesem Event</button>`;
  if(E.tab==='auf')body=`<p class="sm muted" style="margin-top:0">Tägliche Aufgaben geben ein paar Schatzschlüssel. Auch ohne Kauf erreichst du über Aufgaben Meilensteine und sammelst Funken für den Event-Shop.</p><ul class="list">${goalOrder(E.tasks,t=>t[1]>=t[2],(_,i)=>E.claimed['t'+i]).map(({row:t,i})=>{const done=t[1]>=t[2],cl=E.claimed['t'+i];return `<li class="rank" style="grid-template-columns:1fr auto"><span>${t[0]}<br><span class="sm muted num">${Math.min(t[1],t[2])}/${t[2]} · +${t[3]} \ud83d\udddd\ufe0f</span></span><button class="btn small ${cl?'':'gold'}" data-t="${i}" ${!done||cl?'disabled':''}>${cl?'✓ Abgeholt':done?'Abholen':'Offen'}</button></li>`;}).join('')}</ul>`;
  if(E.tab==='shop')body=`<div class="card row" style="margin-bottom:8px"><span style="font-size:26px">\u2734\ufe0f</span><b class="grow">Funken</b><b class="num" style="color:var(--gold)">${numDE(E.coins)}</b></div><p class="sm muted" style="margin:0 2px 8px">10 Funken pro Zug. Du kannst sie sparen.</p><ul class="list">${PE_SHOP.map((x,i)=>{if(!sparkRewards[i])return '';const left=x[3]-(E.bought[i]||0);return `<li class="rank" style="grid-template-columns:34px 1fr auto"><span style="font-size:22px">${x[0]}</span><span>${shopAmount(x[1])}<br><span class="sm muted num">noch ${left}×</span></span><button class="btn small gold" data-b="${i}" ${left<1||E.coins<x[2]?'disabled':''}>${numDE(x[2])} \u2734\ufe0f</button></li>`;}).join('')}</ul>`;
  if(E.tab==='pak')body=`<p class="sm muted" style="margin-top:0">Nur während des Events.</p>${shopList([['\ud83d\udddd\ufe0f','10 Schatzschlüssel + 100 Funken','9,99 €'],['\ud83d\udddd\ufe0f','30 Schatzschlüssel + 400 Funken','29,99 €'],['\ud83d\udddd\ufe0f','70 Schatzschlüssel + Rahmen','69,99 €']],'')}`;
  el.innerHTML=`${menuBar('Donnerschmiede','evX',`<span class="tag keyPill num" aria-label="Schatzschlüssel: ${numDE(E.tickets)}">\ud83d\udddd\ufe0f ${numDE(E.tickets)}<small>Schatzschlüssel</small></span>`)}<div class="scr-body">${body}</div><div class="scr-tabs">${tabs.map(t=>`<button data-et="${t[0]}" class="${E.tab===t[0]?'on':''}"><span class="g">${t[1]}</span>${t[2]}</button>`).join('')}</div>`;
  $('#evX').onclick=()=>{leaveScreen(el);};
  el.querySelectorAll('[data-et]').forEach(b=>b.onclick=()=>{E.tab=b.dataset.et;renderPay();});
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const n=+b.dataset.d;if(!b.isConnected||E.tickets<n){toast('Nicht genug Schatzschlüssel.');return;}const before=rewardSnapshot();E.tickets-=n;const out=[];let won=0;
    for(let i=0;i<n;i++){E.draws++;E.pity++;E.coins+=10;if(E.pity>=PE_PITY||Math.random()<.005){E.pity=0;if(S.weapon.n==='Donnerhammer'&&S.weapon.rar===5){E.hammerShards=(E.hammerShards||0)+10;out.push(['\ud83d\udd28','Donnerhammer-Splitter ×10','#b47dff']);}else{won=1;S.weapon.rar=5;S.weapon.n='Donnerhammer';out.push(['\ud83d\udd28','DONNERHAMMER!','#ff5a5a']);}continue;}
      let r=Math.random(),it=PE_POOL[0];for(const p2 of PE_POOL){if(r<p2[3]){it=p2;break;}r-=p2[3];}it[4]();out.push([it[0],it[1],it[2]]);}
    E.last=out.map(o=>`<div style="--qc:${o[2]}"><span class="g">${o[0]}</span><span>${o[1]}</span></div>`).join('');if(won)feedDrop('hat im Spezial-Event die mythische Waffe \ud83d\udd28 Donnerhammer gezogen! Geschenk für den Server');saveGame();renderPay();showRewards(before,won?'Mythischer Fund!':'Donnerschmiede',{emblem:'hammer'});});
  const bk=$('#buyK');if(bk)bk.onclick=()=>{if((E.diaBuy||0)>=10)return;if(S.dia<150){toast('Nicht genug Diamanten.');return;}S.dia-=150;E.diaBuy=(E.diaBuy||0)+1;E.tickets++;refreshTop();renderPay();};
  el.querySelectorAll('[data-ms]').forEach(b=>b.onclick=()=>{const k=+b.dataset.ms,m=PE_MS.find(x=>x[0]===k);if(!b.isConnected||!m||E.claimed[k]||E.draws<k)return;const before=rewardSnapshot();E.claimed[k]=1;E.coins+=50;({10:()=>S.dia+=200,20:()=>S.stones+=30,40:()=>S.essenz+=60,60:()=>S.bag.truheJ++,80:()=>E.forgeFrame=true}[k])();saveGame();renderPay();showRewards(before,'Schmiede-Meilenstein',{emblem:'hammer'});});
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const i=+b.dataset.t,t=E.tasks[i];
    if(!b.isConnected||!t||E.claimed['t'+i]||t[1]<t[2])return;
    const before=rewardSnapshot();E.claimed['t'+i]=1;E.tickets+=t[3];saveGame();renderPay();showRewards(before,'Schmiede-Aufgabe');});
  el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const i=+b.dataset.b,x=PE_SHOP[i];if(!b.isConnected||!sparkRewards[i]||E.coins<x[2]||(E.bought[i]||0)>=x[3])return;const before=rewardSnapshot();sparkRewards[i]();E.coins-=x[2];E.bought[i]=(E.bought[i]||0)+1;saveGame();renderPay();showRewards(before,'Funken-Shop');});
  el.querySelectorAll('.list .btn.gold:not([data-b]):not([data-t])').forEach(b=>b.onclick=()=>toast('Käufe sind in dieser Testversion noch nicht verfügbar.'));
}
function openEvent(){showMenuScreen('eventScr');renderEvent();}
function renderEvent(){const E=S.ev,el=$('#eventScr');prepareMenuScreen(el,'event:'+E.tab);const tabs=[['zieh','\ud83c\udfb0','Ziehen'],['auf','\ud83d\udccb','Aufgaben'],['shop','\ud83c\udfea','Event-Shop'],['pak','\ud83c\udf81','Pakete']];
  let body='';
  if(E.tab==='zieh'){const F=HEROES[E.feat];body=`<div class="hero-ev"><canvas id="evGor" width="220" height="220" style="width:130px;height:130px"></canvas><b class="disp" style="font-size:22px;display:block;color:#ffb3b3">Mythischer ${F.n}</b><span class="sm muted">${ELEM[F.el].g} ${F.pas}</span>
     <div class="row" style="gap:6px;margin-top:10px">${[['Stufe 1',`${F.n} garantiert`],['Stufe 2','\ud83d\udc51 Wahlheld: du suchst aus']].map((x,i)=>`<div class="card stack grow" style="padding:8px;${E.stage===i?'box-shadow:inset 0 0 0 2px var(--gold)':'opacity:.55'}"><b class="sm">${x[0]}${E.stage===i?' · aktiv':''}</b><span class="sm">${x[1]}</span><span class="sm muted num">bei ${(i+1)*80} Zügen</span></div>`).join('')}</div>
     <div class="row sm" style="margin-top:8px"><span class="grow" style="text-align:left">${E.stage===0?F.n+' garantiert in':'Wahlheld in'}</span><b class="num">${EV_PITY-E.pity} Zügen</b></div><div class="bar"><i style="width:${E.pity/EV_PITY*100}%;background:linear-gradient(90deg,#ff5a5a,#ffb3b3)"></i></div>
     <span class="sm muted" style="display:block;margin-top:6px">Jeder Zug: 0,3 % Chance auf ${F.n} als Bonus. Der Zähler gilt nur in diesem Event und startet beim nächsten wieder bei 0. Heldenrufe bleiben dir aber erhalten: ohne Kauf ein Event lang sparen, im nächsten 80× ziehen.</span></div>
    <h2 class="sec" style="margin-top:10px">Meilensteine <span class="sm muted" style="font-family:var(--font-b)">· ${numDE(E.draws)} Züge in diesem Event</span></h2>
    <div class="track">${EV_MS.map(m=>{const done=E.claimed[m[0]],ready=!done&&E.draws>=m[0];return `<button class="ms ${done?'done':ready?'ready':''}" data-ms="${m[0]}"><span class="num" style="color:var(--gold)">${m[0]}</span><span class="g">${m[1]}</span>${m[2]}</button>`;}).join('')}</div>
    ${E.last?`<div class="card" style="margin-bottom:8px"><b>Erhalten:</b><div class="fres">${E.last}</div></div>`:''}
    <div class="row" style="justify-content:center;gap:8px"><button class="btn gold" data-d="1">Ziehen ×1 <span class="cost num">\ud83d\udcef 1</span></button><button class="btn gold" data-d="10">×10 <span class="cost num">\ud83d\udcef 10</span></button></div>
    <p class="sm muted" style="text-align:center">Heldenrufe: <b class="num" style="color:var(--ink)">${numDE(E.tickets)}</b> · aus den täglichen Event-Aufgaben (ca. 40 pro Event), Paketen oder wenige für Diamanten. Heldenrufe verfallen nicht: wer ein Event lang spart, hat im nächsten genug für den garantierten Helden.</p><button class="btn small blue" id="buyR" style="display:block;margin:0 auto" ${(E.diaBuy||0)>=10?'disabled':''}>\ud83d\udcef 1 Heldenruf für 200 \ud83d\udc8e · noch ${10-(E.diaBuy||0)}/10 in diesem Event</button>`;}
  if(E.tab==='auf'){body=`<p class="sm muted" style="margin-top:0">Jeden Tag neue Event-Aufgaben. Sie geben Heldenrufe \ud83d\udcef (ca. 7 pro Tag, 6 Tage = ca. 40).</p><ul class="list">${goalOrder(E.tasks,t=>t[1]>=t[2],(_,i)=>E.claimed['t'+i]).map(({row:t,i})=>{const done=t[1]>=t[2],cl=E.claimed['t'+i];return `<li class="rank" style="grid-template-columns:1fr auto"><span>${t[0]}<br><span class="sm muted num">${Math.min(t[1],t[2])}/${t[2]} · +${t[3]} \ud83d\udcef</span></span><button class="btn small ${cl?'':'gold'}" data-t="${i}" ${!done||cl?'disabled':''}>${cl?'✓ Abgeholt':done?'Abholen':'Offen'}</button></li>`;}).join('')}</ul>`;}
  if(E.tab==='shop'){body=`<div class="card row" style="margin-bottom:8px"><span style="font-size:26px">\ud83c\udf29\ufe0f</span><b class="grow">Sturmmünzen</b><b class="num" style="color:var(--gold)">${numDE(E.coins)}</b></div><p class="sm muted" style="margin:0 2px 8px">Sturmmünzen gibt es aus Ziehungen (je 10 pro Zug) und Meilensteinen. Exklusive Dinge gibt es nur hier.</p><ul class="list">${EV_SHOP.map((x,i)=>{if(!stormRewards[i])return '';const left=x[3]-(E.bought[i]||0);return `<li class="rank" style="grid-template-columns:34px 1fr auto"><span style="font-size:22px">${x[0]}</span><span>${shopAmount(x[1])}<br><span class="sm muted num">noch ${left}×</span></span><button class="btn small gold" data-b="${i}" ${left<1||E.coins<x[2]?'disabled':''}>${numDE(x[2])} \ud83c\udf29\ufe0f</button></li>`;}).join('')}</ul>`;}
  if(E.tab==='pak'){body=`<p class="sm muted" style="margin-top:0">Nur während des Events.</p>${shopList([['\ud83d\udcef','6 Heldenrufe','4,99 €'],['\ud83d\udcef','13 Heldenrufe + 50 Sturmmünzen','9,99 €'],['\ud83d\udcef','28 Heldenrufe + 150 Sturmmünzen','19,99 €'],['\ud83d\udcef','75 Heldenrufe + 400 Sturmmünzen','49,99 €'],['\ud83d\udcef','160 Heldenrufe + Rahmen „Heldenrufer“','99,99 €']],'')}`;}
  el.innerHTML=`${menuBar('Heldenevent','evX',`<span class="tag num">Tag ${E.day}/6</span>`)}<div class="scr-body">${body}</div><div class="scr-tabs">${tabs.map(t=>`<button data-et="${t[0]}" class="${E.tab===t[0]?'on':''}"><span class="g">${t[1]}</span>${t[2]}</button>`).join('')}</div>`;
  $('#evX').onclick=()=>{leaveScreen(el);};
  el.querySelectorAll('[data-et]').forEach(b=>b.onclick=()=>{E.tab=b.dataset.et;renderEvent();});
  const cv=$('#evGor');if(cv){const x=cv.getContext('2d'),draw=()=>{x.clearRect(0,0,cv.width,cv.height);drawHero(x,E.feat,110,124,86,0.3,{});};draw();watchPortrait(cv,E.feat,draw);}
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const n=+b.dataset.d;if(E.tickets<n){toast('Nicht genug Heldenrufe. Hol dir welche über die Event-Aufgaben.');return;}E.tickets-=n;const out=[];let choose=0;const giveH=k=>heroGive(k,40);
    for(let i=0;i<n;i++){E.draws++;E.pity++;E.coins+=10;week(5);if(E.pity>=EV_PITY){E.pity=0;if(E.stage===0){giveH(E.feat);out.push(['\ud83e\udd8d','GORILLA!','#ff5a5a']);E.stage=1;}else{choose++;out.push(['\ud83d\udc51','WAHLHELD!','#ff5a5a']);E.stage=0;}continue;}if(Math.random()<.003){giveH(E.feat);out.push(['\ud83e\udd8d','GORILLA!','#ff5a5a']);continue;}
      let r=Math.random(),it=EV_POOL[0];for(const p2 of EV_POOL){if(r<p2[3]){it=p2;break;}r-=p2[3];}it[4]();out.push([it[0],it[1],it[2]]);}
    E.last=out.map(o=>`<div style="--qc:${o[2]}"><span class="g">${o[0]}</span><span>${o[1]}</span></div>`).join('');if(out.some(o=>o[1]==='GORILLA!')){toast('MYTHISCH! Der Gorilla gehört dir! Server-Geschenk im Erfolge-Chat');feedDrop('hat im Heldenevent den mythischen \ud83e\udd8d Gorilla gezogen! Geschenk für den Server');}renderEvent();refreshTop();if(choose)pickWahl(choose);});
  const br=$('#buyR');if(br)br.onclick=()=>{if((E.diaBuy||0)>=10)return;if(S.dia<200){toast('Nicht genug Diamanten.');return;}S.dia-=200;E.diaBuy=(E.diaBuy||0)+1;E.tickets++;refreshTop();renderEvent();};
  el.querySelectorAll('[data-ms]').forEach(b=>b.onclick=()=>{const k=+b.dataset.ms,m=EV_MS.find(x=>x[0]===k);if(E.claimed[k]||E.draws<k)return;E.claimed[k]=1;E.coins+=50;toast(m[2]+' + 50 Sturmmünzen');renderEvent();});
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const i=+b.dataset.t,t=E.tasks[i];
    if(!t||E.claimed['t'+i]||t[1]<t[2])return;
    E.claimed['t'+i]=1;E.tickets+=t[3];saveGame();toast('+'+E.tasks[i][3]+' Heldenruf');renderEvent();});
  el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const i=+b.dataset.b,x=EV_SHOP[i];if(!stormRewards[i]||E.coins<x[2]||(E.bought[i]||0)>=x[3])return;stormRewards[i]();E.coins-=x[2];E.bought[i]=(E.bought[i]||0)+1;saveGame();toast('Gekauft: '+x[1]);renderEvent();});
  el.querySelectorAll('.list .btn.gold:not([data-b]):not([data-t])').forEach(b=>b.onclick=()=>toast('Käufe sind in dieser Testversion noch nicht verfügbar.'));
}
/* ================= ARENA ================= */
const LEAGUES=[['Bronze',0,'#c98e5a'],['Silber',1000,'#c9d2d8'],['Gold',1500,'#ffc93a'],['Diamant',2000,'#7fd6ff'],['Legende',2600,'#ff7ad9']];
const leagueOf=p=>[...LEAGUES].reverse().find(l=>p>=l[1])||LEAGUES[0];
// Einmalige lokale Aufstiege, keine vorgetäuschten Online-Saisons.
const ARENA_PRIZES={Silber:[150,50],Gold:[250,75],Diamant:[400,100],Legende:[600,150]};
function arenaEnsure(){
  const A=S.arena;
  A.bestPts=Math.max(A.bestPts||0,A.pts||0);
  if(!A.leagueClaims)A.leagueClaims={};
  if(!Array.isArray(A.log))A.log=[];
  A.log.length=Math.min(20,A.log.length);
  return A;
}
function arenaClaimable(l){return !!ARENA_PRIZES[l[0]]&&S.arena.bestPts>=l[1]&&!S.arena.leagueClaims[l[0]];}
function arenaPrizes(){
  const A=arenaEnsure();
  return `<div class="card row ar-best"><span class="grow">Persönlicher Rekord</span><b class="num">${A.bestPts} Punkte</b></div>
    <h2 class="sec">Aufstiegsprämien</h2><div class="sm muted ar-note">Einmal pro Liga · auch nach einem Abstieg abholbar.</div>
    <div class="ar-leagues">${LEAGUES.slice(1).map((l,i)=>{
      const [m,d]=ARENA_PRIZES[l[0]],claimed=A.leagueClaims[l[0]],ready=arenaClaimable(l);
      return `<div class="card ar-league ${ready?'ar-ready':''}"><img src="img/x_lg${i+2}.webp" alt=""><div><b>${l[0]}</b><span class="sm muted num">${fmt(l[1])} Punkte</span><span class="num">\ud83c\udfc5 ${m} · \ud83d\udc8e ${d}</span></div>
        <button class="btn small ${ready?'gold':''}" data-arclaim="${l[0]}" ${ready?'':'disabled'}>${claimed?'✓ Erhalten':ready?'Abholen':'Gesperrt'}</button></div>`;
    }).join('')}</div>`;
}
const lgImg=(p,sz)=>{const i=LEAGUES.indexOf(leagueOf(p))+1;return `<img class="lg-b" src="img/x_lg${i}.webp" alt="" style="width:${sz||44}px;height:${sz||44}px">`;};
const BEATS={feuer:'eis',eis:'wind',wind:'erde',erde:'blitz',blitz:'wasser',wasser:'feuer'};
const elMul=(a,b)=>BEATS[a]===b?1.15:BEATS[b]===a?0.9:1;
function genOpps(){const my=stats().kk,A=S.arena,names=['Grimm','Nox','Vela','Kiro','Sami','Yuu','Pia','Taro','Rumo','Lina','Bo','Zara'];const keys=['schimpanse','luchs','otter','erdmann','pinguin','hase','orang','loewe'];
  const nm=names.sort(()=>Math.random()-.5);A.opps=[0.8,1,1.2].map((f,i)=>{const k=pick(keys);return {n:nm[i],hero:k,kk:Math.round(my*f*rnd(.92,1.08)),pts:Math.max(0,A.pts+[-60,0,80][i]+Math.round(rnd(-20,20))),win:[18,24,32][i],sup:pick(keys.filter(x=>x!==k))};});}
let arenaArt=null;
function openArena(){if(!arenaArt){arenaArt=new Image();arenaArt.src='img/bn_ev_arena.webp';}calendar();const A=arenaEnsure();if(!A.opps)genOpps();saveGame();$('#eventScr').classList.remove('hidden');renderArena();}
// Nur Angebote mit umgesetzter Gutschrift anzeigen. Nummern bleiben für alte Kaufzähler stabil.
const arenaRewards={2:()=>S.mine.bombs+=2,3:()=>S.mine.drills++,4:()=>S.gems.Smaragd++,5:()=>S.stones+=15,6:()=>S.arena.fights++};
function chooseVillageFragments(price){
  zlEnsure();
  const eligible=k=>HEROES[k]&&S.owned[k]>0&&S.owned[k]<HMAX&&
    (S.hfr[k]||0)<HSTAR.slice(S.owned[k]).reduce((a,b)=>a+b,0);
  const keys=Object.keys(S.owned).filter(eligible).sort((a,b)=>Number(b===S.main)-Number(a===S.main));
  if(!keys.length){toast('Alle Helden haben genug Fragmente.');return;}
  modal('5 Heldenfragmente',`<div class="fragmentChoice">
    <div class="fragBuy"><strong>Für wen?</strong><button class="btn small gold" id="fragPay" disabled>${price} \ud83e\ude99</button></div>
    ${keys.map(k=>`<button data-frag="${k}" aria-pressed="false">
      <img src="${heroArt(k)}" alt=""><span><b>${HEROES[k].n}</b>
      <small>${S.owned[k]} ★ · ${S.hfr[k]||0} / ${HSTAR[S.owned[k]]} Fragmente</small></span></button>`).join('')}
  </div>`,body=>{
    const buy=body.querySelector('#fragPay'),choices=body.querySelectorAll('[data-frag]');
    let selected=null;
    choices.forEach(btn=>btn.onclick=()=>{
      selected=btn.dataset.frag;
      choices.forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));
      body.querySelector('.fragBuy strong').textContent=HEROES[selected].n+' · +5';
      buy.textContent='Kaufen · '+price+' \ud83e\ude99';
      buy.disabled=S.vil.coins<price;
    });
    buy.onclick=()=>{
      if(!buy.isConnected||buy.disabled||!eligible(selected)||S.vil.coins<price)return;
      buy.disabled=true;
      S.vil.coins-=price;
      S.hfr[selected]=(S.hfr[selected]||0)+5;
      saveGame();closeModal();renderVillage();
      toast(HEROES[selected].n+' · +5 Fragmente'+(heroCan(selected)?' · Aufstieg bereit!':''));
    };
  });
}
const villageRewards={3:chooseVillageFragments,0:()=>S.hammers+=10,1:()=>S.mine.picks+=10,2:()=>S.mine.bombs+=2,4:()=>S.essenz+=40};
const stormRewards={4:()=>S.faT+=5,5:()=>S.stones+=20};
const sparkRewards={0:()=>S.pev.hammerShards=(S.pev.hammerShards||0)+10,1:()=>compGive('sternfunke'),6:()=>S.stones+=20};
function renderArena(){cancelAnimationFrame(arRAF);const A=arenaEnsure(),el=$('#eventScr');el.style.background='radial-gradient(120% 70% at 50% 0%,#3b2a6a 0%,#1a1438 60%,#0d0a20 100%)';
  const L=leagueOf(A.pts),Li=LEAGUES.indexOf(L),next=LEAGUES[Li+1];let body='';
  const ready=LEAGUES.filter(arenaClaimable).length;
  const head=`<div class="card stack ar-head" style="margin-bottom:8px"><div class="row">${lgImg(A.pts,54)}<div class="grow"><b style="color:${L[2]}">Liga ${L[0]}</b><div class="sm muted num">${numDE(A.pts)} Punkte${next?' · noch '+numDE(next[1]-A.pts)+' bis '+next[0]:''}</div></div><div style="text-align:right"><b class="num">${A.fights}</b><div class="sm muted">Versuche übrig</div></div></div>
    <div class="lg">${LEAGUES.map((l,i)=>`<span class="lg-s ${l===L?'on':''}"><img src="img/x_lg${i+1}.webp" alt="">${l[0]}</span>`).join('')}</div>${next?`<div class="bar gold"><i style="width:${Math.min(100,(A.pts-L[1])/(next[1]-L[1])*100)}%"></i></div>`:''}</div>`;
  if(A.tab==='kampf'){body=head+`<div class="card row ar-streak"><b class="grow">Siegesserie · ${S.arenaStreak}</b><span>Rekord ${S.arenaRecord}</span></div><div id="arFight"></div><div id="arList">${ready?`<button class="btn gold ar-claimlink" id="arLeagueLink">\ud83c\udfc6 ${ready} Aufstiegsprämie${ready>1?'n':''} abholen</button>`:''}<h2 class="sec">Gegner wählen</h2><div class="sm muted ar-note">Automatischer Kampf gegen Herausforderer. Dein Element und deine Stärke entscheiden mit.</div><ul class="list">${A.opps.map((o,i)=>{const m=elMul(heroOf().el,HEROES[o.hero].el);return `<li class="rank" style="grid-template-columns:44px 1fr auto"><canvas width="88" height="88" data-oc="${o.hero}" style="width:44px;height:44px;border-radius:50%"></canvas><span><b>${o.n}</b> ${ELEM[HEROES[o.hero].el].g}<br><span class="sm muted num">KK ${fmt(o.kk)} · ${numDE(o.pts)} Pkt · Sieg +${o.win}${m>1?' · <span style="color:var(--leaf)">Element-Vorteil</span>':m<1?' · <span style="color:var(--danger)">Element-Nachteil</span>':''}</span></span><button class="btn small ${A.fights>0?'gold':''}" data-of="${i}" ${A.fights<1&&S.dia<50?'disabled':''}>${A.fights>0?'Kämpfen':'50 \ud83d\udc8e'}</button></li>`;}).join('')}</ul>
     <div class="row" style="gap:8px;margin-top:8px"><button class="btn small blue" id="arRef">\ud83d\udd04 Neue Gegner</button><button class="btn small ${A.done>=5&&!A.chest?'gold':''}" id="arChest" ${A.done<5||A.chest?'disabled':''}>\ud83c\udf81 ${A.chest?'Abgeholt':'Tageskiste '+Math.min(A.done,5)+'/5'}</button></div>
     ${A.log.length?`<h2 class="sec" style="margin-top:10px">Letzte Kämpfe</h2><ul class="list">${A.log.slice(0,4).map(l=>`<li class="rank" style="grid-template-columns:1fr auto"><span>${l[0]?'\u2705 Sieg':'\u274c Niederlage'} gegen ${l[1]}</span><b class="num ${l[0]?'':''}">${l[2]>0?'+':''}${l[2]} Pkt · +${l[3]} \ud83c\udfc5</b></li>`).join('')}</ul>`:''}</div>`;}
  if(A.tab==='liga'){const others=[['MaxPower',2810],['Koko',2640],['Lina',2210],['Tiki',1980],['Rumo',1630],['Zara',1420],['Bo',1180]];const all=[...others,[(pName()+' (du)'),A.pts]].sort((a,b)=>b[1]-a[1]);
    body=head+arenaPrizes()+`<h2 class="sec" style="margin-top:12px">Simulierte Rangliste</h2><div class="sm muted ar-note">Lokaler Vergleich · keine echten Mitspieler.</div>${rankRows(all.map(r=>[r[0],numDE(r[1])+' Pkt',leagueOf(r[1])[2]]))}`;}
  if(A.tab==='shop'){const items=[['\ud83d\uddbc\ufe0f','PvP-Rahmen „Kerkermeister“ (+1 % ATK)',800,1],['\ud83e\udde9','Epische Helden-Fragmente (Wahl) ×10',300,3],['\ud83d\udca3','Bombe ×2 (Mine)',150,5],['\ud83d\udd29','Bohrer ×1 (Mine)',120,5],['\ud83d\udca0','Juwel Smaragd',200,2],['\ud83d\udd29','Schmiedesteine ×15',120,5],['\ud83c\udf9f\ufe0f','Arena-Ticket (+1 Kampf)',60,5]];
    body=`<div class="card row" style="margin-bottom:8px"><span style="font-size:26px">\ud83c\udfc5</span><b class="grow">Ruhmesmünzen</b><b class="num" style="color:var(--gold)">${numDE(A.ruhm)}</b></div><p class="sm muted" style="margin:0 2px 8px">Ruhmesmünzen gibt es aus jedem Arena-Kampf (auch bei Niederlage), der Tageskiste und einmaligen Aufstiegsprämien.</p><ul class="list">${items.map((x,i)=>{if(!arenaRewards[i])return '';const left=x[3]-(A.bought[i]||0);return `<li class="rank" style="grid-template-columns:34px 1fr auto"><span style="font-size:22px">${x[0]}</span><span>${shopAmount(x[1])}<br><span class="sm muted num">noch ${left}×</span></span><button class="btn small gold" data-ab="${i}" data-c="${x[2]}" ${left<1||A.ruhm<x[2]?'disabled':''}>${numDE(x[2])} \ud83c\udfc5</button></li>`;}).join('')}</ul>`;}
  el.innerHTML=`${menuBar('Arena','aX')}<div class="scr-body">${body}</div>
   <div class="scr-tabs" style="grid-template-columns:repeat(3,1fr)">${[['kampf','\u2694\ufe0f','Kampf'],['liga','\ud83c\udfc6','Liga'],['shop','\ud83c\udfea','Ruhmesshop']].map(t=>`<button data-at="${t[0]}" class="${A.tab===t[0]?'on':''}"><span class="g">${t[1]}</span>${t[2]}</button>`).join('')}</div>`;
  $('#aX').onclick=()=>{cancelAnimationFrame(arRAF);leaveScreen(el);};
  el.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{cancelAnimationFrame(arRAF);A.tab=b.dataset.at;renderArena();});
  // Die Arena wird auch aus anderen Vollbild-Menüs aufgerufen.
  if(!el.classList.contains('hidden')&&$('#villScr:not(.hidden)'))showMenuScreen('eventScr');
  prepareMenuScreen(el,'arena:'+A.tab);
  el.querySelectorAll('canvas[data-oc]').forEach(c=>portrait(c,c.dataset.oc,'#3a2a6a'));
  el.querySelectorAll('[data-of]').forEach(b=>b.onclick=()=>{
    if(!b.isConnected||b.disabled||$('#arList').hidden)return;
    const o=A.opps[+b.dataset.of];if(!o)return;
    if(calendar()){renderArena();return;} // Tageswechsel: erst die fünf neuen Versuche zeigen.
    if(A.fights>0){arenaStart(o,false);return;}
    if(S.dia<50)return;
    modal('Zusätzlicher Arenakampf',`<div class="card stack"><b>Keine freien Versuche mehr</b><span>Ein weiterer Kampf kostet 50 Diamanten. Möchtest du gegen ${o.n} antreten?</span><button class="btn gold" id="arPay">\ud83d\udc8e 50 · Kämpfen</button><button class="btn" id="arCancel">Abbrechen</button></div>`,root=>{
      const pay=root.querySelector('#arPay');
      root.querySelector('#arCancel').onclick=closeModal;
      pay.onclick=()=>{
        if(!pay.isConnected||pay.disabled||!b.isConnected||!A.opps.includes(o)||$('#arList').hidden)return;
        if(calendar()||A.fights>0||S.dia<50){closeModal();renderArena();return;}
        pay.disabled=true;closeModal();arenaStart(o,true);
      };
    });
  });
  const link=$('#arLeagueLink');if(link)link.onclick=()=>{if(!link.isConnected)return;A.tab='liga';renderArena();};
  el.querySelectorAll('[data-arclaim]').forEach(b=>b.onclick=()=>{
    const l=LEAGUES.find(l=>l[0]===b.dataset.arclaim);
    if(!b.isConnected||b.disabled||!l||!arenaClaimable(l))return;
    const before=rewardSnapshot();b.disabled=true;const [m,d]=ARENA_PRIZES[l[0]];A.leagueClaims[l[0]]=true;A.ruhm+=m;S.dia+=d;
    saveGame();renderArena();showRewards(before,'Aufstiegsprämie · '+l[0]);
  });
  const rf=$('#arRef');if(rf)rf.onclick=()=>{if(!rf.isConnected||$('#arList').hidden)return;genOpps();saveGame();renderArena();};
  const ch=$('#arChest');if(ch)ch.onclick=()=>{if(!ch.isConnected||ch.disabled||$('#arList').hidden)return;if(calendar()){renderArena();return;}if(A.done<5||A.chest)return;const before=rewardSnapshot();ch.disabled=true;A.chest=true;A.ruhm+=100;S.dia+=50;saveGame();renderArena();showRewards(before,'Arena-Tageskiste');};
  el.querySelectorAll('[data-ab]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ab,c=+b.dataset.c;if(!b.isConnected||b.disabled||!arenaRewards[i]||A.ruhm<c||(A.bought[i]||0)>=[0,0,5,5,2,5,5][i])return; b.disabled=true;A.ruhm-=c;A.bought[i]=(A.bought[i]||0)+1;arenaRewards[i]();saveGame();toast('Gekauft');renderArena();});
}
let arRAF=0;
// Die Kampfrechnung läuft genau einmal, in Spielzeit statt in Renderframes.
// Die Darstellung liest nur diese Ereignisse; Überspringen kann nichts ändern.
function arenaPlan(o){
  const st=stats(),f=Math.max(.01,o.kk/st.kk);
  const u=[{k:S.main,el:heroOf().el,hp:st.hp,max:st.hp,atk:st.atk*elMul(heroOf().el,HEROES[o.hero].el),spd:st.spd,x:90,cd:.4,hit:0,ult:0},
    {k:o.hero,el:HEROES[o.hero].el,hp:st.hp*f,max:st.hp*f,atk:st.atk*f*elMul(HEROES[o.hero].el,heroOf().el),spd:st.spd*rnd(.9,1.1),x:270,cd:.7,hit:0,ult:0}];
  const initial=u.map(a=>({...a})),hits=[];
  let end=15;
  while(u[0].hp>0&&u[1].hp>0){
    const i=u[0].cd<=u[1].cd?0:1,a=u[i],b=u[1-i],t=a.cd;
    if(t>end)break;
    a.cd+=1/a.spd;
    const crit=Math.random()<.15,burst=a.ult>=100,
      d=b.max*.075*Math.pow(a.atk/Math.max(1,b.atk),.7)*rnd(.85,1.15)*(crit?1.5:1)*(burst?2.5:1);
    a.ult=(burst?0:a.ult)+22;b.hp=Math.max(0,b.hp-d);
    hits.push({t,i,crit,burst,d,hp:b.hp,ult:a.ult});
    if(!b.hp){end=t;break;}
  }
  return {initial,hits,end,win:u[0].hp>0&&u[0].hp/u[0].max>u[1].hp/u[1].max};
}
function arenaStart(o,paid){
  const A=arenaEnsure(),list=$('#arList');
  if(!list||list.hidden||!A.opps.includes(o)|| (paid?A.fights>0||S.dia<50:A.fights<1))return;
  const plan=arenaPlan(o);
  list.hidden=true;
  const win=plan.win,oldPts=A.pts,oldLeague=leagueOf(oldPts);
  if(paid)S.dia-=50;else A.fights--;
  const rm=win?30:12;A.pts=Math.max(0,A.pts+(win?o.win:-8));
  const dp=A.pts-oldPts;A.ruhm+=rm;A.done++;S.arenaStreak=win?S.arenaStreak+1:0;
  S.arenaRecord=Math.max(S.arenaRecord,S.arenaStreak);
  A.bestPts=Math.max(A.bestPts,A.pts);
  A.log.unshift([win,o.n,dp,rm]);A.log.length=Math.min(A.log.length,20);
  dq(3);const lvUp=addPxp(10,true);
  genOpps();saveGame();refreshTop();
  // Versuch, Ergebnis, Verlauf und Aufgaben sind jetzt gemeinsam gespeichert.
  // Auch Zurück, Tabwechsel oder Neuladen behalten genau dieses Ergebnis.
  arenaFight(o,plan,{dp,rm,lvUp,newLeague:leagueOf(A.pts)!==oldLeague&&dp>0?leagueOf(A.pts)[0]:null});
}
function arenaFight(o,plan,reward){
  const box=$('#arFight'),body=box.closest('.scr-body'),[me,op]=plan.initial;
  box.innerHTML=`<canvas class="arcv" id="arCv" width="720" height="600"></canvas><div class="ar-play"><button class="btn blue" id="arSkip">\u23e9 Ergebnis anzeigen</button><span class="sm muted">Automatischer Kampf</span></div>`;
  body.scrollTop=0;
  const cv=$('#arCv'),c=cv.getContext('2d');let t=0,last=performance.now(),start=last,fx=[],fl=[],index=0,finished=false;
  const finish=()=>{
    if(finished||!box.isConnected||!cv.isConnected)return;
    finished=true;cancelAnimationFrame(arRAF);fx=[];fl=[];
    const {dp,rm,lvUp,newLeague}=reward,win=plan.win;
    box.innerHTML=`<div class="card stack ar-result ${win?'ar-win':''}" role="status"><b class="disp">${win?'Sieg!':'Niederlage'}</b><b class="num">${dp>0?'+':''}${dp} Arena-Punkte · +${rm} \ud83c\udfc5</b><span class="sm muted">Ruhmesmünzen · +10 Spieler-EP</span><span class="sm muted">${S.arena.pts} Punkte gesamt · ${S.arena.fights} Versuche übrig</span>${newLeague?`<b>\ud83c\udfc6 Aufstieg: ${newLeague}</b>`:''}${lvUp?`<span class="sm">Spielerstufe ${S.lv} · +${50*lvUp} \ud83d\udc8e · +${lvUp} Helden-Ticket</span>`:''}<button class="btn gold" id="arOk">Weiter</button></div>`;
    const ok=$('#arOk');ok.onclick=()=>{if(ok.isConnected)renderArena();};
  };
  $('#arSkip').onclick=finish;
  function fr(now){
    if(finished||!cv.isConnected||$('#eventScr').classList.contains('hidden'))return;
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;t=(now-start)/1000;
    [me,op].forEach(a=>a.hit=Math.max(0,a.hit-dt));
    while(index<plan.hits.length&&plan.hits[index].t<=t){
      const h=plan.hits[index++],a=h.i?op:me,b=h.i?me:op;const dir=h.i?-1:1;
      a.hit=.15;a.ult=h.ult;b.hp=h.hp;b.hit=.15;
      if(t-h.t<.4){
        if(h.burst)fx.push({k:'ult',t:.32,col:ELEM[a.el].c,x:b.x});
        fx.push({k:'bolt',x1:a.x+dir*14,y1:192,x2:b.x,y2:203,t:.15,col:ELEM[a.el].c});
        fl.push({x:b.x,y:157,t:.8,s:(h.crit?'\ud83d\udca5 ':'')+fmt(h.d),c:h.crit?'#ffe45c':'#fff'});
      }
    }
    if(t>=plan.end+.55){finish();return;}
    c.setTransform(2,0,0,2,0,0);const g=c.createLinearGradient(0,0,0,300);
    if(arenaArt?.naturalWidth){
      const h=arenaArt.naturalHeight,w=h*1.2;
      c.drawImage(arenaArt,(arenaArt.naturalWidth-w)/2,0,w,h,0,0,360,300);
      g.addColorStop(0,'#17192ae8');g.addColorStop(.28,'#17192a25');g.addColorStop(.64,'#20161110');g.addColorStop(1,'#20161160');
      c.fillStyle=g;c.fillRect(0,0,360,300);
    }else{
      g.addColorStop(0,'#282750');g.addColorStop(.65,'#524654');g.addColorStop(1,'#795738');c.fillStyle=g;c.fillRect(0,0,360,300);
    }
    [[me,false],[op,true]].forEach(([u,fl2])=>{
      c.fillStyle='#231b1390';c.beginPath();c.ellipse(u.x,257,31,9,0,0,Math.PI*2);c.fill();
      drawHero(c,u.k,u.x,211,45,t,{flip:fl2,hit:u.hit>0,cast:u.hit>0?.3:0});
      const w=104,x0=u.x-w/2;c.fillStyle='#191626';c.fillRect(x0-2,28,w+4,15);
      c.fillStyle=fl2?'#db655f':'#65cb83';c.fillRect(x0,30,w*Math.max(0,u.hp/u.max),11);
      c.fillStyle='#231d29';c.fillRect(x0,44,w,6);c.fillStyle='#ffc93a';c.fillRect(x0,44,w*Math.min(1,u.ult/100),6);
    });
    c.fillStyle='#fff8e4';c.font='bold 14px Nunito, sans-serif';c.textAlign='center';
    c.fillText('Du',me.x,23);c.fillText(o.n,op.x,23);
    c.strokeStyle='#2d2119';c.lineWidth=4;c.font='bold 23px Lilita One, sans-serif';c.strokeText('VS',180,125);c.fillStyle='#ffc93a';c.fillText('VS',180,125);
    fx.forEach(f=>{f.t-=dt;if(f.k==='bolt'){c.strokeStyle=f.col;c.shadowColor=f.col;c.shadowBlur=10;c.lineWidth=3;c.beginPath();c.moveTo(f.x1,f.y1);for(let i=1;i<6;i++){const k=i/6;c.lineTo(f.x1+(f.x2-f.x1)*k+rnd(-6,6),f.y1+(f.y2-f.y1)*k+rnd(-6,6));}c.lineTo(f.x2,f.y2);c.stroke();c.shadowBlur=0;}if(f.k==='ult'){c.fillStyle=f.col;c.globalAlpha=f.t;c.beginPath();c.arc(f.x,203,48*(1.4-f.t),0,Math.PI*2);c.fill();c.globalAlpha=1;}});fx=fx.filter(f=>f.t>0);
    fl.forEach(f=>{f.t-=dt;f.y-=30*dt;c.globalAlpha=Math.min(1,f.t*2);c.fillStyle=f.c;c.strokeStyle='rgba(0,0,0,.7)';c.lineWidth=3;c.font='bold 13px Nunito';GameIcons.drawText(c,f.s,f.x,f.y,true);c.globalAlpha=1;});fl=fl.filter(f=>f.t>0);
    arRAF=requestAnimationFrame(fr);
  }
  arRAF=requestAnimationFrame(fr);
}
/* ================= GILDENFESTUNG ================= */
const FORT={own:[['Lina','feuer',61],['MaxPower','blitz',82],['Koko','eis',51],['Tiki','wasser',38],['Du','',0],['Rumo','erde',27],['Zara','wind',19],['Bo','feuer',31]],enemy:[['Grimm','erde',70],['Nox','eis',64],['Vela','blitz',55],['Kiro','feuer',48],['Sami','wind',40],['Yuu','wasser',33],['Pia','erde',29],['Taro','eis',22]],tab:'feind',tries:3,down:[0,0,1,0,0,0,1,0],pts:[1840,1610],placed:false};
function openFort(){showMenuScreen('eventScr');renderFort();}
function renderFort(){const F=FORT,el=$('#eventScr');prepareMenuScreen(el,'fort:'+F.tab);el.style.background='radial-gradient(120% 70% at 50% 0%,#2a3b6a 0%,#141c38 60%,#0b1024 100%)';
  const map=(list,own)=>{const pos=[[60,90],[180,70],[300,90],[60,190],[180,170],[300,190],[110,280],[250,280]];
    return `<div style="position:relative;width:100%;max-width:360px;aspect-ratio:360/360;margin:0 auto;border-radius:18px;background:linear-gradient(180deg,#3d6b4a,#2a4f36);box-shadow:inset 0 0 0 3px #1a2f22;overflow:hidden">
      <div style="position:absolute;left:4%;right:4%;top:4%;height:6%;border-radius:8px;background:repeating-linear-gradient(90deg,#9b7a55 0 12px,#8a6a48 12px 24px)"></div>
      <div style="position:absolute;left:50%;bottom:4%;transform:translateX(-50%);font-size:34px">\ud83d\udea9</div>
      ${list.map((t,i)=>{const p=pos[i],isMe=own&&t[0]==='Du',dn=!own&&F.down[i];const e=t[1]?ELEM[t[1]]:null;
        return `<button data-ft="${i}" style="position:absolute;left:${p[0]/360*100}%;top:${p[1]/360*100+8}%;transform:translate(-50%,-50%);width:62px;border-radius:12px;padding:4px 2px;background:${dn?'rgba(0,0,0,.55)':'rgba(0,0,0,.35)'};box-shadow:inset 0 0 0 2px ${isMe?'var(--gold)':e?e.c:'#556'};font-size:9.5px;display:flex;flex-direction:column;align-items:center;gap:1px;${dn?'opacity:.5':''}">
          <span style="font-size:20px">${dn?'\ud83d\udca5':isMe&&!F.placed?'\u2795':'\ud83d\uddfc'}</span><b>${t[0]}</b><span class="num" style="color:var(--muted)">${isMe&&!F.placed?'Platz frei':(e?e.g:'')+' '+(isMe?Math.round(stats().kk/1000):t[2])+'k'}</span></button>`;}).join('')}</div>`;};
  const body=F.tab==='feind'?`<div class="card row" style="margin-bottom:8px"><span class="grow sm">Gegner: <b>Eisenhorde</b> · Liga Silber</span><span class="num sm">${F.down.filter(Boolean).length}/8 Türme gefallen</span></div>${map(F.enemy,false)}
     <div class="row" style="justify-content:center;gap:8px;margin-top:10px"><button class="btn red" id="fAtk" ${F.tries<1?'disabled':''}>\u2694\ufe0f Festung angreifen</button><span class="sm muted num">${F.tries}/3 heute</span></div><p class="sm muted" style="text-align:center">Im Angriff läufst du durch die Festung, zerstörst Türme und am Ende das Banner. 100 Punkte pro Turm, 300 für das Banner.</p>`
    :`<p class="sm muted" style="margin-top:0">Montag ist Aufbautag: Jedes Mitglied setzt einen Turm mit dem Element seines Haupthelden. Die Turmstärke entspricht deiner KK.</p>${map(F.own,true)}<p class="sm muted" style="text-align:center">${F.placed?'Dein Turm steht. Er wird mit deiner KK stärker.':'Tippe auf deinen freien Platz (gelb), um deinen Turm zu setzen.'}</p>`;
  el.innerHTML=`${menuBar('Gildenfestung','fX',`<span class="tag num">Mi · Tag 3/6</span>`)}
   <div class="scr-body"><img class="fort-hero" src="img/sc_fort.webp" alt=""><div class="card row" style="margin-bottom:10px;justify-content:space-between"><span><b>Dschungelkrone</b><br><span class="num" style="color:var(--gold);font-size:18px">${F.pts[0]}</span></span><span class="disp" style="font-size:20px">VS</span><span style="text-align:right"><b>Eisenhorde</b><br><span class="num" style="color:#ff8080;font-size:18px">${F.pts[1]}</span></span></div>${body}</div>
   <div class="scr-tabs" style="grid-template-columns:repeat(2,1fr)"><button data-ft2="feind" class="${F.tab==='feind'?'on':''}"><span class="g">\u2694\ufe0f</span>Gegnerische Festung</button><button data-ft2="own" class="${F.tab==='own'?'on':''}"><span class="g">\ud83c\udff0</span>Unsere Festung</button></div>`;
  $('#fX').onclick=()=>{leaveScreen(el);};
  el.querySelectorAll('[data-ft2]').forEach(b=>b.onclick=()=>{F.tab=b.dataset.ft2;renderFort();});
  el.querySelectorAll('[data-ft]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ft;if(F.tab==='own'&&F.own[i][0]==='Du'&&!F.placed){F.placed=true;F.own[i][1]=heroOf().el;toast('Turm gesetzt: '+elOf().g+' '+elOf().n);renderFort();}});
  const atk=$('#fAtk');if(atk)atk.onclick=()=>{if(F.tries<1)return;F.tries--;contribute(3);const my=stats().kk/1000;let n=0;F.enemy.forEach((t,i)=>{if(!F.down[i]&&Math.random()<clamp(my/t[2]*0.9,.08,.9)){F.down[i]=1;n++;}});const banner=F.down.every(Boolean);const pts=n*100+(banner?300:0);F.pts[0]+=pts;
    toast(n?n+' Türme zerstört'+(banner?' + Banner!':'')+' · +'+pts+' Punkte':'Kein Turm gefallen. Stärker werden!');renderFort();};
}
/* ================= DORF ================= */
const VB={rathaus:['Rathaus','\ud83c\udfdb\ufe0f',null,0,'Bestimmt die Dorfstufe und wie viele Plätze bebaut werden können'],banane:['Bananenplantage','\ud83c\udf4c','blitz',12,'Produziert Dorfmünzen'],muehle:['Wassermühle','\ud83c\udf0a','wasser',10,'Produziert Dorfmünzen'],
  ofen:['Lehmofen','\ud83d\udd25','feuer',11,'Produziert Dorfmünzen'],steinbruch:['Steinbruch','\u26f0\ufe0f','erde',10,'Produziert Dorfmünzen'],eishaus:['Eiskeller','\u2744\ufe0f','eis',9,'Produziert Dorfmünzen'],windrad:['Windrad','\ud83c\udf2c\ufe0f','wind',10,'Produziert Dorfmünzen'],lager:['Vorratslager','\ud83d\udce6',null,0,'Mehr Lagerplatz: Gebäude sammeln länger']};
const vCap=()=>{const l=S.vil.plots.find(p=>p.b==='lager');return 8+(l?l.lv*4:0);};
const vRate=p=>{const d=VB[p.b];if(!d||!d[3])return 0;let r=d[3]*p.lv;if(p.w){r*=HEROES[p.w].el===d[2]?1.5:1.15;}return r;};
const vInterval=600000;
function vStock(p,now=Date.now()){
  const rate=vRate(p);
  return Math.min(Math.floor(rate*6*vCap()),rate*Math.max(0,now-p.t)/vInterval);
}
// Beim Ausbau und Bewohnerwechsel nur künftige Produktion beschleunigen.
function villageChange(change){
  const now=Date.now(),plots=S.vil.plots;
  const stock=plots.map(p=>p.t?vStock(p,now):0);
  change();
  plots.forEach((p,i)=>{
    const rate=vRate(p);
    if(rate)p.t=now-stock[i]*vInterval/rate;
  });
  saveGame();
}
function villageLight(hour){
  return hour<6||hour>=20?'night':hour<9?'dawn':hour>=17?'dusk':'day';
}
// Der Heimweg folgt dem Kapitelstand, auch auf älteren Profilen.
const homeTalk=[
  ['Pip','Ich klopfe dreimal. Klopfst du zurück?','Nur zweimal. Den dritten Schlag machen wir zusammen.'],
  ['Pip','Warum liegt die Trommel vor meiner Tür?','Damit wir dich auch hören, wenn es donnert.'],
  ['Pip','Der Hammer ist noch warm. Darf ich hier schlafen?','Ich bleib bei dir, bis die Glut erlischt.'],
  ['Pip','Hörst du das Lied in der Muschel auch?','Ja. Sing die erste Zeile. Ich summ den Rest.'],
  ['Pip','Lumis Handschuh passt mir gar nicht mehr.','Dann bist du gewachsen. Das wird sie staunen lassen.'],
  ['Pip','Ich hab die Glocke heute zweimal geläutet.','Ich weiß. Ich hab zwei Schüsseln mehr gedeckt.'],
  ['Pip','Kannst du das Windrad ans Fenster stellen?','Genau hier. Dann siehst du vom Bett aus, woher der Wind kommt.'],
  ['Pip','Die Feder leuchtet sogar unter meiner Decke!','Lass einen Spalt frei. Vielleicht sieht sie uns.'],
  ['Lumi','Pip hat mir erzählt, du kannst unser Klopfzeichen.','Die ersten beiden Schläge schon. Der dritte gehört uns allen.']
];
const villageJobs={
  banane:'Ich hänge die reifen Bananen in den Schatten.',
  muehle:'Hörst du das Rad? Ich hab die Schaufeln geflickt.',
  ofen:'Ich brenne heute kleine Schalen für Pip.',
  steinbruch:'Ich haue Stufen für den Weg zum Tor.',
  eishaus:'Ich lege frischen Schnee unter die Beeren.',
  windrad:'Ich öle die Achse. Jetzt hört man wieder die Vögel.'
};
function villageHearth(){
  const n=Math.min(8,S.ch-1),[speaker,line,answer]=homeTalk[n];
  const workers=S.vil.plots.filter(p=>p.w&&HEROES[p.w]&&villageJobs[p.b]);
  const friend=workers[0]?.w||S.main;
  const lines=[[speaker,line,null],[HEROES[friend].n,answer,friend],
    ...workers.map(p=>[HEROES[p.w].n+' · '+VB[p.b][0],villageJobs[p.b],p.w])];
  const count=visitCount();
  if(count){
    const fresh=S.ch<=8&&S.lvl===8;
    const [guest,,,words]=visitors[fresh?count-1:(S.calendarDay||0)%count];
    lines.push([HEROES[guest].n+' · Zu Besuch',words,guest]);
  }
  const pair=duoOf();
  if(pair)duoTalk[pair[0]].forEach((words,i)=>{
    const k=pair[i];lines.push([HEROES[k].n+' · '+pair[2],words,k]);
  });
  const talk=$('#vTalk'),shelf=$('#vShelf');
  let turn=0;
  function show(){
    const [name,words,k]=lines[turn];
    talk.innerHTML=(k?'<img alt="" src="'+heroArt(k)+'">':'<i aria-hidden="true" class="pipLight '+(n===8?'lumi':'')+'"></i>')+
      '<span><b>'+name+'</b>'+words+'</span><strong>›</strong>';
  }
  show();
  talk.onclick=()=>{
    turn=(turn+1)%lines.length;show();
    const k=lines[turn][2];
    if(k)window.SFX?.greet(HEROES[k].m3);
  };
  shelf.innerHTML=(n?relicIcon(n-1):'<i class="pipLight" aria-hidden="true"></i>')+'<b>'+n+'/8</b>';
  shelf.setAttribute('aria-label',(n?relics[n-1][0]:'Pips Heimweg')+' · Chronik öffnen');
  shelf.onclick=()=>chronicle(Math.max(0,n-1));
}
const villageTile={rathaus:0,banane:1,muehle:2,ofen:3,steinbruch:4,eishaus:5,windrad:6,lager:7};
function villageIcon(k){
  const i=villageTile[k];
  return `<i aria-hidden="true" class="vb villageArt" style="background-position:${i%3*50}% ${Math.floor(i/3)*50}%"></i>`;
}
function villageDecor(level){
  return ['garten','brunnen','markt'].map((name,i)=>level<=i?'':`<img class="vDecor ${name}" alt="" src="img/dorf${level>=i+4?2:1}_${name}.webp">`).join('');
}
function villageLife(){
  const busy=new Set(S.vil.plots.map(p=>p.w));
  const guests=[S.main,...Object.keys(S.owned).filter(k=>k!==S.main&&S.owned[k]>0)].filter(k=>!busy.has(k)).slice(0,3);
  return '<div class="villLife" aria-hidden="true">'+guests.map(k=>'<span><img src="'+heroArt(k)+'" alt=""></span>').join('')+
    Array.from({length:12},(_,i)=>'<i style="left:'+(9+i*37%83)+'%;top:'+(16+i*13%70)+'%;animation-delay:-'+i*1.3+'s"></i>').join('')+'</div>';
}
function vReady(){return S.vil.plots.some(p=>p.t&&vStock(p)>=5);}
function openVillage(){warmVillage();showMenuScreen('villScr');renderVillage();}
function renderVillage(){const V=S.vil,el=$('#villScr');prepareMenuScreen(el,'village:'+V.tab);const tabs=[['dorf','\ud83c\udfe1','Dorf'],['bew','\ud83d\udc3e','Bewohner'],['shop','\ud83c\udfea','Dorfladen'],['info','\u2139\ufe0f','So geht’s']];
  const used=V.plots.filter(p=>p.b).length,maxB=3+V.lv*2;let body='';
  if(V.tab==='dorf'){
    body=`<div class="scene sc-dorf" data-light="${villageLight(new Date().getHours())}"><div class="villMap"><div class="stage"><img src="img/dorftal.webp" alt="" draggable="false"><div class="vGreen">${villageDecor(V.lv)}</div>${villageLife()}${V.plots.map((p,i)=>{const sp=SCSPOTS.dorf[i];if(!sp)return '';
      if(!p.b){const locked=used>=maxB,available=Object.keys(VB).some(k=>!V.plots.some(q=>q.b===k));
        return `<button class="vplot empty ${locked||!available?'locked':''}" data-p="${i}" ${locked||!available?'disabled':''} style="left:${sp.x}%;top:${sp.y}%"><span class="vadd">${locked||!available?'\ud83d\udd12':'+'}</span><span class="plate sm">${!available?'Alles gebaut':locked?'Ab Rathaus Lv. '+(V.lv+1):'Bauplatz'}</span></button>`;}
      const d=VB[p.b],st=p.t?Math.floor(vStock(p)):0;return `<button class="vplot" data-tier="${Math.min(3,Math.ceil(p.lv/2))}" data-p="${i}" style="left:${sp.x}%;top:${sp.y}%">${st>=1?`<span class="vbub num"><img src="img/icons/curr_gold.webp" alt="">${numDE(st)}</span>`:''}${villageIcon(p.b)}<span class="plate">${p.b==='banane'?'Plantage':p.b==='lager'?'Lager':d[0]} <i class="num">Lv ${p.lv}</i></span>${p.w?`<canvas class="wk" width="40" height="40" data-w="${p.w}"></canvas>`:''}</button>`;}).join('')}</div>
      </div><div class="hearth"><button id="vTalk" aria-live="polite"></button><button id="vShelf"></button></div><div class="vtop"><img src="img/icons/curr_gold.webp" alt=""><b class="num">${numDE(Math.floor(V.coins))}</b><span>Stufe ${V.lv}<br>${used}/${Math.min(9,maxB)} bebaut</span><button class="btn small gold" id="vAll">Einsammeln</button></div></div>`;}
  if(V.tab==='bew'){const spots=V.plots.some(p=>VB[p.b]?.[2]&&!p.w);body=`<p class="sm muted" style="margin-top:0">Jeder gesammelte Held lebt im Dorf und kann in einem Gebäude arbeiten. Passt sein Element zum Gebäude, produziert es 50 % mehr, sonst 15 %.</p><ul class="list">${Object.keys(S.owned).map(k=>{const pl=V.plots.find(p=>p.w===k);return `<li class="rank villageWorker"><canvas width="88" height="88" data-w="${k}" style="width:44px;height:44px"></canvas><span><b>${HEROES[k].n}</b> ${ELEM[HEROES[k].el].g}<br><span class="sm muted">${pl?'arbeitet in: '+VB[pl.b][0]:'Ohne Gebäude'}</span></span>${pl?'':`<button class="btn small blue" data-assign="${k}" ${spots?'':'disabled'}>${spots?'Zuweisen':'Kein Platz'}</button>`}</li>`;}).join('')}</ul>`;}
  if(V.tab==='shop'){body=`<div class="vcard row" style="margin-bottom:8px"><span style="font-size:26px">\ud83e\ude99</span><b class="grow">Dorfmünzen</b><b class="num">${numDE(Math.floor(V.coins))}</b></div><ul class="list">${[['\ud83d\udd28','Schmiedehämmer ×10',120],['\u26cf\ufe0f','Spitzhacken ×10',100],['\ud83d\udca3','Bombe ×2',150],['\ud83e\udde9','Helden-Fragmente (Wahl) ×5',250],['\u2728','Essenz ×40',90],['\ud83c\udfe0','Dorf-Kostüm „Bauernhut“ (+1 % HP Besitz)',800]].map((x,i)=>!villageRewards[i]?'':`<li class="rank" style="grid-template-columns:34px 1fr auto"><span style="font-size:22px">${x[0]}</span><span>${shopAmount(x[1])}</span><button class="btn small gold" data-vb="${i}" data-c="${x[2]}" ${V.coins<x[2]?'disabled':''}>${numDE(x[2])} \ud83e\ude99</button></li>`).join('')}</ul>`;}
  if(V.tab==='info'){body=`<div class="vcard stack"><b>Das Dschungeldorf</b><span class="sm">1. Baue auf freien Plätzen Produktionsgebäude (je Element eines).</span><span class="sm">2. Setze Helden als Bewohner ein – passendes Element = +50 %.</span><span class="sm">3. Sammle Dorfmünzen ein und kaufe im Dorfladen.</span><span class="sm">4. Baue das Rathaus aus: mehr Bauplätze, höhere Gebäudestufen.</span><span class="sm">5. Das Vorratslager bestimmt, wie lange Gebäude offline sammeln.</span></div>`;}
  el.innerHTML=`${menuBar('Dschungeldorf','vX')}<div class="scr-body">${body}</div><div class="scr-tabs">${tabs.map(t=>`<button data-vt="${t[0]}" class="${V.tab===t[0]?'on':''}"><span class="g">${t[1]}</span>${t[2]}</button>`).join('')}</div>`;
  $('#vX').onclick=()=>{leaveScreen(el);};
  el.querySelectorAll('[data-vt]').forEach(b=>b.onclick=()=>{V.tab=b.dataset.vt;renderVillage();});
  el.querySelectorAll('canvas[data-w]').forEach(c=>portrait(c,c.dataset.w));
  if(V.tab==='dorf')villageHearth();
  const all=$('#vAll');if(all)all.onclick=()=>{if(!all.isConnected)return;const before=rewardSnapshot();let n=0;
    const now=Date.now();
    for(const p of V.plots){
      if(!p.t||!vRate(p))continue;
      const stock=vStock(p,now),whole=Math.floor(stock);
      if(!whole)continue;
      n+=whole;p.t=now-(stock-whole)*vInterval/vRate(p);
    }
    V.coins+=n;saveGame();renderVillage();if(n)showRewards(before,'Dorf-Ernte');else toast('Noch nichts zum Einsammeln');};
  el.querySelectorAll('[data-vb]').forEach(b=>b.onclick=()=>{const i=+b.dataset.vb,c=+b.dataset.c;if(!b.isConnected||!villageRewards[i]||V.coins<c)return;if(i===3)return villageRewards[i](c);V.coins-=c;villageRewards[i]();saveGame();toast('Gekauft');renderVillage();});
  el.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{if(!b.disabled&&b.isConnected)villPlot(+b.dataset.p);});
  el.querySelectorAll('[data-assign]').forEach(b=>b.onclick=()=>{if(!b.disabled&&b.isConnected)assignVillager(b.dataset.assign);});
}
function assignVillager(k){
  const V=S.vil;if(!S.owned[k]||V.plots.some(p=>p.w===k))return;
  const free=()=>V.plots.map((p,i)=>({p,i})).filter(({p})=>VB[p.b]?.[2]&&!p.w);
  modal('Gebäude zuweisen',`<ul class="list">${free().map(({p,i})=>`<li><button class="up" data-vassign="${i}">${villageIcon(p.b)}<span><b>${VB[p.b][0]}</b><small>${HEROES[k].el===VB[p.b][2]?'+50 % · passendes Element':'+15 % Produktion'}</small></span></button></li>`).join('')}</ul>`,b=>{
    b.querySelectorAll('[data-vassign]').forEach(x=>x.onclick=()=>{
      if(!x.isConnected||V.plots.some(p=>p.w===k))return;
      const slot=free().find(({i})=>i===+x.dataset.vassign);if(!slot)return;
      villageChange(()=>{slot.p.w=k;});closeModal();renderVillage();toast(HEROES[k].n+' zugewiesen');
    });
  });
}
function villPlot(i){const V=S.vil,p=V.plots[i],maxB=3+V.lv*2;
  if(!p.b){if(V.plots.filter(q=>q.b).length>=maxB){toast('Rathaus ausbauen für mehr Bauplätze.');return;}
    const opts=Object.keys(VB).filter(k=>k!=='rathaus'&&!V.plots.some(q=>q.b===k));
    modal('Gebäude bauen',`<ul class="list">${opts.map(k=>`<li><button class="up" style="width:100%" data-k="${k}">${villageIcon(k)}<span><b>${VB[k][0]}</b> ${VB[k][2]?ELEM[VB[k][2]].g:''}<small>${VB[k][4]} · Kosten 100 \ud83e\ude99</small></span></button></li>`).join('')}</ul>`,b=>b.querySelectorAll('[data-k]').forEach(x=>x.onclick=()=>{if(!x.isConnected||V.plots[i].b||V.plots.filter(q=>q.b).length>=3+V.lv*2||V.plots.some(q=>q.b===x.dataset.k))return;if(V.coins<100){toast('Nicht genug Dorfmünzen.');return;}villageChange(()=>{V.coins-=100;V.plots[i]={b:x.dataset.k,lv:1,w:null,t:VB[x.dataset.k][3]?Date.now():0};});closeModal();toast(VB[x.dataset.k][0]+' gebaut');renderVillage();}));return;}
  const d=VB[p.b],cost=Math.round(80*Math.pow(1.6,p.lv)),maxLv=p.b==='rathaus'?10:V.lv*2+1;
  modal(d[0],`<div class="card stack"><div class="row">${villageIcon(p.b)}<div class="grow"><b>Stufe ${p.lv}</b><div class="sm muted">${d[4]}</div></div></div>${vRate(p)?`<span class="sm num">Produktion: ${vRate(p).toFixed(0)} \ud83e\ude99 pro 10 min · Lager ${vCap()} h</span>`:''}${d[2]?`<span class="sm">Bewohner: ${p.w?HEROES[p.w].n:'keiner'} · bestes Element: ${ELEM[d[2]].g} ${ELEM[d[2]].n}</span>`:''}</div>
   <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn small" id="vUp" ${p.lv>=maxLv?'disabled':''}>${p.lv>=maxLv?(p.b==='rathaus'?'Maximal':'Erst Rathaus ausbauen'):'Ausbauen · '+cost+' \ud83e\ude99'}</button>${d[2]?'<button class="btn small blue" id="vW">Bewohner wählen</button>':''}</div>`,b=>{
   b.querySelector('#vUp').onclick=()=>{if(V.coins<cost){toast('Nicht genug Dorfmünzen.');return;}villageChange(()=>{V.coins-=cost;p.lv++;if(p.b==='rathaus')V.lv=p.lv;});closeModal();renderVillage();toast(d[0]+' Stufe '+p.lv);};
   const w=b.querySelector('#vW');if(w)w.onclick=()=>{const free=Object.keys(S.owned).filter(k=>!V.plots.some(q=>q.w===k)||p.w===k);
     modal('Bewohner wählen',`<ul class="list">${free.map(k=>`<li><button class="up" style="width:100%" data-k="${k}"><canvas width="80" height="80" data-w="${k}" style="width:40px;height:40px"></canvas><span><b>${HEROES[k].n}</b> ${ELEM[HEROES[k].el].g}<small>${HEROES[k].el===d[2]?'passendes Element: +50 %':'+15 %'}</small></span></button></li>`).join('')}</ul>`,b2=>{b2.querySelectorAll('canvas[data-w]').forEach(c=>portrait(c,c.dataset.w,'#29368c'));b2.querySelectorAll('[data-k]').forEach(x=>x.onclick=()=>{villageChange(()=>{p.w=x.dataset.k;});closeModal();renderVillage();});});};});
}
/* ================= WELTBOSS ================= */
const WB_ELS=['blitz','feuer','wasser','erde','eis','wind','licht','schatten'];
const WB_NAMES={blitz:'Ur-Donnerkong',feuer:'Ur-Salamander',wasser:'Ur-Seeschlange',erde:'Ur-Felsgolem',eis:'Ur-Mammut',wind:'Ur-Sandwurm',licht:'Ur-Phönix',schatten:'Ur-Hydra'};
const wbToday=()=>window.__wbEl||WB_ELS[Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)%8];
function startBoss(){if(window.BE3D&&BE3D.ready){const el=wbToday();S.wb.tries--;const st=stats(),h=heroOf();const fa={};Object.keys(S.fa).forEach(k=>{if(faOf(k))fa[k]={q:S.fa[k].q,st:S.fa[k].st,mul:faPower(k)};});
    $('#meta').classList.add('off');BE3D.boss({mountKey:XIMG[S.extra.veh]||null,cskin:csk(),sups:S.sup.filter(Boolean).map(k=>HEROES[k]&&HEROES[k].m3).filter(Boolean),cs:combatStats(),bp:bpForBattle(),el,w:WB_ELS.indexOf(el),name:WB_NAMES[el],hero:h.m3||'schimpanse',st,fa,weaponRar:S.weapon.rar,onEnd:wbEnd});return;}
  startBoss2D();}
function wbEnd(r){$('#meta').classList.remove('off');if(r.quit){render();return;}dq(6);week(2);addPxp(30);const dmg=Math.round(r.dmg);const nb=dmg>S.wb.best;if(nb)S.wb.best=dmg;
  const rank=dmg>82e3?1:dmg>64e3?2:dmg>45e3?4:dmg>30e3?7:dmg>15e3?24:61;const dia=rank<=3?300:rank<=10?150:rank<=50?80:40;S.dia+=dia;const kern=Math.max(3,Math.round(dmg/5000));S.kerne+=kern;saveGame();render();
  const d=document.createElement('div');d.id='resOver';d.innerHTML=`<div class="over"><div class="ocard"><h3 style="color:var(--gold)">Zeit um!</h3><span class="sm muted">${WB_NAMES[wbToday()]} · 2 Minuten</span><div class="card stack" style="text-align:left"><div class="row"><span class="grow">Schaden</span><b class="num">${fmt(dmg)}</b></div><div class="row"><span class="grow">Bestwert heute</span><b class="num">${fmt(S.wb.best)} ${nb?'· neu!':''}</b></div><div class="row"><span class="grow">Platz (geschätzt)</span><b class="num">#${rank}</b></div><div class="row"><span class="grow">Belohnung</span><b class="num">+${dia} \ud83d\udc8e · +${kern} \ud83c\udf00 Elementkerne</b></div></div><span class="sm muted">Abgerechnet wird um Mitternacht nach dem höchsten Schaden des Tages.</span><button class="btn gold" id="ovOk">Weiter</button></div></div>`;
  $('#phone').appendChild(d);d.querySelector('#ovOk').onclick=()=>{d.remove();render();MODALS.weltboss();};}
function startBoss2D(){
  const el=wbToday(),E=ELEM[el];S.wb.tries--;
  startBattle();B.mode='boss';$('#bAuto').hidden=false;B.blds=[];B.timer=120;B.dmgTotal=0;B.coins=[];B.bullets=[];B.coinT=0;B.xp=0;B.xpNeed=5;B.pat={k:'stand',t:2,cd:0,ang:0};B.bel=E;
  B.enemies=[{x:180,y:230,type:'b',isBoss:1,hp:1e12,max:1e12,r:34,spd:45,dmg:30,col:shade(E.c,-110),hi:E.c,leg:'#222',ph:0,flash:0,atkT:0,gold:0}];
  $('#hBaseL').textContent='Restzeit';$('#hGoldL').textContent='Schaden';$('#buildGoldIcon').classList.remove('building');setPhase('fight');
  toast(WB_NAMES[el]+': 2 Minuten, so viel Schaden wie möglich!');
}
function coinType(){const el=120-B.timer,p=Math.random();const g=el<40?[.8,.98]:el<80?[.55,.9]:[.4,.8];return p<g[0]?0:p<g[1]?1:2;}
const COIN=[['#5fd068',1],['#4cc2ff',3],['#ffc93a',8]];
function updateBoss(dt){
  B.t+=dt;const h=B.hero;B.timer-=dt;if(B.timer<=0){B.timer=0;endBoss();return;}
  const bo=B.enemies.find(e=>e.isBoss);
  // Held
  if(h.dead>0){h.dead-=dt;if(h.dead<=0){h.hp=h.max;toast('Held wieder bereit, volle HP');}}
  let mx=0,my=0;
  if(joy){const dx=joy.x-joy.sx,dy=joy.y-joy.sy,l=Math.hypot(dx,dy);if(l>4){mx=dx/Math.max(l,30);my=dy/Math.max(l,30);}}
  if(keys.a||keys.arrowleft)mx=-1;if(keys.d||keys.arrowright)mx=1;if(keys.w||keys.arrowup)my=-1;if(keys.s||keys.arrowdown)my=1;
  if(B.auto&&!joy&&!mx&&!my){let tx=null,ty=null;const c=B.coins.slice().sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y))[0];
    const dB=Math.hypot(bo.x-h.x,bo.y-h.y);
    if(dB<110){tx=h.x+(h.x-bo.x);ty=h.y+(h.y-bo.y);}else if(c){tx=c.x;ty=c.y;}else if(dB>180){tx=bo.x;ty=bo.y;}
    if(tx!==null){const d=Math.hypot(tx-h.x,ty-h.y)||1;mx=(tx-h.x)/d;my=(ty-h.y)/d;}
    if(h.s1<=0)castOne();if(h.ult>=100)castUlt();}
  const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l;}h.walk=l>.1;if(mx)h.face=mx<0?-1:1;
  const hs=h.dead>0?60:130;h.x=clamp(h.x+mx*hs*dt,20,WW-20);h.y=clamp(h.y+my*hs*dt,60,WH-30);
  h.cd-=dt;if(h.cd<=0&&h.dead<=0){if(heroAttack())h.cd=1/h.aspd;else h.cd=.1;}
  faUpdate(dt);h.s1=Math.max(0,h.s1-dt);h.cast=Math.max(0,h.cast-dt);h.hitT=Math.max(0,h.hitT-dt);
  const hurt=d=>{if(h.dead>0||h.hitT>0)return;h.hp-=d;h.hitT=.35;if(h.hp<=0){h.hp=0;h.dead=4;toast('Held erschöpft · 4 s kein Angriff');}};
  // Boss-Muster
  B.pat.t-=dt;bo.flash=Math.max(0,bo.flash-dt);
  if(B.pat.t<=0){const k=pick(['move','stand','spawn','shoot','spin','shoot']);B.pat={k,t:{move:3,stand:2,spawn:1.2,shoot:3,spin:4}[k],cd:0,ang:Math.random()*6,tx:rnd(70,290),ty:rnd(140,360)};
    if(k==='spawn'){for(let i=0;i<4;i++){const a=i/4*6.28;B.enemies.push({x:bo.x+Math.cos(a)*50,y:bo.y+Math.sin(a)*50,type:'n',hp:180+(120-B.timer)*4,max:180+(120-B.timer)*4,r:9,spd:55,dmg:12,col:shade(B.bel.c,-90),hi:B.bel.c,leg:'#222',ph:i,flash:0,atkT:0,gold:0});}toast('Der Boss ruft Helfer!');}}
  if(B.pat.k==='move'){const d=Math.hypot(B.pat.tx-bo.x,B.pat.ty-bo.y);if(d>4){bo.x+=(B.pat.tx-bo.x)/d*bo.spd*dt;bo.y+=(B.pat.ty-bo.y)/d*bo.spd*dt;}}
  if(B.pat.k==='shoot'){B.pat.cd-=dt;if(B.pat.cd<=0){B.pat.cd=.8;B.pat.ang+=.26;for(let i=0;i<12;i++){const a=B.pat.ang+i/12*6.283;B.bullets.push({x:bo.x,y:bo.y,vx:Math.cos(a)*115,vy:Math.sin(a)*115});}}}
  if(B.pat.k==='spin'){B.pat.ang+=dt*2.4;for(let i=0;i<3;i++){const a=B.pat.ang+i*2.094,ox=bo.x+Math.cos(a)*95,oy=bo.y+Math.sin(a)*95;if(Math.hypot(ox-h.x,oy-(h.y-14))<22)hurt(22);}}
  if(Math.hypot(bo.x-h.x,bo.y-h.y)<bo.r+14)hurt(30);
  // Helfer
  for(const e of B.enemies){if(e.isBoss||e.hp<=0)continue;e.flash=Math.max(0,e.flash-dt);const d=Math.hypot(h.x-e.x,h.y-e.y)||1;if(d>e.r+14){e.x+=(h.x-e.x)/d*e.spd*dt;e.y+=(h.y-e.y)/d*e.spd*dt;}else hurt(e.dmg);}
  for(const e of B.enemies)if(!e.isBoss&&e.hp<=0&&!e.dead){e.dead=1;B.fx.push({k:'pop',x:e.x,y:e.y,t:.35,r:e.r});B.coins.push({x:e.x,y:e.y,c:Math.random()<.7?1:2});}
  B.enemies=B.enemies.filter(e=>e.isBoss||!e.dead);
  // Geschosse
  B.bullets.forEach(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt;if(Math.hypot(b.x-h.x,b.y-(h.y-14))<12){b.dead=1;hurt(16);}});
  B.bullets=B.bullets.filter(b=>!b.dead&&b.x>-20&&b.x<WW+20&&b.y>-20&&b.y<WH+20);
  // Münzen
  B.coinT-=dt;if(B.coinT<=0){B.coinT=.8;if(B.coins.length<14)B.coins.push({x:rnd(30,330),y:rnd(90,560),c:coinType()});}
  B.coins=B.coins.filter(c=>{if(Math.hypot(c.x-h.x,c.y-(h.y-8))<30){B.xp+=COIN[c.c][1];return false;}return true;});
  if(B.xp>=B.xpNeed&&!$('#bOver').innerHTML){B.xp-=B.xpNeed;B.xpNeed=Math.round(B.xpNeed*1.35);showFaChoice();}
  B.fx.forEach(f=>f.t-=dt);B.fx=B.fx.filter(f=>f.t>0);B.fl.forEach(f=>{f.t-=dt;f.y-=28*dt;});B.fl=B.fl.filter(f=>f.t>0);
  $('#pcd1').style.transform='scaleY('+(h.s1/h.s1max)+')';$('#pcdU').style.transform='scaleY('+(1-h.ult/100)+')';$('#sUlt').classList.toggle('ready',h.ult>=100);
  updHud();
}
function drawBossLayer(c){const E=B.bel;c.fillStyle=E.c+'22';c.fillRect(0,0,WW,WH);c.strokeStyle=E.c+'66';c.lineWidth=3;c.setLineDash([8,8]);c.beginPath();c.arc(180,260,150,0,7);c.stroke();c.setLineDash([]);
  B.coins.forEach((k,i)=>{const col=COIN[k.c][0],bob=Math.sin(B.t*4+i)*2;c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(k.x,k.y+7,7,3,0,0,7);c.fill();const g=c.createRadialGradient(k.x-2,k.y-3+bob,1,k.x,k.y+bob,8);g.addColorStop(0,'#fff');g.addColorStop(.4,col);g.addColorStop(1,shade(col,-70));c.fillStyle=g;circ(c,k.x,k.y+bob,k.c===2?8:6.5);});
  B.bullets.forEach(b=>{c.fillStyle=E.c;c.shadowColor=E.c;c.shadowBlur=8;circ(c,b.x,b.y,5);c.shadowBlur=0;});
  const bo=B.enemies.find(e=>e.isBoss);
  if(B.pat.k==='spin')for(let i=0;i<3;i++){const a=B.pat.ang+i*2.094;c.fillStyle=E.c;c.shadowColor=E.c;c.shadowBlur=14;circ(c,bo.x+Math.cos(a)*95,bo.y+Math.sin(a)*95,12);c.shadowBlur=0;}
  if(B.pat.k==='shoot'||B.pat.k==='spin'){c.strokeStyle='rgba(255,90,90,.35)';c.lineWidth=2;c.beginPath();c.arc(bo.x,bo.y,bo.r+10+Math.sin(B.t*10)*3,0,7);c.stroke();}
  c.fillStyle='#fff';c.font='bold 12px Nunito';c.textAlign='center';c.fillText(WB_NAMES[WB_ELS.find(k=>ELEM[k]===E)],bo.x,bo.y-bo.r-16);}
function endBoss(){
  if(B.over)return;B.over=true;dq(6);week(2);addPxp(30);const dmg=Math.round(B.dmgTotal);const nb=dmg>S.wb.best;if(nb)S.wb.best=dmg;
  const rank=dmg>82e3?1:dmg>64e3?2:dmg>45e3?4:dmg>30e3?7:dmg>15e3?24:61;const dia=rank<=3?300:rank<=10?150:rank<=50?80:40;S.dia+=dia;const kern=Math.max(3,Math.round(dmg/5000));S.kerne+=kern;
  $('#bOver').innerHTML=`<div class="over"><div class="ocard"><h3 style="color:var(--gold)">Zeit um!</h3><span class="sm muted">${WB_NAMES[wbToday()]} · 2 Minuten</span><div class="card stack" style="text-align:left"><div class="row"><span class="grow">Schaden</span><b class="num">${fmt(dmg)}</b></div><div class="row"><span class="grow">Bestwert heute</span><b class="num">${fmt(S.wb.best)} ${nb?'· neu!':''}</b></div><div class="row"><span class="grow">Platz (geschätzt)</span><b class="num">#${rank}</b></div><div class="row"><span class="grow">Belohnung</span><b class="num">+${dia} \ud83d\udc8e · +${kern} \ud83c\udf00 Elementkerne</b></div></div><span class="sm muted">Abgerechnet wird um Mitternacht nach dem höchsten Schaden des Tages.</span><button class="btn gold" id="ovOk">Weiter</button></div></div>`;
  $('#ovOk').onclick=()=>{cancelAnimationFrame(raf);B=null;$('#battle').classList.add('hidden');$('#bOver').innerHTML='';render();MODALS.weltboss();};
}
function endBattle(win,quit){
  if(!B||B.over)return;B.over=true;closeBMenu();
  if(quit){cancelAnimationFrame(raf);B=null;$('#battle').classList.add('hidden');$('#bOver').innerHTML='';render();return;}
  let html;const key=S.ch+'-'+S.lvl,wv=B.wave||0,got=win?3:wv>=5?3:wv>=4?2:wv>=3?1:0,prev=S.lvChests[key]||0,newC=Math.max(0,got-prev);
  const CHR=[['\ud83d\udcb0','Gold & Schmiedesteine',()=>{S.gold+=2000+S.ch*300;S.stones+=3;}],['\ud83d\udcdc','Fähigkeiten-Tickets & Elementkerne',()=>{S.faT+=2;S.kerne+=2;}],['\ud83d\udc8e','Diamanten & Rüstungschance',()=>{S.dia+=15;}]];
  for(let i=prev;i<got;i++)CHR[i][2]();if(got>prev)S.lvChests[key]=got;
  const chestRow=`<div class="row" style="justify-content:center;gap:10px;font-size:30px">${[0,1,2].map(i=>`<span style="${i<got?'':'filter:grayscale(1);opacity:.35'}" title="${CHR[i][1]}">\ud83c\udf81</span>`).join('')}</div><span class="sm muted">${newC?'+'+newC+' neue Truhe'+(newC>1?'n':'')+': '+CHR.slice(prev,got).map(c=>c[0]+' '+c[1]).join(' · '):got?'Diese Truhen hast du schon':'Erreiche Welle 3 für die erste Truhe'}</span>`;
  if(win)ft('win');let chUp=0;if(!win)S.spirit[key]=(S.spirit[key]||0)+1;
  if(win){delete S.spirit[key];const g=1800+S.lvl*150;S.gold+=g;S.faT+=2;S.lvl++;if(S.lvl>lvPer(S.ch)){S.lvl=1;S.ch++;chUp=1;addPxp(100*(S.ch-1));}dq(0);
    html=`<div class="over"><div class="ocard"><h3 style="color:var(--gold)">Sieg!</h3><span class="sm muted">Boss besiegt · Level geschafft</span>${chestRow}<div class="card stack" style="text-align:left"><div class="row"><span class="grow">Gold</span><b class="num">+${fmt(g)}</b></div><div class="row"><span class="grow">Fähigkeiten-Tickets</span><b class="num">+2</b></div><div class="row"><span class="grow">Spieler-EP beim Start</span><b class="num">+${5*epSta()}</b></div>${chUp?`<div class="row"><span class="grow">Kapitel geschafft: Bonus-EP</span><b class="num">+${100*(S.ch-1)}</b></div>`:''}<div class="row"><span class="grow">Patrouille-Rate</span><b class="num" style="color:var(--leaf)">▲ höher</b></div></div><button class="btn gold" id="ovOk">Weiter</button></div></div>`;}
  else html=`<div class="over"><div class="ocard"><h3 style="color:var(--danger)">Lager gefallen</h3><span class="sm muted">Welle ${wv} erreicht · die 5 Ausdauer haben trotzdem ${5*epSta()} Spieler-EP gebracht.</span><span class="sm" style="color:var(--gold)">\ud83d\udd25 Kampfgeist: beim nächsten Versuch +${Math.round(spiritOf()*100)} % ATK und HP (max. +30 %)</span>${chestRow}<span class="sm muted">Was kann ich verbessern?</span><div class="card stack sm" style="text-align:left"><span>• Rüstung aufwerten und Juwelen einsetzen</span><span>• Baue früher eine Goldmine und 2 Türme an den Weg</span><span>• Ein Unterstützer-Held bringt +10 % Werte</span></div><button class="btn" id="ovOk">Zurück</button></div></div>`;
  $('#bOver').innerHTML=html;$('#ovOk').onclick=()=>{cancelAnimationFrame(raf);B=null;$('#battle').classList.add('hidden');$('#bOver').innerHTML='';render();};
}

/* ---------- Spielstand ---------- */
const SAVE_KEY='be_meta_v1';
let saveBlocked=false,knownSave=null,saveWarning=null;

// Auch vor pagehide direkt vergleichen. Das storage-Ereignis aus einem
// anderen Tab kann noch ausstehen, wenn das Handy die Seite schlafen legt.
function currentSave(){
  if(localStorage.getItem(SAVE_KEY)===knownSave)return true;
  saveBlocked=true;
  if(!$('#saveConflict')){
    const box=document.createElement('dialog');
    box.id='saveConflict';
    box.setAttribute('aria-labelledby','saveTitle');
    box.setAttribute('aria-describedby','saveInfo');
    box.innerHTML=`<img src="img/i_shield.webp" alt="">
      <h2 id="saveTitle">Spielstand geschützt</h2>
      <p id="saveInfo">Ein anderer Tab hat den Spielstand geändert. Dieser Tab speichert deshalb nicht mehr.</p>
      <p>Beim Neuladen gehen ungespeicherte Änderungen in diesem Tab verloren.</p>
      <button type="button">Aktuellen Stand laden</button>`;
    box.addEventListener('cancel',e=>e.preventDefault());
    box.querySelector('button').onclick=()=>location.reload();
    document.body.appendChild(box);
    box.showModal();
  }
  return false;
}
function saveGame(){
  if(!S.starterReady||saveBlocked)return;
  try{
    if(!currentSave())return;
    S.lastSeen=Date.now();
    const data=JSON.stringify(S);
    localStorage.setItem(SAVE_KEY,data);
    knownSave=data;
    if(saveWarning){saveWarning.remove();saveWarning=null;}
  }catch(e){
    // Eine kurze Meldung kann hinter einem Dialog oder im Kampf unbemerkt bleiben.
    if(!saveWarning){
      saveWarning=document.createElement('div');
      saveWarning.id='saveWarning';
      saveWarning.setAttribute('role','alert');
      saveWarning.textContent='Nicht gespeichert · Browserspeicher prüfen';
      $('#phone').prepend(saveWarning);
      toast('Speichern fehlgeschlagen. Prüfe deinen Browserspeicher.');
    }
  }
}
function checkSave(){
  if(saveBlocked)return;
  try{currentSave();}catch(e){/* Der nächste Speicherversuch meldet Speicherfehler. */}
}
addEventListener('storage',e=>{if(e.key===SAVE_KEY||e.key===null)checkSave();});
addEventListener('pageshow',e=>{if(e.persisted)checkSave();});
function loadGame(){try{knownSave=localStorage.getItem(SAVE_KEY);if(!knownSave)return false;const o=JSON.parse(knownSave);
    if(!o||!o.fa||!o.owned||!HEROES[o.main])throw Error('Spielstand ungültig');
    // Alte Spielstände haben kein Kennzeichen. Im Zweifel Fortschritt erhalten.
    if(o.starterReady===false)return false;
    Object.keys(o).forEach(k=>{S[k]=o[k];});S.starterReady=true;
    if(S.extra?.veh==='Gewitterwolke')S.glCloud=true;S.pev.hammerShards??=0;S.pev.forgeFrame??=false;
    // Bis Version 136 waren 1/100 und 23/50 feste Anzeigen. Alte Balken beibehalten.
    S.storyKills=o.storyKills??1;
    S.forgedItems=o.forgedItems??23;
    // alte Fähigkeiten-Schlüssel übernehmen
    const MAPK={welle:'flut',schild:'nova',puls:'stoss'};Object.keys(S.fa).forEach(k=>{if(MAPK[k]){S.fa[MAPK[k]]=S.fa[k];delete S.fa[k];}if(!faOf(k)&&!MAPK[k])delete S.fa[k];});return true;}catch(e){
    saveBlocked=true;
    setTimeout(()=>toast('Spielstand nicht lesbar. Speichern zum Schutz deaktiviert.'),500);
    return false;
  }}
setInterval(saveGame,4000);addEventListener('pagehide',saveGame);addEventListener('visibilitychange',()=>{if(document.hidden)saveGame();});
function resetGame(){
  // Ein unlesbares Profil darf nach Bestätigung weiterhin gelöscht werden.
  if($('#saveConflict'))return;
  try{
    if(!currentSave())return;
    localStorage.removeItem(SAVE_KEY);
  }catch(e){toast('Spielstand konnte nicht gelöscht werden.');return;}
  saveBlocked=true;
  try{localStorage.removeItem('be_prog');}catch(e){}
  location.reload();
}

/* ---------- Story im 3D-Kampf ---------- */
function goalBar(value,total){
  const progress=Math.min(value,total);
  return `<span class="goalBar" aria-hidden="true"><i style="width:${100*progress/total}%"></i></span>`;
}
function faDetail(k,tab,upgraded=false){
  const fd=faOf(k),owned=!!S.fa[k],f=S.fa[k]||{st:0,q:-1},el=ELEM[fd[2]];
  const need=100*(f.st+1)*(f.q+1),qc=owned?QUAL[f.q][1]:el.c;
  const progress=!owned?'':f.st>=5?'<div class="skillProgress"><b>Maximale Sterne erreicht</b></div>':
    `<div class="skillProgress"><div class="row"><b>Sammelfortschritt</b><span class="num">${f.fr} / ${need}</span></div>
      <div class="fa-fr big" role="progressbar" aria-label="Fragmente zum Sternenaufstieg" aria-valuenow="${Math.min(f.fr,need)}" aria-valuemax="${need}"><i style="width:${Math.min(100,f.fr/need*100)}%"></i><span>${f.fr>=need?'Aufwerten bereit':'Noch '+(need-f.fr)+' Fragmente'}</span></div>
      <button class="btn gold" id="star" ${f.fr<need?'disabled':''}>Aufwerten · ★${f.st+1}</button></div>`;
  const pair=COMBOS.find(c=>c[1]===k||c[2]===k);
  const partner=pair[1]===k?pair[2]:pair[1];
  const rows=tab==='q'?faQEff(k).map((r,i)=>`<div class="fd-r ${i<=f.q?'on':''}" style="--rc:${QUAL[i][1]}"><span class="fd-b">${r[0]}</span><span class="fd-t">${r[1]}</span>${i>f.q?'<span class="fd-l">\ud83d\udd12</span>':''}</div>`).join('')
    :faSEff(k).map(r=>`<div class="fd-r ${r[0]<=f.st?'on':''} ${r[2]?'sp':''}" style="--rc:${r[2]?'#ffb02e':'#8a7a5a'}"><span class="fd-b">${'★'.repeat(r[0])}</span><span class="fd-t">${r[2]?'<b>✦ Besonders:</b> ':''}${r[1]}</span>${r[0]>f.st?'<span class="fd-l">\ud83d\udd12</span>':''}</div>`).join('');
  modal(fd[1],`<div class="fd-h ${upgraded?'skillUp':''}" style="--qc:${qc};--el:${el.c}">
    <span class="fd-i"><img src="img/ab_${k}.webp" alt=""><i>${el.g}</i></span>
    <div class="grow"><b class="fd-n">${fd[1]}</b>
      <div class="fa-st">${[0,1,2,3,4].map(j=>`<i class="${j<f.st?'on':''}">★</i>`).join('')}</div>
      <div class="fd-tags"><span>${owned?QUAL[f.q][0]:'Vorschau'}</span><span>${fd[5]==='AoE'?'Fläche':fd[5]}</span><span>${el.n}</span></div>
    </div></div>
   <div class="skillEffect">${fd[4]}</div>
   <div class="skillPower">${owned?'Stärke im Kampf ×'+faPower(k).toFixed(2).replace('.',',')+(fd[2]===heroOf().el?' · Heldenelement':''):'Noch nicht gezogen · Erhältlich bei den Fähigkeiten-Ziehungen'}</div>
   ${progress}
   <div class="skillPair"><img src="img/ab_${partner}.webp" alt=""><div><b>${pair[0]} mit ${faOf(partner)[1]}</b><br>Beide im Kampf auf Stufe 3 · +25 % Schaden</div></div>
   <div class="seg"><button data-t="q" class="${tab==='q'?'on':''}">Qualitäts-Effekte</button><button data-t="s" class="${tab==='s'?'on':''}">Sterne-Effekte</button></div>
   <div class="fd-list">${rows}</div>
   ${!owned||tab!=='q'?'':f.q>=2?'<p class="sm muted" style="text-align:center">Maximale Qualität erreicht</p>':`<p class="sm muted" style="text-align:center">Nächste Qualität: <b style="color:${QUAL[f.q+1][1]}">${QUAL[f.q+1][0]}</b> – einmal in dieser Qualität ziehen</p>`}`,b=>{
     b.querySelectorAll('[data-t]').forEach(x=>x.onclick=()=>faDetail(k,x.dataset.t));
     const s=b.querySelector('#star');
     if(s)s.onclick=()=>{
       if(!s.isConnected||f.fr<need||f.st>=5)return;
       f.fr-=need;f.st++;saveGame();window.SFX?.reward();
       const view=$('#view');
       if(view.querySelector('.fa-grid')){
         const y=view.scrollTop;
         render();view.scrollTop=y;
       }
       toast(fd[1]+' jetzt '+f.st+'★'+(f.st%2===0||f.st===5?' · Sondereffekt frei!':''));
       faDetail(k,'s',true);
     };
   });
}
function faPower(k){const f=S.fa[k];if(!f)return 1;const el=faOf(k)[2];return QUAL[f.q][2]*(1+FA_STD[f.st])*(1+faLv()*0.01)*(1+0.05*S.sup.filter(x=>x&&HEROES[x].el===el).length);}
/* ---------- Prüfungskämpfe in 3D (Turm, Dungeons) ---------- */
function faForBattle(){const fa={};Object.keys(S.fa).forEach(k=>{if(faOf(k))fa[k]={q:S.fa[k].q,st:S.fa[k].st,mul:faPower(k)};});return fa;}
function startTrial(c){if(!window.BE3D||!BE3D.ready||!BE3D.trial)return false;closeModal();cancelAnimationFrame(pvRAF);const h=heroOf();$('#meta').classList.add('off');
  BE3D.trial({mountKey:XIMG[S.extra.veh]||null,cskin:csk(),sups:S.sup.filter(Boolean).map(k=>HEROES[k]&&HEROES[k].m3).filter(Boolean),cs:combatStats(),st:stats(),req:c.req,fa:faForBattle(),hero:h.m3||'schimpanse',w:c.w,lv:c.lv,weaponRar:S.weapon.rar,title:c.title,short:c.short,icon:c.icon,waves:c.waves,
    onEnd:r=>{$('#meta').classList.remove('off');if(r.quit){render();toast('Kampf verlassen');if(c.back)c.back();return;}const rew=c.done(r);saveGame();render();
      const d=document.createElement('div');d.id='resOver';
      d.innerHTML=r.win?`<div class="over win">${winDeco()}<div class="ocard wcard"><div class="wbig">SIEG!</div><div class="wsub">${c.title}</div><span class="sm muted">${r.kills} Gegner besiegt</span><div class="card stack wrew" style="text-align:left">${rew.map(x=>`<div class="row"><span class="grow">${x[0]}</span><b class="num">${x[1]}</b></div>`).join('')}</div><button class="btn gold wgo" id="ovOk">Weiter</button></div></div>`
        :`<div class="over"><div class="ocard"><h3 style="color:var(--danger)">Niederlage</h3><span class="sm muted">${c.title} · ${r.kills} Gegner besiegt</span><div class="card stack sm" style="text-align:left"><span>• Rüstung, Juwelen und Begleiter machen dich stärker (empfohlen ${fmt(c.req)} KK)</span><span>• Fähigkeiten mit hoher Qualität verdoppeln den Schaden</span></div><button class="btn" id="ovOk">Zurück</button></div></div>`;
      $('#phone').appendChild(d);if(r.win&&window.SFX)setTimeout(()=>SFX.reward(),500);d.querySelector('#ovOk').onclick=()=>{d.remove();render();if(c.back)c.back();};}});return true;}
function trialWaves(n,base,extra,boss){const W=[];for(let i=0;i<n;i++){const L=[];for(let k=0;k<base+i;k++)L.push('normal');extra.forEach(([t,c])=>{for(let k=0;k<c+Math.floor(i/2);k++)L.push(t);});if(i===n-1&&boss)L.push(boss);W.push(L);}return W;}
function enterStory(){
  if($('#meta').classList.contains('off'))return;
  closeCoach();
  if(!window.BE3D?.ready){toast('Der 3D-Kampf lädt noch …');return;}
  staTick();
  if(S.sta<5){render();MODALS.staBuy();return;}
  spendEnergy(5);
  const entryXP=5*epSta(),entryLevels=addPxp(entryXP,true);
  refreshTop();week(1);eventProgress(S.ev,1);saveGame();closeModal();cancelAnimationFrame(pvRAF);const st=stats(),h=heroOf();const fa={};Object.keys(S.fa).forEach(k=>{if(faOf(k))fa[k]={q:S.fa[k].q,st:S.fa[k].st,mul:faPower(k)};});
  $('#meta').classList.add('off');
  BE3D.story({duo:storyDuo(),form:formRank(S.main),mountKey:XIMG[S.extra.veh]||null,cskin:csk(),sups:S.sup.filter(Boolean).map(k=>HEROES[k]&&HEROES[k].m3).filter(Boolean),cs:combatStats(),bp:bpForBattle(),ch:S.ch,lvl:S.lvl,w:(S.ch-1)%8,l:S.lvl-1,cycle:Math.floor((S.ch-1)/8),hero:h.m3||'schimpanse',el:h.el,st,req:reqKK(S.ch,S.lvl),spirit:spiritOf(),fa,weaponRar:S.weapon.rar,auto:!!S.autoBau,onEnd:r=>storyEnd({...r,entryXP,entryLevels})});}
function winDeco(count=40){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return '';
  const C=['#ffd24a','#ff7a3a','#5fd0ff','#9ff07a','#ff5fa8','#ffffff'];let h='<div class="wrays"></div><div class="wglow"></div>';
  for(let i=0;i<count;i++)h+=`<i class="cf" style="left:${Math.random()*100}%;--d:${(Math.random()*2.5).toFixed(2)}s;--t:${(2.4+Math.random()*1.8).toFixed(2)}s;--c:${C[i%C.length]};--r:${Math.random()*360|0}deg;--w:${6+Math.random()*6|0}px"></i>`;return h;}
function showResult(html,world){const d=document.createElement('div');
  if(window.SFX&&/over win/.test(html))setTimeout(()=>{if(d.isConnected){SFX.reward();if(world!=null)SFX.refrain(world,0,true);}},500);
  d.id='resOver';d.innerHTML=html;$('#phone').appendChild(d);d.querySelector('#ovOk').onclick=()=>{d.remove();render();};}
function chapterAction(key){
  const helm=S.gear[0];
  if(key==='1-1'&&canUp(helm))return `Helm +${helm.lvl+1} · ${fmt(goldCost(helm))} Gold · ${upCost(helm)} Steine`;
  if(key==='1-10'&&friendPending())return 'Hinter dem Tor nachsehen';
  return '';
}
function heroMood(){
  const m=heroOf().m3;
  if(['ente','otter','pinguin','hase','lamm','fennek'].includes(m))return 'hop';
  if(['gorilla','eisbaer','wildschwein','nashorn','schimpanse','mandrill'].includes(m))return 'salute';
  return 'sway';
}
const victoryVoices={
  schimpanse:{
    retry:'Weißt du noch, wie ich gezittert hab? Jetzt zittert der Boden!',
    close:'Ich hab dein Herz durch den Donner gehört.',
    safe:['Kein Kratzer! Gib mir fünf!','Psst. Im Lager schlafen noch alle.','Nur mein Fell steht unter Strom.','Das Tor steht. Mein Haar auch.'],
    road:['Der Wald klopft zurück. Hörst du?','Komm, wir trommeln die andern zusammen!','Ein Blitz für dich, einer für mich!']
  },
  panda:{
    retry:'Die Glut war noch da. Du hast sie gesehen!',
    close:'Puh. Ich dachte schon, die Glut geht aus.',
    safe:['Das Lager ist heil. Zeit für Tee!','Nicht mal die Decken sind angesengt!','Die Glut reicht noch bis morgen.','Siehst du den Rauch? Sie kochen schon!'],
    road:['Ein bisschen Ruß steht dir.','Meine Pfoten sind noch ganz warm.','Ich trag die Glut. Du zeigst den Weg.']
  },
  ente:{
    retry:'Mit dir schwimmt sich’s leichter!',
    close:'Fast hätten wir ein Boot gebraucht.',
    safe:['Alle trocken? Dann darf ich jetzt planschen!','Kein Tropfen im Zelt. Versprochen!','Sogar die Kleinsten sind noch trocken.','Das Lager steht. Wer kommt baden?'],
    road:['Meine Federn trocknen unterwegs.','Ich schwimm vor. Halt dich fest!','War das dein Bauch oder ein Frosch?']
  }
};
function victoryLine(boss,r,key){
  const id=heroOf().m3,v=victoryVoices[id];
  if(S.spirit[key])return v?.retry||'Diesmal haben wir’s geschafft!';
  if(r.base<=.25)return v?.close||'Das war knapp. Bleib bei mir.';
  const voice={
    schimpanse:['Hast du gehört, wie laut ich war?','Diesmal hat der Donner sich vor uns versteckt!'],
    panda:['Ein Funke mehr fürs Lagerfeuer!','Heute Nacht bleibt das ganze Dorf warm.'],
    ente:['Keiner ist nass geworden. Fast.','Auch kleine Flügel tragen uns weit.'],
    erdmann:['Ich sehe schon den nächsten Hügel!','Von hier oben wirkt er winzig.'],
    pinguin:['Die letzte Kurve war Absicht.','Und jetzt auf dem Bauch nach Hause!'],
    hase:['Meine Ohren klingeln noch.','Hörst du das? Die Vögel sind zurück.'],
    lamm:['Ein bisschen Ruß in der Wolle.','Heute zähl ich Sterne statt Sorgen.'],
    waschbaer:['Ich hab die Karte wieder!','Den Weg zurück kenn ich auswendig.'],
    mandrill:['Du hast den Takt gehalten!','Die Trommeln hört man bis ins Dorf.'],
    luchs:['Ich hab die Spur noch.','Nur noch unsere Spuren im Staub.'],
    otter:['Mein Glücksstein hat geholfen.','Komm, wir lassen Steine springen!'],
    wildschwein:['Ein Kratzer mehr am Hauer.','Der Weg ist frei für die Kleinen.'],
    polarfuchs:['Du hast Schnee auf der Nase.','Endlich wieder leise Schritte.'],
    fennek:['Der Wind dreht sich. Riechst du’s?','Der Sand singt wieder.'],
    hirsch:['Die Lichtung ist wieder sicher.','Das erste Grün sprießt schon.'],
    wolf:['Das Rudel hat uns gehört.','Heute Nacht schlaf ich auch mal.'],
    gorilla:['Komm, schlag ein!','Jetzt trag ich dich nach Hause.'],
    loewe:['Mein Brüllen hallt noch nach.','Hör mal, das Dorf brüllt zurück!'],
    krokodil:['Kein Kratzer am Panzer. Fast.','Jetzt ist der Fluss wieder frei.'],
    nashorn:['Gut, dass du hinter mir warst.','Mein Horn steckt noch im Fels!'],
    eisbaer:['Zeit für eine Schneepause.','Das Eis trägt uns beide.'],
    drache:['Der Wind trägt uns weiter.','Von oben seh ich schon das Dorf.'],
    tiger:['Ganz leise. Pfote für Pfote.','Ich spür die Sonne wieder.'],
    werwolf:['Der Mond läuft mit uns.','Für heute darf der Mond schlafen.']
  }[id];
  if(!boss&&S.lvl!==1){
    const lines=r.base>=1?v?.safe:v?.road;
    if(lines)return lines[(S.lvl-2+S.ch-1)%lines.length];
    if(S.lvl%2===0&&greetings[id])return greetings[id];
  }
  return voice?voice[boss?1:0]:'Wir haben es zusammen geschafft!';
}
function storyEnd(r){calendar();$('#meta').classList.remove('off');saveGame();
  if(r.quit){render();toast(r.entryLevels?'Spielerlevel '+S.lv+' erreicht · Belohnung erhalten':'Level verlassen');return;}
  S.storyKills+=Math.max(0,r.kills|0);
  contribute(0,Math.max(0,r.kills|0));
  const win=r.win,key=S.ch+'-'+S.lvl,half=Math.ceil(r.waves/2),got=win?3:r.wave>=r.waves?2:r.wave>=half+1?1:0,prev=S.lvChests[key]||0,newC=Math.max(0,got-prev);
  const CHR=[['\ud83d\udcb0',fmt(2000+S.ch*300)+' Gold + 3 Schmiedesteine',()=>{S.gold+=2000+S.ch*300;S.stones+=3;}],['\ud83d\udcdc','2 Tickets + 2 Elementkerne',()=>{S.faT+=2;S.kerne+=2;}],['\ud83d\udc8e','15 Diamanten',()=>{S.dia+=15;}]];
  for(let i=prev;i<got;i++)CHR[i][2]();if(got>prev)S.lvChests[key]=got;
  // Bereits abgeholte Truhen bleiben auch bei einem kürzeren Versuch geöffnet.
  const chestRow=`<div class="row lootTrack">${CHR.map(([icon,name],i)=>{
    const fresh=i>=prev&&i<got,owned=i<Math.max(prev,got);
    return `<span class="${fresh?'fresh':owned?'owned':'locked'}" style="--wait:${Math.max(0,i-prev)*180}ms" aria-label="${fresh?'Neu':owned?'Erhalten':'Gesperrt'} · ${name}">
      ${!owned||fresh?'<img class="shut" src="img/icons/chest_gold.webp" alt="">':''}
      ${owned?`<i class="villageArt treasure" aria-hidden="true"></i><b>${fresh?icon:'✓'}</b>`:''}</span>`;
  }).join('')}</div>
  <div class="sm lootList">${newC?CHR.slice(prev,got).map(([icon,name])=>`<div>${icon} ${name}</div>`).join(''):prev?'Bereits abgeholt · '+prev+'/3':'Schaffe die Hälfte der Wellen für die erste Truhe'}</div>`;
  const done=chInfo(S.ch),boss=isBossLv(S.lvl);
  const trophy=win&&S.ch<=8&&S.lvl===10?S.ch:0;
  const guest=win&&S.ch<=8&&S.lvl===7?visitors[S.ch-1]:null;
  const buddy=guest?`<div class="resultBuddy happy"><img src="${heroArt(guest[0])}" alt=""><span><b>${HEROES[guest[0]].n} besucht das Dorf</b><br>„${guest[2]}“</span></div>`:trophy?`<button class="sagaWin" id="sagaWin">${relicIcon(trophy-1)}<b>${relics[trophy-1][0]} · ${trophy}/8</b>Chronik ›</button>`:`<div data-mood="${heroMood()}" class="resultBuddy ${win?'happy':'brave'}"><img src="${heroArt(S.main)}" alt="">${win?victoryLine(boss,r,key):retryTip(r)}</div>`;
  let html;if(win)ft('win');let chUp=0;if(!win)S.spirit[key]=(S.spirit[key]||0)+1;
  const drop=win?bpLevelDrop(S.ch,S.lvl):'';
  let winGold=0,winFa=0,levelGain=r.entryLevels||0;
  if(win){delete S.spirit[key];const g=1800+S.lvl*150+(boss?1500:0);S.gold+=g;S.faT+=2+(boss?2:0);winGold=g;winFa=2+(boss?2:0);S.lvl++;if(S.lvl>lvPer(S.ch)){S.lvl=1;S.ch++;chUp=1;levelGain+=addPxp(100*(S.ch-1),true);}dq(0);
    html=`<div class="over win storyPrize ${trophy?'chapterPrize':''}">${winDeco(chUp?40:boss?24:12)}<div class="ocard wcard"><div class="wbig">${chUp?'WELTSIEG!':boss?'BOSS-SIEG!':'SIEG!'}</div><div class="wsub">${chUp&&finales[S.ch-2]||'Level '+key+' geschafft'}</div><span class="sm muted">${boss?'\ud83d\udc79 '+done[3]+' besiegt · ':''}${r.kills} Gegner · Lager ${Math.round(r.base*100)} %</span>${buddy}${chestRow}<div class="card stack wrew" style="text-align:left"><div class="row"><span class="grow">Gold</span><b class="num">+${fmt(g)}</b></div><div class="row"><span class="grow">Fähigkeiten-Tickets</span><b class="num">+${2+(boss?2:0)}</b></div><div class="row"><span class="grow">Spieler-EP beim Start</span><b class="num">+${r.entryXP??5*epSta()}</b></div>${drop?`<div class="row"><span class="grow planPrize ${chUp?'worldPlan':''}">${drop}</span></div>`:''}${levelGain?`<div class="levelGain"><b>★ Level ${S.lv-levelGain} → ${S.lv}</b> · +${50*levelGain} \ud83d\udc8e · +${levelGain} Helden-Ticket · +${levelGain} % ATK und HP${[10,15,20,25,35,40,50].includes(S.lv)?' · Neuer Modus!':''}${S.lv%10===0?' · Neuer Avatarrahmen!':''}</div>`:''}${chUp?`<div class="row"><span class="grow">Bonus-EP</span><b class="num">+${100*(S.ch-1)}</b></div><div class="row"><span class="grow">Neue Welt</span><b>${chName(S.ch)[0]} ${chName(S.ch)[1]}</b></div>`:''}</div><div class="row wacts" style="gap:8px;justify-content:center">${chapterAction(key)?`<button class="btn small blue" id="chapterAct">${chapterAction(key)}</button>`:`<button class="btn small blue" id="ovAd" ${adWinLeft()?'':'disabled'}>${S.adFree?'\u2728':'\ud83d\udcfa'} Belohnung ×2 <small class="num">${adWinLeft()}/5</small></button>`}<button class="btn small" id="ovOk">Zurück</button></div><button class="btn gold wgo" id="ovNext">\u2694\ufe0f Nächstes Level <small style="font-size:13px">\u26a15</small></button></div></div>`;}
  else html=`<div class="over retry"><div class="ocard">
    <div class="retryBody">
      <h3>Lager gefallen</h3>
      <div class="retryStats">Level ${key} · Welle ${r.wave}/${r.waves} · +${r.entryXP??5*epSta()} Spieler-EP</div>
      ${levelGain?`<div class="sm">Level ${S.lv} erreicht · +${50*levelGain} \ud83d\udc8e · +${levelGain} Helden-Ticket</div>`:''}
      ${buddy}
      <div class="retryLoot">${chestRow}</div>
      <div class="retrySpirit">Kampfgeist · +${Math.round(spiritOf()*100)} % Angriff und Leben</div>
      ${powerUpBox()}
    </div>
    <div class="retryActions"><button class="btn gold" id="ovRetry">Nochmal · \u26a15</button><button class="btn blue" id="ovOk">Zurück</button></div>
  </div></div>`;
  saveGame();render();showResult(html,chUp?(S.ch-2)%8:null);
  const R=document.getElementById('resOver');if(!R)return;const play=()=>{if(R.isConnected){R.remove();enterStory();}};
  if(!win)bindRetryUpgrade(R);
  if(trophy)R.querySelector('#sagaWin').onclick=()=>chronicle(trophy-1);
  const act=R.querySelector('#chapterAct');
  if(act)act.onclick=()=>{
    if(act.disabled)return;
    if(key==='1-10'){R.remove();render();rescue();return;}
    const helm=S.gear[0];if(key!=='1-1'||!canUp(helm))return;
    act.disabled=true;const before=stats().kk;
    payUp(helm);helm.lvl++;dq(7);saveGame();render();
    act.textContent='Helm +'+helm.lvl+' · '+fmt(before)+' → '+fmt(stats().kk)+' KK';
  };
  const nx=R.querySelector('#ovNext'),rt=R.querySelector('#ovRetry'),ad=R.querySelector('#ovAd');if(nx)nx.onclick=play;if(rt)rt.onclick=play;
  if(ad&&win)ad.onclick=()=>{if(!adWinLeft()||ad.dataset.done)return;ad.dataset.done=1;const gg=r.gold2||0;const give=()=>{S.adWin.n++;S.gold+=winGold;S.faT+=winFa;ad.disabled=true;ad.innerHTML='✓ Verdoppelt';
      const amounts=R.querySelectorAll('.wrew > .row > b.num');
      amounts[0].textContent='+'+fmt(2*winGold);
      amounts[1].textContent='+'+2*winFa;
      R.querySelector('.wrew').classList.add('paidTwice');
      if(window.SFX)SFX.reward();toast('Verdoppelt: +'+fmt(winGold)+' Gold · +'+winFa+' \ud83d\udcdc');refreshTop();saveGame();};
    if(S.adFree)return give();const o=document.createElement('div');o.className='whl-ad';o.style.cssText='position:fixed;z-index:99';o.innerHTML='<b>\ud83d\udcfa Werbung</b><span>Im echten Spiel läuft hier ein kurzes Video.</span><i>3</i>';R.appendChild(o);let t=3;const iv=setInterval(()=>{t--;o.querySelector('i').textContent=t;if(t<=0){clearInterval(iv);o.remove();give();}},1000);};
  R.querySelectorAll('[data-pu]').forEach(x=>x.onclick=()=>{R.remove();const k=x.dataset.pu;if(k==='begl'){render();MODALS.begl();}else document.querySelector('[data-tab='+k+']').click();});}
function adWinLeft(){const d=new Date().toDateString();if(!S.adWin||S.adWin.d!==d)S.adWin={d,n:0};return Math.max(0,5-S.adWin.n);}
function retryTip(r){
  if(isBossLv(S.lvl)&&r.wave===r.waves){
    const world=chInfo(S.ch);
    return world[3]+' · '+BOSS_MOVES[world[2]][0][1];
  }
  if(r.wave===1)return 'Ich halte sie auf. Bau zuerst einen Turm beim Wall!';
  if(r.wave===r.waves)return 'Fast geschafft! Verstärke vor der letzten Welle das Lager.';
  return 'Wir schaffen das. Bau in der Pause den Wall aus!';
}

// Günstigstes Teil zuerst, bei gleichem Preis bringt höhere Seltenheit mehr KK.
function retryGear(){
  return S.gear.filter(canUp).sort((a,b)=>a.lvl-b.lvl||b.rar-a.rar)[0];
}
function bindRetryUpgrade(root){
  const button=root.querySelector('#retryForge');
  if(!button)return;
  const item=S.gear[Number(button.dataset.slot)],level=item.lvl;
  button.onclick=()=>{
    if(!root.isConnected||button.disabled||item.lvl!==level||!canUp(item))return;
    button.disabled=true;
    const before=stats().kk;
    payUp(item);item.lvl++;dq(7);saveGame();render();
    const after=stats().kk;
    button.querySelector('small').textContent='Verstärkt · +'+fmt(after-before)+' KK';
    root.querySelector('.retryPower').textContent=retryPower(after);
  };
}
function retryPower(kk){
  return fmt(kk)+' KK · empfohlen '+fmt(reqKK(S.ch,S.lvl));
}
function powerUpBox(){
  const item=retryGear(),slot=S.gear.indexOf(item);
  const links=[['ausr','Ausrüstung'],['begl','Begleiter'],['fa','Fähigkeiten'],['zieh','Ziehungen']];
  return `<div class="retryPower" aria-live="polite">${retryPower(stats().kk)}</div>
    ${item?`<button id="retryForge" data-slot="${slot}">${SLOTS[slot][1]}
      <span>${SLOTS[slot][0]} +${item.lvl+1}<small>${fmt(goldCost(item))} Gold · ${upCost(item)} Schmiedestein${upCost(item)===1?"":"e"}</small></span>
      <strong>Verstärken</strong></button>`:''}
    <details class="retryLinks" ${item?'':'open'}><summary>Team vorbereiten</summary>
      <div>${links.map(([tab,name])=>`<button data-pu="${tab}">${name} ›</button>`).join('')}</div>
    </details>`;
}

/* ---------- Klick-Gefühl: Ring, Funken, kurzer Ton, leichtes Vibrieren ---------- */
(function(){let AC=null,M=null,SB=null,MB=null,MG=null,mute=false,musOff=false,volume=.85,unlocked=false;try{mute=localStorage.getItem('be_mute')==='1';musOff=localStorage.getItem('be_mus')==='0';const raw=localStorage.getItem('be_sfx_volume');if(raw!==null&&Number.isFinite(+raw))volume=Math.max(0,Math.min(1,+raw));}catch(e){}
  const MUSVOL=.3,ELV=.5;
  const ac=()=>{if(!unlocked)return null;if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();const cp=AC.createDynamicsCompressor();cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=4;cp.connect(AC.destination);
      M=AC.createGain();M.gain.value=1.4;M.connect(cp);SB=AC.createGain();SB.gain.value=mute?0:volume;SB.connect(M);MB=AC.createGain();MB.gain.value=musOff?0:MUSVOL;MB.connect(M);MG=AC.createGain();MG.gain.value=0;MG.connect(MB);}catch(e){}}
    if(AC&&AC.state==='suspended'&&!document.hidden)AC.resume().catch(()=>{});return AC;};
  let NB=null;const nbuf=()=>{if(!NB){NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}return NB;};
  /* Grundbausteine: Ton mit Tonhöhen-Gleiten und optionalem Filter, gefiltertes Rauschen */
  function tone(o){const a=AC,t=o.t!=null?o.t:a.currentTime+(o.dl||0),d=o.dur||.2,os=a.createOscillator(),g=a.createGain();os.type=o.type||'sine';os.frequency.setValueAtTime(o.f0,t);
    if(o.f1&&o.f1!==o.f0)os.frequency.exponentialRampToValueAtTime(o.f1,t+(o.gl||d));if(o.det)os.detune.value=o.det;const v=o.vol||.1,at=o.at||.005;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+at);if(o.rel){g.gain.setValueAtTime(v,Math.max(t+at,t+d-o.rel));g.gain.linearRampToValueAtTime(.0001,t+d);}else g.gain.exponentialRampToValueAtTime(.0001,t+d);
    let n=os;if(o.lp){const f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;f.Q.value=o.q||.7;n.connect(f);n=f;}n.connect(g);g.connect(o.bus||SB);os.start(t);os.stop(t+d+.05);}
  function noise(o){const a=AC,t=o.t!=null?o.t:a.currentTime+(o.dl||0),d=o.dur||.2,s=a.createBufferSource();s.buffer=nbuf();s.loop=true;const f=a.createBiquadFilter();f.type=o.ft||'bandpass';
    f.frequency.setValueAtTime(o.f0||1000,t);if(o.f1)f.frequency.exponentialRampToValueAtTime(o.f1,t+d);f.Q.value=o.q||1;const g=a.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(o.vol||.1,t+(o.at||.004));
    g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f);f.connect(g);g.connect(o.bus||SB);s.start(t,Math.random()*.5);s.stop(t+d+.05);}
  const arp=(fs,o)=>fs.forEach((f,i)=>tone(Object.assign({f0:f},o,{dl:(o.dl||0)+i*(o.step||.06)})));
  /* Kampf-Geräusche */
  const LIB={
    mine:()=>{tone({f0:190,f1:70,dur:.13,type:'triangle',vol:.12});noise({f0:500,dur:.09,vol:.07});},
    mineHeavy:()=>{tone({f0:120,f1:40,dur:.36,type:'triangle',vol:.18});noise({f0:280,dur:.28,vol:.14,ft:'lowpass'});},
    wood:()=>{tone({f0:370,f1:185,dur:.07,type:'triangle',vol:.045});noise({f0:1050,f1:480,dur:.045,vol:.035,q:.7});},
    reel:()=>{tone({f0:520,f1:290,dur:.055,type:'triangle',vol:.045});noise({f0:1500,dur:.035,vol:.035});},
    error:()=>arp([285,210],{type:'triangle',dur:.115,step:.07,vol:.045}),
    anvil:()=>{noise({f0:1900,f1:220,dur:.13,vol:.1});[620,1235,1870].forEach((f,i)=>tone({f0:f,f1:f*.975,type:'sine',vol:.08/(1+i),dur:.55,dl:.01*i}));},
    pip:()=>arp([1047,1319,1760],{type:'sine',dur:.21,step:.085,vol:.04,rel:.16}),
    hit:()=>{noise({f0:2400,dur:.05,vol:.06,q:.8});tone({f0:240,f1:110,dur:.07,type:'triangle',vol:.05});},
    crit:()=>{noise({f0:3200,dur:.09,vol:.1,q:.7});tone({f0:880,f1:1480,dur:.1,type:'square',vol:.03,lp:3200});},
    kill:()=>{const p=1+Math.random()*.25;tone({f0:480*p,f1:980*p,dur:.09,type:'triangle',vol:.07});noise({f0:900,f1:260,dur:.12,vol:.05,ft:'lowpass'});},
    killMid:()=>{tone({f0:180,f1:60,dur:.3,vol:.22});noise({f0:700,f1:120,dur:.3,vol:.14,ft:'lowpass'});arp([659,880],{dur:.18,type:'triangle',vol:.06,dl:.05});},
    killBig:()=>{tone({f0:140,f1:38,dur:.7,vol:.4});noise({f0:600,f1:70,dur:.8,vol:.26,ft:'lowpass'});arp([523,659,784,1047,1319],{dur:.32,type:'triangle',vol:.07,dl:.15,step:.07});},
    hurt:()=>tone({f0:320,f1:140,dur:.16,type:'square',vol:.045,lp:1300}),
    warn:()=>{tone({f0:520,f1:390,dur:.11,type:'square',vol:.035,lp:1800});tone({f0:520,f1:390,dur:.11,type:'square',vol:.035,lp:1800,dl:.14});},
    wall:()=>{tone({f0:170,f1:85,dur:.1,type:'triangle',vol:.13});noise({f0:650,dur:.07,vol:.08});},
    tw:()=>tone({f0:950,f1:480,dur:.07,type:'triangle',vol:.025}),
    lvup:()=>{arp([392,523,659,784,1047],{dur:.24,type:'triangle',vol:.07});noise({f0:7000,dur:.5,vol:.03,ft:'highpass',dl:.25,at:.1});},
    pick:()=>{tone({f0:660,f1:990,dur:.1,vol:.08});tone({f0:990,dur:.3,type:'triangle',vol:.06,dl:.08});},
    wave:()=>{tone({f0:196,dur:.36,type:'sawtooth',vol:.06,lp:900,at:.04,rel:.1});tone({f0:294,dur:.6,type:'sawtooth',vol:.07,lp:1100,at:.04,rel:.25,dl:.32});tone({f0:90,f1:45,dur:.3,vol:.25});},
    boss:()=>{tone({f0:85,f1:32,dur:1.4,vol:.42});noise({f0:500,f1:60,dur:1.3,vol:.2,ft:'lowpass',at:.05});tone({f0:110,dur:.9,type:'sawtooth',vol:.07,lp:700,at:.08,rel:.4,dl:.25});tone({f0:104,dur:.9,type:'sawtooth',vol:.07,lp:700,at:.08,rel:.4,dl:.25});},
    win:()=>{[[523,0,.16],[659,.15,.16],[784,.3,.16],[1047,.45,.7]].forEach(([f,d,l])=>{tone({f0:f,dur:l,type:'sawtooth',vol:.05,lp:2400,dl:d,rel:.2,at:.01});tone({f0:f/2,dur:l,type:'triangle',vol:.06,dl:d});});arp([1319,1568],{dur:.6,type:'triangle',vol:.04,dl:.5});},
    lose:()=>{[[392,0],[330,.25],[262,.5],[196,.8]].forEach(([f,d])=>tone({f0:f,f1:f*.97,dur:.4,type:'triangle',vol:.08,dl:d,rel:.2}));},
    coin:()=>{tone({f0:1320,dur:.08,type:'square',vol:.025,lp:4000});tone({f0:1760,dur:.28,type:'square',vol:.025,lp:4000,dl:.07});},
    build:()=>[0,.13].forEach(d=>{tone({f0:250,f1:120,dur:.08,type:'triangle',vol:.12,dl:d});noise({f0:1600,dur:.05,vol:.07,dl:d});}),
    ult:()=>{noise({f0:300,f1:3500,dur:.6,vol:.14,q:1.5,at:.2});tone({f0:110,f1:55,dur:.8,vol:.3,dl:.5});arp([523,659,784],{dur:.5,type:'sawtooth',vol:.035,lp:2200,dl:.5,step:.02});},
    /* eine Klangfarbe je Element, gespielt wenn eine Fähigkeit auslöst */
    blitz:()=>{noise({f0:4500,f1:1200,dur:.22,vol:.11,q:.6});tone({f0:1900,f1:180,dur:.18,type:'sawtooth',vol:.035,lp:5000});noise({f0:3000,dur:.03,vol:.1,dl:.08});},
    feuer:()=>{noise({f0:280,f1:1900,dur:.36,vol:.13,ft:'lowpass',at:.06});tone({f0:120,f1:55,dur:.3,vol:.12});},
    wasser:()=>{[0,1,2].forEach(i=>tone({f0:420+i*160,f1:950+i*220,dur:.08,vol:.06,dl:i*.05}));noise({f0:900,f1:350,dur:.32,vol:.06,ft:'lowpass',at:.03});},
    eis:()=>{arp([1568,2093,2637],{dur:.38,type:'triangle',vol:.035,step:.04});noise({f0:6500,dur:.16,vol:.045,ft:'highpass'});},
    erde:()=>{tone({f0:95,f1:40,dur:.38,vol:.3});noise({f0:420,f1:90,dur:.36,vol:.2,ft:'lowpass'});},
    wind:()=>noise({f0:450,f1:2600,dur:.36,vol:.12,q:3,at:.07}),
    licht:()=>arp([784,988,1175,1568],{dur:.42,vol:.04,step:.03}),
    schatten:()=>{tone({f0:220,f1:88,dur:.36,type:'sawtooth',vol:.045,lp:700,det:-14});tone({f0:224,f1:90,dur:.36,type:'sawtooth',vol:.045,lp:700});noise({f0:280,dur:.3,vol:.05});}
  };
  const GAP={warn:.35,blitz:.08,feuer:.1,wasser:.1,erde:.1,eis:.1,wind:.1,licht:.1,schatten:.1,hit:.06,crit:.08,kill:.06,killMid:.1,tw:.15,hurt:.2,wall:.3,coin:.12,build:.1},last={};
  function fx(k){const a=ac();if(!a||mute||!LIB[k])return;const n=a.currentTime;if(last[k]&&n-last[k]<(GAP[k]||.05))return;last[k]=n;try{LIB[k]();}catch(e){}}

  /* ---------- Musik: wird beim Spielen erzeugt; liegt eine Datei snd/m_<modus>.mp3 bereit, spielt stattdessen sie ---------- */
  const NF=m=>440*Math.pow(2,(m-69)/12);
  const SONGS={
    menu:{bpm:86,ch:[[60,64,67],[57,60,64],[53,57,60],[55,59,62]],key:60,sc:[0,2,4,7,9],dr:0,lead:'triangle',dens:.38},
    battle:{bpm:120,ch:[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],key:57,sc:[0,3,5,7,10],dr:1,lead:'square',dens:.5},
    boss:{bpm:134,ch:[[57,60,64],[58,62,65],[57,60,64],[52,56,59]],key:57,sc:[0,3,5,7,8,10],dr:2,lead:'sawtooth',dens:.55}};
  const R=n=>Math.floor(Math.random()*n);
  // Melodie: Akkordtöne auf betonten Schlägen, dazwischen Leitertöne in kleinen Schritten; Phrasen A und B, gespielt als A A B A
  function phrase(S){const out=[];let cur=S.key+12+S.sc[R(3)];
    const pool=[];for(let o=0;o<2;o++)S.sc.forEach(x=>pool.push(S.key+12*o+x));
    for(let b=0;b<4;b++){const bar=[];for(let st=0;st<16;st+=2){const strong=st%8===0,p=strong?.85:S.dens*(st%4===0?1:.6);
        if(Math.random()>p){bar.push(null);continue;}
        if(strong){const c=S.ch[b].map(x=>x+12);cur=c.reduce((m,x)=>Math.abs(x-cur)<Math.abs(m-cur)?x:m,c[0]);}
        else{let i=pool.reduce((bi,x,j)=>Math.abs(x-cur)<Math.abs(pool[bi]-cur)?j:bi,0);i=Math.max(0,Math.min(pool.length-1,i+[-2,-1,-1,1,1,2][R(6)]));cur=pool[i];}
        bar.push([cur,strong?(Math.random()<.5?4:2):2]);}
      out.push(bar);}return out;}
  let cur=null,want='menu',step=0,nextT=0,ph=null,files={},el=null,elMode=null;
  function newPh(S){ph={A:phrase(S),B:phrase(S)};}
  function stepPlay(S,i,t,sp){const st=i%16,bar=Math.floor(i/16)%4,sec=Math.floor(i/64)%4,ch=S.ch[bar],root=ch[0]-24,dr=S.dr,B=MG;
    if(i%256===0&&i>0)newPh(S);
    // Fläche
    if(st===0)ch.forEach((n,j)=>{tone({t,f0:NF(n),dur:sp*16,type:'sawtooth',vol:dr?.012:.016,lp:dr?1100:800,at:dr?.05:.5,rel:.4,det:j*4-4,bus:B});});
    // Bass
    if(dr===0){if(st===0||st===8)tone({t,f0:NF(root),dur:sp*7,type:'triangle',vol:.11,rel:.2,bus:B});}
    else if(st%2===0){const n=dr===2?(st%4===0?root:root+12):(st%8===6?root+7:root);tone({t,f0:NF(n),dur:sp*1.8,type:'triangle',vol:.12,lp:900,bus:B});}
    // Zupf-Arpeggio
    if(dr===0&&st%2===0){const n=ch[(st/2)%3]+12*((st>>3)&1);tone({t,f0:NF(n),dur:.35,type:'triangle',vol:.025,lp:2600,bus:B});}
    if(dr&&st%4===2){const n=ch[(st/4|0)%3]+12;tone({t,f0:NF(n),dur:.12,type:'square',vol:.012,lp:2200,bus:B});}
    // Schlagzeug
    if(dr){const kick=dr===2?st%4===0:(st===0||st===8||st===10);if(kick)tone({t,f0:150,f1:42,dur:.22,vol:.26,gl:.12,bus:B});
      if(st===4||st===12){noise({t,f0:1800,dur:.14,vol:.13,q:.7,bus:B});tone({t,f0:220,f1:160,dur:.08,type:'triangle',vol:.06,bus:B});}
      if(st%2===0)noise({t,f0:8000,dur:st%4===2?.05:.03,vol:st%4===2?.035:.02,ft:'highpass',bus:B});
      if(dr===2&&st===14&&bar===3)[0,1,2].forEach(k=>tone({t:t+k*sp*.66,f0:200-k*40,f1:90,dur:.15,vol:.14,bus:B}));}
    else if(st===0&&bar===0)noise({t,f0:6000,dur:1.2,vol:.012,ft:'highpass',at:.6,bus:B});
    // Melodie
    const P=(sec===2?ph.B:ph.A)[bar],nt=st%2===0?P[st/2]:null;
    if(nt&&!(sec===0&&bar<2&&dr===0)){const o=S.lead==='square'?{type:'square',vol:.028,lp:2400}:S.lead==='sawtooth'?{type:'sawtooth',vol:.026,lp:1900}:{type:'triangle',vol:.05,lp:3000};
      tone(Object.assign({t,f0:NF(nt[0]),dur:sp*nt[1]*.95,rel:sp*.8,at:.01,bus:B},o));}}
  // Wind, Wasser und Tierstimmen auf dem Effektkanal, Übergänge auf dem Musikkanal.
  let nextLandscape=0;
  function landscape(){
    if(!AC||AC.state!=='running'||document.hidden||mute||cur==='boss'||AC.currentTime<nextLandscape)return;
    const village=!!document.querySelector("#villScr:not(.hidden)");
    if(cur==='menu'&&!village&&(S.tab!=='home'||!S.starterReady||$('#scrim')||$('#resOver')))return;
    const world=village?0:cur==='battle'?(window.BE3D?.worldIndex??0):(S.ch-1)%8;
    nextLandscape=AC.currentTime+(cur==='battle'?11:8)+Math.random()*5;
    const [lo,hi]=[[740,1260],[225,430],[870,370],[190,120],[2600,960],[420,1500],[1350,880],[330,170]][world];
    noise({f0:lo,f1:hi,dur:3.1,vol:.042,at:1.05,q:1.4});
    if(world===0){
      const night=new Date().getHours();
      if(night<6||night>=20){
        for(let i=0;i<3;i++)tone({f0:3100,f1:3320,vol:.009,dur:.12,dl:.8+i*.18});
      }else{
        tone({f0:1470,f1:2140,vol:.017,dur:.2,dl:.45});
        tone({f0:1860,f1:1280,vol:.017,dur:.3,dl:.72});
      }
    }else if(world===1||world===3){
      for(let i=0;i<4;i++)noise({f0:470+i*260,f1:90,dur:.14,dl:.35+i*.4,vol:.055});
    }else if(world!==5){
      const root=[0,0,660,0,1568,0,988,220][world];
      arp([root,root*1.5],{dur:.8,dl:.6,step:.32,vol:.016,at:.035,rel:.65});
    }
  }
  function bossBridge(){
    if(musOff||document.hidden||AC.state!=='running')return;
    const notes=themes[window.BE3D?.worldIndex??0];
    arp([notes[0]-24,notes[2]-24,notes[1]-12,notes[0]-12].map(NF),
      {dur:.55,step:.16,type:'triangle',bus:MB,vol:.17,at:.022,rel:.36});
    tone({bus:MB,f0:98,f1:49,dur:.82,vol:.15,at:.05,rel:.6});
  }
  function tick(){const a=AC;if(!a)return;
    if(want!==cur){cur=want;
      if(cur==='boss')bossBridge();
      nextLandscape=a.currentTime+1.6;
      const t=a.currentTime;MG.gain.cancelScheduledValues(t);MG.gain.setValueAtTime(MG.gain.value,t);MG.gain.linearRampToValueAtTime(0,t+.25);
      if(el){const e=el;fadeEl(e,0,()=>e.pause());el=null;elMode=null;}
      const f=files[cur];if(f){el=new Audio(f);el.preload='auto';el.volume=0;elMode=cur;if(!musOff&&!document.hidden)el.play().catch(()=>{});fadeEl(el,ELV,null,cur==='boss'?1050:600);step=-1;return;}
      step=0;nextT=t+.3;newPh(SONGS[cur]);MG.gain.linearRampToValueAtTime(1,t+1.2);}
    if(el){/* Überblenden kurz vor dem Ende, damit die Wiederholung nicht springt */if(!el.paused&&el.duration&&el.currentTime>el.duration-2.2&&!el._x){el._x=1;const o=el;el=new Audio(o.src);el.volume=0;el.play().catch(()=>{});fadeEl(el,ELV,null,1800);fadeEl(o,0,()=>o.pause(),2000);}return;}
    if(step<0||a.state!=='running')return;const S=SONGS[cur];if(!S)return;const sp=60/S.bpm/4;
    if(nextT<a.currentTime-.5)nextT=a.currentTime+.05;
    while(nextT<a.currentTime+.5){try{stepPlay(S,step,nextT,sp);}catch(e){}step++;nextT+=sp;}}
  function fadeEl(e,to,done,ms){const from=e.volume,t0=performance.now(),D=ms||600;const f=()=>{const k=Math.min(1,(performance.now()-t0)/D);e.volume=Math.max(0,Math.min(1,from+(to-from)*k));if(k<1)requestAnimationFrame(f);else if(done)done();};f();}
  function mode(){if(window.__musForce)return window.__musForce;const m=document.getElementById('meta');if(m&&m.classList.contains('off')){try{if(window.BE3D&&BE3D.bossAlive&&BE3D.bossAlive())return 'boss';}catch(e){}return 'battle';}return 'menu';}
  setInterval(()=>{if(!AC)return;want=mode();tick();worldTheme();landscape();},100);
  ['menu','battle','boss'].forEach(k=>files[k]='snd/m_'+k+'.mp3');
  document.addEventListener('visibilitychange',()=>{if(!AC)return;if(document.hidden){AC.suspend();if(el)el.pause();}else{AC.resume();if(el&&!musOff)el.play().catch(()=>{});}});
  const unlock=()=>{unlocked=true;ac();want=mode();tick();if(el&&el.paused&&!musOff&&!document.hidden)el.play().catch(()=>{});};
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')unlock();},{capture:true});
  function blip(f0,f1,dur,type,vol,dl){const a=ac();if(!a||mute)return;tone({f0,f1,dur,type,vol,dl});}
  // Kurze Rufe liegen auf dem Effektkanal, die Weltmelodie auf dem Musikkanal.
  let lastCall=-1,lastWorld=0;
  function greet(animal){
    const a=ac();
    if(!a||mute||document.hidden||a.currentTime-lastCall<.65)return;
    lastCall=a.currentTime;
    const calls={
      ente:[[510,320,.13],[460,250,.17]],
      panda:[[610,890,.14],[870,630,.19]],
      schimpanse:[[340,530,.09],[420,690,.11],[540,850,.16]]
    };
    const pitch={erdmann:765,pinguin:440,hase:850,lamm:670,waschbaer:530,mandrill:270,luchs:620,otter:730,
      wildschwein:175,polarfuchs:810,fennek:940,hirsch:370,wolf:315,gorilla:155,loewe:210,krokodil:145,
      nashorn:180,eisbaer:240,drache:110,tiger:285,werwolf:195}[animal]||550;
    const motif=pitch<350?[[pitch,pitch*1.5,.22],[pitch*1.4,pitch*.68,.33]]:
      [[pitch,pitch*1.28,.12],[pitch*1.42,pitch,.17]];
    (calls[animal]||motif).forEach(([f0,f1,dur],i)=>
      tone({f0,f1,dur,dl:i*.155,type:animal==='ente'?'sawtooth':'triangle',lp:1450,vol:.045,at:.018,rel:.08}));
  }
  const themes=[
    [72,76,79,81,79],[57,64,69,72,69],[74,81,79,76,74],[60,67,72,64,60],
    [84,83,79,76,81],[67,69,72,76,79],[72,79,84,88,84],[69,72,76,71,69]
  ];
  function worldTheme(){
    if(!AC||AC.state!=='running'||document.hidden||musOff||cur!=='menu'||S.tab!=='home'||
       !S.starterReady||$('#coachEl')||lastWorld===S.ch||$('#resOver')||$('#reveal')||$('#scrim'))return;
    lastWorld=S.ch;
    const world=(S.ch-1)%8;
    themes[world].forEach((m,i)=>tone({bus:MB,f0:NF(m),type:world%2?'triangle':'sine',
      dl:[0,.19,.38,.76,1.14][i],dur:i===4?.82:.43,at:.035,rel:.32,vol:.115}));
  }
  function summon(rank){
    const motif=rank===5?[262,392,523,622,784,1047,1568]:
      rank===4?[392,494,587,784,988,1175,1568]:
      [523,659,784,1047,1319,1568].slice(0,3+rank);
    motif.forEach((f,i)=>blip(f,f*1.01,i===motif.length-1?.52:.32,'sine',.085,i*.084));
    if(rank>=4)blip(motif[0]/2,motif[0]/2,.75,'triangle',.055,0);
  }
  function chest(gold){
    blip(155,76,.12,'triangle',.09,0);
    const notes=gold?[784,988,1175,1568]:[523,784,1047,1568];
    notes.forEach((f,i)=>blip(f,f*1.015,gold?.16:.38,gold?'triangle':'sine',.075,.11+i*(gold?.065:.105)));
  }
  // Wellen greifen die Melodie ihrer Welt auf. Ein Weltsieg löst sie auf.
  function refrain(world,wave,finish=false){
    if(!AC||AC.state!=='running'||musOff||document.hidden)return;
    const notes=themes[world];
    if(!notes)return;
    const path=finish?[0,1,2,3,2,0]:wave%2?[0,2,1,2]:[2,1,0,1];
    const beat=finish?.19:.14;
    path.forEach((v,i)=>{
      const last=i===path.length-1;
      tone({bus:MB,f0:NF(notes[v]+(finish&&last?12:finish?0:-12)),
        dl:i*beat,dur:last?.78:.29,at:.018,rel:last?.55:.18,
        type:finish?'sine':'triangle',vol:finish?.17:.11});
    });
  }
  window.SFX={fx,greet,summon,chest,refrain,tap:()=>blip(560,280,.07,'triangle',.09),cta:()=>{blip(620,930,.08,'triangle',.1);blip(930,1400,.12,'sine',.07,.05);},tab:()=>blip(420,760,.09,'sine',.08),
    open:()=>blip(330,660,.12,'sine',.06),back:()=>blip(600,300,.09,'sine',.06),reward:()=>[523,659,784,1047,1319].forEach((f,i)=>blip(f,f*1.02,.2,'triangle',.08,i*.075)),
    get volume(){return volume},set volume(v){volume=Math.max(0,Math.min(1,Number(v)||0));try{localStorage.setItem('be_sfx_volume',String(volume));}catch(_){}if(SB)SB.gain.value=mute?0:volume;},
    get mode(){return cur},get el(){return el},get step(){return step},get mg(){return MG&&MG.gain.value},get ctx(){return AC},get out(){return M},
    get mute(){return mute},set mute(v){mute=!!v;try{localStorage.setItem('be_mute',mute?'1':'0');}catch(e){}if(SB)SB.gain.value=mute?0:volume;},
    get music(){return !musOff},set music(v){musOff=!v;try{localStorage.setItem('be_mus',musOff?'0':'1');}catch(e){}if(MB)MB.gain.setTargetAtTime(musOff?0:MUSVOL,AC.currentTime,.1);if(el){if(musOff)el.pause();else el.play().catch(()=>{});}}};
  // All hooks reuse the existing mixer and music channel, no second AudioContext.
  window.SoundManager={unlock,play(name){if(name==='reward')SFX.reward();else if(name==='chest')SFX.chest(true);else if(name==='upgrade')fx('anvil');else if(name==='coin')fx('coin');else if(name==='click')fx('wood');else if(name==='reel'||name==='error'||name==='mine'||name==='mineHeavy')fx(name);},get muted(){return SFX.mute;},set muted(v){SFX.mute=v;},get volume(){return SFX.volume;},set volume(v){SFX.volume=v;}};
  let L=null;const layer=()=>{if(!L||!L.isConnected){L=document.createElement('div');L.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden';document.body.appendChild(L);}return L;};
  const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function burst(x,y,big){if(RM)return;const l=layer();const r=document.createElement('i');r.style.cssText=`position:absolute;left:${x-6}px;top:${y-6}px;width:12px;height:12px;border-radius:50%;box-shadow:0 0 0 3px rgba(255,255,255,.9)`;l.appendChild(r);
    r.animate([{transform:'scale(1)',opacity:1},{transform:'scale('+(big?7:5)+')',opacity:0}],{duration:380,easing:'ease-out'}).onfinish=()=>r.remove();
    const n=big?10:5,C=['#ffe27a','#ffffff','#ffb02e','#8fe3ff'];for(let i=0;i<n;i++){const a=Math.random()*6.28,d=(big?38:22)+Math.random()*(big?34:16),sz=big?10:7,sp=document.createElement('i');
      sp.style.cssText=`position:absolute;left:${x-sz/2}px;top:${y-sz/2}px;width:${sz}px;height:${sz}px;background:${C[i%4]};clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)`;l.appendChild(sp);
      sp.animate([{transform:'translate(0,0) scale(1) rotate(0)',opacity:1},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) scale(.2) rotate(180deg)`,opacity:0}],{duration:550,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>sp.remove();}}
  document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('button,summary,[role=button],.mc,.lc');if(!b)return;
    const big=b.classList.contains('gold')||b.classList.contains('big-start')||b.id==='enter';
    if(b.disabled||b.getAttribute('aria-disabled')==='true'){SoundManager.play('error');return;}
    if(big&&!b.closest('#rewardModal'))burst(e.clientX,e.clientY,true);triggerHaptic(big?'medium':'light');
    if(b.classList.contains('tab'))SFX.tab();else if(b.classList.contains('x'))SFX.back();else SoundManager.play('click');
    },{passive:true});
})();
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.en-open'))MODALS.gegner();});
for(const k in MODALS){const f=MODALS[k];MODALS[k]=function(...a){PENDM=()=>f.apply(MODALS,a);try{return f.apply(MODALS,a);}finally{PENDM=null;}};}
/* Info uses the phone, not the scrolled menu/header, as its containing box. */
function closeInfo(){document.getElementById('infoOverlay')?.remove();}
function showInfo(b){
  if(document.getElementById('infoOverlay')){closeInfo();return;}
  const overlay=document.createElement('div');overlay.id='infoOverlay';overlay.className='infoOverlay';
  overlay.innerHTML=`<section class="ib-pop infoDialog" role="dialog" aria-modal="true" aria-label="Info"><header><b>Info</b><button class="btn small blue" id="infoClose" aria-label="Info schließen">✕</button></header><div class="infoScroll">${(b._txt||[]).map(t=>'<p>'+t+'</p>').join('')}</div></section>`;
  overlay.onclick=e=>{if(e.target===overlay)closeInfo();};overlay.querySelector('#infoClose').onclick=closeInfo;
  document.getElementById('phone').appendChild(overlay);overlay.querySelector('#infoClose').focus();
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('infoOverlay')){e.stopPropagation();closeInfo();}},true);
/* Erklärtexte nicht im Fenster stehen lassen: sie wandern in ein ⓘ oben rechts */
function infoize(){document.querySelectorAll('#modalRoot .sheet,#eventScr:not(.hidden)').forEach(root=>{const body=root.querySelector('.body,.scr-body'),head=root.querySelector('header,.scr-head');if(!body||!head)return;
  const ps=[...body.querySelectorAll('p.muted,p.sm,.info-txt,.card>span.sm.muted,.card>.sm.muted')].filter(p=>!p.closest('.popw,.ib-pop,.card .row,button')&&(p.tagName==='P'||(p.textContent.length>60&&/[.!?](\s|$)/.test(p.textContent))));if(!ps.length)return;
  let b=head.querySelector('.ib');if(!b){b=document.createElement('button');b.className='ib';b.setAttribute('aria-label','Info');b.textContent='i';const tag=head.querySelector('.tag');tag?head.insertBefore(b,tag):head.appendChild(b);b.onclick=e=>{e.stopPropagation();showInfo(b);};}
  b._txt=(b._txt||[]).concat(ps.map(p=>p.innerHTML)).filter((t,i,a)=>a.indexOf(t)===i).slice(-6);ps.forEach(p=>p.remove());});}
function infoView(){const v=document.getElementById('view');if(!v||!v.dataset.tab||v.dataset.tab==='home'||v.querySelector('.scene'))return;
  const ps=[...v.querySelectorAll('p.muted,p.sm,.card>span.sm.muted,.card>.sm.muted')].filter(p=>!p.closest('.ib-pop,.card .row,button,.empty')&&(p.tagName==='P'||(p.textContent.length>60&&/[.!?](\s|$)/.test(p.textContent))));if(!ps.length)return;
  let b=v.querySelector('.view-ib');if(!b){b=document.createElement('button');b.className='ib view-ib';b.setAttribute('aria-label','Info');b.textContent='i';(v.querySelector('.mainBar')||v).appendChild(b);
    b.onclick=e=>{e.stopPropagation();showInfo(b);};}
  b._txt=(b._txt||[]).concat(ps.map(p=>p.innerHTML)).filter((t,i,a)=>a.indexOf(t)===i).slice(-6);ps.forEach(p=>p.remove());}
{const mo=new MutationObserver(()=>{mo.disconnect();try{infoize();}finally{obs();}});const obs=()=>{mo.observe(document.getElementById('modalRoot'),{childList:true,subtree:true});const e=document.getElementById('eventScr');if(e)mo.observe(e,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});};setTimeout(obs,0);}
/* Feinschliff: Avatare in Listen und gemalte Symbole statt Emoji */
const AVK=['drache','eisbaer','ente','erdmann','fennek','gorilla','hase','hirsch','krokodil','lamm','loewe','luchs','mandrill','nashorn','otter','panda','pinguin','polarfuchs','tiger','waschbaer','werwolf','wildschwein','wolf'];
function avatarize(root){root.querySelectorAll('.frame:not(.av)').forEach(f=>{const row=f.closest('li,.rank,.fr,.msg,.card')||f.parentElement;const t=(row?row.textContent:'').replace(/[0-9.,%+]/g,'').trim();
  let k;if(/\(du\)|Mein Platz/.test(t))k=(HEROES[S.main]&&HEROES[S.main].m3)||'schimpanse';else{let h=0;for(let i=0;i<Math.min(t.length,12);i++)h=(h*31+t.charCodeAt(i))>>>0;k=AVK[h%AVK.length];}
  f.style.backgroundImage='url(img/h_'+k+'.webp)';f.classList.add('av');});}
const RINK={'rgb(154, 165, 161)':'#636d69','rgb(92, 207, 108)':'#2b8f3d','rgb(74, 168, 255)':'#1c6fc4','rgb(180, 125, 255)':'#7d44d6','rgb(255, 157, 58)':'#c9660a','rgb(255, 90, 90)':'#d6332d'};
function rarInk(root){root.querySelectorAll('[style*="color"]').forEach(e=>{const d=RINK[e.style.color];if(!d)return;if(!e.closest('.sheet .body,.popw,.card,.rank,.fgres'))return;if(e.closest('.show,.en-boss,.gb-card,.cal-ft,.thain,.wpath,.dn-ban,.ev-ban,.scene,.btn,.chip,.fgres,canvas'))return;e.style.color=d;});}
function formatNumLabels(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while((n=w.nextNode())){
    if(!n.parentElement||!n.parentElement.closest('#meta .num')||n.parentElement.closest('canvas,script,style,textarea,input'))continue;
    const text=fmtLabel(n.nodeValue);if(text!==n.nodeValue)n.nodeValue=text;
  }
}
{const M=document.getElementById('meta');let q=0;const run=()=>{q=0;mo2.disconnect();try{const v=document.getElementById('view');infoView();avatarize(M);formatNumLabels(M);rarInk(M);}catch(e){}mo2.observe(M,{childList:true,subtree:true,characterData:true});};const mo2=new MutationObserver(()=>{if(!q){q=1;requestAnimationFrame(run);}});setTimeout(run,0);}
window.BEMETA={MODALS,gbEnd,gbVictory,storyEnd,FT,mq,get S(){return S},stats,reqKK,render,saveGame,resetGame,show:()=>{$('#meta').classList.remove('off');render();}};

/* Ausdauer tickt */
/* Ausdauer: 1 alle 3 Minuten, läuft auch weiter, wenn das Spiel zu ist (volle 70 nach 3,5 Std) */
const STA_MS=180000;function staTick(){const now=Date.now();if(!S.staT||S.sta>=S.staMax){S.staT=now;return;}const n=Math.floor((now-S.staT)/STA_MS);if(n>0){S.sta=Math.min(S.staMax,S.sta+n);S.staT+=n*STA_MS;if(S.sta>=S.staMax)S.staT=now;refreshTop();saveGame();}}
setInterval(staTick,15000);setTimeout(staTick,500);
setTimeout(()=>{if(bpDaily()&&S.ch>1)toast('\ud83c\udf1f +2 Turm-Event-Tickets für heute');},2500);
WINFO.forEach(w=>{if(BOSSES[w[2]])BOSSES[w[2]][0]=w[3];if(AREA_EN[w[2]])AREA_EN[w[2]][0]=w[4];});
if(loadGame()){$('#starter').classList.add('hidden');
  const away=S.lastSeen?(Date.now()-S.lastSeen)/864e5:0;
  staTick();
  if(away>=7){S.sta+=70;S.faT+=10;S.ticketsH=(S.ticketsH||0)+3;S.dia+=200;S.lastSeen=Date.now();saveGame();
    setTimeout(()=>{const d=document.createElement('div');d.id='resOver';d.innerHTML=`<div class="over win">${winDeco()}<div class="ocard wcard"><div class="wbig" style="font-size:44px;margin-top:-40px">Willkommen!</div><div class="wsub">Schön, dass du wieder da bist</div><span class="sm muted">Du warst ${Math.floor(away)} Tage weg. Dein Rückkehrer-Paket:</span><div class="card stack wrew" style="text-align:left"><div class="row"><span class="grow">\u26a1 Ausdauer</span><b class="num">+70</b></div><div class="row"><span class="grow">\ud83d\udcdc Fähigkeiten-Tickets</span><b class="num">+10</b></div><div class="row"><span class="grow">\ud83d\udc12 Helden-Tickets</span><b class="num">+3</b></div><div class="row"><span class="grow">\ud83d\udc8e Diamanten</span><b class="num">+200</b></div></div><button class="btn gold wgo" id="ovOk">Abholen</button></div></div>`;$('#phone').appendChild(d);d.querySelector('#ovOk').onclick=()=>{d.remove();render();};},600);}}
else {
  const localTest=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('testprofil');
  if(!localTest)newPlayer();
  buildStarter();
}
// Auch bereits begonnene, leere Dörfer erhalten genau eine Produktion.
const vacant=S.vil.plots.find(p=>!p.b);
if(vacant&&S.vil.coins<100&&!S.vil.plots.some(p=>vRate(p)>0))
  Object.assign(vacant,{b:'banane',lv:1,t:Date.now()});
updateMailDot();
calendar();tallyEvent();advanceSeason(0);saveGame();
function checkDate(){
  if(!document.hidden){staTick();syncRewardDots();}
  if(!document.hidden&&calendar()){
    saveGame();
    if(S.starterReady&&!$('#meta').classList.contains('off')){
      closeModal();render();toast('Ein neuer Tag hat begonnen.');
    }
  }
}
addEventListener('visibilitychange',checkDate);setInterval(checkDate,30000);
render();
})();

