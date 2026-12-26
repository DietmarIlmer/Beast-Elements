import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const $=s=>document.querySelector(s);
const devMode=new URLSearchParams(location.search).get('dev')==='1';
const toast=(t,ms=1800)=>{const e=$('#toast');
  if(WB?.steps){
    const boss=enemies.find(b=>b.wb);
    if(boss&&t.includes(boss.nm))t='Phase '+(1+boss.bph)+' · '+t.split(boss.nm).pop().replace(/^[: ]+/,'');
  }
  GameIcons.setText(e,t);e.style.opacity=1;clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.opacity=0,ms);};
const rnd=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- Renderer, Szene, Kamera ---------- */
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=$('#c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(2.5,devicePixelRatio||1)); // scharfes Bild auf Handys mit hoher Auflösung
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const rimLight=new THREE.DirectionalLight(0xbdeaff,1.05);
rimLight.position.set(-4,4,-9);scene.add(rimLight);
scene.background=new THREE.Color(0x7cc7a0);scene.fog=new THREE.Fog(0x7cc7a0,36,72);
const camera=new THREE.PerspectiveCamera(42,1,.1,120);
const hemi=new THREE.HemisphereLight(0xfff6e0,0x4d7a5a,1.7);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1d0,2.6);sun.position.set(6,14,6);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:50});scene.add(sun);scene.add(sun.target);
function resize(){const r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
addEventListener('resize',resize);

/* Toon-Verlauf (3 Stufen) */
const gradTex=(()=>{const d=new Uint8Array([150,150,150,255,210,210,210,255,255,255,255,255]);const t=new THREE.DataTexture(d,3,1);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;})();
// Look im Kampf: Original (weiches Licht, keine Konturen). LOOK_O=false schaltet zurück auf Comic (Toon + Kontur).
const LOOK_O=true;
const mkMat=o=>{if(!LOOK_O)return new THREE.MeshToonMaterial(o);const p={...o};delete p.gradientMap;return new THREE.MeshStandardMaterial({roughness:.78,metalness:0,...p});};
const toon=(color,extra={})=>mkMat({color,gradientMap:gradTex,...extra});

/* ---------- Dschungel-Boden ---------- */
const FIELD_W=9, Z_TOP=-26, Z_BASE=12;
const XLIM=4.75, ZMIN=Z_TOP+6, ZMAX=Z_BASE+2.6;
// Spielfläche als abgerundetes Rechteck (Superellipse). Felswände stehen genau auf dem Rand, Gegner kommen aus einem Portal oben IN der Arena.
const ARN={A:5.15,z0:-23.6,z1:Z_BASE+4.5,n:5};ARN.cz=(ARN.z0+ARN.z1)/2;ARN.B=(ARN.z1-ARN.z0)/2;
const SPAWN_Z=ARN.z0+2.8,GATE_HW=1.0;
const arHW=z=>{const t=1-Math.pow(Math.min(1,Math.abs(z-ARN.cz)/ARN.B),ARN.n);return t<=0?0:ARN.A*Math.pow(t,1/ARN.n);};
function arClamp(p,r){p.z=Math.max(ARN.z0+r+.3,Math.min(ARN.z1-r-.3,p.z));const hw=Math.max(0,arHW(p.z)-r);p.x=Math.max(-hw,Math.min(hw,p.x));}
const arOut=(x,z,m)=>Math.abs(x)>arHW(z)+m||z<ARN.z0-m||z>ARN.z1+m;
function outPos(m,maxX){for(let k=0;k<60;k++){const x=rnd(-maxX,maxX),z=rnd(-52,30);if(arOut(x,z,m))return [x,z];}return [maxX,0];}
let PORTAL=null;   // so weit kann der Held laufen; Felsen markieren den Rand
const BP_POS=[[-3.75,Z_BASE-14.2],[3.75,Z_BASE-14.2],[-3.75,Z_BASE-6.7],[3.75,Z_BASE-6.7]];
const SUP_POS=[[-3.9,Z_BASE-9.05],[3.9,Z_BASE-9.05]]; // Totem links, Kaserne rechts
const WALL_Z=Z_BASE-15.4; // Wall vor den Türmen // Bauplätze links/rechts vom Weg
const MINE_POS=[[-2.8,Z_BASE-2.8],[3.4,Z_BASE+1.3]]; // Minen neben dem Lager
const nearBP=(x,z,r)=>BP_POS.concat(MINE_POS,SUP_POS).some(p=>Math.hypot(p[0]-x,p[1]-z)<r);
// Boden, Bäume, Steine, Himmel je Welt (wird beim Weltwechsel neu gebaut)
let worldG=null;
// Der Dschungelpfad hat dieselbe Mitte wie das Tor. Die bestehende UV-Fläche
// bleibt als Ersatz erhalten, wenn die Textur fehlt oder die Welt wechselt.
let floorReady=Promise.resolve();
const floorImages=new Map();
function floorImage(w){
  const path=w===0?'img/donnerpfad.webp':w===1?'img/glutpfad.webp':'img/weg'+(w+1)+'.webp';
  if(!floorImages.has(path)){
    const image=new Image();image.src=path;
    floorImages.set(path,image.decode().then(()=>image).catch(error=>{floorImages.delete(path);throw error;}));
  }
  return floorImages.get(path);
}
function paintedFloor(group,floor){
  floorReady=floorImage(WI).then(image=>{
    const map=new THREE.Texture(image);map.needsUpdate=true;
    if(group!==worldG){map.dispose();return;}
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
    map.repeat.set(FIELD_W*4.4/11.2,96/24);
    map.offset.set((1-map.repeat.x)/2,(1-map.repeat.y)/2+7/24);
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    floor.material.map.dispose();
    floor.material.map=map;
    floor.material.needsUpdate=true;
  }).catch(()=>{console.warn('Ersatzboden aktiv');});

  // Grundton, zwei Spitzenfarben, Blüte, Lichtpartikel, Wuchshöhe.
  const [stem,a,b,bloom,glint,height]=[
    [0x05382d,0xc7e549,0x33ba71,0xf23517,0xffdc58,1],
    [0x321732,0xf1541b,0x823331,0xff922b,0xff9d41,.72],
    [0x075258,0x7fffe8,0x2da79c,0xfe82a9,0xc5fcff,1.18],
    [0x4e2c1a,0xe29d44,0x979442,0xe76328,0xffda8b,.65],
    [0x215480,0xf8fdff,0x67d9ff,0xafffff,0xf4ffff,1.06],
    [0x78552d,0xffdb63,0xe29438,0xfff0a3,0xffecb2,1.13],
    [0x345539,0xd3c96b,0x7fbb5e,0xffe083,0xffe787,.82],
    [0x290e41,0xb852cc,0x594793,0x63ffe1,0xc89bff,1]
  ][WI];
  const crystal=WI===1||WI===4;
  // Gefaltete Blätter und Blüten in einem gemeinsamen Mesh. Ohne Schattenpass.
  const xyz=[],rgb=[],idx=[];
  let seed=873;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function blade(x,z,a,h,w,d,base,tip){
    const dx=Math.cos(a),dz=Math.sin(a),start=xyz.length/3;
    const c=new THREE.Color(base),end=new THREE.Color(tip);
    const point=(u,y,v,t)=>{
      xyz.push(x+dx*d*u-dz*w*v,y,z+dz*d*u+dx*w*v);
      const col=c.clone().lerp(end,t);rgb.push(col.r,col.g,col.b);
    };
    point(0,.1,0,0);
    point(.48,h*.77,-1,.27);
    point(.52,h,0,.68);
    point(.48,h*.8,1,.48);
    point(1,h*.68,0,1);
    for(const n of [0,1,2,0,2,3,1,4,2,2,4,3])idx.push(start+n);
  }
  for(const side of [-1,1])for(let z=-20;z<15;z+=.6+rand()*.65){
    const x=side*(arHW(z)-.26);
    if(nearBP(x,z,1.35)||Math.abs(z-WALL_Z)<.85)continue;
    const size=(.63+rand()*.52)*height;
    for(let i=0;i<8;i++){
      blade(x,z,i*2.4+rand()*.4,size*(.48+rand()*.57),size*(crystal?.11:.19),size*(crystal?.28:.47+.39*rand()),
        stem,i%2?a:b);
    }
    if(rand()<.38)for(let i=0;i<5;i++)
      blade(x,z,i*2.4,size*(1.16+i*.067),.09,.29,bloom,i%2?glint:bloom);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const leaves=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  group.userData.leaves=leaves;group.add(leaves);
  // Eine gemeinsame Punktwolke für Pollen, Funken oder Schnee am Rand.
  const motes=[],tints=[];
  for(let i=0;i<96;i++){
    const z=-20+rand()*34;
    motes.push((i%2?1:-1)*(arHW(z)-.35-rand()*.9),.45+rand()*1.5,z);
    const tint=new THREE.Color(glint).multiplyScalar(.5+rand()*.5);
    tints.push(tint.r,tint.g,tint.b);
  }
  const dust=new THREE.BufferGeometry();
  dust.setAttribute('position',new THREE.Float32BufferAttribute(motes,3));
  dust.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  const pollen=new THREE.Points(dust,new THREE.PointsMaterial({vertexColors:true,size:.19,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));
  pollen.name='Randlicht';
  pollen.userData.origin=dust.attributes.position.array.slice();
  dust.attributes.position.setUsage(THREE.DynamicDrawUsage);
  dust.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,2,-3),26);
  group.userData.pollen=pollen;group.add(pollen);
}
const rimSpeed=[0,1.45,-3.6,0,-1.05,0,.52,.28];
function moveRim(){
  const pollen=worldG?.userData.pollen;
  if(!pollen)return;
  pollen.visible=!reduced.matches&&!kongShot;
  if(!pollen.visible)return;
  // Dieselben 96 Lichtpunkte, unabhängig von Kampftempo und Zufallswürfen.
  const a=pollen.geometry.attributes.position,seed=pollen.userData.origin;
  const wind=WI===5?1.5:WI===3?.8:.32;
  const speed=rimSpeed[WI],gust=Math.sin(T*1.65);
  for(let i=0;i<a.count;i++){
    const j=i*3,y=seed[j+1],z=seed[j+2],u=T*(.55+y*.25)+z;
    const h=(y*3+T*speed*(.65+y*.28))%4;
    a.setXYZ(i,seed[j]+wind*(Math.sin(u)+gust*.4),
      speed===0?y+.26*Math.sin(u*1.6):.12+(h+4)%4,
      z+.42*Math.cos(u*.78));
  }
  a.needsUpdate=true;
  pollen.material.opacity=.65+.26*Math.cos(T*1.4);
}

// Nur für vollständig pro Welt/Arena erzeugte Landschaften. Mehrere
// Bäume, Felsen und Säulen teilen Geometrien und Materialien innerhalb
// der Gruppe. Globale Texturen und Sprite-Pool bleiben erhalten.
function releaseLandscape(g){
  g.removeFromParent();
  const geos=new Set(),mats=new Set(),maps=new Set(),sprites=[];
  g.traverse(n=>{
    if(n.isSprite){sprites.push(n);return;}
    if(n.isInstancedMesh)n.dispose();
    if(n.geometry)geos.add(n.geometry);
    for(const m of Array.isArray(n.material)?n.material:[n.material]){
      if(!m)continue;
      mats.add(m);
      if(m.map&&m.map!==gradTex&&m.map!==softTex)maps.add(m.map);
    }
  });
  // Erst nach der Traversierung aus der Gruppe lösen, damit kein
  // benachbarter Sprite übersprungen wird.
  sprites.forEach(recycleSprite);
  geos.forEach(g=>g.dispose());
  mats.forEach(m=>m.dispose());
  maps.forEach(t=>t.dispose());
  g.clear();
}
function buildGround(){const Wd=W();if(worldG)releaseLandscape(worldG);
  const G=worldG=new THREE.Group();scene.add(G);
  scene.background=new THREE.Color(Wd.sky);scene.fog=new THREE.Fog(Wd.sky,36,72);
  const dark=WI===7;hemi.intensity=dark?1.25:1.7;setTimeout(()=>{DAY={hi:hemi.intensity,hc:hemi.color.clone(),si:sun.intensity,sc:sun.color.clone(),bg:scene.background.clone()};},0);hemi.groundColor.set(dark?0x3a2a5a:WI===1?0x6a3a2a:0x4d7a5a);sun.color.set(dark?0xc8b0ff:WI===1?0xffc89a:WI===4?0xf0f6ff:0xfff1d0);sun.intensity=dark?2:2.6;
  const cv=document.createElement('canvas');cv.width=512;cv.height=1024;const c=cv.getContext('2d');const [dr,dg,db]=Wd.dots.split(',').map(Number);
  c.fillStyle=Wd.grass;c.fillRect(0,0,512,1024);
  for(let i=0;i<900;i++){c.fillStyle=`rgba(${dr+rnd(-25,25)|0},${dg+rnd(-25,25)|0},${db+rnd(-20,20)|0},.3)`;c.beginPath();c.ellipse(rnd(0,512),rnd(0,1024),rnd(4,16),rnd(2,7),rnd(0,3),0,7);c.fill();}
  if(Wd.lava){c.strokeStyle='rgba(255,110,30,.85)';c.lineCap='round';for(let i=0;i<40;i++){c.lineWidth=rnd(2,5);let x=rnd(0,512),y=rnd(0,1024);c.beginPath();c.moveTo(x,y);for(let k=0;k<5;k++){x+=rnd(-30,30);y+=rnd(-30,30);c.lineTo(x,y);}c.stroke();}}
  if(Wd.snow)for(let i=0;i<500;i++){c.fillStyle='rgba(255,255,255,.7)';c.beginPath();c.arc(rnd(0,512),rnd(0,1024),rnd(1,3),0,7);c.fill();}
  if(WI===2||WI===7)for(let i=0;i<14;i++){c.fillStyle=WI===2?'rgba(70,150,180,.55)':'rgba(70,40,90,.6)';c.beginPath();c.ellipse((i%2?rnd(10,130):rnd(380,500)),rnd(0,1024),rnd(25,55),rnd(12,26),rnd(0,3),0,7);c.fill();}
  c.fillStyle=Wd.path;c.beginPath();c.moveTo(190,0);c.bezierCurveTo(120,350,380,600,210,1024);c.lineTo(320,1024);c.bezierCurveTo(470,600,230,350,330,0);c.fill();
  for(let i=0;i<300;i++){c.fillStyle='rgba(0,0,0,.12)';c.beginPath();c.arc(rnd(150,360),rnd(0,1024),rnd(1,4),0,7);c.fill();}
  if(WI===6){c.strokeStyle='rgba(180,150,90,.35)';c.lineWidth=2;for(let y=0;y<1024;y+=40){c.beginPath();c.moveTo(150,y);c.lineTo(370,y);c.stroke();}}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const g=new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W*4.4,96),mkMat({map:tex,gradientMap:gradTex,emissive:Wd.lava?0x2a0800:0}));
  g.rotation.x=-Math.PI/2;g.position.z=-7;g.receiveShadow=true;G.add(g);
  paintedFloor(G,g);
  // Randdeko je Welt: Bäume, Nadelbäume, Kakteen-Säulen, Tempelsäulen, tote Bäume
  const kind=['baum','tot','baum','fels','tanne','busch','saeule','tot'][WI];
  const trunkG=new THREE.CylinderGeometry(.18,.28,1.6,6),crownG=kind==='tanne'?new THREE.ConeGeometry(1,2.4,7):new THREE.IcosahedronGeometry(1.1,0),bushG=new THREE.IcosahedronGeometry(.7,0);
  const trunkM=toon(Wd.trunk),crownM=Wd.crowns.map(x=>toon(x)),rockM=toon(Wd.rock);
  for(let i=0;i<95;i++){const [x,z]=outPos(2.3,15);const t=new THREE.Group();
    if(kind==='fels'){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(1,0),rockM);r.scale.set(rnd(.8,1.6),rnd(1,2.6),rnd(.8,1.6));r.position.y=.8;r.castShadow=true;t.add(r);}
    else if(kind==='saeule'){if(i%3){const r=new THREE.Mesh(new THREE.CylinderGeometry(.4,.45,rnd(1.5,3.5),10),rockM);r.position.y=r.geometry.parameters.height/2;r.castShadow=true;t.add(r);}else{const tr=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,3,6),trunkM);tr.position.y=1.5;t.add(tr);const cr=new THREE.Mesh(new THREE.ConeGeometry(1.2,.5,7),crownM[i%3]);cr.position.y=3.1;t.add(cr);}}
    else{const tr=new THREE.Mesh(trunkG,trunkM);tr.position.y=.8;tr.castShadow=true;t.add(tr);
      if(kind==='tot'){for(let k=0;k<3;k++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.05,.1,1,5),trunkM);b.position.set(0,1.5,0);b.rotation.set(rnd(-.9,.9),rnd(0,6),rnd(.5,1));b.translateY(.4);t.add(b);}if(WI===1&&i%4===0){const e=new THREE.Mesh(bushG,new THREE.MeshBasicMaterial({color:0xff6a1a}));e.scale.setScalar(.35);e.position.y=.2;t.add(e);}}
      else if(kind==='busch'){tr.visible=false;const cr=new THREE.Mesh(bushG,crownM[i%3]);cr.position.y=.4;cr.scale.set(rnd(.9,1.6),rnd(.5,.8),rnd(.9,1.6));cr.castShadow=true;t.add(cr);}
      else{const cr=new THREE.Mesh(crownG,kind==='tanne'?crownM[i%3]:crownM[i%3]);cr.position.y=kind==='tanne'?2.3:2.1;cr.scale.setScalar(rnd(.9,1.5));cr.castShadow=true;t.add(cr);
        if(Wd.snow){const sn=new THREE.Mesh(new THREE.ConeGeometry(.55,.7,7),toon(0xffffff));sn.position.y=cr.position.y+.9*cr.scale.x;t.add(sn);}}}
    t.position.set(x,0,z);t.rotation.y=rnd(0,6);G.add(t);}
  for(let i=0;i<26;i++){const b=new THREE.Mesh(bushG,Wd.snow?toon(0xf4f8ff):crownM[i%3]);{const [x,z]=outPos(1.6,10);b.position.set(x,.3,z);}b.scale.set(rnd(.8,1.4),rnd(.6,.9),rnd(.8,1.4));b.castShadow=true;G.add(b);}
  // Arena-Rand: unregelmäßige Felsbrocken in 3 Lagen rund um die ganze Spielfläche, dazu Deko je Welt
  {const base=new THREE.Color(Wd.rock),mats=[toon(Wd.rock),toon(base.clone().multiplyScalar(.74).getHex()),toon(base.clone().lerp(new THREE.Color(0xffffff),.16).getHex())];
    mats.forEach(m=>{m.flatShading=true;m.vertexColors=true;});
    const geos=[0,1,2].map(k=>{const g=new THREE.IcosahedronGeometry(1,1),P=g.attributes.position,v=new THREE.Vector3();
      for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);const f=1+.2*Math.sin(3.1*v.x+k*1.7)*Math.cos(2.6*v.y+k)+.12*Math.sin(4.3*v.z+k*2.3);v.multiplyScalar(f);if(v.y<-.2)v.y=-.2+(v.y+.2)*.56;P.setXYZ(i,v.x,v.y,v.z);}
      const colors=[];
      for(let i=0;i<P.count;i++){
        const light=.64+.45*Math.max(0,P.getY(i)+.4);
        colors.push(light,light,light);
      }
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      g.computeVertexNormals();return g;});
    const inst=[];for(let k=0;k<3;k++)for(let m=0;m<3;m++)inst.push([]);
    const put=(x,y,z,sx,sy,sz)=>{const M=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-.3,.3),rnd(0,6.3),rnd(-.3,.3))),new THREE.Vector3(sx,sy,sz));inst[(Math.random()*3|0)*3+(Math.random()*3|0)].push(M);};
    // Randlinie
    const per=[];for(let i=0;i<=1600;i++){const t=i/1600*Math.PI*2,c=Math.cos(t),sn=Math.sin(t);per.push([ARN.A*Math.sign(c)*Math.pow(Math.abs(c),2/ARN.n),ARN.cz+ARN.B*Math.sign(sn)*Math.pow(Math.abs(sn),2/ARN.n)]);}
    const nrm=(x,z)=>{const dz=z-ARN.cz;let nx=Math.sign(x)*Math.pow(Math.abs(x)/ARN.A,ARN.n-1)/ARN.A,nz=Math.sign(dz)*Math.pow(Math.abs(dz)/ARN.B,ARN.n-1)/ARN.B;const l=Math.hypot(nx,nz)||1;return [nx/l,nz/l];};
    const acc={blitz:'busch',feuer:'glut',wasser:'kristall',erde:'stumpf',eis:'kristall',wind:'busch',licht:'saeule',schatten:'kristall'}[Wd.el]||'busch';
    const accC={wasser:0x6fd8ff,eis:0xc8f6ff,schatten:0xb46bff}[Wd.el]||0xffe45c;
    const crysM=mkMat({color:accC,emissive:accC,emissiveIntensity:.45,gradientMap:gradTex,flatShading:true}),glowM=new THREE.MeshBasicMaterial({color:0xff7a1a}),
      leafM=toon(Wd.crowns[0]),leafM2=toon(Wd.crowns[1]||Wd.crowns[0]),colM=toon(0xe9dcc0),goldM=toon(0xffc93a),stM=toon(Wd.trunk);
    let acc_n=0;
    const accent=(x,z,nx,nz)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rnd(0,6.3);
      if(acc==='kristall'){for(let k=0;k<3;k++){const h=rnd(.8,1.8),c=new THREE.Mesh(new THREE.ConeGeometry(rnd(.18,.3),h,5),crysM);c.position.set(rnd(-.35,.35),h*.42,rnd(-.35,.35));c.rotation.set(rnd(-.4,.4),0,rnd(-.4,.4));c.castShadow=true;g.add(c);}}
      else if(acc==='glut'){for(let k=0;k<4;k++){const e=new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(.12,.24),0),glowM);e.position.set(rnd(-.6,.6),.08,rnd(-.6,.6));g.add(e);}const c=new THREE.Mesh(new THREE.ConeGeometry(.5,1.1,6),mats[1]);c.position.y=.5;c.castShadow=true;g.add(c);const t=new THREE.Mesh(new THREE.CircleGeometry(.22,10),glowM);t.rotation.x=-Math.PI/2;t.position.y=1.03;g.add(t);}
      else if(acc==='saeule'){const h=rnd(1.2,2.6),c=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,h,10),colM);c.position.y=h/2;c.rotation.z=rnd(-.12,.12);c.castShadow=true;g.add(c);const cp=new THREE.Mesh(new THREE.BoxGeometry(.8,.18,.8),goldM);cp.position.y=h;g.add(cp);}
      else if(acc==='stumpf'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.35,.45,.6,8),stM);c.position.y=.3;c.castShadow=true;g.add(c);for(let k=0;k<3;k++){const m=new THREE.Mesh(new THREE.SphereGeometry(.16,8,5,0,Math.PI*2,0,Math.PI/2),toon(0xd9502e));m.position.set(rnd(-.5,.5),.12,rnd(-.5,.5));g.add(m);}}
      else{for(let k=0;k<3;k++){const b=new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(.35,.6),0),k%2?leafM:leafM2);b.position.set(rnd(-.4,.4),rnd(.2,.5),rnd(-.4,.4));b.scale.y=.75;b.castShadow=true;g.add(b);}}
      G.add(g);acc_n++;};
    let acc_d=0,step=0,cnt=0;
    for(let i=1;i<per.length;i++){const [x0,z0]=per[i-1],[x,z]=per[i];acc_d+=Math.hypot(x-x0,z-z0);if(acc_d<step)continue;acc_d=0;step=rnd(.62,.9);cnt++;
      const [nx,nz]=nrm(x,z);
      {const r=rnd(.55,.95);const o=r*.72+.05;put(x+nx*o+rnd(-.1,.1),r*rnd(.12,.4),z+nz*o+rnd(-.1,.1),r*rnd(.95,1.35),r*rnd(.75,1.25),r*rnd(.95,1.35));}
      if(cnt%2===0){const r=rnd(1,1.75);const o=r*.8+.9+rnd(0,.7);put(x+nx*o,r*rnd(.35,.7),z+nz*o,r*rnd(.9,1.3),r*rnd(1.1,1.9),r*rnd(.9,1.3));}
      if(cnt%4===1){const r=rnd(1.4,2.4);const o=r*.8+2.6+rnd(0,1);put(x+nx*o,r*rnd(.3,.6),z+nz*o,r,r*rnd(1,1.6),r);}
      if(cnt%6===3&&Math.abs(z-ARN.z0)>3)accent(x+nx*rnd(.9,1.4),z+nz*rnd(.9,1.4),nx,nz);}
    // Portal-Höhle oben: zwei hohe Brocken und ein Querstein
    for(const sd of[-1,1])put(sd*2.35,1.1,ARN.z0-.55,1.25,2.6,1.2);
    put(0,3.25,ARN.z0-.75,3.3,.95,1.15);
    inst.forEach((L,k)=>{if(!L.length)return;const m=new THREE.InstancedMesh(geos[k/3|0],mats[k%3],L.length);L.forEach((M,i)=>m.setMatrixAt(i,M));m.castShadow=true;m.receiveShadow=true;G.add(m);});
    // außerhalb leicht abdunkeln, damit die Arena-Fläche klar zu sehen ist
    const sh=new THREE.Shape([new THREE.Vector2(-40,60),new THREE.Vector2(40,60),new THREE.Vector2(40,-40),new THREE.Vector2(-40,-40)]);
    sh.holes.push(new THREE.Path(per.filter((_,i)=>i%8===0).map(([x,z])=>new THREE.Vector2(x,-z))));
    const ov=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshBasicMaterial({color:WI===4?0x2a3a55:0x0c1a10,transparent:true,opacity:WI===4?.22:.3,depthWrite:false}));ov.rotation.x=-Math.PI/2;ov.position.y=.012;G.add(ov);
    // Leuchtende Randlinie innen
    const rl=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(per.filter((_,i)=>i%10===0).map(([x,z])=>{const [nx,nz]=nrm(x,z);return new THREE.Vector3(x-nx*.12,.03,z-nz*.12);}),true),240,.05,4,true),new THREE.MeshBasicMaterial({color:0xfff1c0,transparent:true,opacity:.35,depthWrite:false}));G.add(rl);
    // Drei versetzte Nebelschichten direkt zwischen den Felsen der Höhle.
    const P=new THREE.Group();P.name='Höhlenportal';P.position.set(0,1.14,ARN.z0+.25);
    const mist=mkTex(ctx=>{
      const glow=ctx.createRadialGradient(32,32,1,32,32,32);
      glow.addColorStop(0,'#fff');glow.addColorStop(.55,'#ffffff95');glow.addColorStop(1,'#ffffff00');
      ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
    });
    const plane=new THREE.PlaneGeometry(3.55,3.05);
    const layers=[0x160d2b,0x8544ce,0xffcb70].map((color,i)=>{
      const m=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:mist,color,transparent:true,opacity:[.9,.26,.06][i],
        depthWrite:false,blending:i?THREE.AdditiveBlending:THREE.NormalBlending}));
      m.position.set(0,-i*.18,i*.28);m.scale.setScalar(1-i*.17);m.rotation.x=-.24-i*.22;
      m.renderOrder=i;P.add(m);return m;
    });
    G.add(P);PORTAL={P,layers,pulse:0,ec:0xffcb70};}
  const rockG=new THREE.DodecahedronGeometry(.4,0);
  for(let i=0;i<14;i++){const r=new THREE.Mesh(rockG,rockM);{const [x,z]=outPos(1.4,9);r.position.set(x,.15,z);}r.scale.setScalar(rnd(.5,1.2));r.rotation.set(rnd(0,3),rnd(0,3),0);r.castShadow=true;G.add(r);}
}

/* Lager und Wall */
const base={hp:100,max:100};let campG=null;
(function camp(){
  const g=new THREE.Group();
  const hut=new THREE.Mesh(new THREE.BoxGeometry(3.2,1.4,2.2),toon(0x9a6a3a));hut.position.y=.7;hut.castShadow=true;g.add(hut);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(2.6,1.4,4),toon(0xc8873f));roof.position.y=2.1;roof.rotation.y=Math.PI/4;roof.castShadow=true;g.add(roof);
  const flag=new THREE.Mesh(new THREE.BoxGeometry(.06,1.6,.06),toon(0x5a3a1a));flag.position.set(1.4,2.4,0);g.add(flag);
  const cloth=new THREE.Mesh(new THREE.PlaneGeometry(.8,.5),toon(0xffc93a,{side:THREE.DoubleSide}));cloth.position.set(1.8,2.9,0);g.add(cloth);
  g.position.set(0,0,Z_BASE+1.5);scene.add(g);campG=g;
  const wallM=toon(0x8d7a5a);for(let i=-5;i<=5&&false;i++){const p=new THREE.Mesh(new THREE.CylinderGeometry(.22,.26,1.1,6),wallM);p.position.set(i*1.05,.55,Z_BASE-2.5);p.castShadow=true;scene.add(p);}
})();

/* ---------- Held laden ---------- */
const NAMES={idle:'standing_relax',run:'run',melee:'box_01',shoot:'fire',cast:'cast_a_spell',hit:'hit_to_body_01',fall:'fall',cheer:'cheer',dance:['dance_01','dance_02','dance_03','dance_04','dance_05','dance_06','dance_07','dance_08','dance_09'],defeat:'defeat_03'};
const LABEL={idle:'Stehen',run:'Laufen',melee:'Boxen (Nahkampf)',shoot:'Feuern (Blitzwurf)',cast:'Superangriff',hit:'Getroffen',fall:'Hinfallen (erschöpft)',cheer:'Jubeln',dance:'Freudentanz',defeat:'Niederlage'};
const hero={obj:null,mixer:null,act:{},cur:null,lock:0,hp:100,max:100,dead:0,face:0,atkCd:0,s1:0,s1Max:6,ult:0,mats:{},outline:[],hand:null,state:'idle',up:{},upA:null,upT:0,upD:0,dustT:0};
let loaded=false,MODEL_H=0,curModel='schimpanse';
const MODELS={schimpanse:{file:'./models/schimpanse.glb.txt',label:'\u26a1 Schimpanse',size:1,line:0x24140a},ente:{file:'./models/ente.glb.txt',label:'\ud83d\udca7 Ente',size:.9,line:0x8a5212,tail:{wag:1}},panda:{file:'./models/panda.glb.txt',label:'\ud83d\udd25 Roter Panda',size:.95,line:0x3a1608,tail:{slow:.16}},erdmann:{file:'./models/erdmann.glb.txt',label:'\ud83e\udea8 Erdmännchen',size:1,line:0x4a3018,tail:{lift:.45}},pinguin:{file:'./models/pinguin.glb.txt',label:'\u2744\ufe0f Pinguin',size:.9,line:0x10182a},hase:{file:'./models/hase.glb.txt',label:'\ud83c\udf2a\ufe0f Hase',size:1.12,line:0x5a3a10},lamm:{file:'./models/lamm.glb.txt',label:'\u2600\ufe0f Lamm',size:.9,line:0x7a6040},waschbaer:{file:'./models/waschbaer.glb.txt',label:'\ud83c\udf11 Waschbär',size:.95,line:0x2a2238,tail:{slow:.16}},mandrill:{file:'./models/mandrill.glb.txt',label:'\u26a1 Mandrill \u2b50',size:1.1,line:0x2a2a10},luchs:{file:'./models/luchs.glb.txt',label:'\ud83d\udd25 Luchs \u2b50',size:1.08,line:0x3a1406},otter:{file:'./models/otter.glb.txt',label:'\ud83d\udca7 Otter \u2b50',size:1.05,line:0x2a1608,tail:{lift:.45}},wildschwein:{file:'./models/wildschwein.glb.txt',label:'\ud83e\udea8 Wildschwein \u2b50',size:1.12,line:0x1e1a18},polarfuchs:{file:'./models/polarfuchs.glb.txt',label:'\u2744\ufe0f Polarfuchs \u2b50',size:1.08,line:0x3a5a7a,tail:{slow:.16}},fennek:{file:'./models/fennek.glb.txt',label:'\ud83c\udf2a\ufe0f Fennek \u2b50',size:1.12,line:0x5a4a30,tail:{slow:.12,lift:.2}},hirsch:{file:'./models/hirsch.glb.txt',label:'\u2600\ufe0f Hirsch \u2b50',size:1.2,line:0x4a2a10,tail:{wag:.5}},wolf:{file:'./models/wolf.glb.txt',label:'\ud83c\udf11 Wolf \u2b50',size:1.1,line:0x16141e,tail:{slow:.12,lift:.15}},gorilla:{file:'./models/gorilla.glb.txt',label:'\u26a1 Gorilla \ud83d\udc51',size:1.28,line:0x0a0a12},loewe:{file:'./models/loewe.glb.txt',label:'\ud83d\udd25 Löwe \ud83d\udc51',size:1.25,line:0x3a1806,tail:{slow:.14,lift:.35}},krokodil:{file:'./models/krokodil.glb.txt',label:'\ud83d\udca7 Krokodil \ud83d\udc51',size:1.25,line:0x0a2420,tail:{slow:.1,lift:.3}},nashorn:{file:'./models/nashorn.glb.txt',label:'\ud83e\udea8 Nashorn \ud83d\udc51',size:1.3,line:0x222222,tail:{wag:.6}},eisbaer:{file:'./models/eisbaer.glb.txt',label:'\u2744\ufe0f Eisbär \ud83d\udc51',size:1.3,line:0x2a4a6a,tail:{slow:.15}},drache:{file:'./models/drache.glb.txt',label:'\ud83c\udf2a\ufe0f Sturmdrache \ud83d\udc51',size:1.25,line:0x2a4a48,tail:{slow:.14,lift:.35}},tiger:{file:'./models/tiger.glb.txt',label:'\u2600\ufe0f Weißer Tiger \ud83d\udc51',size:1.25,line:0x5a4a20,tail:{slow:.14,lift:.35}},werwolf:{file:'./models/werwolf.glb.txt',label:'\ud83c\udf11 Werwolf \ud83d\udc51',size:1.28,line:0x0e0c1a,tail:{slow:.12,lift:.3}}};
async function glbBuf(txt){const data=txt.trim();
  let bin;
  if(Uint8Array.fromBase64)bin=Uint8Array.fromBase64(data);
  else{
    const raw=atob(data);bin=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bin[i]=raw.charCodeAt(i);
  }
  if(bin[0]===0x67)return bin.buffer; // 'glTF' roh, sonst zlib-gepackt
  return await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();}
const packs={},loadingPacks=new Map();
async function loadPack(k,prog){
  if(packs[k])return packs[k];
  if(!loadingPacks.has(k))loadingPacks.set(k,readPack(k,prog).finally(()=>loadingPacks.delete(k)));
  return loadingPacks.get(k);
}
async function readPack(k,prog){const r=await fetch(MODELS[k].file);const total=+r.headers.get('content-length')||0;const rd=r.body.getReader();let got=0,parts=[];
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;if(prog&&total)prog(got/total);}
  const txt=new TextDecoder().decode(await new Blob(parts).arrayBuffer());const bin={buffer:await glbBuf(txt)};
  return packs[k]=await new Promise((res,rej)=>new GLTFLoader().parse(bin.buffer,'./',g=>res(buildPack(g,k)),rej));}
(async()=>{try{try{GS=await (await fetch('./models/greatsword_anims.json')).json();}catch(e){console.warn('keine Großschwert-Animationen',e);}
  await loadPack('schimpanse',f=>{const n=Math.round(f*100);$('#lp').style.width=n+'%';$('#loadProgress').setAttribute('aria-valuenow',n);$('#lt').textContent='3D-Welt wird geladen … '+n+' %';});$('#lt').textContent='3D-Welt wird vorbereitet …';await loadStaff(0).catch(e=>console.warn(e));usePack('schimpanse');loaded=true;$('#load').style.display='none';CUR={w:WI,l:0};WAVES=genWaves(WI,0);startGame();timers.length=0;state='menu';if(document.getElementById('meta')){window.BE3D.ready=true;try{window.BEMETA&&BEMETA.render();}catch(e){}}else $('#home').style.display='flex';
  const wi=WI;preloadEnemies(wi).then(()=>{if(WI===wi&&!preparing&&!STORY)warmEnemies();});}catch(e){$('#lt').textContent='Fehler beim Laden: '+(e.message||e);}})();
function buildPack(gltf,key0){
  const o=gltf.scene;const P={obj:o,act:{},up:{},mats:{},outline:[],hand:null};
  // Größe angleichen: alle Helden gleich hoch wie der Schimpanse (mal Faktor je Tier)
  o.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(o),h0=bb.max.y-bb.min.y;if(!MODEL_H)MODEL_H=h0*2.0;const sc=MODEL_H*(MODELS[key0].size||1)/h0;o.scale.setScalar(sc);
  o.traverse(n=>{
    if(n.isMesh){n.castShadow=true;n.frustumCulled=false;
      const orig=n.material;const t=mkMat({map:orig.map,gradientMap:gradTex,color:0xffffff});sharpMap(t);sharpMap(orig);
      P.mats={orig,toon:t};n.material=LOOK_O?orig:t;
      if(n.isSkinnedMesh){ // Kontur (umgedrehte Hülle)
        const om=new THREE.MeshBasicMaterial({color:MODELS[key0].line||0x24140a,side:THREE.BackSide,visible:!LOOK_O});
        om.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\n transformed += normalize(objectNormal)*'+(0.013/sc).toFixed(5)+';');};om.customProgramCacheKey=()=>'olh'+(0.013/sc).toFixed(5);
        const ol=new THREE.SkinnedMesh(n.geometry,om);ol.bind(n.skeleton,n.bindMatrix);ol.frustumCulled=false;n.parent.add(ol);P.outline.push(ol);}
    }
    if(n.isBone&&/RightHand$/.test(n.name))P.hand=n;
  });
  P.mixer=new THREE.AnimationMixer(o);
  let hip0=null;o.traverse(n=>{if(!hip0&&n.isBone&&/Hips$/.test(n.name))hip0=n.position.clone();});
  for(const clip of gltf.animations){
    const key=Object.keys(NAMES).find(k=>[].concat(NAMES[k]).includes(clip.name.replace(/\.\d+$/,'')));if(!key)continue;
    // Wurzelbewegung entfernen: Hüfte bleibt an Ort und Stelle (nur Höhe bleibt)
    clip.tracks.forEach(tr=>{if(/Hips\.position$/.test(tr.name)){const v=tr.values,x0=hip0?hip0.x:v[0],z0=hip0?hip0.z:v[2];for(let i=0;i<v.length;i+=3){v[i]=x0;v[i+2]=z0;}}});
    // Schleifen nahtlos machen: Tripo-Clips beginnen erst bei 1/24 s und enden nicht auf dem Startbild -> Hänger + Zucken bei jedem Durchlauf
    if(['run','idle','dance'].includes(key)){const t0=Math.min(...clip.tracks.map(t=>t.times[0])),T=Math.max(...clip.tracks.map(t=>t.times[t.times.length-1]))-t0+1/24;
      clip.tracks.forEach(tr=>{const n=tr.times.length,s=tr.getValueSize(),tt=new Float32Array(n+1),vv=new Float32Array((n+1)*s);
        for(let i=0;i<n;i++)tt[i]=tr.times[i]-t0;tt[n]=T;vv.set(tr.values);for(let k=0;k<s;k++)vv[n*s+k]=tr.values[k];tr.times=tt;tr.values=vv;});clip.duration=T;}
    const a=P.mixer.clipAction(clip);P.act[key]=a;
    if(['melee','shoot','cast','hit','fall','cheer','defeat'].includes(key)){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;}
  }
  if(!P.act.fall&&P.act.defeat)P.act.fall=P.act.defeat; // fehlt 'Hinfallen' -> Niederlage als Ersatz
  // Bodenkorrektur: Fußgelenke in Ruhe messen (Tripo-Laufanimation senkt die Hüfte, Füße tauchen sonst ein)
  P.feet=[];o.traverse(n=>{if(n.isBone&&/(Left|Right)(Foot|ToeBase|Toe_End)$/.test(n.name))P.feet.push(n);});
  o.updateMatrixWorld(true);P.foot0=Math.min(...P.feet.map(b=>b.getWorldPosition(new THREE.Vector3()).y))-o.position.y;
  P.tail=o.getObjectByName('Tail');if(P.tail)P.tailQ=P.tail.quaternion.clone(); // eigener Schwanzknochen (Roter Panda)
  const UP=/Shoulder|Arm|Hand/; // nur Arme: Rumpf und Kopf bleiben im Laufrhythmus
  ['shoot','melee'].forEach(k=>{const c=P.act[k]?.getClip();if(!c)return;const u=c.clone();u.name=k+'_up';u.tracks=u.tracks.filter(t=>UP.test(t.name)&&/quaternion$/.test(t.name));const a=P.mixer.clipAction(u);a.setLoop(THREE.LoopOnce);P.up[k]=a;});
  buildGrip(P,hip0,UP);
  P.bind={};['RightShoulder','RightArm','RightForeArm','RightHand'].forEach(n=>{let r=null;o.traverse(x=>{if(!r&&x.isBone&&new RegExp(n+'$').test(x.name))r=x;});if(r)P.bind[n]=r.quaternion.clone();});
  // Hand in Ruhepose vermessen (für den Stab): Daumen- und Fingerrichtung im Modellraum
  o.updateMatrixWorld(true);const bn=n=>{let r=null;o.traverse(x=>{if(!r&&x.isBone&&new RegExp(n+'$').test(x.name))r=x;});return r;};
  const hd=P.hand,th=bn('RightHandThumb2')||bn('RightHandThumb1'),mid=bn('RightHandMiddle1');
  if(hd&&th&&mid){const inv=new THREE.Matrix4().copy(o.matrixWorld).invert();const w=b=>b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const ph=w(hd),pt=w(th),pm=w(mid);P.grip={ph,pt,pm,handQ:hd.getWorldQuaternion(new THREE.Quaternion()).premultiply(o.quaternion.clone().invert()),handS:hd.getWorldScale(new THREE.Vector3()).x/o.scale.x,h:MODEL_H*(MODELS[key0].size||1)/o.scale.x};}
  return P;}
// Großschwert-Animationen von Mixamo (gleiches Skelett): Stab mit beiden Händen halten
let GS=null,gripMode=false;
const GS_MAP={idle:'idle',run:'run',melee:'slash',shoot:'slash_4',hit:'impact'};
function buildGrip(P,hip0,UP){if(!GS)return;P.actBase=P.act;P.upBase=P.up;P.actGrip=Object.assign({},P.act);P.upGrip={};
  for(const [key,src] of Object.entries(GS_MAP)){const j=GS[src];if(!j)continue;const clip=THREE.AnimationClip.parse(j);clip.name='g_'+key;const k=hip0.y/j.hipsRestY;
    clip.tracks.forEach(tr=>{if(/Hips\.position$/.test(tr.name)){const v=tr.values;for(let i=0;i<v.length;i+=3){v[i]=hip0.x;v[i+1]*=k;v[i+2]=hip0.z;}}});
    const a=P.mixer.clipAction(clip);if(['melee','shoot','hit'].includes(key)){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;}P.actGrip[key]=a;
    if(key==='melee'||key==='shoot'){const u=clip.clone();u.name=clip.name+'_up';u.tracks=u.tracks.filter(t=>UP.test(t.name)&&/quaternion$/.test(t.name));const ua=P.mixer.clipAction(u);ua.setLoop(THREE.LoopOnce);P.upGrip[key]=ua;}}}
function applyMode(){const P=packs[curModel];if(!P)return;hero.mixer.stopAllAction();if(hero.upA){hero.upA.stop();hero.upA=null;}
  hero.act=gripMode&&P.actGrip?P.actGrip:(P.actBase||P.act);hero.up=gripMode&&P.upGrip?P.upGrip:(P.upBase||P.up);hero.cur=null;hero.state='';hero.lock=0;play('idle',0,{restart:true});attachStaff();}
// Held wechseln: Position, Blickrichtung und Spielstand bleiben
/* ---------- Stäbe ---------- */
const ELEMS=[{p:'stab',n:'\u26a1 Blitz',glow:0xffe45c,fx:'spark'},{p:'feuer',n:'\ud83d\udd25 Feuer',glow:0xff6a1a,fx:'ember'},{p:'wasser',n:'\ud83d\udca7 Wasser',glow:0x4fc3ff,fx:'drip'},{p:'wind',n:'\ud83c\udf2a\ufe0f Wind',glow:0x9fffd8,fx:'swirl'},{p:'licht',n:'\u2600\ufe0f Licht',glow:0xffe9a0,fx:'light'},{p:'eis',n:'\u2744\ufe0f Eis',glow:0x9fe8ff,fx:'frost'},{p:'erde',n:'\ud83e\udea8 Erde',glow:0x6fe08a,fx:'rock'},{p:'schatten',n:'\ud83c\udf11 Schatten',glow:0xb46bff,fx:'shade'}];
// Effekte je Seltenheit: Partikel pro Sekunde, Leuchtstärke, Schweif beim Laufen (ab Legendär), kreisende Teilchen (Mythisch)
const RFX=[{glow:.1,op:.25},{glow:.11,op:.3},{glow:.12,op:.35},{glow:.14,op:.4},{glow:.16,op:.45},{glow:.18,op:.5}];let elemIdx=0;
// Neue Reihenfolge: alter Ungewöhnlicher fällt weg, alles rückt eins nach unten, Mythisch = eigene Pay-Form ('mythisch')
const RARS=[['t1','Gewöhnlich'],['t2','Ungewöhnlich'],['t3','Selten'],['t4','Episch'],['t5','Legendär'],['t6','Mythisch']];
let STAFFS=[];function buildStaffs(){const E=ELEMS[elemIdx];STAFFS=RARS.map(([k,n])=>({k:E.p+'_'+k,n,glow:E.glow,file:'./models/'+E.p+'_'+k+'.glb.txt'}));}buildStaffs();
let staffIdx=0;const staffSrc={};const STAFF_MAT=new Map();let staffSkin=null;const SKINS=[null,{k:'skin_weihnacht',n:'\ud83c\udf84 Weihnachten',file:'./models/skin_weihnacht.glb.txt'}];let skinIdx=0;
const SCFG={len:1.0,side:.36,hgt:.2,gripAt:.25,flip:1,raise:.7};   // Länge relativ zur Figur, Griffpunkt am Stab (0=unten,1=oben)
async function loadStaff(i){const st=staffSkin||STAFFS[i];if(staffSrc[st.k])return staffSrc[st.k];const txt=await (await fetch(st.file)).text();const bin={buffer:await glbBuf(txt)};
  const g=await new Promise((res,rej)=>new GLTFLoader().parse(bin.buffer,'./',res,rej));const root=new THREE.Group();const sc=g.scene;
  const bb=new THREE.Box3().setFromObject(sc),H=bb.max.y-bb.min.y,cx=(bb.max.x+bb.min.x)/2,cz=(bb.max.z+bb.min.z)/2;
  sc.position.set(-cx/H,-bb.min.y/H,-cz/H);sc.scale.setScalar(1/H);   // Stab auf Länge 1, unten bei 0
  const ms=[];sc.traverse(n=>{if(n.isMesh)ms.push(n);});ms.forEach(n=>{{n.castShadow=true;const o0=n.material;const t=mkMat({map:o0.map,gradientMap:gradTex});sharpMap(t);sharpMap(o0);STAFF_MAT.set(t,o0);STAFF_MAT.set(o0,t);n.userData.toon=1;n.material=LOOK_O?o0:t;
    const ol=new THREE.Mesh(n.geometry,new THREE.MeshBasicMaterial({color:0x24140a,side:THREE.BackSide,visible:!LOOK_O}));ol.material.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed += normalize(normal)*'+(0.012*H).toFixed(4)+';');};ol.userData.outline=1;n.add(ol);}});
  root.add(sc);return staffSrc[st.k]=root;}
// Der Stab hängt an der Handfläche, bleibt aber großteils aufrecht (wie ein Wanderstab) und folgt der Hand nur teilweise.
// Bei Angriffen folgt er der Hand stärker, damit er mitschwingt.
function attachStaff(){if(hero.orb){hero.orb.forEach(o=>scene.remove(o));hero.orb=null;}if(hero.torch){hero.torch.forEach(t=>scene.remove(t));hero.torch=null;}if(hero.staff){scene.remove(hero.staff);hero.staff=null;}if(hero.staffGlow){scene.remove(hero.staffGlow);hero.staffGlow=null;}const P=packs[curModel];if(!P||!P.grip||staffIdx<0)return;const src=staffSrc[(staffSkin||STAFFS[staffIdx]).k];if(!src)return;
  const G=P.grip,s=src.clone();
  const fing=G.pm.clone().sub(G.ph).normalize(),thumb=G.pt.clone().sub(G.ph);thumb.addScaledVector(fing,-thumb.dot(fing)).normalize();
  const qModel=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),thumb);
  hero.staffQ=G.handQ.clone().invert().multiply(qModel);   // Stab-Drehung relativ zur Hand (Daumenrichtung)
  hero.staffMid=P.mid=P.mid||(()=>{let r=null;P.obj.traverse(x=>{if(!r&&x.isBone&&/RightHandMiddle1$/.test(x.name))r=x;});return r;})();
  hero.staffL=G.h*P.obj.scale.x*SCFG.len;s.scale.setScalar(hero.staffL);scene.add(s);hero.staff=s;hero.staffInit=0;try{staffLook();}catch(e){}staffUpdate(0);}
const _q1=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_p1=new THREE.Vector3(),_p2=new THREE.Vector3(),_p3=new THREE.Vector3(),_ax=new THREE.Vector3(),_sv=new THREE.Vector3(),_e=new THREE.Euler();
function bone(o,n){let r=null;o.traverse(x=>{if(!r&&x.isBone&&new RegExp(n+'$').test(x.name))r=x;});return r;}
// Oberarm etwas vom Körper wegdrehen (um die Blickachse der Figur), damit der Stab neben dem Kopf steht
function liftArm(a){const P=packs[curModel];if(!P||!a)return;const arm=P.rArm||(P.rArm=bone(P.obj,'RightArm'));if(!arm)return;
  if(P.liftSign==null){ // Richtung einmal ausmessen: welche Drehung bewegt die Hand nach außen?
    P.obj.updateMatrixWorld(true);const h0=hero.hand.getWorldPosition(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().copy(P.obj.matrixWorld).invert());
    const save=arm.quaternion.clone();rotWorld(arm,P.obj,.3);P.obj.updateMatrixWorld(true);const h1=hero.hand.getWorldPosition(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().copy(P.obj.matrixWorld).invert());
    arm.quaternion.copy(save);P.liftSign=Math.abs(h1.x)>Math.abs(h0.x)?1:-1;}
  rotWorld(arm,P.obj,a*P.liftSign);}
function rotWorld(b,o,ang){_ax.set(0,0,1).applyQuaternion(o.quaternion);_q3.setFromAxisAngle(_ax,ang);b.parent.getWorldQuaternion(_q1);b.getWorldQuaternion(_q2);
  _q2.premultiply(_q3);b.quaternion.copy(_q1.invert().multiply(_q2));}
// Schwebender Stab: steht neben dem Helden auf Schulterhöhe, folgt mit leichter Verzögerung, wippt und dreht sich langsam.
// Beim Angriff kippt er mit der Spitze zum Ziel. Die Hände bleiben frei, alle Animationen passen.
const _tp=new THREE.Vector3(),_fw=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0);let staffT=0;
function palm(P,side){const h=P[side+'H']||(P[side+'H']=bone(P.obj,side==='r'?'RightHand':'LeftHand')),m=P[side+'M']||(P[side+'M']=bone(P.obj,side==='r'?'RightHandMiddle1':'LeftHandMiddle1'));
  return h.getWorldPosition(new THREE.Vector3()).lerp(m.getWorldPosition(new THREE.Vector3()),.5);}
// Schärfere Texturstufe aus der Distanz: Tripo-Texturen bestehen aus vielen kleinen Inseln, die in den groben Stufen ineinanderlaufen (helle Linien an Nähten)
function sharpMap(m){if(!m||!m.map)return;m.map.anisotropy=renderer.capabilities.getMaxAnisotropy();m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -1.5 )'));};m.customProgramCacheKey=()=>'sharpmap';m.needsUpdate=true;}
const _gv=new THREE.Vector3();
function groundUpdate(dt){const P=packs[curModel];if(!P||!P.feet||!P.feet.length||!hero.obj)return;const o=hero.obj;
  let tgt=0;if(!(hero.dead>0)){o.updateMatrixWorld(true);let m=1e9;for(const b of P.feet){b.getWorldPosition(_gv);if(_gv.y<m)m=_gv.y;}tgt=Math.max(0,P.foot0-(m-o.position.y-(ride?.group.position.y||0)));}
  o.position.y+=(tgt-o.position.y)*Math.min(1,dt*25);}
// Kleine Blicke nur in Ruhe. Vor dem nächsten Mixer-Schritt die unveränderte Pose herstellen.
let glanceBone=null;
const restHead=new THREE.Quaternion();
function idleGlance(){
  const P=packs[curModel];
  if(!P||hero.state!=='idle'||hero.dead>0||ride||state!=='play'||reduced.matches)return;
  if(P.neckLook===undefined)P.neckLook=bone(P.obj,'Head');
  if(!P.neckLook)return;
  glanceBone=P.neckLook;restHead.copy(glanceBone.quaternion);
  const t=T*(curModel==='ente'?3.1:curModel==='panda'?1.55:2.1);
  glanceBone.rotateY(.16*Math.sin(t)*Math.max(0,Math.sin(.73*t)));
  glanceBone.rotateZ((curModel==='panda'?.13:.055)*Math.sin(t*.8));
}
// Schwanz schwingt mit: Feder, angetrieben von Laufen und Drehen
const _tq=new THREE.Quaternion(),_te=new THREE.Euler(),_tlp=new THREE.Vector3();const TLS={x:0,y:0,vx:0,vy:0,t:0,yaw:null,pos:null,sp:0};window.__TLS=TLS;
function tailUpdate(dt){const P=packs[curModel];if(!P||!P.tail||!hero.obj||dt<=0)return;dt=Math.min(dt,.05);TLS.t+=dt;
  hero.obj.getWorldPosition(_tlp);const sp=TLS.pos?_tlp.distanceTo(TLS.pos)/dt:0;TLS.pos=(TLS.pos||new THREE.Vector3()).copy(_tlp);
  const yaw=hero.obj.rotation.y;let dy=TLS.yaw===null?0:yaw-TLS.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));TLS.yaw=yaw;
  TLS.sp=sp;TLS.mh=MODEL_H;const run=Math.min(1,sp/(MODEL_H*2.5));
  const ra=hero.act.run,ph=ra&&ra.isRunning()?ra.time/ra.getClip().duration*Math.PI*2:TLS.t*9; // im Takt der Laufanimation
  const TP=MODELS[curModel].tail||{},wag=(TP.wag?Math.sin(TLS.t*(run>.3?7:4.5))*.35*TP.wag:0)+(TP.slow?Math.sin(TLS.t*1.3)*TP.slow:0); // Ente wedelt, Buschschwänze wiegen langsam // Ente: wedelt ständig
  const tx=(TP.lift||0)+Math.sin(ph*2)*.14*run+.12*run+Math.sin(TLS.t*1.3)*.03,   // wippt pro Schritt, beim Rennen etwas angehoben
        ty=Math.sin(ph-.9)*.38*run+Math.sin(TLS.t*1.7)*.08*(1-run)-dy/dt*.07+wag; // pendelt pro Doppelschritt einmal hin und her, beim Drehen nach außen
  const k=110,d=10;TLS.vx+=((tx-TLS.x)*k-TLS.vx*d)*dt;TLS.vy+=((Math.max(-.7,Math.min(.7,ty))-TLS.y)*k-TLS.vy*d)*dt;TLS.x+=TLS.vx*dt;TLS.y+=TLS.vy*dt;
  P.tail.quaternion.copy(P.tailQ).multiply(_tq.setFromEuler(_te.set(TLS.x,TLS.y,0)));}
function staffUpdate(dt){const s=hero.staff;if(!s||!hero.obj)return;const P=packs[curModel];const H=P.grip.h*P.obj.scale.x;staffT+=dt;
  if(gripMode){hero.obj.updateMatrixWorld(true);const r=palm(P,'r'),l=palm(P,'l');_ax.copy(r).sub(l);if(_ax.lengthSq()<1e-8)_ax.set(0,1,0);_ax.normalize();if(SCFG.flip)_ax.negate();_ax.addScaledVector(_up,SCFG.raise).normalize();   // Spitze etwas anheben: wie ein Magier, nicht wie eine Lanze
    s.quaternion.setFromUnitVectors(_up,_ax);s.position.copy(r).add(l).multiplyScalar(.5).addScaledVector(_ax,-SCFG.gripAt*hero.staffL);
    if(hero.staffGlow){hero.staffGlow.position.copy(s.position).addScaledVector(_ax,hero.staffL*.9);hero.staffGlow.scale.setScalar(hero.staffL*(.3+Math.sin(staffT*4)*.04));}
    return;}
  const side=P.grip.ph.x>0?1:-1;   // Seite der rechten Hand
  // Angriff: Richtung zum Ziel
  const atk=hero.upA||(hero.lock>0&&['shoot','melee','cast'].includes(hero.state));hero.staffA=(hero.staffA||0)+((atk?1:0)-(hero.staffA||0))*Math.min(1,dt*(atk?14:5));
  const t=nearest(hero.obj.position,8);
  _fw.set(0,0,1).applyQuaternion(hero.obj.quaternion);if(t){_fw.set(t.g.position.x-hero.obj.position.x,0,t.g.position.z-hero.obj.position.z).normalize();}
  // Zielposition (unteres Stabende) = fester Platz neben dem Helden (+ kleiner Ruck nach vorn beim Angriff)
  // Platz neben dem Helden als Winkel + Abstand um ihn herum: beim Umdrehen gleitet der Stab im Bogen um den Helden (nie durch ihn hindurch)
  _tp.set(side*SCFG.side*H,0,-.05*H).applyQuaternion(hero.obj.quaternion);const angT=Math.atan2(_tp.x,_tp.z),rad=Math.hypot(_tp.x,_tp.z);
  if(!hero.staffInit){hero.staffAng=angT;hero.staffInit=1;s.position.copy(hero.obj.position);}
  let da=angT-hero.staffAng;da=Math.atan2(Math.sin(da),Math.cos(da));
  // bei großen Drehungen den Weg hinter dem Helden nehmen
  const back=hero.obj.rotation.y+Math.PI;let db=back-hero.staffAng;db=Math.atan2(Math.sin(db),Math.cos(db));
  if(Math.abs(da)>2.2&&Math.sign(db)!==Math.sign(da))da-=Math.sign(da)*Math.PI*2;
  hero.staffAng+=da*(1-Math.exp(-dt*9));
  _tp.set(Math.sin(hero.staffAng)*rad,(ride?.group.position.y||0)+SCFG.hgt*H+Math.sin(staffT*2.2)*.03*H,Math.cos(hero.staffAng)*rad).add(hero.obj.position).addScaledVector(_fw,hero.staffA*.1*H);
  _sv.copy(s.position);s.position.lerp(_tp,1-Math.exp(-dt*20));
  if(s.position.distanceTo(_tp)>.12*H)s.position.sub(_tp).setLength(.12*H).add(_tp);
  const vel=_p3.copy(s.position).sub(_sv).divideScalar(Math.max(dt,1e-3));
  // Neigung: leicht nach außen, schwingt etwas nach, beim Angriff zeigt die Spitze zum Ziel
  _ax.set(side*.12,1,0).applyQuaternion(hero.obj.quaternion);_ax.addScaledVector(vel,-.03/Math.max(H,.1));_ax.addScaledVector(_fw,hero.staffA*.9).normalize();
  _q1.setFromUnitVectors(_up,_ax);_q2.setFromAxisAngle(_up,staffT*.8);s.quaternion.copy(_q1).multiply(_q2);
  if(!hero.staffGlow){const g=spr(true);g.material.color.set(ELEMS[elemIdx].glow);scene.add(g);hero.staffGlow=g;}
  _ax.set(0,1,0).applyQuaternion(s.quaternion);hero.staffGlow.position.copy(s.position).addScaledVector(_ax,hero.staffL*.9);
  const F=RFX[Math.max(0,staffIdx)]||RFX[0];
  const gs=hero.staffL*(F.glow+Math.sin(staffT*4)*.03+hero.staffA*.2);hero.staffGlow.scale.setScalar(gs);hero.staffGlow.material.opacity=F.op+hero.staffA*.3;
  staffFx(dt,hero.staffGlow.position,vel,F,H);}
// ---------- Element-Effekte am Kristall ----------
// Eigene Formen pro Element (auf Canvas gezeichnet): Flamme, Blitz, Tropfen, Windsichel
function mkTex(draw){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');draw(g);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const TEX={
  flame:mkTex(g=>{const gr=g.createRadialGradient(32,44,2,32,40,26);gr.addColorStop(0,'rgba(255,255,230,1)');gr.addColorStop(.35,'rgba(255,210,80,1)');gr.addColorStop(.7,'rgba(255,110,20,.9)');gr.addColorStop(1,'rgba(220,40,0,0)');
    g.fillStyle=gr;g.beginPath();g.moveTo(32,2);g.bezierCurveTo(40,18,54,28,52,44);g.bezierCurveTo(50,58,40,62,32,62);g.bezierCurveTo(24,62,14,58,12,44);g.bezierCurveTo(10,28,24,18,32,2);g.fill();}),
  bolt:mkTex(g=>{g.lineJoin='round';g.lineCap='round';g.strokeStyle='rgba(255,230,90,.55)';g.lineWidth=11;const z=()=>{g.beginPath();g.moveTo(40,2);g.lineTo(24,28);g.lineTo(38,32);g.lineTo(20,62);g.stroke();};z();g.strokeStyle='#fff';g.lineWidth=4;z();}),
  drop:mkTex(g=>{const gr=g.createRadialGradient(28,40,2,32,40,24);gr.addColorStop(0,'rgba(240,255,255,1)');gr.addColorStop(.4,'rgba(120,220,255,1)');gr.addColorStop(1,'rgba(20,110,230,.9)');
    g.fillStyle=gr;g.beginPath();g.moveTo(32,4);g.bezierCurveTo(40,22,52,32,50,44);g.bezierCurveTo(48,56,40,62,32,62);g.bezierCurveTo(24,62,16,56,14,44);g.bezierCurveTo(12,32,24,22,32,4);g.fill();
    g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.ellipse(25,42,4,7,-.4,0,7);g.fill();}),
  swirl:mkTex(g=>{g.lineCap='round';for(let k=0;k<3;k++){g.strokeStyle=`rgba(${k?200:255},255,${k?230:255},${.9-k*.25})`;g.lineWidth=7-k*2;g.beginPath();g.arc(32,32,22-k*6,.2+k,3.6+k);g.stroke();}}),
  flake:mkTex(g=>{g.lineCap='round';g.translate(32,32);for(const [w,c] of [[7,'rgba(150,220,255,.6)'],[3,'#fff']]){g.strokeStyle=c;g.lineWidth=w;for(let i=0;i<6;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,-26);g.moveTo(0,-15);g.lineTo(-7,-22);g.moveTo(0,-15);g.lineTo(7,-22);g.stroke();}}}),
  rock:mkTex(g=>{const gr=g.createLinearGradient(14,10,50,54);gr.addColorStop(0,'#c9a77a');gr.addColorStop(.6,'#8a6a45');gr.addColorStop(1,'#5a4128');g.fillStyle=gr;
    g.beginPath();[[32,6],[52,18],[58,38],[44,58],[20,56],[6,36],[14,14]].forEach(([x,y])=>g.lineTo(x,y));g.closePath();g.fill();g.strokeStyle='#3b2a18';g.lineWidth=4;g.stroke();
    g.fillStyle='rgba(255,240,200,.5)';g.beginPath();g.moveTo(18,18);g.lineTo(32,12);g.lineTo(28,26);g.fill();}),
  leaf:mkTex(g=>{const gr=g.createRadialGradient(32,32,2,32,32,30);gr.addColorStop(0,'rgba(220,255,200,1)');gr.addColorStop(.5,'rgba(110,224,138,.9)');gr.addColorStop(1,'rgba(40,140,70,0)');g.fillStyle=gr;
    g.beginPath();g.ellipse(32,32,13,26,.6,0,7);g.fill();}),
  smoke:mkTex(g=>{for(const [x,y,r] of [[26,36,18],[38,30,16],[32,24,12]]){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(60,20,90,.75)');gr.addColorStop(.6,'rgba(40,10,70,.4)');gr.addColorStop(1,'rgba(20,0,40,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);}}),
  moon:mkTex(g=>{g.fillStyle='rgba(200,140,255,.35)';g.beginPath();g.arc(32,32,28,0,7);g.fill();g.fillStyle='#f0dcff';g.beginPath();g.arc(32,32,22,0,7);g.fill();
    g.globalCompositeOperation='destination-out';g.beginPath();g.arc(42,26,20,0,7);g.fill();}),
  star:mkTex(g=>{const gr=g.createRadialGradient(32,32,0,32,32,30);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,240,170,.8)');gr.addColorStop(1,'rgba(255,200,80,0)');g.fillStyle=gr;
    g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?7:31;g.lineTo(32+Math.cos(a)*r,32+Math.sin(a)*r);}g.closePath();g.fill();}),
};
// Pro Element: Textur, Farben, Verhalten
const EFX={
  spark:{tex:'bolt',col:[0xfff27a,0xffffff,0xbfe8ff]},
  ember:{tex:'flame',col:[0xffffff],normal:1},
  drip:{tex:'drop',col:[0xffffff,0xd8f6ff]},
  swirl:{tex:'swirl',col:[0x9fffd8,0xd9fff0]},
  shade:{tex:'moon',col:[0xd9b3ff,0xb46bff]},
  rock:{tex:'rock',col:[0xffffff],normal:1},
  frost:{tex:'flake',col:[0xffffff,0xdaf4ff,0xb0e4ff]},
  light:{tex:'star',col:[0xfff2b0,0xffffff,0xffd36a]},
};
// Seltenheit: Menge, Größe, Anzahl kreisender Teile
// Effekte erst ab Legendär; darunter nur ein schwacher Schimmer am Kristall
const RLV=[null,null,null,null,{rate:7,sz:.85,orbit:0,trail:1},{rate:10,sz:.95,orbit:5,trail:1}];
const _fp=new THREE.Vector3();
function clearFx(){if(hero.orb){hero.orb.forEach(o=>scene.remove(o));hero.orb=null;}if(hero.torch){hero.torch.forEach(t=>scene.remove(t));hero.torch=null;}}
function staffFx(dt,c,vel,F,H){const E=ELEMS[elemIdx],X=EFX[E.fx],L=hero.staffL,lv=RLV[Math.max(0,staffIdx)];if(!lv){clearFx();return;}const z=lv.sz,tex=TEX[X.tex];
  const moving=vel.lengthSq()>.5;hero.fxAcc=(hero.fxAcc||0)+dt*(lv.rate+(lv.trail&&moving?6:0)+hero.staffA*8);
  while(hero.fxAcc>=1){hero.fxAcc-=1;_fp.copy(c).add(_p2.set(rnd(-1,1),rnd(0,.8),rnd(-1,1)).multiplyScalar(.08*L));
    if(E.fx==='ember'){ // der Kristall brennt: Flammen züngeln nach oben, kleine Glut fliegt mit
      emit(_fp,{tex,n:1,col:0xffffff,spd:.15*L,life:.45,size:.1*L*z,end:.2,grav:-1.6*L,drag:2,lift:1,add:false,op:.85});
      if(Math.random()<.5)emit(_fp,{n:1,col:0xffa040,spd:.5*L,life:.9,size:.035*L*z,end:.2,grav:-1*L,drag:1.5,lift:1});}
    else if(E.fx==='drip'){ // Tropfen fallen, kleine Bläschen steigen
      if(Math.random()<.6)emit(_fp,{tex,n:1,col:X.col,spd:.05*L,life:.9,size:.08*L*z,end:.7,grav:3*L,drag:.3,lift:-1,add:false,op:.9});
      else emit(_fp,{n:1,col:0xbff0ff,spd:.2*L,life:.8,size:.04*L*z,end:.3,grav:-.6*L,drag:2,lift:1});}
    else if(E.fx==='swirl'){ // Windsicheln wirbeln um den Kristall
      emit(_fp,{tex,n:1,col:X.col,spd:.7*L,life:.5,size:.11*L*z,end:.6,drag:2,rot:rnd(0,6.3)});}
    else if(E.fx==='shade'){ // Schatten: dunkler Rauch zieht hoch, violette Funken
      if(Math.random()<.6)emit(_fp,{tex:TEX.smoke,n:1,col:0xffffff,spd:.1*L,life:1,size:.09*L*z,end:2,grav:-.6*L,drag:2,lift:1,add:false,op:.8,rot:rnd(0,6.3)});
      else emit(_fp,{n:1,col:[0xc58cff,0x8a3dff],spd:.35*L,life:.5,size:.03*L*z,end:.1,drag:3});}
    else if(E.fx==='rock'){ // Erde: Steinbröckchen bröseln ab, grüne Lebensfunken steigen
      if(Math.random()<.55)emit(_fp,{tex,n:1,col:0xffffff,spd:.25*L,life:.8,size:.05*L*z,end:.8,grav:2.5*L,drag:.5,add:false,op:1,rot:rnd(0,6.3)});
      else emit(_fp,{tex:TEX.leaf,n:1,col:[0x9dffb0,0x6fe08a],spd:.12*L,life:.9,size:.06*L*z,end:.2,grav:-.5*L,drag:2,lift:1,rot:rnd(0,6.3)});}
    else if(E.fx==='frost'){ // Eis: Schneeflocken rieseln langsam, feiner Frostnebel
      if(Math.random()<.65)emit(_fp,{tex,n:1,col:X.col,spd:.15*L,life:1.1,size:.07*L*z,end:.5,grav:.35*L,drag:2,lift:-1,rot:rnd(0,6.3)});
      else emit(_fp,{n:1,col:0xdff6ff,spd:.1*L,life:.7,size:.06*L*z,end:1.6,drag:2,op:.5});}
    else if(E.fx==='light'){ // Licht: goldene Funkeln steigen sanft auf
      emit(_fp,{tex,n:1,col:X.col,spd:.12*L,life:.9,size:.07*L*z,end:.1,grav:-.5*L,drag:2,lift:1,rot:rnd(0,.8)});}
    else { // Blitz: kleine Blitzzacken und Funken
      emit(_fp,{tex,n:1,col:X.col,spd:.25*L,life:.12,size:.09*L*z,end:1.1,drag:6,rot:rnd(-.6,.6)});
      if(Math.random()<.5)emit(_fp,{n:2,col:0xffffff,spd:1.4*L,life:.16,size:.03*L*z,end:.1,drag:6});}
  }
  // Blitz: gelegentlich ein echter Bogen vom Kristall weg
  if(E.fx==='spark'&&Math.random()<dt*(staffIdx>=5?1.2:.6)){_fp.copy(c).add(_p2.set(rnd(-1,1),rnd(-.6,.2),rnd(-1,1)).normalize().multiplyScalar(.3*L*z));zap(c.clone(),_fp.clone(),0xfff27a);}
  // Feuer: der Kristall brennt dauerhaft wie eine Fackel
  if(E.fx==='ember'){if(!hero.torch){hero.torch=[0,1].map(k=>{const t=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.flame,transparent:true,depthWrite:false,fog:false,blending:k?THREE.AdditiveBlending:THREE.NormalBlending}));scene.add(t);return t;});}
    hero.torch.forEach((t,k)=>{const f=1+Math.sin(staffT*17+k)*.08+Math.sin(staffT*29)*.05;t.scale.set(.13*L*z*f*(k?.7:1),.2*L*z*f*(k?.7:1),1);t.position.copy(c).add(_p2.set(0,.13*L,0));t.material.opacity=k?.5:.9;});}
  else if(hero.torch){hero.torch.forEach(t=>scene.remove(t));hero.torch=null;}
  // kreisende Teile (ab Episch): Flammen, Blitze, Tropfen oder Windsicheln
  const n=lv.orbit;
  if(n){if(!hero.orb||hero.orb.length!==n){if(hero.orb)hero.orb.forEach(o=>scene.remove(o));hero.orb=[];for(let i=0;i<n;i++){const o=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:(E.fx==='drip'||X.normal)?THREE.NormalBlending:THREE.AdditiveBlending,fog:false}));o.material.color.set(X.col[0]);scene.add(o);hero.orb.push(o);}}
    const sp=E.fx==='light'||E.fx==='frost'||E.fx==='rock'||E.fx==='shade'?1.6:E.fx==='swirl'?4:E.fx==='spark'?3:2,r=.36*L;
    hero.orb.forEach((o,i)=>{const a=staffT*sp+i*Math.PI*2/n;o.position.set(c.x+Math.cos(a)*r,c.y+Math.sin(a*1.5+i)*.07*L,c.z+Math.sin(a)*r);
      let sc=.09*L*z;if(E.fx==='ember')sc*=1+Math.sin(staffT*13+i*2)*.18;if(E.fx==='spark'){sc*=Math.random()<.25?1.4:1;o.material.rotation=rnd(-.5,.5);}
      if(E.fx==='swirl')o.material.rotation=-a*1.5;if(E.fx==='frost'||E.fx==='rock')o.material.rotation=staffT*1.2+i;if(E.fx==='shade')o.material.rotation=-Math.atan2(Math.sin(a),Math.cos(a))*.3;if(E.fx==='light'){sc*=1+Math.sin(staffT*6+i*1.7)*.35;o.material.rotation=staffT*.8;}o.scale.setScalar(sc);
      // Schweif hinter jedem kreisenden Teil
      if(Math.random()<dt*14){if(E.fx==='ember')emit(o.position,{tex,n:1,col:0xffffff,spd:.05*L,life:.35,size:sc*.6,end:.2,grav:-1*L,drag:3,add:false,op:.9});
        else if(E.fx==='shade')emit(o.position,{tex:TEX.smoke,n:1,col:0xffffff,spd:.02*L,life:.5,size:sc*.7,end:1.5,drag:3,add:false,op:.5});
        else if(E.fx==='rock')emit(o.position,{n:1,col:0xb89870,spd:.03*L,life:.4,size:sc*.4,end:1.4,drag:3,add:false,op:.5});
        else if(E.fx==='drip')emit(o.position,{n:1,col:0x9fe4ff,spd:.02*L,life:.3,size:sc*.35,end:.2,drag:3});
        else emit(o.position,{n:1,col:X.col[0],spd:.02*L,life:.2,size:sc*.4,end:.1,drag:3});}});}
  else if(hero.orb){hero.orb.forEach(o=>scene.remove(o));hero.orb=null;}}
function usePack(k){const P=packs[k];if(!P)return;const old=hero.obj;
  if(old){P.obj.position.copy(old.position);P.obj.rotation.y=old.rotation.y;scene.remove(old);hero.mixer.stopAllAction();}
  if(hero.upA){hero.upA.stop();}
  Object.assign(hero,{obj:P.obj,mixer:P.mixer,act:gripMode&&P.actGrip?P.actGrip:(P.actBase||P.act),up:gripMode&&P.upGrip?P.upGrip:(P.upBase||P.up),mats:P.mats,outline:P.outline,hand:P.hand,cur:null,upA:null,state:'',lock:0,rising:0});
  P.obj.traverse(n=>{if(n.isMesh&&!P.outline.includes(n))n.material=comic?P.mats.toon:P.mats.orig;});P.outline.forEach(o=>o.visible=comic);
  scene.add(P.obj);curModel=k;play(hero.dead>0?'fall':'idle',0,{restart:true});buildAnimPanel();attachStaff();
  syncDevHero(k);}

function play(k,fade=.18,opts={}){const a=hero.act[k];if(!a)return 0;
  if(hero.cur===a&&!opts.restart)return a.getClip().duration;
  const loop=(k==='idle'||k==='run')&&!opts.restart;
  if(loop){a.stopFading();a.enabled=true;}else a.reset(); // Schleifen laufen weiter statt von vorne
  a.setEffectiveTimeScale(opts.speed||1);a.setEffectiveWeight(1);
  if(opts.from!=null)a.time=opts.from;
  if(hero.cur&&hero.cur!==a)a.crossFadeFrom(hero.cur,fade,false);a.play();hero.cur=a;hero.state=k;return a.getClip().duration/(opts.speed||1);}

/* ---------- Steuerung ---------- */
const joy={x:0,y:0,id:null};
(function(){const A=$('#app'),J=$('#joy'),K=$('#knob');const R=50;let ox=0,oy=0;
  const set=(cx,cy)=>{let dx=cx-ox,dy=cy-oy;const l=Math.hypot(dx,dy);if(l>R){dx*=R/l;dy*=R/l;}joy.x=dx/R;joy.y=dy/R;K.style.transform=`translate(${dx}px,${dy}px)`;};
  const end=e=>{if(e&&e.pointerId!==joy.id)return;joy.x=joy.y=0;joy.id=null;K.style.transform='';J.classList.remove('on');};
  A.addEventListener('pointerdown',e=>{if(joy.id!==null||e.target.closest('button,select,summary,#devMenu,#anims,#lab,.card,#bau,#bv,#lvup,#fight'))return;const r=A.getBoundingClientRect();ox=e.clientX;oy=e.clientY;J.style.left=(ox-r.left)+'px';J.style.top=(oy-r.top)+'px';J.classList.add('on');joy.id=e.pointerId;$('#hint').style.opacity=0;set(ox,oy);});
  addEventListener('pointermove',e=>{if(e.pointerId===joy.id)set(e.clientX,e.clientY);});
  addEventListener('pointerup',end);addEventListener('pointercancel',end);
  // Bei App-Wechsel kommt das Loslassen nicht immer im Spiel an.
  addEventListener('blur',()=>end());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)end();});
})();
const keys={};addEventListener('keydown',e=>keys[e.key.toLowerCase()]=1);addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);

/* ---------- Gegner ---------- */
const enemies=[],bolts=[],fx=[],marks=[],fields=[];
/*BOSS-START*/
// ===== Boss-Mechaniken =====
// Warnflächen (Kreis, Kegel, Streifen, Ring) füllen sich und lösen dann aus; bleibende Gefahren (Pfützen, Strudel, Wirbel, Strahl);
// jeder Boss hat eigene Angriffe und wird bei 2/3 und 1/3 Leben stärker. Auto-Kampf weicht meistens aus.
const teles=[],hazards=[];
const TMAT=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide,fog:false});
function fieldFix(v,r=.5){if(ARENA){const dx=v.x-ARENA.x,dz=v.z-ARENA.z,d=Math.hypot(dx,dz),R=ARENA.r-r-.4;if(d>R){v.x=ARENA.x+dx/d*R;v.z=ARENA.z+dz/d*R;}}else arClamp(v,r);return v;}
const bossD=m=>WB?.world?hero.max*pwH()*Math.min(.24,.15*m):Math.max(1,Math.round(22*WMOD[WI].dmg*(WB?.5:1)*m));
const aimOf=e=>{const p=e.g.position,h=hero.obj.position;return Math.atan2(h.x-p.x,h.z-p.z);};
const fwd=(p,a,d)=>new THREE.Vector3(p.x+Math.sin(a)*d,0,p.z+Math.cos(a)*d);
const heroP=()=>hero.obj.position;
function bossSpot(q,r=1){fieldFix(q,r);if(!WB&&!lab&&wallUp()&&q.z>WALL_Z-1.7-r*.4)q.z=WALL_Z-1.7-r*.4;return q;}
function pushHero(c,f){const h=heroP(),d=new THREE.Vector3(h.x-c.x,0,h.z-c.z);if(d.lengthSq()<.01)d.set(0,0,1);hero.push=d.normalize().multiplyScalar(f);}
function bossSay(e,txt,cls='bm'){if(e.wb){if(!e.bPhaseWait)toast('Phase '+(1+e.bph)+' · '+txt,1250);return;}const el=npool.pop()||document.createElement('b');el.className=cls;el.textContent=txt;DL.appendChild(el);const p=e.g?e.g.position:e;nums.push({el,p:new THREE.Vector3(p.x,e.g?Math.min(6.5,(e.mh||1.6)*e.s0+.6):2.2,p.z),t:1.5,T:1.5,dx:0});}
function bossHeal(e,f){if(e.wb||e.hp<=0)return;const v=Math.round(e.max*f);e.hp=Math.min(e.max,e.hp+v);emit(epos(e,1.5),{n:6,col:[0x9a4aff,0x2a0a4a],spd:2,life:.8,size:.6,end:.1,lift:1});dmgNum(epos(e,1.6),'+'+v,'hl');}
function bossAdds(e,n,type='normal'){for(let i=0;i<n;i++){const a=makeBug(type),p=a.g.position,b=e.g.position;p.set(b.x+rnd(-2.4,2.4),0,b.z+rnd(-1.6,1.6));fieldFix(p,.5);a.lx=p.x;a.lz=p.z;if(WB)a.chase=1;emit(p.clone().setY(.5),{n:8,col:[ELC[e.el]||0xb46bff,0xffffff],spd:3,life:.5,size:.5,end:1.6,drag:3,lift:1});a.sq=.5;}}
function bHold(e,t,face){e.bz=(e,dt)=>{t-=dt;if(face&&hero.dead<=0)e.g.rotation.y=aimOf(e);if(t<=0)e.bz=null;};}
// --- Warnflächen ---
function teleGeo(o){if(o.k==='circ')return new THREE.CircleGeometry(o.r,36);if(o.k==='donut')return new THREE.RingGeometry(o.r2,o.r,44);
  if(o.k==='charge'){
    // Der Körper des Mammuts überstreicht auch zwei Halbkreise an den Enden.
    const path=new THREE.Shape();
    path.absarc(0,o.l,o.r,0,Math.PI,false);
    path.absarc(0,0,o.r,Math.PI,2*Math.PI,false);
    return new THREE.ShapeGeometry(path,10);
  }
  if(o.k==='cone')return new THREE.CircleGeometry(o.r,22,Math.PI/2-o.half,o.half*2);const g=new THREE.PlaneGeometry(o.w,o.l);g.translate(0,o.l/2,0);return g;}
// Der Sonnenstrahl kündigt seine Bewegung als ruhigen Bodenpfeil an.
// Die helle Linie zeigt die Richtung, die gefüllte Warnfläche den ersten Strahl.
function sweepCue(o){
  const a=o.sweep,dir=Math.sign(a),r=5.8,tail=a-dir*.14;
  const g=new THREE.Group();g.position.y=.04;
  const tip=(angle,R)=>[Math.sin(angle)*R,0,Math.cos(angle)*R];
  // Dunkle Kontur, damit der Pfeil auch auf dem hellen Tempelboden lesbar ist.
  for(const [width,col,order] of [[.28,0x77331a,2],[.145,0xfff0a8,3]]){
    const outline=order===2;
    const arc=new THREE.Mesh(new THREE.RingGeometry(r-width,r+width,32,1,
      Math.PI/2-Math.max(0,tail),Math.abs(tail)),TMAT(col,.95));
    arc.rotation.x=Math.PI/2;arc.renderOrder=order;g.add(arc);
    const geo=new THREE.BufferGeometry(),back=tail-dir*(outline?.05:.025),size=outline?.6:.48;
    geo.setAttribute('position',new THREE.Float32BufferAttribute([
      ...tip(a+(outline?dir*.025:0),r),...tip(back,r-size),...tip(back,r+size)
    ],3));
    const arrow=new THREE.Mesh(geo,TMAT(col,.95));arrow.renderOrder=order;g.add(arrow);
  }
  o.g.add(g);o.sweepCue=g;
}
function tele(o){o.T=o.T||1;if(finalBoss(o.src)){o.T=Math.max(.8,o.T);o.auto=true;o.rx=.07;}o.t=o.T;o.a=o.a||0;o.p=o.p.clone();o.p.y=0;const c=o.col||0xff3b3b;
  const g=new THREE.Group();g.position.set(o.p.x,.07,o.p.z);g.rotation.y=o.a;const geo=teleGeo(o);
  const base=new THREE.Mesh(geo,TMAT(c,.17));base.rotation.x=Math.PI/2;const fill=new THREE.Mesh(geo,TMAT(c,.3));fill.rotation.x=Math.PI/2;fill.position.y=.012;
  const edge=new THREE.LineSegments(new THREE.EdgesGeometry(geo,25),new THREE.LineBasicMaterial({color:o.edge||0xffc0b0,transparent:true,opacity:.95,fog:false}));edge.rotation.x=Math.PI/2;edge.position.y=.024;
  // Warnungen vor transparenten Bodeneffekten zeichnen, Tiefentest für Figuren behalten.
  g.renderOrder=8;base.renderOrder=1;fill.renderOrder=2;edge.renderOrder=3;
  g.add(base,fill,edge);scene.add(g);o.g=g;o.fill=fill;o.base=base;o.eg=edge;if(o.auto==null)o.auto=Math.random()<.85;o.rx=o.rx??rnd(.1,.26);
  if(o.k==='charge')aimCharge(o);if(o.sweep)sweepCue(o);teles.push(o);teleFill(o,0);if(!o.quiet)SX('warn');return o;}
function aimCharge(o){
  o.path=chargeLen(o.p,o.a);
  const delta=o.path.L-o.l;
  if(!delta)return;
  // Nur die vordere Rundung verschieben. Grundfläche und Füllung teilen ein Mesh-Attribut.
  for(const geo of [o.base.geometry,o.eg.geometry]){
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      if(y>o.l/2)pos.setY(i,y+delta);
    }
    pos.needsUpdate=true;
    geo.computeBoundingSphere();
  }
  o.l=o.path.L;
}
function teleFill(o,k){
  const f=o.fill;k=Math.max(.02,Math.min(1,k));
  if(o.k==='charge'){f.scale.y=k;f.position.z=(k-1)*o.r;}
  else if(o.k==='rect')f.scale.y=k;
  else if(o.k!=='donut')f.scale.set(k,k,1);
  f.material.opacity=o.k==='donut'?.06+k*.42:.2+k*.3;
}
function rectIn(dx,dz,a,w,l,m){
  const f=dx*Math.sin(a)+dz*Math.cos(a),r=dx*Math.cos(a)-dz*Math.sin(a);
  return f>-m&&f<l+m&&Math.abs(r)<w/2+m;
}
function teleIn(o,x,z,m=0){const dx=x-o.p.x,dz=z-o.p.z,d=Math.hypot(dx,dz);if(o.k==='circ')return d<o.r+m;if(o.k==='donut')return d<o.r+m&&d>o.r2-m;
  if(o.k==='charge'){
    const along=dx*Math.sin(o.a)+dz*Math.cos(o.a);
    const side=dx*Math.cos(o.a)-dz*Math.sin(o.a);
    return Math.hypot(side,Math.max(0,-along,along-o.l))<o.r+m;
  }
  if(o.k==='rect')return rectIn(dx,dz,o.a,o.w,o.l,m);
  // Ein Kegel trifft nicht hinter dem Boss. Nur der optionale
  // Sicherheitsabstand darf um seine Spitze und Kante herumreichen.
  if(d>o.r+m)return false;if(d<=m)return true;
  let da=Math.atan2(dx,dz)-o.a;da=Math.atan2(Math.sin(da),Math.cos(da));
  return Math.abs(da)<o.half+Math.asin(Math.min(1,m/d));}
function teleEnd(o){scene.remove(o.g);o.g.traverse(m=>{m.geometry&&m.geometry.dispose();m.material&&m.material.dispose();});}
function telesUpdate(dt,hp){for(let i=teles.length-1;i>=0;i--){const o=teles[i];if(o.src&&o.src.hp<=0){teleEnd(o);teles.splice(i,1);continue;}
    o.t-=dt;const k=1-o.t/o.T;
    if(o.track&&k<o.track&&o.src){const s=o.src.g.position;o.p.x=s.x;o.p.z=s.z;o.g.position.x=s.x;o.g.position.z=s.z;if(hero.dead<=0){o.a=Math.atan2(hp.x-s.x,hp.z-s.z)+(o.off||0);o.g.rotation.y=o.a;o.src.g.rotation.y=o.a-(o.off||0);}if(o.k==='charge')aimCharge(o);}
    teleFill(o,k);
    if(o.t<=0){teles.splice(i,1);teleEnd(o);try{o.hit&&o.hit(hero.dead<=0&&teleIn(o,hp.x,hp.z),o);}catch(err){console.warn(err);}}}}
// --- bleibende Gefahren ---
function hazard(h){h.T=h.t;hazards.push(h);if(h.o)scene.add(h.o);return h;}
function hazEnd(h){if(h.o){scene.remove(h.o);h.o.traverse(m=>{m.geometry&&m.geometry.dispose();m.material&&m.material.dispose();});}}
function hazardsUpdate(dt,hp){for(let i=hazards.length-1;i>=0;i--){const h=hazards[i];h.t-=dt;let dead=h.t<=0||(h.bind&&h.bind.hp<=0);
    if(!dead){try{if(h.up(h,dt,hp)===false)dead=true;}catch(err){dead=true;console.warn(err);}}
    if(dead){hazards.splice(i,1);hazEnd(h);try{h.end&&h.t<=0&&h.end(h);}catch(err){}}}}
// Nur die nächste tatsächlich drohende Trefferfläche anzeigen.
const dodgeHint=document.createElement('div');
dodgeHint.id='dodgeHint';
dodgeHint.hidden=true;
document.getElementById('app').appendChild(dodgeHint);
// Acht Joystickrichtungen. Nur einen Weg zeigen, der bei vollem Ausschlag
// vor dem Einschlag frei wird. Die Zielsuche des Auto-Kampfs bleibt separat.
const exits=Array.from({length:8},(_,i)=>({
  x:Math.sin(i*Math.PI/4),z:-Math.cos(i*Math.PI/4),turn:i*45+'deg',
  label:['oben','rechts oben','rechts','rechts unten','unten','links unten','links','links oben'][i]
}));
const probe=new THREE.Vector3();
function escapeHint(p,risk){
  if(hero.rootT>0||hero.state==='cast'||risk.track&&1-risk.t/risk.T<risk.track)return null;
  const reach=Math.min(7,risk.t*moveSpeed(hero));
  let best=null,bestCost=Infinity;
  for(const dir of exits){
    // Bei nahezu gleich langen Wegen die bisherige Richtung beibehalten.
    const bonus=dir===risk.exit ? .25 : 0;
    let prevX=p.x,prevZ=p.z;
    for(let d=.2;d<=reach&&d-bonus<bestCost;d+=.2){
      const x=p.x+dir.x*d,z=p.z+dir.z*d;
      probe.set(x,0,z);
      keepIn(probe);
      palisade(probe,prevZ);
      if(Math.abs(probe.x-x)+Math.abs(probe.z-z)>.001)break;
      // Bereits betretene Bodenfallen verlassen dürfen, keine neue betreten.
      // Der Zielpunkt muss außerhalb aller Gefahren liegen.
      const ground=groundDanger(x,z,.2);
      if(ground&&groundDanger(x,z,.2,prevX,prevZ))break;
      prevX=x;prevZ=z;
      let free=!ground,blocked=false;
      for(const o of teles){
        if(o.src&&o.src.hp<=0||!teleIn(o,x,z,.2))continue;
        if(o!==risk&&!teleIn(o,p.x,p.z,.2)){blocked=true;break;}
        free=false;
      }
      if(blocked)break;
      if(free){best=dir;bestCost=d-bonus;break;}
    }
  }
  risk.exit=best;
  return best;
}
function updateDodgeHint(hp){
  let risk=null;
  if(STORY&&!autoF&&hero.dead<=0){
    for(const o of teles){
      if(o.src?.type!=='boss'||o.src.hp<=0||o.t>1.3||risk&&risk.t<=o.t)continue;
      if(teleIn(o,hp.x,hp.z))risk=o;
    }
  }
  dodgeHint.hidden=!risk;
  if(!risk)return;
  const exit=escapeHint(hp,risk);
  dodgeHint.classList.toggle('directed',!!exit);
  if(exit)dodgeHint.style.setProperty('--turn',exit.turn);
  const cue=hero.rootT>0?'Festgehalten':exit?'Nach '+exit.label:risk.k==='donut'?'Ring verlassen':risk.k==='circ'?'Raus aus dem Kreis':'Seitlich ausweichen';
  const label=(risk.src.mini?'':'Phase '+(risk.src.bph+1)+' · ')+cue;
  if(dodgeHint.textContent!==label)dodgeHint.textContent=label;
  dodgeHint.style.setProperty('--rest',Math.round(100*risk.t/risk.T)+'%');
}
function bossClear(){dodgeHint.hidden=true;teles.splice(0).forEach(teleEnd);hazards.splice(0).forEach(hazEnd);hero.rootT=0;}
function pool(p,r,t,col,o={}){const m=new THREE.Mesh(new THREE.CircleGeometry(r,28),TMAT(col,0));m.rotation.x=-Math.PI/2;m.position.set(p.x,.045,p.z);
  const rim=new THREE.Mesh(new THREE.RingGeometry(r-.13,r,28),TMAT(o.rim||col,0));rim.position.z=.01;m.add(rim);const P=p.clone();
  return hazard({o:m,p:P,r,t,tick:.5,bind:o.bind,danger:(x,z,mg=0)=>Math.hypot(x-P.x,z-P.z)<r+mg*.6,
    up(h,dt,hp){const k=Math.min(1,(h.T-h.t)*3)*Math.min(1,h.t*1.5);m.material.opacity=(o.op||.5)*k;rim.material.opacity=.85*k;
      if(o.pcol&&Math.random()<dt*(o.pn||9))emit(new THREE.Vector3(P.x+rnd(-r,r)*.7,.12,P.z+rnd(-r,r)*.7),{n:1,col:o.pcol,tex:o.ptex,spd:1,life:.6,size:.4,end:.1,lift:2,add:o.padd!==false,op:o.pop??1});
      h.tick-=dt;if(h.tick<=0){h.tick=.5;o.tick&&o.tick(hero.dead<=0&&Math.hypot(hp.x-P.x,hp.z-P.z)<r,h);}}});}
const lavaPool=(p,r,t,m)=>hazards.length>16?null:pool(fieldFix(p,.2),r,t,0xff5a1a,{rim:0xffc040,op:.5,pcol:[0xff7a2a,0xffc040],tick(inn){if(inn)hurtHero(bossD(m));}});
function breath(o,cols,x={}){const dir=new THREE.Vector3(Math.sin(o.a),.04,Math.cos(o.a));for(let i=0;i<3;i++)later(()=>emit(o.p.clone().setY(1.3),Object.assign({n:13,col:cols,spd:o.r*2.3,life:.45,size:.9,end:2.2,dir,cone:o.half*.9,drag:1.6},x)),i*70);}
function rockFall(q,T,col=0xb89a70,sz=1.3){later(()=>{const s=spr(false,TEX.rock);s.material.color.set(col);s.material.opacity=1;s.scale.setScalar(sz);s.position.set(q.x+rnd(-1,1),13,q.z-2.5);scene.add(s);fallers.push({s,from:s.position.clone(),to:q.clone().setY(.3),t:0,T:.45,spin:5,done:()=>{}});},Math.max(0,(T-.45)*1000));}
// --- Auto-Kampf: Gefahr erkennen und ausweichen ---
function dangerAt(x,z,m=.45){for(const o of teles){if(!o.auto||o.T-o.t<o.rx)continue;if(teleIn(o,x,z,m))return true;}
  return groundDanger(x,z,m);}
function groundDanger(x,z,m,fromX,fromZ){
  // Optionaler vorheriger Wegpunkt: nur neu betretene Flächen zählen.
  for(const h of hazards){
    if(h.danger&&h.danger(x,z,m)&&(fromX===undefined||!h.danger(fromX,fromZ,m)))return true;
  }
  for(const f of fields){
    const r=1.6+m*.5;
    if(Math.hypot(x-f.p.x,z-f.p.z)<r&&(fromX===undefined||Math.hypot(fromX-f.p.x,fromZ-f.p.z)>=r))return true;
  }
  for(const k of marks){
    const r=1.6+m;
    if(Math.hypot(x-k.p.x,z-k.p.z)<r&&(fromX===undefined||Math.hypot(fromX-k.p.x,fromZ-k.p.z)>=r))return true;
  }
  return false;
}
const _dd=new THREE.Vector3();
function dodgeDir(p){if(!teles.length&&!hazards.length&&!fields.length&&!marks.length)return null;if(!dangerAt(p.x,p.z))return null;const hx=hero.dx||0,hz=hero.dz||0;
  if(tdStory()){
    const risk=teles.filter(o=>finalBoss(o.src)&&!o.siege&&teleIn(o,p.x,p.z,.25)).sort((a,b)=>a.t-b.t)[0];
    const exit=risk&&escapeHint(p,risk);if(exit)return {x:exit.x,z:exit.z};
  }
  for(let r=1;r<=7;r++){let best=null,bc=-9;for(let i=0;i<12;i++){const a=i*Math.PI/6,sx=Math.sin(a),sz=Math.cos(a),x=p.x+sx*r,z=p.z+sz*r;_dd.set(x,0,z);fieldFix(_dd,.45);if(Math.hypot(_dd.x-x,_dd.z-z)>.05)continue;
      if(!WB&&!lab&&wallUp()&&(p.z-WALL_Z)*(z-WALL_Z)<0)continue;if(dangerAt(x,z,.6))continue;const c=sx*hx+sz*hz;if(c>bc){bc=c;best={x:sx,z:sz};}}
    if(best)return best;}
  return null;}
// --- Boss-Hilfen ---
function chargeLen(p,a,max=13,r=1){for(let d=1;d<=max;d+=.5){const q=fwd(p,a,d),c=q.clone();fieldFix(c,r);if(Math.hypot(c.x-q.x,c.z-q.z)>.25)return{L:Math.max(3,d-.5),edge:1,wall:0};
    if(!WB&&!lab&&wallUp()&&p.z<WALL_Z-1.5&&q.z>WALL_Z-1.6)return{L:Math.max(3,d-.5),edge:1,wall:1};}return{L:max,edge:0,wall:0};}
function nova(e,r,T,m,col,push=15,after){return tele({k:'circ',p:e.g.position,r,T,src:e,edge:col,hit(inn,o){if(inn){hurtHero(bossD(m));pushHero(o.p,push);}ring(o.p,r,col);ring(o.p,r*.6,0xffffff);emit(o.p.clone().setY(.5),{n:26,col:[col,0xffffff],spd:r*2.4,life:.5,size:.8,end:1.8,drag:2.5});kick(.6);SX(e.el);after&&after(inn,o);}});}
let _whirlTex=null;const whirlTex=()=>{if(_whirlTex)return _whirlTex;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),gr=g.createRadialGradient(128,128,0,128,128,128);gr.addColorStop(0,'rgba(8,40,90,.95)');gr.addColorStop(.25,'rgba(30,110,190,.9)');gr.addColorStop(.75,'rgba(70,170,235,.7)');gr.addColorStop(1,'rgba(120,210,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);g.lineCap='round';
  for(let k=0;k<4;k++){g.strokeStyle=k%2?'rgba(255,255,255,.85)':'rgba(190,235,255,.7)';g.lineWidth=k%2?5:10;g.beginPath();for(let i=0;i<=90;i++){const a=i/90*7+k*1.571,r=8+i/90*108;g[i?'lineTo':'moveTo'](128+Math.cos(a)*r,128+Math.sin(a)*r);}g.stroke();}
  _whirlTex=new THREE.CanvasTexture(c);_whirlTex.colorSpace=THREE.SRGBColorSpace;return _whirlTex;};
function whirl(c,e){const m=new THREE.Mesh(new THREE.CircleGeometry(3.5,32),new THREE.MeshBasicMaterial({map:whirlTex(),transparent:true,opacity:0,depthWrite:false,fog:false}));m.rotation.x=-Math.PI/2;m.position.set(c.x,.05,c.z);const C=c.clone();
  hazard({o:m,p:C,t:5.5,tick:.5,bind:e,danger:(x,z,mg=0)=>Math.hypot(x-C.x,z-C.z)<2.5+mg*.5,
    up(h,dt,hp){m.rotation.z+=dt*3.2;m.material.opacity=.95*Math.min(1,(h.T-h.t)*2.5)*Math.min(1,h.t*2);const dx=C.x-hp.x,dz=C.z-hp.z,d=Math.hypot(dx,dz);
      if(hero.dead<=0&&d<3.5&&d>.25){const s=2.9*dt;hp.x+=dx/d*s;hp.z+=dz/d*s;keepIn(hp);}
      if(Math.random()<dt*14){const a=rnd(0,6.283),R=rnd(1.5,3.4);emit(new THREE.Vector3(C.x+Math.cos(a)*R,.2,C.z+Math.sin(a)*R),{n:1,col:[0xbfe8ff,0xffffff],tex:TEX.drop,spd:1.5,life:.5,size:.35,end:.1,lift:1.5,add:false,op:.9});}
      h.tick-=dt;if(h.tick<=0){h.tick=.5;if(hero.dead<=0&&d<1.3)hurtHero(bossD(.3));}},
    end(){if(e.hp<=0)return;tele({k:'circ',p:C,r:2.3,T:.7,src:e,edge:0xbfe8ff,hit(inn,o){if(inn){hurtHero(bossD(.9));pushHero(o.p,13);}emit(o.p.clone().setY(.3),{n:26,col:[0x4ab0ff,0xbfe8ff,0xffffff],spd:9,life:.7,size:.6,end:1.4,grav:10,lift:3,add:false,op:.9});ring(o.p,2.6,0x4ab0ff);SX('wasser');kick(.4);}});}});}
function devil(e,from){const g=new THREE.Group();const S=[];for(let i=0;i<3;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.swirl,color:i?0xd9b877:0xb98a4a,transparent:true,opacity:.9,depthWrite:false,fog:false}));s.scale.setScalar(1.5+i*.85);s.position.y=.6+i*.85;g.add(s);S.push(s);}
  g.position.set(from.x,0,from.z);const P=g.position;let va=rnd(0,6.283);
  hazard({o:g,p:P,t:7,bind:e,danger:(x,z,mg=0)=>Math.hypot(x-P.x,z-P.z)<1.5+mg,
    up(h,dt,hp){S.forEach((s,i)=>s.material.rotation-=dt*(7+i*2));const fade=Math.min(1,(h.T-h.t)*2)*Math.min(1,h.t*2);S.forEach(s=>s.material.opacity=.85*fade);
      const ta=Math.atan2(hp.x-P.x,hp.z-P.z);let da=ta-va;da=Math.atan2(Math.sin(da),Math.cos(da));va+=da*Math.min(1,dt*1.6);P.x+=Math.sin(va)*2.5*dt;P.z+=Math.cos(va)*2.5*dt;fieldFix(P,.4);
      if(Math.random()<dt*10)emit(P.clone().setY(.2),{n:1,col:[0xc9a26a,0xd6c288],spd:1.5,life:.5,size:.5,end:1.6,add:false,op:.7,drag:3,lift:.6});
      if(hero.dead<=0&&h.T-h.t>.6&&Math.hypot(hp.x-P.x,hp.z-P.z)<1.25){hurtHero(bossD(.6));pushHero(P,17);ring(P,2.4,0xd8fff0);SX('wind');kick(.35);return false;}}});}
function beam(e,a0,om,D,P){const L=18,W=1.5,g=new THREE.Group();g.position.set(P.x,.12,P.z);g.rotation.y=a0;
  const mk=(w,c,o)=>{const ge=new THREE.PlaneGeometry(w,L);ge.translate(0,L/2,0);const m=new THREE.Mesh(ge,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));m.rotation.x=Math.PI/2;return m;};
  const outer=mk(W*1.5,0xffb030,.5),core=mk(W*.55,0xffffff,.9);core.position.y=.02;g.add(outer,core);
  const h=hazard({o:g,k:'rect',p:P,a:a0,w:W,l:L,t:D,tick:0,bind:e,danger:(x,z,mg=0)=>{
    // Eine kontinuierliche Vorschau statt drei schmaler Stichproben.
    // Am Ende der Laufzeit nicht über den letzten Strahl hinaus warnen.
    const dx=x-P.x,dz=z-P.z,turn=om*Math.min(.6,Math.max(0,h.t));
    if(rectIn(dx,dz,h.a,W,L,mg)||rectIn(dx,dz,h.a+turn,W,L,mg))return true;
    const a=Math.atan2(dx,dz)-h.a,delta=Math.atan2(Math.sin(a),Math.cos(a));
    return delta*turn>0&&Math.abs(delta)<Math.abs(turn)&&Math.hypot(dx,dz)<L+mg;
  },
    up(h,dt,hp){h.a+=om*dt;g.rotation.y=h.a;e.g.rotation.y=h.a;const fl=.8+Math.sin(T*40)*.2;outer.material.opacity=.5*fl*Math.min(1,h.t*4);core.material.opacity=.9*Math.min(1,h.t*4);
      if(Math.random()<dt*30){const q=fwd(P,h.a,rnd(1,L));fieldFix(q,.2);emit(q.setY(.3),{n:1,col:[0xfff2b0,0xffc94a],tex:TEX.star,spd:1.5,life:.5,size:.45,end:.1,lift:2});}
      h.tick-=dt;if(h.tick<=0){h.tick=.2;if(hero.dead<=0&&teleIn(h,hp.x,hp.z,.15)){hurtHero(bossD(.3));hitFx(hp.clone().setY(.8),false);}}}});SX('licht');return h;}
// --- die acht Bosse ---
// Nur in Kapitel 1. Prüfungen, Wiederholungsrunden und Weltboss behalten ihr Timing.
const firstChapter=()=>STORY?.ch===1&&!WB;
const BOSS_KIT={
 kong:{gap:2.6,moves:[
  {n:'Sprungschlag',range:14,go(e){const P=e.g.position,q=bossSpot(heroP().clone(),1.2),from=P.clone(),T=firstChapter()&&e.mini?1.6:1.25,ph=e.bph;eSwing(e,'cast',1.2);
    tele({k:'circ',p:q,r:2.7,T,src:e,edge:0xfff27a,hit(inn){P.set(q.x,0,q.z);kick(.75);SX('erde');SX('blitz');if(inn){hurtHero(bossD(1.25));pushHero(q,13);}
      for(let i=0;i<6;i++){const a=i*1.047+rnd(0,.5);zap(q.clone().setY(.5),fwd(q,a,2.9).setY(.2),0xfff27a);}ring(q,3.2,0xfff27a);hitFx(q.clone().setY(.4),true);emit(q.clone().setY(.3),{n:16,col:[0xc9a26a,0xffe45c],spd:6,life:.6,size:.8,end:1.8,add:false,op:.8,drag:3});
      if(ph>=1)tele({k:'donut',p:q,r2:2.7,r:5.7,T:firstChapter()?1.1:.85,src:e,edge:0xfff27a,hit(i2){if(i2)hurtHero(bossD(.7));ring(q,5.7,0xffe45c);SX('blitz');for(let i=0;i<8;i++)zap(fwd(q,i*.785,2.9).setY(.4),fwd(q,i*.785,5.6).setY(.2),0xfff27a);}});}});
    let t=0;e.bz=(e,dt)=>{t+=dt;const k=(t-(T-.5))/.5;if(k>0){const kk=Math.min(1,k);P.x=from.x+(q.x-from.x)*kk;P.z=from.z+(q.z-from.z)*kk;P.y=Math.sin(kk*Math.PI)*3.2;}else e.g.rotation.y=Math.atan2(q.x-P.x,q.z-P.z);if(t>=T+.35){P.y=0;e.bz=null;}};
    return T+.4+(ph>=1?.6:0);}},
  {n:'Blitzkette',go(e){const n=4+e.bph;eSwing(e,'cast',1.3);bHold(e,.9,1);
    for(let i=0;i<n;i++)later(()=>{if(e.hp<=0||hero.dead>0)return;const h=heroP(),q=fieldFix(new THREE.Vector3(h.x+rnd(-.4,.4),0,h.z+rnd(-.4,.4)),.3);
      tele({k:'circ',p:q,r:1.45,T:firstChapter()?1:.85,src:e,edge:0xfff27a,quiet:i>0,hit(inn){if(inn)hurtHero(bossD(.75));zap(q.clone().setY(11),q.clone().setY(.1),0xfff27a);zap(q.clone().setY(11).add(new THREE.Vector3(.4,0,.2)),q.clone().setY(.1),0xffffff);hitFx(q.clone().setY(.3),true);ring(q,1.8,0xffe45c);kick(.3);SX('blitz');}});},i*430);
    return .43*n+.6;}}],
  phase(e,ph){if(ph===1){e.spd*=1.3;bossSay(e,'Raserei!');toast(firstChapter()?'Nachbeben! Nach dem Sprung ist die Mitte sicher.':'\ud83d\udc79 '+e.nm+' gerät in Raserei · der Sprung löst jetzt ein Nachbeben aus!',2400);emit(epos(e,1.4),{n:20,col:[0xff5a3a,0xffe45c],spd:5,life:.7,size:.7,end:.1,lift:1});SX('boss');}
    else{bossSay(e,'Kriegstrommel!');toast('\ud83d\udc79 '+e.nm+' trommelt Verstärkung herbei!',2200);bossAdds(e,3);SX('boss');}}},
 salamander:{gap:2.8,moves:[
  {n:'Feueratem',range:10.5,go(e){const n=1+e.bph,T=1.15;eSwing(e,'cast',1.4);
    const fire=(off,T2,trk)=>{if(e.hp<=0)return;tele({k:'cone',p:e.g.position,r:7.6,half:.4,a:aimOf(e)+off,off,T:T2,src:e,track:trk,edge:0xffb040,hit(inn,o){if(inn)hurtHero(bossD(1));breath(o,[0xff5a1a,0xffc040,0xffffff]);kick(.35);SX('feuer');for(const d of [2.7,5.4])lavaPool(fwd(o.p,o.a,d),1.25,3.5,.12);}});};
    fire(0,T,.45);if(n>=2)later(()=>fire(.8*(Math.random()<.5?-1:1),.85,.3),(T+.15)*1000);if(n>=3)later(()=>fire(0,.85,.45),(T+1.1)*1000);
    const D=T+(n-1)*.95;bHold(e,D+.1,0);return D+.3;}},
  {n:'Lavabrocken',go(e){const n=3+e.bph,h=heroP();eSwing(e,'cast',1.3);bHold(e,.8,1);
    for(let i=0;i<n;i++)later(()=>{if(e.hp<=0)return;const b=heroP(),q=fieldFix(i?new THREE.Vector3(b.x+rnd(-3.4,3.4),0,b.z+rnd(-3.4,3.4)):b.clone(),.3);rockFall(q,1.15,0xff8a3a,1.5);
      tele({k:'circ',p:q,r:1.7,T:1.15,src:e,edge:0xffb040,quiet:i>0,hit(inn){if(inn)hurtHero(bossD(.9));emit(q.clone().setY(.3),{n:18,col:[0xff5a1a,0xffc040,0xffffff],spd:6,life:.5,size:.8,end:1.5,lift:2});ring(q,2,0xff6a1a);kick(.3);SX('feuer');lavaPool(q,1.55,6,.15);}});},i*230);
    return .23*n+1.2;}}],
  phase(e,ph){bossSay(e,'Glutpanzer!');toast('\ud83d\udc79 '+e.nm+(ph===1?': Der Feueratem schwenkt jetzt nach!':': Dreifacher Feueratem!'),2400);bHold(e,1.2,0);nova(e,4.2,1.1,1,0xff6a1a);}},
 seeschlange:{gap:2.9,moves:[
  {n:'Flutwelle',go(e){const T=1.35;eSwing(e,'cast',1.4);bHold(e,T+(e.bph>=1?1.1:.2),0);
    const splash=(o)=>{const dir=new THREE.Vector3(Math.sin(o.a),0,Math.cos(o.a));bill(FXT.flut,o.p.clone().setY(1.3),{w:o.w*1.25,h:o.w*.85,life:.55,vel:dir.clone().multiplyScalar(o.l/.55),g0:.85,g1:1.1,op:.95});
      for(let d=1;d<o.l;d+=2.2)later(()=>emit(fwd(o.p,o.a,d).setY(.3),{n:5,col:[0x4ab0ff,0xbfe8ff,0xffffff],tex:TEX.drop,spd:5,life:.5,size:.5,end:1.2,grav:9,lift:2,add:false,op:.9}),d*32);SX('wasser');kick(.35);};
    const wv=(o,inn)=>{if(inn){hurtHero(bossD(.85));hero.push=new THREE.Vector3(Math.sin(o.a),0,Math.cos(o.a)).multiplyScalar(16);}splash(o);};
    tele({k:'rect',p:e.g.position,w:4.4,l:16,a:aimOf(e),T,src:e,track:.45,edge:0xbfe8ff,hit(inn,o){wv(o,inn);
      if(e.bph>=1)for(const s of [-1,1])tele({k:'rect',p:fwd(o.p,o.a+Math.PI/2,s*4.4),w:4.4,l:16,a:o.a,T:.95,src:e,edge:0xbfe8ff,quiet:s>0,hit(i2,o2){wv(o2,i2);}});}});
    return T+(e.bph>=1?1.3:.4);}},
  {n:'Strudel',go(e){const n=e.bph>=2?2:1,h=heroP();eSwing(e,'cast',1.2);bHold(e,.7,1);for(let i=0;i<n;i++){const a=rnd(0,6.283),c=fieldFix(new THREE.Vector3(h.x+Math.sin(a)*(i?4.5:2.2),0,h.z+Math.cos(a)*(i?4.5:2.2)),1);whirl(c,e);}SX('wasser');return 1.6;}}],
  phase(e,ph){if(ph===1){bossSay(e,'Gezeitenruf!');toast('\ud83d\udc79 '+e.nm+': Nach der Flutwelle folgen jetzt zwei Seitenwellen · zurück in die Mitte!',2800);bossAdds(e,2);}
    else{bossSay(e,'Mahlstrom!');toast('\ud83d\udc79 '+e.nm+': Zwei Strudel zugleich!',2200);bHold(e,1.2,0);nova(e,4,1.1,.9,0x4ab0ff,17);}SX('boss');}},
 golem:{gap:3,moves:[
  {n:'Erdspalte',range:15,go(e){const T=1.05,offs=e.bph>=2?[-.8,-.4,0,.4,.8]:e.bph>=1?[-.42,0,.42]:[0];eSwing(e,'cast',1.3);bHold(e,T+.25,0);
    offs.forEach((off,j)=>tele({k:'rect',p:e.g.position,w:1.7,l:13,a:aimOf(e)+off,off,T,src:e,track:.42,edge:0xd9b26a,quiet:j>0,hit(inn,o){if(inn){hurtHero(bossD(1.1));hero.rootT=1.1;bossSay(heroP(),'Festgehalten!','bm2');}
      for(let d=1.2;d<13;d+=1.7){const q=fwd(o.p,o.a,d);later(()=>{bill(FXT.spike,q,{w:1.7,h:2.3,life:.5,g0:.3,g1:1,bot:1,y0:0});emit(q.clone().setY(.2),{n:3,col:[0x8a6a45,0xc9a26a],tex:TEX.rock,spd:3,life:.5,size:.35,end:.6,grav:9,add:false});},d*16);}if(!j){kick(.5);SX('erde');}}}));
    return T+.5;}},
  {n:'Felsregen',go(e){const n=5+2*e.bph;eSwing(e,'cast',1.3);bHold(e,.8,1);
    for(let i=0;i<n;i++)later(()=>{if(e.hp<=0)return;const b=heroP(),q=fieldFix(i%2?new THREE.Vector3(b.x+rnd(-3.6,3.6),0,b.z+rnd(-3.6,3.6)):b.clone(),.3);rockFall(q,1.05);
      tele({k:'circ',p:q,r:1.5,T:1.05,src:e,edge:0xd9b26a,quiet:i>0,hit(inn){if(inn)hurtHero(bossD(.9));emit(q.clone().setY(.3),{n:12,col:[0x8a6a45,0xc9a26a],tex:TEX.rock,spd:5,life:.6,size:.45,end:.7,grav:10,add:false});ring(q,1.8,0xc9a26a);kick(.4);SX('erde');}});},i*260);
    return .26*n+.9;}}],
  phase(e,ph){e.armT=5.5;if(!e.shell){const ig=new THREE.IcosahedronGeometry(1,1),s=new THREE.Mesh(ig,new THREE.MeshBasicMaterial({color:0xb9aa8c,transparent:true,opacity:.2,depthWrite:false,fog:false}));s.add(new THREE.LineSegments(new THREE.EdgesGeometry(ig,1),new THREE.LineBasicMaterial({color:0xfff0c8,transparent:true,opacity:.75,fog:false})));const hh=(e.mh||1.6);s.scale.set(hh*.75,hh*.62,hh*.75);s.position.y=hh*.5;e.g.add(s);e.shell=s;}
    bossSay(e,'Steinhaut!');toast('\ud83e\udea8 '+e.nm+': Steinhaut · 5 Sekunden kaum Schaden. Weich den Erdbeben-Ringen aus!',2800);bHold(e,3.1,0);SX('boss');const P=e.g.position.clone();
    [[0,3.3],[3.3,6.4],[6.4,9.6]].forEach(([a,b],i)=>later(()=>{if(e.hp<=0)return;tele(Object.assign({p:P,T:.95,src:e,edge:0xd9b26a,hit(inn,o){if(inn)hurtHero(bossD(.9));ring(P,b,0xc9a26a);kick(.45);SX('erde');for(let j=0;j<10;j++){const q=fwd(P,j*.628+i,(a+b)/2);emit(q.setY(.2),{n:2,col:[0x8a6a45,0xc9a26a],tex:TEX.rock,spd:4,life:.5,size:.4,end:.6,grav:9,add:false});}}},a?{k:'donut',r2:a,r:b}:{k:'circ',r:b}));},i*780));}},
 mammut:{gap:2.9,moves:[
  {n:'Sturmlauf',range:18,go(e){const P=e.g.position;let second=0;
    const run=T=>{
      eSwing(e,'cast',T);
      // Auch beim zweiten Lauf bleiben 0,7 s mit feststehender Bahn zum Ausweichen.
      const o=tele({k:'charge',p:P,r:1.3+e.r*.6,l:13,a:aimOf(e),T,src:e,track:1-.7/T,edge:0xbfefff});
      let t=0,C=null,hitH=0;
      e.bz=(e,dt)=>{
        t+=dt;
        if(!C){
          if(t>=T){t=0;C=o.path;C.a=o.a;C.from=o.p;SX('wind');}
          return;
        }
        const d=Math.min(C.L,t*18),q=fwd(C.from,C.a,d);P.x=q.x;P.z=q.z;fieldFix(P,.8);e.g.rotation.y=C.a;
        if(Math.random()<dt*40)emit(P.clone().setY(.3),{n:1,col:[0xffffff,0x9fe8ff],spd:2,life:.5,size:.9,end:2,add:false,op:.7,drag:3});
        const h=heroP();if(!hitH&&hero.dead<=0&&Math.hypot(h.x-P.x,h.z-P.z)<o.r&&teleIn(o,h.x,h.z)){hitH=1;hurtHero(bossD(1.3));const sd=((h.x-P.x)*Math.cos(C.a)-(h.z-P.z)*Math.sin(C.a))>=0?1:-1;hero.push=new THREE.Vector3(Math.cos(C.a)*sd,0,-Math.sin(C.a)*sd).multiplyScalar(15);kick(.5);SX('erde');}
        if(d>=C.L){if(C.edge){kick(.7);ring(P,3,0x9fe8ff);SX('erde');emit(P.clone().setY(.8),{n:18,col:[0xffffff,0x9fe8ff,0xc9a26a],spd:6,life:.6,size:.8,end:1.8,add:false,op:.8,drag:3});if(C.wall)hitWall(e.dmg*e.wallMul*3);
            e.stunT=2.4;e.vulnT=2.4;bossSay(e,'Benommen!','bm2');e.bz=null;}
          else if(e.bph>=1&&!second){second=1;run(.8);}else e.bz=null;}};};
    run(1.1);return 1.1+1+(e.bph>=1?1.6:0);}},
  {n:'Eiszapfen',range:13,go(e){const T=1,offs=e.bph>=2?[-.84,-.42,0,.42,.84]:[-.45,0,.45];eSwing(e,'cast',1.3);bHold(e,T+.2,0);
    offs.forEach((off,j)=>tele({k:'rect',p:e.g.position,w:1.15,l:11,a:aimOf(e)+off,off,T,src:e,track:.4,edge:0xbfefff,quiet:j>0,hit(inn,o){if(inn){hurtHero(bossD(.7));hero.slowT=3;}
      const dir=new THREE.Vector3(Math.sin(o.a),0,Math.cos(o.a));bill(FXT.zapfen,o.p.clone().setY(1),{w:1.5,h:1.5,life:.4,vel:dir.multiplyScalar(11/.4),rot:-o.a,g0:.9,g1:1});for(let d=2;d<11;d+=3)later(()=>emit(fwd(o.p,o.a,d).setY(.4),{n:3,col:[0x9fe8ff,0xffffff],tex:TEX.flake,spd:3,life:.5,size:.4,end:.1,lift:.5}),d*30);if(!j)SX('eis');}}));
    return T+.5;}}],
  phase(e,ph){bossSay(e,'Frostnova!');toast('\ud83d\udc79 '+e.nm+(ph===1?': stürmt jetzt zweimal hintereinander!':': Die Eiszapfen fliegen dichter!'),2400);bHold(e,1.3,0);nova(e,4.6,1.2,.8,0x9fe8ff,10,inn=>{if(inn)hero.slowT=3.5;});}},
 sandwurm:{gap:2.2,moves:[
  {n:'Sandspucke',range:12.5,go(e){const T=1;eSwing(e,'cast',1.2);bHold(e,T+.15,0);
    tele({k:'cone',p:e.g.position,r:8.6,half:.36,a:aimOf(e),T,src:e,track:.42,edge:0xe8d6a0,hit(inn,o){if(inn){hurtHero(bossD(.85));hero.slowT=2.5;}breath(o,[0xc9a26a,0xd6c288,0x8a6a45],{add:false,op:.85});kick(.3);SX('wind');}});return T+.3;}},
  {n:'Sandteufel',go(e){const n=2+e.bph,P=e.g.position;eSwing(e,'cast',1.2);bHold(e,.6,1);for(let i=0;i<n;i++)later(()=>{if(e.hp>0)devil(e,fieldFix(new THREE.Vector3(P.x+rnd(-2.5,2.5),0,P.z+rnd(-2.5,2.5)),.5));},i*200);SX('wind');return 1.2;}}],
  phase(e,ph){if(ph===1){e.wUp=4.6;bossSay(e,'Sandsturm!');toast('\ud83d\udc79 '+e.nm+': taucht jetzt schneller ab und wieder auf!',2400);}else{bossSay(e,'Treibsand!');toast('\ud83d\udc79 '+e.nm+': Beim Auftauchen folgt eine zweite Welle · erst raus, dann wieder rein!',2800);}SX('boss');}},
 phoenix:{gap:2.7,reborn:1,moves:[
  {n:'Sonnenstrahl',range:20,go(e){const dir=Math.random()<.5?-1:1,sw=e.bph>=1?1.75:1.25,a0=aimOf(e)-dir*sw*.45,T=.95,D=2.3;eSwing(e,'cast',1.5);
    tele({k:'rect',p:e.g.position,w:1.5,l:18,a:a0,T,src:e,sweep:dir*sw,edge:0xffd47c,col:0xe94e18,hit(inn,o){if(e.hp>0)beam(e,o.a,o.sweep/D,D,o.p.clone());}});
    let t=0;e.bz=(e,dt)=>{t+=dt;if(t<T)e.g.rotation.y=a0;if(t>=T+D+.15)e.bz=null;};return T+D+.4;}},
  {n:'Federsturm',go(e){const c=fieldFix(heroP().clone(),.3);eSwing(e,'cast',1.4);bHold(e,1.2,1);
    tele({k:'donut',p:c,r2:2.3,r:7,T:1.15,src:e,edge:0xfff2b0,col:0xff7a20,hit(inn){if(inn)hurtHero(bossD(.9));SX('licht');for(let i=0;i<22;i++){const a=rnd(0,6.283),R=rnd(2.5,6.8),q=new THREE.Vector3(c.x+Math.cos(a)*R,rnd(2,4),c.z+Math.sin(a)*R);emit(q,{n:1,col:[0xffc94a,0xff7a2a,0xfff2b0],tex:TEX.leaf,spd:7,life:.45,size:.6,end:.4,dir:new THREE.Vector3(0,-1,0),cone:.25,add:false,op:1});}ring(c,7,0xffc94a);
      tele({k:'circ',p:c,r:2.7,T:.85,src:e,edge:0xfff2b0,col:0xff7a20,hit(i2){if(i2)hurtHero(bossD(.9));bill(FXT.sonne,c,{w:5,life:.6,g0:.4,g1:1.15,y0:1.4,add:true});const c2=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.7,12,24,1,true),new THREE.MeshBasicMaterial({color:0xffc94a,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));c2.position.set(c.x,6,c.z);scene.add(c2);fx.push({o:c2,t:.6,T:.6,op:.4});kick(.4);SX('licht');}});}});
    return 2.4;}}],
  phase(e,ph){if(ph===1){bossSay(e,'Sonnenglut!');toast('\ud83d\udc79 '+e.nm+': Der Sonnenstrahl schwenkt jetzt weiter!',2200);SX('boss');return;}
    if(e.reborn2)return;e.reborn2=1;e.inv=2.7;bossSay(e,'Wiedergeburt!');toast('\ud83d\udd25 '+e.nm+' zerfällt zu Asche und steht wieder auf · raus aus dem Feuerkreis!',3000);SX('boss');
    let t=0;e.bz=(e,dt)=>{t+=dt;e.dig=Math.min(.55,t*.6);if(Math.random()<dt*30)emit(epos(e,.6),{n:1,col:[0xff7a2a,0xffc94a,0x555555],spd:2,life:.8,size:.6,end:.1,lift:2});if(t>=2.7){e.dig=0;e.bz=null;}};
    nova(e,5.4,2.6,1.3,0xffa030,16,()=>{if(!e.wb&&e.hp>0)e.hp=Math.max(e.hp,Math.round(e.max*.6));e.inv=0;bill(FXT.ring,e.g.position,{w:12,life:.8,g0:.3,g1:1.1,y0:-.5,bot:1});bill(FXT.sonne,e.g.position,{w:7,life:.7,g0:.3,g1:1.1,y0:1.6,add:true});flashScreen(.35);});}},
 hydra:{gap:2.6,moves:[
  {n:'Mehrfachbiss',range:10,go(e){const n=3+e.bph;
    for(let i=0;i<n;i++)later(()=>{if(e.hp<=0||hero.dead>0)return;eSwing(e,'atk',.6);tele({k:'cone',p:e.g.position,r:5.6,half:.46,a:aimOf(e),T:.82,src:e,track:.3,edge:0xffc0e0,col:0xff3b7a,quiet:i>0,hit(inn,o){if(inn){hurtHero(bossD(.65));bossHeal(e,.02);}
        const q=fwd(o.p,o.a,3.4).setY(1);emit(q,{n:14,col:[0x6a2aaa,0xb46bff,0xffffff],spd:6,life:.4,size:.8,end:.1,drag:4});for(const s of[-1,1])zap(fwd(o.p,o.a+s*.4,1.2).setY(2.2),q,0xd58cff);ring(q,2.2,0xb46bff);kick(.25);SX('schatten');}});},i*900);
    bHold(e,n*.9,0);return n*.9+.2;}},
  {n:'Schattenpfützen',go(e){const n=3+(e.bph>=2?1:0);eSwing(e,'cast',1.3);bHold(e,.8,1);
    for(let i=0;i<n;i++)later(()=>{if(e.hp<=0)return;const b=heroP(),q=fieldFix(i?new THREE.Vector3(b.x+rnd(-3.6,3.6),0,b.z+rnd(-3.6,3.6)):b.clone(),.3);
      tele({k:'circ',p:q,r:1.8,T:1.05,src:e,edge:0xffc0e0,col:0xff3b7a,quiet:i>0,hit(inn){if(inn)hurtHero(bossD(.6));emit(q.clone().setY(.3),{n:16,col:[0x6a2aaa,0x2a0a4a,0xb46bff],spd:4,life:.7,size:.8,end:1.5,add:false,op:.8,drag:2});SX('schatten');
        if(hazards.length<=16)pool(q,1.8,8,0x16052c,{rim:0xff7ad8,op:.72,pcol:[0x9a4aff,0x2a0a4a],padd:false,pop:.8,bind:e,tick(i2,h){if(i2)hurtHero(bossD(.2));const b2=e.g.position;if(e.hp>0&&Math.hypot(b2.x-q.x,b2.z-q.z)<1.8+e.r+.4){bossHeal(e,.012);zap(q.clone().setY(.3),epos(e,1.2),0xb46bff);}}});}});},i*240);
    return .24*n+1;}}],
  phase(e,ph){bossSay(e,'Ein Kopf wächst nach!');toast('\ud83d\udc79 '+e.nm+': Ein Kopf wächst nach · sie heilt sich und beißt öfter zu!',2600);bossHeal(e,.06);emit(epos(e,1.6),{n:22,col:[0x9a4aff,0x2a0a4a,0xb46bff],spd:4,life:.8,size:.8,end:.1,lift:1});SX('boss');}}
};
// Die Wellenanzeige wird beim nächsten Rundenwechsel ohnehin ersetzt.
function bossStage(e,won=false){
  if(!STORY?.ch||WB||ARENA||lab||!e.kit)return;
  const label=document.createElement('span');
  label.className='bossStage';
  label.textContent=won?'Boss besiegt':e.mini?'Zwischenboss':'Boss · Phase '+(e.bph+1)+'/3';
  label.style.color=won?'#afffce':['#ffe397','#ffb984','#ff9991'][e.bph];
  if(!won){
    const track=document.createElement('span');
    track.className=e.mini?'bossTrack':'bossTrack phases';
    track.setAttribute('role','meter');
    track.setAttribute('aria-label','Boss-Leben');
    track.setAttribute('aria-valuemin','0');
    track.setAttribute('aria-valuemax','100');
    e.hpFill=document.createElement('i');
    track.appendChild(e.hpFill);label.appendChild(track);
    e.shownHP=-1;updateBossTrack(e);
  }
  $('#wave').replaceChildren(label);
  if(reduced.matches)return;
  if(won)guardianSeal(e,true);
  const c=won?0xffd362:ELC[e.el],p=epos(e,1);
  emit(p,{tex:won?TEX.star:sealTex,col:c,size:1,end:won?4:3,life:.55});
  if(won||e.bph)emit(p,{tex:TEX.star,col:[c,0xffedb5],n:12,spd:6,lift:1.6,grav:5,life:.88,size:.54,end:.05});
}
function updateBossTrack(e){
  if(!e.hpFill)return;
  const percent=Math.max(0,Math.min(100,Math.ceil(100*e.hp/e.max)));
  if(e.shownHP===percent)return;
  e.shownHP=percent;
  e.hpFill.parentElement.setAttribute('aria-valuenow',String(percent));
  e.hpFill.style.transform='scaleX('+(percent/100)+')';
}
const bossPhase=fr=>fr<=.35?2:fr<=.70?1:0;
// In jeder Phase zuerst den Umweltangriff und dann einen regulären
// Wächterskill tatsächlich abwickeln. Schaden bleibt bis auf die jeweilige
// Schwelle möglich; es gibt keinen unsichtbaren Sprung über eine Phase.
function finaleReady(e){
  return e.finalPulseDone===e.bph&&e.finalMove===e.bph&&(e.finalPhaseAge||0)>=8.4&&e.bActionT<=0&&!e.bz&&!teles.some(o=>o.src===e);
}
function finaleDamage(e,d){
  const floor=e.bph===0?Math.floor(e.max*.70):e.bph===1?Math.floor(e.max*.35):finaleReady(e)?0:1;
  return Math.min(d,Math.max(0,e.hp-floor));
}
const finaleThreats=[
  ['Blitzfeld',0xffe45c],['Lavaboden',0xff6a1a],['Gezeitenfeld',0x4ab0ff],
  ['Erdspalte',0xc9a26a],['Frostfläche',0x9fe8ff],['Treibsand',0xe8d6a0]
];
function finalePulse(e){
  const [name,col]=finaleThreats[WI],q=fieldFix(heroP().clone(),.35),ph=e.bph;
  e.finalPulse=ph;e.finalPulseT=6;
  bossSay(e,name+'!');toast('Phase '+(ph+1)+' · '+name+' · Ausweichen!',1400);
  tele({k:'circ',p:q,r:2.15,T:1.35,src:e,edge:col,hit(inn,o){
    if(inn)hurtHero(bossD(2.55));
    ring(q,2.4,col);SX(e.el);
    pool(q,2.15,3.8,col,{bind:e,rim:0xffe9ad,op:.46,pcol:[col,0xffffff],
      tick(inside){if(inside)hurtHero(bossD(.48));}});
    e.finalPulseDone=ph;
  }});
  e.bActionT=1.55;e.bT=1.6;
}
// Ist der Held im Finale erschöpft, nutzt der Boss die vier Sekunden
// für einen echten, vorher sichtbaren Lagerangriff. Turmfeuer läuft weiter.
function finaleSiege(e,dt){
  e.siegeT=(e.siegeT||0)-dt;
  if(e.siegeT>0||teles.some(o=>o.src===e&&o.siege))return;
  e.siegeT=1.55;const q=new THREE.Vector3(0,0,Z_BASE);
  bossSay(e,'Lagerangriff!');
  tele({k:'circ',p:q,r:2.8,T:1.15,src:e,siege:true,edge:0xff6a4a,hit(){
    if(hero.dead>0&&e.hp>0){hitCamp(66+WI*5+(WI>=2?28:0));ring(q,2.8,0xff6a4a);}
  }});
}
function bossAI(e,dt,dh){const K=e.kit;
  updateBossTrack(e);
  if(e.armT>0){e.armT-=dt;if(e.shell)e.shell.rotation.y+=dt*.8;if(e.armT<=0&&e.shell){e.g.remove(e.shell);e.shell.traverse(m=>{m.geometry&&m.geometry.dispose();m.material&&m.material.dispose();});e.shell=null;}}
  if(e.inv>0)e.inv-=dt;if(e.vulnT>0){e.vulnT-=dt;if(Math.random()<dt*9)emit(epos(e,1.8).add(new THREE.Vector3(rnd(-.6,.6),0,rnd(-.6,.6))),{n:1,col:0xffe45c,tex:TEX.star,spd:1.2,life:.5,size:.45,end:.1});}
  if(e.hp<=0)return;if(hero.dead>0){if(finalBoss(e))finaleSiege(e,dt);return;}
  // Das Halten der Animation endet bei Serienangriffen oft vor dem letzten
  // angekündigten Treffer. Phasen erst nach Ende der ganzen Angriffsfamilie wechseln.
  e.bActionT=Math.max(0,(e.bActionT||0)-dt);if(finalBoss(e))e.finalPhaseAge=(e.finalPhaseAge||0)+dt;
  const inactive=e.bz||e.stunT>0||e.under||(e.worm&&e.wst!=='up');
  if(!e.mini){
    const fr=e.wb&&WB?Math.max(0,WB.t)/(WB.t0||(WB.t0=Math.max(1,WB.t))):e.hp/e.max;
    const target=bossPhase(fr);
    // Auch nach einer Heilung bleibt eine bereits erreichte Schwelle vorgemerkt.
    e.bNext=Math.max(e.bNext??e.bph,target);
    const safe=!inactive&&e.bActionT<=0&&!teles.some(o=>o.src===e);
    if(e.bPhaseWait>0)e.bPhaseWait=safe?Math.max(0,e.bPhaseWait-dt):1;
    if(e.bNext>e.bph&&(!finalBoss(e)||finaleReady(e))){
      if(!safe||e.bPhaseWait>0){if(!inactive)e.bT=Math.max(0,e.bT-dt);return;}
      // Nie Phase 2 überspringen, auch nicht bei einem besonders starken Treffer.
      const ph=++e.bph;e.finalPhaseAge=0;
      bossStage(e);try{K.phase&&K.phase(e,ph);}catch(err){console.warn(err);}
      // Zwischen zwei Phasenreaktionen mindestens eine Sekunde ohne neue Warnfläche.
      e.bPhaseWait=1;e.bT=Math.max(e.bT,1.3);return;
    }
  }
  if(inactive)return;
  if(finalBoss(e)){
    e.finalPulseT=Math.max(0,(e.finalPulseT||0)-dt);
    if(e.bActionT<=0&&!teles.some(o=>o.src===e)&&
      (e.finalPulse!==e.bph||(e.finalMove===e.bph&&e.finalPulseT<=0&&e.bT<=0))){
      finalePulse(e);return;
    }
  }
  e.bT-=dt;if(e.bT>0)return;
  const n=e.mini?1:K.moves.length;let mv=null;for(let i=0;i<n;i++){const c=K.moves[(e.bi+i)%n];if(!c.range||dh<c.range){mv=c;e.bi=(e.bi+i+1)%n;break;}}
  if(!mv){e.bT=.6;return;}
  let dur=1.5;try{dur=mv.go(e,dh)||1.5;}catch(err){console.warn(err);e.bz=null;}
  bossSay(e,mv.n);if(finalBoss(e))e.finalMove=e.bph;e.bActionT=dur;e.bT=dur+K.gap*(1-.13*e.bph)*(e.mini?1.3:1);}
/*BOSS-END*/
// Einschlag der Boss-Kreise: je Welt-Element ein anderer Effekt
function markHit(m,hp){const P=m.p,el=W().el,inn=Math.hypot(hp.x-P.x,hp.z-P.z)<1.6,D=Math.round(22*WMOD[WI].dmg*(WB?.5:1)),c=ELC[el],up=P.clone().setY(.3);
  if(el==='blitz'){if(inn)hurtHero(D);zap(P.clone().setY(10),P.clone().setY(.1),0xfff27a);zap(P.clone().setY(10).add(new THREE.Vector3(.4,0,.2)),P.clone().setY(.1),0xffffff);hitFx(up,true);kick(.35);}
  else if(el==='feuer'){if(inn)hurtHero(D*.6);emit(up,{n:18,col:[0xff5a1a,0xffc040,0xffffff],spd:6,life:.5,size:.8,end:1.5,lift:2});const f=new THREE.Mesh(new THREE.CircleGeometry(1.6,24),new THREE.MeshBasicMaterial({color:0xff5a1a,transparent:true,opacity:.45,depthWrite:false}));f.rotation.x=-Math.PI/2;f.position.set(P.x,.04,P.z);scene.add(f);fields.push({o:f,p:P.clone(),t:3,tick:.5,dmg:Math.round(D*.15)});kick(.25);}
  else if(el==='wasser'){if(inn){hurtHero(D*.7);const d=new THREE.Vector3(hp.x-P.x,0,hp.z-P.z);if(d.lengthSq()<.01)d.set(0,0,1);hero.push=d.normalize().multiplyScalar(14);}emit(up,{n:22,col:[0x4ab0ff,0xbfe8ff,0xffffff],spd:7,life:.6,size:.6,end:1.4,grav:9,add:false,op:.85});ring(P,2.6,0x4ab0ff);}
  else if(el==='erde'){if(inn){hurtHero(D*1.2);hero.lock=Math.max(hero.lock,.5);}const r=new THREE.Mesh(new THREE.DodecahedronGeometry(.8,0),mkMat({color:0x8a6a45}));r.position.set(P.x,.4,P.z);scene.add(r);fx.push({o:r,t:.8,T:.8});r.material.transparent=true;emit(up,{n:16,col:[0x8a6a45,0xc9a26a],spd:5,life:.7,size:.9,end:2,add:false,op:.8,drag:3});kick(.6);}
  else if(el==='eis'){if(inn){hurtHero(D*.6);hero.slowT=3;}emit(up,{n:20,col:[0x9fe8ff,0xffffff],tex:TEX.flake,spd:5,life:.7,size:.5,end:.1,lift:.5});ring(P,2,0x9fe8ff);}
  else if(el==='wind'){const d=new THREE.Vector3(hp.x-P.x,0,hp.z-P.z);if(d.length()<3.2){if(inn)hurtHero(D*.5);if(d.lengthSq()<.01)d.set(1,0,0);hero.push=d.normalize().multiplyScalar(inn?18:9);}emit(up,{n:24,col:[0xd8fff0,0xffffff],spd:8,life:.5,size:.5,end:1.6,drag:2,add:false,op:.7});ring(P,3.2,0xd8fff0);}
  else if(el==='licht'){if(inn)hurtHero(D);const c2=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.5,12,20,1,true),new THREE.MeshBasicMaterial({color:0xffc94a,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));c2.position.set(P.x,6,P.z);scene.add(c2);fx.push({o:c2,t:.6,T:.6,op:.4});emit(up,{n:14,col:0xfff2b0,tex:TEX.star,spd:5,life:.6,size:.5,end:.1,lift:1});}
  else{if(inn){hurtHero(D);const B=m.boss;if(B&&B.hp>0){B.hp=Math.min(B.max,B.hp+B.max*.04);emit(epos(B,1.5),{n:10,col:[0x9a4aff,0x2a0a4a],spd:2,life:.8,size:.6,end:.1,lift:1});}}emit(up,{n:20,col:[0x6a2aaa,0x2a0a4a,0xb46bff],spd:4,life:.7,size:.8,end:1.5,add:false,op:.8,drag:2});}
  ring(P,2,c);}
const bugGeo={body:new THREE.SphereGeometry(.5,10,8),head:new THREE.SphereGeometry(.28,8,6),leg:new THREE.BoxGeometry(.06,.06,.5),eye:new THREE.SphereGeometry(.07,6,4)};
const eyeM=new THREE.MeshBasicMaterial({color:0xffffff}),pupM=new THREE.MeshBasicMaterial({color:0x111111}),hpBg=new THREE.MeshBasicMaterial({color:0x111111});
// ---------- Welten und Gegner ----------
// 8 Welten mit je eigenen Gegnern (Läufer, Brecher, Werfer, Flieger, Boss). Elite = Brecher, größer, mit Krone.
// Grundwerte je Rolle; jede Welt verschiebt Tempo, Härte und Menge und hat eine eigene Besonderheit.
const ROLE={normal:{s:.85,hp:22,spd:[2,2.5],dmg:4,col:0x6a5a5a,hi:0xa98fc4},
 brecher:{s:1.45,hp:95,spd:[1,1.15],dmg:6,wall:3,col:0x2e2838,hi:0x5a4a78},
 werfer:{s:1,hp:34,spd:[1.6,1.8],dmg:5,col:0x7a7a6a,hi:0xb08fd0,range:6.5},
 flieger:{s:.85,hp:18,spd:[2.3,2.7],dmg:6,col:0xd8b020,hi:0x2a2a2a,fly:1},
 elite:{s:1.9,hp:260,spd:[.95,1.05],dmg:10,wall:3,col:0x3a2a50,hi:0xc7a3ff,crown:1},
 boss:{s:2.4,hp:520,spd:[1.1,1.1],dmg:14,wall:3,col:0x3a2a4a,hi:0xd58cff,crown:1}};
// Elementkreislauf: Feuer > Eis > Wind > Erde > Blitz > Wasser > Feuer; Licht und Schatten gegeneinander
const BEATS={feuer:'eis',eis:'wind',wind:'erde',erde:'blitz',blitz:'wasser',wasser:'feuer',licht:'schatten',schatten:'licht'};
const elemMul=(a,d)=>!a||!d?1:BEATS[a]===d?1.15:BEATS[d]===a?.9:1;
const WORLDS=[
 {n:'Donner-Dschungel',el:'blitz',grass:'#4f9a52',path:'#c9a86a',dots:'110,90,50',sky:0x7cc7a0,crowns:[0x2f8a45,0x3fa356,0x267a3c],trunk:0x7a5530,rock:0x536d58,
  m:{normal:'ratte',brecher:'kaefer',werfer:'echse',flieger:'wespe',boss:'kong'},nm:{normal:'Seuchen-Ratte',brecher:'Panzerkäfer',werfer:'Sumpf-Echse',flieger:'Giftwespe',boss:'Donnerkong'},
  hint:'Springt auf dich · raus aus dem Kreis! Seine Blitze verfolgen dich · bleib in Bewegung.',tip:'Ausgeglichen: gut zum Kennenlernen'},
 {n:'Glutvulkan',el:'feuer',grass:'#4a3c38',path:'#2e2422',dots:'255,110,30',lava:1,sky:0x9a6a58,crowns:[0x5a2e22,0x7a3a22,0x3a2620],trunk:0x2a1a14,rock:0x3a3030,
  m:{normal:'wiesel',brecher:'lavakaefer',werfer:'kroete',flieger:'feuerfalter',boss:'salamander'},nm:{normal:'Glut-Wiesel',brecher:'Lava-Nashornkäfer',werfer:'Asche-Kröte',flieger:'Feuerfalter',boss:'Magma-Salamander'},
  hint:'Feueratem im Kegel · zur Seite! Lavapfützen bleiben lange liegen.',tip:'Schnelle Wiesel, Käfer brennen den Wall nieder'},
 {n:'Nebellagune',el:'wasser',grass:'#3c8a7c',path:'#9fb59a',dots:'60,140,170',sky:0x86bfcc,crowns:[0x2a7a6a,0x3a9a80,0x1f6a5c],trunk:0x5a4a3a,rock:0x6a8a8a,
  m:{normal:'axolotl',brecher:'hummer',werfer:'krabbe',flieger:'muecke',boss:'seeschlange'},nm:{normal:'Axolotl-Krieger',brecher:'Panzer-Hummer',werfer:'Krabben-Speerwerfer',flieger:'Stechmücke',boss:'Seeschlangen-König'},
  hint:'Flutwelle im breiten Streifen · zur Seite! Der Strudel zieht dich an.',tip:'Axolotl-Krieger heilen sich, wenn man sie nicht dauernd trifft'},
 {n:'Felsschlucht',el:'erde',grass:'#9a8656',path:'#b88f62',dots:'90,70,40',sky:0xc9b089,crowns:[0x6a7a3a,0x7a8a44,0x5a6a30],trunk:0x5a4228,rock:0x8a6a4a,
  m:{normal:'maulwurf',brecher:'guerteltier',werfer:'stachelschwein',flieger:'geier',boss:'golem'},nm:{normal:'Maulwurf',brecher:'Gürteltier',werfer:'Stachelschwein',flieger:'Geier',boss:'Felsgolem'},
  hint:'Erdspalten halten dich fest. Bei Steinhaut den Erdbeben-Ringen ausweichen!',tip:'Maulwürfe graben sich unter der Erde vor und tauchen kurz vor dem Wall auf'},
 {n:'Frostgipfel',el:'eis',grass:'#dce6ee',path:'#aebfd0',dots:'150,180,210',sky:0xc4d6e6,crowns:[0x5a8a9a,0x7aa4b4,0x4a7484],trunk:0x4a3a30,rock:0x9aaabb,snow:1,
  m:{normal:'lemming',brecher:'walross',werfer:'schneeaffe',flieger:'eule',boss:'mammut'},nm:{normal:'Lemming',brecher:'Walross',werfer:'Schneeaffe',flieger:'Schnee-Eule',boss:'Frost-Mammut'},
  hint:'Stürmt in gerader Linie los · lock ihn gegen den Rand, dann ist er benommen!',tip:'Langsamer, aber zäher'},
 {n:'Sturmsteppe',el:'wind',grass:'#b4aa6a',path:'#d6c288',dots:'150,130,70',sky:0xd6c49c,crowns:[0x8a9a4a,0x9aaa5a,0x7a8a3a],trunk:0x6a5232,rock:0xa89a72,
  m:{normal:'springmaus',brecher:'bison',werfer:'kobra',flieger:'falke',boss:'sandwurm'},nm:{normal:'Springmaus',brecher:'Bison',werfer:'Kobra-Krieger',flieger:'Sturmfalke',boss:'Sandwurm'},
  hint:'Taucht unter dir auf · raus aus dem Kreis! Sandteufel verfolgen dich.',tip:'Alles ist schneller'},
 {n:'Sonnentempel',el:'licht',grass:'#e4d6a6',path:'#f2e6c4',dots:'210,170,80',sky:0xf0e2b4,crowns:[0x8aa04a,0xa0b45a,0xc8a43a],trunk:0x8a6a3a,rock:0xe6dcc4,
  m:{normal:'goldkaefer',brecher:'schildkroete',werfer:'ibis',flieger:'sonnenfalter',boss:'phoenix'},nm:{normal:'Goldkäfer',brecher:'Tempelwächter-Schildkröte',werfer:'Ibis-Priester',flieger:'Sonnenfalter',boss:'Sonnen-Phönix'},
  hint:'Sein Sonnenstrahl schwenkt über das Feld. Er steht einmal aus der Asche wieder auf!',tip:'Die Schildkröten heilen Gegner in ihrer Nähe'},
 {n:'Schattensumpf',el:'schatten',grass:'#2c2838',path:'#3c3448',dots:'150,80,200',sky:0x3c3250,crowns:[0x3a2a4a,0x4a3260,0x2a2238],trunk:0x2a2028,rock:0x4a4256,
  m:{normal:'spinne',brecher:'sumpfbestie',werfer:'kraehe',flieger:'fledermaus',boss:'hydra'},nm:{normal:'Sumpfspinne',brecher:'Sumpfbestie',werfer:'Krähen-Schamane',flieger:'Schattenfledermaus',boss:'Schattenhydra'},
  hint:'Beißt mehrmals nach · bleib in Bewegung! Lock sie weg von den Schattenpfützen.',tip:'Spinnen kommen in großen Schwärmen'}];
// Tempo, Härte und Menge je Welt (Index 0–7)
const WMOD=[{hp:1,spd:1,dmg:1,n:1},{hp:1.15,spd:1.08,dmg:1.15,n:1.1},{hp:1.3,spd:1,dmg:1.25,n:1.15},{hp:1.5,spd:1,dmg:1.35,n:1.2},
 {hp:1.85,spd:.85,dmg:1.45,n:1.2},{hp:1.8,spd:1.2,dmg:1.55,n:1.3},{hp:2.1,spd:1,dmg:1.7,n:1.35},{hp:2.3,spd:1.05,dmg:1.85,n:1.45}];
// Modellgrößen in der Welt (Höhe, bei Fliegern Breite)
const EN_H={normal:1.25,brecher:1.75,werfer:1.5,flieger:1.2,elite:2.3,boss:3.4};
const EN_HX={muecke:1.1,falke:1.4,geier:1.5,eule:1.35,fledermaus:1.4,sonnenfalter:1.2,feuerfalter:1.25,lemming:1.05,maulwurf:1.1,axolotl:1.3,springmaus:1.35,spinne:1.15,goldkaefer:1.15,
  sandwurm:3.8,hydra:3.6,seeschlange:3.3,mammut:3.6,golem:3.6,phoenix:3.4,salamander:3.1,kong:3.4,ibis:1.75,schneeaffe:1.6,kraehe:1.6};
const NORIG={sandwurm:1,hydra:1,seeschlange:1};   // Bosse ohne Beine: Bewegung im Code
let WI=0;try{const w=+localStorage.getItem('be_welt');if(w>=0&&w<8)WI=w;}catch(e){}
const W=()=>WORLDS[WI];
buildGround();
function skClone(src){const sl=new Map(),cl=new Map();const c=src.clone();(function tw(a,b){sl.set(b,a);cl.set(a,b);for(let i=0;i<a.children.length;i++)tw(a.children[i],b.children[i]);})(src,c);
  c.traverse(n=>{if(!n.isSkinnedMesh)return;const s0=sl.get(n);n.skeleton=s0.skeleton.clone();n.bindMatrix.copy(s0.bindMatrix);n.skeleton.bones=s0.skeleton.bones.map(b=>cl.get(b));n.bind(n.skeleton,n.bindMatrix);});return c;}
const enGl={},enPacks={},enReady={};
function enGltf(m){return enGl[m]||(enGl[m]=fetchGlb('./models/en_'+m+'.glb.txt').then(gl=>{
  let hip0=null;gl.scene.traverse(n=>{if(!hip0&&n.isBone&&/Hips$/.test(n.name))hip0=n.position.clone();});const clips={};
  let hipRef=0;{const ic=gl.animations.find(c=>/^standing_relax/.test(c.name))||gl.animations.find(c=>/^(walk|run)/.test(c.name));const tr=ic&&ic.tracks.find(t=>/Hips\.position$/.test(t.name));
    if(tr){const ys=[];for(let i=1;i<tr.values.length;i+=3)ys.push(tr.values[i]);hipRef=/^standing/.test(ic.name)?ys.reduce((a,b)=>a+b,0)/ys.length:Math.max(...ys);}}
  for(const clip of gl.animations){const nm=clip.name.replace(/\.\d+$/,'');const key={run:'run',walk:'walk',box_01:'atk',fall:'fall',hit_to_body_01:'hit',standing_relax:'idle',fire:'fire',cast_a_spell:'cast'}[nm]||null;if(!key)continue;
    clip.tracks=clip.tracks.filter(tr=>!/\.scale$/.test(tr.name)&&(!/\.position$/.test(tr.name)||/Hips\.position$/.test(tr.name)));   // nur Drehungen + Hüfte: Längen der Knochen bleiben wie im Modell
    clip.tracks.forEach(tr=>{if(/Hips\.position$/.test(tr.name)){const v=tr.values,x0=hip0?hip0.x:v[0],z0=hip0?hip0.z:v[2];const y0=hip0?hip0.y:0,ref=hipRef||Math.max(...v.filter((_,i)=>i%3===1));for(let i=0;i<v.length;i+=3){v[i]=x0;v[i+2]=z0;if(hip0&&ref>0)v[i+1]=y0*v[i+1]/ref;}}});
    if(['run','walk','atk','idle'].includes(key)){const t0=Math.min(...clip.tracks.map(t=>t.times[0])),T=Math.max(...clip.tracks.map(t=>t.times[t.times.length-1]))-t0+1/24;
      clip.tracks.forEach(tr=>{const n=tr.times.length,s=tr.getValueSize(),tt=new Float32Array(n+1),vv=new Float32Array((n+1)*s);for(let i=0;i<n;i++)tt[i]=tr.times[i]-t0;tt[n]=T;vv.set(tr.values);for(let k=0;k<s;k++)vv[n*s+k]=tr.values[k];tr.times=tt;tr.values=vv;});clip.duration=T;}
    clips[key]=clip;}
  if(!clips.cast&&clips.fire)clips.cast=clips.fire;   // Boss ohne Zauber-Animation: Werfen nehmen
  return {gl,clips};}));}
function loadEn(wi,type){const key=wi+':'+type;if(enPacks[key])return enPacks[key];const R=ROLE[type];const mdl=WORLDS[wi].m[type==='elite'?'brecher':type];
  return enPacks[key]=enGltf(mdl).then(({gl,clips})=>{const o=skClone(gl.scene);o.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(o,true);
    const h=type==='elite'?EN_H.elite:(EN_HX[mdl]||EN_H[type]);
    const ext=type==='flieger'?Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z):bb.max.y-bb.min.y;const msc=h/ext/R.s;const ws=new THREE.Vector3();
    const ms=[];o.traverse(n=>{if(n.isMesh)ms.push(n);});ms.forEach(n=>{n.castShadow=true;n.frustumCulled=false;const m=mkMat({map:n.material.map,gradientMap:gradTex,color:type==='elite'?0xd9b8ff:0xffffff});sharpMap(m);n.material=m;OBC.set(n.geometry.uuid+'b',m.onBeforeCompile);
      n.getWorldScale(ws);const off=0.02/(msc*R.s*ws.x);const om=new THREE.MeshBasicMaterial({color:0x140a1e,side:THREE.BackSide,visible:!LOOK_O});
      om.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace(n.isSkinnedMesh?'#include <skinning_vertex>':'#include <begin_vertex>',(n.isSkinnedMesh?'#include <skinning_vertex>':'#include <begin_vertex>')+'\n transformed += normalize(normal)*'+off.toFixed(5)+';');};om.customProgramCacheKey=()=>'ole'+(n.isSkinnedMesh?1:0)+off.toFixed(5);OBC.set(n.geometry.uuid+'o',om.onBeforeCompile);
      let ol;if(n.isSkinnedMesh){ol=new THREE.SkinnedMesh(n.geometry,om);ol.bind(n.skeleton,n.bindMatrix);ol.userData.ol=1;n.parent.add(ol);}else{ol=new THREE.Mesh(n.geometry,om);ol.userData.ol=1;n.add(ol);}ol.frustumCulled=false;});
    const y0=-bb.min.y,gnd={};
    if(Object.keys(clips).length){const tmp=skClone(o);tmp.scale.setScalar(msc);tmp.position.y=y0*msc;const sk=[];tmp.traverse(n=>{if(n.isSkinnedMesh&&!n.userData.ol)sk.push(n);});const mx=new THREE.AnimationMixer(tmp);
      for(const k in clips){const a=mx.clipAction(clips[k]);mx.stopAllAction();a.reset().play();const D=clips[k].duration;let lo=1e9;
        for(let i=0;i<10;i++){mx.setTime(k==='fall'?D*(.55+i*.045):D*i/10);tmp.updateMatrixWorld(true);for(const n of sk){n.computeBoundingBox();const b=n.boundingBox.clone().applyMatrix4(n.matrixWorld);lo=Math.min(lo,b.min.y);}}
        gnd[k]=lo;}mx.stopAllAction();}
    if(type==='flieger')ms.forEach(n=>{n.geometry.computeBoundingBox();const b=n.geometry.boundingBox,W=(b.max.x-b.min.x)/2;n.userData.wing={c:(b.max.x+b.min.x)/2,w:W,x0:W*(FLAPC[mdl]?.x0||.15),y:b.min.y+(b.max.y-b.min.y)*(FLAPC[mdl]?.y||.6)};});
    return {o,clips,msc,h:h/R.s,y0,mdl,gnd};});}
// Flügelschlag per Shader (Flieger haben kein Skelett): alles außerhalb des Körpers dreht sich um die Schulter
const OBC=new Map();
const FLAPC={muecke:{f:34,a:.35,x0:.12},wespe:{f:32,a:.35,x0:.14},feuerfalter:{f:11,a:.7,x0:.08,y:.5},sonnenfalter:{f:11,a:.7,x0:.08,y:.5},fledermaus:{f:12,a:.6,x0:.14},
  geier:{f:7,a:.42,x0:.18,glide:1},falke:{f:9,a:.45,x0:.16,glide:1},eule:{f:8,a:.5,x0:.18}};
const FLAP_GLSL=`
float fax=abs(transformed.x-uWc)-uWx0;
if(fax>0.){float fsg=sign(transformed.x-uWc);float fa=uFA*sin(uFT)*(.75+.5*fax/uWw);float fdy=transformed.y-uWy;float fc=cos(fa),fs=sin(fa);
 transformed.x=uWc+fsg*(uWx0+fax*fc-fdy*fs);transformed.y=uWy+fax*fs+fdy*fc;}`;
function flapMat(mat,base,wg,U,key){mat.onBeforeCompile=sh=>{sh.uniforms.uFT=U.t;sh.uniforms.uFA=U.a;sh.uniforms.uWc={value:wg.c};sh.uniforms.uWx0={value:wg.x0};sh.uniforms.uWw={value:wg.w};sh.uniforms.uWy={value:wg.y};
    sh.vertexShader='uniform float uFT,uFA,uWc,uWx0,uWw,uWy;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+FLAP_GLSL);if(base)base(sh);};
  mat.customProgramCacheKey=()=>key;mat.needsUpdate=true;}
// Laufen, das als Animation nicht gut aussieht, wird im Code gemacht (Stehen + Hüpfen/Trippeln)
const PROC_RUN={};
const SLITHER={kobra:1,seeschlange:1,sandwurm:1},WADDLE={hydra:1};
// Bosse ohne Skelett: Körper per Shader biegen (Hals schwingt, Kopf stößt zu, Windungen kräuseln sich, Hydra-Beine stapfen)
const BODYC={sandwurm:{k:0,a:.12},seeschlange:{k:0,a:.09},hydra:{k:1,a:.07}};
const BODY_GLSL=`
float hy=clamp((transformed.y-uB0)/uBH,0.,1.);float bx=transformed.x-uBX,bz=transformed.z-uBZ;
if(uBK<.5){float nk=smoothstep(.2,1.,hy);
  transformed.x+=sin(uBT*1.5-hy*3.)*uBA*nk*uBH;
  transformed.z+=cos(uBT*1.1-hy*2.5)*uBA*.5*nk*uBH+uBL*nk*nk*uBH*.35;
  transformed.y+=-uBL*nk*nk*uBH*.1+sin(uBT*3.+atan(bz,bx)*3.)*uBA*.22*(1.-smoothstep(0.,.3,hy))*uBH*(.4+.6*uBW);
  float br=1.+sin(uBT*2.)*.025*(1.-nk);transformed.x=uBX+(transformed.x-uBX)*br;transformed.z=uBZ+(transformed.z-uBZ)*br;}
else{float nk=smoothstep(.38,1.,hy);float ph=bx/uBH*7.;
  transformed.x+=sin(uBT*1.3+ph)*uBA*nk*uBH;
  transformed.z+=cos(uBT*1.05+ph*1.3)*uBA*.7*nk*uBH+uBL*nk*uBH*.35;
  transformed.y+=sin(uBT*1.7+ph)*uBA*.4*nk*uBH-uBL*nk*uBH*.1;
  float lg=1.-smoothstep(.0,.24,hy);float sg=sign(bx)*sign(bz);float st=sin(uBT*5.);
  transformed.z+=st*uBW*lg*sg*uBH*.07;transformed.y+=max(0.,st*sg)*uBW*lg*uBH*.05;
  float br=1.+sin(uBT*2.)*.02*(1.-nk)*(1.-lg);transformed.x=uBX+bx*br;}`;
function bodyMat(mat,base,b,U,key){mat.onBeforeCompile=sh=>{sh.uniforms.uBT=U.t;sh.uniforms.uBA=U.a;sh.uniforms.uBL=U.l;sh.uniforms.uBW=U.w;sh.uniforms.uBK={value:b.k};sh.uniforms.uB0={value:b.y0};sh.uniforms.uBH={value:b.h};sh.uniforms.uBX={value:b.x};sh.uniforms.uBZ={value:b.z};
    sh.vertexShader='uniform float uBT,uBA,uBL,uBW,uBK,uB0,uBH,uBX,uBZ;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+BODY_GLSL);if(base)base(sh);};
  mat.customProgramCacheKey=()=>key;mat.needsUpdate=true;}
function preloadEnemies(wi=WI){return Promise.all(Object.keys(ROLE).map(t=>loadEn(wi,t).then(P=>enReady[wi+':'+t]=P).catch(e=>console.warn('Gegner-Modell fehlt',wi,t,e))));}
function enInst(type){const P=enReady[WI+':'+type];if(!P)return null;const o=skClone(P.o);let body=null;
  const materials=[];
  function cloneMaterial(n){
    n.material=n.material.clone();
    materials.push(n.material);
  }
  function release(){
    mixer.stopAllAction();
    mixer.uncacheRoot(o);
    // skClone erzeugt eigene Skelette. Modellgeometrien, Texturen und
    // unveränderte Konturen gehören hingegen der geladenen Vorlage.
    o.traverse(n=>{if(n.isSkinnedMesh)n.skeleton.dispose();});
    for(const material of materials)material.dispose();
  }
  o.traverse(n=>{if(n.isMesh&&!n.userData.ol){cloneMaterial(n);if(!body)body=n;}});o.scale.setScalar(P.msc);o.position.y=P.y0*P.msc;
  const mixer=new THREE.AnimationMixer(o);const act={};for(const k in P.clips){act[k]=mixer.clipAction(P.clips[k]);}
  if(act.fall){act.fall.setLoop(THREE.LoopOnce);act.fall.clampWhenFinished=true;}if(PROC_RUN[P.mdl]&&act.idle)act.run=act.idle;
  if(act.run)act.run.play();else if(act.walk)act.walk.play();
  let flap=null;if(type==='flieger'){flap={t:{value:0},a:{value:0}};o.traverse(n=>{if(!n.isMesh)return;const ol=n.userData.ol,src=ol?n.parent:n,wg=src.userData.wing||n.userData.wing;if(!wg)return;
    if(ol)cloneMaterial(n);flapMat(n.material,OBC.get(n.geometry.uuid+(ol?'o':'b')),wg,flap,'flap'+(ol?'o':'b')+n.geometry.uuid);});}
  let bodyU=null;const bc=BODYC[P.mdl];if(bc){bodyU={t:{value:0},a:{value:bc.a},l:{value:0},w:{value:0}};o.traverse(n=>{if(!n.isMesh)return;const ol=n.userData.ol,g=n.geometry;g.computeBoundingBox();const bb=g.boundingBox;
    const b={k:bc.k,y0:bb.min.y,h:bb.max.y-bb.min.y,x:(bb.min.x+bb.max.x)/2,z:(bb.min.z+bb.max.z)/2};if(ol)cloneMaterial(n);bodyMat(n.material,OBC.get(g.uuid+(ol?'o':'b')),b,bodyU,'body'+(ol?'o':'b')+g.uuid);});}
  return {o,body,release,mixer:P.clips&&Object.keys(P.clips).length?mixer:null,act,h:P.h,mdl:P.mdl,gnd:P.gnd||{},base0:P.y0*P.msc,flap,bodyU};}
// Pro Welt höchstens eine vorgewärmte Kopie je Gegnertyp. Erst
// beim tatsächlichen Erscheinen wird daraus ein normaler Kampfgegner.
const warmPool=new Map();
function takeWarmEnemy(type){
  const key=WI+':'+type,m=warmPool.get(key);
  if(m)warmPool.delete(key);
  return m;
}
function clearWarmEnemies(){
  for(const m of warmPool.values()){m.o.removeFromParent();m.release();}
  warmPool.clear();
}
const wingG=new THREE.PlaneGeometry(.7,.32),wingM=new THREE.MeshBasicMaterial({color:0xf4f0ff,transparent:true,opacity:.6,side:THREE.DoubleSide,depthWrite:false});
// Geometrien und unveränderliche Materialien bleiben für die nächsten Wellen erhalten.
let shadowPlane,shadowInk;
function groundShade(){
  shadowPlane??=new THREE.PlaneGeometry(1,1);
  shadowInk??=new THREE.MeshBasicMaterial({map:softTex,color:0x100913,transparent:true,opacity:.85,depthWrite:false});
  const m=new THREE.Mesh(shadowPlane,shadowInk);
  m.rotation.x=-Math.PI/2;scene.add(m);return m;
}
const enemyCrown=new THREE.ConeGeometry(.18,.3,5),bugCrown=new THREE.ConeGeometry(.25,.4,5);
const bugStaff=new THREE.CylinderGeometry(.03,.03,.9,5),crownGold=toon(0xffd34d);
function registerEnemy(e,model){
  if(e.type!=='boss'){e.s0*=1.17;e.g.scale.setScalar(e.s0);}
  e.shade=groundShade();
  e.shade.scale.set(2.4*e.s0,1.8*e.s0,1);
  if(e.type!=='boss'){
    e.health=document.createElement('span');e.health.className='enemyLife';
    e.health.hidden=true;e.health.append(document.createElement('i'));$('#app').append(e.health);
  }
  e.hb.position.y+=.14;
  // Alle Kampfenden, Durchbrüche und Fallanimationen entfernen die Gruppe aus der Szene.
  e.g.addEventListener('removed',function releaseEnemy(){
    e.g.removeEventListener('removed',releaseEnemy);
    if(e.shell){
      e.g.remove(e.shell);
      e.shell.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});
      e.shell=null;
    }
    e.health?.remove();e.shade.removeFromParent();e.badges?.forEach(b=>b.remove());
    if(model)model.release();
    else for(const child of e.g.children){
      if(child.isMesh&&child.material!==wingM&&child.material!==crownGold)child.material.dispose();
    }
  });
  scene.add(e.g);
  enemies.push(e);
  return e;
}
function makeBug(type){return applyWorld(makeBug0(type));}
function makeBug0(type){const R=ROLE[type]||ROLE.normal;const big=type==='boss'||type==='elite';const s=R.s;
  const g=new THREE.Group();const M=takeWarmEnemy(type)||enInst(type);if(M)return makeModelEnemy(type,R,big,s,g,M);
  const body=new THREE.Mesh(bugGeo.body,toon(R.col));body.scale.set(.85,.6,1);body.position.y=.45;body.castShadow=true;g.add(body);
  const shell=new THREE.Mesh(bugGeo.body,toon(R.hi));shell.scale.set(.6,type==='brecher'||type==='elite'?.45:.25,.75);shell.position.set(0,.72,-.05);g.add(shell);
  const head=new THREE.Mesh(bugGeo.head,toon(R.col));head.position.set(0,.45,.5);g.add(head);
  [-1,1].forEach(sd=>{const e=new THREE.Mesh(bugGeo.eye,new THREE.MeshBasicMaterial({color:0xc070ff}));e.position.set(sd*.12,.55,.72);g.add(e);});
  const legs=[];if(!R.fly)for(let i=-1;i<=1;i++)[-1,1].forEach(sd=>{const l=new THREE.Mesh(bugGeo.leg,toon(0x223322));l.position.set(sd*.42,.25,i*.28);l.rotation.y=sd*Math.PI/2;g.add(l);legs.push(l);});
  const wings=[];if(R.fly)[-1,1].forEach(sd=>{const w=new THREE.Mesh(wingG,wingM);w.position.set(sd*.45,.8,-.05);w.rotation.x=-Math.PI/2;g.add(w);wings.push(w);});
  if(R.range){const st=new THREE.Mesh(bugStaff,toon(0x7a5530));st.position.set(.35,.7,.2);st.rotation.z=.4;g.add(st);}
  if(R.crown){const crown=new THREE.Mesh(bugCrown,crownGold);crown.position.set(0,.85,.45);g.add(crown);}
  const hb=new THREE.Object3D();hb.position.y=1.25;g.add(hb);
  g.scale.setScalar(s);
  const e={s0:s,sq:0,kb:null,dying:null,g,legs,wings,hb,type,hp:R.hp,max:R.hp,spd:rnd(R.spd[0],R.spd[1]),dmg:R.dmg,wallMul:R.wall||1,range:R.range||0,fly:!!R.fly,r:.55*s,atk:0,ph:rnd(0,6),pulseEnd:0,body,mT:3,name:type==='boss'?R.n:null};
  g.position.set(rnd(-1.3,1.3),0,SPAWN_Z+rnd(-.7,.3));return registerEnemy(e);}
function makeModelEnemy(type,R,big,s,g,M){g.add(M.o);
  if(R.crown&&type==='elite'){const crown=new THREE.Mesh(enemyCrown,crownGold);crown.position.set(0,M.h+.05,0);g.add(crown);}
  const hb=new THREE.Object3D();hb.position.y=M.h+(R.fly?.1:.3);g.add(hb);
  g.scale.setScalar(s);
  const e={s0:s,sq:0,kb:null,dying:null,g,legs:[],wings:[],hb,type,hp:R.hp,max:R.hp,spd:rnd(R.spd[0],R.spd[1]),dmg:R.dmg,wallMul:R.wall||1,range:R.range||0,fly:!!R.fly,r:.55*s,atk:0,ph:rnd(0,6),pulseEnd:0,body:M.body,mT:3,name:type==='boss'?R.n:null,
    mixer:M.mixer,act:M.act,anim:'run',lx:0,lz:0,model:M.o,mdl:M.mdl,norig:!!NORIG[M.mdl],gnd:M.gnd,base0:M.base0,gy:M.base0-((M.mixer&&M.gnd.run)||0),flap:M.flap,bodyU:M.bodyU,mh:M.h,px:0,pz:0,mvS:0,dig:0};
  g.position.set(rnd(-1.3,1.3),0,SPAWN_Z+rnd(-.7,.3));e.lx=g.position.x;e.lz=g.position.z;return registerEnemy(e,M);}
// Welt auf einen Gegner anwenden: Werte und Besonderheiten
function applyWorld(e){const M=WMOD[WI],t=e.type;e.el=W().el;e.nm=W().nm[t==='elite'?'brecher':t];if(t==='boss')e.name=e.nm;
  let hp=e.hp*M.hp*LVM();e.spd*=M.spd;e.dmg=Math.round(e.dmg*M.dmg*LVM());
  if(tdStory()){
    // Brecher und Elite erreichen die Verteidigung auch gegen einzelne Standardtreffer.
    const late=WI*.14+CUR.l*.035+Math.max(0,WI-3)*.18;
    hp*=t==='boss'?(CUR.l===9?tdBalance.bossHp:1.35):t==='brecher'||t==='elite'?1.45+late:1.21+late;
    if(t==='normal'&&tdObjective(e))e.spd*=1.20+WI*.03;
    if(t==='brecher'||t==='elite')e.spd*=1.18+WI*.03;
  }
  if(t==='boss'&&CUR.l===4){hp*=.7;e.s0*=.8;e.r*=.8;e.g.scale.setScalar(e.s0);}   // Level 5: kleinerer Boss
  if(WI===1&&t==='normal')e.spd*=1.25;if(WI===1&&(t==='brecher'||t==='elite'))e.wallMul=4;
  if(WI===5&&t==='normal')e.hop=1;if(WI===2&&t==='normal')e.regen=1;
  if(WI===3&&t==='normal'){e.under=1;e.g.visible=false;}
  if(e.mdl==='sandwurm'){e.worm=1;e.wst='under';e.wt=1.5;e.under=1;e.g.visible=false;}
  if(WI===6&&(t==='brecher'||t==='elite')){e.healer=1;e.healT=rnd(2,4);}
  if(WI===7&&t==='normal')hp*=.8;
  if(t==='boss'){e.kit=BOSS_KIT[e.mdl]||null;e.bph=0;e.bi=0;e.bT=2.4;e.mini=CUR.l===4?1:0;if(finalBoss(e))e.spd*=1.35;}
  e.hp=e.max=Math.round(hp);return e;}
// unter der Erde (Maulwurf) oder abgetaucht (Sandwurm): unsichtbar, nicht angreifbar
function wormDust(p,n,big){emit(p.clone().setY(.3),{n,col:[0xc9a26a,0xd6c288,0x8a6a45],spd:big?6:2,life:big?.7:.5,size:big?1.3:.6,end:2,add:false,op:.85,drag:3,lift:.5});}
function wormUpdate(e,dt,dh,es){const p=e.g.position,hp=hero.obj.position;e.wt-=dt;
  if(e.wst==='under'){e.under=1;e.g.visible=false;let tx,tz;
    if(hero.dead<=0&&dh<9){tx=hp.x;tz=hp.z-1.6;}else{tx=p.x*.97;tz=wallUp()?WALL_Z-2.6:Z_BASE-3;}
    {const q=fieldFix(new THREE.Vector3(tx,0,tz),1);tx=q.x;tz=q.z;}
    if(WB?.world){tx=clamp(tx,ARX-4,ARX+4);tz=clamp(tz,ARZ-6,ARZ+.5);}
    const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz),st=e.spd*2.4*es*dt;if(d>.25){p.x+=dx/d*Math.min(d,st);p.z+=dz/d*Math.min(d,st);}
    if(Math.random()<dt*16)wormDust(p,1,false);
    if((d<.9&&e.wt<0)||e.wt<-4.5){if(WB?.world){p.x=clamp(p.x,ARX-4,ARX+4);p.z=clamp(p.z,ARZ-6,ARZ+.5);}e.wst='warn';e.wt=.95;tele({k:'circ',p,r:3.1,T:.95,src:e,edge:0xe8d6a0});}
    return;}
  if(e.wst==='warn'){if(Math.random()<dt*30)wormDust(p,1,false);if(e.wt<=0){e.wst='rise';e.wt=.7;e.under=0;e.g.visible=true;e.dig=1;kick(.5);wormDust(p,22,true);ring(p,3.1,0xc9a26a);SX('erde');if(dh<3.1&&hero.dead<=0){hurtHero(Math.max(e.dmg,bossD(1.1)));pushHero(p,12);}
      if(e.bph>=2){const P=p.clone();tele({k:'donut',p:P,r2:3.1,r:6.6,T:.85,src:e,edge:0xe8d6a0,hit(inn){if(inn)hurtHero(bossD(.8));ring(P,6.6,0xc9a26a);wormDust(P,14,true);SX('erde');}});}}return;}
  if(e.wst==='rise'){e.dig=Math.max(0,e.wt/.7);if(Math.random()<dt*20)wormDust(p,1,false);if(e.wt<=0){e.wst='up';e.wt=e.wUp||6;e.dig=0;e.bT=Math.min(e.bT??9,.7);}return;}
  if(e.wst==='sink'){e.dig=1-Math.max(0,e.wt/.7);if(Math.random()<dt*20)wormDust(p,1,false);if(e.wt<=0){e.wst='under';e.wt=1.5;e.under=1;e.g.visible=false;wormDust(p,10,true);}return;}
  if(dh<9)e.g.rotation.y=Math.atan2(hp.x-p.x,hp.z-p.z);
  if(e.atk<=0&&!(e.stunT>0)){if(hero.dead<=0&&dh<e.r+2.4){e.atk=1.3;hurtHero(e.dmg);eSwing(e);}
    else if(wallUp()&&Math.abs(p.z-WALL_Z)<3.6){e.atk=1.3;hitWall(e.dmg*e.wallMul);eSwing(e);}
    else if(p.z>Z_BASE-4.5){e.atk=1.3;if(tdStory())hitCamp(finalBoss(e)?24:12);else base.hp-=6;eSwing(e);}}
  if(e.wt<=0){e.wst='sink';e.wt=.7;}}
function underMove(e,dt,es,dh){const p=e.g.position;p.z+=e.spd*1.25*es*dt;p.x+=Math.sin(T*1.1+e.ph)*.4*dt;e.g.visible=false;
  if(Math.random()<dt*8)emit(new THREE.Vector3(p.x+rnd(-.2,.2),.15,p.z),{n:1,col:[0x8a6a45,0x6a5030],spd:1,life:.5,size:.35,end:1.2,add:false,op:.8,drag:3,lift:.6});
  let up;if(e.diveLeft!=null){e.diveLeft-=dt;up=e.diveLeft<=0;}else up=(wallUp()?p.z>WALL_Z-3.2:p.z>Z_BASE-12)||dh<2.2;
  if(up||p.z>=Z_BASE-1){e.under=0;e.diveLeft=null;e.g.visible=true;e.sq=.45;emit(p.clone().setY(.3),{n:e.type==='boss'?20:8,col:[0x8a6a45,0xc9a26a],spd:e.type==='boss'?6:3.5,life:.6,size:e.type==='boss'?1.2:.6,end:2,add:false,op:.8,drag:3,lift:.5});
    if(e.type==='boss'){kick(.4);if(dh<3)hurtHero(e.dmg);ring(p,3,0xc9a26a);}}}
// Bewegung im Code für Modelle ohne Rig (Flieger, Bosse ohne Beine), Hüpfer, Heiler
// Hüpfen: Absprung, Flugbogen, Landung
function hopF(e){const u=((T+e.ph)*1.45)%1;return u<.6?{air:1,h:Math.sin(u/.6*Math.PI),v:2.3}:{air:0,h:0,v:.08,u:(u-.6)/.4};}
function enProc(e,dt){const p=e.g.position,m=e.model;
  const mv=e.hold?0:Math.hypot(p.x-e.px,p.z-e.pz)/Math.max(dt,1e-4);e.px=p.x;e.pz=p.z;e.mvS+=(mv-e.mvS)*Math.min(1,dt*8);
  const moving=e.hold?!!e.labMove:e.mvS>.25,k=moving?1:0;
  if(e.hop&&!e.under&&e.dying==null){const H=hopF(e);p.y=moving?H.h*.75*e.s0:0;if(moving&&!H.air&&H.u<.08)e.sq=Math.max(e.sq,.25);if(m)m.rotation.x=moving&&H.air?-.25+H.h*.1:0;}
  if(!m)return enProc2(e,dt);
  let bob=0;
  if(e.mixer){const t=e.base0-(e.gnd[e.anim]||0);e.gy+=(t-e.gy)*Math.min(1,dt*10);}
  const ty=PROC_RUN[e.mdl];
  if(ty==='scurry'){bob=Math.abs(Math.sin(T*17+e.ph))*.07*k;m.rotation.z=Math.sin(T*17+e.ph)*.06*k;m.rotation.x=.12*k;}
  if(SLITHER[e.mdl]){const kk=e.worm?(e.wst==='up'?.5:0):(.35+.65*k);m.rotation.y=Math.sin(T*5.5+e.ph)*.24*kk;m.position.x=Math.sin(T*5.5+e.ph-1.2)*.14*kk;}
  if(WADDLE[e.mdl]){const kk=.3+.7*k;m.rotation.z=Math.sin(T*4.5+e.ph)*.09*kk;bob=Math.abs(Math.sin(T*4.5+e.ph))*.12*kk;}
  if(!e.mixer){e.lunge=Math.max(0,(e.lunge||0)-dt);const L=Math.sin(Math.min(1,e.lunge/.5)*Math.PI);
    if(e.fly){m.rotation.z=Math.sin(T*1.6+e.ph)*.1;m.rotation.x=.25+Math.sin(T*2+e.ph)*.05+L*.5;}
    else{if(!WADDLE[e.mdl])m.rotation.z=Math.sin(T*1.4+e.ph)*.06;m.rotation.x=Math.sin(T*.9+e.ph)*.04+L*(e.bodyU?.08:.35);m.position.z=L*(e.bodyU?.15:.5)/e.s0;}
    if(e.bodyU){const c=BODYC[e.mdl];e.bodyU.t.value=T+e.ph*3;e.bodyU.a.value=c.a*(e.hold&&lab&&lab.clip==='idle'?.7:1);e.bodyU.l.value=L;e.bodyU.w.value+=((moving?1:.15)-e.bodyU.w.value)*Math.min(1,dt*4);}}
  if(e.flap){const c=FLAPC[e.mdl]||{f:10,a:.55};let A=c.a;if(c.glide&&Math.sin(T*.7+e.ph)>.45)A*=.12;e.flapA=(e.flapA??A)+(A-(e.flapA??A))*Math.min(1,dt*4);
    e.flap.a.value=e.flapA;e.flap.t.value=T*c.f+e.ph*5;bob=-Math.sin(e.flap.t.value)*.05*e.flapA/c.a;}
  m.position.y=e.gy+bob-(e.dig||0)*(e.mh||2)*1.05;
  return enProc2(e,dt);}
function enProc2(e,dt){const p=e.g.position;
  if(e.regen&&!e.hold){e.hurtT=(e.hurtT||0)+dt;if(e.hurtT>2&&e.hp<e.max){e.hp=Math.min(e.max,e.hp+e.max*.04*dt);if(Math.random()<dt*5)emit(epos(e,1),{n:1,col:[0x7dffb0,0xffffff],spd:1,life:.6,size:.3,end:.05,lift:1.2});}}
  if(e.healer&&!e.under){e.healT-=dt;if(e.healT<=0){e.healT=4;let any=0;for(const o of enemies){if(o===e||o.hp<=0||o.under)continue;if(o.g.position.distanceTo(p)<3.5&&o.hp<o.max){o.hp=Math.min(o.max,o.hp+o.max*.08);any=1;emit(epos(o,1.2),{n:3,col:[0xffe9a0,0xffffff],tex:TEX.star,spd:1.5,life:.6,size:.3,end:.05,lift:1});}}
      if(any){ring(p,3.5,0xffe27a);emit(p.clone().setY(1.5*e.s0),{n:8,col:0xffe27a,tex:TEX.star,spd:2,life:.7,size:.35,end:.05,lift:1});}}}}
// Animation der Modell-Gegner: laufen, wenn sie sich bewegen, sonst zuschlagen/werfen
function enAnim(e,dt){if(!e.mixer)return;const p=e.g.position;const mv=Math.hypot(p.x-e.lx,p.z-e.lz)/Math.max(dt,1e-4);e.lx=p.x;e.lz=p.z;
  if(e.fly){e.g.rotation.z=Math.sin(T*2+e.ph)*.12;return;}
  e.swing=Math.max(0,(e.swing||0)-dt);const slow=e.type==='brecher'||e.type==='elite'||e.type==='boss';
  let want=e.swing>0?(e.act[e.swk]?e.swk:'atk'):mv>.25?(slow&&e.act.walk?'walk':'run'):(e.act.idle?'idle':'atk');if(!e.act[want])want='run';
  if((want!==e.anim||e.swNew)&&e.act[want]){const a=e.act[want],b=e.act[e.anim];a.reset().play();if(b&&b!==a)a.crossFadeFrom(b,.15,false);e.anim=want;}e.swNew=0;
  if(e.act.run)e.act.run.timeScale=clamp(mv/(e.s0*1.6),.5,1.8);if(e.act.walk)e.act.walk.timeScale=clamp(mv/(e.s0*.75),.5,1.6);e.mixer.update(dt);}
// Angriffs-Animation anstoßen (Schlag, Wurf oder Zauber)
function eSwing(e,k='atk',t=.75){
  if(!reduced.matches&&!e.fly&&!e.worm&&!e.under){
    e.brace={t:0,d:Math.min(t,.7),pitch:k==='fire'?-.18:k==='cast'?-.11:.13};
  }
  if(!e.mixer){if(e.model)e.lunge=.5;return;}if(e.swing>0&&e.swk===k&&e.swing>t*.4)return;e.swing=t;e.swk=k;e.swNew=1;}
// Würfe der Werfer (Bogen auf Held oder Wall)
const eshots=[];
function throwAt(e,to,hit){eSwing(e,'fire',.8);const s=spr(true,TEX[KIT[W().el].tex]);s.material.color.set(ELC[W().el]);s.scale.setScalar(.55);const from=e.g.position.clone().setY(1*e.s0);s.position.copy(from);scene.add(s);eshots.push({s,from,to:to.clone().setY(.5),t:0,T:Math.max(.45,from.distanceTo(to)/9),hit});}
function eshotsUpdate(dt){for(let i=eshots.length-1;i>=0;i--){const q=eshots[i];q.t+=dt;const k=Math.min(1,q.t/q.T);q.s.position.lerpVectors(q.from,q.to,k);q.s.position.y+=Math.sin(k*Math.PI)*1.6;
  q.s.material.rotation+=dt*6;if(Math.random()<.6)emit(q.s.position,{n:1,col:ELC[W().el],spd:.3,life:.3,size:.25,end:.05});
  if(k>=1){q.hit(q.to);emit(q.to,{n:6,col:[ELC[W().el],0xb46bff],spd:2.5,life:.35,size:.3,end:.05});scene.remove(q.s);ppool.push(q.s);eshots.splice(i,1);}}}
function tryThrow(e,dh){const p=e.g.position,hp=hero.obj.position;
  if(hero.dead<=0&&dh<e.range&&!(tdStory()&&wallUp()&&p.z>WALL_Z-e.range&&p.z<WALL_Z)){e.g.rotation.y=Math.atan2(hp.x-p.x,hp.z-p.z);if(e.atk<=0&&!(e.stunT>0)){e.atk=2.2;throwAt(e,hp,to=>{if(Math.hypot(hero.obj.position.x-to.x,hero.obj.position.z-to.z)<1.3)hurtHero(e.dmg);});}return true;}
  if(wallUp()&&p.z>WALL_Z-e.range&&p.z<WALL_Z){e.g.rotation.y=0;if(e.atk<=0&&!(e.stunT>0)){e.atk=2.2;throwAt(e,new THREE.Vector3(p.x,0,WALL_Z),()=>hitWall(e.dmg));}return true;}
  return false;}
function flyUpdate(e,dt,es,T){const p=e.g.position;
  if(WB&&hero.obj&&hero.dead<=0){const h=hero.obj.position,dx=h.x-p.x,dz=h.z-p.z,d=Math.hypot(dx,dz)||1;if(d>1.1){p.x+=dx/d*e.spd*es*dt;p.z+=dz/d*e.spd*es*dt;}else if(e.atk<=0){e.atk=1.2;hurtHero(e.dmg);}e.g.rotation.y=Math.atan2(dx,dz);}
  else{p.z+=e.spd*es*dt;p.x+=Math.sin(T*1.3+e.ph)*.5*es*dt;e.g.rotation.y=0;}p.y=1.4+Math.sin(T*3+e.ph)*.15;
  e.wings.forEach((w,i)=>w.rotation.y=(i?-1:1)*Math.sin(T*40+e.ph)*.5);
  if(!WB&&p.z>=Z_BASE){e.hp=0;e.leaked=1;if(tdStory())hitCamp(12+WI*2);else base.hp-=6;toast('Ein Flieger hat das Lager erreicht!',1000);}}

/* ---------- Effekte ---------- */
const boltM=new THREE.MeshBasicMaterial({color:0xffe45c});
const cylG=new THREE.CylinderGeometry(1,1,1,5,1,true);cylG.translate(0,.5,0);cylG.rotateX(Math.PI/2);
function zap(a,b,col=0xffe45c){const pts=[];const n=7;for(let i=0;i<=n;i++){const t=i/n;pts.push(new THREE.Vector3(a.x+(b.x-a.x)*t+(i&&i<n?rnd(-.35,.35):0),a.y+(b.y-a.y)*t+(i&&i<n?rnd(-.25,.3):0),a.z+(b.z-a.z)*t+(i&&i<n?rnd(-.35,.35):0)));}
  const g=new THREE.Group();const core=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true}),glow=new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.55,depthWrite:false});
  for(let i=0;i<n;i++){const p=pts[i],q=pts[i+1],len=p.distanceTo(q);[[core,.035],[glow,.12]].forEach(([m,r])=>{const c=new THREE.Mesh(cylG,m);c.position.copy(p);c.lookAt(q);c.scale.set(r,r,len);g.add(c);});}
  scene.add(g);g.material=core;fx.push({o:g,t:.25,T:.25,mats:[core,glow]});}
function ring(p,R,col){const m=new THREE.Mesh(new THREE.RingGeometry(.1,.35,24),new THREE.MeshBasicMaterial({color:col,transparent:true,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(p.x,.06,p.z);scene.add(m);fx.push({o:m,t:.4,T:.4,grow:R});}
const softTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(255,255,255,.75)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
const parts=[],ppool=[];
function spr(add,tex){
  const s=ppool.pop()||new THREE.Sprite(new THREE.SpriteMaterial({map:softTex,transparent:true,depthWrite:false,fog:false}));
  // Aus dem Pool können auch Partikel mit absoluten Weltkoordinaten kommen.
  s.position.set(0,0,0);s.center.set(.5,.5);s.visible=true;
  s.material.blending=add?THREE.AdditiveBlending:THREE.NormalBlending;s.material.map=tex||softTex;s.material.rotation=0;s.material.opacity=1;s.material.needsUpdate=true;return s;}
// o: n,col,spd,life,size,end(Größe am Ende),grav,drag,op,add,dir(Vector3),cone,lift
// Nur dekorative Partikel begrenzen. Geschosse und Warnflächen sind unabhängig.
let slowFrames=0;
const busyScene=()=>slowFrames>=12||enemies.length>=16;
const particleLimit=()=>reduced.matches?60:busyScene()?90:180;
function emit(p,o){const count=Math.min(o.n||1,particleLimit()-parts.length);
  for(let i=0;i<count;i++){const s=spr(o.add!==false,o.tex);if(o.rot!=null)s.material.rotation=o.rot;const c=Array.isArray(o.col)?o.col[i%o.col.length]:o.col;s.material.color.set(c);s.position.copy(p);
  let v;if(o.dir){v=o.dir.clone().add(new THREE.Vector3(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(o.cone??.5)).normalize();}else{v=new THREE.Vector3(rnd(-1,1),rnd(-.2,1)+(o.lift||0),rnd(-1,1)).normalize();}
  v.multiplyScalar((o.spd||0)*rnd(.45,1));const sz=(o.size||.4)*rnd(.75,1.25);s.scale.setScalar(sz);scene.add(s);
  parts.push({s,v,t:(o.life||.4)*rnd(.7,1),T:(o.life||.4),sz,end:o.end??.2,g:o.grav||0,drag:o.drag??3,op:o.op??1});}}
function partsUpdate(dt){for(let i=parts.length-1;i>=0;i--){const q=parts[i];q.t-=dt;if(q.t<=0){scene.remove(q.s);ppool.push(q.s);parts.splice(i,1);continue;}
  const k=1-q.t/q.T;if(q.center){moveSeal(q,k);continue;}if(q.sign){moveSign(q,k);continue;}q.v.multiplyScalar(Math.exp(-q.drag*dt));q.v.y-=q.g*dt;q.s.position.addScaledVector(q.v,dt);q.s.scale.setScalar(q.sz*(1+(q.end-1)*k));q.s.material.opacity=q.op*(1-k*k);}}
// Schadenszahlen
const nums=[],npool=[],DL=document.getElementById('dmg');
function dmgNum(p,v,cls=''){
  if(v==='ECHO'||v==='Ausgewichen')return enqueueText('status',p,v,'combatStatus');
  const el=npool.pop()||document.createElement('b');el.className=cls;el.textContent=v;DL.appendChild(el);el.style.opacity=0;nums.push({el,p:p.clone().setY(p.y+1),t:.8,T:.8,dx:rnd(-.5,.5)});}
// Eine kurze Salve je Ziel zusammenfassen. Hinweise und Heldenschaden bleiben separat.
function enemyNumber(e,amount,critical,heavy){
  const dx=rnd(-.62,.62),tier=critical?2:heavy?1:0;
  let entry=nums.find(n=>n.target===e&&n.t>.56);
  if(!entry){
    const limit=reduced.matches?6:busyScene()?10:16;
    const priority=tier+(e.type==='boss'?3:0);
    let count=0,weakest;
    for(const n of nums)if(n.target){
      count++;
      if(!weakest||n.priority<weakest.priority)weakest=n;
    }
    if(count>=limit){
      if(priority<weakest.priority)return;
      entry=weakest;
    }else{
      const el=npool.pop()||document.createElement('b');
      DL.appendChild(el);
      entry={el,p:new THREE.Vector3()};
      nums.push(entry);
    }
    Object.assign(entry,{target:e,t:.8,T:.8,dx,amount:0,tier:0});
    entry.p.copy(e.g.position);
    entry.p.y+=e.type==='boss'?Math.min(4,(e.mh||2)*e.s0*.68):1;
  }
  entry.amount+=amount;
  entry.tier=Math.max(tier,entry.tier);
  entry.priority=entry.tier+(e.type==='boss'?3:0);
  entry.el.className=entry.tier===2?'cr':entry.tier?'hv':'';
  entry.el.textContent=entry.amount+(entry.tier===2?'!':'');
}
const _v=new THREE.Vector3();
// Erst Hinweise und eigene Treffer platzieren. Dicht gedrängte Gegnerzahlen
// nur anzeigen, wenn sie lesbar sind, ohne dafür das DOM auszumessen.
const placedNumbers=[];
const lanes={reaction:{},status:{}};
function enqueueText(key,p,v,cls){
  const lane=lanes[key];
  if(lane.active?.t>0&&lane.active.el.textContent===v&&lane.active.t>.28)return;
  lane.pending={p:p.clone(),v,cls};
  if(lane.active?.t>0)lane.active.t=Math.min(lane.active.t,.09);
}
function numsUpdate(dt){
  const W=canvas.clientWidth,H=canvas.clientHeight,quiet=reduced.matches;
  for(let i=nums.length-1;i>=0;i--){
    const n=nums[i];n.t-=dt;
    if(n.t<=0){n.el.remove();npool.push(n.el);nums.splice(i,1);}
  }
  placedNumbers.length=0;
  for(const [key,lane] of Object.entries(lanes)){
    lane.cooldown=Math.max(0,(lane.cooldown||0)-dt);
    if(!lane.pending||lane.active?.t>0||lane.cooldown)continue;
    const {p,v,cls}=lane.pending;lane.pending=null;
    const chain=key==='reaction',life=chain?1.05:.68;
    const el=npool.pop()||document.createElement('b');
    el.className=cls;el.textContent=v;DL.appendChild(el);
    lane.active={el,p,dx:0,t:life,T:life,chain,status:!chain,priority:chain?20:19};
    lane.cooldown=chain?.36:.24;nums.push(lane.active);
  }
  nums.sort((a,b)=>(b.priority??6)-(a.priority??6));
  for(const n of nums){
    const k=1-n.t/n.T;
    _v.copy(n.p);
    if(!quiet){_v.x+=n.dx*k;_v.y+=k*1.4;}
    _v.project(camera);
    let x=(_v.x+1)/2*W,y=(1-_v.y)/2*H;
    if(n.target&&!quiet)x+=n.dx*14;
    if(n.chain||n.status){
      const edge=Math.min(W/2,24+n.el.textContent.length*6);
      x=Math.max(edge,Math.min(W-edge,x));
      y=n.chain?Math.max(260,Math.min(H-160,y-62)):Math.max(298,Math.min(H-130,y-18));
      if(n.status)for(const other of placedNumbers)if(other.chain&&Math.abs(y-other.y)<38)y=other.y+38;
    }
    const sc=!quiet&&!n.chain&&!n.status&&k<.12?1+(.12-k)*3:1;
    n.x=x;n.y=y;n.half=Math.min(W/2,6+n.el.textContent.length*7)*sc;
    if(!n.chain&&!n.status){
      let blocked=false;
      for(const other of placedNumbers){
        if(Math.abs(x-other.x)<n.half+other.half&&Math.abs(y-other.y)<(other.chain?37:26)*sc){
          blocked=true;break;
        }
      }
      if(blocked){n.el.style.opacity=0;continue;}
    }
    placedNumbers.push(n);
    n.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc})`;
    const dim=n.target&&!dodgeHint.hidden&&n.priority<3;
    n.el.style.opacity=(k>.65?(1-k)/.35:1)*(dim?.32:1);
  }
  placedNumbers.length=0;
}
// Zwei einmal erzeugte Texturen, wiederverwendet über den Sprite-Pool.
const strikeTex=mkTex(g=>{
  g.translate(32,32);g.fillStyle='white';
  for(let i=0;i<12;i++){
    g.rotate(Math.PI/6);g.beginPath();g.moveTo(6,-2);
    g.lineTo(i%2?19:31,0);g.lineTo(6,2);g.fill();
  }
});
const sealTex=mkTex(g=>{
  g.translate(32,32);g.strokeStyle='white';g.lineWidth=2;
  for(let i=0;i<8;i++){
    g.rotate(Math.PI/4);g.beginPath();g.arc(0,0,23,.09,.69);g.stroke();
    g.beginPath();g.moveTo(17,0);g.lineTo(24,3);g.lineTo(30,0);g.lineTo(24,-3);g.closePath();g.stroke();
  }
});
function chargeLight(ultimate){
  if(reduced.matches)return;
  const color=ELC[heroEl()]||0xffdf77,p=hero.obj.getWorldPosition(new THREE.Vector3());
  p.y+=1;
  emit(p,{tex:sealTex,col:color,size:ultimate?3.7:1.75,end:.45,life:ultimate?.75:.3});
  if(ultimate)emit(p,{tex:strikeTex,col:0xffffff,size:.45,end:2.7,life:.52,op:.72});
}
let shake=0,hitStop=0,impactReady=0;
function impact(e,critical){
  if(T<impactReady||reduced.matches)return;
  impactReady=T+.36;
  const p=e.g.position.clone();
  p.y+=Math.min(1.7,(e.mh||1.3)*e.s0*.52);
  const c=ELC[heroEl()]||0xffdf77;
  emit(p,{tex:strikeTex,rot:T*3,col:c,size:.74,end:critical?3.4:2.5,life:.26});
  if(critical)emit(p,{tex:sealTex,col:0xffe6a1,size:.9,end:2.6,life:.29});
  if(e.type!=='boss'){
    e.sq=critical?.38:.32;
    e.recoil=critical?.23:.15;
  }
  emit(p,{n:critical?8:5,col:[ELC[heroEl()]||0xffd95c,0xffffff],tex:TEX.star,spd:5,life:.22,size:.46,end:.04,drag:4});
  if(critical)emit(p,{tex:TEX[KIT[heroEl()].tex],col:c,size:1.4,end:.12,life:.34,lift:1,spd:2});
  if(!STORY)return;
  kick(critical?.14:.09);
  if(!autoF)hitStop=Math.max(hitStop,critical?.045:.03);
}
function kick(a){if(!reduced.matches)shake=Math.max(shake,Math.min(.46,a));}
function flashScreen(o=.55){if(reduced.matches)return;const f=document.getElementById('flash');f.style.transition='none';f.style.opacity=Math.min(.21,o);requestAnimationFrame(()=>{f.style.transition='opacity .35s';f.style.opacity=0;});}
const YEL=[0xffe45c,0xffffff,0xfff27a];
function hitFx(p,big){emit(p,{n:big?14:9,col:YEL,spd:big?7:5,life:.32,size:.28,end:.1,grav:6,drag:4});emit(p,{n:1,col:0xffffff,spd:0,life:.1,size:big?2:1.4,end:1.4});}
// Test: simulierter Fortschritt (Heldenstufe, Sterne, bessere Baupläne), damit man jede Welt durchspielen kann
const PROG=[1,1.12,1.28,1.45,1.7,1.9,2.15,2.4];
let STORY=null,WB=null,ARENA=null,autoF=false,autoFPref=false;try{autoFPref=localStorage.getItem('be_autof')==='1';}catch(e){}
// Tag/Nacht: Bauphase im warmen Tageslicht, Kampf bei Nacht mit leuchtendem Kreis um den Helden (Reichweite)
let DAY=null,nightK=0;
const nAuraM=new THREE.MeshBasicMaterial({color:0xa25bff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
const nAura=new THREE.Group();{const r1=new THREE.Mesh(new THREE.RingGeometry(6.15,6.5,72),nAuraM);r1.rotation.x=-Math.PI/2;nAura.add(r1);
  const fM=new THREE.MeshBasicMaterial({color:0x7a3aff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});const f=new THREE.Mesh(new THREE.CircleGeometry(6.15,72),fM);f.rotation.x=-Math.PI/2;f.position.y=-.005;nAura.add(f);nAura.userData.fM=fM;}
nAura.position.y=.06;scene.add(nAura);
// Kleiner Standring bleibt auch beim Ausweichen am Boden.
const anchorRing=new THREE.Mesh(new THREE.RingGeometry(.69,.78,40),
  new THREE.MeshBasicMaterial({color:0xfff0a8,transparent:true,opacity:.85,depthWrite:false}));
anchorRing.rotation.x=-Math.PI/2;anchorRing.visible=false;scene.add(anchorRing);
function dayNight(dt){if(!DAY)return;const want=(state!=='menu'&&(phase==='kampf'||WB))?1:0;nightK+=(want-nightK)*Math.min(1,dt*1.6);const k=nightK*(WI===0?.68:1);
  hemi.intensity=DAY.hi*(1-k*.3);hemi.color.copy(DAY.hc).lerp(new THREE.Color(0xa9b8ff),k*.5);sun.intensity=DAY.si*(1-k*.42);sun.color.copy(DAY.sc).lerp(new THREE.Color(0xb9c8ff),k*.7);
  const bg=DAY.bg.clone().lerp(new THREE.Color(0x1d1c4a),k*.6);scene.background.copy(bg);if(scene.fog)scene.fog.color.copy(bg);
  if(hero.obj){nAura.position.x=hero.obj.position.x;nAura.position.z=hero.obj.position.z;}const danger=teles.length>0;
  anchorRing.visible=!!(STORY&&hero.obj&&hero.dead<=0);
  anchorRing.position.copy(nAura.position);
  nAuraM.color.setHex(WI===0?0xffcb54:0xa25bff);
  nAura.userData.fM.color.copy(nAuraM.color);
  nAuraM.opacity=k*(danger?.035:.22+Math.sin(T*3)*.04);nAura.userData.fM.opacity=danger?0:k*.04;nAura.visible=k>.02&&hero.dead<=0;}
const ARX=260,ARZ=-4,ARR=11;
// Die Randsteine und das eingelegte Wappen variieren je Element.
function arenaInlay(c,world){
  const n=[8,9,12,4,6,5,16,3][WI];
  const color='#'+ELC[world.el].toString(16).padStart(6,'0');
  c.save();c.translate(256,256);
  c.fillStyle=color;c.strokeStyle=color;c.lineWidth=3;
  c.globalAlpha=.6;
  for(let i=0;i<32;i++){
    c.rotate(Math.PI/16);c.beginPath();c.arc(0,0,234,.012,.18);c.stroke();
    c.beginPath();c.moveTo(218,0);c.lineTo(232,-5);c.lineTo(245,0);c.lineTo(232,5);c.fill();
  }
  c.globalAlpha=.3;
  for(let i=0;i<n;i++){
    c.rotate(Math.PI*2/n);
    c.beginPath();c.moveTo(42,0);c.lineTo(85,-19);c.lineTo(167,0);c.lineTo(85,19);c.closePath();
    c.stroke();c.beginPath();c.arc(190,0,5,0,Math.PI*2);c.fill();
  }
  c.restore();
}
// Deterministic scenery. Keep decorative randomness out of combat rolls.
function volcano(g,c){
  let seed=381;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const base=c.createRadialGradient(256,246,15,256,256,256);
  base.addColorStop(0,'#514751');base.addColorStop(.8,'#332e3c');base.addColorStop(1,'#792f21');
  c.fillStyle=base;c.fillRect(0,0,512,512);
  // Unregelmäßige Bruchplatten aus den Mittelsenkrechten benachbarter Kerne.
  const sites=Array.from({length:175},()=>[rand()*556-22,rand()*556-22]);
  c.lineJoin='round';
  for(const [x,y] of sites){
    let poly=[[-24,-24],[536,-24],[536,536],[-24,536]];
    for(const [u,v] of sites){
      const dx=u-x,dy=v-y;
      if(dx*dx+dy*dy>180*180||(!dx&&!dy))continue;
      const side=([a,b])=>(a-(u+x)/2)*dx+(b-(v+y)/2)*dy;
      const next=[];
      let a=poly[poly.length-1],sa=side(a);
      for(const b of poly){
        const sb=side(b);
        if((sa>0)!==(sb>0)){
          const t=sa/(sa-sb);
          next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
        }
        if(sb<=0)next.push(b);
        a=b;sa=sb;
      }
      poly=next;
    }
    const shade=c.createLinearGradient(x-18,y-25,x+14,y+16);
    shade.addColorStop(0,'rgba(232,190,154,'+rand()*.12+')');
    shade.addColorStop(1,'rgba(18,15,34,'+rand()*.36+')');
    c.beginPath();
    for(const [a,b] of poly)c.lineTo(a,b);
    c.closePath();c.fillStyle=shade;c.fill();
    c.strokeStyle='#150e214d';c.lineWidth=.85+rand();c.stroke();
    c.translate(0,1.3);c.strokeStyle='#ffd8971c';c.lineWidth=.8;c.stroke();c.translate(0,-1.3);
  }
  for(let i=0;i<24000;i++){
    c.fillStyle=i%2?'#ffdab51a':'#100c2333';c.fillRect(512*rand(),512*rand(),rand()*2,1);
  }
  c.save();c.translate(256,256);c.shadowColor='#ff4000';
  function fissure(x,y,angle,length,thickness,fork){
    while(length>0&&Math.hypot(x,y)>186){
      const step=5+rand()*12,a=angle+rand()*1.45-.725;
      c.beginPath();c.moveTo(x,y);
      x+=step*Math.cos(a);y+=step*Math.sin(a);length-=step;
      c.lineTo(x,y);
      c.shadowBlur=8;c.strokeStyle='#ff480c';c.lineWidth=thickness;c.stroke();
      c.shadowBlur=1;c.strokeStyle='#ffd666';c.lineWidth=thickness*.4;c.stroke();
      if(fork&&rand()<.25)fissure(x,y,a+(rand()<.5?1:-1),rand()*26,thickness*.52,false);
      thickness*=.79;
    }
  }
  for(let i=0;i<31;i++){
    c.rotate(.1+rand()*.21);
    fissure(257,0,Math.PI+rand()*1.9-.95,16+rand()*70,2+rand()*3,true);
  }
  c.restore();
  const rock=new THREE.InstancedMesh(new THREE.CylinderGeometry(.76,1,1,6),new THREE.MeshStandardMaterial({flatShading:true,roughness:.92}),96);
  const dummy=new THREE.Object3D();
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48,r=ARR+1.05+rand()*.65,h=(.6+rand()*2.9)*(Math.sin(a)>.35?.32:1);
    dummy.position.set(Math.cos(a)*r,h/2-.08,Math.sin(a)*r);
    dummy.rotation.set(0,rand()*2,.12*rand());dummy.scale.set(.85,h,.84);
    dummy.updateMatrix();rock.setMatrixAt(i,dummy.matrix);
    rock.setColorAt(i,new THREE.Color([0x362636,0x51404a,0x291e2d,0x44333b][i%4]));
  }
  g.add(rock);
  const rim=new THREE.DirectionalLight(0xffaf69,1.18);
  rim.position.set(-5,5,-8);g.add(rim,rim.target);
  const positions=new THREE.BufferAttribute(new Float32Array(84*3),3);
  const sparks=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',positions),
    new THREE.PointsMaterial({map:softTex,color:0xffa43a,size:.29,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending}));
  sparks.frustumCulled=false;g.add(sparks);
  g.userData.embers=time=>{
    sparks.visible=!reduced.matches;if(!sparks.visible)return;
    for(let i=0;i<positions.count;i++){
      const a=i*2.4+time*.025,r=ARR-.8+Math.sin(i*7+time)*.66;
      positions.setXYZ(i,Math.cos(a)*r,(time*(.45+i%5*.1)+i*.73)%3.5,Math.sin(a)*r);
    }
    positions.needsUpdate=true;
  };
}
function buildArena(){if(ARENA)leaveArena();const Wd=W(),G=new THREE.Group();
  const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d');const gr=c.createRadialGradient(256,256,30,256,256,256);gr.addColorStop(0,Wd.path);gr.addColorStop(.75,Wd.grass);gr.addColorStop(1,'#2a2a2a');c.fillStyle=gr;c.fillRect(0,0,512,512);
  c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=4;for(let r=60;r<256;r+=48){c.beginPath();c.arc(256,256,r,0,7);c.stroke();}for(let a=0;a<16;a++){c.beginPath();c.moveTo(256,256);c.lineTo(256+Math.cos(a/16*6.283)*256,256+Math.sin(a/16*6.283)*256);c.stroke();}
  c.strokeStyle='rgba(255,255,255,.25)';c.lineWidth=6;c.beginPath();c.arc(256,256,70,0,7);c.stroke();
  const volcanic=!!WB?.steps&&!WB.world,steppe=WB?.world&&Wd.el==='wind';
  if(steppe){
    const sand=c.createLinearGradient(0,0,180,512);
    sand.addColorStop(0,'#bc7747');sand.addColorStop(.52,'#f4cf89');sand.addColorStop(1,'#c89452');
    c.fillStyle=sand;c.fillRect(0,0,512,512);
    let seed=73;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let y=-60;y<570;y+=6){
      c.beginPath();
      for(let x=0;x<=512;x+=4)c.lineTo(x,y+21*Math.sin(x*.014+y*.009)+6*Math.sin(x*.038-y*.02));
      c.strokeStyle=y%24?'#fff2bb38':'#95562738';c.lineWidth=1+random()*3;c.stroke();
    }
    for(let i=0;i<13000;i++){
      c.fillStyle=i%2?'#86412235':'#fff3c54a';c.fillRect(random()*512,random()*512,1+random()*2,1);
    }
    const geo=new THREE.DodecahedronGeometry(1),colors=[0xb96c42,0xd89855,0x965437,0xf2bc70].map(v=>new THREE.Color(v));
    const rocks=new THREE.InstancedMesh(geo,toon(0xffffff),144),rock=new THREE.Object3D();
    rocks.name='Sturmsteppe';rocks.castShadow=true;
    for(let i=0;i<rocks.count;i++){
      const rim=i<84,a=i*2.4,r=rim?ARR+.6+random():ARR*(.62+.37*random());
      const size=rim?.65+random()*.8:.07+random()*.18;
      rock.position.set(Math.sin(a)*r,0,Math.cos(a)*r);
      rock.scale.set(size*1.35,size*(Math.cos(a)>.45?.34:.6+random()),size);
      rock.rotation.y=a;rock.updateMatrix();
      rocks.setMatrixAt(i,rock.matrix);
      rocks.setColorAt(i,colors[i%4]);
    }
    G.add(rocks);
  }else if(volcanic)volcano(G,c);else arenaInlay(c,Wd);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const fl=new THREE.Mesh(new THREE.CircleGeometry(ARR,96),volcanic?new THREE.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xff8a50,emissiveIntensity:.42,roughness:.95}):mkMat({map:tex,gradientMap:gradTex}));fl.rotation.x=-Math.PI/2;fl.position.y=.02;fl.receiveShadow=true;G.add(fl);
  const out=new THREE.Mesh(new THREE.RingGeometry(ARR,ARR+30,64),toon(volcanic?0x241624:new THREE.Color(Wd.grass).multiplyScalar(.55).getHex()));out.rotation.x=-Math.PI/2;out.position.y=.01;G.add(out);
  if(!volcanic&&!steppe){
  const rk=toon(Wd.rock),dk=toon(new THREE.Color(Wd.rock).multiplyScalar(.7).getHex());
  const wall=new THREE.Mesh(new THREE.TorusGeometry(ARR+.35,.45,8,64),dk);wall.rotation.x=Math.PI/2;wall.position.y=.25;wall.castShadow=true;G.add(wall);
  const edges=[6,5,9,4,6,5,12,3][WI];
  const cap=[.28,.05,.41,.58,.02,.17,.48,.05][WI];
  const pillars=[0,1].map(i=>new THREE.CylinderGeometry(cap,.55,2.2+i*.8,edges));
  for(let i=0;i<20;i++){const a=i/20*Math.PI*2;const p=new THREE.Mesh(pillars[i%2],rk);p.position.set(Math.cos(a)*(ARR+.9),1.1+(i%2)*.4,Math.sin(a)*(ARR+.9));p.castShadow=true;G.add(p);
    if(i%2===0){const f=spr(true);f.material.color.set(ELC[Wd.el]||0xffa040);f.scale.setScalar(.9);f.position.set(p.position.x,2.9,p.position.z);G.add(f);}}
  for(let i=0;i<46;i++){const a=rnd(0,6.283),d=rnd(ARR+3,ARR+16);const t=new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(.5,1.4),0),i%3?rk:dk);t.position.set(Math.cos(a)*d,.4,Math.sin(a)*d);t.rotation.set(rnd(0,3),rnd(0,3),0);G.add(t);}
  }
  G.position.set(ARX,0,ARZ);scene.add(G);ARENA={g:G,x:ARX,z:ARZ,r:ARR};}
function leaveArena(){if(ARENA){releaseLandscape(ARENA.g);ARENA=null;}if(worldG)worldG.visible=true;}
// Story: bei genau der empfohlenen KK ist der Held so stark wie im Test-Fortschritt; mehr KK = stärker, weniger = schwächer
function storyPow(){const o=STORY;const base=PROG[WI]*(1+.04*CUR.l);const r=Math.max(.45,Math.min(2.2,Math.pow(o.st.kk/o.req,.55)));return base*r*(1+(o.spirit||0));}
// ATK und HP getrennt: Bezug sind die Werte, die bei der empfohlenen KK typisch sind (ATK ~69 % der KK, HP ~21 %)
function storyPowAH(){const o=STORY,cs=o.cs;if(!cs)return [storyPow(),storyPow()];const base=PROG[WI]*(1+.04*CUR.l)*(1+(o.spirit||0));
  const aRef=o.req*.69/95,hRef=o.req*.21/6,cl=v=>Math.max(.4,Math.min(2.6,v));return [base*cl(Math.pow(cs.atk/aRef,.6)),base*cl(Math.pow(cs.hp/hRef,.6))];}
const CS=()=>STORY&&STORY.cs;
const csv=(k,d=0)=>{const c=CS();return c?c[k]||d:d;};
// GDD 4/5/7: permanente Werte und KK bleiben unverändert. Nur der
// Kampf gegen die sechs Story-Welten hat getrennte Schadenskanäle.
const tdStory=()=>!!(STORY?.ch>=1&&STORY.ch<=6&&!WB&&!ARENA&&!lab);
const tdBalance={hero:.40,basic:.72,tower:7.7,reaction:2.0,range:11.5,bossHp:7.5};
// Kein KK-Eintrittstor: unter der Empfehlung wächst die benötigte
// Verteidigungsleistung in den letzten Welten kontinuierlich stärker.
const tdPower=()=>tdStory()?Math.max(.12,Math.min(1.18,Math.pow(STORY.st.kk/STORY.req,1.3+WI*.55+Math.max(0,WI-2)*1.5+Math.max(0,WI-3)*.95))):1;
const tdObjective=e=>tdStory()&&(e.type==='brecher'||e.type==='elite'||(e.type==='normal'&&e.ph<(WI>=3?5.1:4.2)));
const finalBoss=e=>tdStory()&&CUR.l===9&&e?.type==='boss'&&!e.mini&&!!e.kit;
const pwD=()=>STORY?(STORY.powA||STORY.pow):PROG[WI];
const pwH=()=>STORY?(STORY.powH||STORY.pow):PROG[WI];
// Elementpaare verbrauchen ihre beiden Marken. Sekundärschaden löst keine weitere Kette aus.
const elements={blitz:'lightning',wasser:'water',feuer:'fire',wind:'wind',erde:'earth',eis:'ice',licht:'light',schatten:'shadow'};
const pairs=[
 ['wasser','blitz','Elektro-Kette',0x56caff,'arc','Trifft bis zu vier Nachbarn'],
 ['feuer','wind','Feuersturm',0xff7936,'vortex','Zieht Gegner in den Wirbel'],
 ['wasser','eis','Tiefenfrost',0x99faff,'frost','Friert Gegner für 2 s ein · +25 % Schaden'],
 ['erde','feuer','Lavafeld',0xff461d,'lava','Verbrennt Gegner auf dem Weg für 4 s'],
 ['licht','schatten','Finsternis-Explosion',0xd997ff,'eclipse','Verursacht Flächenschaden und heilt dich']
];
const statusNames={wasser:'Nass',blitz:'Elektrisiert',wind:'Wind',feuer:'Brennend',eis:'Gefroren',erde:'Erde',licht:'Licht',schatten:'Schatten'};
const pairFor=(a,b)=>pairs.find(([x,y])=>a===x&&b===y||a===y&&b===x);
let chains=0;
function comboBadge(el){
  for(const other of [heroEl(),...Object.keys(own).map(k=>AB[k].el)]){
    const pair=pairFor(el,other);
    if(pair)return '<span class="bind on chainBadge">Kombo mit '+GameIcons.plain(ELN[other]).trim().split(' ').pop()+' → '+pair[2]+'!</span>';
  }
  return '';
}
const iceGeo=new THREE.OctahedronGeometry(.55),iceMat=new THREE.MeshPhongMaterial({color:0x68e3ff,emissive:0x1c719f,transparent:true,opacity:.73,flatShading:true,depthWrite:false});
// GDD 4. In CSS-Pixeln an die projizierte Oberkante der Lebensleiste binden.
const markNames={erde:'Erde',wasser:'Nass',feuer:'Brennend',eis:'Gefroren',blitz:'Elektrisiert',wind:'Wind',licht:'Licht',schatten:'Schatten'};
function syncMarks(e){
  if(!e.marks?.size&&!e.frost&&!e.badges?.size)return;
  const badges=e.badges??=new Map();
  for(const [key,badge] of badges){
    if(e.marks?.has(key)||(key==='eis'&&e.frost>0))continue;
    badge.remove();badges.delete(key);
  }
  function ensure(key){
    if(badges.has(key))return;
    const badge=document.createElement('span');
    badge.className='markBadge';badge.setAttribute('role','img');
    badge.setAttribute('aria-label',markNames[key]);
    badge.innerHTML=GameIcon(elements[key],16);
    $('#app').appendChild(badge);badges.set(key,badge);
  }
  if(e.marks)for(const key of e.marks.keys())ensure(key);
  if(e.frost>0)ensure('eis');
}
const markPoint=new THREE.Vector3();
function placeBadges(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  for(const e of enemies){
    syncMarks(e);
    const badges=e.badges,bar=e.health;
    if(!badges?.size&&!bar)continue;
    const project=object=>{
      markPoint.setFromMatrixPosition(object.matrixWorld).project(camera);
      return Math.max(Math.abs(markPoint.x),Math.abs(markPoint.y),Math.abs(markPoint.z))<=1;
    };
    const visible=e.hp>0&&e.hb.visible&&e.g.visible&&!e.under&&project(e.g)&&project(e.hb);
    const x=Math.round((1+markPoint.x)*w/2),y=Math.round((1-markPoint.y)*h/2);
    const hide=!visible||x<18||x>w-18||y<24||y>h-5;
    if(bar){
      bar.hidden=hide;
      if(!hide){
        bar.style.transform='translate('+(x-17)+'px,'+y+'px)';
        bar.firstChild.style.transform='scaleX('+clamp(e.hp/e.max,0,1)+')';
      }
    }
    if(!badges?.size)continue;
    // Bei mehreren Marken zuerst beide Seiten der Leiste nutzen.
    let right=x+20,left=x-40,center=clamp(x-badges.size*11,0,w-badges.size*22);
    for(const [key,b] of badges){
      b.hidden=hide;if(hide)continue;
      let bx;
      if(!bar){bx=center;center+=22;}
      else if(right+20<=w&&(left<0||right-x<=x-left-20)){bx=right;right+=22;}
      else{bx=left;left-=22;}
      b.style.transform='translate('+bx+'px,'+clamp(y-8,0,h-20)+'px)';
      const duration=key==='eis'&&e.frost>0?e.frost/2:(e.marks?.get(key)||0)/5;
      b.style.setProperty('--left',Math.ceil(duration*100)+'%');
    }
  }
}
function freezeTarget(e){
  if(finalBoss(e)){if(T<(e.freezeReady||0))return;e.freezeReady=T+4;}
  e.frost=2;e.kb=null;
  if(!e.ice){
    e.ice=new THREE.Group();
    for(let i=0;i<5;i++){
      const m=new THREE.Mesh(iceGeo,iceMat),a=i*2*Math.PI/5;
      m.position.set(.55*Math.cos(a),.58,.55*Math.sin(a));m.scale.set(.6,1.7+i%2,.6);m.rotation.z=-Math.cos(a)*.35;e.ice.add(m);
    }
    e.g.add(e.ice);
  }
  e.ice.visible=true;
}
function tickMarks(e,dt){
  if(e.marks)for(const [el,time] of e.marks){
    if(time<=dt)e.marks.delete(el);else e.marks.set(el,time-dt);
  }
  if(e.frost>0){e.frost=Math.max(0,e.frost-dt);e.ice.visible=e.frost>0;}
}
function applyMark(e,el){
  if(!elements[el])return;
  const marks=e.marks??=new Map();
  for(const other of marks.keys()){
    const pair=pairFor(el,other);
    if(!pair)continue;
    marks.delete(other);marks.delete(el);triggerChain(e,pair);return;
  }
  marks.set(el,5);
}
function triggerChain(e,[a,b,title,col,key]){
  const p=e.g.position.clone().setY(0),origin=epos(e);
  chains++;SX(key);window.triggerHaptic?.(key);
  enqueueText('reaction',origin,title.toUpperCase()+'!','chain '+key);
  const bonus=(target,d)=>dmgEnemy(target,d*(1+csv("reaction")),{noCrit:true,heavy:true,secondary:true});
  ring(p,3,col);
  emit(origin,{n:reduced.matches?4:14,col:[col,0xffffff],tex:key==='frost'?TEX.flake:TEX.star,spd:5,life:.46,size:.42,end:.05,lift:1});
  if(key==='arc'){
    let last=origin;
    const seen=new Set([e]);
    bonus(e,15);
    for(let i=0;i<4;i++){
      const t=inRange(last,5).filter(t=>!seen.has(t)).sort((u,v)=>u.g.position.distanceToSquared(last)-v.g.position.distanceToSquared(last))[0];
      if(!t)break;
      seen.add(t);const q=epos(t);zap(last,q,col);zap(last,q,0xeaffff);bonus(t,22);last=q;
    }
  }else if(key==='frost'){
    for(const t of inRange(p,3.8))freezeTarget(t);
    zone(p,{R:3.8,T:2,tex:FXT.nova,op:.5,spin:.25});
  }else if(key==='eclipse'){
    ring(p,5,0xffdb68);kick(.21);
    for(const t of inRange(p,4.6))bonus(t,68);
    healHero(hero.max*.08);
    emit(origin,{n:20,col:[0xffd75a,0xac43ff],tex:TEX.star,spd:8,life:.6,size:.65,end:.1});
  }else{
    const swirl=key==='vortex';
    zone(p,{R:swirl?3.5:2.6,T:swirl?3:4,tex:FXT.ring,op:.85,spin:swirl?3:.1,every:.5,
      frame(z,dt){
        if(swirl){z.p.z-=dt*1.35;z.m.position.z=z.p.z;
          for(const t of inRange(z.p,z.R))if(!t.frost&&!t.wb){
            const pos=t.g.position;pos.x+=(z.p.x-pos.x)*dt*1.7;pos.z+=(z.p.z-pos.z)*dt*1.7;
          }
        }
        if(Math.random()<dt*24){
          const angle=z.t*10,r=swirl?1.6:Math.random()*z.R;
          emit(z.p.clone().add(new THREE.Vector3(Math.cos(angle)*r,.3,Math.sin(angle)*r)),
            {n:2,col:[0xff5d16,0xffce42],tex:TEX.flame,life:.62,spd:1.3,size:swirl?1.25:.72,end:.1,lift:swirl?4:.6});
        }
      },tick(t){bonus(t,swirl?8:6);burn(t,6,1.3,'reaction');}
    });
  }
}

function dmgEnemy(e,d,o={}){if(e.hp<=0)return;e.hurtT=0;if(e.lab&&lab&&lab.inv){hitPulse(e,o);return;}if(e.frost>0)d*=1.25;d*=pwD()/PROG[WI];if(e.markT>0)d*=1.2;if(e.vulnT>0)d*=1.5;if(e.armT>0)d*=.25;if(e.inv>0){hitPulse(e,o);return;}d*=PROG[WI];if(!o.tower)d*=totMul(hero.obj.position.x,hero.obj.position.z)*elemMul(heroEl(),W().el);if(e.under)return;if(tdStory())d*=tdPower()*(o.secondary?tdBalance.reaction:o.guard?1:o.tower?tdBalance.tower:tdBalance.hero*(o.basic?tdBalance.basic:1));if(o.basic)d*=ST.dmg*(1+csv('elem',{})[heroEl()]||1);if(STORY&&STORY.cs){if(e.type==='boss'||e.type==='elite')d*=1+csv('boss');if(o.tower)d*=1+csv('tower');}const cr=o.crit||!o.noCrit&&Math.random()<.15+ST.crit+(o.tower?0:csv('crit'));if(cr&&!o.crit)d*=2+csv('critDmg');
  if(STORY&&STORY.cs&&!o.tower){if(o.basic&&Math.random()<csv('stun')&&e.type!=='boss'){e.stunT=Math.max(e.stunT||0,.8);}const ls=csv('ls');if(ls>0&&hero.dead<=0&&!finalBoss(e))hero.hp=Math.min(hero.max,hero.hp+d*ls/Math.max(1,pwD())*.6);}d=Math.round(d*rnd(.9,1.1));if(finalBoss(e)){d=finaleDamage(e,d);if(d<=0){hitPulse(e,o);return;}const ls=csv('ls');if(!o.tower&&ls>0&&hero.dead<=0)hero.hp=Math.min(hero.max,hero.hp+Math.min(e.hp,d)*ls/Math.max(1,pwD())*.6);}e.hp-=d;if(WB&&e.wb){WB.dmg+=d;e.hp=e.max;}if(e.hp<=0&&e.kit&&e.kit.reborn&&!e.reborn2&&!e.mini)e.hp=1;hitPulse(e,o);e.sq=.28;if(!o.tower)hero.ult=Math.min(100,hero.ult+2*(CS()&&CS().wMatch&&CS().wRar>=5?1.3:1));
  if(d>0){
    const el=o.basic?heroEl():o.element;
    reactToHit(e,el,o.dot);
    if(!o.dot&&!o.secondary){
      applyMark(e,el);
      if(e.type==='boss'&&!reduced.matches&&T>=(e.shakeAt||0)){kick(.075);e.shakeAt=T+.32;}
    }
  }
  if(o.from&&e.type!=='boss'){const p=e.g.position,dx=p.x-o.from.x,dz=p.z-o.from.z,l=Math.hypot(dx,dz)||1;e.kb=new THREE.Vector3(dx/l,0,dz/l).multiplyScalar((o.kb||2.5)*(tdObjective(e)?e.type==='normal'?(WI>=3?.7:1):.45:1));}
  if(!o.dot&&!o.tower&&(cr||o.heavy))impact(e,cr);
  if(!o.dot&&!o.tower)SX(cr?'crit':'hit');if(!o.dot||Math.random()<.5)enemyNumber(e,d,cr,o.heavy);}

/* ---------- Fähigkeiten (Level-Auswahl im Kampf) ---------- */
// 16 Fähigkeiten: je Element eine eher für Flächen (A) und eine eher für Einzelziele (E)
const ELC={blitz:0xffe45c,feuer:0xff6a1a,wasser:0x4fc3ff,erde:0x8bd36a,eis:0x9fe8ff,wind:0x9fffd8,licht:0xffe9a0,schatten:0xb46bff};
const ELN={blitz:'\u26a1 Blitz',feuer:'\ud83d\udd25 Feuer',wasser:'\ud83d\udca7 Wasser',erde:'\ud83e\udea8 Erde',eis:'\u2744\ufe0f Eis',wind:'\ud83c\udf2a\ufe0f Wind',licht:'\u2600\ufe0f Licht',schatten:'\ud83c\udf11 Schatten'};
const AB={
 kette:{n:'Kettenblitz',el:'blitz',ic:'\u26a1',cd:2.6,d:'Blitz springt zu 4 Zielen. +1 Ziel je Stufe.'},
 spatz:{n:'Donnerspatz',el:'blitz',ic:'\ud83d\udc26',cd:3.2,d:'Trifft den stärksten Gegner und betäubt kurz.'},
 meteor:{n:'Meteor',el:'feuer',ic:'\u2604\ufe0f',cd:4.5,d:'Einschlag in eine Gruppe. Setzt Gegner in Brand.'},
 ring:{n:'Flammenring',el:'feuer',ic:'\ud83d\udd25',cd:3.0,d:'Flammenkranz verbrennt Gegner mehrere Sekunden.'},
 flut:{n:'Flutwelle',el:'wasser',ic:'\ud83c\udf0a',cd:5.0,d:'Welle stößt Gegner zurück und verlangsamt.'},
 strahl:{n:'Wasserstrahl',el:'wasser',ic:'\ud83d\udca7',cd:2.4,d:'Strahl durchschlägt Gegner in einer Linie.'},
 nova:{n:'Frostnova',el:'eis',ic:'\u2744\ufe0f',cd:4.0,d:'Frostfläche verlangsamt; ab Stufe 3 friert sie ein.'},
 zapfen:{n:'Frostzapfen',el:'eis',ic:'\ud83e\uddca',cd:2.0,d:'Eiszapfen trifft und verlangsamt stark.'},
 hagel:{n:'Steinhagel',el:'erde',ic:'\ud83e\udea8',cd:3.6,d:'Felsen treffen 5 Ziele. +1 Ziel je Stufe.'},
 stoss:{n:'Erdstoß',el:'erde',ic:'\u26f0\ufe0f',cd:4.0,d:'Felsspitzen treffen in einer Linie und betäuben.'},
 klinge:{n:'Wirbelklinge',el:'wind',ic:'\ud83c\udf00',cd:0,d:'2 Wirbelklingen. +1 auf Stufe 3 und 5.'},
 pfeil:{n:'Windpfeil',el:'wind',ic:'\ud83c\udff9',cd:1.8,d:'Pfeil trifft den stärksten Gegner und Ziele dahinter.'},
 sonne:{n:'Sonnenstrahl',el:'licht',ic:'\u2600\ufe0f',cd:5.0,d:'Lichtsäule trifft mehrfach und verlangsamt.'},
 lanze:{n:'Lichtlanze',el:'licht',ic:'\u2728',cd:3.0,d:'Markiert den stärksten Gegner: +20 % Schaden.'},
 schwarm:{n:'Schattenschwarm',el:'schatten',ic:'\ud83e\udd87',cd:4.0,d:'6 Ziele (+1 je Stufe) schwächen: +20 % Schaden.'},
 dolch:{n:'Schattendolch',el:'schatten',ic:'\ud83d\udde1\ufe0f',cd:2.2,d:'50 % Krit-Chance. Krits: 2,5-facher Schaden.'},
};
const statArt={};
function statIcon(stat){
  if(!['hp','move'].includes(stat.k))return stat.ic;
  if(!statArt[stat.k]){
    const sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1.6,1.6,1.6,-1.6,.1,20);
    cam.position.z=6;
    const key=new THREE.DirectionalLight(0xfff4db,2.7),edge=new THREE.DirectionalLight(0x9feaff,2);
    key.position.set(-3,5,4);edge.position.set(4,1,-2);sc.add(key,edge,new THREE.HemisphereLight(0xfff7f2,0x80557a,1.8));
    const obj=new THREE.Group();sc.add(obj);
    function piece(shape,color,depth=.34,bevel=.12,z=0){
      const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:6,curveSegments:18});
      const mesh=new THREE.Mesh(geo,new THREE.MeshPhysicalMaterial({color,roughness:.26,clearcoat:1,metalness:.16}));
      mesh.position.z=z-depth/2;obj.add(mesh);
    }
    if(stat.k==='hp'){
      const heart=new THREE.Shape();heart.moveTo(0,-1.14);
      heart.bezierCurveTo(-2.39,.51,-.72,1.77,0,.72);
      heart.bezierCurveTo(.72,1.77,2.39,.51,0,-1.14);
      piece(heart,0xe52347,.26,.23);
    }else{
      const boot=new THREE.Shape();boot.moveTo(-.95,1);boot.lineTo(-.02,1);boot.lineTo(.18,-.21);
      boot.bezierCurveTo(.68,-.46,1.23,-.27,1.16,-.92);boot.lineTo(-1,-.92);boot.closePath();
      piece(boot,0x128cc0,.62);
      function band(x,y,w,h,color,z=0,d=.72){
        const b=new THREE.Shape();b.moveTo(x,y);b.lineTo(x+w,y);b.lineTo(x+w,y+h);b.lineTo(x,y+h);b.closePath();
        piece(b,color,d,.065,z);
      }
      band(-1.1,.84,1.19,.28,0xffcc53);band(-1.06,-1.13,2.28,.18,0xa54a23);
      for(let j=0;j<3;j++)band(-.52+j*.05,.48-j*.29,.54,.045,0xffe6a3,.445,.05);
    }
    obj.rotation.set(.16,-.42,-.13);
    const r=new THREE.WebGLRenderer({alpha:true,antialias:true});
    r.setSize(144,144);r.render(sc,cam);
    statArt[stat.k]=r.domElement.toDataURL();
    obj.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});r.dispose();r.forceContextLoss();
  }
  return '<img alt="" class="statSculpt" src="'+statArt[stat.k]+'">';
}
const MOVE_PERCENT=10;
const STATS=[{k:'dmg',n:'Mehr Schaden',ic:'\ud83d\udcaa',d:'+12 % Schaden auf alles'},{k:'aspd',n:'Angriffstempo',ic:'\u2694\ufe0f',d:'+12 % Angriffstempo'},{k:'hp',n:'Mehr Leben',ic:'\u2764\ufe0f',d:'+25 max. HP'},{k:'crit',n:'Kritische Treffer',ic:'\ud83c\udfaf',d:'+6 % Krit-Chance'},{k:'move',n:'Flinke Füße',ic:'\ud83d\udc5f',d:'+'+MOVE_PERCENT+' % Lauftempo'}];
// Signatur-Fähigkeit je Held (+30 %, wird bevorzugt angeboten). Mythische haben beide ihres Elements.
const SIG={schimpanse:['kette'],panda:['meteor'],ente:['flut'],erdmann:['hagel'],pinguin:['zapfen'],hase:['pfeil'],lamm:['sonne'],waschbaer:['dolch'],
 mandrill:['spatz'],luchs:['ring'],otter:['strahl'],wildschwein:['stoss'],polarfuchs:['nova'],fennek:['klinge'],hirsch:['lanze'],wolf:['schwarm'],
 gorilla:['kette','spatz'],loewe:['meteor','ring'],krokodil:['flut','strahl'],nashorn:['hagel','stoss'],eisbaer:['nova','zapfen'],drache:['klinge','pfeil'],tiger:['sonne','lanze'],werwolf:['schwarm','dolch']};
const COMBO={blitz:'Gewitterfront',feuer:'Glutsturm',wasser:'Sturmflut',eis:'Gletscher',erde:'Bergsturz',wind:'Orkan',licht:'Morgenröte',schatten:'Finsternis'};
const ST={dmg:1,aspd:1,crit:0,move:1};
const own={};let xp=0,lvl=0,rerolls=3,picks=0;const MAXSLOT=4,MAXST=5;
const heroEl=()=>{const p=HERO_EL[curModel];return p==='stab'?'blitz':p;};
const faQ=id=>STORY&&STORY.fa&&STORY.fa[id]||null;
const el5=el=>!!(STORY&&STORY.fa&&Object.keys(STORY.fa).some(k=>AB[k]&&AB[k].el===el&&STORY.fa[k].st>=5));
// Sondereffekt 2★ je Element: Ultimate laden / heilen / verlangsamen
function fa2(id){const a=AB[id],hp=hero.obj.position;if(['blitz','feuer','wind'].includes(a.el))hero.ult=Math.min(100,hero.ult+3);else if(['wasser','licht','schatten'].includes(a.el))inRange(hp,8).forEach(e=>e.markT=Math.max(e.markT||0,2.5));else inRange(hp,4).forEach(e=>slow(e,.25,1.5));}
function abMul(id){const a=AB[id],L=own[id]||1;let m=(1+.28*(L-1))*ST.dmg;if(STORY&&STORY.fa[id])m*=STORY.fa[id].mul??1;if(el5(a.el))m*=1.10;
  if(CS()){const c=CS();m*=1+(c.elem[a.el]||0);if(c.wMatch&&a.el===heroEl())m*=1.10;if((SIG[curModel]||[]).includes(id))m*=[1,1,1,1.2,1.35,1.5][c.wRar|0]||1;}if((SIG[curModel]||[]).includes(id))m*=1.3;else if(a.el===heroEl())m*=1.15;
  const pair=Object.keys(AB).filter(k=>AB[k].el===a.el);if(pair.every(k=>(own[k]||0)>=3))m*=1.25+csv('combo');return m;}
const xpNeed=()=>4+lvl*2;
function gainXP(type){if(state!=='play'||window.__noXP)return;xp+=type==='boss'?10:type==='elite'?3:1;if(xp>=xpNeed()){xp-=xpNeed();lvl++;lvPillar();SX('lvup');later(()=>offer(false),650);}}
const levelBeam=mkTex(g=>{
  const glow=g.createLinearGradient(0,0,64,0);
  for(const [x,a] of [[0,0],[.28,.18],[.5,.83],[.72,.18],[1,0]])glow.addColorStop(x,'rgba(255,211,97,'+a+')');
  g.fillStyle=glow;g.fillRect(0,0,64,64);
  const mask=g.createLinearGradient(0,0,0,64);
  mask.addColorStop(0,'transparent');mask.addColorStop(1,'white');
  g.globalCompositeOperation='destination-in';g.fillStyle=mask;g.fillRect(0,0,64,64);
});
function lvPillar(){
  if(!hero.obj)return;
  const o=hero.obj.position;
  dmgNum(o.clone().setY(2.8),'LEVEL '+(lvl+1)+'!','gd');
  if(reduced.matches)return;
  bill(levelBeam,o,{w:3.4,h:8,bot:true,y0:.05,g0:.7,g1:1.2,add:true,op:.72,life:.46});
  ring(o,3.8,0xffd24a);
  emit(o.clone().setY(.35),{n:24,col:[0xffcd48,0xfff6cb],tex:TEX.star,spd:6,life:.88,size:.24,end:.03,lift:2.2,drag:.7});
  const lb=$('.lvb');if(lb){lb.animate([{transform:'scale(1)'},{transform:'scale(1.45)',boxShadow:'0 0 0 3px #fff,0 0 24px #ffd24a'},{transform:'scale(1)'}],{duration:600,easing:'cubic-bezier(.2,1.6,.4,1)'});}}
// ---- Auswahl ----
function offerPool(start){const sig=SIG[curModel]||[];const ids=Object.keys(AB).filter(k=>!STORY||!Object.keys(STORY.fa).length||STORY.fa[k]);const pool=[];const slots=Object.keys(own).length;
  for(const id of ids){if(own[id]){if(own[id]<MAXST&&!start)pool.push({t:'ab',id,w:sig.includes(id)?2:1.4});}else if(slots<MAXSLOT)pool.push({t:'ab',id,w:sig.includes(id)?(start?20:4):AB[id].el===heroEl()?1.6:1});}
  if(!start)STATS.forEach(s=>pool.push({t:'st',s,w:slots>=MAXSLOT?1.2:.35}));return pool;}
function pick3(pool){const out=[];const p=pool.slice();while(out.length<3&&p.length){let tw=p.reduce((a,b)=>a+b.w,0),r=Math.random()*tw,i=0;for(;i<p.length;i++){r-=p[i].w;if(r<=0)break;}out.push(p.splice(Math.min(i,p.length-1),1)[0]);}return out;}
let pendLv=0,activeOffer=[];function offer(start){
  const finalWave=WB?.trial?WB.wi>=WB.waves.length&&!WB.pend:!WB&&wave===WAVES.length&&!spawnQ.length;
  if(WB?.fin||WB?.over||state==='win'||state==='lose'||(!start&&finalWave&&!enemies.some(e=>e.hp>0)))return;
  if(!Object.keys(own).length)start=true;if(state==='choose'||state==='build'){pendLv++;return;}if(state!=='play')return;state='choose';const ov=$('#lvup');const pool=offerPool(start),cards=pick3(pool);activeOffer=cards;
  // In 1-3 zwei zusammengehörige Karten für einen Probekampf anbieten.
  const lesson=firstChapter()&&CUR.l===2&&STORY.lesson;
  if(lesson){
    const target=lesson.find(k=>!own[k]);
    const card=pool.find(c=>c.id===target&&target);
    if(card){
      cards.splice(0,3,card,...cards.filter(c=>c!==card).slice(0,2));
    }
  }
  // In 1-1 die eigene Signatur sicher anbieten, ohne eine Fähigkeit freizuschalten.
  if(start&&firstChapter()&&CUR.l===0){
    const signature=pool.find(c=>SIG[curModel]?.includes(c.id));
    if(signature){
      const i=cards.indexOf(signature);
      if(i>=0)cards.splice(i,1);
      cards.unshift(signature);cards.length=Math.min(3,cards.length);
    }
  }
  // GDD 5. Auch ohne gezogenen Partner ist eine Reaktion in dieser Runde möglich.
  const missingPair=!Object.keys(own).some(id=>comboBadge(AB[id].el));
  // Reserve the final slot for a partner even after repeated manual skips.
  if(missingPair&&Object.keys(own).length===MAXSLOT-1){
    for(let i=cards.length-1;i>=0;i--){
      const c=cards[i];
      if(c.t==='ab'&&!own[c.id]&&!comboBadge(AB[c.id].el))cards.splice(i,1);
    }
  }
  if(missingPair&&!cards.some(c=>c.t==='ab'&&comboBadge(AB[c.id].el))){
    const partner=pool.find(c=>c.t==='ab'&&comboBadge(AB[c.id].el));
    const loan=Object.keys(AB).find(id=>pairFor(heroEl(),AB[id].el)&&!own[id]);
    if(partner||loan){
      const option=partner||{t:'ab',id:loan,loan:true};
      if(cards.length<3)cards.push(option);else cards[2]=option;
    }
  }
  $('#lvT').textContent=start?'Wähle deine erste Fähigkeit':'Stufenaufstieg! Fähigkeit wählen';
  const sig=SIG[curModel]||[];
  const stars=L=>'<span class="stars">'+[0,1,2,3,4].map(j=>j<L?'<b>★</b>':j===L?'<i>★</i>':'★').join('')+'</span>';
  const pair=id=>Object.keys(AB).find(k=>k!==id&&AB[k].el===AB[id].el);
  $('#lvOwn').innerHTML=[0,1,2,3].map(j=>{const id=Object.keys(own)[j];if(!id)return '<span class="o e"></span>';const a=AB[id];return `<span class="o" style="--c:#${ELC[a.el].toString(16).padStart(6,'0')}"><img src="${skillArt[id]||GameIcons.source(elements[AB[id].el])}" alt=""><b>${own[id]}</b></span>`;}).join('')+'<span class="sep"></span>'+`<span class="o" style="--c:#9fc4b8">\ud83d\udcaa<b>${picks}</b></span>`;
  $('#lvC').innerHTML=cards.map((c,i)=>{if(c.t==='st')return `<button class="lc st" data-i="${i}" style="--d:${i*.09}s"><span class="pen"><span class="rib">${c.s.n}</span><span class="ic">${statIcon(c.s)}</span><span class="q">Grundwert</span><span class="tx">${c.s.d}</span></span></button>`;
    const a=AB[c.id],L=own[c.id]||0,col='#'+ELC[a.el].toString(16).padStart(6,'0');const tag=sig.includes(c.id)?'<i class="sg">Signatur +30 %</i>':a.el===heroEl()?'<i class="sg el">Element +15 %</i>':'';
    const Q=STORY&&STORY.fa[c.id],QN=Q?' · '+['Selten','Episch','Mythisch'][Q.q]+(Q.st?' '+'★'.repeat(Q.st):''):'';const qc=col;const pr=pair(c.id),pO=own[pr]||0;
    const txt=c.loan?'Nur diese Runde · '+a.d:lesson&&lesson.includes(c.id)&&!L?'Probe auf Stufe 3 · '+COMBO[a.el]:L?(c.id==='kette'?'+1 Ziel · ':c.id==='hagel'?'+1 Brocken · ':c.id==='schwarm'?'+1 Fledermaus · ':'')+'+28 % Schaden':a.d;
    return `<button class="lc" data-i="${i}" style="--c:${col};--qc:${qc};--d:${i*.09}s">${L?'':'<em>NEU</em>'}<span class="pen"><span class="rib">${a.n}</span><span class="ic"><img src="${skillArt[c.id]||GameIcons.source(elements[a.el])}" alt=""></span>${stars(L)}<span class="tx">${txt}</span><span class="el">${ELN[a.el]}</span>${tag}</span>${comboBadge(a.el)||(pr?`<span class="bind ${pO?'on':''}"><b>\ud83d\udd17 Bindung</b>${AB[pr].ic} ${AB[pr].n}${pO?' (Stufe '+pO+')':''}: beide auf Stufe 3 → +25 %</span>`:'')}</button>`;}).join('');
  $('#lvR').textContent='\ud83c\udfb2 Neu würfeln ('+rerolls+')';$('#lvR').disabled=rerolls<=0||start;$('#lvR').style.opacity=rerolls<=0||start?.4:1;
  let picked=false;$('#lvC').querySelectorAll('.lc').forEach(b=>b.onclick=()=>{if(picked)return;picked=true;const c=cards[+b.dataset.i];b.classList.add('pick');$('#lvC').querySelectorAll('.lc').forEach(x=>{if(x!==b)x.classList.add('gone');});if(window.__noAnim)choose(c);else setTimeout(()=>choose(c),330);});
  $('#lvR').onclick=()=>{if(rerolls<=0)return;rerolls--;state='play';offer(start);};
  ov.style.display='flex';
  if(autoF){$('#lvT').textContent='\ud83e\udd16 Auto wählt …';const partner=cards.findIndex(c=>c.t==='ab'&&comboBadge(AB[c.id].el));const best=!chains&&partner>=0?partner:lesson&&lesson.includes(cards[0]?.id)&&!own[cards[0].id]?0:autoScore(cards),button=$('#lvC').querySelectorAll('.lc')[best];setTimeout(()=>{if(picked||state!=='choose'||!button?.isConnected)return;button.click();},window.__noAnim?0:1100);}}
// Bewertung für die Auto-Wahl: Signatur > Element des Helden > Kombi fertig machen > Rest; Grundwerte nur wenn nichts Besseres
function autoScore(cards){const sig=SIG[curModel]||[];let bi=0,bs=-1;cards.forEach((c,i)=>{let s;
  if(c.t==='st'){s=Object.keys(own).length>=MAXSLOT?2.5:.8;if(c.s.k==='dmg')s+=.6;if(c.s.k==='hp'&&hero.hp<hero.max*.45)s+=2;}
  else{const a=AB[c.id],L=own[c.id]||0;s=3;if(sig.includes(c.id))s+=6;else if(a.el===heroEl())s+=3.5;
    const pr=Object.keys(AB).find(k=>k!==c.id&&AB[k].el===a.el);if(L)s+=2+(own[pr]&&L<3?2.5:0);else if(own[pr])s+=2;
    const Q=STORY&&STORY.fa[c.id];if(Q)s+=Q.q*1.2+(Q.st||0)*.3;}
  if(s>bs){bs=s;bi=i;}});return bi;}
function choose(c){
  if(state!=='choose'||!activeOffer.includes(c))return;
  // Erst die angenommene erste Fähigkeit startet den zeitbegrenzten Bosskampf.
  if(WB&&!WB.trial&&!WB.started){
    if(WB.onStart?.()===false){wbFinish(true);return;}
    WB.started=true;

  }
  SX('pick');$('#lvup').style.display='none';picks++;
  if(c.t==='st'){const k=c.s.k;if(k==='hp'){hero.max+=25;hero.hp=Math.min(hero.max,hero.hp+25);}else if(k==='crit')ST.crit+=.06;else if(k==='move')ST.move+=MOVE_PERCENT/100;else ST[k]+=.12;}
  else{const was=own[c.id]||0;own[c.id]=was+1;{const Q=faQ(c.id);if(!was&&Q&&Q.q>=2&&MAXST>1)own[c.id]=2;}const a=AB[c.id];
    const trial=firstChapter()&&CUR.l===2&&STORY.lesson?.includes(c.id)&&!was;
    if(trial)own[c.id]=3;
    abT[c.id]=.4;
    const pair=Object.keys(AB).filter(k=>AB[k].el===a.el);if(own[c.id]===3&&pair.every(k=>(own[k]||0)>=3)){
      SX('wave');skillMark(c.id,hero.obj.position,2.4,.95,1.3);
      later(()=>!WB?.steps&&toast('\u2728 Kombi: '+COMBO[a.el]+' · beide '+ELN[a.el]+'-Fähigkeiten +25 %',2400),1400);}}

  drawSlots();state='play';if(pendLv>0){pendLv--;later(()=>offer(false),400);}}
function comboOn(){const els=new Set(Object.keys(own).map(k=>AB[k].el));return [...els].filter(el=>Object.keys(AB).filter(k=>AB[k].el===el).every(k=>(own[k]||0)>=3));}
function drawSlots(){
  const pairs=comboOn(),ids=Object.keys(own);
  const color=el=>'#'+ELC[el].toString(16).padStart(6,'0');
  const slot=id=>`<span class="slot" style="--c:${color(AB[id].el)}" title="${AB[id].n}">
    <img src="${skillArt[id]||GameIcons.source(elements[AB[id].el])}" alt="${AB[id].n}"><i>${'★'.repeat(own[id])}</i></span>`;
  const linked=pairs.map(el=>`<span class="cmb" style="--c:${color(el)}" title="${COMBO[el]} · beide Fähigkeiten +25 %">
    <b>${COMBO[el]}</b><span class="duoIcons">${ids.filter(id=>AB[id].el===el).map(slot).join('')}</span>
    <strong>+25 %</strong></span>`);
  const singles=ids.filter(id=>!pairs.includes(AB[id].el));
  $('#slots').innerHTML=linked.join('')+singles.map(slot).join('');
}
function resetAbil(){for(const k in own)delete own[k];for(const k in abT)delete abT[k];xp=0;lvl=0;rerolls=3;picks=0;pendLv=0;$('#lvup').style.display='none';Object.assign(ST,{dmg:1,aspd:1,crit:0,move:1});hero.max=100;hero.hp=100;clearBlades();projs.splice(0).forEach(p=>scene.remove(p.o));drawSlots();}
// ---- Hilfen ----
const live=()=>enemies.filter(e=>e.hp>0&&!e.under);
function inRange(p,R){return live().filter(e=>Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z)<R+e.r);}
function strongest(p,R){let b=null;for(const e of inRange(p,R))if(!b||e.hp>b.hp)b=e;return b;}
function densest(p,R){let b=null,bn=-1;const L=inRange(p,R);for(const e of L){const n=L.filter(o=>o.g.position.distanceTo(e.g.position)<2.6).length;if(n>bn){bn=n;b=e;}}return b;}
function healHero(v){if(hero.dead>0||v<=0)return;const before=hero.hp;hero.hp=Math.min(hero.max,hero.hp+v);const got=Math.round(hero.hp-before);if(got>=1&&Math.random()<.5)dmgNum(hero.obj.position,'+'+got,'hl');}
function epos(e,y=.6){return e.g.position.clone().setY(y*(e.s0||1));}
const abT={};const projs=[];
// Geschoss mit Zielsuche
function shoot(from,t,o){const g=new THREE.Group();const s=spr(o.add!==false,o.tex);s.material.color.set(o.col);s.scale.setScalar(o.size||.6);if(o.asp)s.scale.y=(o.size||.6)/o.asp;g.add(s);const h=spr(true);h.material.color.set(o.glow||o.col);h.scale.setScalar((o.size||.6)*(o.asp?.7:1.8));h.material.opacity=o.asp?.35:.5;g.add(h);g.position.copy(from);scene.add(g);
  if(o.skill){
    const id=o.skill;
    h.material.opacity=.24;
    if(id!=='schwarm'&&!reduced.matches){
      h.material.map=wakeTexture(id);h.center.set(.98,.5);
      h.material.blending=THREE.NormalBlending;h.material.needsUpdate=true;
    }
    // Nur der erste echte Treffer erhält eine Spur, auch bei durchdringenden Geschossen.
    if(id!=='spatz'){
      const hit=o.onHit;
      o.onHit=(e,p)=>{
        skillMark(id,e.g.position,id==='flut'?1.65:id==='schwarm'?.78:1.16,.52,id==='pfeil'?3:-.7);
        o.onHit=hit;
        hit(e,p);
      };
    }
  }
  projs.push({o:g,s,h,t,sp:o.sp||14,o2:o,age:0,last:t?epos(t):from.clone(),hit:new Set(),dir:o.dir||null});}
function projUpdate(dt){for(let i=projs.length-1;i>=0;i--){const p=projs[i],o=p.o2;p.age+=dt;let done=false;
  if(o.dir){
    const pos=p.o.position,travel=p.sp*dt;
    pos.addScaledVector(o.dir,travel);
    for(const e of live()){
      if(p.hit.has(e))continue;
      const dx=e.g.position.x-pos.x,dz=e.g.position.z-pos.z;
      const along=dx*o.dir.x+dz*o.dir.z;
      const hit=o.width?along<=e.r&&along>=-travel-e.r&&Math.abs(dx*o.dir.z-dz*o.dir.x)<o.width+e.r
        :Math.hypot(dx,dz)<e.r+.5;
      if(hit){p.hit.add(e);o.onHit(e,pos.clone());}
    }
    if(p.age>o.life)done=true;}
  else{if(p.t&&p.t.hp>0)p.last.copy(epos(p.t));const d=p.last.clone().sub(p.o.position);const L=d.length();if(L<.45||p.age>2.5){if(p.t&&p.t.hp>0)o.onHit(p.t,p.o.position.clone());else if(o.onMiss)o.onMiss(p.last);done=true;}else p.o.position.addScaledVector(d.multiplyScalar(1/L),Math.min(L,p.sp*dt));}
  if(o.spin)p.s.material.rotation+=dt*o.spin;if(o.face!=null){const d=o.dir?o.dir.clone():p.last.clone().sub(p.o.position);if(d.lengthSq()>1e-6)p.s.material.rotation=Math.atan2(-d.z,d.x)+o.face;}
  if(o.skill&&p.h.center.x!==.5){
    p.h.material.rotation=p.s.material.rotation-o.face;
    p.h.scale.set(Math.min(p.age*p.sp,3.3),o.skill==='flut'?3.95:1.05,1);
    p.h.material.opacity=reduced.matches?0:teles.length?.32:.86;
  }
  if(o.trail&&!o.skill&&Math.random()<.8)emit(p.o.position,{n:1,col:o.trail,spd:.4,life:.25,size:(o.size||.6)*.6,end:.1,tex:o.ttex,add:o.tadd!==false});
  if(done){[p.s,p.h].forEach(x=>{p.o.remove(x);ppool.push(x);});scene.remove(p.o);projs.splice(i,1);}}}
// Status
function slow(e,f,t){e.slowF=Math.max(e.slowF||0,f);e.slowT=Math.max(e.slowT||0,t);}
function stun(e,t){if(e.type==='boss')t*=.4;e.stunT=Math.max(e.stunT||0,t);}
function burn(e,dps,t,origin='hero'){if(dps>(e.burnD||0)||!e.burnOrigin)e.burnOrigin=origin;e.burnD=Math.max(e.burnD||0,dps);e.burnT=Math.max(e.burnT||0,t);}
function statusUpdate(e,dt){if(e.slowT>0){e.slowT-=dt;if(e.slowT<=0)e.slowF=0;}if(e.stunT>0){e.stunT-=dt;if(Math.random()<dt*6)emit(epos(e,1.4),{n:1,col:0xfff27a,spd:1,life:.4,size:.25,end:.2,tex:TEX.star});}
  if(e.markT>0){e.markT-=dt;if(Math.random()<dt*5)emit(epos(e,1.5),{n:1,col:0xffe9a0,spd:.3,life:.5,size:.4,end:.2,tex:TEX.star});}
  if(e.burnT>0){e.burnT-=dt;e.burnAcc=(e.burnAcc||0)+dt;if(Math.random()<dt*10)emit(epos(e,.7),{n:1,col:0xffffff,spd:.4,life:.35,size:.35,end:.2,grav:-2,tex:TEX.flame,add:false,op:.9});if(e.burnAcc>=.5){e.burnAcc=0;dmgEnemy(e,e.burnD*.5,{noCrit:1,dot:1,element:'feuer',secondary:tdStory()&&e.burnOrigin==='reaction',tower:tdStory()&&e.burnOrigin==='tower'});}if(tdStory()&&e.burnT<=0){e.burnD=0;e.burnAcc=0;e.burnOrigin=null;}}
  if(e.slowT>0&&Math.random()<dt*4)emit(epos(e,.5),{n:1,col:0xdaf4ff,spd:.3,life:.5,size:.3,end:.3,tex:TEX.flake});}
function eSpeed(e){return e.stunT>0?0:(1-(e.slowF||0));}
// Klingen
const zones=[];
function zone(p,o){const z=Object.assign({p:p.clone().setY(0),t:0,tk:0},o);if(o.tex){const mt=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:o.tex,transparent:true,depthWrite:false,fog:false,opacity:0,side:THREE.DoubleSide}));mt.rotation.x=-Math.PI/2;mt.renderOrder=3;mt.position.set(z.p.x,.08,z.p.z);scene.add(mt);z.m=mt;}zones.push(z);return z;}
function zonesUpdate(dt){for(let i=zones.length-1;i>=0;i--){const z=zones[i];z.t+=dt;z.tk-=dt;
  if(z.m){z.m.material.opacity=(teles.length?.48:1)*Math.max(0,Math.min(1,z.t*5,(z.T-z.t)*2.5))*(z.op||.95);z.m.rotation.z+=dt*(z.spin||0);const g=z.R*2.3*(1+Math.sin(z.t*7)*.03);z.m.scale.set(g,g,1);}
  if(z.frame)z.frame(z,dt);if(z.tick&&z.tk<=0){z.tk=z.every||.5;for(const e of inRange(z.p,z.R))z.tick(e);}
  if(z.t>=z.T){if(z.m)releaseMesh(z.m);zones.splice(i,1);}}}
function clearZones(){zones.splice(0).forEach(z=>z.m&&releaseMesh(z.m));}
let klC=null;
let blades=[];function clearBlades(){blades.forEach(recycleSprite);blades=[];}
// ---- Ausführen ----
// Transparente Elementspuren liegen auf dem Boden unter den Figuren.
// Ein Motiv pro Element, die goldenen Spitzen kennzeichnen die aktive Verbindung.
const skillTextures=new Map();
function skillTexture(key,paint){
  if(skillTextures.has(key))return skillTextures.get(key);
  const c=document.createElement('canvas');c.width=c.height=192;
  const ctx=c.getContext('2d');ctx.translate(96,96);
  paint(ctx);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  skillTextures.set(key,tex);return tex;
}
const glyphs={
  blitz:[5,'M-8 -24 L6 -52 L-4 -51 L15 -85 L6 -59 L16 -60 Z'],
  feuer:[7,'M-21 -48 Q-16 -75 9 -84 Q-1 -73 4 -61 Q9 -70 19 -68 Q5 -46 -21 -48 Z'],
  wasser:[3,'M-63 -15 Q-48 -96 42 -69 Q6 -73 4 -53 Q6 -43 16 -48 Q10 -35 -3 -42 Q-17 -53 -2 -63 Q-44 -57 -63 -15 Z'],
  eis:[6,'M0 -12 V-84 M-14 -65 L0 -53 L14 -65 M-10 -47 L0 -38 L10 -47'],
  erde:[5,'M0 -16 L-12 -37 L3 -54 L-6 -86 M3 -54 L25 -58 L32 -68'],
  wind:[4,'M-51 -31 Q-17 -102 59 -51 Q0 -78 -12 -42 Q-10 -60 -51 -31 Z'],
  licht:[8,'M0 -25 L6 -51 L0 -84 L-6 -51 Z'],
  schatten:[4,'M-37 -45 Q-3 -94 43 -56 Q5 -73 3 -39 L-4 -56 Q-19 -58 -37 -45 Z']
};
function glyphTexture(el,linked){
  return skillTexture(el+(linked?'+':''),g=>{
    const [n,d]=glyphs[el],path=new Path2D(d);
    const color='#'+ELC[el].toString(16).padStart(6,'0');
    const ink=g.createRadialGradient(0,0,21,0,0,85);
    ink.addColorStop(0,'#ffffff');ink.addColorStop(.59,color);ink.addColorStop(1,'#fff6bb');
    g.lineJoin='round';g.lineCap='round';
    for(let i=0;i<n;i++){
      g.lineWidth=7;g.strokeStyle=el==='erde'?'#57321e':'#101834bb';g.stroke(path);
      g.fillStyle=ink;g.fill(path);
      g.lineWidth=el==='eis'?4:2.5;g.strokeStyle=el==='erde'?'#ffcd76':'#fffce7';g.stroke(path);
      if(linked){
        g.beginPath();g.arc(0,0,85,.11,Math.PI*2/n-.11);
        g.strokeStyle='#6b3b13';g.lineWidth=6;g.stroke();
        g.strokeStyle='#ffe787';g.lineWidth=3;g.stroke();
        g.fillStyle='#fff4a8';g.fill(new Path2D('M79 0 L85 -6 L93 0 L85 6 Z'));
      }
      g.rotate(2*Math.PI/n);
    }
  });
}
function skillMark(id,p,r,life=.5,spin=0){
  const el=AB[id].el,linked=comboOn().includes(el);
  const limit=reduced.matches?2:(enemies.length>=16||teles.length)?3:6;
  if(fx.filter(f=>f.glyph).length>=limit)return;
  const mat=new THREE.MeshBasicMaterial({map:glyphTexture(el,linked),transparent:true,depthWrite:false,fog:false});
  const o=new THREE.Mesh(new THREE.PlaneGeometry(2*r,2*r),mat);
  o.rotation.x=-Math.PI/2;o.position.set(p.x,.095,p.z);o.renderOrder=2;
  scene.add(o);fx.push({glyph:el,linked,o,t:life,T:life,spin});
}
function moveGlyph(f,k,dt){
  const quiet=reduced.matches;
  const size=quiet?1:1-.42*Math.pow(1-Math.min(1,k*3),3);
  f.o.scale.setScalar(size);
  if(!quiet)f.o.rotation.z+=dt*f.spin*(1-k);
  f.o.material.opacity=Math.min(1,(1-k)*1.9)*(teles.length?.36:quiet?.55:.94);
}
// Die vorhandene Leuchtfläche des Geschosses zeichnet die Flugspur ohne zusätzliches Objekt.
function wakeTexture(id){
  return skillTexture('wake-'+id,g=>{
    const grad=g.createLinearGradient(-96,0,92,0);
    grad.addColorStop(0,'#ffffff00');grad.addColorStop(.8,'#fff');grad.addColorStop(1,'#ffffff80');
    g.strokeStyle=grad;g.lineCap='round';
    for(const side of [-1,1]){
      g.beginPath();g.moveTo(-92,side*53);
      if(id==='flut')g.quadraticCurveTo(55,side*81,88,side*43);
      else if(id==='strahl')g.bezierCurveTo(-15,side*-93,24,side*76,91,0);
      else if(id==='spatz'){g.lineTo(-14,side*15);g.lineTo(-32,side*49);g.lineTo(91,0);}
      else g.quadraticCurveTo(-10,side*9,91,0);
      g.lineWidth=id==='flut'?10:13;g.stroke();
    }
  });
}
function cast(id){const hp=hero.obj.position,a=AB[id],L=own[id],m=abMul(id),col=ELC[a.el],from=handPos();const near=nearest(hp,8.5);
  const strike=(target,damage,options)=>dmgEnemy(target,damage,{...options,element:a.el});
  switch(id){
  case 'kette':{if(!near)return false;let prev=from,cur=near;const hit=new Set();const n=3+L;for(let i=0;i<n&&cur;i++){const c=cur,pv=prev;hit.add(c);later(()=>{const p=epos(c);zap(pv,p,col);
        if(i===0||i===n-1)skillMark(id,p,1.28);
        emit(p,{n:3,col:[col,0xffffff],tex:TEX.star,spd:4,life:.27,size:.28,end:.04});if(c.hp>0)strike(c,14*m);bill(FXT.kimp,p,{w:1.4,life:.2,g0:.5,g1:1.15,rot:rnd(0,6.3),add:true});},i*80);prev=epos(cur);
      let nx=null,bd=4.5;for(const e of live()){if(hit.has(e))continue;const d=e.g.position.distanceTo(cur.g.position);if(d<bd){bd=d;nx=e;}}cur=nx;}return true;}
  case 'spatz':{const t=strongest(hp,9);if(!t)return false;shoot(from,t,{skill:id,col:0xffffff,glow:col,size:2.1,tex:FXT.bird,add:false,sp:12,trail:col,face:0,onHit:(e,p)=>{strike(e,34*m,{heavy:1});stun(e,.7+.1*L);zap(p.clone().setY(6),p,col);bill(FXT.kimp,p,{w:2.6,life:.4,g0:.4,g1:1.2,add:true});skillMark(id,p,1.8,.56,-1);kick(.12);}});return true;}
  case 'meteor':{const t=densest(hp,10);if(!t)return false;const q=t.g.position.clone();const R=2+.15*L;
      const mk=new THREE.Mesh(new THREE.RingGeometry(R*.89,R,32),new THREE.MeshBasicMaterial({color:0xffc442,transparent:true,opacity:.72,depthWrite:false}));mk.rotation.x=-Math.PI/2;mk.position.set(q.x,.05,q.z);scene.add(mk);
      const rock=spr(false,FXT.meteor);rock.material.color.set(0xffffff);rock.scale.setScalar(3.4);rock.position.set(q.x+3,10,q.z-3);scene.add(rock);
      for(let j=1;j<=6;j++)later(()=>emit(rock.position.clone(),{n:2,col:[0xff8030,0xffdb54],tex:TEX.flame,life:.3,spd:1.6,size:.65,end:.1,lift:2}),j*70);
      fallers.push({marker:mk,s:rock,from:rock.position.clone(),to:new THREE.Vector3(q.x,.3,q.z),t:0,T:.55,done:()=>{releaseMesh(mk);skillMark(id,q,R,.78,1.6);bill(FXT.ring,q,{w:R*1.9,op:.72,life:.42,g0:.5,g1:1.1,y0:-.5,bot:1});emit(q.clone().setY(.4),{n:16,col:[0xffd23a,0xff6a1a,0xffffff],spd:7,life:.5,size:.45,end:.1,grav:6});emit(q.clone().setY(.3),{n:4,col:0x5a4030,spd:3,life:.8,size:1,end:2,add:false,op:.5,lift:.2});kick(.19);
        for(const e of inRange(q,R)){strike(e,30*m,{from:q,kb:3,heavy:1});burn(e,8*m,3);}}});return true;}
  case 'ring':{const t=densest(hp,9);if(!t)return false;const q=t.g.position.clone().setY(0);const R=2.4+.1*L;
      skillMark(id,q,R,.82,-1);bill(FXT.ring,q,{w:R*1.85,op:.54,life:.4,g0:.35,g1:1.05,y0:-.6,bot:1});kick(.12);
      for(let k=0;k<14;k++){const an=k/14*Math.PI*2;emit(q.clone().add(new THREE.Vector3(Math.cos(an)*.4,.3,Math.sin(an)*.4)),{n:1,col:0xffffff,tex:TEX.flame,add:false,op:.95,dir:new THREE.Vector3(Math.cos(an),0,Math.sin(an)),cone:.05,spd:R*2.2,life:.42,size:.8,end:.6,drag:1.5});}
      for(const e of inRange(q,R)){strike(e,22*m,{from:q,kb:1.5});burn(e,6*m,3);}
      zone(q,{T:3+.3*L,R,tex:FXT.ring,op:.57,spin:.5,every:.5,tick:e=>{strike(e,7*m,{dot:1});burn(e,4*m,2);},frame:(z,dt)=>{if(Math.random()<dt*34){const an=Math.random()*6.283,r=z.R*(.75+Math.random()*.2);emit(new THREE.Vector3(z.p.x+Math.cos(an)*r,.2,z.p.z+Math.sin(an)*r),{n:1,col:0xffffff,tex:TEX.flame,add:false,op:.95,spd:.5,life:.6,size:.95,end:.45,lift:2.4});}}});return true;}
  case 'flut':
  case 'strahl':{
    if(!near)return false;
    const wave=id==='flut',origin=hp.clone().setY(.85);
    const dir=near.g.position.clone().sub(origin).setY(0);
    if(dir.lengthSq()<.0001)dir.set(0,0,-1);
    dir.normalize();
    // Ein Treffer je Gegner. Der Strahl durchdringt die Reihe, die Welle schiebt sie zurück.
    shoot(origin,null,{skill:id,dir,life:wave?.95:.55,sp:wave?10:19,
      width:wave?1.55:.36,tex:FXT[id],size:wave?3.65:3,asp:wave?1.25:1.55,
      col:0xffffff,glow:0x58eaff,add:false,face:wave?-Math.PI/2:0,
      onHit:(e,p)=>{
        strike(e,(wave?19:31)*m,wave?{from:origin,kb:8}:{});
        if(wave)slow(e,.45,1.8);
        emit(epos(e),{n:6,col:[0xffffff,0x66eeff],life:.34,size:.28,end:.05,spd:3,grav:5});
      }});
    return true;}
  case 'nova':{const t=densest(hp,9);if(!t)return false;const q=t.g.position.clone().setY(0);const R=2.8+.15*L;skillMark(id,q,R,1.25);bill(FXT.nova,q,{w:R*1.65,op:.68,life:.38,g0:.3,g1:1.05,y0:-.7,bot:1});kick(.1);
      for(let k=0;k<16;k++){const an=k/16*Math.PI*2;emit(q.clone().setY(.4),{n:1,col:[0xffffff,0x9fe8ff],tex:TEX.flake,dir:new THREE.Vector3(Math.cos(an),0,Math.sin(an)),cone:.05,spd:R*2.4,life:.45,size:.5,end:.4,drag:1.5,rot:an});}
      for(const e of inRange(q,R)){strike(e,12*m);slow(e,.5,2.5);if(L>=3)stun(e,1);}
      zone(q,{T:2.5+.2*L,R,tex:FXT.nova,op:.45,spin:-.2,every:.5,tick:e=>slow(e,.5,.8),frame:(z,dt)=>{if(Math.random()<dt*14)emit(new THREE.Vector3(z.p.x+rnd(-z.R,z.R)*.7,.15,z.p.z+rnd(-z.R,z.R)*.7),{n:1,col:[0xffffff,0x9fe8ff],tex:TEX.flake,spd:.3,life:.8,size:.35,end:.1,lift:1});}});return true;}
  case 'zapfen':{if(!near)return false;shoot(from,near,{skill:id,col:0xffffff,glow:0x9fe8ff,size:2.45,asp:1.65,tex:FXT.zapfen,add:false,sp:16,face:0,trail:0xdaf4ff,ttex:TEX.flake,onHit:(e,p)=>{strike(e,26*m,{from:hp,kb:1.5});slow(e,.55,2+.2*L);emit(p,{n:8,col:[0xffffff,0x9fe8ff],tex:TEX.flake,spd:4,life:.4,size:.35,end:.2});}});return true;}
  case 'hagel':{const ts=inRange(hp,9).sort(()=>Math.random()-.5).slice(0,4+L);if(!ts.length)return false;
      ts.forEach((e,i)=>later(()=>{if(e.hp<=0)return;const q=e.g.position.clone();const r=spr(false,FXT.rock);r.material.color.set(0xffffff);r.scale.setScalar(1.35);r.position.set(q.x+.8,8,q.z-.8);scene.add(r);
        fallers.push({s:r,from:r.position.clone(),to:q.clone().setY(.3),t:0,T:.35,spin:6,done:()=>{emit(q.clone().setY(.3),{n:7,col:[0xc9a77a,0x8a6a45],tex:TEX.rock,spd:3.5,life:.5,size:.3,end:.6,grav:9,add:false,op:1});skillMark(id,q,1.1,.64);for(const o of inRange(q,1.1))strike(o,20*m,{from:q,kb:1.5});kick(.06);}});},i*90));return true;}
  case 'stoss':{if(!near)return false;const dir=near.g.position.clone().sub(hp).setY(0).normalize();const hit=new Set();
      for(let s=0;s<7;s++)later(()=>{const c=hp.clone().addScaledVector(dir,1.2+s*1.05);const sp=new THREE.Mesh(new THREE.ConeGeometry(.45,1.3,5),toon(0x9a8060));sp.position.set(c.x,-.6,c.z);sp.rotation.set(rnd(-.2,.2),rnd(0,6),rnd(-.2,.2));scene.add(sp);
        risers.push({o:sp,t:0});if(s%2===0)skillMark(id,c,1.18,.76);bill(FXT.spike,c,{w:1.9,life:.6,g0:.5,g1:1,y0:.2,y1:.95});emit(c.clone().setY(.2),{n:3,col:0xc9a77a,spd:2.5,life:.5,size:.6,end:1.6,add:false,op:.6,lift:.4});
        for(const e of inRange(c,1.1)){if(hit.has(e))continue;hit.add(e);strike(e,28*m,{heavy:1});stun(e,.8+.1*L);}kick(.05);},s*60);return true;}
  case 'pfeil':{const t=strongest(hp,10)||near;if(!t)return false;const dir=t.g.position.clone().sub(hp).setY(0).normalize();
      shoot(from.clone().setY(.9),null,{skill:id,dir,life:.75,col:0xffffff,glow:0x9fffd8,size:2.65,asp:1.6,tex:FXT.pfeil,add:false,sp:20,face:0,trail:0xbfffe8,onHit:(e,p)=>{strike(e,30*m,{from:hp,kb:2});emit(p,{n:6,col:[0xffffff,0x9fffd8],spd:4,life:.3,size:.3,end:.1});}});
      bill(FXT.klinge,from,{w:1.4,life:.3,g0:.4,g1:1.1,spin:9,add:true});return true;}
  case 'sonne':{const t=densest(hp,10);if(!t)return false;const q=t.g.position.clone();const R=2+.15*L;
      skillMark(id,q,R,1.8,.75);bill(FXT.sonne,q,{w:R*1.65,h:6,life:1.4,op:.58,g0:.7,g1:1,y0:-.2,bot:1,add:true,fin:.15});for(let k=0;k<4;k++)later(()=>{for(const e of inRange(q,R)){strike(e,12*m);slow(e,.6,1);}emit(q.clone().setY(.3),{n:10,col:[0xffffff,0xfff2b0,0xffd36a],tex:TEX.star,spd:3,life:.6,size:.4,end:.1,lift:1.5});},300+k*350);return true;}
  case 'lanze':{const t=strongest(hp,9);if(!t)return false;shoot(from,t,{skill:id,col:0xffffff,glow:0xffe9a0,size:3.1,asp:1.8,tex:FXT.lanze,add:false,sp:20,face:0,trail:0xfff2b0,ttex:TEX.star,onHit:(e,p)=>{strike(e,30*m,{heavy:1,from:hp,kb:2});e.markT=4+.5*L;emit(p,{n:10,col:[0xffffff,0xffe9a0],tex:TEX.star,spd:4,life:.5,size:.35,end:.1});}});return true;}
  case 'schwarm':{const ts=inRange(hp,9).sort((a,b)=>a.g.position.distanceTo(hp)-b.g.position.distanceTo(hp)).slice(0,5+L);if(!ts.length)return false;bill(FXT.vortex,ts[0].g.position,{w:2.9,life:.85,op:.66,g0:.4,g1:1.15,y0:.9,spin:-5,add:true});ts.forEach((e,i)=>later(()=>shoot(from.clone().add(new THREE.Vector3(rnd(-.6,.6),rnd(0,.6),rnd(-.6,.6))),e,{skill:id,col:0xffffff,glow:0x8a3dff,size:1.36,tex:FXT.bat,add:false,sp:9+rnd(0,3),trail:0x5a2a8a,ttex:TEX.smoke,tadd:false,onHit:(o,p)=>{const d=14*m;strike(o,d);o.markT=Math.max(o.markT||0,2.5);emit(p,{n:2,col:0xffffff,tex:TEX.smoke,spd:1.5,life:.5,size:.6,end:1.6,add:false,op:.7});}}),i*60));return true;}
  case 'dolch':{if(!near)return false;shoot(from,near,{skill:id,col:0xffffff,glow:0x8a3dff,size:2.4,asp:1.5,tex:FXT.dolch,add:false,sp:22,face:0,trail:0x6a3aa0,ttex:TEX.smoke,tadd:false,onHit:(e,p)=>{const cr=Math.random()<.5;const d=24*m*(cr?2.5:1);strike(e,d,{noCrit:1,heavy:cr,crit:cr});emit(p,{n:7,col:[0xc58cff,0x8a3dff],spd:4,life:.35,size:.25,end:.1});}});return true;}
  }return false;}
const fallers=[],risers=[],pillars=[];let klDisc=null;
function abilUpdate(dt){zonesUpdate(dt);if(hero.dead>0)return;
  for(const id in own){if(id==='klinge')continue;abT[id]=(abT[id]??.5)-dt;if(abT[id]<=0){const ok=cast(id),Q=faQ(id);if(ok)SX(AB[id].el);abT[id]=ok?AB[id].cd*(1-.07*(own[id]-1))/ST.aspd**.5*(Q&&Q.st>=4?.85:1):.3;
    if(ok&&Q){if(Q.st>=2)fa2(id);const ec=[0,.15,.30][Q.q]||0;if(ec&&Math.random()<ec)later(()=>{if(own[id]&&state==='play'&&hero.dead<=0&&cast(id))dmgNum(hero.obj.position.clone().setY(2.6),'ECHO','gd');},280);}}}
  // Wirbelklinge
  if(own.klinge){const n=2+(own.klinge>=3)+(own.klinge>=5);if(blades.length!==n){clearBlades();for(let i=0;i<n;i++){const s=spr(false,TEX.swirl);s.material.color.set(0xbaffd7);s.scale.setScalar(.87);scene.add(s);blades.push(s);}}
    const hp0=hero.obj.position,m=abMul('klinge'),R=1.9;if(!klC)klC=new THREE.Vector3(hp0.x,0,hp0.z-2);{const tg=densest(hp0,9),aim=tg?tg.g.position:new THREE.Vector3(hp0.x,0,hp0.z-2.5);klC.lerp(new THREE.Vector3(aim.x,0,aim.z),1-Math.exp(-dt*2.2));}const hp=klC;if(!klDisc){klDisc=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:FXT.klinge,transparent:true,depthWrite:false,fog:false,opacity:.95,side:THREE.DoubleSide}));klDisc.rotation.x=-Math.PI/2;klDisc.renderOrder=3;scene.add(klDisc);}klDisc.position.set(hp.x,.35,hp.z);klDisc.scale.set(R*2.6,R*2.6,1);klDisc.rotation.z+=dt*(5+n);klDisc.material.opacity=teles.length?.28:.65;
    blades.forEach((s,i)=>{s.material.opacity=reduced.matches?0:.78;const an=T*4.2+i*Math.PI*2/n;s.position.set(hp.x+Math.cos(an)*R,.8,hp.z+Math.sin(an)*R);s.material.rotation=-an*2;
      if(!i&&Math.random()<dt*12)emit(s.position,{n:1,col:0xbfffe8,spd:.2,life:.3,size:.7,end:.1});
      for(const e of live()){if(Math.hypot(e.g.position.x-s.position.x,e.g.position.z-s.position.z)<e.r+.55){e.bladeT=e.bladeT||0;if(T-e.bladeT>.45){e.bladeT=T;if(!fx.some(f=>f.glyph==='wind'))skillMark('klinge',hp,R,.48,4);dmgEnemy(e,9*m,{from:hp,kb:1.2,element:'wind'});}}}});}
  else{if(blades.length)clearBlades();if(klDisc){releaseMesh(klDisc);klDisc=null;}klC=null;}}
// Gemalte Effekt-Sprites aus den Fähigkeitsbildern
const FXT={};['kimp','bird','meteor','ring','flut','strahl','nova','zapfen','rock','spike','klinge','pfeil','sonne','lanze','vortex','dolch','bat'].forEach(k=>{const t=new THREE.TextureLoader().load('./img/fx_'+k+'.webp');t.colorSpace=THREE.SRGBColorSpace;FXT[k]=t;});
const bills=[];
// bill: Bild-Effekt an einer Stelle; w/h Größe, life Dauer, g0→g1 Wachstum, rot Drehung, spin, vel Bewegung, y0→y1 Höhe, bot = unten verankert, follow = folgt einer Position
function bill(tex,p,o){const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,fog:false,blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending});m.rotation=o.rot||0;const s=new THREE.Sprite(m);if(o.bot)s.center.set(.5,0);s.position.set(p.x,o.y0??(p.y||.6),p.z);s.renderOrder=3;scene.add(s);
  const b={s,t:0,T:(o.life||.5)*(o.vel?1:1.3),w:o.w||2,h:o.h||o.w||2,g0:o.g0??.6,g1:o.g1??1,spin:o.spin||0,vel:o.vel||null,y0:o.y0??(p.y||.6),y1:o.y1??(o.y0??(p.y||.6)),fin:o.fin??.12,op:o.op??1,follow:o.follow||null};bills.push(b);billUpd(b,0);return b;}
function billUpd(b,dt){b.t+=dt;const k=Math.min(1,b.t/b.T),e=1-(1-k)*(1-k),g=b.g0+(b.g1-b.g0)*e;b.s.scale.set(b.w*g,b.h*g,1);if(b.spin)b.s.material.rotation+=b.spin*dt;
  if(b.vel)b.s.position.addScaledVector(b.vel,dt);if(b.follow){b.s.position.x=b.follow.x;b.s.position.z=b.follow.z;}b.s.position.y=b.y0+(b.y1-b.y0)*e;
  const fi=Math.min(1,k/b.fin),fo=k>.6?1-(k-.6)/.4:1;b.s.material.opacity=b.op*fi*fo;return k>=1;}
function abilFx(dt){projUpdate(dt);
  for(let i=bills.length-1;i>=0;i--){if(billUpd(bills[i],dt)){const b=bills[i];scene.remove(b.s);b.s.material.dispose();bills.splice(i,1);}}
  for(let i=fallers.length-1;i>=0;i--){
    const f=fallers[i];f.t+=dt;
    const k=Math.min(1,f.t/f.T);
    if(f.element)ultimatePath(f,k);
    else{
      f.s.position.lerpVectors(f.from,f.to,k*k);
      if(f.spin)f.s.material.rotation+=dt*f.spin;
      emit(f.s.position,{n:1,col:0xffb04a,spd:.3,life:.25,size:.6,end:.1});
    }
    if(k>=1){scene.remove(f.s);ppool.push(f.s);fallers.splice(i,1);f.done();}
  }
  for(let i=risers.length-1;i>=0;i--){const r=risers[i];r.t+=dt;r.o.position.y=r.t<.15?-.6+r.t/.15*1.2:r.t<.7?.6:.6-(r.t-.7)*3;if(r.t>1){releaseMesh(r.o);risers.splice(i,1);}}
  for(let i=pillars.length-1;i>=0;i--){const p=pillars[i];p.t+=dt;const k=p.t/p.T;p.o.material.opacity=Math.sin(Math.min(1,k)*Math.PI)*.28;p.o.rotation.y+=dt;if(k>=1){releaseMesh(p.o);pillars.splice(i,1);}}}

/* ---------- Gebäude: Bauphase / Kampfphase, Lager, Minen, Türme, Wall, Kaserne, Totem ---------- */
// Ablauf: Bauphase (Baugold aus Lager + Minen, bauen) → Kampfphase (kein Bauen) → Bauphase …
// Baugold gibt es NICHT für Kills. Das Lager hat Stufen 1–3, jede Stufe schaltet Bauplätze frei.
// Qualitäten: Gewöhnlich / Ungewöhnlich / Episch / Legendär / Mythisch (Element)
const Q={gew:{n:'Gewöhnlich',c:0xb8b8b8},ung:{n:'Ungewöhnlich',c:0x5ccf6c},epi:{n:'Episch',c:0xb46bff},leg:{n:'Legendär',c:0xffa53a},myt:{n:'Mythisch',c:0xff4a4a}};
const TW={
 schuss:{n:'Schussturm',i:'\ud83c\udff9',d:'Starker Einzelschuss',dmg:14,cd:1.0,col:0xfff1c0,q:'gew'},
 bambus:{n:'Bambus-Speerturm',i:'\ud83c\udf8b',d:'Speere durchbohren alle Gegner in einer Linie',dmg:12,cd:1.15,col:0x9be36a,q:'ung',one:1,top:.72},
 kanone:{n:'Kanonenturm',i:'\ud83d\udca3',d:'Explosion: Flächenschaden und Rückstoß',dmg:15,cd:1.7,col:0xc9a0ff,q:'epi',one:1,top:.62},
 jade:{n:'Jade-Wächter',i:'\ud83d\uddff',d:'Augenstrahl, wird auf einem Ziel immer stärker',dmg:3.2,cd:.25,col:0xffc040,q:'leg',one:1,top:.8},
 blitz:{n:'Blitzturm',i:'\u26a1',d:'Kette auf mehrere Gegner',dmg:10,cd:1.3,q:'myt'},
 feuer:{n:'Feuerturm',i:'\ud83d\udd25',d:'Setzt Gegner in Brand',dmg:8,cd:1.2,q:'myt'},
 wasser:{n:'Wasserturm',i:'\ud83d\udca7',d:'Stößt Gegner zurück',dmg:11,cd:1.3,q:'myt'},
 erde:{n:'Erdturm',i:'\ud83e\udea8',d:'Felsbrocken, Flächenschaden',dmg:12,cd:1.8,q:'myt'},
 eis:{n:'Eisturm',i:'\u2744\ufe0f',d:'Verlangsamt Gegner',dmg:8,cd:1.1,q:'myt'},
 wind:{n:'Windturm',i:'\ud83c\udf2a\ufe0f',d:'Schnelle Mehrfachschüsse',dmg:6,cd:.9,q:'myt'},
 licht:{n:'Lichtturm',i:'\u2600\ufe0f',d:'Heilt Lager und Held',dmg:9,cd:1.2,q:'myt'},
 schatten:{n:'Schattenturm',i:'\ud83c\udf11',d:'Hohe Krit-Chance',dmg:10,cd:1.1,q:'myt'}};
const TW_KEYS=Object.keys(TW);
// In der Story nur Türme mit Bauplan; Sterne: +15 % Schaden je Stern über 1
const twOwned=()=>STORY&&STORY.bp?TW_KEYS.filter(k=>STORY.bp[k]):TW_KEYS;
const twStar=k=>STORY&&STORY.bp&&STORY.bp[k]?1+.15*(STORY.bp[k].st-1):1;
const QORD=['gew','ung','epi','leg','myt'];
function twFix(k){const o=twOwned();if(o.includes(k))return k;return o.slice().sort((a,b)=>QORD.indexOf(TW[b].q)-QORD.indexOf(TW[a].q))[0]||'schuss';}
const TW_COST=[25,45,80],TW_DMG=[1,1.7,2.6],TW_CD=[1,.9,.8],TW_SC=[.86,.93,1],TW_H=3.2,TW_RANGE=7.5;
const MINE_COST=[30,50,80],MINE_INC=[25,40,60];      // Mine: Kosten je Stufe, Baugold pro Bauphase
const LAGER_COST=[0,60,120],LAGER_INC=[40,60,80];     // Lager: Ausbau auf Stufe 2/3, Baugold pro Bauphase
const WALL_COST=[20,40,70],WALL_HP=[120,220,360];     // Wall: Holzpalisade
const SUP_COST=[30,50,80];                            // Kaserne und Totem
const MK_N=[2,3,4],MK_HP=[40,60,85],MK_DMG=[6,9,13];  // Mini-Affen je Kasernenstufe
const TOT_R=6.5,TOT_B=[.1,.2,.3];                     // Kriegstotem: Reichweite, Schadensbonus
const KIND={turm:'Turm',mine:'Mine',wall:'Holzpalisade',kas:'Kaserne',tot:'Totem'};
// Gebäude-Baupläne: Sterne verstärken Lager, Mine, Palisade, Kaserne und Totem
const gS=k=>STORY&&STORY.bp&&STORY.bp['g_'+k]?STORY.bp['g_'+k].st:1;
const twCol=k=>TW[k].col||ELC[k];
const hexOf=c=>'#'+c.toString(16).padStart(6,'0');
// Bauplätze. need = Lagerstufe, ab der der Platz erscheint
const BP=[...BP_POS.map((p,i)=>({kind:'turm',x:p[0],z:p[1],need:[1,2,3,3][i]})),...MINE_POS.map((p,i)=>({kind:'mine',x:p[0],z:p[1],need:[1,2][i]})),
  {kind:'wall',x:0,z:WALL_Z,need:1},{kind:'tot',x:SUP_POS[0][0],z:SUP_POS[0][1],need:2},{kind:'kas',x:SUP_POS[1][0],z:SUP_POS[1][1],need:3}]
  .map((s,i)=>({...s,i,type:null,lv:0,cd:1,obj:null,pad:null,fx:null,pop:0}));
const TOWERS=BP.filter(s=>s.kind==='turm'),MINES=BP.filter(s=>s.kind==='mine'),WALL=BP.find(s=>s.kind==='wall'),TOT=BP.find(s=>s.kind==='tot'),KAS=BP.find(s=>s.kind==='kas');
let manualAuto=false,gold=0,autoBau=false,autoBauPref=false,bauSlot=-1,phase='bau',lagerLv=1,lagerPop=0,fightT=0,wallHp=0,wallMax=0,wallDown=false;
let vorlage=[null,null,null,null],plan='wirt';
// Null = intelligente Empfehlung je Platz. Bestehende eigene Vorlagen bleiben gültig.
// Ein zunächst gesperrter Turm wird nicht dauerhaft durch Schuss ersetzt.
function towerForSlot(j){
  const owned=twOwned(),saved=vorlage[j];if(saved&&owned.includes(saved))return saved;
  const buddy={blitz:'wasser',wasser:'blitz',feuer:'wind',wind:'feuer',erde:'feuer',eis:'wasser',licht:'schatten',schatten:'licht'}[heroEl()];
  const order=[['bambus',buddy,'kanone','schuss','jade'],[buddy,'kanone','blitz','bambus','jade','schuss'],['jade',buddy,'kanone','bambus','schuss'],[buddy,'eis','wind','feuer','blitz','kanone','bambus','jade','schuss']][j];
  return order.find(k=>owned.includes(k))||twFix(saved);
}
try{const v=JSON.parse(localStorage.getItem('be_vorlage')||'null');if(Array.isArray(v)&&v.length===TOWERS.length&&v.every(k=>k===null||TW[k]))vorlage=v;}catch(e){}
try{const a=localStorage.getItem('be_autobau');if(a!==null)autoBauPref=a==='1';const p=localStorage.getItem('be_plan');if(p)plan=p;}catch(e){}
const saveV=()=>{try{localStorage.setItem('be_vorlage',JSON.stringify(vorlage));localStorage.setItem('be_autobau',autoBauPref?'1':'0');localStorage.setItem('be_plan',plan);}catch(e){}};

// Sockel mit Plus
const padTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  g.strokeStyle='rgba(255,236,170,.95)';g.lineWidth=7;g.setLineDash([14,10]);g.beginPath();g.arc(64,64,54,0,7);g.stroke();g.setLineDash([]);
  g.lineCap='round';g.lineWidth=12;g.beginPath();g.moveTo(64,40);g.lineTo(64,88);g.moveTo(40,64);g.lineTo(88,64);g.stroke();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
const padM=toon(0xa89c84),mineGround=toon(0x8a7556);
// Leere Bauplätze: Steinsockel mit leuchtendem Ring und schwebendem Symbol
const PADC={turm:0xffc93a,mine:0xffe066,wall:0xd8a35a,tot:0xff6a5a,kas:0x8ee06a};
const PADI={turm:'tower',mine:'pickaxe',wall:'shield',tot:'element-core',kas:'swords'};
function padIcon(kind,col){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),h='#'+col.toString(16).padStart(6,'0');
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  let live=true;t.addEventListener('dispose',()=>{live=false;});
  const paint=()=>{
    if(!live)return;g.clearRect(0,0,128,128);
    g.fillStyle='rgba(10,30,24,.82)';g.beginPath();g.arc(64,58,46,0,7);g.fill();g.lineWidth=7;g.strokeStyle=h;g.stroke();
    g.fillStyle=h;g.beginPath();g.moveTo(52,100);g.lineTo(76,100);g.lineTo(64,122);g.fill();
    GameIcons.draw(g,PADI[kind]||'add',64,58,64,paint);
    g.fillStyle='#fff';g.font='bold 30px Nunito,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.strokeStyle='rgba(10,30,24,1)';g.strokeText('+',96,28);g.fillText('+',96,28);
    t.needsUpdate=true;
  };paint();return t;
}


function padAnim(){for(const s of BP){const p=s.plus;if(!p||!p.visible||!s.pad.visible)continue;const u=p.userData;if(u.icon){
    const pulse=reduced.matches?0:Math.sin(T*3+u.ph);
    u.icon.position.y=1.28+pulse*.16;u.icon.scale.setScalar(1.38+pulse*.15);
    u.icon.material.opacity=.93+pulse*.07;
  }if(u.ring)u.ring.material.opacity=(s.kind==='wall'?.14:.45)+Math.sin(T*3+u.ph)*(s.kind==='wall'?.08:.25);}}
BP.forEach(s=>{const g=new THREE.Group();
  if(s.kind!=='wall'){const R=s.kind==='mine'?.95:1.08;const st=new THREE.Mesh(new THREE.CylinderGeometry(R,R+.08,.06,8),s.kind==='mine'?mineGround:padM);st.position.y=.03;st.receiveShadow=true;g.add(st);}
  const pl=new THREE.Group();const col=PADC[s.kind]||0xffc93a;
  if(s.kind!=='wall'){const rg=new THREE.Mesh(new THREE.RingGeometry(.86,1.04,40),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));rg.rotation.x=-Math.PI/2;rg.position.y=.075;pl.add(rg);pl.userData.ring=rg;}
  else{const rg=new THREE.Mesh(new THREE.RingGeometry(.9,1,48),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));rg.rotation.x=-Math.PI/2;rg.scale.set(3.9,.55,1);rg.position.y=.12;pl.add(rg);pl.userData.ring=rg;}
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:padIcon(s.kind,col),transparent:true,depthWrite:false}));sp.scale.setScalar(s.kind==='wall'?1.1:.95);sp.position.y=1.15;pl.add(sp);pl.userData.icon=sp;pl.userData.ph=Math.random()*6;
  g.add(pl);s.plus=pl;
  g.position.set(s.x,0,s.z);scene.add(g);s.pad=g;});
const rangeRing=new THREE.Mesh(new THREE.RingGeometry(TW_RANGE-.08,TW_RANGE,64),new THREE.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.55,depthWrite:false}));rangeRing.rotation.x=-Math.PI/2;rangeRing.position.y=.07;rangeRing.visible=false;scene.add(rangeRing);
const unlocked=s=>lagerLv>=s.need;
// Gesperrte Bauplätze sind unsichtbar; beim Freischalten wachsen sie aus dem Boden
function padLooks(anim){for(const s of BP){const u=unlocked(s);if(u&&!s.pad.visible&&anim){s.padPop=.6;s.pad.scale.setScalar(.01);
    emit(new THREE.Vector3(s.x,.3,s.z),{n:12,col:[0xffc93a,0xfff1a0],tex:TEX.star,spd:3,life:.7,size:.35,end:.05,lift:1});ring(new THREE.Vector3(s.x,0,s.z),1.4,0xffc93a);}
  s.pad.visible=u&&!WB;s.plus.visible=!s.lv&&phase==='bau';}}

// Modelle laden: Türme (Höhe normiert), andere Gebäude (Grundfläche normiert)
function prepModel(o,sc){const meshes=[];o.traverse(n=>{if(n.isMesh)meshes.push(n);});
  o.updateMatrixWorld(true);const ws=new THREE.Vector3();
  for(const n of meshes){n.castShadow=true;n.receiveShadow=true;const m=mkMat({map:n.material.map,gradientMap:gradTex,color:0xffffff});sharpMap(m);n.material=m;
    n.getWorldScale(ws);const off=0.022/(sc*ws.x); // Kontur in Modell-Einheiten (manche Tripo-Dateien haben eine Knoten-Skalierung)
    const om=new THREE.MeshBasicMaterial({color:0x1e140c,side:THREE.BackSide,visible:!LOOK_O});om.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed += normalize(normal)*'+off.toFixed(5)+';');};om.customProgramCacheKey=()=>'ol'+off.toFixed(5); // sonst teilen sich alle Konturen dasselbe Shader-Programm
    const ud=n.userData||{};
    if(ud.split){ // Windrad-Flügel als eigenes drehbares Teil
      const geo=n.geometry,tot=geo.index.count;geo.setDrawRange(0,ud.split);
      const sg=new THREE.BufferGeometry();for(const a in geo.attributes)sg.setAttribute(a,geo.attributes[a]);sg.setIndex(geo.index);sg.setDrawRange(ud.split,tot-ud.split);
      const pv=new THREE.Vector3().fromArray(ud.pivot);const piv=new THREE.Group();piv.position.copy(pv);piv.name='sails';const sm=new THREE.Mesh(sg,m);sm.position.copy(pv).multiplyScalar(-1);sm.castShadow=true;piv.add(sm);
      const so=new THREE.Mesh(sg,om);so.position.copy(sm.position);piv.add(so);n.parent.add(piv);}
    n.add(new THREE.Mesh(n.geometry,om));}}
async function fetchGlb(file){const t=await (await fetch(file)).text();const bin={buffer:await glbBuf(t)};return new Promise((res,rej)=>new GLTFLoader().parse(bin.buffer,'./',res,rej));}
const twPacks={};
// Türme mit nur einem Modell (Ungewöhnlich bis Legendär): Stufe 1 = Turm-Baustelle (Schussturm Stufe 1), Stufe 2 und 3 = ihr Modell
const twFile=(k,lv)=>TW[k].one?(lv===1?'schuss1':k):k+lv;
function loadTw(k,lv){const key=twFile(k,lv);if(twPacks[key])return twPacks[key];
  return twPacks[key]=(async()=>{const o=(await fetchGlb('./models/tw_'+key+'.glb.txt')).scene;
    const bb=new THREE.Box3().setFromObject(o);const sc=TW_H/(bb.max.y-bb.min.y);prepModel(o,sc);o.scale.setScalar(sc);o.userData.sc=sc;return o;})();}
const bdPacks={};
function loadBd(key,size){if(bdPacks[key])return bdPacks[key];
  return bdPacks[key]=(async()=>{const o=(await fetchGlb('./models/bd_'+key+'.glb.txt')).scene;
    const bb=new THREE.Box3().setFromObject(o);const sc=size/Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);prepModel(o,sc);
    o.position.y=-bb.min.y*sc;o.scale.setScalar(sc);o.userData.sc=sc;return o;})();}
const cloneBd=o0=>{const o=o0.clone(true);o.userData=o0.userData;return o;};
// Wall: 4 gerade Stücke nebeneinander
async function wallModel(lv){const o0=await loadBd(lv===1?'wallbau':'palisade',2.45);const g=new THREE.Group();
  for(const [x,sx] of [[-3.675,1],[-1.725,.592],[1.725,.592],[3.675,1]]){const o=cloneBd(o0);o.position.x=x;o.scale.x*=sx;if(lv===1)o.scale.z*=.55;g.add(o);}
  o0.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(o0),H=Math.max(1,Math.min(3,bb.max.y-bb.min.y));
  if(lv>1)for(const side of [-1,1]){
    const flag=pennant(lv);flag.position.set(side*1.15,H+.58,0);flag.scale.set(.92*side,.72,.92);g.add(flag);
  }
  const gt=mkGate(H*(lv===1?.8:1));g.add(gt);g.userData.gate=gt;g.userData.sc=1;return g;}
function mkGate(H){const g=new THREE.Group(),wood=toon(0x8a5a2e),dk=toon(0x4a2c14),iron=toon(0x5d5d68),fl=toon(0xffc93a,{side:THREE.DoubleSide});
  for(const sd of[-1,1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.17,.21,H+.75,7),dk);post.position.set(sd*1.1,(H+.75)/2,0);post.castShadow=true;g.add(post);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(.25,.38,7),dk);cap.position.set(sd*1.1,H+.94,0);g.add(cap);}
  const beam=new THREE.Mesh(new THREE.BoxGeometry(2.6,.22,.28),dk);beam.position.y=H+.55;beam.castShadow=true;g.add(beam);
  const ban=new THREE.Mesh(new THREE.PlaneGeometry(.7,.45),fl);ban.position.set(0,H+.25,.16);g.add(ban);
  const doors=[];for(const sd of[-1,1]){const piv=new THREE.Group();piv.position.set(sd*GATE_HW,0,0);
    for(let k=0;k<3;k++){const pl=new THREE.Mesh(new THREE.BoxGeometry(.3,H*.9,.12),wood);pl.position.set(-sd*(.17+k*.32),H*.45+.05,0);pl.castShadow=true;piv.add(pl);
      const tip=new THREE.Mesh(new THREE.ConeGeometry(.15,.25,4),wood);tip.position.set(-sd*(.17+k*.32),H*.9+.17,0);piv.add(tip);}
    for(const yy of[.28,.72]){const b=new THREE.Mesh(new THREE.BoxGeometry(.98,.11,.16),iron);b.position.set(-sd*.5,H*yy,0);piv.add(b);}
    g.add(piv);doors.push([piv,sd]);}
  g.userData={doors,open:0};return g;}
function gateAnim(dt){const gt=WALL.obj&&WALL.obj.userData&&WALL.obj.userData.gate;if(!gt||!hero.obj)return;const p=hero.obj.position;
  const want=wallUp()&&hero.dead<=0&&Math.abs(p.x)<2.4&&Math.abs(p.z-WALL_Z)<2.3?1:0,u=gt.userData,was=u.open;u.open+=(want-u.open)*Math.min(1,dt*(want?7:3.5));
  if(was<.05&&u.open>=.05)emit(new THREE.Vector3(0,.3,WALL_Z),{n:6,col:0xc9a26a,spd:1.6,life:.5,size:.5,end:1.6,add:false,op:.6,drag:4});
  for(const [piv,sd] of u.doors)piv.rotation.y=-sd*u.open*1.5;}
function portalAnim(dt){
  moveRim();
  if(!PORTAL||WB)return;
  const [base,mist,gold]=PORTAL.layers;
  const still=reduced.matches;
  PORTAL.pulse=phase==='kampf'?Math.max(0,PORTAL.pulse-dt):0;
  const flash=still?0:Math.sin(Math.PI*PORTAL.pulse);
  mist.position.x=still?0:.10*Math.sin(T*1.3);
  mist.material.opacity=.26+flash*.35;
  gold.material.opacity=.06+flash*.54;
  gold.position.y=base.position.y-.36+(still?0:.06*Math.sin(T*2));
}

// Goldmine (Platzhalter aus Grundformen, falls das Modell nicht lädt)
function mkMine(lv){const g=new THREE.Group();const wood=toon(0x8a5a32),dark=toon(0x2a1c12),goldM=toon(0xffc93a,{emissive:0x553300}),stone=toon(0x8d8a80);
  const hill=new THREE.Mesh(new THREE.SphereGeometry(.85,10,6,0,Math.PI*2,0,Math.PI/2),stone);hill.scale.set(1,.75,.85);hill.position.set(0,.1,-.15);g.add(hill);
  const door=new THREE.Mesh(new THREE.BoxGeometry(.55,.55,.2),dark);door.position.set(0,.38,.55);g.add(door);
  for(let i=0;i<3+lv*2;i++){const n=new THREE.Mesh(new THREE.DodecahedronGeometry(.09,0),goldM);n.position.set(.62+rnd(-.14,.14),.42,.62+rnd(-.1,.1));g.add(n);}
  g.scale.setScalar([1,1.12,1.25][lv-1]*1.15);g.userData.sc=g.scale.x;return g;}

// Lager
// Ein gemeinsames Modell je Ausbaustufe, mit gefaltetem Stoff und Goldsaum.
const pennants=new Map();
function pennant(lv){
  if(!pennants.has(lv)){
    const pos=[],rgb=[];
    function tri(a,b,c,hex){
      pos.push(...a,...b,...c);const col=new THREE.Color(hex);
      for(let j=0;j<3;j++)rgb.push(col.r,col.g,col.b);
    }
    const gold=0xffce53;
    for(let i=0;i<6;i++){
      const point=(k,y,r=.048)=>[Math.cos(k*Math.PI/3)*r,y,Math.sin(k*Math.PI/3)*r];
      const a=point(i,0),b=point(i+1,0),c=point(i,2.1),d=point(i+1,2.1);
      tri(a,b,c,0x84472a);tri(b,d,c,0x84472a);tri(point(i,2.06,.12),point(i+1,2.06,.12),[0,2.34,0],gold);
    }
    for(let j=0;j<lv-1;j++){
      const y=2-j*.57;
      const a=[0,y,0],b=[.43,y+.05,.13],c=[.94,y-.17,0],d=[.43,y-.38,.13],f=[0,y-.48,0];
      tri(a,b,f,lv===3?0xcb3329:0x148b92);tri(b,d,f,lv===3?0xff5427:0x39c8b0);
      tri(b,c,d,gold);tri(f,d,[0,y-.54,0],gold);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    pennants.set(lv,new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true})));
  }
  return pennants.get(lv).clone();
}
// Kleine Bauteile pro Stufe zusammenfassen. Alle Exemplare teilen dieselbe Geometrie.
const masonry=new Map();
const stoneFinish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,flatShading:true});
function stonework(key,draw){
  if(!masonry.has(key)){
    const pos=[],rgb=[];
    const block=(col,x,y,z,w,h,d,shape=0,turn=0)=>{
      const geo=shape?new THREE.CylinderGeometry(shape===1?0:.5,.5,1,shape===1?4:8):new THREE.BoxGeometry();
      geo.scale(w,h,d);geo.rotateY(turn);geo.translate(x,y,z);
      const c=new THREE.Color(col),p=geo.attributes.position;
      for(const i of geo.index.array){
        pos.push(p.getX(i),p.getY(i),p.getZ(i));rgb.push(c.r,c.g,c.b);
      }
      geo.dispose();
    };
    draw(block);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();masonry.set(key,geo);
  }
  const mesh=new THREE.Mesh(masonry.get(key),stoneFinish);mesh.name=key;return mesh;
}
function towerFoot(s){
  const lv=s.lv,trim=[0,0x985732,0xb7d2df,0xffcb53][lv];
  return stonework('Bastion-'+s.type+'-'+lv,b=>{
    b(0x3c3841,0,.15,0,2.1,.28,2.1,2);
    b(trim,0,.29,0,2.13,.09,2.13,2);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=.97*Math.sin(a),z=.97*Math.cos(a);
      b(0x535363,x,.39,z,.36,.19,.23,0,a);
      if(lv>1)b(trim,x,.5,z,.38,.07,.25,0,a);
      if(lv===3)b(twCol(s.type),x,.66,z,.35,.3,.35,1,a);
    }
  });
}
function keep(lv,wall){
  const out=new THREE.Group(),flames=[];
  const span=wall?4.22:2.08,H=(wall?1.12:.9)+lv*.36,z=wall?0:-.48;
  const band=lv===3?0xffbe38:0xb67c48;
  out.add(stonework((wall?'Torwache-':'Lagerwache-')+lv,b=>{
    for(const side of [-1,1]){
      const x=side*span;
      b(0x55505b,x,H/2,z,1.08,H,1.08,2);
      for(const y of [.16,H-.15])b(band,x,y,z,1.21,.17,1.21,2);
      b(0x39263a,x,H,z,1.36,.21,1.36,2);
      for(const dx of [-.35,.35])b(0x814328,x+dx,H+.33,z,.14,.64,.14);
      b(0xffc64a,x,H+.32,z,.44,.36,.44,2);
      b(lv===3?0xa82c28:0x155675,x,H+.98,z,1.92,.8,1.92,1,Math.PI/4);
      b(0xffca51,x,H+1.41,z,.19,.25,.19,2);
      b(0x3a2420,side*1.35,.68,z-.68,.16,1.36,.16);
      b(band,side*1.35,1.35,z-.68,.34,.23,.34,2);
    }
  }));
  for(const side of [-1,1]){
    const f=spr(true,TEX.flame);f.material.color.setHex(0xff9a34);f.material.opacity=1;
    f.position.set(side*1.35,1.68,z-.68);out.add(f);flames.push(f);
  }
  out.userData.flames=flames;return out;
}
function guardLights(g,hp,x,z,dt){
  if(!g)return;
  const damaged=hp<.55;
  for(const [i,f] of g.userData.flames.entries()){
    const flicker=reduced.matches?0:.09*Math.sin(T*12+i*2);
    f.scale.set(.55,.78+flicker,1);
    f.material.color.setHex(damaged?0xff4510:0xffae33);
  }
  if(!reduced.matches&&damaged&&hp>0&&Math.random()<dt*(hp<.25?6:3)){
    emit(new THREE.Vector3(x,1.8,z),{n:1,col:0x39232c,spd:1.55,life:1.35,size:.5,end:1.35,dir:new THREE.Vector3(.25,1,0),cone:.22,drag:.4,add:false,op:.65});
  }
}
function releaseGuard(g){
  if(!g)return;
  g.removeFromParent();
  for(const f of g.userData.flames){g.remove(f);ppool.push(f);}
}
function lagerLook(){if(!campG)return;base.max=100+50*(lagerLv-1);const lv=lagerLv;
  loadBd('lager'+lv,4).then(o0=>{if(lagerLv!==lv)return;if(!campG.userData.model){campG.clear();}else campG.remove(campG.userData.model);const o=cloneBd(o0);campG.add(o);campG.userData.model=o;
    releaseGuard(campG.userData.guard);
    campG.userData.guard=keep(lv,false);campG.add(campG.userData.guard);
    if(campG.userData.flag)campG.remove(campG.userData.flag);
    if(lv>1){const flag=pennant(lv);flag.position.set(1.38,.2,-.4);flag.scale.setScalar(1.35);campG.add(flag);campG.userData.flag=flag;}}).catch(e=>console.warn(e));}

// Stufen-Effekte: Element-Leuchten (mythisch), Qualitäts-Aura (Stufe 3 bei Einzelmodellen), Heiligenschein, Totem-Kreis
function aura(s,col,R=1.15){const m=new THREE.Mesh(new THREE.RingGeometry(R-.16,R,40),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending}));m.rotation.x=-Math.PI/2;m.position.y=.18;s.pad.add(m);return m;}
function decor(s){const k=s.type,lv=s.lv;const fx={glow:null,ring:null,aura:null,big:null};
  if(s.kind==='wall'){fx.guard=keep(lv,true);s.pad.add(fx.guard);}
  if(s.kind==='turm'){
    fx.foot=towerFoot(s);s.pad.add(fx.foot);
    if(lv>1){
      const flag=pennant(lv);flag.position.set(Math.sign(s.x)*.78,.2,.3);
      flag.scale.set(-Math.sign(s.x)*.77,.88,.77);s.pad.add(flag);fx.flag=flag;
    }
    if(TW[k].q==='myt'){const gl=spr(true);gl.material.color.set(ELC[k]);gl.material.opacity=lv===1?.2:lv===2?.4:.6;gl.scale.setScalar(lv===3?1.1:.8);gl.position.set(0,TW_H*TW_SC[lv-1]*.69,0);s.pad.add(gl);fx.glow=gl;}
    if(k==='jade'&&lv>=2){const gl=spr(true);gl.material.color.set(0xffd75a);gl.material.opacity=.5;gl.scale.setScalar(.7);gl.position.set(0,TW_H*TW_SC[lv-1]*.8,.25);s.pad.add(gl);fx.glow=gl;}
    if(k==='licht'&&lv===3){const r=new THREE.Mesh(new THREE.TorusGeometry(.72,.07,10,40),new THREE.MeshBasicMaterial({color:0xffd75a}));r.position.set(0,TW_H*.9,0);r.rotation.x=Math.PI/2-.35;s.pad.add(r);fx.ring=r;
      const rg=spr(true);rg.material.color.set(0xffe9a0);rg.material.opacity=.35;rg.scale.setScalar(2);r.add(rg);}
    if(TW[k].one&&lv===3)fx.aura=aura(s,Q[TW[k].q].c);}
  if((s.kind==='kas'||s.kind==='tot')&&lv===3)fx.aura=aura(s,Q.gew.c);
  if(s.kind==='tot'&&lv>=2){const gl=spr(true);gl.material.color.set(0xff3030);gl.material.opacity=.55;gl.scale.setScalar(.6);gl.position.set(0,1.95,.15);s.pad.add(gl);fx.glow=gl;
    const big=new THREE.Mesh(new THREE.RingGeometry(TOT_R-.1,TOT_R,64),new THREE.MeshBasicMaterial({color:0xff5a3a,transparent:true,opacity:.22,depthWrite:false}));big.rotation.x=-Math.PI/2;big.position.y=.06;s.pad.add(big);fx.big=big;}
  return fx;}
function clearDecor(s){if(!s.fx)return;if(s.fx.glow){s.pad.remove(s.fx.glow);ppool.push(s.fx.glow);}releaseGuard(s.fx.guard);['ring','aura','big','flag','foot'].forEach(k=>{if(s.fx[k])s.pad.remove(s.fx[k]);});s.fx=null;}
function placed(s,o){if(s.obj)s.pad.remove(s.obj);clearDecor(s);s.obj=o;s.pad.add(o);s.plus.visible=false;s.pop=.45;
  const w=s.kind==='wall';for(let i=0;i<(w?4:1);i++)emit(new THREE.Vector3(s.x+(w?-3.6+i*2.4:0),.3,s.z),{n:14,col:0xe6cf9a,spd:3,life:.7,size:.8,end:2.4,add:false,op:.6,drag:3,lift:.4});
  if(!w)ring(new THREE.Vector3(s.x,0,s.z),1.6,s.kind==='mine'?0xffc93a:s.kind==='turm'?twCol(s.type):0xe6cf9a);s.fx=decor(s);}
async function setTower(s,k,lv){const session=battleId;s.type=k;s.lv=lv;s.cd=.6;s.jt=null;const o0=await loadTw(k,lv);if(battleId!==session||s.type!==k||s.lv!==lv)return;
  const o=o0.clone(true);o.userData=o0.userData;const sails=o.getObjectByName('sails');o.userData={...o0.userData,sails:sails||null};
  if(k==='wind')o.rotation.y=Math.PI/2; // Flügel zur Kamera
  placed(s,o);}
const COSTS={mine:MINE_COST,wall:WALL_COST,kas:SUP_COST,tot:SUP_COST};
function buildAt(i,k){const s=BP[i];if(phase!=='bau'){toast('Bauen geht nur in der Bauphase',1000);return false;}if(!unlocked(s))return false;
  if(s.kind!=='turm'){if(s.lv>=3)return false;const c=COSTS[s.kind][s.lv];if(gold<c)return false;gold-=c;SX('build');s.lv++;s.type=s.kind;const lv=s.lv;
    let p;if(s.kind==='mine')p=loadBd('mine'+lv,1.95).then(cloneBd).catch(e=>{console.warn(e);return mkMine(lv);});
    else if(s.kind==='wall'){s.plus.visible=false;p=wallModel(lv);wallMax=Math.round(WALL_HP[lv-1]*(1+.12*(gS('wall')-1)));wallHp=wallMax;wallDown=false;}
    else p=(lv===1?loadBd('baustelle',2):s.kind==='kas'?loadBd('kaserne',2.15):loadBd('totem',2.2)).then(cloneBd);
    const session=battleId;p.then(o=>{if(session===battleId&&s.lv===lv)placed(s,o);}).catch(e=>console.warn(e));
    if(s.kind==='kas')syncMk();
    toast(KIND[s.kind]+' · Stufe '+lv,1300);return true;}
  const lv=s.type===k?s.lv+1:1;if(lv>3||(s.type&&s.type!==k))return false;const c=TW_COST[lv-1];if(gold<c)return false;gold-=c;SX('build');
  setTower(s,k,lv).catch(e=>{toast('Turm-Modell fehlt: '+k+lv);console.warn(e);});toast(TW[k].n+(lv>1?' · Stufe '+lv:' gebaut'),1100);return true;}
function upLager(){if(phase!=='bau'||lagerLv>=3)return false;const c=LAGER_COST[lagerLv];if(gold<c)return false;gold-=c;SX('build');lagerLv++;lagerLook();base.hp=base.max;lagerPop=.5;padLooks(true);
  emit(new THREE.Vector3(0,.5,Z_BASE+1.5),{n:20,col:0xe6cf9a,spd:4,life:.8,size:1,end:2.6,add:false,op:.6,drag:3,lift:.4});ring(new THREE.Vector3(0,0,Z_BASE+1.5),3,0xffc93a);
  toast('Lager Stufe '+lagerLv+' · Neue Bauplätze verfügbar',1800);return true;}
// Wall: hält Gegner auf, hat HP, repariert sich in jeder Bauphase
const wallBar=(()=>{const g=new THREE.Group();const bg=new THREE.Mesh(new THREE.PlaneGeometry(3,.2),hpBg);const fg=new THREE.Mesh(new THREE.PlaneGeometry(3,.2),new THREE.MeshBasicMaterial({color:0xffb14a}));fg.position.z=.001;g.add(bg,fg);g.userData.fg=fg;g.position.set(0,2.3,WALL_Z);g.visible=false;scene.add(g);return g;})();
const wallUp=()=>WALL.lv>0&&!!WALL.obj&&wallHp>0;
function hitCamp(d){if(base.hp<=0)return;const loss=Math.max(0,Math.min(base.hp,d));base.hp-=loss;SX('wall');
  ring(new THREE.Vector3(0,0,Z_BASE),2.6,0xff6a4a);toast('Lager unter Beschuss!',1100);}
function hitWall(d){if(!wallUp())return;SX('wall');wallHp-=d;emit(new THREE.Vector3(rnd(-4,4),.6,WALL_Z),{n:3,col:0xc9a26a,spd:2.5,life:.4,size:.4,end:1,add:false,op:.7,drag:4});
  if(wallHp<=0&&!wallDown){wallDown=true;wallHp=0;WALL.obj.visible=false;for(let i=0;i<8;i++)emit(new THREE.Vector3(-4.2+i*1.2,.5,WALL_Z),{n:6,col:[0xc9a26a,0x8a6a45],spd:4,life:.8,size:.9,end:2.4,add:false,op:.7,drag:3,lift:.5});kick(.35);toast('\ud83e\udeb5 Der Wall ist gefallen!',1400);}}
// Kriegstotem: Bonus-Schaden im Umkreis
function totMul(x,z){if(!TOT.lv||!TOT.obj)return 1;return Math.hypot(x-TOT.x,z-TOT.z)<TOT_R?1+TOT_B[TOT.lv-1]+.03*(gS('tot')-1):1;}

// Mini-Affen der Kaserne
const MK=[];const mkM={b:toon(0x7a4a2a),f:toon(0xe0b890),s:toon(0x9a9a9a),w:toon(0x6a4a2a)};
function mkMonkey(){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),mkM.b);b.scale.set(1,1.15,.9);b.position.y=.3;b.castShadow=true;g.add(b);
  const h=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8),mkM.b);h.position.y=.6;h.castShadow=true;g.add(h);const f=new THREE.Mesh(new THREE.SphereGeometry(.1,8,6),mkM.f);f.scale.set(1.1,.8,.6);f.position.set(0,.57,.11);g.add(f);
  [-1,1].forEach(x=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.065,6,5),mkM.f);e.position.set(x*.16,.64,0);g.add(e);});
  const sp=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.6,5),mkM.w);sp.position.set(.2,.42,.05);sp.rotation.z=.3;g.add(sp);const tip=new THREE.Mesh(new THREE.ConeGeometry(.04,.12,5),mkM.s);tip.position.set(.29,.72,.05);tip.rotation.z=.3;g.add(tip);
  g.scale.setScalar(1.25);scene.add(g);return g;}
function syncMk(){const n=KAS.lv?MK_N[KAS.lv-1]:0;while(MK.length<n){const g=mkMonkey();const u={g,hp:1,max:1,cd:0,dead:0,ph:rnd(0,6),flash:0};g.position.set(KAS.x+rnd(-.6,.6),0,KAS.z+1);MK.push(u);}
  while(MK.length>n){scene.remove(MK.pop().g);}MK.forEach(u=>{u.max=(MK_HP[KAS.lv-1]||40)*(1+.1*(gS('kas')-1));u.hp=u.max;u.dead=0;u.g.visible=true;});}
function mkNear(e){const p=e.g.position;for(const u of MK){if(u.dead>0)continue;if(Math.hypot(u.g.position.x-p.x,u.g.position.z-p.z)<e.r+.55)return u;}return null;}
function hurtMk(u,d){u.hp-=d;u.flash=.15;if(u.hp<=0){u.dead=6;u.g.visible=false;emit(u.g.position.clone().setY(.4),{n:8,col:[0x7a4a2a,0xe0b890],spd:3,life:.5,size:.4,end:1.2,add:false,op:.8,drag:4});}}
function mkUpdate(dt){if(!KAS.lv)return;const lv=KAS.lv;MK.forEach((u,i)=>{const p=u.g.position;
  if(u.dead>0){u.dead-=dt;if(u.dead<=0){u.hp=u.max;u.g.visible=true;p.set(KAS.x+rnd(-.5,.5),0,KAS.z+.9);emit(p.clone().setY(.4),{n:6,col:0xfff1a0,tex:TEX.star,spd:2,life:.5,size:.3,end:.05,lift:1});}return;}
  u.cd-=dt;u.flash=Math.max(0,u.flash-dt);let tgt=null,bd=1e9;
  if(phase==='kampf')for(const e of enemies){if(e.hp<=0||e.fly)continue;const d=Math.hypot(e.g.position.x-KAS.x,e.g.position.z-KAS.z);if(d<9){const dd=Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z);if(dd<bd){bd=dd;tgt=e;}}}
  let gx,gz;if(tgt){gx=tgt.g.position.x;gz=tgt.g.position.z;}else{const a=i/Math.max(1,MK.length)*Math.PI*2+T*.3;gx=KAS.x+Math.cos(a)*1.3;gz=KAS.z+1+Math.sin(a)*.6;}
  const dx=gx-p.x,dz=gz-p.z,d=Math.hypot(dx,dz);const reach=tgt?tgt.r+.4:.1;
  if(d>reach){const sp=4.3*dt;p.x+=dx/d*Math.min(sp,d-reach);p.z+=dz/d*Math.min(sp,d-reach);p.y=Math.abs(Math.sin(T*14+u.ph))*.12;u.g.rotation.y=Math.atan2(dx,dz);}
  else{p.y=0;if(tgt){u.g.rotation.y=Math.atan2(dx,dz);if(u.cd<=0){u.cd=.8;dmgEnemy(tgt,MK_DMG[lv-1]*(1+.1*(gS('kas')-1))*totMul(p.x,p.z),{tower:1,noCrit:1,guard:1});slow(tgt,.5,.6);emit(epos(tgt),{n:3,col:0xffffff,spd:2,life:.2,size:.2,end:.1});u.g.position.y=.15;}}}
  u.g.children[0].material=u.flash>0?mkM.f:mkM.b;});}

// Einkommen zu Beginn jeder Bauphase
function payday(){SX('coin');const li=Math.round(LAGER_INC[lagerLv-1]*(1+.05*(gS('lager')-1)));let mi=0;gold+=li;dmgNum(new THREE.Vector3(0,2.2,Z_BASE+1.5),'+'+li+' \ud83e\ude99','gd');
  MINES.forEach(s=>{if(s.lv){const v=Math.round(MINE_INC[s.lv-1]*(1+.08*(gS('mine')-1)));mi+=v;gold+=v;dmgNum(new THREE.Vector3(s.x,1.2,s.z),'+'+v+' \ud83e\ude99','gd');emit(new THREE.Vector3(s.x,.8,s.z),{n:8,col:[0xffc93a,0xfff1a0],tex:TEX.star,spd:2.5,life:.7,size:.3,end:.1,lift:1.5});}});
  return [li,mi];}
// Kleine Hilfen nur in der ersten Story-Welle. Die Wellenansage bleibt frei.
let firstGuide=null;
function guideStep(kind){
  const hint=$('#hint');
  if((hint.dataset.guide||'')===kind)return;
  hint.hidden=!kind;
  if(!kind){
    delete hint.dataset.guide;
    hint.style.opacity=0;
    return;
  }
  hint.dataset.guide=kind;
  hint.innerHTML=kind==='move'
    ? '<b>Irgendwo tippen und ziehen</b>Du greifst automatisch an'
    : '<b>'+KIT[heroEl()].s+'</b>Jetzt antippen';
  hint.style.opacity=1;
}
function endGuide(){
  if(!firstGuide)return;
  firstGuide=null;
  guideStep('');
}
function updateGuide(dt){
  if(!firstGuide)return;
  if(!STORY||phase!=='kampf'||wave!==1||autoF||hero.dead>0||hero.s1>0)return endGuide();
  if(state!=='play'||kongShot||teles.length||enemies.some(e=>e.type==='boss')){
    guideStep('');
    return;
  }
  const g=firstGuide,p=hero.obj.position;
  g.age+=dt;
  if(g.age>=14)return endGuide();
  if(Math.hypot(p.x-g.x,p.z-g.z)>.15||g.age>=5)g.moved=true;
  // Der Daumen und der Joystick haben Vorrang vor dem Hinweis.
  if(joy.id!==null)return guideStep('');
  if(!g.moved)return guideStep('move');
  // Der erste Gegner entsteht hinter dem oberen Bildrand. Erst auf die
  // Taste zeigen, wenn das Ziel unterhalb der oberen Leiste zu sehen ist.
  const visible=enemies.some(e=>{
    if(e.hp<=0||e.under||!e.g.visible)return false;
    const v=g.screen.copy(e.g.position).project(camera);
    return Math.abs(v.x)<.85&&v.y<.64&&v.y>-.6&&Math.abs(v.z)<1;
  });
  guideStep(visible?'skill':'');
}
function firstBuild(){return firstChapter()&&CUR.l===0&&wave===0;}
// Die erste Welle ist auch bei alten, gespeicherten Auto-Einstellungen manuell.
// Ab der zweiten Bauphase gelten die vorherigen Einstellungen wieder.
function automationUnlocked(){return devMode||!firstChapter()||CUR.l!==0||(phase==='bau'?wave>0:wave>1);}
function syncBattleHud(){
  const active=automationUnlocked();
  autoBau=active&&autoBauPref&&(!firstChapter()||CUR.l>=3||manualAuto);autoF=active&&autoFPref;
  $('#app').dataset.phase=phase;
  const build=phase==='bau'&&!WB&&!lab;
  for(const s of BP){s.pad.visible=!WB&&unlocked(s)&&(build||s.lv>0);s.plus.visible=build&&!s.lv;}
  if(campG)campG.visible=!WB;
  $('#gold').hidden=!!WB;
  $('#autoBtn').hidden=!(devMode||active&&build);
  $('#bvBtn').hidden=!(devMode||active&&build);
  $('#autoF').hidden=!(devMode||active&&!build);
  $('#quitBtn').hidden=!STORY;
  autoLbl();autoFightLabel();
}
function closeDev(){$('#devMenu').open=false;}
function hideMoveHint(){const hint=$('#hint');hint.hidden=true;hint.style.opacity=0;}
function briefMoveHint(){
  if(autoF||lab)return;
  const hint=$('#hint');hint.textContent='\ud83d\udc46 Irgendwo tippen und ziehen zum Laufen';hint.hidden=false;hint.style.opacity=1;
  later(()=>{if(!firstGuide)hideMoveHint();},3500);
}
function startBau(){
  GameIcons.setText($('#fightB'),'\u2694\ufe0f Kampf starten');
  phase='bau';endGuide();hideMoveHint();syncBattleHud();$('#buildHint').textContent=firstBuild()?'Tippe auf einen freien Bauplatz, um ein Gebäude zu setzen.':firstChapter()&&CUR.l===0&&wave===1?'Auto-Bau und Bauvorlage sind jetzt verfügbar.':'Baue nach oder starte die nächste Welle.';const [li,mi]=payday();fightT=0;$('#fight').style.display='flex';$('.skills').style.visibility='hidden';GameIcons.setText($('#wave'),lvTag()+' · Bauphase '+(wave+1)+'/'+WAVES.length);$('#wave').title='Level '+lvTag();
  if(WALL.lv){const was=wallDown;wallHp=wallMax;wallDown=false;if(WALL.obj){WALL.obj.visible=true;if(was)WALL.pop=.45;}}
  MK.forEach(u=>{u.hp=u.max;u.dead=0;u.g.visible=true;});
  if(firstChapter()&&!wave&&CUR.l===1)toast('Turm für Schaden oder Mine für mehr Gold?',2600);
  else if(firstChapter()&&!wave&&CUR.l===5)toast('Bambus-Speere treffen eine ganze Reihe!',2600);
  else toast((wave?'Welle '+wave+' geschafft! ':'')+'Bauphase · +'+(li+mi)+' Baugold (Lager '+li+(mi?', Minen '+mi:'')+')',2200);
  if(autoBau)later(()=>{
    if(phase!=='bau'||!autoBau||state!=='play')return;
    autoBuildAll();fightT=firstBuild()?6:3;
  },500);}
function startKampf(){if(phase!=='bau'||state!=='play')return;
  // Auch bei sofortigem Antippen muss die automatische Verteidigung stehen.
  if(autoBau&&fightT===0)autoBuildAll();
  const intro=firstBuild();
  closeBau();phase='kampf';fightT=0;$('#fight').style.display='none';$('.skills').style.visibility='';nextWave();syncBattleHud();closeDev();GameIcons.setText($('#wave'),lvTag()+' · Welle '+wave+'/'+WAVES.length);$('#wave').title='Level '+lvTag();
  if(STORY?.ch&&!WB&&!ARENA)window.SFX?.refrain?.(WI,wave);
  if(intro&&!autoF){
    const p=hero.obj.position;
    firstGuide={age:0,x:p.x,z:p.z,moved:false,screen:new THREE.Vector3()};
    updateGuide(0);
  }else if(wave===1)briefMoveHint();
}
$('#fightB').onclick=startKampf;

// Auto-Bau nach Bauvorlage. Plan „Wirtschaft zuerst“: Minen und Lager vor Turm-Ausbau. „Türme zuerst“: umgekehrt.
function autoBuildAll(){for(let n=0;n<30;n++){if(!autoStep())break;}}
function autoStep(){const W=plan==='wirt';const P=W?{mineN:0,tow1:-1,wallN:-.5,lager:1,towN:1.1,supN:2.5,mineU:3,towU:.8,wallU:2.1,supU:5}:{towN:0,tow1:-1,wallN:-.5,supN:2,towU:.2,mineN:2,wallU:1.5,supU:3,lager:1.7,mineU:4};
  const anyT=TOWERS.some(s=>s.lv),opts=[];
  const bamboo=firstChapter()&&CUR.l===5&&!anyT&&twOwned().includes('bambus');
  for(const s of BP){if(!unlocked(s))continue;
    if(s.kind==='turm'){const k=s.lv?s.type:bamboo?'bambus':towerForSlot(TOWERS.indexOf(s));if(!s.lv)opts.push({p:anyT?P.towN:P.tow1,c:TW_COST[0],f:()=>buildAt(s.i,k)});else if(s.lv<3)opts.push({p:P.towU+s.lv,c:TW_COST[s.lv],f:()=>buildAt(s.i,k)});}
    else{const pre=s.kind==='mine'?'mine':s.kind==='wall'?'wall':'sup';if(s.lv<3)opts.push({p:s.lv?P[pre+'U']+s.lv:P[pre+'N'],c:COSTS[s.kind][s.lv],f:()=>buildAt(s.i,s.kind)});}}
  if(lagerLv<3)opts.push({p:P.lager,c:LAGER_COST[lagerLv],f:upLager});
  opts.sort((a,b)=>a.p-b.p);
  // Das Wichtigste bauen; reicht das Gold nicht, nur etwas fast gleich Wichtiges, sonst sparen
  const top=opts[0];if(!top)return false;if(gold>=top.c)return top.f();
  const alt=opts.find(o=>gold>=o.c&&o.p<=top.p+1);return alt?alt.f():false;}

// Türme schießen
function twTop(s){return new THREE.Vector3(s.x,TW_H*TW_SC[s.lv-1]*(TW[s.type].top||.69),s.z+(s.type==='jade'?.25:0));}
const twRange=s=>tdStory()?tdBalance.range:TW_RANGE;
// Gleiche Ausgangswerte für Schuss und Baupanel; individuelle Zielmodifikatoren
// (Rüstung, Krit, Elementmarken, Flächentreffer) kommen erst im Kampf dazu.
function towerShotValue(k,s,lv){
  const t=TW[k];return t.dmg*twStar(k)*TW_DMG[lv-1]*(k===heroEl()?1.15:1)*totMul(s.x,s.z)*elemMul(t.q==='myt'?k:null,W().el);
}
function towerShownValue(k,s,lv){
  const d=towerShotValue(k,s,lv);
  return tdStory()?d*pwD()*tdPower()*tdBalance.tower*(1+csv('tower')):d;
}
function twInR(s){return live().filter(e=>Math.hypot(e.g.position.x-s.x,e.g.position.z-s.z)<twRange(s)).sort((a,b)=>a.g.position.z<b.g.position.z?1:-1);}
function beamOf(s){if(s.beam)return s.beam;const g=new THREE.Group();const core=new THREE.Mesh(cylG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95}));const glow=new THREE.Mesh(cylG,new THREE.MeshBasicMaterial({color:0xffc040,transparent:true,opacity:.45,depthWrite:false,blending:THREE.AdditiveBlending}));g.add(core,glow);g.userData={core,glow};scene.add(g);return s.beam=g;}
function beamUpdate(s){const b=s.beam;if(!b)return;const t=s.jt;if(phase!=='kampf'||s.type!=='jade'||!t||t.hp<=0||Math.hypot(t.g.position.x-s.x,t.g.position.z-s.z)>twRange(s)){b.visible=false;return;}
  b.visible=true;const a=twTop(s),q=epos(t);const L=a.distanceTo(q);const w=.04+.03*Math.min(2,s.ramp||0);
  [b.userData.core,b.userData.glow].forEach((m,i)=>{m.position.copy(a);m.lookAt(q);const r=i?w*3.2:w;m.scale.set(r*(1+Math.sin(T*40)*.15),r,L);});}
function twShoot(s){const k=s.type,lv=s.lv;const top=twTop(s);
  const inR=twInR(s);if(!inR.length){s.jt=null;return false;}const t=inR[0];
  if(k!=='jade'||!s.jt){
    SX('tw');
    if(!reduced.matches){
      const shape={wasser:TEX.drop,eis:TEX.flake,feuer:TEX.flame,wind:TEX.swirl,schatten:TEX.moon,erde:TEX.rock,licht:TEX.star};
      emit(top,{tex:shape[k]||strikeTex,col:twCol(k),rot:T,life:.2,size:.45,end:.9+lv*.2});
    }
  }
  const D=towerShotValue(k,s,lv);const c=twCol(k);
  if(k==='jade'){if(!s.jt||s.jt.hp<=0||!inR.includes(s.jt)){s.jt=t;s.ramp=0;}s.ramp=Math.min(2,(s.ramp||0)+.08);beamOf(s);dmgEnemy(s.jt,D*(1+s.ramp),{element:ELC[k]?k:undefined,tower:1,noCrit:1,dot:1});
    if(Math.random()<.5)emit(epos(s.jt),{n:2,col:[0xffd75a,0xffffff],spd:2.5,life:.25,size:.2,end:.05});return true;}
  emit(top,{n:1,col:0xffffff,spd:0,life:.1,size:1.2,end:1.4});emit(top,{n:4,col:c,spd:2.5,life:.3,size:.25,end:.1});
  if(k==='blitz'){let prev=top;const n=2+lv;inR.slice(0,n).forEach((e,i)=>later(()=>{if(e.hp<=0)return;const p=epos(e);zap(prev,p);prev=p;dmgEnemy(e,D*(i?.8:1),{element:ELC[k]?k:undefined,tower:1,noCrit:1});hitFx(p,false);},i*60));return true;}
  if(k==='wind'){inR.slice(0,1+lv).forEach((e,i)=>later(()=>shoot(top,e,{col:0xffffff,glow:c,size:.5,tex:TEX.swirl,sp:20,spin:12,trail:c,onHit:(o,p)=>{dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1,from:top,kb:1.5});}}),i*90));return true;}
  if(k==='bambus'){const tp=epos(t);const dir=new THREE.Vector3(tp.x-top.x,0,tp.z-top.z).normalize();const st=top.clone();st.y=1.1;
    shoot(st,null,{dir,life:twRange(s)*1.15/19,sp:19,col:0xe8d6a0,glow:c,size:.42,trail:c,tadd:false,onHit:(o,p)=>{dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1});emit(epos(o),{n:4,col:[0xe8d6a0,c],spd:2.5,life:.3,size:.25,end:.05});}});return true;}
  if(k==='kanone'){kick(.04);emit(top,{n:5,col:0x9a9a9a,spd:1.5,life:.6,size:.6,end:1.6,add:false,op:.6,drag:3});
    shoot(top,t,{col:0x2a2a30,glow:0x553366,size:.5,sp:13,add:false,trail:0x8a8a8a,tadd:false,onHit:(o,p)=>{const P=epos(o);const R=1.6+lv*.2;
      live().forEach(e=>{if(Math.hypot(e.g.position.x-P.x,e.g.position.z-P.z)<R)dmgEnemy(e,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1,from:P,kb:3+lv});});
      emit(P,{n:10,col:[0xffd75a,0xff8a2a,0xffffff],spd:5,life:.4,size:.5,end:.1});emit(P,{n:8,col:0x6a6a6a,spd:2.5,life:.8,size:.9,end:2.2,add:false,op:.55,drag:3,lift:.4});ring(o.g.position,R*.8,0xffb050);kick(.12);}});return true;}
  const tex={schuss:null,feuer:TEX.flame,wasser:TEX.drop,erde:TEX.rock,eis:TEX.flake,licht:TEX.star,schatten:TEX.moon}[k];
  shoot(top,t,{col:k==='schuss'?0xfff1c0:0xffffff,glow:c,size:k==='erde'?.9:k==='schuss'?.35:.6,tex,sp:k==='erde'?11:k==='schuss'?22:15,spin:k==='eis'?6:k==='erde'?4:0,trail:c,add:k!=='erde'&&k!=='schatten',
    onHit:(o,p)=>{const P=epos(o);
      if(k==='schuss'){dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1,from:top,kb:1.2});hitFx(P,false);}
      else if(k==='feuer'){dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1});burn(o,4*TW_DMG[lv-1],3,'tower');emit(P,{n:6,col:[c,0xffd75a],tex:TEX.flame,spd:3,life:.4,size:.4,end:.1});}
      else if(k==='wasser'){dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1,from:top,kb:4+lv});emit(P,{n:8,col:[c,0xffffff],tex:TEX.drop,spd:3.5,life:.4,size:.3,end:.1,grav:6});ring(o.g.position,1,c);}
      else if(k==='erde'){const R=1.4+lv*.2;live().forEach(e=>{if(Math.hypot(e.g.position.x-P.x,e.g.position.z-P.z)<R){dmgEnemy(e,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1});stun(e,.25+lv*.1);}});ring(o.g.position,R*.8,c);kick(.08);emit(P,{n:8,col:0xc9a26a,spd:3.5,life:.5,size:.6,end:1.6,add:false,op:.7,drag:4});}
      else if(k==='eis'){dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1});slow(o,.35+lv*.07,2);emit(P,{n:6,col:[c,0xffffff],tex:TEX.flake,spd:2.5,life:.5,size:.3,end:.1});}
      else if(k==='licht'){dmgEnemy(o,D,{element:ELC[k]?k:undefined,tower:1,noCrit:1});base.hp=Math.min(base.max,base.hp+.4*lv);healHero(.6*lv);emit(P,{n:6,col:[c,0xffffff],tex:TEX.star,spd:2.5,life:.5,size:.3,end:.1,lift:1});}
      else if(k==='schatten'){const cr=Math.random()<.3+.05*lv;dmgEnemy(o,cr?D*2.5:D,{element:ELC[k]?k:undefined,tower:1,crit:cr,noCrit:!cr});emit(P,{n:6,col:[c,0x3a1a5a],tex:TEX.moon,spd:2.5,life:.4,size:.35,end:.1,add:false,op:.8});}
    }});return true;}
function towersUpdate(dt){if(phase==='bau'){if(fightT>0&&autoBau&&state==='play'){fightT-=dt;GameIcons.setText($('#fightB'),'\u2694\ufe0f Kampf starten ('+Math.ceil(fightT)+')');if(fightT<=0)startKampf();}mkUpdate(dt);return;}
  for(const s of TOWERS){if(!s.lv||!s.obj)continue;s.cd-=dt;if(s.cd<=0){s.cd=twShoot(s)?TW[s.type].cd*TW_CD[s.lv-1]:.25;}}
  mkUpdate(dt);}
// läuft auch in Pausen: Bau-Hüpfer, Glühen, Flügel, Ring, Strahl, Wall-Leiste
function towersFx(dt){for(const s of BP){if(s.obj){const base0=s.obj.userData.sc*(s.kind==='turm'?TW_SC[s.lv-1]:(s.lv===3&&s.kind!=='mine'?1.06:1));
      if(s.pop>0){s.pop=Math.max(0,s.pop-dt);const k=1-s.pop/.45;const b=1+Math.sin(k*Math.PI)*.18*(1-k),gr=Math.min(1,k*2.5+.2);s.obj.scale.set(base0*(2-b)*gr,base0*b*gr,base0*(2-b)*gr);}
      else s.obj.scale.setScalar(base0);
      if(s.obj.userData.sails)s.obj.userData.sails.rotation.x+=dt*(1+s.lv);
      if(s.fx){if(s.fx.glow){const f=1+Math.sin(T*4+s.i)*.12;s.fx.glow.scale.setScalar((s.type==='jade'?.7+.25*(s.ramp||0):s.kind==='tot'?.6:s.lv===3?1.1:.8)*f);}
        if(s.fx.ring){s.fx.ring.rotation.z+=dt*.8;s.fx.ring.position.y=TW_H*.9+Math.sin(T*1.6)*.05;}
        if(s.fx.aura){s.fx.aura.material.opacity=.45+Math.sin(T*3+s.i)*.25;s.fx.aura.rotation.z+=dt*.5;if(Math.random()<dt*3)emit(new THREE.Vector3(s.x+rnd(-.9,.9),.3,s.z+rnd(-.9,.9)),{n:1,col:s.fx.aura.material.color.getHex(),spd:.3,life:.9,size:.18,end:.02,lift:2});}
        if(s.fx.big)s.fx.big.visible=phase==='kampf'||bauSlot===s.i;
        if(s.type==='feuer'&&s.lv>=2&&Math.random()<dt*6)emit(new THREE.Vector3(s.x+rnd(-.2,.2),TW_H*.7,s.z+rnd(-.2,.2)),{n:1,col:[0xffd75a,0xff6a1a],tex:TEX.flame,spd:.6,life:.7,size:.25,end:.05,lift:2});
        if(s.type==='blitz'&&s.lv===3&&Math.random()<dt*1.5){const p=new THREE.Vector3(s.x,TW_H*.69,s.z);zap(p,p.clone().add(new THREE.Vector3(rnd(-.8,.8),rnd(-.5,.6),rnd(-.8,.8))));}}
      if(s.kind==='mine'&&Math.random()<dt*(.6+s.lv*.5))emit(new THREE.Vector3(s.x+rnd(-.4,.4),.9,s.z+.5),{n:1,col:0xffe27a,tex:TEX.star,spd:.4,life:.8,size:.18,end:.02,lift:1.5});}
    if(s.kind==='turm')beamUpdate(s);
    s.plus.visible=phase==='bau'&&!s.lv;if(s.plus.userData.icon)s.plus.userData.icon.material.opacity=1;}
  for(const s of BP)if(s.padPop>0){s.padPop=Math.max(0,s.padPop-dt);const k=1-s.padPop/.6;s.pad.scale.setScalar(Math.max(.01,1+Math.sin(k*Math.PI)*.25*(1-k)-(1-Math.min(1,k*2.2))));}
  if(WALL.fx?.guard){
    WALL.fx.guard.visible=wallUp();
    if(wallUp())guardLights(WALL.fx.guard,wallHp/wallMax,4.22,WALL_Z,dt);
  }
  guardLights(campG?.userData.guard,base.hp/base.max,-2.08,Z_BASE+1,dt);
  wallBar.visible=!WB&&phase==='kampf'&&wallUp();if(wallBar.visible){wallBar.lookAt(camera.position);const f=wallBar.userData.fg;f.scale.x=Math.max(.001,wallHp/wallMax);f.position.x=-(1-f.scale.x)*1.5;}
  if(campG){if(lagerPop>0){lagerPop=Math.max(0,lagerPop-dt);const k=1-lagerPop/.5;const b=1+Math.sin(k*Math.PI)*.15*(1-k);campG.scale.set(2-b,b,2-b);}else campG.scale.setScalar(1);}}
function resetBuild(){gold=50+csv("buildGold");lagerLv=1;lagerLook();base.hp=base.max;phase='bau';wallHp=0;wallMax=0;wallDown=false;
  BP.forEach(s=>{if(s.obj)s.pad.remove(s.obj);clearDecor(s);s.obj=null;s.type=null;s.lv=0;s.jt=null;if(s.beam)s.beam.visible=false;});syncMk();padLooks();closeBau();}

// Antippen: Bauplatz oder Lager (kurzer Tipp, kein Ziehen)
function bpHit(cx,cy){const r=canvas.getBoundingClientRect();let best=null,bd=1e9;
  const cand=BP.filter(unlocked).map(s=>[s.i,s.x,.9,s.z]).concat([['L',0,1.2,Z_BASE+1.5]]);
  for(const [id,x,y,z] of cand){const v=new THREE.Vector3(x,y,z).project(camera);const px=r.left+(v.x+1)/2*r.width,py=r.top+(1-v.y)/2*r.height;const d=Math.hypot(cx-px,cy-py);if(d<bd){bd=d;best=id;}}
  return bd<Math.min(70,r.width*.14)?best:null;}
let tap=null;addEventListener('pointerdown',e=>{if(!e.target.closest('#app')||phase!=='bau'||state!=='play'||e.target.closest('button,select,summary,#devMenu,#anims,#lab,.card,#bau,#bv,#lvup,#fight'))return;tap={x:e.clientX,y:e.clientY,t:performance.now(),s:bpHit(e.clientX,e.clientY)};},true);
addEventListener('pointerup',e=>{if(!tap)return;const t=tap;tap=null;if(t.s===null||state!=='play')return;if(Math.hypot(e.clientX-t.x,e.clientY-t.y)>14||performance.now()-t.t>400)return;
  if(phase==='bau')openBau(t.s);});
function openBau(i){if(WB||phase!=='bau'||state!=='play')return;bauSlot=i;fightT=0;GameIcons.setText($('#fightB'),'\u2694\ufe0f Kampf starten');const s=BP[i];
  if(s&&(s.kind==='turm'||s.kind==='tot')){rangeRing.position.set(s.x,.14,s.z);rangeRing.material.color.set(0x71fff1);rangeRing.material.opacity=.96;rangeRing.scale.setScalar((s.kind==='tot'?TOT_R:twRange(s))/TW_RANGE);rangeRing.visible=true;}
  state='build';drawBau();$('#bau').style.display='flex';}
function closeBau(){$('#bau').style.display='none';rangeRing.visible=false;bauSlot=-1;if(state==='build'){state='play';if(pendLv>0){pendLv--;later(()=>offer(false),300);}}}
const qTag=q=>`<i class="qt" style="color:${hexOf(Q[q].c)}">${Q[q].n}</i>`;
function drawBau(){
  const slot=BP[bauSlot],kind=slot?.kind||'L',lv=slot?slot.lv:lagerLv;
  const title={L:'Lager',mine:'Goldmine',wall:'Holzpalisade',kas:'Kaserne',tot:'Kriegstotem',turm:'Turm'};
  const art={L:'camp',mine:'pickaxe',wall:'shield',kas:'swords',tot:'element-core',turm:'tower'};
  const cost=kind==='L'?LAGER_COST[lv]:kind==='turm'?TW_COST[lv]:COSTS[kind][lv];
  const choices=kind==='turm'?(lv?[slot.type]:twOwned()):[kind];
  const box=$('#bauC');box.className='blueprints';
  $('#bauT').textContent=title[kind]+' · '+(lv?'Stufe '+lv:'Freier Platz');
  $('#bauG').innerHTML=GameIcon('build-gold',25)+' '+gold+' Baugold';
  box.innerHTML=choices.map(k=>{
    const tower=TW[k];
    const value=n=>{
      if(!n)return 0;
      if(tower)return Math.round(towerShownValue(k,slot,n));
      if(k==='L')return 100+50*(n-1);
      if(k==='wall')return Math.round(WALL_HP[n-1]*(1+.12*(gS('wall')-1)));
      if(k==='mine')return Math.round(MINE_INC[n-1]*(1+.08*(gS('mine')-1)));
      if(k==='kas')return MK_N[n-1];
      return Math.round(100*(TOT_B[n-1]+.03*(gS('tot')-1)));
    };
    const next=Math.min(lv+1,3);
    const unit=tower?' Schaden · '+(tower.cd*TW_CD[next-1]).toLocaleString('de-DE',{maximumFractionDigits:2})+' s · Reichw. '+twRange(slot).toLocaleString('de-DE'):
      {L:' HP · '+BP.filter(s=>s.need===next).length+' Plätze auf Stufe '+next,wall:' HP',mine:' Baugold / Runde',kas:' Wachen',tot:' % Schaden für Held, Türme und Begleiter im Kreis'}[kind];
    const line=(kind==='tot'?'+':'')+(lv&&lv<3?value(lv)+' → ':'')+value(next)+unit;
    const action=lv===3?'Maximum':(lv?'Ausbauen':'Bauen')+'<br>'+GameIcon('build-gold',23)+' '+cost;
    return '<button class="blueprint" data-k="'+k+'" '+(lv===3||gold<cost?'disabled':'')+'>'+
      (tower?towerArt(k,46):GameIcon(art[kind],46))+'<span><b>'+(tower?.n||title[kind])+'</b><small>'+line+'</small></span><strong>'+action+'</strong></button>';
  }).join('')||'<p>Noch kein Bauplan vorhanden.</p>';
  box.scrollTop=0;
  box.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
    if(state!=='build'||!b.isConnected)return;
    if(kind==='L'?upLager():buildAt(bauSlot,b.dataset.k))closeBau();
  });
}

$('#bauX').onclick=closeBau;
// Bauvorlage vor dem Kampf
function towerArt(k,size){
  return '<img class="towerArt" width="'+size+'" height="'+size+'" src="img/t_'+k+'.webp" alt="">';
}
function drawBV(){$('#bvC').innerHTML=TOWERS.map((s,j)=>{const k=towerForSlot(j);return `<button class="tc" style="--c:${hexOf(Q[TW[k].q].c)}" data-i="${j}"><small>Turmplatz ${j+1} · ${s.x<0?'links':'rechts'} ${s.need<3?'vorne':'hinten'}${s.need>1?' · ab Lager '+s.need:''}</small>${qTag(TW[k].q)}${towerArt(k,62)}<strong>${TW[k].n}</strong><small>${vorlage[j]===null?'Auto-Vorschlag · ':''}antippen zum Wechseln</small></button>`;}).join('');
  $('#bvC').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const j=+b.dataset.i;{const O=twOwned();const choices=[null,...O];vorlage[j]=choices[(choices.indexOf(vorlage[j])+1)%choices.length];}saveV();drawBV();});
  $('#bvP').innerHTML=GameIcon(plan==='wirt'?'build-gold':'tower',32)+' Reihenfolge: '+(plan==='wirt'?'Wirtschaft':'Türme')+' zuerst';
  $('#bvA').textContent=autoBau?'Auto-Bau: an':'Auto-Bau: aus (manuell)';$('#bvA').classList.toggle('on',autoBau);}
const autoLbl=()=>{$('#autoBtn').textContent=autoBau?'Auto-Bau an':'Auto-Bau aus';$('#autoBtn').classList.toggle('on',autoBau);};
$('#bvBtn').onclick=()=>{if(!automationUnlocked()||state!=='play'||!devMode&&(phase!=='bau'||WB))return;closeDev();state='build';fightT=0;drawBV();$('#bv').style.display='flex';};
$('#bvA').onclick=()=>{if(!automationUnlocked())return;toggleAutoBau();drawBV();};
$('#bvP').onclick=()=>{plan=plan==='wirt'?'turm':'wirt';saveV();drawBV();};
$('#bvX').onclick=()=>{$('#bv').style.display='none';if(state==='build'){state='play';if(phase==='bau'&&autoBau){autoBuildAll();fightT=3;}}};
function toggleAutoBau(){if(!automationUnlocked()||!devMode&&(phase!=='bau'||WB))return;manualAuto=true;autoBauPref=!autoBau;autoBau=autoBauPref;saveV();autoLbl();toast(autoBau?'Auto-Bau: baut nach deiner Bauvorlage und startet den Kampf':'Manuell: Bauplatz oder Lager antippen, dann „Kampf starten“',1700);
  if(phase==='bau'&&state==='play'){if(autoBau){autoBuildAll();fightT=3;}else{fightT=0;GameIcons.setText($('#fightB'),'\u2694\ufe0f Kampf starten');}}}
$('#autoBtn').onclick=toggleAutoBau;
autoLbl();
// Modelle schon mal vorladen
loadBd('baustelle',2).catch(()=>{});loadBd('wallbau',2.45).catch(()=>{});loadBd('palisade',2.45).catch(()=>{});

/* ---------- Spiel ---------- */
let wave=0,spawnQ=[],spawnT=0,kills=0,state='play',waveT=0;
// 10 Level pro Welt, jedes Level fängt von vorn an (Lager Stufe 1). Boss in Level 5 (kleiner) und Level 10.
// n Läufer, b Brecher, w Werfer, f Flieger, e Elite, x Boss
let CUR={w:0,l:0};
function genWaves(w,l){const L=l+1,boss=L===5||L===10;let n=L<=2?3:L<=5?4:L<=8?5:6;if(w>=3&&L>=3)n++;
  const av=w===0?{b:L>=2,w:L>=3,f:L>=4,e:L>=6}:{b:1,w:1,f:L>=2||w>=2,e:L>=4};const out=[];
  for(let i=0;i<n;i++){const last=i===n-1,tot=Math.round(7+L*.9+i*2.2),wv=[];
    const nb=av.b?Math.round(tot*.14+(i>1?1:0)):0,nw=av.w&&i>0?Math.round(tot*.12):0,nf=av.f&&i>0?Math.round(tot*.12):0;let ne=av.e&&i>=n-2?(L>=9?2:1):0;
    if(boss&&last){wv.push('x',1);ne=L===10?2:0;}
    const nn=Math.max(3,tot-nb-nw-nf-ne*3-(boss&&last?Math.round(tot*.3):0));
    wv.push('n',nn);if(nb)wv.push('b',nb);if(nw)wv.push('w',nw);if(nf)wv.push('f',nf);if(ne)wv.push('e',ne);out.push(wv);}
  return out;}
let WAVES=genWaves(0,0);
const LVM=()=>1+CUR.l*.06;   // innerhalb der Welt wird jedes Level etwas härter
const WCODE={n:'normal',b:'brecher',w:'werfer',f:'flieger',e:'elite',x:'boss'};
let worldBusy=false;
async function setWorld(i,init=true){if(worldBusy)return;worldBusy=true;clearWarmEnemies();WI=(i+8)%8;try{localStorage.setItem('be_welt',WI);}catch(e){}weltLbl();toast('\ud83c\udf0d '+W().n+' lädt …',1200);
  enemies.splice(0).forEach(e=>scene.remove(e.g));spawnQ.length=0;buildGround();try{await Promise.all([preloadEnemies(WI),floorReady]);warmEnemies();}finally{worldBusy=false;}if(lab){labSpawn();return;}if(init)startGame();}
// Shader der neuen Gegner vorab bauen, damit der Kampf nicht ruckelt
function warmEnemies(){
  clearWarmEnemies();
  const G=new THREE.Group();
  try{
    for(const t of Object.keys(ROLE)){
      const M=enInst(t);if(!M)continue;
      warmPool.set(WI+':'+t,M);G.add(M.o);
    }
    G.position.set(0,-30,0);scene.add(G);renderer.compile(scene,camera);
  }catch(e){clearWarmEnemies();console.warn(e);}
  finally{G.removeFromParent();G.clear();}
}

// Der Vorspann hält die Simulation an. Die Gegner bleiben an ihrem echten Standort.
// Seitliche Kamerafahrt, Augenhöhe und Abstand je Wächter
const bossFraming=[[1.6,1.04,2.86],[-2,.84,3.15],[1.3,1,3.45],[-1.4,.74,3.1],
  [2,.86,3.2],[-2.2,1.1,2.85],[1.8,.93,3.2],[-1.6,.96,3.75]];
// Beim Auftritt schließt sich das Siegel, beim Sieg löst es sich auf.
function guardianSeal(e,release){
  if(reduced.matches||!KIT[e.el])return;
  const center=e.g.position.clone(),radius=clamp((e.mh||2)*e.s0*.52,1,3);
  // Auch bei gleichzeitigem Levelaufstieg Platz im Sprite-Pool freihalten.
  const count=e.mini?5:8;
  while(parts.length+count>particleLimit()){
    const index=parts.findIndex(q=>!q.center);
    if(index<0)break;
    recycleSprite(parts.splice(index,1)[0].s);
  }
  for(let i=0;i<count&&parts.length<particleLimit();i++){
    const solid=e.el==='erde'||e.el==='schatten';
    const s=spr(!solid,TEX[KIT[e.el].tex]);
    s.material.color.set(solid?0xffffff:ELC[e.el]);
    const q={s,center,radius,release,angle:i*Math.PI*2/count,t:1,T:1};
    moveSeal(q,0);parts.push(q);scene.add(s);
  }
}
function moveSeal(q,k){
  const {s,center,radius,release}=q;
  const a=q.angle+2*k,r=radius*(release?.3+k*1.35:1.55-k);
  s.position.set(center.x+r*Math.cos(a),center.y+radius*(release?.3+2*k:1.8-1.6*k),center.z+r*Math.sin(a));
  s.scale.setScalar(radius*(.18+.16*Math.sin(k*Math.PI)));
  s.material.rotation=a;s.material.opacity=1-k*k;
}
function bossFlair(p,h){
  const el=W().el,c=ELC[el];
  const burst=(x,y,n,spd,lift,col=c)=>emit(p.clone().add(new THREE.Vector3(x,y,0)),{n,col,spd,lift,life:.82,size:.45,end:.04});
  switch(el){
    case 'blitz':
      for(const s of [-1,1])zap(p.clone().add(new THREE.Vector3(s*2,8,0)),p.clone().add(new THREE.Vector3(s*1.75,.2,0)),c);
      break;
    case 'feuer':burst(0,.1,42,6,1.7,[c,0xffcb40]);break;
    case 'wasser':for(const s of [-1,1])burst(s*h*.48,.2,24,5,1.3,[c,0xffffff]);break;
    case 'erde':ring(p,5,c);burst(0,.1,30,4,0,0xffbd78);break;
    case 'eis':burst(0,h*1.2,46,5,-1.2,[c,0xffffff]);break;
    case 'wind':wormDust(p,22,true);ring(p,4,0xffcd86);break;
    case 'licht':ring(p,6,c);burst(0,h*.6,50,6,0);break;
    case 'schatten':for(const s of [-1,0,1])burst(s*h*.42,h*.68,12,2,.6);break;
  }
  SX(el);
}
// Die acht Kulissen teilen sich eine Textur. Nur die Nahaufnahme nutzt sie.
let realmMap=null;
function prepareRealms(){
  if(realmMap||reduced.matches||autoF)return;
  realmMap=new THREE.TextureLoader().load('img/waechter.webp');
  realmMap.colorSpace=THREE.SRGBColorSpace;
  realmMap.minFilter=THREE.LinearFilter;
  realmMap.generateMipmaps=false;
}
const contact=new THREE.Mesh(new THREE.PlaneGeometry(1,1),
  new THREE.MeshBasicMaterial({map:softTex,color:0x100924,transparent:true,opacity:.8,depthWrite:false}));
contact.rotation.x=-Math.PI/2;
function realmView(shot,on,h){
  if(!on){
    if(shot.backdrop){
      scene.background=shot.backdrop;shot.backdrop=null;
      worldG.visible=true;scene.remove(contact);
    }
    return;
  }
  if(!realmMap?.image?.width)return;
  if(!shot.backdrop){
    shot.backdrop=scene.background;
    worldG.visible=false;
    scene.background=realmMap;
    contact.position.copy(shot.e.g.position);contact.position.y=.01;
    contact.scale.set(h*1.65,h,1);scene.add(contact);
  }
  const w=Math.min(1,camera.aspect)*.98,l=Math.min(1,1/camera.aspect)*.98;
  realmMap.repeat.set(w/4,l/2);
  realmMap.offset.set((WI%4+(1-w)/2)/4,(1-Math.floor(WI/4)+(1-l)/2)/2);
}
let kongShot=null;
const challenge=[
  'Wer klopft da in meinem Takt?', 'Ein Funke reicht mir noch!',
  'Hörst du, was die Tiefe singt?', 'Keiner rührt das Seil an!',
  'Hinter mir schläft der Frost.', 'Fang mich unter dem Sand!',
  'Wie nah wagst du dich ans Licht?', 'Drei Schläge? Ich höre nur zwei.'
];
function kongEntrance(e){
  if(!STORY?.ch||WB||ARENA||lab||reduced.matches||autoF||state!=='play'||kongShot)return;
  const panel=document.createElement('button');
  panel.id='kongShot';
  const world=W(),color=ELC[world.el];
  panel.style.setProperty('--aura','#'+color.toString(16).padStart(6,'0'));
  panel.innerHTML='<small>'+world.n.toUpperCase()+'</small><strong>'+world.nm.boss+'</strong><em>„'+challenge[WI]+'“</em><span>'+(e.mini?'Zwischenboss':'Wächter · 3 Phasen')+' · Tippen zum Überspringen</span>';
  const app=$('#app');app.appendChild(panel);app.classList.add('showKong');
  kongShot={e,panel,time:0,pos:camera.position.clone(),target:camTgt.clone(),bar:e.hb.visible,visible:e.g.visible};
  e.g.visible=true;
  e.hb.visible=false;
  panel.onclick=()=>endKong(true);
}
function endKong(hint=false){
  if(!kongShot)return;
  const {panel,pos,target,e,bar,visible}=kongShot;
  realmView(kongShot,false);
  e.g.visible=visible;
  panel.remove();$('#app').classList.remove('showKong');
  e.hb.visible=bar;camera.position.copy(pos);camera.lookAt(target);kongShot=null;
  if(hint)toast(WI===0?'Weich dem roten Kreis aus!':W().hint,2800);
}
function showKong(dt){
  const shot=kongShot,{e,pos,target}=shot;
  if(e.hp<=0||state!=='play'||!STORY||reduced.matches){endKong();return;}
  shot.time+=dt;
  const t=shot.time;
  if(t>=1.85){endKong(true);return;}
  const p=e.g.position;
  const ease=x=>x*x*(3-2*x);
  const a=ease(clamp(Math.min(t/.42,(1.85-t)/.52),0,1));
  const h=(e.mh||1.5)*e.s0;
  realmView(shot,a>.91,h);
  const [pan,eye,distance]=bossFraming[WI];
  camera.position.copy(pos).lerp(new THREE.Vector3(p.x+pan*(1-t),p.y+h*eye,p.z+h*distance),a);
  camera.lookAt(target.clone().lerp(p.clone().setY(h*.50),a));
  if(t>=.43&&!shot.struck){
    shot.struck=true;eSwing(e,'atk',.85);
    guardianSeal(e,false);bossFlair(p,h);
  }
  // Bewegung nur für die Kamera. Bodenposition und Trefferfläche bleiben gleich.
  const beat=Math.sin(Math.PI*clamp((t-.18)/1.25,0,1));
  const sweep=[.04,.16,.22,.02,.08,.19,.12,.17][WI];
  camera.translateX(sweep*beat*Math.sin(t*5));
  camera.translateZ(-beat*h*(WI===0||WI===3||WI===4?.12:.06));
  enAnim(e,dt);visualFx(dt);partsUpdate(dt);portalAnim(dt);
}
// Nur eigene Geometrien und Materialien freigeben. Blitzsegmente teilen cylG.
function releaseMesh(m){
  if(!m)return;
  scene.remove(m);
  m.geometry.dispose();
  m.material.dispose();
}
function releaseFx(f){
  if(!f.mats){releaseMesh(f.o);return;}
  scene.remove(f.o);
  f.mats.forEach(m=>m.dispose());
}
function recycleSprite(s){s.removeFromParent();ppool.push(s);}
function clearBattleEffects(){
  for(const lane of Object.values(lanes)){lane.active=lane.pending=null;lane.cooldown=0;}
  $('#titanTrack').hidden=true;$('#bossLife').hidden=true;clearTimeout(toast.t);$('#toast').style.opacity=0;
  endGuide();closeDev();hideMoveHint();$('#bv').style.display='none';$('#bau').style.display='none';rangeRing.visible=false;bauSlot=-1;
  timers.length=0;
  clearZones();clearBlades();
  cpClear();
  releaseMesh(klDisc);klDisc=klC=null;
  for(const list of [fields,risers,pillars])list.splice(0).forEach(f=>releaseMesh(f.o));
  marks.splice(0).forEach(m=>{releaseMesh(m.o);releaseMesh(m.r);});
  fx.splice(0).forEach(releaseFx);
  bills.splice(0).forEach(b=>{scene.remove(b.s);b.s.material.dispose();});
  fallers.splice(0).forEach(f=>{releaseMesh(f.marker);recycleSprite(f.s);});
  for(const list of [parts,eshots])list.splice(0).forEach(q=>recycleSprite(q.s));
  for(const list of [bolts,projs])list.splice(0).forEach(b=>{
    recycleSprite(b.core||b.s);recycleSprite(b.halo||b.h);scene.remove(b.o);
  });
  nums.splice(0).forEach(n=>{n.el.remove();npool.push(n.el);});
}
function finishAfter(win,delay){
  const run=STORY;
  setTimeout(()=>{if(STORY===run)storyFinish(win);},delay);
}
function startGame(arena=false){manualAuto=false;impactReady=shake=hitStop=0;endKong();$('#hint').style.opacity=0;camTgt.set(0,0,Z_BASE-10);clearBattleEffects();hero.slowT=0;hero.push=null;
  enemies.splice(0).forEach(e=>scene.remove(e.g));timers.length=0;base.hp=base.max;hero.hp=hero.max;hero.dead=0;hero.ult=0;hero.s1=0;kills=0;wave=0;state='play';
  hero.obj.position.set(0,0,Z_BASE-5);hero.face=Math.PI;hero.obj.rotation.y=Math.PI;camTgt.set(0,0,Z_BASE-10);camera.position.set(0,24,Z_BASE+10);camera.lookAt(camTgt);
  bossClear();
  play('idle',.1,{restart:true});resetAbil();resetBuild();if(!arena)startBau();else gold=0;$('#over').style.display='none';
}
function leadGroup(){
  if(!firstChapter()||ARENA||lab||spawnQ.includes('boss'))return '';
  const group=wave===2?['brecher','Brecher vorn']:
    wave===3?['flieger','Flieger im Anflug']:
    wave>=4?['elite','Elite vorn']:null;
  if(!group||!spawnQ.includes(group[0]))return '';
  const lead=group[0];
  spawnQ.sort((a,b)=>Number(b===lead)-Number(a===lead));
  return group[1];
}
function nextWave(){
  wave++;SX('wave');spawnQ=[];
  if(PORTAL&&!WB)PORTAL.pulse=1;
  const w=WAVES[wave-1];
  for(let i=0;i<w.length;i+=2){
    const c=w[i];let n=w[i+1];
    if(c!=='x'&&c!=='e')n=Math.round(n*WMOD[WI].n*(WI===7&&c==='n'?1.5:1));
    for(let k=0;k<n;k++)spawnQ.push(WCODE[c]);
  }
  spawnQ.sort(()=>Math.random()-.5);
  const bi=spawnQ.indexOf('boss');
  if(bi>=0){spawnQ.splice(bi,1);spawnQ.push('boss');}
  const cue=bi>=0?'\ud83d\udc79 Boss: '+W().nm.boss+'!':leadGroup();
  spawnT=1.2;
  toast('Welle '+wave+(cue?' · '+cue:''));
  GameIcons.setText($('#wave'),lvTag()+' · '+wave+'/'+WAVES.length);
}
function nearest(p,max){let b=null,bd=max*max;for(const e of enemies){if(e.hp<=0||e.under)continue;const d=(e.g.position.x-p.x)**2+(e.g.position.z-p.z)**2;if(d<bd){bd=d;b=e;}}return b;}
function handPos(){const v=new THREE.Vector3();if(hero.staff){_ax.set(0,1,0).applyQuaternion(hero.staff.quaternion);return v.copy(hero.staff.position).addScaledVector(_ax,hero.staffL*.93);} // Schüsse kommen aus dem Kristall
  if(hero.hand)hero.hand.getWorldPosition(v);else v.copy(hero.obj.position).setY(1.2);return v;}
function SX(k){try{window.SFX&&SFX.fx&&SFX.fx(k);}catch(e){}}
const timers=[];function later(fn,ms){timers.push({t:ms/1000,fn});}
function timersUpdate(dt){for(let i=timers.length-1;i>=0;i--){const x=timers[i];if(!x)continue;x.t-=dt;if(x.t<=0){timers.splice(i,1);x.fn();}}}
function busy(){return hero.lock>0;}
// Angriff nur mit dem Oberkörper, Beine laufen weiter
function upperShot(k,speed=1.6){const a=hero.up[k];if(!a)return;if(hero.upA&&hero.upA!==a)hero.upA.stop();a.reset();a.setEffectiveTimeScale(speed);a.setEffectiveWeight(0);a.play();hero.upA=a;hero.upT=0;hero.upD=a.getClip().duration/speed;}
function upperUpdate(dt){const a=hero.upA;if(!a)return;hero.upT+=dt;const t=hero.upT;
  // Anteil Arm-Animation: 0,1 s rein, halten bis kurz nach dem Wurf, dann 0,35 s weich zurück in den Laufschwung
  const IN=.1,HOLD=.36,OUT=.35;let k=t<IN?t/IN:t<HOLD?1:Math.max(0,1-(t-HOLD)/OUT);k=k*k*(3-2*k);const sh=k*.96;
  a.setEffectiveWeight(sh/(1-sh));if(t>=HOLD+OUT){a.stop();hero.upA=null;}}
function oneShot(k,speed=1){if(hero.upA){hero.upA.stop();hero.upA=null;}const d=play(k,.12,{restart:true,speed});hero.lock=d*.92;return d;}

const camTgt=new THREE.Vector3(0,0,0);
// Held bleibt im Spielfeld (Story) bzw. in der runden Arena (Weltboss)
function palisade(p,pz0){if(!wallUp()||WB||lab)return;const W0=WALL_Z-.5,W1=WALL_Z+.5;if(Math.abs(p.x)<GATE_HW-.28)return;
  if(pz0<=W0&&p.z>W0)p.z=W0;else if(pz0>=W1&&p.z<W1)p.z=W1;else if(pz0>W0&&pz0<W1&&p.z>W0&&p.z<W1)p.z=pz0<WALL_Z?W0:W1;}
function keepIn(p){if(ARENA){const dx=p.x-ARENA.x,dz=p.z-ARENA.z,d=Math.hypot(dx,dz),R=ARENA.r-.8;if(d>R){p.x=ARENA.x+dx/d*R;p.z=ARENA.z+dz/d*R;}return;}arClamp(p,.45);}
function moveSpeed(h){return 4.6*ST.move*(h.slowT>0?.55:1);}
function heroUpdate(dt){
  const h=hero,o=h.obj;
  // Aufstehen startet schon während der 4 s Ausfallzeit: kurz liegen, dann langsam (1,3 s) hoch
  if(h.dead>0){h.dead-=dt;const RISE=1.3;
    if(h.dead<=RISE&&!h.rising){h.rising=1;play('fall',.15,{restart:true,speed:-(2.0-.9)/RISE,from:2.0});}
    if(h.dead<=0){h.dead=0;h.rising=0;h.hp=h.max;hero.lock=0;toast('Held wieder bereit · volle HP');}return;}
  h.lock=Math.max(0,h.lock-dt);h.atkCd-=dt;h.s1=Math.max(0,h.s1-dt);h.slowT=Math.max(0,(h.slowT||0)-dt);h.rootT=Math.max(0,(h.rootT||0)-dt);if(h.rootT>0&&Math.random()<dt*10)emit(o.position.clone().setY(.25),{n:1,col:[0x8a6a45,0xc9a26a],tex:TEX.rock,spd:1.2,life:.4,size:.3,end:.5,add:false});if(h.slowT>0&&Math.random()<dt*6)emit(o.position.clone().setY(.4),{n:1,col:0x9fe8ff,tex:TEX.flake,spd:.5,life:.6,size:.3,end:.05,lift:.5});
  let mx=joy.x,mz=joy.y;if(keys.a||keys.arrowleft)mx=-1;if(keys.d||keys.arrowright)mx=1;if(keys.w||keys.arrowup)mz=-1;if(keys.s||keys.arrowdown)mz=1;
  if((mx||mz)&&!firstGuide)hideMoveHint();
  let l=Math.hypot(mx,mz);const held=joy.id!==null||keys.a||keys.d||keys.w||keys.s||keys.arrowleft||keys.arrowright||keys.arrowup||keys.arrowdown;
  // Auto-Kampf: läuft zum nächsten Gegner, weicht bei wenig HP vor Gruppen zurück, nutzt das Tor in der Palisade
  if(!held&&autoF&&(phase==='kampf'||WB)&&h.state!=='cast'&&!lab){const p=o.position,t=nearest(p,40);let tx=null,tz=null,flee=false;
    if(t){tx=t.g.position.x;tz=t.g.position.z;const near=enemies.filter(e=>e.hp>0&&!e.under&&Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z)<2).length;flee=near>=3&&h.hp<h.max*.45;
      if(tdStory()){
        // An der vorderen Turmreihe Stellung beziehen, Vorstöße nur innerhalb
        // ihrer Reichweite. Durchbrecher hinter dem Wall bleiben angreifbar.
        const front=TOWERS.some(s=>s.lv&&s.need<3)?WALL_Z-4.1:WALL_Z-2;
        tx=Math.max(-2.7,Math.min(2.7,tx));tz=Math.max(front,tz);
        if(t.g.position.z<front-4.6){tx=0;tz=front; }
        if(flee){tx=0;tz=WALL_Z+1.5;flee=false;}
      }
    }
    else if(!WB){tx=0;tz=WALL_Z+3;}
    if(tx!==null){if(!WB&&wallUp()&&(p.z-WALL_Z)*(tz-WALL_Z)<0&&Math.abs(p.x)>.45){tx=0;tz=WALL_Z+(p.z>WALL_Z?.9:-.9);}
      const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz)||1;if(flee){mx=-dx/d;mz=-dz/d;l=1;}else if(d>(t?(tdStory()&&t.g.position.z<WALL_Z-8?.65:4.6):1.2)){mx=dx/d;mz=dz/d;l=1;}}
    const dd=dodgeDir(p);if(dd){mx=dd.x;mz=dd.z;l=1;}else if(l>.18&&dangerAt(p.x+mx/l*1.3,p.z+mz/l*1.3)){mx=0;mz=0;l=0;}}
  // Richtung: nur bei klarer Auslenkung neu setzen, sonst letzte Richtung halten (Finger kreuzt beim Umdrehen die Mitte)
  if(l>.18){h.dx=mx/l;h.dz=mz/l;h.go=.18;}
  else if(held&&h.state==='run')h.go=.12;
  else h.go=0;
  const moving=h.go>0&&h.dx!=null&&h.state!=='cast'&&!(h.rootT>0);
  if(moving){const sp=moveSpeed(h);const pz0=o.position.z;o.position.x+=h.dx*sp*dt;o.position.z+=h.dz*sp*dt;keepIn(o.position);palisade(o.position,pz0);h.face=Math.atan2(h.dx,h.dz);
    const motion=ride?'idle':'run';
    if(h.state!==motion){h.lock=0;play(motion,.2,{speed:ride?1:curModel==='ente'?1.42:curModel==='panda'?1.17:1.25});}}
  else if(!busy()&&h.state!=='idle')play('idle',.3);
  // Ziel suchen und automatisch angreifen
  const t=nearest(o.position,6.5);
  if(t&&!moving){h.face=Math.atan2(t.g.position.x-o.position.x,t.g.position.z-o.position.z);}
  if(t&&h.atkCd<=0){const d=Math.hypot(t.g.position.x-o.position.x,t.g.position.z-o.position.z);
    if(d<1.6+t.r){if(!moving)oneShot('melee',1.5);else upperShot('melee',1.7);h.atkCd=.75/(ST.aspd*(1+csv('aspd')));later(()=>{if(t.hp>0){const p=t.g.position.clone().setY(.6*t.s0);dmgEnemy(t,16,{from:o.position,kb:4,heavy:1,basic:1});hitFx(p,true);ring(t.g.position,1,0xffffff);kick(moving?.08:.18);}},240);}
    else{if(!moving)oneShot('shoot',1.6);else upperShot('shoot',1.8);h.atkCd=.9/(ST.aspd*(1+csv('aspd')));later(()=>{if(hero.dead>0)return;const from=handPos();fireBolt(from,t);},moving?260:330);}}
  // Staubwolken beim Laufen
  if(moving&&!ride){h.dustT-=dt;if(h.dustT<=0){h.dustT=.11;emit(o.position.clone().setY(.15),{n:1,col:0xe6cf9a,spd:.6,life:.45,size:.45,end:2.2,add:false,op:.45,drag:3,lift:.3});}}
  // Drehen
  let dr=h.face-o.rotation.y;dr=Math.atan2(Math.sin(dr),Math.cos(dr));o.rotation.y+=dr*(1-Math.exp(-dt*19));
  // Kamera folgt
  const ax=ARENA?ARENA.x:0;const tgt=new THREE.Vector3(ax+(o.position.x-ax)*.5,0,o.position.z-5);camera.position.lerp(new THREE.Vector3(ax+(tgt.x-ax)*.6,24,tgt.z+20),1-Math.exp(-dt*6));camTgt.lerp(tgt,1-Math.exp(-dt*6));camera.lookAt(camTgt);if(shake>0&&!reduced.matches){camera.position.x+=rnd(-1,1)*shake*.35;camera.position.y+=rnd(-1,1)*shake*.25;camera.rotation.z+=rnd(-1,1)*shake*.02;shake=Math.max(0,shake-dt*2.2);}
  sun.position.set(o.position.x+6,14,o.position.z+6);sun.target.position.copy(o.position);
}
function hurtHero(n){const h=hero;if(h.dead>0||lab)return;if(WB&&WB.over)return;if(STORY&&STORY.cs&&Math.random()<csv('dodge')){dmgNum(h.obj.position.clone().setY(2.2),'Ausgewichen','gd');return;}n=n/pwH();h.hp-=n;SX('hurt');
  if(STORY&&n>=1)dmgNum(h.obj.position.clone().setY(2.6),'−'+Math.ceil(n),'beHit');if(h.hp<=0&&WB){h.hp=0;h.dead=99;h.lock=99;WB.over=1;oneShot('fall',1.5);toast('\ud83d\udc80 Besiegt! Der Kampf ist vorbei.',2000);const match=WB;setTimeout(()=>{if(match===WB)wbFinish(false);},2200);return;}if(h.hp<=0){h.hp=0;h.dead=4;h.lock=4;oneShot('fall',1.5);toast('Erschöpft · 4 Sekunden');return;}
  if(!busy()&&h.state!=='run')oneShot('hit',1.4);}


// Helden-Kit je Element: aktiver Skill + Ultimate (gehört dem Helden, nicht dem Konto)
const KIT={blitz:{s:'Donnerschlag',si:'\u26a1',u:'Gewittersturm',ui:'\u26c8\ufe0f',tex:'bolt'},feuer:{s:'Feuerstoß',si:'\ud83d\udd25',u:'Feuerregen',ui:'\ud83c\udf0b',tex:'flame'},wasser:{s:'Wasserbombe',si:'\ud83d\udca7',u:'Tsunami',ui:'\ud83c\udf0a',tex:'drop'},erde:{s:'Felswurf',si:'\ud83e\udea8',u:'Erdbeben',ui:'\ud83c\udfd4\ufe0f',tex:'rock'},
 eis:{s:'Eissplitter',si:'\u2744\ufe0f',u:'Blizzard',ui:'\ud83c\udf28\ufe0f',tex:'flake'},wind:{s:'Windstoß',si:'\ud83d\udca8',u:'Tornado',ui:'\ud83c\udf2a\ufe0f',tex:'swirl'},licht:{s:'Lichtblitz',si:'\u2728',u:'Himmelslicht',ui:'\ud83c\udf1f',tex:'star'},schatten:{s:'Schattenhieb',si:'\ud83c\udf11',u:'Mondfinsternis',ui:'\ud83c\udf18',tex:'moon'}};
function kitFx(el,e,p,big){const c=ELC[el];if(el==='feuer')burn(e,8,3);else if(el==='eis')slow(e,.5,2.5);else if(el==='erde')stun(e,big?1.2:.7);else if(el==='licht')e.markT=4;else if(el==='wasser')slow(e,.45,2);else if(el==='schatten')e.markT=Math.max(e.markT||0,3);
  emit(p,{n:big?10:6,col:[c,0xffffff],tex:TEX[KIT[el].tex],spd:big?5:3.5,life:.45,size:.4,end:.1,add:el!=='erde'&&el!=='schatten'});}
let kitShown='';function kitLabels(){const el=heroEl();const name=el==='feuer'?'Feuerregen':el==='wasser'?'Tsunami':STORY?.duo?.name||'',id=el+name;if(kitShown===id)return;kitShown=id;const K=KIT[el];$('#sk1').firstChild.textContent=K.si;$('#sk1').childNodes[1].textContent=' '+K.s;$('#ult').firstChild.textContent=K.ui;$('#ult').childNodes[1].textContent=' '+(name||K.u);const IM={blitz:['kette','spatz'],feuer:['ring','meteor'],wasser:['strahl','flut'],erde:['hagel','stoss'],eis:['zapfen','nova'],wind:['pfeil','klinge'],licht:['lanze','sonne'],schatten:['dolch','schwarm']}[el];if(IM){$('#sk1').style.setProperty('--im','url(img/ab_'+IM[0]+'.webp)');$('#ult').style.setProperty('--im','url(img/ab_'+IM[1]+'.webp)');$('#sk1').classList.add('art');$('#ult').classList.add('art');}}
function skill1(){if(hero.dead>0||hero.s1>0||state!=='play')return;const ts=enemies.filter(e=>e.hp>0).sort((a,b)=>a.g.position.distanceTo(hero.obj.position)-b.g.position.distanceTo(hero.obj.position)).slice(0,5);if(!ts.length){toast('Kein Gegner in Reichweite');return;}
  hero.s1=hero.s1Max;chargeLight(false);oneShot('shoot',1.4);const kel=heroEl();if(kel!=='blitz'){later(()=>{const fr=handPos();ts.forEach((e,i)=>later(()=>shoot(fr,e,{col:0xffffff,glow:ELC[kel],size:.75,tex:TEX[KIT[kel].tex],sp:16,spin:kel==='wind'||kel==='eis'?8:0,trail:ELC[kel],onHit:(o,p)=>{dmgEnemy(o,40,{element:kel,from:hero.obj.position,kb:kel==='wind'?6:3,heavy:1});kitFx(kel,o,p,false);ring(o.g.position,1.2,ELC[kel]);kick(.1);}}),i*70));emit(fr,{n:1,col:0xffffff,spd:0,life:.12,size:2.2,end:1.4});},280);return;}
  later(()=>{let prev=handPos();ts.forEach((e,i)=>{const p=e.g.position.clone().setY(.6);later(()=>{zap(prev,p);prev=p;dmgEnemy(e,40,{element:kel,from:hero.obj.position,kb:3,heavy:1});hitFx(p,true);ring(p,1.3,0xffe45c);kick(.12);},i*70);});emit(handPos(),{n:1,col:0xffffff,spd:0,life:.12,size:2.2,end:1.4});},280);}
// Acht Bahnen im vorhandenen Partikelbudget, ohne Einfluss auf Treffer.
function castCrown(el){
  if(reduced.matches)return;
  for(let i=0;i<8&&parts.length<particleLimit();i++){
    const solid=el==='erde'||el==='schatten',s=spr(!solid,TEX[KIT[el].tex]);
    s.material.color.set(solid?0xffffff:ELC[el]);
    s.material.opacity=.9;
    const life=el==='blitz'?.85:.68;
    const q={s,t:life,T:life,sign:el,angle:i*Math.PI/4,odd:i%2};
    moveSign(q,0);parts.push(q);scene.add(s);
  }
}
function moveSign(q,t){
  const {s,sign,angle,odd}=q,p=hero.obj.position;
  const arc=Math.sin(t*Math.PI);
  let a=angle,r=1.35,y=.35,spin=0;
  switch(sign){
    case 'blitz':r=1.6-t;y=2.6*(1-t)+.3+odd*.45;spin=odd?.32:-.32;break;
    case 'feuer':a+=t*2;r-=t*.7;y+=t*(2.5+odd);break;
    case 'wasser':a+=t*3;r+=.4*arc;y+=arc*(1.4+Math.cos(angle));spin=-a;break;
    case 'erde':r+=t*.5;y+=arc*(odd?1.35:.7);spin=t*4;break;
    case 'eis':r+=arc*.38;y+=2.6*(1-t)+odd*.65;spin=-t*2;break;
    case 'wind':a+=t*6;r=.65+1.15*t;y+=t*2.7+odd*.45;spin=-a;break;
    case 'licht':r=.72+arc*.85;y+=1.45+Math.sin(a)*r;break;
    case 'schatten':a+=t*(odd?3:-3);r=1.9-1.6*t;y+=odd?1.6-t:t;spin=a;break;
  }
  s.position.set(p.x+r*Math.cos(a),p.y+y,p.z+(sign==='licht'?-.25:r*Math.sin(a)));
  s.material.rotation=spin;s.material.opacity=.9*(1-t*t*t);
  s.scale.setScalar(.44+.32*arc);
}
// Nur Story-Paare. Die normale Ultimate behält Zielwahl und Trefferzeit.
function duetIntro(d){
  const el=document.createElement('div');
  el.className='duetCue';
  el.innerHTML='<img alt="" src="'+d.portraits[0]+'"><b>'+d.name+'</b><img alt="" src="'+d.portraits[1]+'">';
  $('#app').appendChild(el);
  setTimeout(()=>el.remove(),1050);
  if(d.key==='schimpanse')healHero(hero.max*.3);
}
function duetHit(d,e,p,from){
  if(d.key==='pinguin')stun(e,1.2);
  if(d.key==='otter')slow(e,.55,3);
  if(reduced.matches)return;
  if(d.key==='hase'){if(from.distanceToSquared(p)>.01)zap(from,p,ELC.blitz);return;}
  const el=HERO_EL[d.partner],c=ELC[el];
  emit(p,{tex:TEX[KIT[el].tex],n:5,col:c,spd:5,life:.55,size:.62,end:.08,
    lift:d.key==='erdmann'?2:.45,grav:d.key==='schimpanse'?9:1});
}
// Nur der sichtbare Weg variiert. Das Ziel und die Trefferzeit bleiben fest.
function ultimatePath(f,k){
  const p=f.s.position,q=f.to,t=1-k,arc=Math.sin(k*Math.PI);
  p.copy(q);
  if(reduced.matches){p.y+=t;return;}
  switch(f.element){
    case 'feuer':p.x+=3*t;p.y+=10*(1-k*k);p.z-=2*t;break;
    case 'wasser':p.z-=6*t;p.y+=2.4*arc;p.x+=arc*f.side;break;
    case 'erde':p.y+=2.6*arc;p.x+=f.side*t*1.6;break;
    case 'eis':p.x+=f.side*(2*t+.45*Math.sin(k*6.28));p.y+=6*t;break;
    case 'wind':p.x+=2*t*Math.cos(k*9);p.z+=2*t*Math.sin(k*9);p.y+=4*t;break;
    case 'licht':p.y+=9*t;f.s.scale.set(1.3,1.6+3*arc,1);break;
    case 'schatten':p.x+=f.side*3*t*Math.cos(k*5);p.z+=3*t*Math.sin(k*5);p.y+=1.2*arc;break;
  }
  f.s.material.rotation=k*(f.element==='wind'?6:f.element==='licht'?0:1.2)*f.side;
  if(f.t>=f.nextTrail&&k<1){
    f.nextTrail=f.t+(busyScene()?.095:.055);
    emit(p,{col:ELC[f.element],spd:.3,life:.24,size:.6,end:.1});
  }
}
function stormHit(e,p,full){
  if(full&&!reduced.matches){
    zap(p.clone().setY(9).add(new THREE.Vector3(rnd(-1,1),0,rnd(-1,1))),p,ELC.blitz);
    if(e.type==='boss')zap(p.clone().setY(9),p,0xffffff);
    ring(p,1.6,ELC.blitz);
  }
  emit(p,{tex:TEX.bolt,col:0xfff49c,size:full?1.9:1,end:.15,life:.32});
}
function ult(){if(hero.dead>0||hero.ult<100||state!=='play')return;hero.ult=0;if(!reduced.matches)kick(.19);chargeLight(true);oneShot('cast',1.3);SX('ult');const kel=heroEl();SX(kel);castCrown(kel);
  const duo=STORY?.duo;
  let previous=hero.obj.position.clone().setY(1);
  if(duo)duetIntro(duo);
  const strike=(e,p)=>{
    dmgEnemy(e,(e.type==='boss'?120:60)*(duo?1.5:1),{element:kel,heavy:1});
    if(duo){duetHit(duo,e,p,previous);previous=p;}
  };
  if(kel!=='blitz'){
    later(()=>{
      const c=ELC[kel];
      live().forEach((e,i)=>later(()=>{
        if(e.hp<=0)return;
        const q=e.g.position.clone(),solid=kel==='erde'||kel==='schatten';
        const r=spr(!solid,TEX[KIT[kel].tex]);
        r.material.color.set(solid?0xffffff:c);r.scale.setScalar(1.6);
        const f={s:r,element:kel,side:i%2?1:-1,nextTrail:0,to:q.clone().setY(.4),t:0,T:.45,done:()=>{
          const p=q.clone().setY(.5);
          if(e.hp>0){strike(e,p);kitFx(kel,e,p,true);}
          if(!reduced.matches&&(!busyScene()||i%3===0||e.type==='boss'))ring(q,1.6,c);
          emit(p,{tex:strikeTex,col:c,size:.65,end:2.1,life:.23});
        }};
        ultimatePath(f,0);scene.add(r);fallers.push(f);
      },i*40));
      kick(.6);flashScreen(.45);

    },700);
    emit(hero.obj.position.clone().setY(1.2),{n:18,col:[ELC[kel],0xffffff],spd:4,life:.8,size:.3,end:.1,lift:1.2,drag:1.5});return;
  }
  later(()=>{
    let boltsLeft=busyScene()?3:6;
    for(const e of enemies){
      if(e.hp<=0)continue;
      const p=e.g.position.clone().setY(.4);
      stormHit(e,p,e.type==='boss'||boltsLeft-- > 0);
      strike(e,p);
    }
    kick(.7);flashScreen(.6);
  },900);
  emit(hero.obj.position.clone().setY(1.2),{n:18,col:YEL,spd:4,life:.8,size:.3,end:.1,lift:1.2,drag:1.5});}
$('#sk1').addEventListener('pointerdown',skill1);$('#ult').addEventListener('pointerdown',ult);
addEventListener('keydown',e=>{if(e.key==='1'||e.key===' ')skill1();if(e.key==='2')ult();});

// Reine Bildreaktionen. Nur der letzte bestätigte Treffer bestimmt das Fallmotiv.
const reactions={
  blitz:   {light:[1,.8,.17],tex:'bolt',life:.34},
  feuer:   {light:[1,.18,.025],tex:'flame',life:.46},
  wasser:  {light:[.03,.47,1],tex:'drop',life:.38},
  eis:     {light:[.16,.85,1],tex:'flake',life:.55},
  erde:    {light:[.77,.41,.12],tex:'rock',life:.34},
  wind:    {light:[.06,1,.62],tex:'swirl',life:.35},
  licht:   {light:[1,.84,.42],tex:'star',life:.48},
  schatten:{light:[.55,.08,1],tex:'moon',life:.46}
};
function reactToHit(e,el,dot){
  e.lastElement=el;
  if(!el)return;
  const r=reactions[el];
  e.tintTime=r.life;
  e.tintElement=el;
  if(dot||reduced.matches||teles.length||parts.length>=70||T<(e.sparkAt||0))return;
  e.sparkAt=T+.24;
  const p=e.g.position.clone();
  p.y+=e.s0*(e.mh||1)*.52;
  emit(p,{tex:TEX[r.tex],col:0xffffff,n:el==='blitz'?2:1,spd:1.2,size:.68,end:.22,
    add:false,op:.88,life:.31,grav:el==='erde'?6:0,lift:el==='wasser'?.3:1.1});
}
const whitePulse=new THREE.Color(0xffffff);
function hitPulse(e,o){
  if(e.type==='boss'&&(o.dot||o.secondary||e.inv>0))return;
  const now=performance.now();
  if(!reduced.matches&&now>=(e.nextPulse||0)){
    e.pulseEnd=now+80;
    e.nextPulse=now+(e.type==='boss'?280:155);
  }
}
function bodyLight(e,dt){
  const light=e.body.material.emissive;
  if(!light)return;
  const boss=e.type==='boss';
  const flash=reduced.matches?0:(boss?.23:.4)*clamp(((e.pulseEnd||0)-performance.now())/60,0,1);
  e.tintTime=Math.max(0,(e.tintTime||0)-dt);
  // Ein aktiver Brand und echte Vereisung bleiben nach dem kurzen Treffer sichtbar.
  const frozen=e.tintElement==='eis'&&e.slowT>0&&e.stunT>0;
  const el=e.tintTime>0||frozen?e.tintElement:e.burnT>0?'feuer':null;
  if(!el){light.setScalar(flash);return;}
  const r=reactions[el],c=r.light;
  const intensity=Math.max(0,e.tintTime/r.life*.39,frozen?.29:el==='feuer'&&e.burnT>0?.14:0);
  const a=intensity*(boss?.55:1)*(reduced.matches?.57:1);
  light.setRGB(c[0]*a,c[1]*a,c[2]*a).lerp(whitePulse,flash);if(boss)light.multiplyScalar(.3/Math.max(.3,light.r,light.g,light.b));
}
function elementFall(e,dt){
  const el=e.lastElement;
  if(!el||e.type==='boss')return;
  e.fallAge=(e.fallAge||0)+dt;
  const k=Math.min(1,e.fallAge/.48),pulse=Math.sin(k*Math.PI);
  const c=reactions[el].light;
  const a=(1-k)*(reduced.matches?.14:.43);
  e.body.material.emissive?.setRGB(c[0]*a,c[1]*a,c[2]*a);
  if(reduced.matches||e.fly||e.worm)return;
  // Die vorhandene Fallanimation und ihr Zeitfenster bleiben erhalten.
  switch(el){
    case 'blitz':e.g.rotation.z=.13*pulse*Math.sin(k*14);break;
    case 'feuer':e.g.rotation.x=-.29*pulse;break;
    case 'wasser':e.g.rotation.z=-.42*pulse;break;
    case 'eis':e.g.rotation.x=.45*Math.max(0,(k-.28)/.72)**2;break;
    case 'erde':e.g.rotation.x=.58*pulse;break;
    case 'wind':e.g.rotation.y+=dt*6*pulse;break;
    case 'licht':e.g.rotation.x=-.2*pulse;e.g.rotation.z=.22*pulse;break;
    case 'schatten':e.g.rotation.y-=dt*4*pulse;e.g.rotation.z=.29*pulse;break;
  }
}
function enemiesUpdate(dt,T){if(WB&&state==='play')wbTick(dt);
  spawnT-=dt;if(spawnQ.length&&spawnT<=0){const t=spawnQ.shift();if(t==='boss')SX('boss');{const ne=makeBug(t);const q=ne.g.position;emit(q.clone().setY(.6),{n:ne.type==='boss'?26:10,col:[PORTAL?PORTAL.ec:0xb46bff,0xffffff],spd:3.2,life:.6,size:ne.type==='boss'?1.1:.55,end:1.8,drag:3,lift:1});ne.sq=.5;if(t==='boss'){bossStage(ne);kongEntrance(ne);}}spawnT=t==='boss'?0:rnd(.6,1.1)/(1+WI*.06)*(tdStory()?1-Math.min(.24,WI*.035+CUR.l*.01):1);if(t==='boss'&&!kongShot)toast('\ud83d\udc79 '+W().nm.boss+': '+(firstChapter()&&CUR.l===4?'Raus aus dem roten Kreis, bevor er landet!':W().hint),2800);}
  const hp=hero.obj.position;
  if(hero.push){const o=hero.obj.position;const pz0=o.z;o.x+=hero.push.x*dt;o.z+=hero.push.z*dt;keepIn(o);palisade(o,pz0);hero.push.multiplyScalar(Math.exp(-dt*6));if(hero.push.lengthSq()<.05)hero.push=null;}
  for(let i=fields.length-1;i>=0;i--){const f=fields[i];f.t-=dt;f.tick-=dt;if(Math.random()<dt*14)emit(new THREE.Vector3(f.p.x+rnd(-1.3,1.3),.1,f.p.z+rnd(-1.3,1.3)),{n:1,col:[0xff7a2a,0xffc040],spd:1,life:.5,size:.4,end:.1,lift:2});
    f.o.material.opacity=Math.min(.45,f.t*.3);if(f.tick<=0){f.tick=.5;if(Math.hypot(hp.x-f.p.x,hp.z-f.p.z)<1.6)hurtHero(f.dmg);}if(f.t<=0){releaseMesh(f.o);fields.splice(i,1);}}
  for(const e of enemies){if(e.hp<=0)continue;const p=e.g.position;if(e.hold){labHold(e,dt);continue;}statusUpdate(e,dt);tickMarks(e,dt);
    if(e.frost>0){

      continue;
    }
    const es=eSpeed(e)*(e.hop?hopF(e).v:1);
    if(e.under&&!e.worm){underMove(e,dt,es,Math.hypot(hp.x-p.x,hp.z-p.z));continue;}
    if(e.diveT!=null&&!e.under){e.diveT-=dt;if(e.diveT<=0&&p.z<Z_BASE-6){e.diveT=rnd(9,12);e.under=1;e.diveLeft=2.2;emit(p.clone().setY(.3),{n:16,col:[0xc9a26a,0xd6c288],spd:5,life:.6,size:1,end:2,add:false,op:.8,drag:3,lift:.5});toast('\ud83e\udeb1 '+e.nm+' taucht ab …',1000);continue;}}
    e.legs.forEach((l,i)=>l.rotation.z=Math.sin(T*14*Math.max(.15,es)+e.ph+i)*.5);
    e.sq=Math.max(0,e.sq-dt*2.2);const sq=Math.sin(e.sq*11)*e.sq;e.g.scale.set(e.s0*(1+sq*.5),e.s0*(1-sq*.6),e.s0*(1+sq*.5));
    if(e.brace){
      const b=e.brace,u=Math.min(1,(b.t+=dt)/b.d);
      e.g.rotation.x=reduced.matches?0:b.pitch*Math.sin(2*Math.PI*u)*(1-u);
      if(u===1)e.brace=null;
    }
    if(e.recoil){
      e.recoil=Math.max(0,e.recoil-dt);
      e.g.rotation.x=reduced.matches?0:-e.recoil*Math.sin(e.recoil*13);
    }
    if(e.kb){p.addScaledVector(e.kb,dt);e.kb.multiplyScalar(Math.exp(-dt*9));if(e.kb.lengthSq()<.01)e.kb=null;}

    const dh=Math.hypot(hp.x-p.x,hp.z-p.z);e.atk-=dt;
    if(e.bz){e.bz(e,dt,dh);}
    else if(e.worm){wormUpdate(e,dt,dh,es);}
    else if(e.fly){flyUpdate(e,dt,es,T);}
    else if(e.range&&tryThrow(e,dh)){}
    else if(mkNear(e)){const mk=mkNear(e);e.g.rotation.y=Math.atan2(mk.g.position.x-p.x,mk.g.position.z-p.z);if(e.atk<=0&&!(e.stunT>0)){e.atk=1;hurtMk(mk,e.dmg);eSwing(e);}}
    else if(hero.dead<=0&&!tdObjective(e)&&(dh<6&&e.type!=='boss'||dh<3||e.chase)){ // nur Jäger lösen sich vom Lagerziel
      if(dh>e.r+.6){p.x+=(hp.x-p.x)/dh*e.spd*es*dt;p.z+=(hp.z-p.z)/dh*e.spd*es*dt;}else if(e.atk<=0&&!(e.stunT>0)){e.atk=1;hurtHero(e.dmg);eSwing(e);}
      e.g.rotation.y=Math.atan2(hp.x-p.x,hp.z-p.z);}
    else if(wallUp()&&p.z>WALL_Z-1.8&&p.z<WALL_Z+.3){const stop=WALL_Z-.7-e.r*.4;p.z=Math.min(p.z+e.spd*es*dt,stop);e.g.rotation.y=0;if(p.z>=stop-.02&&e.atk<=0&&!(e.stunT>0)){e.atk=1;hitWall(e.dmg*e.wallMul);eSwing(e);}}
    else{p.z+=e.spd*es*dt;p.x+=Math.sin(T*.8+e.ph)*.3*es*dt;e.g.rotation.y=0;
      if(p.z>=Z_BASE){
        if(finalBoss(e)){p.z=Z_BASE-.2;if(e.atk<=0){e.atk=1.2;hitCamp(36+WI*4);eSwing(e);}}
        else{e.hp=0;e.leaked=1;if(!WB){if(tdStory())hitCamp(e.type==='boss'?50:e.type==='elite'||e.type==='brecher'?22+WI*3:12+WI*2);else base.hp-=e.type==='boss'?40:e.type==='elite'?12:6;}toast('Ein Gegner hat das Lager erreicht!',1000);}
      }}
    if(!WB&&!lab&&!e.fly&&!e.dying)arClamp(p,Math.min(.6,e.r*.5));
    // Boss-Mechanik: rote Kreise
    if(e.type==='boss'&&e.kit&&!lab){bossAI(e,dt,dh);}
    else if(e.type==='boss'&&!(e.worm&&e.wst!=='up')){e.mT-=dt;if(e.mT<=0){e.mT=Math.max(2.4,3.6-WI*.15);eSwing(e,'cast',1.3);const nM=WI>=4?3:2;Array.from({length:nM},(_,j)=>j?hp.clone().add(new THREE.Vector3(rnd(-3.5,3.5),0,rnd(-3.5,3.5))):hp.clone()).forEach(q=>{const m=new THREE.Mesh(new THREE.CircleGeometry(1.6,28),new THREE.MeshBasicMaterial({color:0xff3b3b,transparent:true,opacity:.25,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(q.x,.05,q.z);scene.add(m);
        const rg=new THREE.Mesh(new THREE.RingGeometry(1.5,1.6,28),new THREE.MeshBasicMaterial({color:0xff5050,transparent:true,depthWrite:false}));rg.rotation.x=-Math.PI/2;rg.position.set(q.x,.06,q.z);scene.add(rg);marks.push({o:m,r:rg,t:1.3,T:1.3,p:q,boss:e});});}}
    enProc(e,dt);enAnim(e,dt);

  }
  for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];if(e.hp>0)continue;
    if(e.leaked){scene.remove(e.g);enemies.splice(i,1);continue;}
    if(e.dying==null){if(e.brace||e.recoil)e.g.rotation.x=0;if(e.kit){e.g.position.y=0;e.dig=0;}e.dying=(e.mixer||e.norig)?1.3:.16;if(e.mixer&&e.act.fall){const b=e.act[e.anim];e.act.fall.reset().play();if(b)e.act.fall.crossFadeFrom(b,.12,false);e.anim='fall';}if(!e.lab){kills++;gainXP(e.type);}SX(e.type==='boss'?'killBig':e.type==='elite'?'killMid':'kill');const p=e.g.position.clone().setY(.5*e.s0),B=e.type==='boss';
      emit(p,{n:10,col:B?[ELC[e.el]||0xffdf77,0xffffff]:[0x9ee38a,0xd7f5c8,0x6fbf5a],spd:B?6:3.5,life:.6,size:B?1.1:.6,end:1.8,drag:5,add:false,op:.85,lift:.4});
      emit(p,{n:B?16:6,col:YEL,spd:6,life:.35,size:.25,end:.1,grav:8});ring(e.g.position,1.2*(B?2:1),B?ELC[e.el]||0xffdf77:0x9ee38a);if(B){bossStage(e,true);kick(.6);flashScreen(.4);}}
    e.dying-=dt;e.hb.visible=false;if(e.mixer){e.mixer.update(dt);if(e.model&&e.gnd){const t=e.base0-(e.gnd.fall||0);e.gy+=(t-e.gy)*Math.min(1,dt*6);e.model.position.y=e.gy;}if(e.fly)e.g.position.y=Math.max(0,e.g.position.y-dt*4);if(e.dying<.45)e.g.position.y-=dt*1.6;}else if(e.norig&&e.model){const f=1-Math.max(0,e.dying)/1.3;e.model.rotation.z=f*1.25;e.g.position.y=-f*f*(e.mh||2)*.45*e.s0;if(e.bodyU){e.bodyU.l.value=f;e.bodyU.t.value+=dt*(1-f);}}
    else if(e.fly&&e.model){e.dying=Math.max(e.dying,0)+0;if(e.fallT==null){e.fallT=.7;}e.fallT-=dt;e.dying=e.fallT>0?.16:e.dying;e.g.position.y=Math.max(.2,e.g.position.y-dt*7);e.g.rotation.z+=dt*6;}
    else{const k=1-Math.max(0,e.dying)/.16;e.g.scale.set(e.s0*(1+k*.5),e.s0*(1-k*.85),e.s0*(1+k*.5));}
    elementFall(e,dt);
    if(e.dying<=0){scene.remove(e.g);enemies.splice(i,1);}}
  for(let i=marks.length-1;i>=0;i--){const m=marks[i];m.t-=dt;const k=1-m.t/m.T;m.o.scale.setScalar(Math.max(.01,k));m.o.material.opacity=.15+k*.35;
    if(m.t<=0){markHit(m,hp);releaseMesh(m.o);releaseMesh(m.r);marks.splice(i,1);}}
  telesUpdate(dt,hp);updateDodgeHint(hp);hazardsUpdate(dt,hp);
  eshotsUpdate(dt);
  // Ein Gegner, der mit seinem letzten Durchbruch das Lager zerstört,
  // darf weder die nächste Bauphase noch einen Sieg auslösen (GDD 5).
  if(base.hp<=0&&state==='play'&&!lab){lose();return;}
  if(!lab&&!WB&&!spawnQ.length&&!enemies.length&&state==='play'&&phase==='kampf'){if(wave<WAVES.length){startBau();}else win();}
}
// Blitzkugel: weißer Kern, gelber Schein, Funkenschweif, kleiner Bogen
function fireBolt(from,t){const el=heroEl(),g=new THREE.Group();const core=spr(el==='blitz',TEX[KIT[el].tex]);core.material.color.set(0xffffff);core.scale.setScalar(.42);const halo=spr(true);halo.material.color.set(ELC[heroEl()]);halo.scale.setScalar(1.25);halo.material.opacity=.85;core.material.opacity=1;core.position.set(0,0,0);halo.position.set(0,0,0);g.add(halo,core);g.position.copy(from);scene.add(g);
  const dir=t.g.position.clone().setY(from.y).sub(from).normalize();
  emit(from,{n:1,col:0xffffff,spd:0,life:.08,size:1.1,end:1.3});emit(from,{n:7,col:[ELC[el],0xffffff],spd:6,life:.2,size:.22,end:.1,dir,cone:.6});
  bolts.push({el,o:g,core,halo,t,sp:15,flat:from.clone(),y0:from.y,d0:Math.max(1,from.distanceTo(t.g.position)),age:0,last:t.g.position.clone()});}
function bolts_fx(dt){
  for(let i=bolts.length-1;i>=0;i--){const b=bolts[i];b.age+=dt;if(b.t.hp>0)b.last.copy(b.t.g.position);const tp=b.last.clone().setY(.6*(b.t.s0||1));
    const fd=Math.hypot(tp.x-b.flat.x,tp.z-b.flat.z);
    if(fd<.35+(b.t.r||.4)*.6||b.age>2){if(b.t.hp>0){dmgEnemy(b.t,12,{from:b.flat,kb:1.6,basic:1});}if(b.el==='blitz')hitFx(b.o.position,false);
    else emit(tp,{n:9,tex:TEX[KIT[b.el].tex],col:[ELC[b.el],0xffffff],spd:4,life:.36,lift:1.4,grav:6,size:.48,end:.06,add:false});
    ring(tp,.9,ELC[b.el]);[b.core,b.halo].forEach(x=>{b.o.remove(x);ppool.push(x);});scene.remove(b.o);bolts.splice(i,1);continue;}
    const st=Math.min(fd,b.sp*dt);b.flat.x+=(tp.x-b.flat.x)/fd*st;b.flat.z+=(tp.z-b.flat.z)/fd*st;
    const u=1-Math.min(1,fd/b.d0);b.o.position.set(b.flat.x,b.y0+(tp.y-b.y0)*u+Math.sin(u*Math.PI)*.6,b.flat.z);
    const fl=.85+Math.sin(b.age*60)*.15;b.halo.scale.setScalar(1.25*fl);b.core.scale.setScalar(.82*(2-fl));
    emit(b.o.position,{n:1,col:ELC[b.el],spd:.3,life:.22,size:.5,end:.1});if(Math.random()<.5)emit(b.o.position,{n:1,col:0xffffff,spd:2.5,life:.15,size:.15,end:.2});}
  visualFx(dt);
}
function visualFx(dt){
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;const k=1-f.t/f.T;if(f.glyph)moveGlyph(f,k,dt);else if(f.mats)f.mats.forEach((m,j)=>m.opacity=Math.max(0,1-k)*(j?.55:1));else f.o.material.opacity=Math.max(0,1-k)*(f.op||1);if(f.grow)f.o.scale.setScalar(1+k*f.grow*3);if(f.t<=0){releaseFx(f);fx.splice(i,1);}}
}
function win(){resetOffers();bossClear();state='win';SX('win');enemies.splice(0).forEach(e=>scene.remove(e.g));hero.lock=99;hero.face=0;
  const dance=()=>{if(state==='win'&&hero.act.dance){hero.act.dance.setLoop(THREE.LoopRepeat);play('dance',.4,{restart:true});}};
  if(hero.act.cheer){play('cheer',.2,{restart:true});setTimeout(dance,2400);}else dance(); // ohne Jubeln gleich tanzen
  const st=levelDone();winFx();if(STORY){finishAfter(true,1550);return;}
  setTimeout(()=>{$('#ovT').textContent='Level '+lvTag()+' geschafft!';$('#ovT').style.color='var(--gold)';$('#ovStars').innerHTML='★'.repeat(st)+'<i>'+'★'.repeat(3-st)+'</i>';
    $('#ovS').textContent=kills+' Gegner besiegt'+(WAVES.some(w=>w.includes('x'))?' · '+W().nm.boss+' geschlagen':'')+' · Lager '+Math.round(Math.max(0,base.hp)/base.max*100)+' %';
    const nx=nextLv(CUR.w,CUR.l);ovButtons([nx?['\u25b6 Nächstes Level',()=>startLevel(nx.w,nx.l),1]:null,['\ud83d\udd01 Nochmal',()=>startLevel(CUR.w,CUR.l)],['\ud83d\uddfa\ufe0f Karte',()=>openMap()]]);$('#over').style.display='flex';},2200);}
function resetOffers(){
  pendLv=0;activeOffer=[];$('#lvup').style.display='none';timers.length=0;
}
function winFx(sub){const d=document.createElement('div');d.id='winFx';d.innerHTML='<div class="wr"></div><div class="wg"></div><h1>SIEG!</h1><p>'+(sub||'Level '+lvTag()+' geschafft')+' · Kettenreaktionen '+chains+'</p>';$('#app').appendChild(d);setTimeout(()=>d.remove(),3200);
  const o=hero.obj.position;for(let i=0;i<6;i++)later(()=>{const q=o.clone().add(new THREE.Vector3(rnd(-2.5,2.5),rnd(1.5,3.5),rnd(-2,1)));emit(q,{n:22,col:[0xffd24a,0xffffff,0xff9a2a],tex:TEX.star,spd:6,life:1.2,size:.35,end:.05,drag:2,lift:-1.5});ring(o,2.5+i,0xffc93a);},i*330);}
function lose(){bossClear();state='lose';SX('lose');hero.lock=99;play('defeat',.2,{restart:true});if(STORY){finishAfter(false,2200);return;}setTimeout(()=>{$('#ovT').textContent='Lager gefallen';$('#ovT').style.color='var(--danger)';$('#ovStars').innerHTML='';$('#ovS').textContent='Level '+lvTag()+' · Welle '+wave+'/'+WAVES.length;ovButtons([['\ud83d\udd01 Nochmal',()=>startLevel(CUR.w,CUR.l),1],['\ud83d\uddfa\ufe0f Karte',()=>openMap()]]);$('#over').style.display='flex';},1800);}
/* ---------- Level, Fortschritt, Weltkarte ---------- */
const lvTag=()=>(CUR.w+1)+'-'+(CUR.l+1);
let PRG={};try{PRG=JSON.parse(localStorage.getItem('be_prog')||'{}')||{};}catch(e){}
let ALL=false;try{ALL=localStorage.getItem('be_all')==='1';}catch(e){}
const starsOf=(w,l)=>PRG[w+'-'+l]||0;
const nextLv=(w,l)=>l<9?{w,l:l+1}:w<7?{w:w+1,l:0}:null;
function lvOpen(w,l){if(ALL||(w===0&&l===0))return true;return l>0?starsOf(w,l-1)>0:starsOf(w-1,9)>0;}
function levelDone(){const r=Math.max(0,base.hp)/base.max,st=r>=.9?3:r>=.5?2:1,k=CUR.w+'-'+CUR.l;if(st>(PRG[k]||0))PRG[k]=st;try{localStorage.setItem('be_prog',JSON.stringify(PRG));}catch(e){}return st;}
function ovButtons(list){const B=$('#ovB');B.innerHTML='';list.filter(Boolean).forEach(([t,f,main])=>{const b=document.createElement('button');b.className='btn';b.textContent=t;if(!main){b.style.background='rgba(255,255,255,.12)';b.style.color='var(--ink)';b.style.boxShadow='none';}
  b.onclick=()=>{$('#over').style.display='none';hero.lock=0;f();};B.appendChild(b);});}
async function startLevel(w,l){$('#map').style.display='none';$('#home').style.display='none';$('#over').style.display='none';CUR={w,l};WAVES=genWaves(w,l);if(STORY&&WAVES.some(w=>w.includes('x')))prepareRealms();hero.lock=0;
  if(w!==WI){await setWorld(w);}else startGame();
  toast('\ud83c\udf0d '+W().n+' · Level '+(l+1)+(l===4||l===9?' · \ud83d\udc79 Boss-Level':'')+' · '+W().tip,2600);}
let mapW=0,mapPrev=null;
function openMap(){mapPrev=state==='play'||state==='choose'?state:null;if(mapPrev)state='menu';mapW=CUR.w;renderMap();$('#map').style.display='flex';$('#map')._scroll();$('#over').style.display='none';}
function closeMap(){$('#map').style.display='none';if(mapPrev)state=mapPrev;else startLevel(CUR.w,CUR.l);}
function renderMap(){const M=$('#map'),Wd=WORLDS[mapW];
  const tabs=WORLDS.map((w,i)=>`<button data-w="${i}" class="${i===mapW?'on':''} ${lvOpen(i,0)?'':'lk'}">${lvOpen(i,0)?'':'\ud83d\udd12 '}${i+1} ${w.n}</button>`).join('');
  const tot=Array.from({length:10},(_,l)=>starsOf(mapW,l)).reduce((a,b)=>a+b,0);
  let nxt=-1;for(let l=0;l<10;l++)if(lvOpen(mapW,l)&&!starsOf(mapW,l)){nxt=l;break;}
  const RH=86,H=10*RH+50,pts=[];for(let l=0;l<10;l++)pts.push([50+Math.sin(l*1.15)*28,H-40-l*RH]);
  const nodes=pts.map(([x,y],l)=>{const op=lvOpen(mapW,l),st=starsOf(mapW,l),b=l===4||l===9;
    return `<div class="node ${st?'done':op?'':'lk'} ${l===nxt?'next':''}" data-l="${l}" style="left:${x}%;top:${y}px">${op?l+1:'\ud83d\udd12'}${b?'<span class="bs">\ud83d\udc79</span>':''}${st?`<span class="st">${'★'.repeat(st)}${'☆'.repeat(3-st)}</span>`:''}</div>`;}).join('');
  const poly=pts.map(([x,y])=>`${x},${y}`).join(' ');
  M.innerHTML=`<div class="top"><h2>Weltkarte</h2><button class="btn" style="margin:0;padding:6px 12px;font-size:14px" id="mapX">\u2716</button></div>
    <div class="tabs">${tabs}</div>
    <div class="info"><b>${mapW+1} · ${Wd.n}</b> · Element ${ELN?.[Wd.el]||Wd.el} · \u2b50 ${tot}/30<br>${Wd.tip} · Boss: ${Wd.nm.boss}</div>
    <div class="path" style="background:linear-gradient(${Wd.path}55,${Wd.grass}aa)"><div style="position:relative;height:${H}px">
      <svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><polyline points="${poly}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.2" stroke-dasharray="2 2" vector-effect="non-scaling-stroke" style="stroke-width:5px"/></svg>${nodes}</div></div>
    <div class="foot"><button id="mapAll" class="${ALL?'on':''}">\ud83d\udd13 Test: alles frei</button><button id="mapLab">\ud83d\udc7e Gegner-Test</button></div>`;
  M.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const i=+b.dataset.w;if(!lvOpen(i,0)){toast('\ud83d\udd12 Erst Level 10 der Welt davor schaffen',1400);return;}mapW=i;renderMap();});
  M.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const l=+b.dataset.l;if(!lvOpen(mapW,l)){toast('\ud83d\udd12 Erst das Level davor schaffen',1200);return;}mapPrev=null;startLevel(mapW,l);});
  $('#mapX').onclick=closeMap;
  $('#mapAll').onclick=()=>{ALL=!ALL;try{localStorage.setItem('be_all',ALL?'1':'0');}catch(e){}renderMap();};
  $('#mapLab').onclick=()=>{$('#map').style.display='none';if(mapPrev)state=mapPrev;labOpen();};
  M._scroll=()=>{const pth=M.querySelector('.path');pth.scrollTop=Math.max(0,(nxt>=0?pts[nxt][1]:pts[0][1])-pth.clientHeight/2);};if(M.style.display==='flex')M._scroll();}
$('#weltBtn').onclick=()=>{closeDev();openMap();};
$('#playBtn').onclick=()=>{$('#home').style.display='none';openMap();};
function weltLbl(){}

/* ---------- Look umschalten und Animations-Test ---------- */
let comic=!LOOK_O;
function lookLabel(){$('#look').textContent=comic?'\ud83c\udfa8 Comic':'\ud83c\udfa8 Original';$('#look').classList.toggle('on',comic);}
lookLabel();
function staffLook(){if(!hero.staff)return;hero.staff.traverse(n=>{if(!n.isMesh)return;if(n.userData.outline){n.visible=comic;return;}const isToon=n.material.isMeshToonMaterial;if(isToon!==comic&&STAFF_MAT.has(n.material))n.material=STAFF_MAT.get(n.material);});}
$('#look').onclick=()=>{comic=!comic;staffLook();hero.obj.traverse(n=>{if(n.isMesh&&!hero.outline.includes(n))n.material=comic?hero.mats.toon:hero.mats.orig;});hero.outline.forEach(o=>o.visible=comic);
  lookLabel();toast(comic?'Comic-Look (Toon-Shader + Kontur)':'Original-Look aus Tripo');};
let animMode=false;
async function setElem(i){elemIdx=i;buildStaffs();$('#elemBtn').textContent=ELEMS[elemIdx].n;if(staffIdx>=0){try{await loadStaff(staffIdx);}catch(e){toast('Fehler: '+(e.message||e));return;}}attachStaff();}
const HERO_EL={schimpanse:'stab',ente:'wasser',panda:'feuer',erdmann:'erde',pinguin:'eis',hase:'wind',lamm:'licht',waschbaer:'schatten',mandrill:'stab',luchs:'feuer',otter:'wasser',wildschwein:'erde',polarfuchs:'eis',fennek:'wind',hirsch:'licht',wolf:'schatten',gorilla:'stab',loewe:'feuer',krokodil:'wasser',nashorn:'erde',eisbaer:'eis',drache:'wind',tiger:'licht',werwolf:'schatten'};
$('#elemBtn').onclick=async()=>{elemIdx=(elemIdx+1)%ELEMS.length;buildStaffs();$('#elemBtn').textContent=ELEMS[elemIdx].n;if(staffIdx>=0){try{await loadStaff(staffIdx);}catch(e){toast('Fehler: '+(e.message||e));return;}}attachStaff();};
if($('#modeBtn'))$('#modeBtn').onclick=()=>{if(!GS){toast('Großschwert-Animationen fehlen');return;}gripMode=!gripMode;applyMode();$('#modeBtn').textContent=gripMode?'\u2694\ufe0f Griff':'\u2728 Schwebend';toast(gripMode?'Stab mit beiden Händen (Mixamo-Großschwert)':'Schwebender Stab',1200);};
$('#skinBtn').onclick=async()=>{skinIdx=(skinIdx+1)%SKINS.length;staffSkin=SKINS[skinIdx];$('#skinBtn').textContent=staffSkin?staffSkin.n:'\ud83c\udfa8 Kein Skin';if(staffIdx>=0){try{await loadStaff(staffIdx);}catch(e){toast('Fehler: '+(e.message||e));return;}}attachStaff();toast(staffSkin?'Skin: Aussehen getauscht, Effekte bleiben von der echten Stufe':'Original-Aussehen',1600);};
$('#staffBtn').onclick=async()=>{staffIdx=staffIdx+1>=STAFFS.length?-1:staffIdx+1;if(staffIdx>=0){try{await loadStaff(staffIdx);}catch(e){toast(STAFFS[staffIdx].n+': Modell kommt noch');staffIdx=-1;attachStaff();$('#staffBtn').textContent='\ud83e\ude84 kein Stab';return;}}
  attachStaff();$('#staffBtn').textContent=staffIdx<0?'\ud83e\ude84 kein Stab':'\ud83e\ude84 '+STAFFS[staffIdx].n;};
function syncDevHero(k){
  const btn=$('#heroBtn');if(!btn||!MODELS[k])return;btn.textContent=MODELS[k].label;
  $('#heroChoices')?.querySelectorAll('[data-model]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.model===k)));
}
{
  const list=$('#heroChoices');list.innerHTML=Object.keys(MODELS).map(k=>`<button class="tb" data-model="${k}" aria-pressed="false">${MODELS[k].label}</button>`).join('');
  list.querySelectorAll('[data-model]').forEach(x=>x.onclick=async()=>{
    const k=x.dataset.model;$('#devHeroSelect').open=false;if(k===curModel)return;
    if(!packs[k]){toast('Lädt …',900);try{await loadPack(k);}catch(e){toast('Fehler: '+(e.message||e));return;}}
    usePack(k);toast(MODELS[k].label,900);const ei=ELEMS.findIndex(E=>E.p===HERO_EL[k]);if(ei>=0&&ei!==elemIdx)setElem(ei);
  });syncDevHero(curModel);
}

function buildAnimPanel(){const P=$('#anims');P.innerHTML='<div class="hint">Tippe auf eine Bewegung, um sie anzusehen. Das Spiel ist pausiert.</div>'+Object.keys(LABEL).filter(k=>hero.act[k]).map(k=>`<button data-a="${k}">${LABEL[k]}</button>`).join('');
  P.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{P.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');const k=b.dataset.a;const a=hero.act[k];a.setLoop(THREE.LoopRepeat);play(k,.15,{restart:true});});}
$('#animBtn').onclick=()=>{animMode=!animMode;closeDev();$('#anims').style.display=animMode?'grid':'none';$('#animBtn').classList.toggle('on',animMode);
  if(!animMode){['melee','shoot','cast','hit','fall','cheer','defeat'].forEach(k=>hero.act[k]?.setLoop(THREE.LoopOnce));play('idle',.2,{restart:true});hero.lock=0;}
  else{hero.face=0;}};

/* ---------- Gegner-Test: jeden Gegner einzeln ansehen und sein Verhalten prüfen ---------- */
let lab=null;
const ROLE_N={normal:'Läufer',brecher:'Brecher',werfer:'Werfer',flieger:'Flieger',elite:'Elite',boss:'Boss'};
const CLIP_N={dig:'\ud83d\udd73\ufe0f Auftauchen',idle:'\ud83e\uddcd Stehen',run:'\ud83c\udfc3 Rennen',walk:'\ud83d\udeb6 Gehen',atk:'\ud83d\udc4a Schlag',fire:'\ud83c\udfaf Werfen',cast:'\u2728 Zauber',hit:'\ud83d\udca5 Getroffen',fall:'\ud83d\udc80 Sterben'};
const labName=t=>t==='elite'?'Elite-'+W().nm.brecher:W().nm[t];
function quirkOf(e){const t=e.type,q=[];
  if(t==='werfer')q.push('wirft aus '+e.range+' m Entfernung auf Held oder Wall');
  if(e.fly)q.push('fliegt über den Wall direkt aufs Lager');
  if(e.wallMul>1)q.push(e.wallMul+'-facher Schaden am Wall');
  if(WI===1&&t==='normal')q.push('25 % schneller');
  if(e.hop)q.push('hüpft in Sätzen vorwärts');
  if(e.regen)q.push('heilt sich (4 % pro Sekunde), wenn er 2 s nicht getroffen wird');
  if(WI===3&&t==='normal')q.push('gräbt sich unsichtbar vor, taucht vor dem Wall oder neben dem Helden auf');
  if(e.worm)q.push('wandert unter der Erde, taucht beim Helden oder am Wall auf, greift 6 s an und taucht wieder ab');
  if(e.healer)q.push('heilt Gegner in der Nähe (8 % alle 4 s)');
  if(WI===7&&t==='normal')q.push('kommt im Schwarm (×1,5 Menge)');
  if(t==='boss')q.push('Boss-Angriff: '+W().hint);
  if(t==='elite')q.push('Krone, deutlich zäher');
  if(!e.mixer)q.push('ohne Skelett: Bewegung per Code');
  return q.join(' · ')||'keine Besonderheit';}
function labClear(){enemies.splice(0).forEach(e=>scene.remove(e.g));marks.splice(0).forEach(m=>{releaseMesh(m.o);releaseMesh(m.r);});bossClear();fields.splice(0).forEach(f=>releaseMesh(f.o));
  eshots.splice(0).forEach(q=>{scene.remove(q.s);ppool.push(q.s);});spawnQ.length=0;base.hp=base.max;
  if(WALL.lv){wallHp=wallMax;wallDown=false;if(WALL.obj)WALL.obj.visible=true;}hero.push=null;hero.slowT=0;}
function labOpen(){if(worldBusy)return;if(animMode)$('#animBtn').click();
  if(state!=='play'){hero.lock=0;startGame();}timers.length=0;$('#lvup').style.display='none';$('#over').style.display='none';state='play';
  if(!WALL.lv){phase='bau';gold+=WALL_COST[0];buildAt(WALL.i,'wall');}   // Wall für den Test, damit man Brecher am Wall sieht
  phase='kampf';closeBau();$('#fight').style.display='none';$('.skills').style.visibility='hidden';$('#hint').style.opacity=0;
  lab={t:'normal',mode:'look',inv:true,n:1,clip:null,ang:0,rot:true,h:2,cx:0,cz:0,respawn:0,t0:0};hero.hp=hero.max;hero.dead=0;
  closeDev();syncBattleHud();$('#lab').style.display='flex';$('#labBtn').classList.add('on');document.body.classList.add('labon');GameIcons.setText($('#wave'),'\ud83d\udc7e Gegner-Test');labSpawn();}
function labClose(){labClear();lab=null;hero.obj.visible=true;$('#lab').style.display='none';$('#labBtn').classList.remove('on');document.body.classList.remove('labon');$('.skills').style.visibility='';startGame();}
function labSpawn(){if(!lab)return;labClear();const look=lab.mode==='look',n=look?1:lab.n;
  for(let i=0;i<n;i++){const e=makeBug(lab.t);e.lab=1;const p=e.g.position;
    if(look){e.hold=1;e.under=0;e.worm=0;e.g.visible=true;p.set(0,e.fly?1.6:0,Z_TOP+8);}
    else{p.set(n>1?rnd(-3,3):0,0,WALL_Z-9-rnd(0,3));e.lx=p.x;e.lz=p.z;}}
  const e0=enemies[0];if(e0){const b=new THREE.Box3().setFromObject(e0.g),v=b.getSize(new THREE.Vector3());lab.h=Math.min(5,Math.max(v.y,v.x*.6,1));lab.fly=e0.fly;lab.cx=0;lab.cz=Z_TOP+8;}
  hero.obj.visible=!look;if(look){const cl=labClips();labPlay(lab.clip&&cl.includes(lab.clip)?lab.clip:cl[0]);}labUI();}
function labClips(){const e=enemies[0];if(!e)return[];if(e.mixer)return Object.keys(CLIP_N).filter(k=>e.act[k]);return e.fly?['run','atk','fall']:e.mdl==='sandwurm'?['idle','run','dig','atk','fall']:['idle','run','atk','fall'];}
function labPlay(k){if(!lab)return;lab.clip=k;lab.t0=T;
  for(const e of enemies){e.g.rotation.set(0,0,0);
    if(e.mixer){e.mixer.stopAllAction();const a=e.act[k];if(!a)continue;a.reset();a.setLoop(k==='fall'?THREE.LoopOnce:THREE.LoopRepeat,Infinity);a.clampWhenFinished=k==='fall';a.timeScale=1;a.setEffectiveWeight(1);a.play();e.anim=k;}
    else{e.model.rotation.set(0,0,0);e.model.position.set(0,e.model.position.y,0);e.lunge=0;e.anim=k;}}
  $('#lab').querySelectorAll('[data-c]').forEach(b=>b.classList.toggle('on',b.dataset.c===k));}
// Gegner steht still und zeigt die gewählte Bewegung
function labHold(e,dt){const p=e.g.position;e.labMove=lab.clip==='run'||lab.clip==='walk';e.dig=0;
  e.g.scale.setScalar(e.s0);if(e.fly)p.y=1.6+Math.sin(T*3+e.ph)*.15;
  if(e.mixer){e.mixer.update(dt);if(lab.clip==='fall'&&T-lab.t0>2.4)labPlay('fall');enProc(e,dt);}
  else{const m=e.model,k=lab.clip,u=T-lab.t0;
    if(k==='fall'){const f=Math.min(1,u/.6);m.rotation.set(0,0,f*1.4);if(e.fly)p.y=1.6*(1-f);if(u>2.2)labPlay('fall');}
    else{if(k==='atk'&&(e.lunge||0)<=0&&u%1.4<dt*1.5)e.lunge=.5;if(k==='dig'){const c=u%3.4;e.dig=c<.8?1-c/.8:c<2.4?0:c<3.1?(c-2.4)/.7:1;if(e.dig>0&&e.dig<1&&Math.random()<.5)wormDust(p,1,false);}enProc(e,dt);}}
  }
function labCam(dt){
  if(lab.mode==='look'){if(lab.rot)lab.ang+=dt*.45;const R=lab.h*3+2.2,yc=lab.h*.5+(lab.fly?1.6:0);camera.position.set(lab.cx+Math.sin(lab.ang)*R,lab.low?.25:yc+lab.h*.35+.6,lab.cz+Math.cos(lab.ang)*R);camera.lookAt(lab.cx,lab.low?yc*.8:yc-R*.24,lab.cz);return;}
  hero.hp=hero.max;if(!enemies.length){lab.respawn+=dt;if(lab.respawn>1.2){lab.respawn=0;labSpawn();}}else lab.respawn=0;
  const el=$('#labHp');if(el){const e=enemies[0];el.textContent=(e&&lab.n===1?(e.under?'\ud83d\udd73\ufe0f unter der Erde · ':'')+'HP '+Math.max(0,Math.round(e.hp))+'/'+e.max+' · ':'')+'Wall '+Math.round(wallHp)+'/'+wallMax+' · Lager '+Math.round(base.hp)+'/'+base.max;}}
function labUI(){const P=$('#lab'),e=enemies[0],look=lab.mode==='look';
  const wr=WORLDS.map((w,i)=>`<button data-w="${i}" class="${i===WI?'on':''}">${i+1} ${w.n}</button>`).join('');
  const rr=Object.keys(ROLE_N).map(t=>`<button data-t="${t}" class="${t===lab.t?'on':''}">${labName(t)}<br><small style="color:var(--muted)">${ROLE_N[t]}</small></button>`).join('');
  const st=e?`HP ${e.max} · Tempo ${e.spd.toFixed(1)} · Schaden ${e.dmg}${e.range?' · Reichweite '+e.range:''}`:'';
  const ctl=look?`<div class="lb">Bewegung</div><div class="row wrap">${labClips().map(k=>`<button data-c="${k}" class="${k===lab.clip?'on':''}">${CLIP_N[k]}</button>`).join('')}<button data-x="rot" class="${lab.rot?'on':''}">\ud83d\udd04 Drehen</button></div>`
    :`<div class="lb">Verhalten</div><div class="st" id="labHp"></div><div class="row wrap"><button data-x="n1" class="${lab.n===1?'on':''}">1 Gegner</button><button data-x="n5" class="${lab.n===5?'on':''}">5 Gegner</button><button data-x="inv" class="${lab.inv?'on':''}">\ud83d\udee1\ufe0f Unverwundbar</button><button data-x="kill">\ud83d\udc80 Töten</button><button data-x="re">\ud83d\udd01 Neu starten</button></div>`;
  P.innerHTML=`<div class="lb">Welt</div><div class="row">${wr}</div><div class="lb">Gegner</div><div class="row">${rr}</div>
    <div><div class="tt">${e?labName(lab.t):''}</div><div class="st">${st}</div><div class="st">${e?quirkOf(e):''}</div></div>
    <div class="row"><button data-m="look" class="${look?'on':''}">\ud83c\udfac Ansehen</button><button data-m="live" class="${!look?'on':''}">\u2694\ufe0f Verhalten testen</button><button data-x="close">\u2716 Zurück zum Spiel</button></div>${ctl}`;
  P.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const i=+b.dataset.w;if(i!==WI)setWorld(i);});
  P.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{lab.t=b.dataset.t;lab.clip=null;labSpawn();});
  P.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{lab.mode=b.dataset.m;labSpawn();});
  P.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>labPlay(b.dataset.c));
  P.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const x=b.dataset.x;
    if(x==='close')return labClose();if(x==='rot'){lab.rot=!lab.rot;b.classList.toggle('on',lab.rot);return;}
    if(x==='n1'||x==='n5'){lab.n=x==='n1'?1:5;labSpawn();return;}if(x==='inv'){lab.inv=!lab.inv;b.classList.toggle('on',lab.inv);return;}
    if(x==='kill'){enemies.forEach(o=>{if(o.hp>0){o.under=0;o.g.visible=true;o.hp=0;}});return;}if(x==='re')labSpawn();});}
$('#labBtn').onclick=()=>lab?labClose():labOpen();

// Bild eines Turms/Gebäudes für die Menüs rendern
function portraitObj(o,opt={}){const ps=new THREE.Scene();ps.background=new THREE.Color(0xff00ff);ps.add(new THREE.HemisphereLight(0xfff6e0,0x4d7a5a,1.7));const sl=new THREE.DirectionalLight(0xfff1d0,2.4);sl.position.set(3,6,8);ps.add(sl);
  ps.add(o);o.rotation.y=opt.ry??.5;o.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(o,true),h=bb.max.y-bb.min.y,w=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);const cam=new THREE.PerspectiveCamera(28,1,.05,200);
  const cy=bb.min.y+h*.5,R=Math.max(h,w)*2.3;cam.position.set(0,cy+h*.35,R);cam.lookAt(0,cy,0);
  const sz=new THREE.Vector2();renderer.getSize(sz);const pr=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(512,512,false);renderer.render(ps,cam);const url=renderer.domElement.toDataURL('image/png');
  renderer.setSize(sz.x,sz.y,false);renderer.setPixelRatio(pr);return url;}
async function portraitTower(k,lv=3){const o=(await loadTw(k,lv)).clone();return portraitObj(o);}
async function portraitBd(key,size=2){const o=(await loadBd(key,size)).clone();return portraitObj(o);}
// Bild eines Gegners für die Menüs rendern
async function portraitEnemy(wi,type,opt={}){await preloadEnemies(wi);const w0=WI;WI=wi;const M=enInst(type);WI=w0;if(!M)return null;const ps=new THREE.Scene();ps.background=new THREE.Color(0xff00ff);
  ps.add(new THREE.HemisphereLight(0xfff6e0,0x4d7a5a,1.7));const sl=new THREE.DirectionalLight(0xfff1d0,2.4);sl.position.set(3,6,8);ps.add(sl);const o=M.o;ps.add(o);o.rotation.y=opt.ry??.45;
  if(M.mixer){const a=M.act.idle||M.act.walk||M.act.run;M.mixer.stopAllAction();if(a){a.reset().play();M.mixer.update(opt.t??.5);}}o.updateMatrixWorld(true);
  const bb=new THREE.Box3().setFromObject(o,true),h=bb.max.y-bb.min.y,w=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);const cam=new THREE.PerspectiveCamera(28,1,.05,200);const cy=bb.min.y+h*.5,R=Math.max(h,w*.9)*2.2;
  cam.position.set(0,cy+h*.12,R);cam.lookAt(0,cy,0);
  const sz=new THREE.Vector2();renderer.getSize(sz);const pr=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(512,512,false);renderer.render(ps,cam);const url=renderer.domElement.toDataURL('image/png');
  renderer.setSize(sz.x,sz.y,false);renderer.setPixelRatio(pr);M.release();return url;}
// Bild eines Helden für die Menüs rendern (nur für die Werkzeug-Seite)
async function portraitShot(k,opt={}){await loadPack(k);usePack(k);const ps=new THREE.Scene();ps.background=new THREE.Color(opt.bg??0xff00ff);
  ps.add(new THREE.HemisphereLight(0xfff6e0,0x4d7a5a,1.7));const sl=new THREE.DirectionalLight(0xfff1d0,2.4);sl.position.set(3,6,8);ps.add(sl);
  const o=hero.obj,par=o.parent,pos=o.position.clone(),rot=o.rotation.y;ps.add(o);o.position.set(0,0,0);o.rotation.y=opt.ry??.38;
  play(opt.anim||'idle',0,{restart:true});hero.mixer.update(opt.t??.7);o.updateMatrixWorld(true);
  const bb=new THREE.Box3().setFromObject(o,true),h=bb.max.y-bb.min.y,w=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);const cam=new THREE.PerspectiveCamera(28,1,.05,100);const cy=bb.min.y+h*.5,R=Math.max(h,w*.9)*2.2;
  cam.position.set(0,cy+h*.1,R);cam.lookAt(0,cy,0);
  const sz=new THREE.Vector2();renderer.getSize(sz);const pr=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(512,512,false);renderer.render(ps,cam);const url=renderer.domElement.toDataURL('image/png');
  renderer.setSize(sz.x,sz.y,false);renderer.setPixelRatio(pr);par.add(o);o.position.copy(pos);o.rotation.y=rot;return url;}
/* ---------- Brücke zu den Menüs (Story-Modus) ---------- */
const META=document.getElementById('meta');
const metaOn=()=>META&&!META.classList.contains('off');
function setSups(L){const el=$('#sups3');if(el)el.innerHTML=(L||[]).map(m=>`<img src="img/h_${m}.webp" alt="">`).join('');}
async function storyHero(o){clearRide();setSups(o.sups);const k=MODELS[o.hero]?o.hero:'schimpanse';
  if(k!==curModel){if(!packs[k]){toast('Held lädt …',1500);await loadPack(k);}usePack(k);syncDevHero(k);}
  const wp=o.cs&&o.cs.wEl?(o.cs.wEl==='blitz'?'stab':o.cs.wEl):HERO_EL[k];const ei=ELEMS.findIndex(E=>E.p===wp);if(ei>=0)elemIdx=ei;buildStaffs();$('#elemBtn').textContent=ELEMS[elemIdx].n;
  staffIdx=Math.max(0,Math.min(STAFFS.length-1,o.weaponRar|0));try{await loadStaff(staffIdx);}catch(e){staffIdx=-1;}attachStaff();
  $('#staffBtn').textContent=staffIdx<0?'\ud83e\ude84 kein Stab':'\ud83e\ude84 '+STAFFS[staffIdx].n;
  await loadRide(o.mountKey).catch(e=>console.warn('Reittier nicht verfügbar',e));
  try{cskin(hero.obj,o.cskin,elcOf(k));}catch(e){console.warn(e);}}
// Ein gemeinsames Bodensiegel pro Story-Kampf. Keine Änderung an den Tiermodellen.
let crest=null;
// Pip und Ausrüstung sind reine Darstellung. Die Knochen bleiben unverändert.
let party=null;
function clearParty(){
  if(!party)return;
  scene.remove(party.root);
  party.root.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
  party=null;
}
function mountParty({form,el,ch}){
  clearParty();
  const root=new THREE.Group(),pip=new THREE.Group(),gear=new THREE.Group();
  scene.add(root);root.add(pip,gear);pip.name='Pip';pip.scale.setScalar(1.42);gear.name='Rüstung';
  function oval(parent,c,x,y,z,w,h,d,lit=false){
    const material=lit?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshStandardMaterial({color:c,roughness:.43,metalness:.25});
    const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),material);
    m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
  }
  const lamp=oval(pip,0xffd238,0,0,0,.115,.14,.115,true);
  oval(pip,0x382344,0,.09,.04,.12,.1,.11);
  const wings=[];
  for(const s of [-1,1]){
    oval(pip,0xfff9bd,s*.045,.1,.142,.017,.026,.015,true);
    wings.push(oval(pip,0xcfffff,s*.125,.14,-.02,.105,.044,.055,true));
  }
  const halo=oval(pip,0xffd44d,0,0,0,.21,.21,.21,true);
  Object.assign(halo.material,{transparent:true,opacity:.19,depthWrite:false,blending:THREE.AdditiveBlending});
  const spine=form&&bone(hero.obj,'Spine2');
  if(spine){
    const gold=0xffbd3a,cloth=0xbe2534,steel=0x203965;
    oval(gear,cloth,0,.045,0,.32,.115,.32);
    oval(gear,cloth,0,-.14,-.25,.205,.28,.064).rotation.x=.32;
    if(form>=2){
      oval(gear,steel,0,-.105,0,.335,.28,.335);
      for(const s of [-1,1]){
        oval(gear,gold,s*.32,.002,0,.213,.115,.25);
        oval(gear,steel,s*.32,.048,0,.19,.118,.232);
        oval(gear,gold,s*.32,.152,0,.053,.038,.06);
      }
    }
    oval(gear,gold,0,-.058,-.326,.135,.15,.06);
    oval(gear,ELC[el]||0x78edff,0,-.058,-.37,.084,.093,.041,true);
  }
  let lumi=null;
  if(ch>8){
    lumi=new THREE.Group();lumi.name='Lumi';root.add(lumi);
    oval(lumi,0x71ffff,0,0,0,.135,.17,.135,true);
    oval(lumi,0x344571,0,.12,.02,.12,.1,.11);
    for(const s of [-1,1]){
      oval(lumi,0xffffff,s*.05,.13,.116,.018,.024,.016,true);
      const wing=oval(lumi,0xf6daff,s*.15,.18,0,.117,.05,.06,true);
      wings.push(wing);
    }
  }
  party={root,pip,lumi,gear,spine,wings,lamp,halo,count:kills,pulse:0};
  followParty(0);
}
function followParty(dt){
  if(!party)return;
  const {root,pip,gear,spine,wings,lamp,halo}=party;
  root.visible=!!STORY&&hero.dead<=0&&!kongShot;
  if(!root.visible)return;
  if(spine){spine.getWorldPosition(gear.position);gear.rotation.y=hero.obj.rotation.y;}
  const t=reduced.matches?0:T;
  if(kills>party.count)party.pulse=.55;
  party.count=kills;party.pulse=Math.max(0,party.pulse-dt);
  hero.obj.getWorldPosition(pip.position);
  pip.position.x+=-1.08+.16*Math.cos(t*2);
  pip.position.y+=1.46+.16*Math.sin(t*3)+(reduced.matches?0:party.pulse*.55);
  if(state==='win'&&!reduced.matches){
    pip.position.x+=1.08+1.24*Math.cos(t*4);
    pip.position.y+=.46+.33*Math.sin(t*4);
    pip.position.z+=.7*Math.sin(t*4);
  }
  if(party.lumi){
    party.lumi.position.copy(pip.position);
    party.lumi.position.x+=.52+.08*Math.sin(t*2);
    party.lumi.position.y+=.59+.14*Math.cos(t*3);
  }
  pip.rotation.y=Math.sin(t*2)*.36;
  wings.forEach((m,i)=>m.rotation.z=(i%2?1:-1)*(.46+.62*Math.sin(t*27)));
  lamp.material.color.setHex(party.pulse?0xfffdb0:0xffd238);
  halo.material.opacity=.19+party.pulse*.7;
}
function clearCrest(){
  clearParty();
  if(!crest)return;
  scene.remove(crest);crest.geometry.dispose();crest.material.map.dispose();crest.material.dispose();crest=null;
}
function crestArt(rank,color='#fff'){
  const cv=document.createElement('canvas');cv.width=cv.height=256;
  const c=cv.getContext('2d');c.translate(128,128);
  c.fillStyle=c.strokeStyle=color;c.lineWidth=5;
  c.beginPath();c.arc(0,0,94,0,2*Math.PI);c.stroke();
  const count=[0,3,5,8,12][rank];
  for(let i=0;i<count;i++){
    c.rotate(2*Math.PI/count);
    c.beginPath();c.moveTo(0,-122);c.lineTo(9,-98);c.lineTo(0,-80);c.lineTo(-9,-98);c.fill();
    if(rank>=2){c.beginPath();c.arc(0,0,108,.13,2*Math.PI/count-.13);c.stroke();}
  }
  if(rank>=3){c.lineWidth=3;c.beginPath();c.arc(0,0,76,0,Math.PI*2);c.stroke();}
  return cv;
}
function makeCrest(rank,el){
  clearCrest();
  if(!rank)return;
  const cv=crestArt(rank);
  const material=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),color:ELC[el]||0xffdf74,transparent:true,opacity:.85,depthWrite:false});
  crest=new THREE.Mesh(new THREE.PlaneGeometry(2.35,2.35),material);
  crest.rotation.x=-Math.PI/2;crest.name='Heldenzeichen';scene.add(crest);
}
function followCrest(){
  if(!crest)return;
  crest.visible=!!STORY&&hero.dead<=0&&!kongShot;
  const p=hero.obj.position;
  crest.position.set(p.x,.05,p.z);
  crest.rotation.z=reduced.matches?0:T*.32;
}
function storyFinish(win,quit){clearBattleEffects();document.querySelectorAll(".duetCue").forEach(el=>el.remove());endKong();clearCrest();const o=STORY;if(!o)return;clearWarmEnemies();clearRide();STORY=null;document.body.classList.remove('story');
  const res={win:!!win,quit:!!quit,wave,waves:WAVES.length,kills,chains,base:Math.max(0,base.hp)/base.max};
  enemies.splice(0).forEach(e=>scene.remove(e.g));bossClear();spawnQ.length=0;state='menu';$('#winFx')?.remove();$('#over').style.display='none';$('#lvup').style.display='none';hero.lock=0;
  o.onEnd(res);}
// Weltboss: 2 Minuten so viel Schaden wie möglich; Boss ist unbesiegbar, Helfer kommen in Schüben
// Prüfungskampf (Turm, Dungeon): Wellen in der Arena, ein Leben, Sieg wenn alle Wellen besiegt sind
function trTick(dt){const T=WB;GameIcons.setText($('#wave'),(T.short||T.title)+' · '+Math.max(1,Math.min(T.wi,T.waves.length))+'/'+T.waves.length);if(T.fin||T.over)return;
  if(T.pend>0||enemies.some(e=>e.hp>0))return;
  if(T.wi>=T.waves.length){resetOffers();state='win';T.fin=1;hero.lock=99;hero.face=0;if(hero.act.cheer)play('cheer',.2,{restart:true});winFx(T.title+' geschafft');setTimeout(()=>{if(WB===T)wbFinish(false,true);},1550);return;}
  T.gap-=dt;if(T.gap>0)return;T.gap=1.4;const L=T.waves[T.wi++];T.pend=L.length;if(T.wi>1)toast('Welle '+T.wi+'/'+T.waves.length+(L.includes('boss')?' · \ud83d\udc79 Boss!':''),1200);
  L.forEach((t,i)=>later(()=>{T.pend--;if(WB!==T)return;const e=makeBug(t);e.chase=1;const p=e.g.position;if(ARENA){const a=rnd(0,6.283);p.set(ARX+Math.cos(a)*(ARR-1.3),0,ARZ+Math.sin(a)*(ARR-1.3));}e.lx=p.x;e.lz=p.z;if(t==='boss')SX('boss');
    emit(p.clone().setY(.6),{n:t==='boss'?24:8,col:[0xb46bff,0xffffff],spd:3,life:.6,size:t==='boss'?1.1:.5,end:1.8,drag:3,lift:1});},i*170));}
// GDD 6/7. Dieselben Grenzwerte und derselbe gerundete Schaden wie bei der Abrechnung.
function titanProgress(){
  const track=$('#titanTrack'),steps=WB?.steps;
  track.hidden=!steps;
  if(!steps)return;
  const damage=Math.round(WB.dmg*WB.k),max=steps[steps.length-1];
  if(WB.world){
    const next=steps.find(n=>n>damage)||max;
    track.firstElementChild.style.setProperty('--fill',Math.min(100,damage/next*100)+'%');
    track.firstElementChild.innerHTML='';
    track.lastElementChild.textContent=(damage>=max?'✓ ':'Ziel ')+next.toLocaleString('de-DE')+' · '+steps.filter(n=>damage>=n).length+'/'+steps.length;
    delete track.dataset.tier;return;
  }
  track.firstElementChild.style.setProperty('--fill',Math.min(100,damage/max*100)+'%');
  const tier=steps.filter(n=>damage>=n).length;
  if(track.dataset.tier!==String(tier)){
    track.dataset.tier=tier;
    track.firstElementChild.innerHTML=steps.map(n=>'<i style="left:'+100*n/max+'%"></i>').join('');
    track.lastElementChild.innerHTML=steps.map(n=>'<b style="left:'+100*n/max+'%" class="'+(damage>=n?'earned':'')+'">'+(damage>=n?'✓ ':'')+n/1000+'k</b>').join('');
  }
}
function wbTick(dt){if(WB.trial){trTick(dt);return;}WB.t-=dt;WB.addT-=dt;if(WB.steps)titanProgress();const m=Math.floor(Math.max(0,WB.t)/60),sc=Math.floor(Math.max(0,WB.t)%60);
  GameIcons.setText($('#wave'),'\u23f1 '+m+':'+String(sc).padStart(2,'0')+' · \ud83d\udca5 '+Math.round(WB.dmg*WB.k).toLocaleString('de-DE'));
  if(WB.addT<=0){WB.addT=Math.max(4,7-(120-WB.t)/40);const n=2+Math.floor((120-WB.t)/30);for(let i=0;i<n;i++){const e=makeBug(Math.random()<.2?'brecher':'normal');e.chase=1;e.dmg=Math.max(1,Math.round(e.dmg*.6));const p=e.g.position;const a=rnd(0,6.283);p.set(ARX+Math.cos(a)*(ARR-1),0,ARZ+Math.sin(a)*(ARR-1));e.lx=p.x;e.lz=p.z;}}
  if(WB.t<=0&&!WB.done){WB.done=1;wbFinish(false);}}
function wbFinish(quit,win){const o=WB;if(!o)return;clearBattleEffects();clearWarmEnemies();WB=null;document.body.classList.remove('wb');leaveArena();hero.obj.position.set(0,0,Z_BASE-5);hero.dead=0;hero.hp=hero.max;clearRide();STORY=null;document.body.classList.remove('story');const dmg=o.dmg*o.k;
  enemies.splice(0).forEach(e=>scene.remove(e.g));marks.splice(0).forEach(m=>{releaseMesh(m.o);releaseMesh(m.r);});bossClear();spawnQ.length=0;state='menu';$('#lvup').style.display='none';hero.lock=0;$('#winFx')?.remove();o.onEnd({quit:!!quit,dmg,win:!!win,kills,chains});}
function snapCam(){const o=hero.obj.position,ax=ARENA?ARENA.x:0,t=new THREE.Vector3(ax+(o.x-ax)*.5,0,o.z-5);camTgt.copy(t);camera.position.set(ax+(t.x-ax)*.6,24,t.z+20);camera.lookAt(t);}
// Die Bilder bleiben dekodiert, auch wenn zwischen zwei Kämpfen das Menü aktiv ist.
const decoded=new Map(),skillArt={};
function readyImage(src){
  if(!decoded.has(src)){
    const img=new Image();img.src=src;
    decoded.set(src,img.decode().then(()=>img).catch(err=>{decoded.delete(src);throw err;}));
  }
  return decoded.get(src);
}
function preloadCards(){
  return Promise.all(Object.entries(AB).map(async([id,a])=>{
    const src='img/ab_'+id+'.webp';
    try{await readyImage(src);skillArt[id]=src;}
    catch{const alt=GameIcons.source(elements[a.el]);await readyImage(alt);skillArt[id]=alt;}
  }));
}
function preloadMarks(){
  return Promise.all(Object.values(elements).map(id=>readyImage(GameIcons.source(id))));
}
let battleId=0,preparing=false;
function resetEntry(){
  TS=1;$('#spd').textContent='×1';$('#spd').classList.remove('on');$('#spd').setAttribute('aria-label','Spieltempo: ×1');
  hero.upA?.stop();hero.upA=null;hero.dustT=0;
  battleId++;chains=0;state='loading';clearBattleEffects();bossClear();endKong();
  enemies.splice(0).forEach(e=>scene.remove(e.g));spawnQ.length=0;spawnT=0;
  kills=wave=gold=fightT=0;tap=null;joy.id=null;joy.x=joy.y=0;$('#joy').classList.remove('on');
  Object.assign(hero,{lock:0,atkCd:0,dead:0,s1:0,ult:0,rootT:0,slowT:0,push:null});
  resetAbil();activeOffer=[];kitShown='';
  clearTimeout(toast.t);$('#toast').style.opacity=0;$('#flash').style.opacity=0;
  $('#winFx')?.remove();$('#over').style.display='none';$('#bossLife').hidden=true;
  for(const id of ['wave','lvOwn','lvC','sups3','slots','gold'])$('#'+id).replaceChildren();
  $('#wave').removeAttribute('title');$('#kills').textContent='0 besiegt';$('#lvl').textContent='1';$('#xpt').textContent='0 EP';$('#xpi').style.width='0%';
  $('#fight').style.display='none';$('.skills').style.visibility='hidden';
}
async function prepareBattle(mode,o,init){
  if(preparing||STORY)return;
  preparing=true;
  const cover=document.createElement('section'),tip=pairs[(o.lv??o.l??0)%pairs.length];
  cover.id='ldCover';
  cover.innerHTML='<div>'+GameIcon(mode==='trial'?'tower':mode==='boss'?'trophy':'map',104)+
    '<small></small><h2></h2><progress max="7" value="0"></progress><b></b><p>'+GameIcon(elements[tip[0]],30)+' + '+GameIcon(elements[tip[1]],30)+'<strong>'+tip[2]+'</strong>'+tip[5]+'</p></div>';
  document.body.append(cover);
  cover.querySelector('small').textContent=WORLDS[o.w].n;
  cover.querySelector('h2').textContent=o.title||o.name||'Welt '+o.ch+'-'+o.lvl;
  const progress=cover.querySelector('progress');
  const done=()=>{progress.value++;cover.querySelector('b').textContent=Math.round(100*progress.value/progress.max)+' %';};
  try{
    resetEntry();delete $('#gold').dataset.value;done();
    await Promise.all([preloadCards(),preloadMarks(),preloadEnemies(o.w),loadPack(MODELS[o.hero]?o.hero:'schimpanse')].map(p=>p.then(done)));
    await init(o);
    await Promise.all([floorReady,...Array.from(document.querySelectorAll('#lvC img,#lvOwn img'),i=>i.decode())]);
    done();syncVitals();snapCam();renderer.render(scene,camera);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));done();
  }catch(err){
    console.warn('Kampf konnte nicht vorbereitet werden',err);
    if(WB)wbFinish(true);else if(STORY)storyFinish(false,true);else window.BEMETA.show();
  }finally{cover.remove();preparing=false;clock.getDelta();}
}
function syncVitals(){
  $('#hpb').style.width=hero.hp/hero.max*100+'%';$('#baseb').style.width=Math.max(0,base.hp/base.max*100)+'%';
  $('#kills').textContent=kills+' besiegt';
  if(!WB&&$('#gold').dataset.value!==String(gold)){
    $('#gold').dataset.value=gold;$('#gold').innerHTML=GameIcon('build-gold',24)+' '+gold;
  }
  kitLabels();$('#lvl').textContent=lvl+1;$('#xpi').style.width=xp/xpNeed()*100+'%';$('#xpt').textContent=xp+'/'+xpNeed()+' EP';
  const cd=(id,ratio,text)=>{
    const meter=$('#'+id),button=meter.parentElement;
    button.classList.toggle('charged',ratio>=1);
    button.style.setProperty('--ready',Math.min(1,ratio)*360+'deg');
    if(button.dataset.time!==text)button.dataset.time=text;
  };
  cd('cd1',1-hero.s1/hero.s1Max,hero.s1>0?Math.ceil(hero.s1)+' s':'');
  cd('cdU',hero.ult/100,hero.ult<100?Math.floor(hero.ult)+' %':'');
  const boss=enemies.find(e=>e.type==='boss'&&e.hp>0);
  const bar=$('#bossLife');bar.hidden=!boss;
  if(boss){
    // Unsterbliche Rekordbosse verwenden die gleiche Zeitachse wie die Phasen-KI.
    const percent=Math.ceil(100*(boss.wb&&WB?clamp(WB.t/WB.t0,0,1):boss.hp/boss.max));
    bar.firstElementChild.style.width=percent+'%';
    bar.lastElementChild.textContent=(boss.name||W().nm.boss)+(boss.wb?' · Phase '+(1+(boss.bph||0))+'/3':' · '+percent+' %');
  }
}

/* Drehbarer 3D-Held für die Menüs: eigener kleiner Renderer, Klon des geladenen Helden-Modells, Idle-Animation, Wischen dreht */
/* Farb-Skins: gleiches Modell, andere Materialien plus Leuchten – gelten für alle Helden */
const CSK={gold:{c:0xfff0b0,e:0xb07800,ei:.55,g:0xffd84a,ol:0x8a5a00},kristall:{c:0xc8f4ff,e:0x2a7ab0,ei:.55,op:.8,g:0x9fe8ff},schatten:{c:0x7a6a98,e:0x3a0a70,ei:.35,g:0xb46bff,ol:0xa050ff},aura:{c:0xffffff,e:null,ei:.18,g:null}};
const MBASE=new WeakMap();let CSKTX=null;const elcOf=k=>{const e=HERO_EL[k]||'stab';return ELC[e==='stab'?'blitz':e]||0xffe45c;};
function cskin(obj,mode,elc){if(!obj)return;const S=CSK[mode];
  obj.traverse(n=>{if(!n.isMesh||n.name==='csg')return;const base=MBASE.get(n.material)||n.material;n.material=base;if(!S)return;
    const isOl=base.side===THREE.BackSide;const m=base.clone();MBASE.set(m,base);
    if(isOl){if(S.ol&&m.color)m.color.set(S.ol);n.material=m;return;}
    if(m.color)m.color.multiply(new THREE.Color(S.c));if(m.emissive){m.emissive.set(S.e!=null?S.e:elc);m.emissiveIntensity=S.ei;}
    if(S.op){m.transparent=true;m.opacity=S.op;}n.material=m;});
  const old=obj.getObjectByName('csg');if(old)old.parent.remove(old);if(!S)return;
  if(!CSKTX){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.4,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);CSKTX=new THREE.CanvasTexture(c);}
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:CSKTX,color:S.g!=null?S.g:elc,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.5}));sp.name='csg';
  obj.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(obj),h=(bb.max.y-bb.min.y)/Math.max(1e-4,obj.scale.y);sp.scale.set(h*1.6,h*1.6,1);sp.position.set(0,h*.5,0);sp.renderOrder=-2;
  sp.onBeforeRender=()=>{sp.material.opacity=.38+.16*Math.sin(performance.now()/380);};obj.add(sp);}
let HV=null;function heroViewStop(){if(HV){HV.stop();HV=null;}}
/*MOUNT-START*/
// ===== Reittiere als kleine 3D-Modelle =====
// Oberkante (Standfläche) liegt bei y=0, Radius etwa 1. Der Held steht darauf; beides dreht und schwebt gemeinsam.
function mountMesh(key){const G=new THREE.Group(),A=[];
  const T3=(c,x={})=>toon(c,x),BM=(c,o=1,x={})=>new THREE.MeshBasicMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o>=1,fog:false,...x});
  const add=(geo,mat,p=[0,0,0],s=1,r=[0,0,0],par=G)=>{const m=new THREE.Mesh(geo,mat);m.position.set(p[0],p[1],p[2]);if(typeof s==='number')m.scale.setScalar(s);else m.scale.set(s[0],s[1],s[2]);m.rotation.set(r[0],r[1],r[2]);par.add(m);return m;};
  const ctex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
  const sph=(n=16)=>new THREE.SphereGeometry(1,n,Math.max(8,Math.round(n*.7)));
  const flat=g=>{const f=g.index?g.toNonIndexed():g;f.computeVertexNormals();return f;};
  const piv=(a,par=G)=>{const p=new THREE.Group();p.rotation.y=a;par.add(p);return p;};
  // flache Form mit gemaltem Bild (Blatt, Feder): Umriss als Punkte [x,z], Bild über die ganze Fläche
  const leafGeo=(pts,curl=.16,sag=.05)=>{const sh=new THREE.Shape();pts.forEach((p,i)=>i?sh.lineTo(p[0],p[1]):sh.moveTo(p[0],p[1]));const g=new THREE.ShapeGeometry(sh,1);let x0=9,x1=-9,y0=9,y1=-9;pts.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);});
    const P=g.attributes.position,U=g.attributes.uv;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i);U.setXY(i,(x-x0)/(x1-x0),(y-y0)/(y1-y0));P.setXYZ(i,x,x*x*curl-y*y*sag,-y);}g.computeVertexNormals();return g;};
  const outline=(n,f)=>{const a=[];for(let i=0;i<n;i++){const t=i/n*Math.PI*2;a.push(f(t));}return a;};
  switch(key){
  case 'veh1':{const tx=ctex(160,256,(g,w,h)=>{g.fillStyle='#b3262b';g.fillRect(0,0,w,h);g.strokeStyle='#f0c24a';g.lineWidth=10;g.strokeRect(9,9,w-18,h-18);g.fillStyle='#8a1620';g.fillRect(26,26,w-52,h-52);g.strokeStyle='#f0c24a';g.lineWidth=3;g.strokeRect(26,26,w-52,h-52);
      g.fillStyle='#f0c24a';for(let i=0;i<3;i++){const cy=64+i*64,cx=w/2;g.beginPath();g.moveTo(cx,cy-26);g.lineTo(cx+22,cy);g.lineTo(cx,cy+26);g.lineTo(cx-22,cy);g.closePath();g.fill();}g.fillStyle='#b3262b';for(let i=0;i<3;i++){g.beginPath();g.arc(w/2,64+i*64,8,0,7);g.fill();}});
    const geo=new THREE.PlaneGeometry(1.45,2.3,6,18);geo.rotateX(-Math.PI/2);add(geo,T3(0xffffff,{map:tx,side:THREE.DoubleSide}));const P=geo.attributes.position,Z0=Float32Array.from(P.array);
    const wave=(z,t)=>Math.sin(z*2.6+t*3.2)*.07*Math.min(1,Math.abs(z)*1.1)-.02;
    A.push(t=>{for(let i=0;i<P.count;i++){const x=Z0[i*3],z=Z0[i*3+2];P.setY(i,wave(z,t)+Math.sin(x*4+t*2)*.012);}P.needsUpdate=true;geo.computeVertexNormals();});
    for(const sx of[-1,1])for(const sz of[-1,1]){const ts=add(new THREE.ConeGeometry(.05,.22,6),T3(0xf0c24a),[sx*.74,-.12,sz*1.16],1,[sz*-.5,0,sx*.5]);A.push(t=>{ts.position.y=wave(sz*1.15,t)-.1;});}
    break;}
  case 'veh2':{add(sph(),T3(0xc8323a),[0,-.21,0],[.56,.17,1.16]);add(sph(),T3(0xf4f1ea),[0,-.13,.02],[.5,.11,1.06]);add(new THREE.CylinderGeometry(1,1,.03,22),T3(0x3b3f4a),[0,-.022,0],[.33,1,.62]);
    add(sph(10),T3(0x7fd6ff),[0,-.1,.82],[.2,.08,.26]);
    for(const s of[-1,1]){add(new THREE.BoxGeometry(.07,.28,.42),T3(0xc8323a),[s*.5,-.16,-.78],1,[.25,0,s*-.85]);add(new THREE.CylinderGeometry(.1,.12,.3,10),T3(0x8a8f9a),[s*.2,-.2,-1.12],1,[Math.PI/2,0,0]);
      const f=add(new THREE.ConeGeometry(.1,.5,8),BM(0xffa030,.9,{blending:THREE.AdditiveBlending}),[s*.2,-.2,-1.5],1,[-Math.PI/2,0,0]);const f2=add(new THREE.ConeGeometry(.055,.3,8),BM(0xfff2b0,.95,{blending:THREE.AdditiveBlending}),[s*.2,-.2,-1.4],1,[-Math.PI/2,0,0]);
      A.push(t=>{const k=.8+Math.sin(t*38+s)*.2+Math.sin(t*23)*.12;f.scale.set(1,k,1);f.position.z=-1.27-.25*k;f2.scale.set(1,k,1);f2.position.z=-1.27-.15*k;});}
    add(new THREE.BoxGeometry(.05,.3,.4),T3(0xc8323a),[0,.04,-.86],1,[.3,0,0]);break;}
  case 'veh3':{const dark=T3(0x56617a),mid=T3(0x77839c),lite=T3(0xaab4c8);
    [[0,0,.66,dark],[.55,.08,.5,mid],[-.55,.05,.5,dark],[.3,-.42,.47,mid],[-.32,-.4,.48,dark],[.26,.46,.46,dark],[-.28,.46,.45,mid],[.95,0,.35,lite],[-.95,.02,.36,mid],[0,.74,.34,lite],[0,-.72,.34,mid]].forEach(([x,z,r,m],i)=>{const b=add(sph(12),m,[x,-r*.6,z],[r,r*.6,r]);A.push(t=>{const k=1+Math.sin(t*1.6+i*1.7)*.04;b.scale.set(r*k,r*.6,r*k);});});
    [[.5,.3],[-.45,.25],[.05,-.4],[-.1,.5]].forEach(([x,z],i)=>{const b=new THREE.Group();b.position.set(x,-.62,z);G.add(b);const m=BM(0xffe45c);add(new THREE.BoxGeometry(.05,.24,.05),m,[0,-.1,0],1,[0,0,.5],b);add(new THREE.BoxGeometry(.05,.24,.05),m,[.03,-.28,0],1,[0,0,-.5],b);add(new THREE.BoxGeometry(.04,.2,.04),m,[0,-.45,0],1,[0,0,.45],b);A.push(t=>{b.visible=Math.sin(t*9+i*2.1)+Math.sin(t*23+i)>.55;});});
    break;}
  case 'm_blatt':{const pts=outline(28,t=>{const c=Math.cos(t),s=Math.sin(t);return[s*.78*(1-.28*c),c*1.22];});
    const tx=ctex(128,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#2f8a34');gr.addColorStop(1,'#58b548');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='#a6e07a';g.lineCap='round';g.lineWidth=7;g.beginPath();g.moveTo(w/2,4);g.lineTo(w/2,h-4);g.stroke();g.lineWidth=3;for(let i=0;i<7;i++){const y=30+i*30;for(const s of[-1,1]){g.beginPath();g.moveTo(w/2,y+18);g.quadraticCurveTo(w/2+s*30,y+6,w/2+s*58,y-12);g.stroke();}}g.strokeStyle='rgba(20,70,25,.35)';g.lineWidth=2;for(let i=0;i<7;i++){const y=44+i*30;for(const s of[-1,1]){g.beginPath();g.moveTo(w/2+s*4,y+18);g.quadraticCurveTo(w/2+s*30,y+6,w/2+s*56,y-10);g.stroke();}}});
    add(leafGeo(pts,.2,.05),T3(0xffffff,{map:tx,side:THREE.DoubleSide}));add(new THREE.CylinderGeometry(.035,.05,.4,6),T3(0x3a7a2c),[0,-.1,1.36],1,[1.9,0,0]);
    for(const s of[-1,1])add(new THREE.TorusGeometry(.16,.025,6,14,4.2),T3(0x2f6a28),[s*.5,-.12,.6*s],1,[1.2,s,0]);break;}
  case 'm_lotus':{add(new THREE.CylinderGeometry(.5,.42,.14,18),T3(0xfbd3dc),[0,-.07,0]);add(new THREE.CylinderGeometry(.3,.3,.02,14),T3(0xf7e08a),[0,.002,0]);
    const pet=(n,R,y,tilt,sc,col,off=0)=>{for(let i=0;i<n;i++){const p=piv(i/n*6.283+off);const m=add(sph(10),T3(col),[0,y,R],sc,[tilt,0,0],p);A.push(t=>{m.rotation.x=tilt+Math.sin(t*1.3+i)*.03;});}};
    pet(8,.6,-.05,-.5,[.2,.05,.4],0xf7a9bf);pet(10,.86,-.17,-.28,[.25,.05,.5],0xee86a6,.31);pet(6,.7,-.36,.12,[.24,.04,.46],0x4f9a48,.2);add(sph(12),T3(0x3f8a3c),[0,-.5,0],[.34,.26,.34]);break;}
  case 'm_panzer':{const tx=ctex(256,256,(g,w,h)=>{g.fillStyle='#3f7a34';g.fillRect(0,0,w,h);const R=30;for(let r=-1;r<6;r++)for(let c=-1;c<6;c++){const cx=c*R*1.74+(r%2?R*.87:0),cy=r*R*1.5;g.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6;g[k?'lineTo':'moveTo'](cx+Math.cos(a)*R*.86,cy+Math.sin(a)*R*.86);}g.closePath();g.fillStyle='#5a9c45';g.fill();g.strokeStyle='#27521f';g.lineWidth=4;g.stroke();g.beginPath();g.arc(cx,cy,R*.34,0,7);g.fillStyle='#74b558';g.fill();}});tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.repeat.set(3,1.4);
    add(new THREE.SphereGeometry(1,24,10,0,Math.PI*2,0,Math.PI/2),T3(0xffffff,{map:tx}),[0,-.6,0],[.93,.6,1.1]);add(new THREE.CylinderGeometry(1.04,.94,.16,24),T3(0xcdb77e),[0,-.64,0],[1,1,1.16]);add(sph(14),T3(0xe2d2a0),[0,-.7,0],[.92,.22,1.08]);for(const sx of[-1,1])for(const sz of[-1,1])add(sph(8),T3(0x6a9a4a),[sx*.8,-.72,sz*.85],[.2,.1,.26]);add(sph(10),T3(0x6a9a4a),[0,-.62,1.32],[.2,.17,.26]);break;}
  case 'm_runen':{add(flat(new THREE.CylinderGeometry(1,.84,.34,9)),T3(0x77745f),[0,-.17,0]);add(flat(new THREE.ConeGeometry(.8,.55,7)),T3(0x5a584a),[0,-.6,0],1,[Math.PI,0,0]);add(new THREE.CircleGeometry(.62,24),T3(0x5c5d50),[0,.004,0],1,[-Math.PI/2,0,0]);
    const ringM=BM(0x7dff9a,.95,{side:THREE.DoubleSide});add(new THREE.RingGeometry(.64,.76,36),ringM,[0,.008,0],1,[-Math.PI/2,0,0]);
    for(let i=0;i<9;i++){const p=piv(i/9*6.283+.35);const m=BM(0x7dff9a,.9);add(new THREE.BoxGeometry(.1,.15,.02),m,[0,-.17,.925],1,[.24,0,i%2?.3:-.2],p);A.push(t=>{m.opacity=.55+.4*Math.sin(t*2.4+i*.7);});}
    for(let i=0;i<4;i++){const r=add(flat(new THREE.DodecahedronGeometry(.11+.03*(i%2),0)),T3(0x8a8672),[0,0,0]);A.push(t=>{const a=t*.9+i*1.571;r.position.set(Math.cos(a)*1.32,-.28+Math.sin(t*1.7+i)*.1,Math.sin(a)*1.32);r.rotation.set(t+i,t*.7,0);});}
    A.push(t=>{ringM.opacity=.7+.25*Math.sin(t*2.4);});break;}
  case 'm_eis':{add(flat(new THREE.CylinderGeometry(1,.9,.2,7)),T3(0xeaf8ff),[0,-.1,0]);add(flat(new THREE.CylinderGeometry(.9,.56,.42,7)),T3(0x9fd8f5),[0,-.41,0]);add(flat(new THREE.ConeGeometry(.56,.75,6)),T3(0x68bcea),[0,-.99,0],1,[Math.PI,.4,0]);
    for(let i=0;i<8;i++){const p=piv(i/8*6.283+.2);add(new THREE.ConeGeometry(.07,.28+.14*(i%3),5),T3(0xd3f0ff),[0,-.36-.07*(i%3),.84],1,[Math.PI,0,0],p);}
    for(let i=0;i<3;i++){const s=add(new THREE.OctahedronGeometry(.05,0),BM(0xffffff,.9),[0,0,0]);A.push(t=>{const a=t*.7+i*2.1;s.position.set(Math.cos(a)*1.15,-.2+Math.sin(t*2+i)*.25,Math.sin(a)*1.15);s.scale.setScalar(.7+.5*Math.sin(t*5+i*2));});}break;}
  case 'm_lava':{const tx=ctex(256,256,(g,w,h)=>{g.fillStyle='#33211e';g.fillRect(0,0,w,h);const crack=(lw,col)=>{g.strokeStyle=col;g.lineWidth=lw;g.lineCap='round';g.lineJoin='round';[[[128,128],[90,70],[40,50]],[[128,128],[190,95],[236,60]],[[128,128],[150,190],[120,240]],[[128,128],[70,160],[20,190]],[[90,70],[110,20]],[[190,95],[220,150]],[[150,190],[200,225]],[[70,160],[60,230]]].forEach(l=>{g.beginPath();l.forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.stroke();});};crack(26,'#b3340c');crack(15,'#ff7a1a');crack(6,'#ffe08a');});
    add(flat(new THREE.CylinderGeometry(1,.9,.4,6)),T3(0x3d2925),[0,-.2,0]);add(new THREE.CircleGeometry(.985,6,Math.PI/6),BM(0xffffff,1,{map:tx}),[0,.004,0],1,[-Math.PI/2,0,0]);
    const gl=BM(0xff7a1a,.95);add(flat(new THREE.CylinderGeometry(.9,.78,.12,6)),gl,[0,-.46,0]);add(flat(new THREE.ConeGeometry(.78,.5,6)),T3(0x2c1c1a),[0,-.76,0],1,[Math.PI,0,0]);
    for(let i=0;i<6;i++){const p=piv(i/6*6.283+.5);add(new THREE.ConeGeometry(.07,.26,5),BM(0xff9a2a),[0,-.6,.72],1,[Math.PI,0,0],p);}
    for(let i=0;i<6;i++){const s=add(sph(6),BM(0xffc040,.9,{blending:THREE.AdditiveBlending}),[0,0,0],.04);A.push(t=>{const k=(t*.5+i*.17)%1,a=i*2.4;s.position.set(Math.cos(a)*(.5+.5*((i*37)%10)/10),-.5+k*1.1,Math.sin(a)*(.5+.5*((i*53)%10)/10));s.scale.setScalar(.05*(1-k));});}
    A.push(t=>{gl.color.setHSL(.06,1,.5+.06*Math.sin(t*3));});break;}
  case 'm_mond':{const R=1.45,a=.9,t0=.3,sh=new THREE.Shape(),N=18,th=f=>t0*Math.cos(f/a*Math.PI/2)**.7+.02;
    for(let i=0;i<=N;i++){const f=-a+2*a*i/N;sh[i?'lineTo':'moveTo'](R*Math.sin(f),R*(1-Math.cos(f)));}
    for(let i=N;i>=0;i--){const f=-a+2*a*i/N,d=th(f);sh.lineTo(R*Math.sin(f)+Math.sin(f)*d,R*(1-Math.cos(f))-Math.cos(f)*d);}
    const g=new THREE.ExtrudeGeometry(sh,{depth:.4,bevelEnabled:true,bevelThickness:.07,bevelSize:.05,bevelSegments:2,curveSegments:4});g.translate(0,0,-.2);g.rotateY(Math.PI/2);
    add(g,T3(0xe4defa,{emissive:0x4a3f8a,emissiveIntensity:.4}));for(const z of[-.55,0,.55])add(new THREE.OctahedronGeometry(.07,0),BM(0xb69cff),[.26,-.12-Math.abs(z)*-.28+(1.45*(1-Math.cos(z/1.45)))*1,z],[.5,1,1]);add(new THREE.CircleGeometry(.9,24),BM(0x9a6bff,.22,{blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),[0,-.34,0],[.8,1.25,1],[-Math.PI/2,0,0]);
    for(let i=0;i<6;i++){const s=add(new THREE.OctahedronGeometry(.055,0),BM(i%2?0xffffff:0xcdb6ff,.95),[0,0,0]);A.push(t=>{const a2=t*.8+i*1.047;s.position.set(Math.cos(a2)*.85,-.05+Math.sin(t*1.6+i*1.3)*.3,Math.sin(a2)*1.3);s.scale.setScalar(.6+.6*Math.abs(Math.sin(t*3+i)));s.rotation.y=t*2;});}break;}
  case 'm_sonne':{add(new THREE.CylinderGeometry(.85,.8,.14,30),T3(0xf2b632),[0,-.07,0]);add(new THREE.TorusGeometry(.56,.035,6,30),T3(0xb9791a),[0,.0,0],1,[Math.PI/2,0,0]);add(new THREE.CylinderGeometry(.2,.2,.02,16),T3(0xffe08a),[0,.004,0]);
    for(let i=0;i<8;i++){const p=piv(i/8*6.283);add(new THREE.BoxGeometry(.03,.012,.26),T3(0xb9791a),[0,.004,.37],1,[0,0,0],p);}
    const fl=new THREE.Group();fl.position.y=-.07;G.add(fl);for(let i=0;i<14;i++){const p=piv(i/14*6.283,fl);const m=add(new THREE.ConeGeometry(.13,.44,5),BM(i%2?0xff8a1e:0xffc93a),[0,0,1],1,[Math.PI/2,0,0],p);A.push(t=>{const k=.85+.3*Math.sin(t*6+i*1.9);m.scale.set(1,k,1);m.position.z=.82+.22*k;});}
    add(new THREE.CircleGeometry(1.25,24),BM(0xffa030,.25,{blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),[0,-.2,0],1,[-Math.PI/2,0,0]);A.push(t=>{fl.rotation.y=t*.5;});break;}
  case 'm_wirbel':{const sp=ctex(256,256,(g,w,h)=>{g.fillStyle='#3fb9b0';g.beginPath();g.arc(128,128,128,0,7);g.fill();g.lineCap='round';for(let k=0;k<3;k++){g.strokeStyle=k?'rgba(255,255,255,.55)':'#bff5ea';g.lineWidth=k?5:13;g.beginPath();for(let i=0;i<=120;i++){const a=i/120*9+k*2.1,r=6+i/120*118;g[i?'lineTo':'moveTo'](128+Math.cos(a)*r,128+Math.sin(a)*r);}g.stroke();}});
    const st=ctex(128,64,(g,w,h)=>{g.fillStyle='#48bfb5';g.fillRect(0,0,w,h);g.strokeStyle='#d6fff6';g.lineWidth=5;for(let i=-2;i<6;i++){g.beginPath();g.moveTo(i*32,h);g.lineTo(i*32+46,0);g.stroke();}});st.wrapS=THREE.RepeatWrapping;st.repeat.set(3,1);
    const top=add(new THREE.CircleGeometry(1,30),BM(0xffffff,1,{map:sp,side:THREE.DoubleSide}),[0,-.01,0],1,[-Math.PI/2,0,0]);A.push(t=>{top.rotation.z=t*2.6;});
    [[1,.66,.3,-.17],[.64,.4,.3,-.47],[.38,.2,.28,-.76],[.18,.05,.26,-1.03]].forEach(([r1,r2,h,y],i)=>{const m=add(new THREE.CylinderGeometry(r1,r2,h,22,1,true),BM(0xffffff,.82-i*.08,{map:st,side:THREE.DoubleSide}),[0,y,0]);A.push(t=>{m.rotation.y=-t*(2.4+i*1.3);m.position.x=Math.sin(t*2.2+i*.9)*.035*(i+1);m.position.z=Math.cos(t*1.9+i*.9)*.035*(i+1);});});
    for(let i=0;i<3;i++){const w=add(new THREE.TorusGeometry(1.12,.022,5,18,1.6),BM(0xe6fffa,.8),[0,-.15-i*.22,0],1-i*.2,[Math.PI/2,0,0]);A.push(t=>{w.rotation.z=t*(1.8+i*.6)+i*2.1;});}break;}
  case 'm_drache':{const red=T3(0xb5452c),dk=T3(0x8a2f22),belly=T3(0xe8b27a);
    add(sph(),red,[0,-.5,0],[.5,.38,.86]);add(sph(12),belly,[0,-.6,.05],[.4,.3,.7]);add(new THREE.CylinderGeometry(.5,.5,.08,20),T3(0x9a6a3a),[0,-.04,0]);add(new THREE.TorusGeometry(.5,.035,6,22),T3(0x6a4526),[0,-.02,0],1,[Math.PI/2,0,0]);
    const hd=new THREE.Group();hd.position.set(0,-.34,.92);G.add(hd);add(sph(12),red,[0,0,0],[.3,.28,.34],[0,0,0],hd);add(sph(10),red,[0,-.06,.3],[.2,.15,.24],[0,0,0],hd);add(sph(8),belly,[0,-.13,.26],[.17,.08,.2],[0,0,0],hd);
    for(const s of[-1,1]){add(new THREE.ConeGeometry(.06,.32,6),T3(0xf2e2b8),[s*.16,.26,-.12],1,[-.6,0,s*-.25],hd);add(sph(8),BM(0xffffff),[s*.2,.08,.2],.065,[0,0,0],hd);add(sph(6),BM(0x1a1208),[s*.225,.08,.245],.035,[0,0,0],hd);add(sph(6),BM(0x2a120a),[s*.07,-.02,.52],.022,[0,0,0],hd);}
    A.push(t=>{hd.rotation.x=Math.sin(t*1.4)*.08;hd.rotation.y=Math.sin(t*.8)*.12;});
    const tl=new THREE.Group();tl.position.set(0,-.5,-.72);G.add(tl);add(new THREE.ConeGeometry(.22,1,8),red,[0,0,-.45],1,[-Math.PI/2,0,0],tl);add(new THREE.ConeGeometry(.13,.26,4),dk,[0,0,-1.02],[1,1,.4],[-Math.PI/2,0,0],tl);A.push(t=>{tl.rotation.y=Math.sin(t*2)*.3;});
    for(const sx of[-1,1])for(const sz of[-1,1]){add(new THREE.CylinderGeometry(.12,.1,.3,8),red,[sx*.34,-.86,sz*.42]);add(sph(8),dk,[sx*.34,-1.02,sz*.42+.06],[.13,.07,.17]);}
    for(let i=0;i<4;i++)add(new THREE.ConeGeometry(.06,.16,4),dk,[0,-.14,-.3-i*.17],1,[-.4,0,0]);
    const wsh=new THREE.Shape();[[0,0],[.5,.42],[1.25,.5],[1.02,.02],[.8,-.3],[.52,-.14],[.3,-.42],[0,-.3]].forEach((p,i)=>i?wsh.lineTo(p[0],p[1]):wsh.moveTo(p[0],p[1]));const wg=new THREE.ShapeGeometry(wsh);wg.rotateX(-Math.PI/2);
    for(const s of[-1,1]){const w=new THREE.Group();w.position.set(s*.36,-.3,.1);w.scale.x=s;G.add(w);add(wg,T3(0x8a2f22,{side:THREE.DoubleSide}),[0,0,0],1,[0,0,0],w);add(new THREE.CylinderGeometry(.035,.02,1.3,5),red,[.62,.01,-.25],1,[0,.38,Math.PI/2],w);A.push(t=>{w.rotation.z=s*(.18+Math.sin(t*5.5)*.42);});}
    break;}
  case 'm_feder':{const pts=outline(30,t=>{const c=Math.cos(t),s=Math.sin(t);return[s*.5*(1-.5*c)*(1+.08*Math.sin(t*9)),c*1.3];});
    const tx=ctex(128,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#ffb93a');gr.addColorStop(.55,'#f0621e');gr.addColorStop(1,'#b3261a');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='rgba(255,236,170,.5)';g.lineWidth=2.5;for(let i=0;i<22;i++){const y=10+i*12;for(const s of[-1,1]){g.beginPath();g.moveTo(w/2,y+16);g.lineTo(w/2+s*62,y-8);g.stroke();}}g.strokeStyle='#fff0c0';g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(w/2,2);g.lineTo(w/2,h-2);g.stroke();});
    {const f=add(leafGeo(pts,.3,.07),T3(0xffffff,{map:tx,side:THREE.DoubleSide,emissive:0x5a1a08,emissiveIntensity:.5}),[0,0,0],[1.35,1,1.1]);A.push(t=>{f.rotation.z=Math.sin(t*1.7)*.05;});}add(new THREE.CylinderGeometry(.03,.045,.5,6),T3(0xfff0c0),[0,-.16,1.5],1,[1.95,0,0]);
    for(let i=0;i<7;i++){const s=add(sph(6),BM(i%2?0xffc040:0xff7a1a,.9,{blending:THREE.AdditiveBlending}),[0,0,0],.05);A.push(t=>{const k=(t*.6+i*.143)%1,a=i*2.4;s.position.set(Math.cos(a)*.45,-.15+k*.8,-.4+Math.sin(a)*.9);s.scale.setScalar(.07*(1-k));});}break;}
  case 'm_kristall':{add(flat(new THREE.CylinderGeometry(.82,.7,.16,10)),T3(0xf1e9ff),[0,-.08,0]);add(flat(new THREE.ConeGeometry(.66,.62,6)),T3(0xc9b6f2),[0,-.47,0],1,[Math.PI,0,0]);
    const cols=[0xff5a6a,0xff9a3a,0xffd84a,0x6fdc6a,0x4ad6e0,0x5a8cff,0xa66bff,0xff7ad0,0xffffff],cg=flat(new THREE.OctahedronGeometry(1,0));
    for(let i=0;i<9;i++){const a=Math.PI+(i-4)/4*1.95,p=piv(a),hh=.34+.2*Math.cos((i-4)/4*1.4)+.05*(i%2);const m=add(cg,T3(cols[i],{emissive:cols[i],emissiveIntensity:.3}),[0,hh*.55-.06,.84],[.15,hh,.15],[.32,0,0],p);A.push(t=>{m.material.emissiveIntensity=.25+.2*Math.sin(t*2.2+i*.8);});}
    for(let i=0;i<4;i++){const a=(i-1.5)*.5,p=piv(a);add(cg,T3(cols[(i*2+1)%9],{emissive:cols[(i*2+1)%9],emissiveIntensity:.3}),[0,-.06,.86],[.1,.2,.1],[.75,0,0],p);}
    for(let i=0;i<5;i++){const s=add(new THREE.OctahedronGeometry(.045,0),BM(0xffffff,.95),[0,0,0]);A.push(t=>{const a2=t*.6+i*1.257;s.position.set(Math.cos(a2)*1.1,.1+Math.sin(t*1.8+i*1.9)*.35,Math.sin(a2)*1.1);s.scale.setScalar(.5+.7*Math.abs(Math.sin(t*4+i)));});}break;}
  default:return null;}
  G.userData.tick=t=>{for(const f of A)f(t);};G.userData.tick(0);return G;}
/*MOUNT-END*/
/* Reittiere als echte 3D-Modelle (Tripo). Fehlt ein Modell, bleibt das gebaute Platzhalter-Modell. */
const MT_GLB=new Set(['veh3','m_blatt','m_lotus','m_panzer','m_runen','m_eis','m_lava','m_mond','m_sonne','m_wirbel','m_drache','m_feder','m_kristall']);
const MT_CFG={m_drache:{w:1.45},m_wirbel:{spin:.9},m_kristall:{w:1.15},veh3:{w:1.2},m_lotus:{w:1.05},m_feder:{w:1.25},m_blatt:{w:1.2}};
const mtSrc={};
async function mountGLB(key){if(!MT_GLB.has(key))return null;if(!mtSrc[key])mtSrc[key]=(async()=>{const txt=await (await fetch('./models/mt_'+key+'.glb.txt')).text();const buf=await glbBuf(txt);
    const g=await new Promise((res,rej)=>new GLTFLoader().parse(buf,'./',res,rej));const sc=g.scene;sc.traverse(m=>{if(m.isMesh){m.castShadow=false;if(m.material){m.material.side=THREE.DoubleSide;m.material.metalness=0;m.material.roughness=Math.max(.55,m.material.roughness??1);}}});
    let bb=new THREE.Box3().setFromObject(sc);const sx=bb.max.x-bb.min.x,sz=bb.max.z-bb.min.z;const rot=sx>sz*1.15?Math.PI/2:0;
    const inner=new THREE.Group();inner.add(sc);sc.rotation.y=rot;inner.updateMatrixWorld(true);bb=new THREE.Box3().setFromObject(inner);
    const c=bb.getCenter(new THREE.Vector3()),W=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);sc.position.x-=c.x;sc.position.z-=c.z;inner.updateMatrixWorld(true);
    // Standfläche: Strahl von oben, Treffer möglichst nah an der Mitte
    const rc=new THREE.Raycaster(),dn=new THREE.Vector3(0,-1,0);let best=null;
    for(let r=0;r<=.42&&!best;r+=.06)for(let a=0;a<(r?16:1);a++){const x=Math.cos(a/16*6.283)*r*W,z=Math.sin(a/16*6.283)*r*W;rc.set(new THREE.Vector3(x,bb.max.y+1,z),dn);const h=rc.intersectObject(inner,true)[0];if(h&&(!best||h.point.y>best.y-.0001)){best=h.point.clone();}if(best&&r)break;}
    if(!best)best=new THREE.Vector3(0,bb.max.y,0);
    return {inner,W,top:best,bot:bb.min.y};})();
  try{return await mtSrc[key];}catch(e){delete mtSrc[key];throw e;}}
// Vorschau und Kampf nutzen dieselbe Standfläche und Blickrichtung.
function makeMount(key,model,h){
  if(!model){
    const mesh=mountMesh(key);
    if(mesh)mesh.scale.setScalar(h*.5);
    return mesh;
  }
  const cfg=MT_CFG[key]||{},scale=h*(cfg.w||1)/model.W;
  const mesh=new THREE.Group(),pivot=new THREE.Group(),body=model.inner.clone(true);
  body.scale.setScalar(scale);
  body.position.copy(model.top).multiplyScalar(-scale);
  pivot.add(body);mesh.add(pivot);
  mesh.userData.tick=t=>{if(cfg.spin)pivot.rotation.y=t*cfg.spin;};
  return mesh;
}

// Der Versatz liegt am Elternobjekt. Die Spielposition bleibt am Boden.
let ride=null,rideId=0;
const rideFallbacks=new Map();
function clearRide(){
  rideId++;
  if(!ride)return;
  scene.add(ride.rider);
  scene.remove(ride.group,ride.shade);
  ride.group.remove(ride.mesh);
  ride=null;
}
async function loadRide(key){
  if(!key)return;
  const id=rideId,rider=hero.obj;
  let model=null;
  if(MT_GLB.has(key)){
    try{model=await mountGLB(key);}catch(e){console.warn('Ersatzmodell für',key,e);}
  }
  if(id!==rideId||rider!==hero.obj||!STORY)return;
  const h=MODEL_H*(MODELS[curModel].size||1);
  let mesh;
  if(model)mesh=makeMount(key,model,h);
  else{
    // Prozedurale Modelle samt Texturen zwischen Kämpfen wiederverwenden.
    if(!rideFallbacks.has(key))rideFallbacks.set(key,makeMount(key,null,h));
    mesh=rideFallbacks.get(key);
    if(!mesh)return;
    mesh.scale.setScalar(h*.5);
  }
  const group=new THREE.Group();
  group.name='Reittier '+key;
  const depth=model?(model.top.y-model.bot)*(MT_CFG[key]?.w||1)*h/model.W:h*.23;
  ride={rider,mesh,group,h,shade:groundShade(),last:rider.position.clone(),lift:Math.max(0,depth)+h*.10};
  scene.add(group);group.add(rider,mesh);
  updateRide();
}
function updateRide(){
  const {group,rider,mesh,lift,h}=ride;
  const wave=reduced.matches?0:Math.sin(T*2.6);
  group.position.y=lift+h*.042*wave;
  const pace=reduced.matches?0:Math.min(1,ride.last.distanceTo(rider.position)*12);
  ride.last.copy(rider.position);
  ride.shade.position.copy(rider.position).setY(.051);
  ride.shade.scale.set(h*1.35,h*(1.12-.06*wave),1);
  mesh.position.set(rider.position.x,0,rider.position.z);
  mesh.rotation.y=rider.rotation.y;
  mesh.userData.tick?.(reduced.matches?0:T);
  mesh.rotation.order='YXZ';
  mesh.rotation.x=reduced.matches?0:mesh.rotation.x*.85+.15*(.032*wave+.105*pace);
  mesh.rotation.z=reduced.matches?0:.025*Math.sin(T*1.9);
  group.updateWorldMatrix(true,false);
}
let HVID=0;async function heroView(cv,k,opt={}){heroViewStop();const my=++HVID;const key=MODELS[k]?k:'schimpanse';if(!packs[key])await loadPack(key);const P=packs[key];if(!cv.isConnected||my!==HVID)return;
  const W=Math.max(60,cv.clientWidth),H=Math.max(60,cv.clientHeight);const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});r.setPixelRatio(Math.min(2.5,window.devicePixelRatio||1));r.setSize(W,H,false);r.outputColorSpace=THREE.SRGBColorSpace;
  const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xfff6e0,0x6a5a4a,1.7));const dl=new THREE.DirectionalLight(0xffffff,1.7);dl.position.set(3,6,5);sc.add(dl);const bl=new THREE.DirectionalLight(0xffe0b0,.8);bl.position.set(-4,3,-4);sc.add(bl);
  const o=skClone(P.obj);o.position.set(0,0,0);o.rotation.set(0,0,0);{const g=o.getObjectByName('csg');if(g)g.parent.remove(g);}sc.add(o);o.updateMatrixWorld(true);
  let bb=new THREE.Box3().setFromObject(o),h=Math.max(.5,bb.max.y-bb.min.y),cy=bb.min.y+h*.5;let mnt=null,lift=0;
  if(my!==HVID||!cv.isConnected){try{r.dispose();}catch(_){}return;}
  const pv=new THREE.Group();sc.add(pv);pv.add(o);let ms=0;
  let MG=null;if(opt.mountKey&&MT_GLB.has(opt.mountKey)){try{MG=await mountGLB(opt.mountKey);}catch(e){console.warn(e);MG=null;}if(my!==HVID||!cv.isConnected){try{r.dispose();}catch(_){}return;}}
  if(opt.mountKey){
    mnt=makeMount(opt.mountKey,MG,h);
    if(mnt){ms=h*.5;mnt.position.y=bb.min.y+(MG?h*.01:0);}
  }
  if(mnt){pv.add(mnt);const sh=new THREE.Mesh(new THREE.CircleGeometry(ms*.95,24),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.2,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=bb.min.y-ms*1.35;sc.add(sh);}
  const hh=h+(mnt?ms*.9:0),cy2=mnt?cy-ms*.42:cy;
  const cam=new THREE.PerspectiveCamera(28,W/H,.1,100);const dist=hh*1.25/Math.tan(14*Math.PI/180)*.5*Math.max(1,(H/W)*.62)*(mnt?1.04:1);cam.position.set(0,cy2+hh*(mnt?.3:.06),dist);cam.lookAt(0,cy2,0);
  cskin(o,opt.cskin,elcOf(key));
  const mx=new THREE.AnimationMixer(o);const A=P.actBase||P.act;const clip=A&&A.idle&&A.idle.getClip();if(clip)mx.clipAction(clip).play();
  let rot=.45,vel=0,drag=null,last=performance.now(),raf=0,idleT=0;
  const down=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,turn:false};
    vel=0;
  };
  const move=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.turn){
      if(Math.hypot(dx,dy)<7)return;
      if(Math.abs(dy)>=Math.abs(dx)){drag=null;return;}
      drag.turn=true;
      cv.setPointerCapture(e.pointerId);
    }
    if(e.cancelable)e.preventDefault();
    drag.x=e.clientX;vel=dx*.013;rot+=vel;idleT=0;
  };
  const up=e=>{if(drag?.id===e.pointerId)drag=null;};
  const gestures={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};
  for(const [type,fn] of Object.entries(gestures))cv.addEventListener(type,fn);
  cv.style.touchAction='pan-y';
  let visible=true;
  const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;}):null;
  observer?.observe(cv);
  const loop=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;if(!cv.isConnected||my!==HVID){stop();if(HV&&HV.my===my)HV=null;return;}
    const scrim=document.getElementById('scrim');
    if(!visible||document.hidden||(scrim&&!scrim.contains(cv))){raf=requestAnimationFrame(loop);return;}
    idleT+=dt;if(drag==null){vel=reduced.matches?0:vel*.93;rot+=vel;if(idleT>2.5&&!reduced.matches)rot+=dt*.4;}pv.rotation.y=rot;if(mnt){pv.position.y=Math.sin(t/520)*h*.03;try{mnt.userData.tick(t/1000);}catch(_){}}if(!reduced.matches)mx.update(dt);r.render(sc,cam);raf=requestAnimationFrame(loop);};raf=requestAnimationFrame(loop);
  const stop=()=>{observer?.disconnect();cancelAnimationFrame(raf);mx.stopAllAction();for(const [type,fn] of Object.entries(gestures))cv.removeEventListener(type,fn);try{r.dispose();r.forceContextLoss();}catch(_){}};HV={stop,my};}
window.BE3D={ready:false,
  previewWorld(w,k){
    if(!this.ready||preparing||STORY)return;
    Promise.all([preloadEnemies(w),floorImage(w),loadPack(MODELS[k]?k:'schimpanse')])
      .catch(()=>{}); // Der reguläre Start versucht fehlende Bilder erneut.
  },
  elemMul,crestArt,get worldIndex(){return WI},heroView,heroViewStop,bossAlive:()=>enemies.some(e=>e.type==='boss'&&e.hp>0&&!e.lab),
  async boss(o){if(lab)labClose();STORY={fa:o.fa,st:o.st,cs:o.cs,req:8000,spirit:0,pow:1};document.body.classList.add('story');$('#home').style.display='none';$('#map').style.display='none';
    try{await storyHero(o);}catch(e){console.warn(e);}
    CUR={w:o.w,l:9};WAVES=[['n',1]];if(o.w!==WI)await setWorld(o.w,false);
    STORY.pow=PROG[WI]*1.3;const [attack,health]=storyPowAH();
    STORY.powA=attack;STORY.powH=health*2.2;startGame(true);timers.length=0;phase='kampf';closeBau();$('#fight').style.display='none';$('.skills').style.visibility='';spawnQ=[];wave=1;
    WB={t0:o.t||120,t:o.t||120,addT:5,dmg:0,k:8,onEnd:o.onEnd,world:!!o.worldSteps,steps:o.milestones||o.worldSteps};titanProgress();document.body.classList.add('wb');syncBattleHud();buildArena();hero.obj.position.set(ARX,0,ARZ+5);hero.obj.rotation.y=Math.PI;$('#fight').style.display='none';snapCam();
    const B=makeBug('boss');B.wb=1;B.chase=1;B.hp=B.max=1e9;B.dmg=Math.round(B.dmg*.4);B.nm=B.name=o.name;B.g.position.set(ARX,0,ARZ-6);B.lx=0;B.lz=B.g.position.z;if(B.worm){B.wst='rise';B.wt=.7;B.under=0;B.g.visible=true;}
    WB.started=false;WB.onStart=o.onStart;
    // Keine Kampfuhr, Angriffe oder Treffer vor der ersten Fähigkeitswahl.
    GameIcons.setText($('#wave'),'\u23f1 '+Math.floor(WB.t/60)+':'+String(WB.t%60).padStart(2,'0')+' · \ud83d\udca5 0');
    offer(true);
    if(WB.onStart&&!WB.started){const cancel=$('#lvR');cancel.textContent='✕ Abbrechen';cancel.disabled=false;cancel.style.opacity=1;cancel.onclick=()=>wbFinish(true);}
    toast('\ud83d\udc79 '+o.name+': '+(o.msg||'2 Minuten, so viel Schaden wie möglich!'),2600);},
  async trial(o){if(lab)labClose();STORY={fa:o.fa,st:o.st,cs:o.cs,req:o.req,spirit:0,pow:1};document.body.classList.add('story');$('#home').style.display='none';$('#map').style.display='none';$('#over').style.display='none';
    try{await storyHero(o);}catch(e){console.warn(e);}
    CUR={w:o.w,l:Math.max(0,Math.min(9,o.lv|0))};WAVES=[['n',1]];if(o.w!==WI)await setWorld(o.w,false);
    STORY.pow=storyPow();[STORY.powA,STORY.powH]=storyPowAH();startGame(true);timers.length=0;phase='kampf';closeBau();$('#fight').style.display='none';$('.skills').style.visibility='';spawnQ=[];wave=1;kills=0;
    WB={trial:1,t:1e9,addT:1e9,dmg:0,k:1,onEnd:o.onEnd,title:o.title,short:o.short,waves:o.waves,wi:0,pend:0,gap:1.2};document.body.classList.add('wb');syncBattleHud();leaveArena();hero.obj.position.set(0,0,Z_BASE-6);hero.obj.rotation.y=Math.PI;snapCam();
    GameIcons.setText($('#wave'),o.title+' · 1/'+o.waves.length);offer(true);toast(o.icon+' '+o.title+': '+o.waves.length+' Wellen · ein Leben',2600);},
  async story(o){if(lab)labClose();STORY=o;

    if(o.ch===1&&o.lvl===3){
      const ids=Object.keys(AB).filter(id=>AB[id].el===o.el);
      if(ids.length===2){
        o.lesson=ids;o.fa={...o.fa};
        for(const id of ids)o.fa[id]??={q:0,st:0,mul:1};
      }
    }
    document.body.classList.add('story');$('#home').style.display='none';$('#map').style.display='none';$('#over').style.display='none';
    try{await storyHero(o);}catch(e){console.warn(e);}
    CUR={w:o.w,l:o.l};STORY.pow=1;if(o.w!==WI){WAVES=genWaves(o.w,o.l);await setWorld(o.w,false);}
    STORY.pow=storyPow();[STORY.powA,STORY.powH]=storyPowAH();await startLevel(o.w,o.l);makeCrest(o.form,o.el);mountParty(o);
    if(firstBuild())toast(autoBau?'Beschütze dein Lager! Auto-Bau baut für dich.':'Beschütze dein Lager!',2400);
    else toast((o.cycle?chTitle(o):'')+'\ud83c\udf0d '+W().n+' · Level '+(o.l+1)+(o.l===4||o.l===9?' · \ud83d\udc79 Boss-Level':''),2600);},
  testMode(){clearCrest();clearWarmEnemies();STORY=null;document.body.classList.remove('story');$('#home').style.display='flex';state='menu';},
  get playing(){return !!STORY}};
for(const mode of ['story','boss','trial']){
  const init=window.BE3D[mode];window.BE3D[mode]=o=>prepareBattle(mode,o,init);
}
Promise.all([preloadCards(),preloadMarks()]).catch(()=>{}); // Bei Bedarf im Ladebildschirm erneut versuchen.
const chTitle=o=>'Runde '+(o.cycle+1)+' · ';
function autoFightLabel(){const b=$('#autoF');b.setAttribute('aria-label',autoF?'Auto-Kampf ausschalten':'Auto-Kampf einschalten');b.classList.toggle('on',autoF);b.textContent=autoF?'\ud83c\udfae Auto-Kampf an':'\ud83c\udfae Auto-Kampf aus';}
$('#autoF').onclick=()=>{
  if(!automationUnlocked()||!devMode&&phase!=='kampf')return;
  autoFPref=!autoFPref;autoF=autoFPref;
  try{localStorage.setItem('be_autof',autoFPref?'1':'0');}catch(e){}
  autoFightLabel();if(autoF)endGuide();
  toast(autoF?'Auto-Kampf an: der Held kämpft selbst. Joystick übernimmt jederzeit.':'Auto-Kampf aus',1600);
};
if(devMode){
  $('#devMenu').hidden=false;$('#testExit').hidden=false;
  $('#metaBtn').addEventListener('click',closeDev);$('#testExit').onclick=()=>$('#metaBtn').click();
  for(const id of ['autoBtn','bvBtn','autoF'])$('#devAutomation').appendChild($('#'+id));
}
autoFightLabel();
$('#quitBtn').setAttribute('aria-label','Aufgeben');
$('#quitBtn').onclick=()=>{if(state==='win'||state==='lose'||preparing)return;if(WB)wbFinish(true);else if(STORY)storyFinish(false,true);};
$('#metaBtn').onclick=()=>{if(lab)labClose();clearWarmEnemies();$('#home').style.display='none';$('#map').style.display='none';state='menu';window.BEMETA&&BEMETA.show();};

/* ---------- Schleife ---------- */
const clock=new THREE.Clock();let T=0,TS=1;
$('#spd').onclick=()=>{TS=TS===1?1.5:1;const label='×'+String(TS).replace('.',',');$('#spd').classList.toggle('on',TS!==1);$('#spd').textContent=label;$('#spd').setAttribute('aria-label','Spieltempo: '+label);toast('Spieltempo: '+label,1000);};
let battleFrame=0;
function wakeBattle(){
  if(!battleFrame&&!document.hidden&&!metaOn()){
    clock.getDelta();
    battleFrame=requestAnimationFrame(loop);
  }
}
function loop(){
  battleFrame=0;
  if(document.hidden||metaOn())return;
  battleFrame=requestAnimationFrame(loop);
  if(preparing)return;
  const dt=clock.getDelta();
  // Einzelne Ladepausen nicht als anhaltend niedrige Bildrate werten.
  if(dt<.25&&!window.__hold)slowFrames=clamp(slowFrames+(dt>.04?2:-1),0,30);
  if(!window.__hold)step(Math.min(.05,dt)*(animMode?1:TS));
  for(const e of enemies){
    e.shade.visible=e.hp>0&&e.g.visible&&!e.under;
    e.shade.position.copy(e.g.position).setY(.047);
    if(e.hp>0)bodyLight(e,state==='play'?Math.min(dt,.05)*TS:0);
  }
  ARENA?.g.userData.embers?.(T);
  renderer.render(scene,camera);placeBadges();
}
// ---------- Begleiter im Kampf: fliegen neben dem Helden, Flügelschlag per Shader ----------
const CPM={gluehw:{f:16,a:.5,x0:.3,y:.62},fliege:{f:30,a:.45,x0:.25,y:.6},marien:{f:26,a:.45,x0:.35,y:.6},biene:{f:30,a:.45,x0:.3,y:.6},
  falter:{f:9,a:.7,x0:.2,y:.5,t:.78,x1:.45},glutmotte:{f:9,a:.7,x0:.2,y:.5,t:.78,x1:.45},frostfalter:{f:9,a:.7,x0:.25,y:.5,t:.8,x1:.45},nachtfalter:{f:9,a:.7,x0:.2,y:.5,t:.78,x1:.45},
  schwaermer:{f:18,a:.55,x0:.22,y:.55,t:.8,x1:.4},libelle:{f:24,a:.4,x0:.15,y:.6},funkenkaefer:{f:24,a:.45,x0:.32,y:.6,t:.82,x1:.45},mooskaefer:{f:24,a:.45,x0:.33,y:.6,t:.75,x1:.6},
  kolibri:{f:22,a:.5,x0:.3,y:.6},'krähe':{f:10,a:.5,x0:.3,y:.6},falke:{f:9,a:.5,x0:.3,y:.6},eule:{f:9,a:.5,x0:.3,y:.6,t:.8,x1:.5},donnervogel:{f:10,a:.5,x0:.28,y:.6},
  phoenix:{f:9,a:.5,x0:.28,y:.6},fledermaus:{f:11,a:.6,x0:.25,y:.6,t:.7,x1:.5},drache:{f:9,a:.5,x0:.3,y:.6},sternfunke:{f:12,a:.45,x0:.38,y:.5},
  mooswichtel:{f:14,a:.5,x0:.3,y:.6},windgeist:{f:8,a:.45,x0:.3,y:.6},lichtfee:{f:14,a:.55,x0:.28,y:.6},quallenfee:{f:11,a:.5,x0:.38,y:.6},schneegeist:{f:10,a:.55,x0:.3,y:.55,t:.82,x1:.45}};
const CPF={'krähe':'kraehe'};   // Dateinamen ohne Umlaut
const CP_GLSL=`
float fyf=(transformed.y-uWb)/uWh;float fx0=mix(uWx0,uWx1,smoothstep(uWt-.04,uWt+.02,fyf));float fax=abs(transformed.x-uWc)-fx0;
if(fax>0.){float fsg=sign(transformed.x-uWc);float fa=uFA*sin(uFT)*(.75+.5*fax/uWw);float fdy=transformed.y-uWy;float fc=cos(fa),fs=sin(fa);
 transformed.x=uWc+fsg*(fx0+fax*fc-fdy*fs);transformed.y=uWy+fax*fs+fdy*fc;}`;
function cpFlapMat(mat,base,wg,U,key){mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uFT:U.t,uFA:U.a,uWc:{value:wg.c},uWx0:{value:wg.x0},uWx1:{value:wg.x1},uWw:{value:wg.w},uWy:{value:wg.y},uWb:{value:wg.b},uWh:{value:wg.h},uWt:{value:wg.t}});
    sh.vertexShader='uniform float uFT,uFA,uWc,uWx0,uWx1,uWw,uWy,uWb,uWh,uWt;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+CP_GLSL);if(base)base(sh);};
  mat.customProgramCacheKey=()=>key;mat.needsUpdate=true;}
const cpGl={},cpLive=[];let cpT=0;
function cpLoad(k){return cpGl[k]||(cpGl[k]=fetchGlb('./models/cp_'+(CPF[k]||k)+'.glb.txt').then(gl=>{const o=gl.scene;o.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(o,true);
  const W=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z,bb.max.y-bb.min.y);const c=CPM[k];const ms=[];o.traverse(n=>{if(n.isMesh)ms.push(n);});
  ms.forEach(n=>{n.geometry.computeBoundingBox();const b=n.geometry.boundingBox,hw=(b.max.x-b.min.x)/2;n.userData.wing={c:(b.max.x+b.min.x)/2,w:hw,x0:hw*c.x0,x1:hw*Math.max(c.x1||0,c.x0),t:c.t||2,b:b.min.y,h:b.max.y-b.min.y,y:b.min.y+(b.max.y-b.min.y)*c.y};});
  return {o,W,cy:(bb.min.y+bb.max.y)/2};}).catch(e=>{delete cpGl[k];console.warn('Begleiter-Modell fehlt',k,e);return null;}));}
function cpMake(k,P){const c=CPM[k];const root=new THREE.Group();const o=P.o.clone(true);const U={t:{value:0},a:{value:c.a}};const sc=1/P.W;o.scale.setScalar(sc);o.position.y=-P.cy*sc;
  const ms=[];o.traverse(n=>{if(n.isMesh)ms.push(n);});
  ms.forEach(n=>{n.castShadow=true;n.frustumCulled=false;const wg=n.userData.wing;const m=mkMat({map:n.material.map,gradientMap:gradTex});sharpMap(m);const b0=m.onBeforeCompile;cpFlapMat(m,b0,wg,U,'cpb'+k+n.geometry.uuid);n.material=m;
    const om=new THREE.MeshBasicMaterial({color:0x140a1e,side:THREE.BackSide,visible:!LOOK_O});const off=(0.012/sc).toFixed(5);
    cpFlapMat(om,sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed += normalize(normal)*'+off+';');},wg,U,'cpo'+k+n.geometry.uuid);
    const ol=new THREE.Mesh(n.geometry,om);ol.frustumCulled=false;n.add(ol);});
  root.add(o);return {root,U,k,ph:Math.random()*6,init:0};}
const CP_SLOT=[[-.8,.9,-.25],[1.35,1.05,-.6],[.25,1.4,.38]];
// Auto-Kampf: Spezial-Skill und Ultimate lösen selbst aus
let ahT=0;function autoHero(dt){if(!autoF||state!=='play'||!hero.obj||hero.dead>0)return;if(!(phase==='kampf'||WB||ARENA))return;ahT-=dt;if(ahT>0)return;ahT=.35;
  const L=live();if(!L.length)return;const hp=hero.obj.position;const near=L.filter(e=>e.g.position.distanceTo(hp)<8).length;const boss=L.some(e=>e.type==='boss');
  if(tdStory()&&L.some(finalBoss)&&(groundDanger(hp.x,hp.z,.45)||teles.some(o=>finalBoss(o.src)&&!o.siege&&teleIn(o,hp.x,hp.z,.65))))return;
  if(hero.ult>=100&&(near>=4||boss||L.length>=8)){ult();return;}
  if(hero.s1<=0&&near>=1)skill1();}
function cpRemove(i){
  const current=cpLive[i];
  cpLive[i]=null;
  if(!current?.root)return;
  scene.remove(current.root);
  // cpMake erzeugt eigene Materialien. Geometrien und Texturen gehören zur Vorlage.
  current.root.traverse(n=>{if(n.isMesh)n.material.dispose();});
}
function cpClear(){
  for(let i=0;i<cpLive.length;i++)cpRemove(i);
  cpLive.length=0;
}
function cpEquip(i,k){
  if(cpLive[i]?.k===k)return;
  if(cpLive[i])cpRemove(i);
  if(!k||!CPM[k])return;
  // Jeder Auftrag gilt nur für diese Belegung, auch beim erneuten Einsetzen desselben Tiers.
  const pending=cpLive[i]={k};
  cpLoad(k).then(P=>{
    if(cpLive[i]!==pending)return;
    if(window.BEMETA?.S?.comp?.[i]!==k){cpRemove(i);return;}
    if(!P)return; // Erst bei neuer Belegung oder im nächsten Kampf erneut laden.
    const companion=cpLive[i]=cpMake(k,P);
    scene.add(companion.root);
  });
}
function compUpdate(dt){
  if(!hero.obj||state==='menu')return;
  cpT+=dt;
  const want=window.BEMETA?.S?.comp;
  const P0=packs[curModel],H=P0&&P0.grip?P0.grip.h*P0.obj.scale.x:1.8;
  const yaw=hero.obj.rotation.y,q=hero.obj.quaternion;
  const sd=P0?.grip?.ph.x>0?1:-1;
  for(let i=0;i<CP_SLOT.length;i++){
    cpEquip(i,want?.[i]);
    const L=cpLive[i];
    if(!L?.root)continue;
    const c=CPM[L.k],sl=CP_SLOT[i];
    const t=cpT+L.ph;_tp.set(sl[0]*sd*H*.5+Math.sin(t*1.3)*.08*H,0,sl[2]*H*.5+Math.cos(t*1.1)*.06*H).applyQuaternion(q).add(hero.obj.position);_tp.y=hero.obj.position.y+sl[1]*H+Math.sin(t*2.4)*.06*H;
    if(!L.init){L.root.position.copy(_tp);L.init=1;L.yaw=yaw;}
    const prev=_sv.copy(L.root.position);L.root.position.lerp(_tp,1-Math.exp(-dt*4));const vx=(L.root.position.x-prev.x)/Math.max(dt,1e-3),vz=(L.root.position.z-prev.z)/Math.max(dt,1e-3);
    let dy=yaw-L.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));L.yaw+=dy*(1-Math.exp(-dt*6));L.root.rotation.set(0,0,0);L.root.rotation.y=L.yaw;
    const sp=Math.hypot(vx,vz);const fx=Math.sin(L.yaw),fz=Math.cos(L.yaw);L.root.rotateX(Math.max(-.4,Math.min(.4,(vx*fx+vz*fz)*.06)));L.root.rotateZ(Math.max(-.35,Math.min(.35,-(vx*fz-vz*fx)*.05)));
    L.root.scale.setScalar((c.sz||.5)*H);L.U.t.value=t*c.f;L.U.a.value=c.a*(1+Math.min(.6,sp*.08));}}
function step(dt){if(state!=='play'||kongShot)dodgeHint.hidden=true;if(kongShot){showKong(dt/TS);return;}T+=dt;
  if(loaded){
    if(animMode){hero.obj.rotation.y+=dt*.6;const o=hero.obj.position;camera.position.lerp(new THREE.Vector3(o.x,4.2,o.z+6.5),Math.min(1,dt*4));camera.lookAt(o.x,1.1,o.z);}
    else if(state==='play'){const gdt=hitStop>0?dt*.1:dt;hitStop-=dt;heroUpdate(gdt);upperUpdate(gdt);enemiesUpdate(gdt,T);timersUpdate(gdt);abilUpdate(gdt);towersUpdate(gdt);if(lab)labCam(dt);}
    else if(state==='choose'||state==='build'){}
    else{const o=hero.obj.position;let dr=0-hero.obj.rotation.y;dr=Math.atan2(Math.sin(dr),Math.cos(dr));hero.obj.rotation.y+=dr*Math.min(1,dt*6);
      if(state==='win'){camera.position.lerp(new THREE.Vector3(o.x,11,o.z+12),Math.min(1,dt*1.1));camTgt.lerp(new THREE.Vector3(o.x,1,o.z),Math.min(1,dt*2));camera.lookAt(camTgt);}
      else{const ax=ARENA?ARENA.x:0,tgt=new THREE.Vector3(ax+(o.x-ax)*.5,0,o.z-5);camera.position.lerp(new THREE.Vector3(ax+(tgt.x-ax)*.6,24,tgt.z+20),Math.min(1,dt*6));camTgt.lerp(tgt,Math.min(1,dt*6));camera.lookAt(camTgt);}}
    updateGuide(dt);
    padAnim();dayNight(dt);gateAnim(dt);portalAnim(dt);{const al=$('#autoLbl');const on=autoF&&state==='play'&&(phase==='kampf'||!!WB)&&joy.id===null&&!lab;if(al.classList.contains('on')!==on){al.classList.toggle('on',on);if(on)$('#hint').style.opacity=0;}}const PZ=state==='choose'||state==='build';if(!PZ){bolts_fx(dt);abilFx(dt);partsUpdate(dt);}towersFx(dt);numsUpdate(dt);if(glanceBone){glanceBone.quaternion.copy(restHead);glanceBone=null;}
    hero.mixer.update(PZ?0:hitStop>0?dt*.1:dt);if(!PZ)idleGlance();if(ride){if(STORY)updateRide();else clearRide();}followCrest();followParty(dt);groundUpdate(dt);tailUpdate(dt);staffUpdate(dt);compUpdate(dt);autoHero(dt);
    syncVitals();
  }}
if(META)new MutationObserver(wakeBattle).observe(META,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',wakeBattle);
resize();wakeBattle();
window.__g={get chains(){return chains},get ready(){return !preparing},dangerAt,dodgeDir,get teles(){return teles},get hz(){return hazards},bossNow(o={}){spawnQ.length=0;enemies.splice(0).forEach(e=>scene.remove(e.g));bossClear();if(o.l!=null)CUR.l=o.l;const b=makeBug('boss');const h=hero.obj.position;b.g.position.set(o.x??h.x,0,o.z??h.z-7);b.lx=b.g.position.x;b.lz=b.g.position.z;if(o.chase)b.chase=1;if(o.bT!=null)b.bT=o.bT;if(o.bi!=null)b.bi=o.bi;if(o.hp)b.hp=b.max=o.hp;if(b.worm){b.wst='rise';b.wt=.7;b.under=0;b.g.visible=true;}bossStage(b);if(o.intro)kongEntrance(b);return b;},cast,offer,get scene(){return scene},THREE,get own(){return own},drawSlots,get hero(){return hero},get state(){return state},portraitTower,portraitBd,TW,portraitEnemy,portraitShot,WORLDS,MODELS,startLevel,openMap,genWaves,get CUR(){return CUR},get lab(){return lab},labOpen,labPlay,labSpawn,get wave(){return wave},base,get kills(){return kills},enReady,setWorld,enInst,makeBug0,applyWorld,get WI(){return WI},get E(){return enemies},get ens(){return enemies.map(e=>(e.nm||e.type)+':'+(e.anim||'-')+(e.under?'(u)':'')+':'+Math.round(e.hp)+'/'+e.max)},get wallHp(){return wallHp},MK,BP,buildAt,startKampf,upLager,get phase(){return phase},get lagerLv(){return lagerLv},get gold(){return gold},set gold(v){gold=v},openBau,closeBau,loadTw,abT,AB,drawSlots,cast,skill1,ult,spawn:(t,n)=>{for(let i=0;i<n;i++){const e=makeBug(t);e.g.position.set(rnd(-3.5,3.5),0,hero.obj.position.z-rnd(2.5,7));}},sim:(sec)=>{for(let i=0;i<sec*30;i++)step(1/30);},get st(){return state},get T(){return T},get own(){return own},offer,choose,get xp(){return xp},SCFG,attachStaff,up:upperShot,uu:upperUpdate,hero,get nb(){return bolts.length},get np(){return parts.length},get n(){return enemies.length},get q(){return spawnQ.length},get p(){return enemies.map(e=>[e.g.position.x.toFixed(1),e.g.position.z.toFixed(1)])},get cam(){return camera.position.toArray().map(v=>v.toFixed(1))},skip:()=>{spawnQ=[];enemies.splice(0).forEach(e=>scene.remove(e.g));nextWave();}};
