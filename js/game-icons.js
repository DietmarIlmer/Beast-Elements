/* Beast Elements icon library. SVG originals rendered as cached local data images.
   Each entry may set assetUrl: 'img/your-art.webp' without changing callers.
   Glyph aliases are exclusively a migration adapter for existing saved text/data. */
(function(){
'use strict';
const ICON_REGISTRY=Object.create(null),aliases=new Map(),urls=new Map(),images=new Map(),listeners=new Map();
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const palette={gold:['#fff8c4','#f3be3d','#a35c14'],wood:['#f2c18a','#af713b','#583019'],paper:['#fff5ce','#e6c17c','#a57135'],jade:['#deffbb','#55be76','#125143'],leaf:['#edffad','#86cf3b','#265e34'],blue:['#d4faff','#55bff0','#2359ac'],ice:['#f4feff','#a9eaff','#4c83c7'],purple:['#eee0ff','#b68af4','#6033a1'],shadow:['#bb9fe7','#65479e','#211936'],red:['#ffe0a6','#ec6843','#962c31'],fire:['#ffffb3','#ff9950','#be3726'],stone:['#e4e6d9','#a4a295','#504e48'],steel:['#f0fcff','#a1b9c9','#41576e'],white:['#fffefa','#f1e2b9','#b99670'],brown:['#f6c486','#b56e39','#563124'],pink:['#ffe1ee','#e28dab','#9d3e68'],dark:['#7c9a9a','#355050','#18302e'],black:['#9fa0a9','#555764','#25232f']};
const defs=art=>'<defs>'+Object.entries(palette).filter(([k])=>art.includes("url(#"+k+")")).map(([k,c])=>'<linearGradient id="'+k+'" x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="'+c[0]+'"/><stop offset=".48" stop-color="'+c[1]+'"/><stop offset="1" stop-color="'+c[2]+'"/></linearGradient>').join('')+'</defs>';
const fill=c=>palette[c]?'url(#'+c+')':c;
const attrs=(c,stroke='#35251d',sw=2.3)=>' fill="'+fill(c)+'" stroke="'+stroke+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round"';
const P=(d,c='gold',stroke,sw)=>'<path d="'+d+'"'+attrs(c,stroke,sw)+'/>';
const R=(x,y,w,h,c='wood',rx=4,stroke,sw)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'"'+attrs(c,stroke,sw)+'/>';
const C=(x,y,r,c='gold',stroke,sw)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+attrs(c,stroke,sw)+'/>';
const E=(x,y,rx,ry,c='gold',stroke,sw)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"'+attrs(c,stroke,sw)+'/>';
const L=(d,c='#fff6d5',w=2,o=.8)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+o+'" stroke-linecap="round" stroke-linejoin="round"/>';
const G=(art,t)=>'<g transform="'+t+'">'+art+'</g>';
const gleam=(x,y,r=6,c='white')=>P('M'+x+' '+(y-r)+' Q'+(x+1)+' '+y+' '+(x+r)+' '+y+' Q'+x+' '+(y+1)+' '+x+' '+(y+r)+' Q'+(x-1)+' '+y+' '+(x-r)+' '+y+' Q'+x+' '+(y-1)+' '+x+' '+(y-r),c,'#9b6829',.8);
const star=(c='gold')=>P('M32 5 40 22 59 24 45 38 49 57 32 48 15 57 19 38 5 24 24 22Z',c)+L('M32 11 25 27 12 28 M32 11 37 25','#fff8ca',2.4)+L('M32 33 32 46 18 53','#9f6b23',1.7);
const gem=(c='blue')=>P('M7 23 19 8H45L57 23 32 57Z',c)+P('M7 23H57L32 57 19 23 25 8H39L45 23 32 57','none','#24496c',1.8)+P('M25 8 19 23 32 22 39 8Z','white','none',0)+L('M10 24H54 M32 25 32 48','#fff',1.8,.7)+gleam(47,12,5);
const coin=(c='gold')=>E(34,33,23,26,c)+E(29,30,22,25,c)+E(29,30,16,19,c,'#8e5c25',1.6)+P('M29 15 34 25 45 26 37 34 39 44 29 39 19 44 21 34 13 26 24 25Z','gold','#765020',1.3)+L('M12 25Q15 12 27 9','#fff8d2',2.8);
const coins=()=>E(43,48,17,7,'gold')+R(26,35,34,13,'gold',5)+E(43,35,17,7,'gold')+R(7,28,30,22,'gold',6)+E(22,28,15,7,'gold')+L('M10 41Q22 48 34 41 M28 42Q43 48 58 42','#875024',1.5)+G(coin(),'translate(7 -4) scale(.67)');
const leaf=(c='jade')=>P('M6 48Q6 10 54 7Q56 45 21 53Q12 54 6 48Z',c)+L('M8 57 44 19 M20 42 17 26 M30 32 44 35','#e7ffc0',2.2)+L('M25 15Q37 9 48 10','#fffad5',2);
const bolt=(c='gold')=>P('M37 3 8 36 28 33 20 61 57 23 36 26 46 3Z',c)+L('M36 8 15 31 30 28','#fffbd4',3)+L('M37 30 27 49','#fff1a3',2);
const flame=(c='fire')=>P('M35 3Q41 21 50 23 47 12 53 17 65 34 53 51 35 68 13 53 0 42 18 24 20 36 27 29 22 19 35 3Z',c)+P('M33 26Q36 39 45 43 43 57 31 58 17 55 21 42 26 45 33 26Z','gold','#ac5027',1.4)+L('M15 37Q8 49 22 53','#fff8c6',2);
const drop=(c='blue')=>P('M32 4Q45 21 55 37 61 53 42 59 20 66 8 48 4 38 17 24Z',c)+P('M16 39Q16 49 26 51Q31 55 23 54 11 50 13 40Z','ice','none',0)+L('M30 14 19 30','#fff',3);
const ice=()=>P('M32 4 37 14 47 7 48 18 59 21 52 31 62 37 51 45 52 56 41 54 32 62 23 54 12 56 13 45 2 37 12 31 5 21 16 18 17 7 27 14Z','ice')+L('M32 11V54 M10 24 54 44 M10 44 54 24','#285b9c',3,1)+L('M32 13V51 M14 25 50 43 M14 43 50 25','#fff',1.8);
const rock=(c='stone')=>P('M5 45 10 22 25 9 48 12 59 35 54 53 27 59Z',c)+P('M10 22 29 23 25 9 48 12 44 32 59 35 54 53 28 41 27 59 5 45Z','none','#5d5648',1.7)+P('M10 22 25 9 29 23 16 31Z','white','none',0)+L('M32 25 42 30','#fff8e4',2);
const crystal=(c='purple')=>P('M7 49 12 27 21 19 29 31 32 6 43 2 53 18 57 49 33 60Z',c)+P('M32 6 43 2 46 18 36 41 29 31Z','ice','#594375',1.5)+L('M43 7 40 24 M16 29 12 45 M52 24 54 42','#fff',2)+L('M23 33 27 52 M37 45 33 57','#624486',1.8);
const cloud=(c='ice')=>P('M12 48Q1 45 6 31 10 21 21 23 24 6 39 11 49 14 49 27 61 24 61 38 62 51 48 52H16Z',c)+L('M12 33Q17 25 23 28 27 13 39 16','#fff',3);
const swirl=(c='blue')=>P('M58 10Q23-3 12 21 7 31 19 38 32 44 41 31 39 25 29 28 24 31 27 34 11 31 25 16 45 7 58 10ZM55 25Q65 47 38 56 10 63 4 43 23 55 37 46 51 39 55 25Z',c)+L('M18 18Q28 9 44 10 M15 50Q28 55 39 50','#fff',2.5);
const moon=(c='purple')=>P('M44 5Q17 10 20 34 24 51 51 48 36 64 16 53-2 42 7 19 20 1 44 5Z',c)+L('M15 21Q8 38 20 48','#fff',2.3)+gleam(48,20,7,'gold');
const sun=()=>P('M32 2 38 15 48 7 49 20 62 20 53 32 62 44 49 44 48 57 38 50 32 62 26 50 16 57 15 44 2 44 11 32 2 20 15 20 16 7 26 15Z','gold')+C(32,32,17,'fire')+L('M20 30Q24 19 36 20','#fff3b1',3);
const heart=(c='red')=>P('M32 57 9 35Q-1 20 10 11 21 1 32 17 43 1 54 11 65 20 55 35Z',c)+L('M12 21Q14 10 24 16','#fff4d5',3);
const pouch=(c='wood',emblem=gem)=>P('M20 20 12 4 24 9 31 5 43 8 51 4 44 20 55 39Q63 59 32 60 1 59 9 39Z',c)+R(17,17,30,7,'gold',3)+G(emblem(),'translate(15 25) scale(.52)')+L('M14 37Q8 44 17 51','#f9d79c',2.6);
const chest=(open=false)=>P(open?'M7 27 10 8 46 3 57 17 55 32Z':'M7 27V20Q9 8 25 8H42Q55 9 57 23V32Z','wood')+P('M6 28 58 28 54 54 10 58Z','wood')+R(8,28,48,7,'gold',2)+P('M15 13V56L22 56V10Z','gold')+P('M44 9V56L51 54V13Z','gold')+R(26,26,13,16,'gold',2)+C(32,34,2,'dark')+L('M9 34 55 34 M11 52 53 48','#fce4a3',2.2)+(open?G(gem(),'translate(17 4) scale(.42)')+G(gem('purple'),'translate(34 7) scale(.34)'):L('M25 12 40 12','#ffe4c2',2));
const ticket=(col='paper')=>P('M6 15 55 10 59 22Q47 27 58 35L59 48 9 53 7 40Q20 33 6 27Z',col)+L('M12 19 51 15 M14 47 52 43','#fff8d6',2.5)+L('M44 15 47 45','#8a603c',2)+G(star(),'translate(16 19) scale(.44)');
const scroll=()=>P('M13 8 49 8 49 45Q60 54 43 57H14Q7 51 16 43Z','paper')+R(8,6,46,9,'gold',4)+R(9,49,45,9,'gold',4)+L('M22 22H43 M22 29H41 M22 36H36','#8b5933',2,1)+C(43,41,6,'red')+L('M39 39 45 43','#ffe1b3');
const book=(c='red')=>P('M6 9Q22 5 32 13 42 5 58 9V53Q45 49 32 56 21 49 6 53Z',c)+P('M10 12Q24 9 32 17 43 9 54 12V47Q42 47 32 52 20 45 10 47Z','paper')+L('M32 17V52 M14 23 26 26 M14 30 26 33 M38 26 50 23 M38 33 50 30','#a2723d',2,1);
const key=(c='gold')=>C(22,21,15,c)+C(22,21,6,'dark')+P('M31 29 57 49 50 56 43 50 38 54 31 48 35 43 25 34Z',c)+L('M10 18Q13 10 23 10 M34 33 52 47','#fff4c4',2.4);
const lock=(open=false)=>P(open?'M20 29V17Q20 2 36 4 48 5 49 16H41Q41 11 33 12 28 12 28 18V29Z':'M17 29V17Q17 3 32 3T47 17V29H39V17Q39 11 32 11T25 17V29Z','steel')+R(12,24,40,35,'gold',6)+C(32,38,5,'dark')+P('M30 40 34 40 36 50 28 50Z','dark')+L('M17 30H45','#fff8d0',3);
const blade=(c='steel')=>P('M31 47 28 18 32 4 36 18 37 47Z',c)+P('M32 6 32 43 37 47 36 18Z','white','none',0)+R(20,40,24,7,'gold',3)+R(29,46,7,11,'wood',2)+C(32.5,58,4,'gold');
const swords=()=>G(blade(),'rotate(-38 32 32)')+G(blade(),'rotate(40 32 32)');
const shield=(c='jade')=>P('M32 5 56 13 54 36Q49 50 32 59 15 50 10 36L8 13Z','gold')+P('M32 12 49 18 48 35Q44 45 32 51 20 45 16 35L15 18Z',c)+G(star(),'translate(16 14) scale(.5)')+L('M13 17 14 31','#fff6d1',2.7);
const hammer=()=>G(R(27,20,10,39,'wood',3)+P('M31 2 51 11 49 31 13 31 9 11 16 4Z','steel')+R(10,9,13,20,'gold',3)+R(42,9,10,20,'gold',3)+L('M25 8H39 M28 35V52','#fff6d4',2),'rotate(-28 32 32)');
const pick=()=>G(R(29,16,8,44,'wood',3)+P('M3 19Q20-2 45 9L62 25Q41 16 30 17 18 15 3 19Z','steel')+L('M11 13Q26 4 42 11','#fff',2.4),'rotate(-24 32 32)');
const staff=()=>G(R(28,16,8,44,'wood',3)+R(25,27,14,9,'gold',3)+G(crystal('purple'),'translate(13 -2) scale(.58)')+gleam(43,7,6),'rotate(26 32 32)');
const bow=()=>P('M10 6Q57 13 56 33 55 54 10 59 40 43 40 32 40 19 10 6Z','wood')+L('M10 6 40 32 10 59','#fff4d8',2,1)+P('M4 28 46 28 46 21 61 32 46 43 46 36 4 36Z','steel')+R(38,23,8,19,'gold',2);
const bomb=()=>C(30,37,23,'black')+R(24,10,15,10,'gold',3)+L('M31 11Q30 2 44 7','#8d5728',4,1)+gleam(48,7,9,'fire')+L('M13 31Q15 21 25 18','#d8e6e5',3.5);
const gear=(c='steel')=>P('M25 4H39L42 12 48 13 55 10 61 21 55 28 55 35 61 43 54 54 45 51 40 54 38 61H25L22 54 16 51 8 54 2 43 8 36 8 28 2 21 9 10 16 13 22 11Z',c)+C(32,32,14,'gold')+C(32,32,7,'dark')+L('M11 21 20 15 M41 13 47 18','#fff',2.5);
const crown=()=>P('M5 13 19 24 32 7 45 24 59 13 53 51H11Z','gold')+R(10,47,44,10,'gold',3)+C(5,13,4,'red')+C(32,7,4,'blue')+C(59,13,4,'red')+C(32,36,6,'blue')+L('M14 29 18 42 M32 15 32 28','#fff7cc',2.5);
const trophy=()=>P('M14 12H5V25Q6 41 23 40V32Q12 32 12 19H17Z','gold')+P('M50 12H59V25Q58 41 41 40V32Q52 32 52 19H47Z','gold')+P('M16 6H48V25Q47 43 36 43V51H45V59H19V51H28V43Q17 41 16 25Z','gold')+G(star(),'translate(20 10) scale(.38)')+L('M20 11V24Q21 34 28 36','#fff9d6',2.5);
const medal=(c='gold')=>P('M9 4H27L35 25 23 32Z','red')+P('M37 4H55L41 32 29 25Z','blue')+C(32,40,20,c)+C(32,40,15,c,'#936328',1.3)+G(star(c),'translate(16 25) scale(.5)');
const flag=(c='red')=>R(9,4,6,56,'wood',3)+P('M15 7Q35 1 55 12V37Q35 26 15 33Z',c)+L('M19 11Q32 8 45 13','#fff6d3',2.5)+G(star(),'translate(24 9) scale(.35)');
const house=(c='wood',roof='red')=>P('M12 27 32 10 52 27V57H12Z',c)+P('M3 28 32 4 61 28 55 35 32 17 9 35Z',roof)+R(24,37,15,20,'dark',3)+R(15,32,7,9,'blue',1)+R(43,32,7,9,'blue',1)+L('M11 27 32 9 48 23','#fff1b0',2.3);
const tower=(c='stone')=>P('M13 57 16 24H9V7H19V16H26V7H38V16H45V7H55V24H48L51 57Z',c)+P('M11 24H53L49 30H15Z','gold')+P('M26 57V44Q32 34 38 44V57Z','dark')+R(27,26,10,9,'dark',1)+L('M19 32H25 M39 41H47 M17 54H23','#fff3d4',2)+L('M13 10V20 M29 10V17','#fff',2);
const castle=()=>G(tower(),'translate(0 11) scale(.65)')+G(tower(),'translate(24 11) scale(.65)')+G(tower('wood'),'translate(14 0) scale(.58)')+P('M22 60V40H42V60Z','stone')+P('M27 60V49Q32 42 37 49V60Z','dark');
const shop=()=>R(8,24,48,34,'wood',3)+P('M5 13H59L63 28Q57 37 50 28 43 37 36 28 29 37 22 28 15 37 8 28 1 36 1 28Z','red')+P('M15 13H23L20 30Q17 34 13 30Z M33 13H41L41 30Q37 34 33 30Z M51 13H57L61 29Q56 34 53 30Z','paper')+R(14,39,16,14,'blue',2)+R(37,36,13,22,'dark',2)+L('M7 15H56','#fff4d4',2.5);
const gate=()=>P('M6 59V21L16 8H48L58 21V59H46V31Q32 13 18 31V59Z','stone')+R(7,49,12,8,'gold',2)+R(45,49,12,8,'gold',2)+G(gem('purple'),'translate(20 0) scale(.4)')+L('M10 23 17 13 24 13 M42 13 48 13 53 23','#fcf8df',2);
const map=()=>P('M5 10 24 5 43 13 59 7 59 53 41 59 22 51 5 57Z','paper')+L('M24 7 22 51 M43 14 41 57','#9b6a36',2,1)+L('M13 43 24 33 32 38 45 21 52 25','#51704a',3,1)+C(45,21,5,'red')+L('M10 16 18 13 M28 12 37 16','#fff8d9',2);
const compass=()=>C(32,32,27,'gold')+C(32,32,21,'paper')+P('M44 14 37 37 19 50 27 27Z','red')+P('M44 14 37 37 27 27Z','white')+C(32,32,3,'gold')+L('M10 29Q14 12 30 9','#fff8d1',3);
const dice=()=>P('M8 15 37 5 57 22 53 52 24 60 7 43Z','paper')+P('M8 15 24 31 57 22 37 5Z','white')+P('M24 31V60L53 52 57 22Z','gold')+C(32,19,3,'dark')+C(17,32,3,'dark')+C(17,46,3,'dark')+C(34,44,3,'dark')+C(45,36,3,'dark')+C(45,51,3,'dark');
const wheel=()=>C(32,32,29,'wood')+C(32,32,25,'gold')+P('M32 32V7A25 25 0 0 1 57 32Z','red')+P('M32 32H57A25 25 0 0 1 32 57Z','blue')+P('M32 32V57A25 25 0 0 1 7 32Z','jade')+P('M32 32H7A25 25 0 0 1 32 7Z','purple')+C(32,32,8,'gold')+P('M25 2H39L32 15Z','paper');
const slot=()=>R(5,15,49,44,'wood',6)+R(10,20,39,24,'gold',3)+R(14,24,11,16,'paper',1)+R(27,24,11,16,'paper',1)+G(star(),'translate(15 26) scale(.13)')+G(gem(),'translate(28 26) scale(.13)')+R(17,49,25,5,'red',2)+R(54,24,5,21,'steel',2)+C(57,21,4,'red')+L('M9 19H49','#fff5d5',2.6);
const clipboard=()=>R(9,9,46,51,'wood',5)+R(14,14,36,41,'paper',2)+R(22,4,20,12,'steel',4)+L('M22 28 26 32 33 24 M22 41 26 45 33 37','#467345',3,1)+L('M35 28H44 M35 42H44','#8b5630',2,1);
const envelope=()=>R(5,13,54,39,'paper',5)+P('M6 17 32 37 58 17 54 13H10Z','gold')+L('M8 48 23 35 M56 48 41 35','#a77139',2,1)+C(32,35,6,'red')+L('M29 33 34 37','#fff0cf');
const horn=()=>P('M7 33Q26 34 34 17L45 5 58 16 48 26Q41 54 14 56L5 45Z','gold')+E(51,11,10,7,'wood')+R(3,34,9,17,'steel',3)+L('M13 39Q29 36 39 21','#fff6bd',3);
const horn2=()=>P('M4 20H18L50 7V53L18 40H4Z','gold')+R(4,20,16,20,'red',3)+P('M16 41 23 58H32L28 45Z','wood')+L('M55 16 62 10 M56 30H63 M55 44 62 50','#f9e3a9',3,1);
const feather=(c='blue')=>P('M6 59Q16 43 18 29 25 4 58 4 60 32 36 43 24 50 10 59Z',c)+L('M6 59 46 15 M23 40 23 23 M35 30 48 29','#fff9df',2.5);
const wing=()=>P('M6 57Q14 35 13 18 23 4 45 4L58 9 43 21 60 20 46 33 56 36 39 46 44 49 20 57Z','white')+L('M18 44Q28 24 46 10 M26 39 43 32 M21 49 38 45','#8cb7c1',2,1);
const clover=()=>P('M31 32Q8 40 6 24 7 9 21 15 16 1 31 1 45 1 42 15 60 8 60 24 60 38 42 35 53 49 40 56 30 59 28 43 17 58 7 45 8 35 31 32Z','leaf')+L('M32 32 31 51 26 61 M32 32 16 22 M32 32 45 22 M32 32 32 11','#e9ffc8',2.5);
const mushroom=()=>P('M23 32H41L44 57Q32 62 20 57Z','paper')+P('M3 30Q7 4 32 4T61 30Q51 40 32 36 13 40 3 30Z','red')+C(19,18,4,'paper')+C(37,12,5,'paper')+C(48,25,4,'paper');
const flower=()=>P('M32 60 32 25 25 50 9 42 24 42 32 50 40 38 55 36 44 50Z','jade')+C(32,18,10,'pink')+C(15,25,10,'pink')+C(49,25,10,'pink')+C(22,40,10,'pink')+C(42,40,10,'pink')+C(32,29,10,'gold');
const palm=()=>P('M24 59Q31 27 26 16H36L40 59Z','wood')+L('M28 34 37 36 M27 47 39 48','#f1bb82',2)+P('M30 17Q5 1 3 22 17 14 30 23 10 22 7 38 22 29 34 23 48 25 59 39 59 19 36 18 53 11 61 20 53 1 34 12 31 0 18 5Z','jade')+C(32,20,5,'brown');
const mountain=(c='stone',snow='ice')=>P('M2 57 18 25 27 35 41 4 62 57Z',c)+P('M28 34 41 4 53 35 42 27 36 36Z',snow)+L('M18 29 12 43 M40 13 44 24','#fff',2.5);
const volcano=()=>P('M3 57 20 28 24 17H40L45 29 61 57Z','stone')+P('M24 17 40 17 38 30 44 48 33 40 28 46 29 28Z','fire')+G(flame(),'translate(19 -3) scale(.43)')+L('M12 51 22 36','#ebc6a9',2);
const wave=()=>P('M3 42Q16 4 44 12 65 18 59 40 53 48 40 36 49 22 35 24 23 28 29 41 47 52 61 43V59H3Z','blue')+L('M10 37Q26 13 43 17 55 20 55 29 M10 50Q27 43 39 53','#fff',3);
const world=()=>C(32,32,28,'blue')+P('M10 14 24 7 29 16 25 25 13 25 9 38 17 45 23 38 36 42 32 57 13 52 5 35Z M36 9 53 13 60 26 42 29 37 41 46 41 55 34 58 42 47 54 37 48 33 34 48 21Z','leaf','#32605b',1.5)+L('M13 21Q18 12 27 10','#fff',2.5);
const log=()=>G(R(9,13,38,42,'wood',13)+E(39,34,15,21,'paper')+E(39,34,9,14,'wood')+E(39,34,4,6,'paper')+L('M12 23 22 18 M12 42 22 46','#e7b578',2.5),'rotate(-38 32 32)');
const bricks=()=>R(3,13,58,44,'stone',4)+R(5,15,17,12,'red',2)+R(24,15,17,12,'red',2)+R(43,15,16,12,'red',2)+R(5,29,26,12,'wood',2)+R(33,29,26,12,'wood',2)+R(5,43,17,12,'red',2)+R(24,43,17,12,'red',2)+R(43,43,16,12,'red',2);
const totem=()=>P('M10 7 54 7 50 58H14Z','stone')+P('M16 12H48L45 30H19Z','gold')+P('M22 17 30 22 22 26Z M42 17 34 22 42 26Z','jade')+P('M32 27 26 40H38Z','wood')+R(21,44,22,7,'dark',1)+L('M16 31 17 52 M20 10H43','#fff4ce',2.2);
const tent=()=>P('M3 56 31 4 61 56Z','paper')+P('M31 4 48 56H14Z','red')+P('M31 25 43 56H20Z','dark')+L('M31 8 58 55 M31 8 5 55','#fff6c8',2.6);
const target=()=>C(30,34,27,'wood')+C(30,34,21,'paper')+C(30,34,14,'red')+C(30,34,6,'gold')+P('M30 34 48 12 48 3 60 4 59 16 52 15Z','steel')+L('M10 24Q14 15 23 13','#fff',2.5);
const clock=()=>C(32,34,25,'gold')+C(32,34,19,'paper')+R(26,2,12,8,'steel',2)+L('M32 19 32 34 43 40','#4e3727',3.5,1)+C(32,34,3,'red')+L('M15 27Q17 18 25 15','#fff',2.5);
const eye=(x,y)=>E(x,y,5,6,'white','#3d271e',1.4)+C(x+1,y+1,2.4,'dark','none',0)+C(x+2,y,1,'#fff','none',0);
const animal=(type,c='brown',accent='paper')=>{
 let ears='',detail='',snout=E(32,45,18,12,accent),shape=P('M10 24Q12 8 32 10 52 8 54 24L57 43Q53 59 32 61 11 59 7 43Z',c);
 if(type==='rabbit')ears=E(18,15,7,14,c)+E(46,15,7,14,c)+E(18,15,3,10,'pink','none',0)+E(46,15,3,10,'pink','none',0);
 else if(['fox','wolf','bat'].includes(type))ears=P('M9 30 3 4 24 17Z M55 30 61 4 40 17Z',c)+P('M10 19 8 8 19 17Z M54 19 56 8 45 17Z','pink','none',0);
 else ears=C(13,20,10,c)+C(51,20,10,c)+C(13,20,5,accent,'none',0)+C(51,20,5,accent,'none',0);
 if(type==='lion')ears=P('M32 2 43 7 56 7 59 19 63 31 58 42 57 54 43 59 32 63 21 59 7 54 6 42 1 31 5 19 8 7 21 7Z','fire');
 if(type==='panda')detail=E(21,31,9,10,'black')+E(43,31,9,10,'black');
 if(type==='penguin')detail=P('M9 31Q7 8 32 9 57 8 55 31L44 24 32 32 20 24Z','black')+E(32,42,18,18,'paper');
 if(type==='gorilla')detail=P('M14 26 17 13 32 9 47 13 50 26 47 48 32 56 17 48Z','black')+E(32,42,21,13,'stone');
 if(type==='sheep')ears=C(11,28,9,'paper')+C(53,28,9,'paper')+C(21,12,11,'paper')+C(42,12,11,'paper');
 if(type==='boar')snout=E(32,44,18,12,'pink')+C(24,43,3,'dark')+C(40,43,3,'dark')+P('M15 46 10 31 23 42Z M49 46 54 31 41 42Z','white');
 if(type==='dragon'||type==='dino')ears=P('M11 22 2 4 23 14Z M53 22 62 4 41 14Z','gold')+P('M32 3 40 14H24Z','red');
 if(type==='owl'||type==='bird')detail=E(22,33,13,15,'paper')+E(42,33,13,15,'paper');
 if(type==='fox')detail=P('M9 38 25 36 32 48 39 36 55 38 52 51 32 61 12 51Z','white');
 const beak=['bird','owl','penguin','chick'].includes(type)?P('M25 39 39 39 32 48Z','gold'):P('M27 40Q32 35 37 40L32 45Z','dark')+L('M32 45V49 M25 50Q32 54 39 50','#57372a',1.8,1);
 return ears+shape+detail+snout+eye(21,31)+eye(43,31)+beak+L('M19 19Q29 13 38 17','#fff6d1',2.4);
};
const paw=()=>E(10,22,8,10,'brown')+E(24,12,8,10,'brown')+E(40,12,8,10,'brown')+E(54,22,8,10,'brown')+P('M9 50Q9 41 19 37 24 25 32 25 40 25 45 37 55 41 55 50 51 65 32 55 13 65 9 50Z','brown')+L('M17 48Q19 40 27 37','#fff3bb',2.6);
const bee=()=>E(20,19,14,10,'ice')+E(44,19,14,10,'ice')+E(32,36,24,18,'gold')+P('M16 21 14 47 24 52 28 18Z M35 18 32 54 42 52 46 22Z','dark')+C(50,34,10,'gold')+C(53,32,3,'dark')+P('M7 32 0 36 8 41Z','steel')+L('M10 20 19 15 M34 20 42 17','#fff',2.5);
const butterfly=()=>P('M31 31Q0-5 3 25 3 51 28 40L9 52Q20 65 31 43Z','purple')+P('M33 31Q64-5 61 25 61 51 36 40L55 52Q44 65 33 43Z','blue')+E(32,35,5,18,'dark')+C(15,26,5,'gold')+C(49,26,5,'gold')+L('M30 20 24 8 M34 20 40 8','#755238',2,1);
const dragon=()=>P('M10 57 14 39 2 22 20 26 19 5 34 18 45 9 48 23 61 30 55 43 39 44 32 61Z','jade')+P('M14 39 25 33 35 43 32 61 10 57Z','gold')+P('M19 5 28 15 20 24Z M45 9 48 23 37 19Z','gold')+C(42,27,5,'paper')+C(43,27,2,'dark')+L('M46 37 56 35 M21 28 28 21','#fff3cc',2);
const skull=()=>P('M8 30Q6 5 32 4T56 30L48 44 47 57H17L16 44Z','paper')+E(19,30,8,9,'dark')+E(45,30,8,9,'dark')+P('M32 33 25 45H39Z','dark')+L('M24 48V57 M32 48V57 M40 48V57','#6c4930',2,1)+L('M13 24Q16 12 27 11','#fff',3);
const monster=()=>P('M10 31 4 4 24 19 32 8 40 19 60 4 54 31 59 44 49 58 32 62 15 58 5 44Z','red')+P('M13 29 29 34 21 42 13 39Z M51 29 35 34 43 42 51 39Z','gold')+P('M17 47 47 47 40 58 24 58Z','dark')+P('M20 47 25 54 30 47 M34 47 39 54 44 47','white')+L('M17 19 26 14','#ffdfb1',2.5);
const robot=()=>R(7,17,50,37,'steel',8)+R(15,24,34,19,'dark',4)+C(22,33,4,'jade')+C(42,33,4,'jade')+R(22,48,20,5,'gold',2)+R(30,6,4,11,'steel',2)+C(32,5,5,'red')+R(2,27,6,14,'gold',2)+R(56,27,6,14,'gold',2);
const controller=()=>P('M12 20Q20 13 32 18 44 13 52 20L62 48Q60 63 47 51L39 42H25L17 51Q4 63 2 48Z','steel')+R(10,27,19,7,'dark',2)+R(16,21,7,19,'dark',2)+C(48,26,4,'red')+C(54,34,4,'blue')+L('M20 19H42','#fff',2.5);
const film=()=>R(5,21,54,37,'dark',4)+P('M5 7 58 2 60 18 6 23Z','steel')+P('M13 7 19 6 13 22 7 22Z M29 5 35 4 29 20 23 20Z M45 3 51 3 45 19 39 20Z','dark','none',0)+P('M26 31 43 40 26 49Z','gold');
const tv=()=>R(4,17,56,41,'wood',6)+R(10,22,39,29,'ice',4)+P('M24 27 39 36 24 45Z','jade')+C(54,29,3,'gold')+C(54,40,3,'gold')+L('M19 3 32 16 45 3','#9eb5b6',3,1);
const paletteArt=()=>P('M30 5Q4 5 4 32 5 60 34 58 55 58 59 39 61 27 46 30 37 33 40 23 53 7 30 5Z','wood')+C(15,22,6,'red')+C(29,14,6,'gold')+C(15,39,6,'blue')+C(29,48,6,'jade')+C(47,44,6,'purple');
const tool=()=>G(P('M27 58 27 26Q10 19 13 6L23 14 32 12 37 4Q45 13 42 24L35 29V58Z','steel')+R(27,36,8,18,'gold',2),'rotate(34 32 32)');
const puzzle=()=>P('M10 10H27Q21 0 32 0 43 0 37 10H54V27Q64 21 64 32 64 43 54 37V54H37Q43 64 32 64 21 64 27 54H10V37Q0 43 0 32 0 21 10 27Z','jade')+L('M14 15H25 M14 15V24 M42 15H49','#fff9d6',2.7);
const bag=()=>R(10,14,44,45,'wood',9)+R(22,4,20,12,'steel',5)+R(15,21,34,20,'gold',6)+R(22,39,20,14,'wood',3)+R(28,28,8,16,'gold',2)+L('M15 18 18 15 M15 45V51','#fff0bc',3);
const chestGift=()=>R(5,21,54,36,'red',4)+R(1,14,62,12,'gold',3)+R(26,14,12,43,'gold',1)+P('M32 14Q6 13 13 3 20-3 32 14 44-3 51 3 58 13 32 14Z','red')+L('M9 28H24 M39 28H54','#ffead4',2.5);
const frame=()=>R(3,5,58,54,'gold',5)+R(10,12,44,40,'wood',2)+R(15,16,34,31,'ice',1)+P('M16 44 26 29 34 40 43 23 49 44Z','jade')+C(25,24,4,'gold')+L('M7 8H57 M7 8V55','#fff9c5',2.5);
const chart=(c='jade')=>R(5,6,54,52,'paper',5)+R(13,37,8,15,'red',1)+R(25,28,8,24,'gold',1)+R(37,15,8,37,c,1)+L('M12 52H53 M13 16V52','#765132',2,1)+L('M15 32 26 23 38 12 50 10','#f7a33a',2.5,1);
const chat=()=>P('M5 9H59V43H36L22 57V43H5Z','paper')+C(17,27,3,'wood')+C(32,27,3,'wood')+C(47,27,3,'wood')+L('M10 14H53','#fff',2.8);
const people=()=>C(20,19,10,'jade')+C(44,19,10,'blue')+P('M4 57V43Q4 27 20 27T36 43V57Z','jade')+P('M32 57V43Q32 27 44 27T60 43V57Z','blue')+L('M9 46Q10 34 18 33 M38 44Q39 35 44 33','#fff',2.5);
const person=(c='jade')=>C(32,16,12,'paper')+P('M11 58V42Q11 26 32 26T53 42V58Z',c)+P('M32 26 24 32 32 41 40 32Z','gold')+L('M16 42Q17 33 24 32','#fff',2.5);
const hand=(c='paper')=>P('M9 47 14 26Q16 22 20 26L23 32V8Q26 2 30 8V22 5Q34 1 38 6V22 10Q43 5 47 12V25 16Q53 12 56 19V41Q54 59 36 61 20 62 9 47Z',c)+L('M20 38 28 42 29 50 M34 29 45 28','#a46c3c',2,1);
const fist=()=>P('M8 42V22Q12 14 20 20L21 12Q26 6 33 13L35 9Q43 7 47 15L50 18Q58 16 59 26V43Q50 60 32 61 16 55 8 42Z','paper')+L('M20 20V32 M33 14V28 M47 16V28 M10 36 30 32 40 39 29 47','#a46c3c',3,1);
const arrow=(dir='up',c='gold')=>G(P('M32 4 58 32H43V59H21V32H6Z',c)+L('M32 10 14 29 26 29V50','#fff5c3',2.7),({up:'rotate(0 32 32)',right:'rotate(90 32 32)',down:'rotate(180 32 32)',left:'rotate(270 32 32)'}[dir]||''));
const roundArrow=()=>P('M9 22Q16 1 38 5 50 7 57 17L61 9V34H35L44 25Q31 12 20 25Z','jade')+P('M55 42Q48 63 26 59 14 57 7 47L3 55V30H29L20 39Q33 52 44 39Z','gold')+L('M16 17Q29 7 40 12 M47 48Q35 57 24 51','#fff',2.5);
const badge=(symbol,c='jade')=>C(32,32,28,'gold')+C(32,32,22,c)+symbol+L('M13 25Q17 15 27 12','#fff6d2',2.6);
const check=()=>badge(P('M15 32 26 44 50 20 44 14 26 33 20 27Z','white','#225342',1.6),'jade');
const cross=()=>badge(P('M18 14 32 28 46 14 51 19 37 33 51 47 46 52 32 38 18 52 13 47 27 33 13 19Z','white','#7b2922',1.5),'red');
const play=()=>badge(P('M25 16 48 32 25 48Z','paper'),'jade');
const bookMark=()=>R(9,5,46,54,'red',6)+R(15,11,34,40,'paper',3)+P('M40 11H48V31L44 25 40 31Z','jade')+L('M20 23H35 M20 32H40 M20 40H39','#98663d',2,1);
const scissors=()=>C(18,46,11,'red')+C(46,46,11,'red')+P('M19 37 46 5 53 6 30 40Z M45 37 18 5 11 6 34 40Z','steel');
const bubble=(col='blue')=>C(32,32,26,col)+E(21,17,8,5,'white','none',0)+L('M45 42Q42 49 32 51','#fff',2.5);
const aura=(c='fire')=>P('M32 2Q44 14 42 23 57 16 60 32 64 48 32 62 0 48 4 32 7 16 22 23 20 14 32 2Z',c)+P('M32 10 49 28 46 47 32 57 18 47 15 28Z','gold')+G(person('dark'),'translate(14 14) scale(.56)')+gleam(49,12,7,'white')+gleam(12,42,5,'white');
const goldAura=()=>G(sun(),'translate(0 0) scale(1)')+P('M32 13 46 24 45 45 32 54 19 45 18 24Z','gold')+G(person('wood'),'translate(17 15) scale(.47)')+gleam(51,16,8)+gleam(12,44,7);
const crystalAura=()=>G(crystal('ice'),'translate(1 3) scale(.95)')+G(gem('blue'),'translate(17 14) scale(.48)')+gleam(49,6,7)+gleam(9,30,5);
function register(key,label,glyphs,art,assetUrl){
 if(ICON_REGISTRY[key])throw Error('Duplicate icon '+key);
 ICON_REGISTRY[key]={label,svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+defs(art)+art+'</svg>',...(assetUrl?{assetUrl}:{})};
 for(const glyph of glyphs?glyphs.split(' '):[])aliases.set(glyph.replace(/[\uFE0E\uFE0F]/g,''),key);
}
const I=(k,label,glyph,art)=>register(k,label,glyph,art);
I('guild-coin','Lager-Münze','\ud83e\ude99',coin('gold'));
I('heart','Leben','\u2764',heart());
I('camp','Lager','\ud83c\udfd5',tent());
I('robot','Auto','\ud83e\udd16',robot());
I('clipboard','Aufgaben','\ud83d\udccb',clipboard());
I('controller','Kampfsteuerung','\ud83c\udfae',controller());
I('wrench','Werkzeuge','\ud83d\udd27',tool());
I('palette','Aussehen','\ud83c\udfa8',paletteArt());
I('film','Animationen','\ud83c\udfac',film());
I('magic-staff','Zauberstab','\ud83e\ude84',staff());
I('lightning','Blitz','\u26a1',bolt());
I('map','Karte','\ud83d\uddfa',map());
I('enemy','Gegner','\ud83d\udc7e',monster());
I('pointer','Tippen','\ud83d\udc46',G(hand(),'rotate(-14 32 32)')+gleam(13,10,7));
I('thunderstorm','Gewitter','\u26c8 \ud83c\udf29',G(cloud('shadow'),'translate(0 -5) scale(1)')+G(bolt(),'translate(21 26) scale(.58)'));
I('dice','Würfeln','\ud83c\udfb2',dice());
I('swords','Kampf','\u2694',swords());
I('play','Spielen','\u25b6',play());
I('fire','Feuer','\ud83d\udd25',flame());
I('water','Wasser','\ud83d\udca7',drop());
I('earth','Erde','\ud83e\udea8',rock('wood'));
I('ice','Eis','\u2744',ice());
I('wind','Wind','\ud83c\udf2a',swirl('jade'));
I('light','Licht','\u2728',gleam(31,30,26,'gold')+gleam(52,10,9,'white')+gleam(10,48,8,'white'));
I('shadow','Schatten','\ud83c\udf11',moon('shadow')+gleam(43,38,5,'purple'));
I('butterfly','Schmetterling','\ud83e\udd8b',butterfly());
I('feather','Feder','\ud83e\udeb6',feather());
I('rarity-rare','Selten','\ud83d\udd35',bubble('blue'));
I('rarity-epic','Episch','\ud83d\udfe3',bubble('purple'));
I('rarity-mythic','Mythisch','\ud83d\udd34',bubble('red'));
I('diamond','Diamant','\ud83d\udc8e',gem());
I('gorilla','Gorilla','\ud83e\udd8d',animal('gorilla','black','stone'));
I('cloud','Wolke','\u2601',cloud());
I('hero-ticket','Helden-Ticket','\ud83c\udf9f',ticket('gold'));
I('shield','Schild','\ud83d\udee1',shield());
I('bee','Begleiter','\ud83d\udc1d',bee());
I('palm','Dschungel','\ud83c\udf34',palm());
I('volcano','Vulkan','\ud83c\udf0b',volcano());
I('island','Insel','\ud83c\udfdd',E(32,49,29,11,'blue')+E(32,43,23,9,'paper')+G(palm(),'translate(12 0) scale(.7)'));
I('desert','Wüste','\ud83c\udfdc',P('M3 53 18 24 33 37 45 16 61 53Z','gold')+P('M15 49V24H11V12H18V24H25V35H18V49Z','jade')+C(48,12,8,'gold'));
I('mountain-snow','Frostgipfel','\ud83c\udfd4',mountain());
I('sun','Sonne','\u2600',sun());
I('run','Laufen','\ud83c\udfc3',G(person('jade'),'translate(11 -1) scale(.66)')+P('M24 37 35 44 24 57 16 54 25 45 17 42 10 54 3 49 15 33Z','jade')+L('M44 21 59 21 M45 30 55 30','#f4e3b2',3,1));
I('bow','Bogen','\ud83c\udff9',bow());
I('wing','Flügel','\ud83e\udebd',wing());
I('bamboo','Bambus','\ud83c\udf8b',R(18,3,10,58,'leaf',3)+R(37,8,9,53,'jade',3)+L('M18 20H28 M18 39H28 M37 28H46 M37 45H46','#457c41',2,1)+G(leaf(),'translate(0 11) scale(.46)')+G(leaf(),'translate(33 18) scale(.47)'));
I('bomb','Bombe','\ud83d\udca3',bomb());
I('totem','Totem','\ud83d\uddff',totem());
I('pickaxe','Spitzhacke','\u26cf',pick());
I('log','Holz','\ud83e\udeb5',log());
I('monkey','Affe','\ud83d\udc12',animal('monkey','brown','paper'));
I('fragment','Fragment','\ud83e\udde9',puzzle());
I('star-glow','Sternenglanz','\ud83c\udf1f',star()+gleam(53,12,7,'white')+gleam(6,43,6,'white'));
I('star','Stern','\u2b50 \u2605',star());
I('infinity','Unbegrenzt','\u267e',P('M5 32Q5 13 22 17 35 19 43 39 51 51 58 34 61 23 48 21 36 21 23 43 4 57 5 32Z','none','#52331f',11)+L('M5 32Q5 13 22 17 35 19 43 39 51 51 58 34 61 23 48 21 36 21 23 43 4 57 5 32Z','url(#gold)',7,1));
I('crystal','Tiefenkristall','\ud83d\udd2e',crystal());
I('fox','Fuchs','\ud83e\udd8a',animal('fox','fire','white'));
I('panda','Panda','\ud83d\udc3c',animal('panda','white','paper'));
I('penguin','Pinguin','\ud83d\udc27',animal('penguin','black','white'));
I('rabbit','Hase','\ud83d\udc30',animal('rabbit','white','pink'));
I('otter','Otter','\ud83e\udda6',animal('otter','brown','paper'));
I('boar','Wildschwein','\ud83d\udc17',animal('boar','stone','pink'));
I('sheep','Lamm','\ud83d\udc11',animal('sheep','white','paper'));
I('lion','Löwe','\ud83e\udd81',animal('lion','gold','paper'));
I('wolf','Wolf','\ud83d\udc3a',animal('wolf','steel','white'));
I('crown','Krone','\ud83d\udc51',crown());
I('explosion','Explosion','\ud83d\udca5',P('M32 2 38 18 53 7 51 24 63 31 50 39 58 56 39 51 32 62 25 49 8 56 14 39 1 31 16 24 10 7 25 18Z','fire')+G(star(),'translate(16 15) scale(.5)'));
I('celebration','Feier','\ud83c\udf89',P('M6 57 16 28 37 49Z','gold')+L('M17 33 9 49 M25 39 13 53','#f05d45',3,1)+gleam(42,12,10,'purple')+gleam(54,34,7,'blue')+gleam(18,10,6,'gold')+L('M31 22 35 8 M43 32 56 18','#8aca7c',3,1));
I('megaphone','Nachrichten','\ud83d\udce3',horn2());
I('strength','Stärke','\ud83d\udcaa',P('M5 54 9 33 22 25 20 14 29 5 39 9 42 20 35 24 40 37Q53 23 60 39 65 54 44 59 24 62 5 54Z','paper')+L('M14 48 25 40 35 43 M25 17 31 12 35 15','#b57d49',2.5,1));
I('ability-scroll','Fähigkeit','\ud83d\udcdc',scroll());
I('rarity-gold','Gold','\ud83d\udfe1',bubble('gold'));
I('smith-stone','Schmiedestein','\ud83d\udd29',rock('steel')+G(crystal('blue'),'translate(13 17) scale(.48)'));
I('ticket','Ticket','\ud83c\udfab',ticket('paper'));
I('boss','Boss','\ud83d\udc79',monster()+G(crown(),'translate(11 -3) scale(.65)'));
I('paw','Tier','\ud83d\udc3e',paw());
I('upgrade','Aufwerten','\u2b06',arrow('up'));
I('lock','Gesperrt','\ud83d\udd12',lock());
I('success','Erledigt','\u2705',check());
I('pause','Pause','\u23f8',badge(R(19,17,9,30,'paper',2)+R(36,17,9,30,'paper',2),'dark'));
I('thunder-hammer','Donnerhammer','',hammer());
I('build-gold','Baugold','',hammer());
I('hammer','Schmiedehammer','\ud83d\udd28',hammer());
I('backpack','Beutel','\ud83c\udf92',bag());
I('statistics','Statistik','\ud83d\udcca',chart());
I('element-core','Elementkern','\u269b',C(32,32,28,'purple')+G(E(32,32,26,10,'none','#eee1ff',2.5),'rotate(60 32 32)')+G(E(32,32,26,10,'none','#eee1ff',2.5),'rotate(-60 32 32)')+E(32,32,26,10,'none','#eee1ff',2.5)+C(32,32,6,'gold'));
I('jewel','Juwel','\ud83d\udca0',gem('purple'));
I('payment','Paket','\ud83d\udcb3',R(4,12,56,40,'gold',6)+R(5,20,54,9,'dark',1)+R(12,35,13,9,'steel',2)+L('M32 40H51','#fff',3,1));
I('exchange','Wechseln','\u2194',G(arrow('right','jade'),'translate(1 1) scale(.65)')+G(arrow('left','gold'),'translate(20 23) scale(.65)'));
I('gold','Gold','\ud83d\udcb0',pouch('wood',coin));
I('village','Dschungeldorf','\ud83c\udfe1',G(house('wood','jade'),'translate(4 0) scale(.9)')+G(leaf(),'translate(0 34) scale(.45)'));
I('vortex','Wirbel','\ud83c\udf00',swirl('purple'));
I('gift','Geschenk','\ud83c\udf81',chestGift());
I('toolbox','Werkzeugkiste','\ud83e\uddf0',R(4,23,56,34,'wood',5)+R(22,9,20,18,'steel',4)+R(4,27,56,8,'gold',2)+R(26,24,12,17,'gold',3)+L('M9 29H23 M41 29H55','#fff5cd',2.5));
I('applause','Applaus','\ud83d\udc4f',G(hand(),'translate(-1 4) scale(.7)')+G(hand(),'translate(20 11) scale(.72)')+gleam(47,4,5));
I('dinosaur','Dinosaurier','\ud83e\udd96',animal('dino','leaf','paper'));
I('castle','Festung','\ud83c\udff0',castle());
I('handshake','Zusammenarbeit','\ud83e\udd1d',P('M3 23 18 10 35 20 46 12 61 26 45 48 34 57 21 47 7 39Z','paper')+P('M2 23 14 12 26 28 15 41Z','jade')+P('M62 26 50 12 40 27 51 42Z','blue')+L('M25 29 34 20 44 28 M21 43 32 52 M27 38 40 49','#9b6b40',2.5,1));
I('smile','Freude','\ud83d\ude0a',C(32,32,28,'gold')+L('M14 26Q20 18 26 26 M38 26Q44 18 50 26 M18 38Q32 54 46 38','#6d4023',3,1)+E(15,35,4,3,'pink','none',0)+E(49,35,4,3,'pink','none',0));
I('orangutan','Orang-Utan','\ud83e\udda7',animal('gorilla','fire','paper'));
I('bird','Vogel','\ud83d\udc26',animal('bird','blue','paper'));
I('slot-machine','Glücksmaschine','\ud83c\udfb0',slot());
I('finish-flag','Ziel','\ud83c\udfc1',flag('paper')+R(17,9,12,10,'dark',0)+R(31,21,12,10,'dark',0)+R(43,10,12,10,'dark',0));
I('arena','Arena','\ud83c\udfdf',E(32,37,29,22,'stone')+E(32,32,26,17,'gold')+E(32,32,17,10,'wood')+L('M7 39 12 47 M19 45V54 M32 47V57 M45 45V54 M57 39 52 47','#fff6d2',3));
I('dragon-head','Drachenkopf','\ud83d\udc32',animal('dragon','jade','gold'));
I('dragon','Drache','\ud83d\udc09',dragon());
I('owl','Eule','\ud83e\udd89',animal('owl','brown','paper'));
I('frame','Rahmen','\ud83d\uddbc',frame());
I('book','Buch','\ud83d\udcd6',book('red'));
I('chick','Küken','\ud83d\udc23',animal('chick','gold','paper')+P('M10 50 24 46 31 54 41 46 54 50 47 61H17Z','white'));
I('help','Hilfe','\u2754',badge(P('M22 18Q24 9 34 11 45 12 46 21 47 30 37 35L36 42H28V31Q38 25 38 21 36 17 31 18 28 18 28 22Z','white')+C(32,49,4,'white'),'blue'));
I('clover','Glück','\ud83c\udf40',clover());
I('chat','Chat','\ud83d\udcac',chat());
I('medal','Ruhm','\ud83c\udfc5',medal());
I('video','Video','\ud83d\udcfa',tv());
I('calendar','Kalender','\ud83d\udcc5 \ud83d\uddd3',R(6,12,52,47,'paper',5)+R(6,12,52,13,'red',4)+R(17,5,6,13,'steel',2)+R(41,5,6,13,'steel',2)+[0,1,2,3,4,5].map(i=>R(14+13*(i%3),30+12*Math.floor(i/3),8,8,i===4?'gold':'wood',1)).join(''));
I('craft-tools','Handwerk','\ud83d\udee0',G(pick(),'rotate(25 32 32)')+G(hammer(),'rotate(60 32 32)'));
I('thumbs-up','Gefällt mir','\ud83d\udc4d',P('M8 28H20L30 7Q41 4 40 17L37 26H54Q61 30 57 42L50 57H20L8 51Z','paper')+R(3,27,14,30,'jade',3)+L('M23 32 47 32 M22 40 48 40','#ad7747',2,1));
I('save','Speichern','\ud83d\udcbe',R(5,5,54,54,'steel',5)+R(14,7,33,20,'dark',1)+R(32,8,9,16,'paper',1)+R(13,35,39,22,'paper',2)+L('M19 41H45 M19 47H45','#8d6949',2,1));
I('friends','Freunde','\ud83d\udc65',people());
I('news','Neuigkeiten','\ud83d\udcf0',R(7,6,50,53,'paper',4)+R(12,13,40,9,'wood',1)+R(12,27,17,17,'blue',2)+L('M33 28H51 M33 34H51 M33 40H51 M12 49H49','#805a38',2,1));
I('balance','Waage','\u2696',R(28,9,8,45,'gold',3)+R(17,54,30,6,'wood',3)+L('M8 18H56 M14 19 5 40H23Z M50 19 41 40H59Z','#73512e',2.5,1)+P('M3 40H25Q22 52 14 52T3 40Z M39 40H61Q58 52 50 52T39 40Z','gold')+C(32,12,5,'gold'));
I('settings','Einstellungen','\u2699',gear());
I('growth','Fortschritt','\ud83d\udcc8',chart('leaf')+L('M11 45 25 34 35 39 51 18','#338c57',3.5,1)+P('M44 17H54V27Z','jade'));
I('pencil','Bearbeiten','\u270f',G(R(25,6,14,41,'gold',2)+R(25,2,14,8,'red',3)+P('M25 47H39L32 62Z','paper')+P('M29 56 35 56 32 62Z','dark')+L('M29 11V44','#fff7cc',2.2),'rotate(42 32 32)'));
I('age-rating','Altersfreigabe','\ud83d\udd1e',badge(P('M15 29H49V35H15Z','white'),'red'));
I('support','Kundendienst','\ud83e\uddd1\u200d\ud83d\udcbc',person('blue')+G(chat(),'translate(36 2) scale(.38)'));
I('compass','Kompass','\ud83e\udded',compass());
I('hall','Halle','\ud83c\udfdb',P('M2 18 32 3 62 18 56 24H8Z','gold')+R(8,24,48,32,'stone',2)+[13,27,41].map(x=>R(x,26,10,29,'paper',2)).join('')+R(3,55,58,5,'gold',2));
I('chains','Ketten','\u26d3 \ud83d\udd17',G(R(9,8,26,18,'none',8,'url(#steel)',6),'rotate(-42 32 32)')+G(R(29,35,26,18,'none',8,'url(#steel)',6),'rotate(-42 32 32)')+G(R(20,25,24,14,'none',7,'url(#ice)',5),'rotate(-42 32 32)'));
I('cheer','Jubel','\ud83d\ude4c',G(hand(),'translate(-1 13) scale(.66)')+G(hand(),'translate(23 13) scale(.66)')+gleam(32,8,8));
I('honor','Auszeichnung','\ud83c\udf96',medal('purple'));
I('trophy','Pokal','\ud83c\udfc6',trophy());
I('medal-first','Erster Platz','\ud83e\udd47',medal('gold')+G(star(),'translate(21 30) scale(.35)'));
I('medal-second','Zweiter Platz','\ud83e\udd48',medal('steel'));
I('medal-third','Dritter Platz','\ud83e\udd49',medal('wood'));
I('bricks','Mauer','\ud83e\uddf1',bricks());
I('hut','Hütte','\ud83d\uded6',house('wood','paper'));
I('gust','Windstoß','\ud83d\udca8',swirl('ice')+G(cloud(),'translate(3 23) scale(.45)'));
I('target','Zielscheibe','\ud83c\udfaf',target());
I('clock','Zeit','\u23f1',clock());
I('refresh','Erneuern','\ud83d\udd04 \ud83d\udd01',roundArrow());
I('magic-trail','Magie','\ud83d\udcab',G(swirl('purple'),'translate(0 4) scale(.85)')+gleam(46,17,13,'gold'));
I('meteor','Meteor','\ud83c\udf20 \u2604',P('M59 3 42 30 54 25 39 50 15 58 7 48 13 24 34 10 29 25Z','fire')+G(rock('red'),'translate(0 20) scale(.68)'));
I('essence','Essenz','',gleam(32,32,28,'purple'));
I('spark','Funke','\u2734',gleam(32,32,28,'fire')+gleam(32,32,14,'gold'));
I('shop','Shop','\ud83c\udfea',shop());
I('treasure-key','Schatzschlüssel','\ud83d\udddd',key());
I('horn','Heldenruf','\ud83d\udcef',horn());
I('failure','Fehlgeschlagen','\u274c \u2716',cross());
I('fast-forward','Überspringen','\u23e9',badge(P('M14 17 32 32 14 47Z M33 17 51 32 33 47Z','paper'),'blue'));
I('flag','Fahne','\ud83d\udea9',flag());
I('add','Hinzufügen','\u2795',badge(P('M27 13H37V27H51V37H37V51H27V37H13V27H27Z','paper'),'jade'));
I('banana','Banane','\ud83c\udf4c',P('M6 16Q17 52 48 37L53 14 61 19Q60 51 32 60 9 58 2 31Z','gold')+L('M12 30Q25 51 46 45','#fff7bb',3)+R(51,7,8,11,'wood',2));
I('wave','Welle','\ud83c\udf0a',wave());
I('mountain','Berg','\u26f0',mountain('stone','paper'));
I('wind-face','Sturm','\ud83c\udf2c',G(cloud('ice'),'translate(0 0) scale(.7)')+G(swirl('jade'),'translate(17 18) scale(.73)'));
I('crate','Kiste','\ud83d\udce6',P('M4 17 32 4 60 17V49L32 61 4 49Z','wood')+P('M4 17 32 31 60 17 32 4Z','paper')+P('M28 6 36 2 58 15 50 20 32 11 12 21 4 17Z','gold')+L('M32 32V59 M10 44 24 51','#f4ca89',2));
I('info','Information','\u2139',badge(C(32,15,4,'white')+R(28,24,8,20,'white',2)+R(23,43,18,6,'white',2),'blue'));
I('home','Zuhause','\ud83c\udfe0',house());
I('key','Schlüssel','\ud83d\udd11',key('steel'));
I('skull','Totenkopf','\ud83d\udc80',skull());
I('fir','Tanne','\ud83c\udf84',P('M32 3 48 25 42 25 56 44 38 44 38 59H26V44H8L22 25H16Z','jade')+L('M32 10 23 23 M32 29 20 41','#fff8ce',2.5)+gleam(32,5,5));
I('ice-cube','Eisblock','\ud83e\uddca',P('M6 17 32 5 58 17V47L32 59 6 47Z','ice')+P('M6 17 32 30 58 17 32 5Z','white')+P('M32 30V59L58 47V17Z','blue')+L('M12 21V42 M13 16 31 8','#fff',3));
I('bat','Fledermaus','\ud83e\udd87',P('M1 12 20 21 27 10 32 20 37 10 44 21 63 12 57 46 47 39 40 54 32 48 24 54 17 39 7 46Z','shadow')+C(26,31,3,'gold')+C(38,31,3,'gold')+P('M27 38 32 44 37 38Z','white'));
I('sword','Schwert','\ud83d\udde1',G(blade(),'rotate(35 32 32)'));
I('boot','Tempo','\ud83d\udc5f',P('M7 15H31L34 32 46 40 60 43V57H4V43Z','steel')+R(4,49,56,9,'wood',3)+L('M11 23H28 M12 30H30 M11 37H31','#fff6cf',3));
I('construction','Bauen','\ud83c\udfd7',R(29,4,9,56,'wood',2)+P('M4 7H60V16H4Z','gold')+L('M10 7 18 16 26 7 34 16 42 7 50 16 58 7','#8f5a2c',2,1)+L('M52 16V35Q52 41 46 41','#6a4731',3,1)+R(17,55,33,6,'stone',2));
I('hand','Hand','\u270b',hand());
I('globe','Welt','\ud83c\udf0d',world());
I('snowstorm','Schneesturm','\ud83c\udf28',G(cloud('ice'),'translate(0 -3) scale(1)')+G(ice(),'translate(18 29) scale(.47)'));
I('crescent','Mond','\ud83c\udf18',moon());
I('worm','Wurm','\ud83e\udeb1',P('M5 41Q16 18 31 38 42 51 47 28 49 9 58 12 65 16 59 31 55 57 38 58 26 58 22 46 16 37 10 53Z','pink')+L('M15 40 20 44 M29 47 26 52 M42 47 48 51 M48 28 57 31','#8b4e56',2,1)+C(56,20,2,'dark'));
I('unlock','Freigeschaltet','\ud83d\udd13',lock(true));
I('hole','Abgrund','\ud83d\udd73',E(32,35,29,20,'stone')+E(32,35,23,14,'dark')+E(32,37,15,8,'black')+L('M8 33Q17 20 33 20','#e7cda4',2.5));
I('person','Person','\ud83e\uddcd',person());
I('walk','Gehen','\ud83d\udeb6',G(person('wood'),'translate(10 0) scale(.68)')+P('M25 38 36 42 44 57 36 60 27 47 18 59 10 56Z','wood'));
I('fist','Angriff','\ud83d\udc4a',fist());
I('tower','Turm','\ud83d\uddfc',tower());
I('cosmetic-aura','Element-Aura','',aura());
I('cosmetic-gold','Goldglanz','',goldAura());
I('cosmetic-crystal','Kristall','',crystalAura());
I('cosmetic-shadow','Schattenform','',aura('shadow')+gleam(48,12,8,'purple'));
I('diamond-small','Kleine Diamanten','',G(gem(),'translate(0 4) scale(.8)')+G(gem('ice'),'translate(33 32) scale(.46)'));
I('diamond-pouch','Diamantenbeutel','',pouch('blue',gem)+G(gem('ice'),'translate(35 38) scale(.38)'));
I('diamond-chest','Diamantentruhe','',chest(true)+G(gem('blue'),'translate(4 29) scale(.45)')+G(gem('ice'),'translate(36 33) scale(.4)'));
I('diamond-vault','Diamantenschatz','',G(chest(true),'translate(0 0) scale(.95)')+G(gem('purple'),'translate(0 36) scale(.42)')+G(gem('ice'),'translate(22 33) scale(.5)')+G(gem('blue'),'translate(39 36) scale(.39)')+gleam(55,7,7));
I('gold-coins','Goldmünzen','',coins());
I('treasure-chest','Schatztruhe','',chest(false));
I('mail','Post','',envelope());
I('wheel','Glücksrad','',wheel());
I('helmet','Helm','',P('M7 32Q7 7 32 7T57 32V54H38V36H26V54H7Z','steel')+P('M26 7H38V34H26Z','gold')+R(7,31,50,9,'gold',2)+L('M13 25Q17 14 24 13','#fff',3));
I('cards','Ziehungen','',G(R(6,9,35,47,'gold',4)+G(star(),'translate(12 20) scale(.4)'),'rotate(-18 24 32)')+G(R(22,8,35,48,'blue',4)+G(gem(),'translate(28 19) scale(.36)'),'rotate(13 40 32)'));
I('bulb','Idee','\ud83d\udca1',C(32,24,18,'gold')+R(23,38,18,12,'steel',3)+R(25,51,14,6,'gold',2)+L('M22 18Q26 10 34 13','#fff',3)+L('M3 23H9 M55 23H61 M32 1V5','#e9bb55',3,1));
I('drill','Bohrer','',P('M14 30 29 13 53 13 59 22 51 39H31L23 57H9L15 37Z','steel')+P('M53 15 62 25 53 35Z','gold')+R(14,32,12,23,'wood',2)+R(28,18,19,12,'red',3)+L('M31 19H43 M18 36V47','#fff',2.4));
/* Keep the original illustrated Gold-Truhe artwork when present. Its SVG is
   still available as fallback, and the same slot can be set for any key. */
// Lokale WebP-Grafiken für DOM und Canvas. SVG bleibt als Ersatz erhalten.
const artwork = {
  "earth": "elem_earth",
  "ice": "elem_ice",
  "lightning": "elem_lightning",
  "water": "elem_water",
  "wind": "elem_wind",
  "fire": "elem_fire",
  "shadow": "elem_shadow",
  "light": "elem_light",
  "build-gold": "curr_build_gold",
  "gold": "curr_gold",
  "gold-coins": "curr_gold",
  "diamond": "curr_diamond",
  "diamond-small": "shop_gem_small",
  "diamond-pouch": "shop_gem_medium",
  "diamond-chest": "shop_gem_large",
  "diamond-vault": "shop_gem_chest",
  "guild-coin": "curr_guild_coin",
  "fragment": "curr_depth_crystal",
  "medal": "curr_fame_coin",
  "crystal": "curr_depth_crystal",
  "book": "curr_skill_xp",
  "essence": "mat_essence",
  "spark": "curr_spark",
  "smith-stone": "mat_forge_stone",
  "element-core": "mat_element_core",
  "jewel": "mat_jewel",
  "hero-ticket": "item_hero_ticket",
  "ability-scroll": "item_skill_ticket",
  "key": "item_forge_key",
  "treasure-key": "item_forge_key",
  "clover": "item_luck_token",
  "pickaxe": "tool_pickaxe",
  "bomb": "tool_bomb",
  "drill": "tool_drill",
  "thunder-hammer": "tool_thunder_hammer",
  "thunderstorm": "elem_lightning",
  "cloud": "elem_lightning",
  "home": "ui_camp_hp",
  "hut": "ui_camp_hp",
  "village": "mode_tower",
  "crate": "chest_wood",
  "treasure-chest": "chest_gold",
  "gift": "item_gift_pack",
  "swords": "nav_battle",
  "tower": "mode_tower",
  "map": "nav_adventure",
  "compass": "nav_adventure",
  "trophy": "mode_trophy",
  "shop": "nav_shop",
  "clipboard": "nav_quests",
  "shield": "nav_guild",
  "slot-machine": "mode_slot_machine",
  "wheel": "mode_lucky_wheel",
  "video": "ui_video_ad",
  "hole": "nav_underground",
  "star": "ui_star",
  "star-glow": "ui_star",
  "lock": "ui_lock",
  "success": "ui_check",
  "handshake": "ui_help",
  "help": "ui_help",
  "bulb": "ui_tip",
  "dice": "ui_dice",
  "fast-forward": "ui_speed",
  "boot": "ui_speed",
  "camp": "ui_camp_hp",
  "cosmetic-aura": "cosmetic_element_aura",
  "cosmetic-gold": "cosmetic_gold_glow",
  "cosmetic-crystal": "cosmetic_crystal_shine"
};
for(const [key,name] of Object.entries(artwork)){
  ICON_REGISTRY[key].assetUrl='img/icons/'+name+'.webp';
}

ICON_REGISTRY.bee.assetUrl='img/c_biene.webp';
const GLYPH_RE=/\p{Extended_Pictographic}[\uFE0E\uFE0F]?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F]?)*/gu;
const keyFor=name=>ICON_REGISTRY[name]?name:aliases.get(String(name).replace(/[\uFE0E\uFE0F]/g,''));
function source(name){
 const key=keyFor(name);if(!key)return '';
 const e=ICON_REGISTRY[key];if(e.assetUrl)return e.assetUrl;
 if(!urls.has(key))urls.set(key,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(e.svg));
 return urls.get(key);
}
function GameIcon(name,size){
 const key=keyFor(name);if(!key)return '';
 const e=ICON_REGISTRY[key],n=Math.max(8,Math.min(160,Number(size)||0));
 const style=size?' style="--gi-size:'+n+'px"':'';
 return '<img class="game-icon emo" data-icon="'+key+'" src="'+esc(source(key))+'" alt="'+esc(e.label)+'" draggable="false"'+style+'>';
}
function plain(value){
 return String(value??'').replace(GLYPH_RE,(g)=>{const key=keyFor(g);return key?' '+ICON_REGISTRY[key].label+' ':'';}).replace(/\s{2,}/g,' ').trim();
}
function segments(value){
 const str=String(value??''),parts=[];let last=0;GLYPH_RE.lastIndex=0;
 for(const m of str.matchAll(GLYPH_RE)){
  if(m.index>last)parts.push({text:str.slice(last,m.index)});
  const key=keyFor(m[0]);
  if(key)parts.push({key});else parts.push({text:'?'});
  last=m.index+m[0].length;
 }
 if(last<str.length)parts.push({text:str.slice(last)});
 return parts;
}
function iconNode(key,size){
 const el=document.createElement('img'),entry=ICON_REGISTRY[key];el.className='game-icon emo';el.dataset.icon=key;el.src=source(key);el.alt=entry.label;el.draggable=false;
 if(size)el.style.setProperty('--gi-size',Math.max(8,Math.min(160,Number(size)||16))+'px');
 // An optional replacement asset that is unavailable falls back to original SVG.
 if(entry.assetUrl)el.addEventListener('error',()=>{el.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(entry.svg);},{once:true});
 return el;
}
const isGlyph=s=>{GLYPH_RE.lastIndex=0;return GLYPH_RE.test(s);};
const skip='script,style,canvas,textarea,input,svg';
function renderText(node){
 const p=node.parentElement;if(!p||p.closest(skip)||!isGlyph(node.nodeValue))return;
 if(p.closest('option')){node.nodeValue=plain(node.nodeValue);return;}
 const fr=document.createDocumentFragment();
 for(const part of segments(node.nodeValue)){
  if(part.key)fr.appendChild(iconNode(part.key));else if(part.text)fr.appendChild(document.createTextNode(part.text));
 }
 node.replaceWith(fr);
}
function renderElement(el){
 if(el.matches('script,style,canvas,svg'))return;
 const entry=el.matches('img[data-icon]')&&ICON_REGISTRY[el.dataset.icon];
 if(entry?.assetUrl&&!el._beIconFallback){el._beIconFallback=true;const fallback=()=>{el.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(entry.svg);};el.addEventListener('error',fallback,{once:true});if(el.complete&&!el.naturalWidth)fallback();}
 if(el.hasAttribute('data-game-icon')){
  const key=keyFor(el.dataset.gameIcon);if(key){el.replaceWith(iconNode(key,el.dataset.size));return;}
 }
 for(const a of ['title','aria-label','placeholder','alt']){
  const v=el.getAttribute(a);if(v&&isGlyph(v))el.setAttribute(a,plain(v));
 }
}
function render(root){
 if(!root)return;
 if(root.nodeType===3){renderText(root);return;}
 if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
 if(root.nodeType===1){renderElement(root);if(!root.isConnected||root.matches(skip))return;}
 for(const el of root.querySelectorAll('[data-game-icon],[title],[aria-label],[placeholder],[alt]'))renderElement(el);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];let n;
 while((n=walker.nextNode()))if(isGlyph(n.nodeValue))nodes.push(n);
 for(const node of nodes)renderText(node);
}
function observe(){
 render(document.body);
 const observer=new MutationObserver(records=>{
  for(const record of records){
   if(record.type==='characterData'){renderText(record.target);continue;}
   if(record.type==='attributes'){renderElement(record.target);continue;}
   for(const node of record.addedNodes)if(node.isConnected)render(node);
  }
 });
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder','alt','data-game-icon']});
}
// Frequent HUD counters only replace their icon/text when the value changes.
const previousText=new WeakMap();
function setText(el,value){
 const str=String(value??'');
 const prev=previousText.get(el);
 if(prev?.value===str&&prev.first===el.firstChild&&prev.last===el.lastChild)return;
 const fr=document.createDocumentFragment();
 for(const part of segments(str))fr.appendChild(part.key?iconNode(part.key):document.createTextNode(part.text));
 el.replaceChildren(fr);
 previousText.set(el,{value:str,first:el.firstChild,last:el.lastChild});
}
function imageFor(name,onReady){
 const key=keyFor(name);if(!key)return null;
 if(!images.has(key)){
  const img=new Image(),entry=ICON_REGISTRY[key];images.set(key,img);
  img.onload=()=>{for(const cb of listeners.get(key)||[])cb();listeners.delete(key);};
  img.onerror=()=>{if(entry.assetUrl&&img.src!==entry.svg){img.onerror=null;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(entry.svg);}};
  img.src=source(key);
 }
 const im=images.get(key);
 if(onReady&&!(im.complete&&im.naturalWidth)){
  if(!listeners.has(key))listeners.set(key,new Set());listeners.get(key).add(onReady);
 }
 return im;
}
function draw(ctx,name,x,y,size,onReady){
 const img=imageFor(name,onReady);if(img&&img.complete&&img.naturalWidth){ctx.drawImage(img,x-size/2,y-size/2,size,size);return true;}
 return false;
}
function drawText(ctx,value,x,y,stroke=false){
 const str=String(value??'');
 if(!isGlyph(str)){if(stroke)ctx.strokeText(str,x,y);ctx.fillText(str,x,y);return;}
 const parts=segments(str),size=(parseFloat(ctx.font.match(/(\d+(?:\.\d+)?)px/)?.[1])||14)*1.13;
 const widths=parts.map(p=>p.key?size:ctx.measureText(p.text).width),total=widths.reduce((a,b)=>a+b,0);
 const old=ctx.textAlign,baseline=ctx.textBaseline;
 let pos=x-(old==='center'?total/2:old==='right'||old==='end'?total:0);
 ctx.textAlign='left';
 for(let i=0;i<parts.length;i++){
  const p=parts[i];if(p.key)draw(ctx,p.key,pos+size/2,y+(baseline==='middle'?0:-size*.34),size);
  else{if(stroke)ctx.strokeText(p.text,pos,y);ctx.fillText(p.text,pos,y);}
  pos+=widths[i];
 }
 ctx.textAlign=old;
}
window.ICON_REGISTRY=ICON_REGISTRY;
window.GameIcon=GameIcon;
window.GameIcons=Object.freeze({keyFor,source,plain,render,draw,drawText,segments,setText});
if(document.body)observe();else document.addEventListener('DOMContentLoaded',observe,{once:true});
})();
