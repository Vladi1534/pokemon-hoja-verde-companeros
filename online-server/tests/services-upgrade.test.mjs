import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Battle,Dex} from '@pkmn/sim';
import {world,interact} from '../server/campaign.mjs';
import {captureKeys} from '../server/capture.mjs';
import {walked,createMon,stats,toSet,captureOdds,captureAttempt,catchRoll,items,detail} from '../server/creatures.mjs';
import {newPersonal,validatePortable} from '../server/portable.mjs';
import {LocalGame} from '../browser/local-engine.mjs';
import {natureNames} from '../server/nature-guide.mjs';
import {naturePreview,canTeach,shopStocks,casinoPrizes} from '../server/trainer-services.mjs';
import {encounterSlot} from '../server/encounters.mjs';
import {newBattle,resume,refreshBattle,battleItem,choose,flee} from '../server/battles.mjs';
import {trainerChoice,estimateDamage,scoreMove} from '../server/trainer-ai.mjs';
import {walkable} from '../server/navigation.mjs';
const require=createRequire(import.meta.url),stage=require('../../battle-stage.js'),replay=require('../../battle-presentation.js');
let count=0;function test(name,fn){fn();console.log('PASS '+name);count++;}
const mapByName=name=>Object.values(world.maps).find(m=>!m.aliasOf&&m.native?.name===name);
function game(){const g=new LocalGame(newPersonal('Servicios',1));g.member.money=200000;g.member.progress.delivery=true;return g;}
function near(g,map,n){g.member.position={map:map.id,x:n.x,y:n.y+1,dir:'up',seq:0,seen:Date.now()-1000};return n;}
function visit(g,name,role,index=0){const map=world.maps[name]||mapByName(name),n=map.npcs.filter(n=>n.role===role)[index];assert(n,name+' '+role);return near(g,map,n);}
function battle(species='Snorlax',moves=['tackle','rest'],foe='Gengar',foeMoves=['splash']){return new Battle({formatid:'gen4companerossingles',seed:[1,2,3,4],p1:{name:'Jugador',team:[{species:foe,moves:foeMoves,level:30}]},p2:{name:'Entrenador',team:[{species,moves,level:30},{species:'Pikachu',moves:['thunderbolt'],level:30}]}});}
test('Nidoran male is selectable in all three early routes, retains male identity and distinct sprite ID',()=>{
 for(const id of ['route1','route2','route22']){const map=world.maps[id],total=map.encounters.land_mons.reduce((n,e)=>n+e.weight,0),counts={};for(let roll=0;roll<total;roll++){let call=0;const e=encounterSlot(map,false,()=>call++?0:roll);counts[e.id]=(counts[e.id]||0)+1;}assert(counts[32]>=10,id);assert(counts[29]>=10,id);const mon=createMon(32,4);assert.equal(mon.gender,'M');assert.equal(Dex.species.get(toSet(mon).species).num,32);}
});
test('Legends Z-A: live odds, all 3 checks and the three-bounce animation',()=>{
 const odds=captureOdds(146,150,6,'par','ultraball');
 assert.equal(odds.threshold,64);assert.equal(odds.chance,1-(1-64/65536)**3);
 assert(captureOdds(146,150,6,'slp','ultraball').chance>odds.chance);
 assert(captureOdds(146,150,6,'','ultraball').chance<odds.chance);
 assert.equal(captureOdds(146,150,6,'par','ultraball').chance,captureOdds(146,150,6,'tox','ultraball').chance);
 assert.equal(captureOdds(146,150,6,'frz','ultraball').chance,captureOdds(146,150,6,'slp','ultraball').chance);
 for(const key of captureKeys){
  for(const status of ['','par','slp','brn','psn','tox','frz']){
   let prev=0;
   for(let hp=150;hp>=1;hp--){
    const current=captureOdds(146,150,hp,status,key,{level:50});
    assert(current.chance>=prev&&current.chance<=1,key);prev=current.chance;
   }
  }
 }
 for(const success of [-1,0,1,2]){
  let i=0;
  const a=captureAttempt(146,150,6,'par','ultraball',n=>{assert.equal(n,65536);return i++===success?63:64;});
  assert.equal(i,3);assert.equal(a.shakes,3);assert.equal(a.caught,success>=0);
  const first={id:'wild',revision:1,log:[]},last={...first,revision:2,log:[
   '|ball|ultraball|p2a: Moltres|3|'+(a.caught?'caught':'escaped'),
   '|message|'+(a.caught?'¡Pokémon capturado!':'El Pokémon escapó de la Ball.')
  ]};
  const frames=replay.frames(first,last,line=>line.split('|')[1]==='message'?line.split('|')[2]:null);
  assert.deepEqual(frames.map(f=>f.capture?.phase),['throw','shake','shake','shake',a.caught?'caught':'escaped']);
 }
 assert(catchRoll(146,150,150,'','masterball',()=>assert.fail('Master Ball must not roll')));
 assert.throws(()=>catchRoll(146,150,0,'','ball'));assert.throws(()=>catchRoll(146,150,4,'','cloneball'));
});
test('38 distinct Balls, condition thresholds, shop, field conversions and save compatibility',()=>{
 const bonus=(key,c={},id=146,status='')=>captureOdds(id,150,6,status,key,{level:50,...c}).bonus;
 assert.equal(new Set(captureKeys.map(k=>items[k].name)).size,38);
 assert.equal(captureKeys.filter(k=>Object.values(shopStocks).some(stock=>stock.includes(k))).length,37);
 assert(!Object.values(shopStocks).flat().includes('masterball'));
 assert.deepEqual([0,10,11,20,21,29,30,31,99].map(moves=>bonus('timerball',{moves})),[1,1,2,2,3,3,4,4,4]);
 assert.equal(bonus('quickball'),5);assert.equal(bonus('quickball',{moves:1}),1);
 assert.equal(bonus('dreamball',{},146,'slp'),4);assert.equal(bonus('dreamball',{},146,'par'),1);
 assert.equal(bonus('duskball',{night:true}),3);assert.equal(bonus('duskball',{cave:true}),3);assert.equal(bonus('duskball'),1);
 assert.equal(bonus('repeatball',{caught:true}),3.5);assert.equal(bonus('repeatball'),1);
 assert.equal(bonus('netball',{},129),3.5);assert.equal(bonus('netball',{},10),3.5);assert.equal(bonus('netball'),1);
 assert.equal(bonus('diveball',{water:true}),3.5);assert.equal(bonus('lureball',{fishing:true}),4);
 assert.deepEqual([1,21,29,30].map(level=>bonus('nestball',{level})),[4,2,1.2,1]);
 assert.deepEqual([20,21,40,80].map(allyLevel=>bonus('levelball',{level:20,allyLevel})),[1,2,4,8]);
 assert.equal(bonus('fastball',{},101),4);assert.equal(bonus('fastball'),1);
 assert.equal(bonus('moonball',{},35),4);assert.equal(bonus('moonball',{},36),1);
 assert.equal(bonus('loveball',{allySpecies:25,allyGender:'M',gender:'F'},25),8);
 assert.equal(bonus('loveball',{allySpecies:25,allyGender:'F',gender:'F'},25),1);
 assert.equal(bonus('jetball'),2.75);assert.equal(bonus('jetball',{},25),2);
 assert.equal(bonus('gigatonball'),2.75);
 assert.equal(captureOdds(143,150,6,'','heavyball').delta,30);
 assert.equal(captureOdds(146,150,6,'','heavyball').delta,-20);
 const g=game(),n=visit(g,'fuchsia_shop','shop');g.member.position={...g.member.position,x:n.x+2,y:n.y,dir:'left'};
 for(const key of captureKeys){
  assert(!items[key].passive);assert.equal(items[key].pocket,'balls');
  if(items[key].shelf!=='base')g.dispatch({action:'buy',item:key,npc:n.id,qty:1,requestId:crypto.randomUUID()});
 }
 const loaded=validatePortable(g.portable()).trainer;
 for(const key of captureKeys)if(items[key].shelf!=='base')assert.equal(loaded.bag[key],1,key);
});
test('Guaranteed wild catches preserve Ball and apply Sana, Amigo and Lujo effects',()=>{
 for(const item of ['healball','friendball','luxuryball']){
  const g=game(),s=g.row.state,m=g.member;m.bag[item]=2;
  const b=newBattle(s,{players:[m.id],kind:'coop',encounter:{name:'Pidgey',kind:'wild',team:[[16,15]]}},Date.now());
  const t=b.p2.active[0];t.hp=1;t.setStatus('par');t.moveSlots[0].pp=1;refreshBattle(s,b,Date.now());
  assert.equal(g.state().battle.you.capture[item],1);
  const input={action:'battle_item',battle:s.battle.id,turn:s.battle.turn,item,requestId:crypto.randomUUID()};
  g.dispatch(input);g.dispatch(input);
  const trainer=validatePortable(g.portable()).trainer,caught=trainer.party.at(-1);
  assert.equal(trainer.bag[item],1);assert.equal(caught.captureBall,item);assert.equal(caught.species,16);
  if(item==='healball'){assert.equal(caught.hp,stats(caught).hp);assert.equal(caught.status,'');assert(caught.moves[0].pp>1);}
  if(item==='friendball')assert.equal(caught.friendship,150);
  if(item==='luxuryball'){const old=caught.friendship;trainer.steps=255;walked(trainer,1);assert.equal(caught.friendship,old+2);}
 }
});
test('Moltres bag compares damage and status using real HP and upgrades an old save without taking a turn',()=>{
 const g=game(),s=g.row.state,m=g.member;m.bag.ultraball=9;
 const b=newBattle(s,{players:[m.id],kind:'coop',encounter:{name:'Moltres',kind:'wild',team:[[146,50]],legendary:true}},Date.now());
 const target=b.p2.active[0];target.hp=6;target.setStatus('par');refreshBattle(s,b,Date.now());
 const v=structuredClone(g.state().battle.you);assert.equal(v.captureInfo.hp,6);assert.equal(v.captureInfo.status,'par');
 assert.equal(v.captureInfo.maxhp,target.maxhp);assert.equal(v.capture.ultraball,captureOdds(146,target.maxhp,6,'par','ultraball').chance);
 assert.equal(v.captureInfo.balls.ultraball.noStatus,captureOdds(146,target.maxhp,6,'','ultraball').chance);
 assert.equal(v.captureInfo.rule,'za');assert.equal(Object.keys(v.capture).length,38);
  assert.equal(v.capture.masterball,1);
 const original=s.battle.serialized;delete s.battle.views[m.id].captureInfo;
 const restored=new LocalGame(null,g.snapshot());
 assert.deepEqual(restored.state().battle.you.captureInfo,v.captureInfo);
 assert.equal(restored.row.state.battle.serialized,original);assert.equal(restored.member.bag.ultraball,9);
});
test('Fuchsia shop: bulk purchases honor funds and capacity, and persist exactly once',()=>{
 const g=game(),n=visit(g,'fuchsia_shop','shop');g.member.position={...g.member.position,x:n.x+2,y:n.y,dir:'left'};
 g.member.money=12500;g.member.bag.ultraball=9;
 const order={action:'buy',item:'ultraball',npc:n.id,qty:10,requestId:crypto.randomUUID()};
 g.dispatch(order);g.dispatch(order);
 const restored=new LocalGame(null,g.snapshot());
 assert.equal(restored.member.bag.premierball,1);assert.equal(restored.member.money,500);assert.equal(restored.member.bag.ultraball,19);
 assert.throws(()=>restored.dispatch({...order,qty:1,requestId:crypto.randomUUID()}),/dinero/);
 assert.equal(restored.member.bag.ultraball,19);
 g.member.money=200000;g.member.bag.ultraball=9900;
 const buy=qty=>g.dispatch({...order,qty,requestId:crypto.randomUUID()});
 assert.throws(()=>buy(100),/Cantidad/);buy(99);
 assert.equal(g.member.bag.ultraball,9999);assert.throws(()=>buy(1),/Cantidad/);
});
test('every native Pokémon Center has a reachable nature nurse beside Joy',()=>{
 const centers=Object.values(world.maps).filter(m=>!m.aliasOf&&/PokemonCenter_1F$/.test(m.native?.name));assert.equal(centers.length,19);
 for(const map of centers){const joy=map.npcs.find(n=>n.role==='heal'),n=map.npcs.find(n=>n.role==='nature');assert(n,map.id);assert(Math.abs(n.x-joy.x)+Math.abs(n.y-joy.y)<=2);const state={progress:{}},seen=new Set(),q=[map.arrival];while(q.length){const p=q.shift(),key=p.x+','+p.y;if(seen.has(key))continue;seen.add(key);for(const [dx,dy]of [[0,1],[0,-1],[1,0],[-1,0]]){const x=p.x+dx,y=p.y+dy;if(walkable(map.id,x,y,state)&&!seen.has(x+','+y))q.push({x,y});}}assert([...seen].some(k=>{const [x,y]=k.split(',').map(Number);return Math.abs(x-n.x)+Math.abs(y-n.y)<=3;}),map.id+' nurse unreachable');}
});
test('all 80 service points can be reached and interacted with from their native entrances',()=>{
 let total=0;for(const m of Object.values(world.maps).filter(m=>!m.aliasOf&&m.native)){
  const ns=m.npcs.filter(n=>['nature','service','tutor','casino','shop'].includes(n.role));if(!ns.length)continue;
  const seen=new Set(),q=[m.arrival];while(q.length){const p=q.shift(),k=p.x+','+p.y;if(seen.has(k))continue;seen.add(k);for(const [dx,dy]of [[0,1],[0,-1],[1,0],[-1,0]]){const x=p.x+dx,y=p.y+dy;if(!seen.has(x+','+y)&&walkable(m.id,x,y,{progress:{}}))q.push({x,y});}}
  for(const n of ns){total++;const ok=[[0,1],[0,-1],[1,0],[-1,0]].some(([dx,dy])=>seen.has((n.x+dx)+','+(n.y+dy))||(m.native.behavior[n.y+dy]?.[n.x+dx]===128||m.grid[n.y+dy]?.[n.x+dx]===7)&&seen.has((n.x+2*dx)+','+(n.y+2*dy)))||(n.staticObject&&seen.has(n.x+','+n.y));assert(ok,n.id);}
 }assert.equal(total,80);
});
test('all 25 nature previews match actual stats; changing costs money, preserves the mon, and survives both save paths',()=>{
 const g=game(),n=visit(g,'viridian_center','nature'),m=g.member.party[0],before=structuredClone(m);m.nature='Hardy';m.hp=2;m.status='psn';
 for(const nature of natureNames)assert.deepEqual(naturePreview(m,nature).after,stats({...m,nature}));
 g.dispatch({action:'nature_change',npc:n.id,mon:m.uid,nature:'Adamant'});const changed=g.member.party[0];assert.equal(g.member.money,195000);assert.equal(changed.nature,'Adamant');assert.equal(changed.hp,2);assert.equal(changed.status,'psn');for(const key of ['uid','pid','level','xp','ivs','evs','moves','abilitySlot'])assert.deepEqual(changed[key],before[key]);
 assert.equal(validatePortable(g.portable()).trainer.party[0].nature,'Adamant');assert.equal(new LocalGame(null,g.snapshot()).member.party[0].nature,'Adamant');
 assert.throws(()=>g.dispatch({action:'nature_change',npc:n.id,mon:m.uid,nature:'Adamant'}));assert.equal(g.member.money,195000);
 g.member.money=4999;assert.throws(()=>g.dispatch({action:'nature_change',npc:n.id,mon:m.uid,nature:'Modest'}));assert.equal(g.member.party[0].nature,'Adamant');
});
test('Route 1 sample, bicycle voucher and exchange are functional and cannot be farmed',()=>{
 const g=game(),potion=visit(g,'route1','service'),before=g.member.bag.potion;assert.equal(potion.x,6);assert.equal(potion.y,28);g.dispatch({action:'quest',npc:potion.id});g.dispatch({action:'quest',npc:potion.id});assert.equal(g.member.bag.potion,before+1);
 const owner=visit(g,'CeruleanCity_BikeShop','service');g.dispatch({action:'quest',npc:owner.id});assert(!g.member.progress.bicycle);
 const president=visit(g,'VermilionCity_PokemonFanClub','service');g.dispatch({action:'quest',npc:president.id});assert.equal(g.state().trainer.bag.bike_voucher,1);
 visit(g,'CeruleanCity_BikeShop','service');g.dispatch({action:'quest',npc:owner.id});assert.equal(g.state().trainer.bag.bicycle,1);assert(!g.state().trainer.bag.bike_voucher);assert.throws(()=>g.dispatch({action:'bicycle'}));
 g.member.position={...g.member.position,map:'pallet',x:6,y:8};g.dispatch({action:'bicycle'});assert(g.member.cycling);assert(validatePortable(g.portable()).trainer.cycling);g.dispatch({action:'bicycle'});assert(!g.member.cycling);
});
test('departments enforce their actual stock, sell working evolution stones and reject remote purchases',()=>{
 const g=game(),store=mapByName('CeladonCity_DepartmentStore_4F'),n=visit(g,store.id,'shop');
 for(const key of shopStocks.department_stones)assert(items[key]?.price);
 g.dispatch({action:'buy',npc:n.id,item:'waterstone',qty:1});assert.equal(g.member.bag.waterstone,1);g.member.party.push(createMon(133,20,g.member.id));const eevee=g.member.party.at(-1);g.dispatch({action:'item',item:'waterstone',mon:eevee.uid});assert.equal(g.member.party.at(-1).species,134);
 assert.throws(()=>g.dispatch({action:'buy',npc:n.id,item:'tm15',qty:1}));visit(g,'viridian_shop','shop');assert.throws(()=>g.dispatch({action:'buy',item:'waterstone',qty:1}));
 for(const map of Object.values(world.maps).filter(m=>!m.aliasOf))for(const shop of map.npcs.filter(n=>n.role==='shop')){assert(shopStocks[shop.data.stock],shop.id);for(const key of shopStocks[shop.data.stock])assert(items[key]?.price,shop.id+' '+key);}
});
test('TM choice, Counter tutor, vitamins and drink gifts have persistent, limited effects',()=>{
 const g=game();g.member.party=[createMon(143,30,g.member.id)];const m=g.member.party[0];g.member.bag.tm15=1;const old=m.moves.map(m=>m.id);g.dispatch({action:'teach_move',item:'tm15',mon:m.uid,slot:1});assert.equal(g.member.party[0].moves[1].id,63);assert.equal(g.member.bag.tm15,0);assert.equal(g.member.party[0].moves[0].id,old[0]);
 const tutor=visit(g,'CeladonCity_DepartmentStore_3F','tutor');g.dispatch({action:'teach_move',npc:tutor.id,mon:m.uid,slot:2});assert.equal(g.member.party[0].moves[2].id,68);assert(g.member.rewards[tutor.id]);assert.throws(()=>g.dispatch({action:'teach_move',npc:tutor.id,mon:m.uid,slot:2}));
 g.member.bag.protein=11;for(let i=0;i<10;i++)g.dispatch({action:'item',item:'protein',mon:m.uid});assert.equal(g.member.party[0].evs.atk,100);assert.throws(()=>g.dispatch({action:'item',item:'protein',mon:m.uid}));assert.equal(g.member.bag.protein,1);
 const child=visit(g,'CeladonCity_DepartmentStore_Roof','service');g.member.bag.freshwater=2;g.dispatch({action:'give_drink',npc:child.id,item:'freshwater'});assert.equal(g.member.bag.tm16,1);assert.throws(()=>g.dispatch({action:'give_drink',npc:child.id,item:'freshwater'}));assert.equal(g.member.bag.freshwater,1);
});
test('casino wallet, purchases, prizes and receipts survive reload without duplicating an action',()=>{
 const g=game(),seller=visit(g,'casino','casino');assert.throws(()=>g.dispatch({action:'casino_buy',npc:seller.id,qty:50}));
 const caseNpc=visit(g,'CeladonCity_Restaurant','service');g.dispatch({action:'quest',npc:caseNpc.id});visit(g,'casino','casino');const request={action:'casino_buy',npc:seller.id,qty:500,requestId:'casino-purchase-0001'};g.dispatch(request);g.dispatch(request);assert.equal(g.member.coins,500);assert.equal(g.member.money,190000);
 const clerk=visit(g,'CeladonCity_GameCorner_PrizeRoom','casino');g.dispatch({action:'casino_prize',npc:clerk.id,prize:'abra'});assert.equal(g.member.party.at(-1).species,63);assert.equal(g.member.party.at(-1).level,7);assert.equal(g.member.coins,380);
 const slot=visit(g,'casino','casino',1),r=g.dispatch({action:'casino_spin',npc:slot.id});assert.equal(r.dialog.cost,3);assert.equal(g.member.coins,377+r.dialog.prize);assert.equal(validatePortable(g.portable()).trainer.coins,g.member.coins);assert.equal(new LocalGame(null,g.snapshot()).member.coins,g.member.coins);
});
test('NPC AI avoids immune attacks, selects useful healing and chooses a legal replacement',()=>{
 let b=battle('Snorlax',['tackle','crunch','rest'],'Gengar'),s={battle:{owners:{p1:'human'},encounter:{kind:'trainer'}}};assert.equal(trainerChoice(s,b,b.p2),'move 2');assert(scoreMove(b,b.p2.active[0],b.p1.active[0],b.dex.moves.get('rest'))<0);
 b.p2.active[0].hp=1;assert.equal(trainerChoice(s,b,b.p2),'move 3');
 b=battle('Snorlax',['tackle'],'Gengar');s={battle:{owners:{p1:'human'},encounter:{kind:'trainer'}}};assert.equal(trainerChoice(s,b,b.p2),'switch 2');
 b=battle('Alakazam',['psychic','psycho cut'],'Machamp');assert(estimateDamage(b,b.p2.active[0],b.p1.active[0],b.dex.moves.get('psychic'))>estimateDamage(b,b.p2.active[0],b.p1.active[0],b.dex.moves.get('psychocut')));
 const before=trainerChoice({battle:{encounter:{kind:'wild'}}},b,b.p2);b.p1.choice.actions=[{choice:'switch',pokemon:b.p1.active[0]}];assert.equal(trainerChoice({battle:{encounter:{kind:'wild'}}},b,b.p2),before);
});
test('Yellow Flute cures confusion without consumption and Smoke Ball guarantees wild escape',()=>{
 const m=newPersonal('Objetos',1).trainer;m.party=[createMon(143,30,m.id)];m.bag.yellowflute=1;m.party[0].heldItem='smokeball';const s={members:[m],progress:{}};
 newBattle(s,{players:[m.id],kind:'coop',encounter:{kind:'wild',name:'Prueba',team:[[129,5]]}},Date.now());let b=resume(s);b.p1.active[0].addVolatile('confusion');refreshBattle(s,b,Date.now());
 battleItem(s,m,{battle:s.battle.id,turn:s.battle.turn,item:'yellowflute'},Date.now());assert.equal(m.bag.yellowflute,1);assert(!resume(s).p1.active[0].volatiles.confusion);assert.equal(s.battle.turn,2);
 assert.throws(()=>battleItem(s,m,{battle:s.battle.id,turn:s.battle.turn,item:'yellowflute'},Date.now()),/confuso/);
 flee(s,m,{battle:s.battle.id,turn:s.battle.turn},Date.now(),()=>255);assert.equal(s.battle.result,'escaped');
});
test('team counters, capture replay and low-HP warning follow actual conscious player HP',()=>{
 const m=newPersonal('Captura',1).trainer;m.bag.masterball=1;const s={members:[m],progress:{}};newBattle(s,{players:[m.id],kind:'coop',encounter:{name:'Snorlax',kind:'wild',team:[[143,30]]}},Date.now());const first={...structuredClone(s.battle.common),you:structuredClone(s.battle.views[m.id])};assert.equal(first.sides[1].roster.length,1);assert(!stage.lowHealth(first));
 const low=structuredClone(first);low.you.team[0].hp=1;assert(stage.lowHealth(low));low.you.team[0].hp=0;assert(!stage.lowHealth(low));low.you.team[0].hp=1;low.ended=true;assert(!stage.lowHealth(low));
 battleItem(s,m,{battle:s.battle.id,turn:s.battle.turn,item:'masterball'},Date.now());const last={...s.battle.common,you:s.battle.views[m.id]},frames=replay.frames(first,last,()=>null);assert.equal(s.battle.result,'captured');assert(frames.some(f=>f.capture?.phase==='caught'));assert.equal(m.bag.masterball,0);assert.equal(m.party.at(-1).species,143);
});
console.log(JSON.stringify({passed:count,failed:0}));
