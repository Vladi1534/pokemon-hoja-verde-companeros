/* Raster battle presentation. This consumes simulator/replay facts; it does not choose outcomes. */
var BattleTheatre=(()=>{
 'use strict';
 const data=()=>typeof BATTLE_THEATRE_ART!=='undefined'?BATTLE_THEATRE_ART:null;
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v)),mix=(a,b,t)=>a+(b-a)*t;
 const ramp=(t,a,b)=>clamp((t-a)/(b-a)),sin=Math.sin,cos=Math.cos,PI=Math.PI;
 const hash=i=>{const a=sin(i*87.43+12.82)*43758.51;return a-Math.floor(a);};
 const labels={pokeball:'ball',pokebola:'ball',great:'superball',greatball:'superball',ultra:'ultraball',master:'masterball',safari:'safariball',
  clonball:'cloneball',ballclon:'cloneball',masterbola:'masterball',lujoball:'luxuryball',turnoball:'timerball',mallaball:'netball',buzoball:'diveball',honorball:'premierball'};
 // Original 16px designs share one palette and motif between the bag and all
 // three throw frames. Earlier Balls keep the cartridge's own atlas entries.
 const extraBalls={
  quickball:'167fd9 f8dc46 cross',duskball:'25364f 5ae578 dots',dreamball:'f495bf 853aa7 arc',
  healball:'fc88b8 fff0be cross',fastball:'ec5039 ffd852 bolt',levelball:'efb735 bd3232 chevron',
  lureball:'1688af f16b43 chevron',heavyball:'55637a 8fd8ff dots',loveball:'e8508c ffc3d0 heart',
  friendball:'49bd83 f9d446 dots',moonball:'205072 ffe479 moon',sportball:'e35334 fff1ab arc',
  cherishball:'b2243b ff7968 chevron',beastball:'264cba 59fafa cross',parkball:'ffb831 fff5a3 dots',
  strangeball:'67d3bb e4ffa3 arc',originball:'8c2b55 f2c199 bolt',
  hisuiball:'a44134 e6b056 pin',hisuisuperball:'2c6580 d7b05b pin',hisuiultraball:'31383f dca23b pin',
  featherball:'82bce8 f6faf9 wing',wingball:'3578a7 bce2ef wing',jetball:'133d73 fbc845 wing',
  hisuiheavyball:'787777 d9bea3 bar',leadenball:'505369 a1a0df bar',gigatonball:'313347 e5ab63 bar'
 };
 const patterns={
  cross:['100001','010010','001100','010010','100001'],dots:['001100','001100','000000','110011','110011'],
  arc:['011110','100001','101101','100001','011110'],bolt:['001110','011100','111111','001110','011000'],
  chevron:['110011','110011','011110','001100','001100'],heart:['010010','111111','111111','011110','001100'],
  moon:['011100','111000','111000','111001','011110'],pin:['001100','011110','001100','001100','111111'],
  wing:['000011','100110','111100','011000','110000'],bar:['110011','110011','110011','111111','011110']
 };
 const designs=new Map();
 function customBall(id,step=0){
  const tag=id+':'+step;
  if(designs.has(tag))return designs.get(tag);
  const [top,accent,mark]=extraBalls[id].split(' '),ink='#192235';
  const cv=document.createElement('canvas');cv.width=cv.height=16;
  const p=cv.getContext('2d');
  const rect=(x,y,w,h,color)=>{p.fillStyle=color;p.fillRect(x,y,w,h);};
  const base=['pin','wing','bar'].includes(mark)?'#d9b187':id==='cherishball'?'#d43c51':'#f8f8ed';
  for(let y=0;y<14;y++){
   const dx=[6,4,3,2,2,1,1,1,1,2,2,3,4,6][y],x=dx+1,w=16-2*x;
   const yy=y+1+(y<7?-step:step);
   rect(dx,yy,16-dx*2,1,ink);
   if(y===0||y===13||y===6||y===7)continue;
   rect(x,yy,w,1,y<7?'#'+top:base);
   rect(x+w-2,yy,2,1,'#17263c50');
   if(y>10)rect(x,yy,w,1,'#48577840');
  }
  patterns[mark].forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='1')rect(x+5,y+2-step,1,1,'#'+accent);}));
  rect(3,5-step,2,1,'#ffffffaa');rect(4,4-step,1,1,'#ffffffaa');
  if(step)rect(3,8-step,10,2*step,'#fff4ba');
  rect(6,6+step,4,4,ink);rect(7,7+step,2,2,'#ffffed');
  designs.set(tag,cv);return cv;
 }
 const icons=new Map();
 function ballIcon(key){
  if(!Object.hasOwn(extraBalls,key)&&!ballIds.has(key))return null;
  if(icons.has(key))return icons.get(key);
  if(Object.hasOwn(extraBalls,key))icons.set(key,customBall(key).toDataURL());
  else{
   const r=data()?.regions?.[key],im=preload();
   if(!r||!im?.complete||!im.naturalWidth)return null;
   const cv=document.createElement('canvas');cv.width=r.w;cv.height=r.h;
   cv.getContext('2d').drawImage(im,r.xy[0],r.xy[1],r.w,r.h,0,0,r.w,r.h);
   icons.set(key,cv.toDataURL());
  }
  return icons.get(key);
 }
 const ballIds=new Set('ball superball ultraball masterball safariball netball diveball nestball repeatball timerball luxuryball premierball cloneball'.split(' '));
 for(const id of Object.keys(extraBalls))ballIds.add(id);
 function ballKey(s){const k=labels[norm(s)]||norm(s);return ballIds.has(k)?k:'ball';}
 const recipes=[
  ['vine','vinewhip powerwhip bind wrap latigocepa'],
  ['powderSleep','sleeppowder somnifero spore grasswhistle'],
  ['powderStun','stunspore paralizador cottonspore'],
  ['powderPoison','poisonpowder polvoVeneno powder'],
  ['seed','leechseed worryseed bulletseed seedbomb drenadoras'],
  ['drain','absorb megadrain gigadrain leechlife drainpunch drainingkiss hornleech absorber'],
  ['leaf','razorleaf magicalleaf leafblade leafstorm leafage petaldance petalblizzard foliage'],
  ['sunbeam','solarbeam solarblade hyperbeam'],
  ['ember','ember ascuas firespin flamewheel firefang incinerate'],
  ['flame','flamethrower fireblast overheat eruption heatwave flameburst flareblitz sacredfire lanzallamas'],
  ['bubble','bubble bubblebeam burbuja rayoBurbuja'],
  ['jet','watergun hydropump waterpulse octazooka aquajet scald pistolagua hidroBomba'],
  ['wave','surf waterfall muddywater dive aquatail brine hydrocannon'],
  ['bolt','thunderbolt thunder thundershock dischARGE chargebeam shockwave voltswitch rayo trueno impactrueno'],
  ['zap','thunderwave spark thunderfang thunderpunch nuzzle thunderclap ondaTrueno'],
  ['rock','rockthrow rockslide rockblast stoneedge rocktomb powergem rollout rockwrecker avalancha'],
  ['earth','earthquake magnitude fissure bulldoze earthpower dig mudslap mudshot sandtomb terremoto'],
  ['sand','sandattack sandstorm smokescreen mudsport ataqueArena'],
  ['bone','bonemerang boneclub bonerush shadowbone'],
  ['fang','bite crunch hyperfang superfang icefang poisonfang jawlock mordisco triturar'],
  ['slash','scratch slash cut nightslash furycutter xscissor metalclaw dragonclaw shadowclaw furyswipes crushclaw aerialace arañazo corte'],
  ['kick','doublekick jumpkick highjumpkick rollingkick lowkick megakick stompingtantrum stomp blazekick patadaDoble'],
  ['fist','karatechop machpunch dynamicpunch poweruppunch cometpunch megapunch focuspunch dizzypunch crosschop brickbreak closecombat bulletpunch skyuppercut'],
  ['tackle','tackle quickattack return bodyslam takedown doubleedge extremespeed headbutt pound facade struggle placaje ataqueRapido'],
  ['spike','poisonsting pinmissile twineedle furyattack peck drillpeck hornattack megahorn spikes poisonjab'],
  ['psychic','psychic confusion psybeam psywave extrasensory futuresight psyshock kinesis psystrike confusion'],
  ['hypnosis','hypnosis disable meanlook glare leer foresight miracleeye hipnosis malDeOjo'],
  ['ghost','shadowball nightshade shadowpunch omenouswind ominouswind hex phantomforce bolaSombra'],
  ['poison','toxic smog sludge sludgebomb sludgewave acid acidspray venoshock belch'],
  ['ice','icebeam powderSnow blizzard icywind aurorabeam iciclespear iciclecrash avalanche icepunch rayoHielo'],
  ['wind','gust hurricane twister whirlwind aircutter airslash fly wingattack aerialace razorwind'],
  ['pulse','supersonic screech growl roar howl metalsound uproar hypervoice snarl'],
  ['song','sing disarmingvoice chatter echoedvoice'],
  ['wisp','willowisp'],
  ['daze','confuseray teeterdance swagger flatter'],
  ['venom','toxic poisongas'],
  ['glint','leer scaryface glare'],
  ['guard','protect detect reflect lightscreen safeguard barrier withdraw harden irondefense defendorder'],
  ['restore','recover roost synthesis moonlight morningsun softboiled rest milkdrink healorder healpulse aromatherapy wish refresh'],
  ['focus','swordsdance dragondance focusenergy calmMind nastyplot agility workup doubleteam growth defensecurl bulkup minimize meditate'],
  ['taunt','tailwhip charm swagger flatter taunt attract scaryface faketears tickle wag'],
  ['metal','ironhead gyroball meteormash flashcannon magnetbomb heavyslam steelwing irontail'],
  ['bluefire','dragonbreath dragonrage dragonpulse dracometeor outrage twister dragondarts'],
 ];
 const lookup=new Map();for(const [group,ids] of recipes)for(const i of ids.split(/\s+/))if(!lookup.has(norm(i)))lookup.set(norm(i),group);
 const typed={normal:'tackle',fighting:'fist',lucha:'fist',water:'jet',agua:'jet',fire:'flame',fuego:'flame',grass:'leaf',planta:'leaf',electric:'bolt',electrico:'bolt',ice:'ice',hielo:'ice',psychic:'psychic',psiquico:'psychic',ghost:'ghost',fantasma:'ghost',rock:'rock',roca:'rock',ground:'earth',tierra:'earth',flying:'wind',volador:'wind',bug:'spike',bicho:'spike',steel:'metal',acero:'metal',poison:'poison',veneno:'poison',dragon:'bluefire',dark:'fang',siniestro:'fang',fairy:'psychic',hada:'psychic',scratch:'slash',bite:'fang',wind:'wind',status:'focus',heal:'restore'};
 function recipe(id,type,category,sfx){
  const known=lookup.get(norm(id));if(known)return known;
  const t=norm(type),c=norm(category);
  if(c==='status'||c==='estado')return ['psychic','ghost','psiquico','fantasma'].includes(t)?'hypnosis':'focus';
  return typed[t]||typed[norm(sfx)]||'tackle';
 }
 const fieldKeys=new Set('meadow forest water cave mountain hall town shore gym ice leaguePsychic leaguePoison leagueRock leagueGhost leagueDragon champion'.split(' '));
 function field(terrain,b={}){
  if(fieldKeys.has(terrain)&&/^league|champion/.test(terrain))return terrain;
  const opponents=(b.sides||[]).filter(s=>!s.owner).map(s=>[s.trainer,s.trainerLook,s.trainerPic].join(' ')).join(' ');
  const hint=norm([b.title,b.encounter,b.location||'',b.map||'',opponents].join(' '));
  if(/campeon|champion/.test(hint))return 'champion';
  if(/lorelei/.test(hint))return 'ice';
  if(/agatha/.test(hint))return 'leagueGhost';
  if(/bruno/.test(hint))return 'leagueRock';
  if(/elitefourlance|alto.?mandolance|entrenadorlance|lancelance|alidrag[oó]n|ligalance/.test(hint)||['lance','native_lance'].some(k=>(b.sides||[]).some(s=>s.trainerLook===k)))return 'leagueDragon';
  if(/leader|gym|gimnasio|lider/.test(hint))return 'gym';
  return fieldKeys.has(terrain)?terrain:({sea:'water',ocean:'water',fishing:'water',surf:'water',city:'town',inside:'hall',interior:'hall',safari:'meadow',grass:'meadow',beach:'shore',rock:'mountain'}[norm(terrain)]||'meadow');
 }
 // An event is a list of native atlas objects, never a DOM particle or a CSS painted burst.
 function moveObjects(kind,t,a,b){
  const list=[],D=b.x>=a.x?1:-1,dir=Math.atan2(b.y-a.y,b.x-a.x),tau=2*PI;
  const draw=(id,x,y,f=0,s=1,r=0,alpha=1,flip=false,sy=s)=>{if(alpha>0.015&&s>0&&sy>0)list.push({id,x,y,f,s,r,alpha:clamp(alpha),flip,sy});};
  const window=(at,end,fn)=>{if(t>=at&&t<end)fn((t-at)/(end-at));};
  const impact=(id='impact',at=.44,s=.9)=>window(at,Math.min(1,at+.26),p=>draw(id,b.x,b.y,p,s*(.65+.38*sin(PI*p)),0,1-p*.75,D<0));
  function flight(id,n,lo,hi,{arc=0,s=0.7,spread=0,wave=0,rotate=false,drift=0,flip=false}={}){
   const dur=(hi-lo)*(n===1?1:.62),spacing=n===1?0:(hi-lo-dur)/(n-1);
   for(let i=0;i<n;i++){const from=lo+i*spacing;window(from,from+dur,p=>{
    const rise=sin(p*PI),span=hash(i+4)-.5;
    draw(id,mix(a.x,b.x,p)+span*spread*rise,mix(a.y,b.y,p)-arc*rise+sin(p*PI*3+i)*wave*rise+span*drift,p*(1+.19*i),s*(.76+.23*rise),rotate?D*(p*3.2+i):0,Math.min(1,.2+Math.min(p,1-p)*12),flip&&D<0);
   });}
  }
  function radial(id,c,n,lo,hi,radius,s,{up=0,spin=false}={}){
   window(lo,hi,p=>{for(let i=0;i<n;i++){
    const theta=tau*(i/n)+.28,d=radius*(.12+.88*p),f=(p+.17*i)%1;
    draw(id,c.x+cos(theta)*d,c.y+sin(theta)*d*.67-up*p,f,s*(.7+.3*sin(p*PI)),spin?theta+p*2:0,Math.min(1,p*9,(1-p)*3.4));
   }});
  }
  function falling(id,n,{above=29,s=.8,drift=5}={}){
   for(let i=0;i<n;i++){const at=.05+i*.41/Math.max(1,n-1);window(at,at+.36,p=>draw(id,b.x+(hash(i+10)-.5)*drift*3+D*drift*p,b.y-above+above*p*p,(i*.17+p*.4)%1,s*(.75+.25*p),D*(p+i)*.95,Math.min(1,p*12,(1-p)*6)));}
  }
  switch(kind){
   case 'vine':
    window(.10,.69,p=>{const q=sin(p*PI);draw('vine',b.x-D*(25-11*q),b.y-2*q,Math.min(.99,p*1.06),1.24+.38*q,D*-.17,1,D>0,.92+.48*q);});
    impact('impact',.45,.53);break;
   case 'powderSleep':case 'powderStun':case 'powderPoison':{
    const id=({powderSleep:'sleepDust',powderStun:'stunDust',powderPoison:'poisonDust'})[kind];
    flight(id,16,.02,.85,{arc:19,s:1.5,spread:24,wave:6,drift:11});
    for(let i=0;i<12;i++){const at=.4+hash(i+55)*.18;window(at,.99,p=>draw(id,b.x+(hash(i+12)-.5)*34+sin(p*PI+i)*4,b.y-17+p*28+hash(i+25)*5,(i*.13+p)%1,1.25,0,sin(p*PI)));}
    break;}
   case 'seed':flight('seed',3,.02,.75,{arc:24,s:1,rotate:true});window(.67,.98,p=>draw('seed',b.x,b.y+8,p,1+.24*p));break;
   case 'leaf':flight('leaf',7,.04,.84,{arc:8,s:1.16,spread:22,wave:7,rotate:true});impact('cut',.67,.67);break;
   case 'drain':
    for(let i=0;i<8;i++){const at=.06+i*.038;window(at,at+.60,p=>draw('heal',mix(b.x,a.x,p)+cos(i+p*3)*5,mix(b.y,a.y,p)-sin(PI*p)*(8+i%3*5),(p+i*.14)%1,.75+.3*sin(p*PI),0,sin(PI*p)));}
    radial('heal',a,5,.66,.99,14,.64,{up:5});break;
   case 'sunbeam':
    radial('star',a,7,0,.32,16,.8);
    flight('star',15,.28,.83,{s:1.0,spread:4,wave:1});radial('star',b,7,.68,.99,18,.85);break;
   case 'ember':case 'flame':case 'bluefire':{
    const strong=kind!=='ember',id=kind==='bluefire'?'blueFire':strong?'fire':'ember';
    flight(id,strong?8:4,.04,.82,{arc:strong?2:9,s:strong?1:.73,wave:strong?3:5,drift:strong?6:3});
    window(.55,.97,p=>draw(kind==='bluefire'?'blueFire':'plume',b.x,b.y+5-11*p,p,strong?1.42:.9,0,sin(PI*p)));
    if(strong)for(let i=0;i<3;i++)window(.62+.04*i,.97,p=>draw(id,b.x+(i-1)*8,b.y-p*(12+i*2),(p+.17*i)%1,.53,0,sin(p*PI)));break;}
   case 'bubble':
    flight('bubble',8,.01,.81,{s:1.13,arc:6,spread:16,wave:7});
    for(let i=0;i<4;i++){const f=.49+i*.075;window(f,f+.25,p=>draw('pop',b.x+(hash(i+20)-.5)*22,b.y-9+i*4,p,.95));}break;
   case 'jet':case 'wave':
    if(kind==='jet')flight('bubble',14,.02,.83,{s:.8,spread:5,wave:1.5});
    else for(let i=0;i<7;i++){const f=.01+i*.035;window(f,f+.59,p=>draw('water',mix(a.x,b.x,p)+(i-3)*3,mix(a.y,b.y,p)+9-sin(PI*p)*12,(p+i*.11)%1,.86+.30*sin(PI*p),0,Math.min(1,p*8,(1-p)*5),D<0));}
    for(let i=0;i<4;i++)window(.46+.08*i,.97,p=>draw('water',b.x+(i-1.5)*6,b.y+8-8*p,p,kind==='wave'?1.34:.88,0,sin(p*PI)));
    break;
   case 'bolt':case 'zap':{
    const strong=kind==='bolt';
    if(strong)for(let i=0;i<3;i++)window(.06+i*.065,.49+i*.045,p=>draw('bolt',b.x+(i%2?1:-1)*2,b.y-35+i*12,p,1,0,Math.min(1,p*12,(1-p)*4)));
    else flight('shock',3,.04,.55,{s:.7,wave:5});
    for(let i=0;i<3;i++){const at=.32+i*.12;window(at,at+.32,p=>draw('shock',b.x+(i%2?4:-4),b.y-1,p,1.24,0,sin(PI*p),!!(i%2)));}
    break;}
   case 'rock':falling('rock',5,{above:36,s:1,drift:7});radial('grit',b,7,.59,.95,22,.63,{spin:true});break;
   case 'earth':
    for(let i=0;i<7;i++){const f=.05+.064*i;window(f,f+.43,p=>draw('rock',mix(a.x,b.x,i/6),mix(a.y,b.y,i/6)+14-sin(p*PI)*(13+i%2*4),(.13*i+.5*p)%1,.75,0,sin(p*PI)));}
    radial('grit',b,6,.61,.97,18,.59,{spin:true});break;
   case 'sand':flight('dust',10,.03,.84,{arc:5,s:.73,spread:27,wave:5,drift:8});break;
   case 'bone':flight('bone',1,.05,.72,{arc:9,s:1.12,rotate:true});impact('impact',.61,.67);break;
   case 'fang':window(.20,.77,p=>draw('fang',b.x,b.y,p,1.42,0,Math.min(1,(1-p)*5),D<0));impact('impact',.52,.60);break;
   case 'slash':window(.23,.83,p=>draw('claws',b.x-D*(7-13*p),b.y-4+7*p,p,1.33,0,Math.min(1,(1-p)*6),D<0));break;
   case 'fist':case 'kick':
    window(.20,.61,p=>draw(kind==='fist'?'punch':'foot',b.x-D*(18-16*p),b.y+6-7*p,.05,1,0,Math.min(1,p*9,(1-p)*7),D<0));
    impact('impact',.47,.92);break;
   case 'tackle':
    for(let i=0;i<3;i++)window(.03+.047*i,.37+.038*i,p=>draw('dust',a.x-D*(5+9*p+i*2),a.y+11-i*2,p,.58,0,sin(PI*p)));
    impact('impact',.42,.83);break;
   case 'spike':
    for(let i=0;i<3;i++)window(.05+i*.1,.5+i*.1,p=>draw('needle',mix(a.x,b.x,p),mix(a.y,b.y,p)-3+i*3,0,.82,dir+PI/2,Math.min(1,p*8,(1-p)*8)));
    impact('impact',.60,.50);break;
   case 'psychic':case 'hypnosis':
    if(kind==='hypnosis')window(.01,.46,p=>draw('eye',a.x,a.y-10,p,.94,0,sin(PI*p)));
    for(let i=0;i<(kind==='psychic'?5:3);i++){const f=.08+i*.075;window(f,f+.54,p=>draw('psiRing',mix(a.x,b.x,p),mix(a.y,b.y,p),p,1.1+1.8*p,dir,Math.min(1,p*8,(1-p)*5),false,1+2.0*p));}
    window(.56,.98,p=>draw('psiRing',b.x,b.y,p,1.7+2.2*p,0,sin(p*PI),false,.95+1.45*p));break;
   case 'ghost':
    window(.03,.32,p=>draw('shadow',a.x,a.y,p,.26+.62*p,-p,.9));
    flight('shadow',1,.27,.70,{s:1.1,arc:2,rotate:true});radial('ghost',b,4,.63,.98,17,.57,{up:8});break;
   case 'poison':flight('poison',5,.03,.81,{s:1.04,arc:9,spread:15,wave:3});radial('poison',b,5,.53,.98,17,.67,{up:8});break;
   case 'ice':flight('ice',8,.05,.76,{s:.92,spread:7,wave:2,rotate:true});radial('shards',b,8,.49,.96,21,1,{spin:true});break;
   case 'wind':flight('slashWind',3,.03,.70,{s:1.1,wave:7,flip:true});window(.49,.96,p=>draw('wind',b.x,b.y+7-12*p,p,1+.35*p,0,sin(p*PI)));break;
   case 'pulse':
    for(let i=0;i<5;i++)window(.055+i*.083,.55+i*.083,p=>{
     const s=.4+1.26*p;draw('ring',mix(a.x,b.x,p),mix(a.y,b.y,p),p,.58*s,dir,sin(PI*p),false,s);
    });break;
   case 'wisp':
    for(let i=0;i<4;i++)window(i*.07,.73+i*.07,p=>{
     const r=sin(p*PI)*14;draw('blueFire',mix(a.x,b.x,p)+r*cos(p*tau+i*1.57),mix(a.y,b.y,p)+r*sin(p*tau+i*1.57),p,.54,0,sin(PI*p));
    });break;
   case 'daze':flight('star',6,.03,.88,{s:1.13,arc:3,wave:11,rotate:true});break;
   case 'venom':flight('poisonDust',14,.06,.87,{s:1.6,arc:12,spread:18,wave:7,drift:9});break;
   case 'glint':
    window(.04,.52,p=>draw('glare',a.x,a.y-5,p,1.3,0,sin(p*PI)));
    flight('star',3,.24,.84,{s:.78,arc:1,spread:4});break;
   case 'song':flight('note',5,.02,.91,{s:1,arc:7,wave:7,spread:12});break;
   case 'guard':window(.07,.94,p=>draw('protect',a.x,a.y,p,.65+.16*sin(PI*p),0,.72*sin(p*PI)));break;
   case 'restore':radial('heal',a,7,.03,.89,18,.9,{up:12});window(.55,.95,p=>draw('star',a.x+4,a.y-5,p,.86,0,sin(p*PI)));break;
   case 'focus':for(let i=0;i<6;i++){const f=.045+i*.055;window(f,f+.55,p=>draw('star',a.x+(hash(i+3)-.5)*28,a.y+11-27*p,(p+i*.21)%1,.82,0,sin(p*PI)));}break;
   case 'taunt':for(let i=0;i<3;i++)window(.11+i*.13,.5+i*.14,p=>draw('ring',a.x+D*(12+9*p),a.y-3+i*2,p,.8+.4*p,0,sin(PI*p)));break;
   case 'metal':flight('steel',3,.03,.70,{s:1.14,arc:8,rotate:true});radial('shards',b,5,.58,.92,15,.82,{spin:true});break;
  }
  return list;
 }
 // Secondary effects have their own target. The attacker can be on another
 // lane, or absent altogether for poison, burn damage and lost turns.
 function reactionObjects(kind,t,b){
  const items=[],fade=sin(t*PI),x=b.x,y=b.y;
  const add=(id,x,y,s,f=t,alpha=fade,r=0,flip=false)=>{
   if(alpha>.01)items.push({id,x,y,f:f%1,s,sy:s,alpha:clamp(alpha),r,flip});
  };
  function stream(count,fn){
   for(let i=0;i<count;i++){
    const p=(t-i*.37/count)/.63;
    if(p>=0&&p<1)fn(i,p,sin(p*PI));
   }
  }
  switch(kind){
   case 'tox':case 'psn':
    stream(kind==='tox'?9:6,(i,p,v)=>add(p<.78?'poison':'poisonDust',x+sin(i*4+p*3)*12,y+9-30*p,.52+.34*v,p,v));break;
   case 'brn':
    stream(6,(i,p,v)=>add(i%2?'ember':'plume',x+(i%3-1)*9+sin(p*6)*3,y+12-p*26,.4+.4*v,p,v,0,i%2!==0));break;
   case 'par':
    for(let i=0;i<3;i++)add('shock',x+cos(i*2.09+t*2)*9,y+sin(i*2.09+t*2)*10,.8,t*1.7,fade,i*2.09,i===1);
    break;
   case 'frz':
    for(let i=0;i<5;i++){
     const p=ramp(t,i*.075,i*.075+.25);
     add('ice',x+(i-2)*6,y+11-Math.sin(i*2)*5*p,.75+.47*p,p*.85,p*clamp((1-t)*5));
    }
    add('star',x-6,y-9,.85,t);break;
   case 'slp':
    stream(5,(i,p,v)=>add('sleepDust',x+cos(i+p*2)*12,y+1-p*17,.85,p,v));break;
   case 'confusion':
    for(let i=0;i<4;i++){
     const z=i*PI/2+t*PI*2.2;
     add('star',x+cos(z)*16,Math.max(9,y-16)+sin(z)*4,.62+sin(z)*.17,t*1.8+i*.23,fade,z);
    }break;
   case 'heal':case 'cure':
    stream(8,(i,p,v)=>add(i%2?'heal':'star',x+sin(i*2.41+p)*15,y+12-p*29,.55+.35*v,p,v));break;
   case 'up':case 'down':
    stream(6,(i,p,v)=>add('star',x+sin(i*2.28)*15,y+(kind==='up'?-1:1)*(p-.5)*31,.38+.24*v,p,v));break;
   case 'flinch':add('impact',x-4,y-10,.67,t);break;
   case 'shield':add('protect',x,y,.68+.12*fade,t,fade*.8);break;
  }
  return items;
 }
 const tone={psn:'#bc63ec',tox:'#9533c4',par:'#ffe044',slp:'#8da9f8',frz:'#81ebff',brn:'#ff702f',
  heal:'#81ffae',cure:'#adfff3',up:'#ff8651',down:'#53c9ff',confusion:'#ecae45',shield:'#b5ecff'};
 function reactionLayer(ctx,kind,t,b,mask){
  const strength=sin(PI*t);
  ctx.save();
  if(mask&&tone[kind]){
   const {canvas,x,y,w,h}=mask;

   ctx.globalAlpha=.39*strength;ctx.drawImage(canvas,x,y);
   if(kind==='up'||kind==='down'){
    const v=kind==='up'?-1:1;
    ctx.globalAlpha=.72*strength;
    for(let i=0;i<h;i+=10){
     const row=(i+Math.round(30*(v===1?t:1-t)))%h;
     const rows=Math.min(3,h-row);
     ctx.drawImage(canvas,0,row,w,rows,x,y+row,w,rows);
    }
   }
  }
  ctx.globalAlpha=strength;
  const pixel=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);};
  if(kind==='slp'){
   for(let i=0;i<3;i++){
    const p=clamp((t-i*.18)/.64),s=i===2?2:1,x=b.x+6+10*p+sin(p*5)*3,y=Math.max(1,b.y-4-23*p);
    const z=(dx,dy,col)=>{for(let n=0;n<5;n++)pixel(x+dx+(4-n)*s,y+dy+n*s,s,s,col);
     for(const r of [0,4])pixel(x+dx,y+dy+r*s,5*s,s,col);};
    ctx.globalAlpha=sin(PI*p);z(1,1,'#25204a');z(0,0,'#ffffff');
   }
  }else if(kind==='up'||kind==='down'){
   const v=kind==='up'?-1:1;
   for(let i=-1;i<=1;i++){
    const y=b.y+v*((t-.5)*31-(i===0?5:0));
    for(let j=-4;j<=4;j++){
     const dy=y-v*Math.abs(j),x=b.x+12*i+j;
     pixel(x,dy-1,1,5,v===1?'#27428a':'#ae362c');
     pixel(x,dy,1,3,v===1?'#82edff':'#ffd965');pixel(x,dy,1,1,'#fffde1');
    }
   }
  }
  ctx.restore();
 }
 function castObjects(kind,t,a,b){
  const sprite=({ember:'ember',flame:'fire',bluefire:'blueFire',ice:'ice',bubble:'bubble',jet:'splash',bolt:'shock',zap:'shock',psychic:'psiRing',ghost:'ghost',sunbeam:'star',leaf:'leaf',poison:'poison'})[kind];
  if(!sprite||t>.28)return [];
  const p=t/.28,d=Math.sign(b.x-a.x)||1,list=[];
  for(let i=0;i<4;i++){
   const angle=PI*.5*i+p*1.8,r=13*(1-p);
   const s=(.25+.24*p)*(sprite==='ice'||sprite==='bubble'||sprite==='leaf'?1.4:1);
   list.push({id:sprite,x:a.x+9*d+cos(angle)*r,y:a.y-3+sin(angle)*r,f:(i*.25+p)%1,s,sy:s,alpha:sin(PI*p)*.91,r:angle,flip:false});
  }
  return list;
 }

 function captureObjects(c,t,origin,target,ground){
  const key=ballKey(c.key),list=[];let opacity=1,size=1,shine=1;
  const obj=(id,x,y,f,s=1,r=0,alpha=1)=>list.push({id,x,y,f,s,r,alpha:clamp(alpha),flip:false,sy:s});
  const ball=(p,f,rot=0)=>obj(key,p.x,p.y,f/3+.006,1.06,rot);
  const ring=(p,f)=>{if(f<0||f>=1)return;obj(key==='masterball'||key==='cloneball'?'psiRing':'ring',p.x,p.y,f,1.1+1.25*f,0,sin(PI*f));};
  const middle={x:target.x,y:target.y},floor={x:target.x,y:ground},dir=origin.x<target.x?1:-1;
  if(c.phase==='sendout'){
   if(t<.36){const p=t/.36;size=.16;opacity=0;ball({x:mix(origin.x,middle.x,p),y:mix(origin.y,middle.y,p)-sin(PI*p)*14},0,dir*PI*2*p);}
   else{const p=ramp(t,.36,.73);size=.13+.87*p;opacity=p;shine=1+.65*sin(p*PI);
    if(t<.62)ball(middle,t<.42?1:2);
    if(t<.85){const f=ramp(t,.36,.85);ring(middle,f);for(let i=0;i<6;i++){const th=2*PI*i/6;obj('star',middle.x+cos(th)*(5+12*f),middle.y+sin(th)*(4+9*f),f,.55,0,sin(f*PI));}}
   }
  }else if(c.phase==='throw'){
   if(t<.49){const p=t/.49;ball({x:mix(origin.x,middle.x,p),y:mix(origin.y,middle.y,p)-sin(PI*p)*Math.min(32,Math.max(13,Math.abs(origin.x-middle.x)*.26))},0,dir*PI*2*p);}
   else if(t<.72){const p=(t-.49)/.23;ball(middle,p<.25?1:2);ring(middle,p);size=1-.85*ramp(p,.07,.85);shine=1+.82*sin(PI*p);opacity=1-ramp(p,.22,.9);}
   else{const p=(t-.72)/.28;size=.15;opacity=0;ball({x:floor.x,y:mix(middle.y,floor.y,p)-Math.abs(sin(p*PI*2))*(1-p)*3},p<.12?1:0);}
  }else if(c.phase==='shake'){
   size=.15;opacity=0;const tilt=sin(t*PI*2)*sin(t*PI)*.58;ball({x:floor.x+tilt*2.2,y:floor.y-Math.abs(tilt)*1.6},0,tilt);
  }else if(c.phase==='escaped'||c.phase==='copied'){
   const p=ramp(t,.13,.72);opacity=p;size=.17+.83*p;shine=1+.65*sin(PI*p);
   if(t<.71)ball(floor,t<.1?1:2);
   if(t>=.13&&t<.78){const f=(t-.13)/.65;ring(middle,f);for(let i=0;i<5;i++){const th=(.65+i*.42)*PI;obj(c.phase==='copied'?'heal':'star',middle.x+cos(th)*(7+14*f),middle.y+sin(th)*(5+13*f),f,.52,0,sin(f*PI));}}
  }else{
   size=.15;opacity=0;ball(floor,0);
   for(let i=0;i<3;i++){const p=ramp(t,.10+i*.07,.80+i*.045);if(p<=0||p>=1)continue;obj('star',floor.x+(i-1)*(4+13*p),floor.y-5-sin(p*PI*.72)*(i===1?16:11),p,.78,0,sin(p*PI));}
  }
  return {objects:list,opacity,size,shine};
 }
 const active=new WeakMap();let atlasImage=null;
 function preload(){
  if(!atlasImage&&data()&&typeof Image!=='undefined'){atlasImage=new Image();atlasImage.src=data().atlas;}
  return atlasImage;
 }
 function stop(el){const handle=active.get(el);if(handle){handle.cancel();active.delete(el);}}
 function scene(el,terrain,battle){
  if(!el||!data())return false;
  stop(el);delete el.dataset.theatreMove;delete el.dataset.theatreCapture;
  const key=field(terrain,battle),a=data().fields[key],bases=data().bases[a.base];
  el.dataset.theatreTerrain=key;
  const bg=el.querySelector('.battle-scenery');
  if(bg)bg.style.backgroundImage='url("'+a.bg+'")';
  for(const side of ['ally','enemy'])for(const pad of el.querySelectorAll('.coop-fighter.'+side+' .battle-platform'))pad.style.backgroundImage='url("'+bases[side==='ally'?'near':'far']+'")';
  preload();return true;
 }
 function drawObjects(ctx,objects,im){
  if(!im?.complete||!im.naturalWidth||!ctx)return;
  const regions=data().regions;
  for(const q of objects){
   if(q.alpha<=.015)continue;
   if(Object.hasOwn(extraBalls,q.id)){
    const cv=customBall(q.id,Math.min(2,Math.floor(3*q.f))),size=Math.round(16*q.s);
    ctx.save();ctx.globalAlpha=q.alpha;ctx.translate(Math.round(q.x),Math.round(q.y));
    ctx.rotate(q.r||0);ctx.drawImage(cv,-Math.round(size/2),-Math.round(size/2),size,size);ctx.restore();continue;
   }
   const r=regions[q.id];if(!r)continue;
   const i=Math.floor(Math.min(.99999,Math.max(0,q.f%1))*(r.xy.length/2))*2;
   const w=Math.max(1,Math.round(r.w*q.s)),h=Math.max(1,Math.round(r.h*q.sy));
   ctx.save();ctx.globalAlpha=q.alpha;ctx.translate(Math.round(q.x),Math.round(q.y));if(q.r)ctx.rotate(q.r);if(q.flip)ctx.scale(-1,1);
   ctx.drawImage(im,r.xy[i],r.xy[i+1],r.w,r.h,-Math.round(w/2),-Math.round(h/2),w,h);ctx.restore();
  }
 }
 const melee=new Set(['tackle','fist','kick','slash','fang','spike','vine','metal']);
 const selfPose=new Set(['focus','restore','guard','taunt','song']);
 function frame(step,el){
  if(!el||!data()||(!step.cue&&!step.capture&&!step.moveId&&!step.actor))return false;
  stop(el);const arena=el.querySelector('.coop-arena');if(!arena)return false;
  const rect=arena.getBoundingClientRect();if(!rect.width||!rect.height)return false;
  const canvas=arena.ownerDocument.createElement('canvas');canvas.className='battle-theatre-layer';canvas.setAttribute('aria-hidden','true');
  canvas.width=256;canvas.height=Math.max(16,Math.round(256*rect.height/rect.width));arena.append(canvas);
  const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();return false;}ctx.imageSmoothingEnabled=false;
  const screen=(node,fighter=null)=>{
   if(!node)return null;const r=node.getBoundingClientRect();let px=.50,py=.54;
   if(fighter&&typeof BATTLE_SPRITES!=='undefined'){
    const id=step.view?.sides?.find(s=>s.id===fighter.dataset.side)?.active?.[0]?.id;
    const bounds=BATTLE_SPRITES.bounds?.[fighter.classList.contains('ally')?'back':'front']?.[id];
    if(bounds&&node.naturalWidth){px=(bounds[0]+bounds[2])/(2*node.naturalWidth);py=(bounds[1]+bounds[3])/(2*(node.naturalHeight||node.naturalWidth));}
   }
   return {x:(r.left+r.width*px-rect.left)*canvas.width/rect.width,y:(r.top+r.height*py-rect.top)*canvas.height/rect.height};
  };
  const fighter=s=>/^p[1-4]$/.test(s||'')?el.querySelector('.coop-fighter[data-side="'+s+'"]'):null;
  const c=step.capture,cue=step.cue,actor=fighter(step.actor),kind=cue?cue.kind:step.charging?'focus':recipe(step.moveId,step.moveType,step.moveCategory,step.sfx);
  const opposite=actor?el.querySelector('.coop-fighter.'+(actor.classList.contains('ally')?'enemy':'ally')):null;
  const target=cue?fighter(cue.side):fighter(c?c.side:step.target)||(!selfPose.has(kind)&&!c?opposite:null)||actor;
  const src=actor?.querySelector('.battle-sprite'),dst=target?.querySelector('.battle-sprite');
  if(!dst&&(c||cue)){canvas.remove();return false;}
  const a=screen(src,actor)||{x:canvas.width*.20,y:canvas.height*.70},b=screen(dst,target)||{x:canvas.width*.76,y:canvas.height*.3};
  let mask=null;
  if(cue&&tone[kind]&&dst?.complete&&dst.naturalWidth){
   const r=dst.getBoundingClientRect(),s=canvas.width/rect.width;
   const w=Math.max(1,Math.round(r.width*s)),h=Math.max(1,Math.round(r.height*s));
   const tile=arena.ownerDocument.createElement('canvas');tile.width=w;tile.height=h;
   const layer=tile.getContext('2d');
   if(layer){
    layer.imageSmoothingEnabled=false;layer.drawImage(dst,0,0,w,h);
    layer.globalCompositeOperation='source-in';layer.fillStyle=tone[kind];layer.fillRect(0,0,w,h);
    mask={canvas:tile,w,h,x:Math.round((r.left-rect.left)*s),y:Math.round((r.top-rect.top)*s)};
   }
  }
  const platform=screen(target?.querySelector('.battle-platform'));
  const ground=clamp((platform?.y??b.y+10)-5,10,canvas.height-5);
  const ori=c?.phase==='sendout'?{x:canvas.width*(b.x>128?.98:.02),y:canvas.height*(b.x>128?.12:.79)}:{x:canvas.width*(b.x>128?.16:.84),y:canvas.height*.82};
  const im=preload(),reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||false;
  const outcome=norm(step.outcome)||((step.missed||step.miss)?'miss':'');
  const evaded=outcome==='miss'||outcome==='evaded',noHit=evaded||outcome==='immune'||outcome==='blocked'||step.hit===false;
  const bfx=evaded?{x:b.x+(b.x>=a.x?1:-1)*15,y:b.y-15}:b;
  if(c)el.dataset.theatreCapture=c.phase;else el.dataset.theatreMove=kind;
  let running=true,id=0;const changed=new Set();
  function style(node,key,value){if(node){changed.add(node);node.style[key]=value;}}
  function reset(){for(const node of changed)for(const p of ['translate','scale','opacity','filter'])node.style.removeProperty(p);}
  function paint(t,still=false){
   ctx.clearRect(0,0,canvas.width,canvas.height);
   if(c){
    const state=captureObjects(c,t,ori,b,ground);
    style(dst,'opacity',String(state.opacity));style(dst,'scale',String(still?1:state.size));
    if(!still&&state.shine>1.04)style(dst,'filter','brightness('+state.shine.toFixed(2)+')');
    else if(dst)dst.style.removeProperty('filter');
    drawObjects(ctx,state.objects,im);return;
   }
   if(cue){
    reactionLayer(ctx,kind,t,b,mask);
    drawObjects(ctx,reactionObjects(kind,t,b),im);
    return;
   }
   drawObjects(ctx,castObjects(kind,t,a,bfx),im);
   const objects=moveObjects(kind,t,a,bfx);
   // A missed strike never lands. Let the trail travel wide without a contact burst.
   drawObjects(ctx,noHit?objects.filter(o=>o.id!=='impact'&&(!melee.has(kind)||o.id==='dust')):objects,im);
   if(still)return;
   const d=Math.sign(b.x-a.x)||1;
   if(src){
    const strike=melee.has(kind)&&!['vine','spike'].includes(kind)&&dst&&src!==dst;
    const evade=kind==='taunt',unit=rect.width/canvas.width;
    if(strike){
     const lunge=t<.23?-.075*sin(PI*t/.23):t<.43?ramp(t,.23,.43)**2:(1-ramp(t,.43,.79))**2;
     const span=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));
     const reach=clamp(1-29/span,0,evaded?.38:.68)*lunge;
     const arc=sin(PI*ramp(t,.21,.76))*(kind==='kick'?12:4);
     style(src,'translate',Math.round((b.x-a.x)*reach*unit)+'px calc(var(--sprite-pad,0%) + '+Math.round(((b.y-a.y)*reach-arc)*unit)+'px)');
    }else{
     const launch=evade?sin(t*PI*5)*7*sin(t*PI):selfPose.has(kind)?sin(t*PI*2)*2:3.7*sin(ramp(t,0,.53)*PI);
     style(src,'translate',(d*launch).toFixed(2)+'% var(--sprite-pad,0%)');
    }
   }
   if(dst&&dst!==src){
    if(evaded){const p=sin(PI*ramp(t,.23,.72));style(dst,'translate',(-d*p*7).toFixed(2)+'% calc(var(--sprite-pad,0%) + '+(-p*4).toFixed(2)+'%)');}
    else if(!noHit&&norm(step.moveCategory)!=='status'&&!selfPose.has(kind)&&!['powderSleep','powderStun','powderPoison','hypnosis','sand','seed','drain'].includes(kind)){
     const hitAt=(melee.has(kind)||kind==='bolt') ? .43 : .57,p=ramp(t,hitAt,hitAt+.34);
     const recoil=sin(p*PI*3)*(1-p)*8;
     style(dst,'filter','brightness('+(1+.52*sin(PI*ramp(p,0,.52))).toFixed(2)+') drop-shadow(0 5px 0 #345d4630)');
     style(dst,'translate',(d*recoil).toFixed(2)+'% var(--sprite-pad,0%)');
    }
   }
  }
  const handle={cancel(){running=false;if(id&&globalThis.cancelAnimationFrame)cancelAnimationFrame(id);if(im)im.removeEventListener?.('load',ready);reset();canvas.remove();}};
  active.set(el,handle);
  const duration=Math.max(1,Number(step.delay)||700),now=()=>globalThis.performance?.now?.()??Date.now(),start=now();
  function tick(time){if(!running)return;if(!canvas.isConnected){handle.cancel();return;}
   const t=clamp((time-start)/Math.max(1,duration-15));paint(t);
   if(t<1)id=requestAnimationFrame(tick);
   else if(!c){reset();ctx.clearRect(0,0,canvas.width,canvas.height);}
  }
  function ready(){if(!running||!canvas.isConnected)return;if(reduced||typeof requestAnimationFrame!=='function')paint(c?(c.phase==='throw'?.84:c.phase==='shake'?.15:c.phase==='caught'?.5:.84):.54,true);}
  if(reduced||typeof requestAnimationFrame!=='function'){ready();if(im&&!im.complete)im.addEventListener?.('load',ready,{once:true});}
  else{paint(0);id=requestAnimationFrame(tick);}
  return true;
 }
 // Other team members in simultaneous doubles entrances retain the standard release pose.
 function sendOut(el,side,key='ball',delay=640,view=null){
  if(!el||!/^p[1-4]$/.test(side))return false;
  key=view?.sides?.find(s=>s.id===side)?.active?.[0]?.captureBall||key;
  return frame({capture:{side,key,phase:'sendout'},view,delay},el);
 }
 return {ballIcon,scene,frame,sendOut,stop,field,recipe,ballKey,moveObjects,captureObjects,reactionObjects,castObjects};
})();
if(typeof module==='object'&&module.exports)module.exports=BattleTheatre;
