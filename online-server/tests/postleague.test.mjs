import assert from 'node:assert/strict';
import {LocalGame,newPersonal} from '../browser/local-engine.mjs';
import {world,campaignFor,encounter,gate,objective} from '../server/campaign.mjs';
import {createMon,move,stats,heal,items} from '../server/creatures.mjs';
import {newBattle,refreshBattle,resume} from '../server/battles.mjs';
import {battleFor,pureAction} from '../server/service.mjs';
import {roamerSpecies,prepareRoamer,roamingEncounter} from '../server/roamer.mjs';
const find=id=>{for(const map of Object.values(world.maps).filter(m=>!m.aliasOf)){const n=map.npcs.find(n=>n.id===id);if(n)return {map,n};}throw Error(id);};
function near(g,id){const {map,n}=find(id);g.member.position={...g.member.position,map:map.id,x:n.x,y:n.y+1,dir:'up'};return n;}
function quest(g,id,extra={}){near(g,id);return g.dispatch({action:'quest',npc:id,...extra});}
function battle(g,id,result='victory'){
 near(g,id);const v=g.dispatch({action:'propose',kind:'coop',npc:id});assert(v.battle&&!v.battle.ended,id);
 const state=g.row.state;state.battle=battleFor(state,g.member);const b=resume(state);
 if(result==='captured')state.battle.result=result;
 if(result==='escaped')state.battle.result=result;
 b.win(result==='escaped'?b.p2:b.p1);refreshBattle(state,b,Date.now());g.state();return state.battle;
}
const g=new LocalGame(newPersonal('Campeona',1));
Object.assign(g.member.progress,{champion:true,delivery:true,league_clears:1});for(let i=1;i<=8;i++)g.member.progress['badge'+i]=true;
g.member.party=[createMon(151,85,g.member.id,{moves:[15,57,70,127].map(id=>({id,pp:move(id).pp}))})];
const hall=Object.values(world.maps).find(m=>!m.aliasOf&&m.native?.name==='PokemonLeague_HallOfFame');
g.member.position={...g.member.position,map:hall.id,x:5,y:7};g.member.party[0].hp=1;g.member.party[0].status='brn';
const before=g.portable(),money=g.member.money;let state=g.state();assert(state.trainer.hall.available&&state.trainer.hall.pending);
state=g.dispatch({action:'hall_return'});assert.equal(g.member.position.map,'pallet');assert.equal(g.member.progress.hall_completed,1);assert.equal(g.member.hallOfFame.length,1);assert.equal(g.member.party[0].hp,stats(g.member.party[0]).hp);assert.equal(g.member.party[0].status,'');assert.equal(g.member.money,money);assert.equal(g.member.party[0].uid,before.trainer.party[0].uid);
assert.throws(()=>g.dispatch({action:'hall_return'}),/campeón/);assert.equal(new LocalGame(g.portable()).member.hallOfFame.length,1);
const recovered=new LocalGame(before);recovered.member.position={...recovered.member.position,x:5,y:12};recovered.dispatch({action:'sync',seq:1,steps:['down']});assert.equal(recovered.member.position.map,'pallet');assert.equal(recovered.member.progress.hall_completed,1);
const foreign=new LocalGame(newPersonal('Amiga',7)).member;const pos={...foreign.position};const room={...g.row.state,members:[g.member,foreign]};g.member.position={...g.member.position,map:hall.id,x:5,y:7};pureAction(room,g.member,{action:'hall_return'},Date.now());assert.deepEqual(foreign.position,pos);assert(!foreign.progress.champion);
console.log('PASS old Hall save, one-time team record, manual exit, healed return, reload and separate online progress');
quest(g,'post_bill');assert(g.member.bag.meteorite);quest(g,'lostelle_father');assert(g.member.progress.lostelle_search);
near(g,'lostelle');assert.throws(()=>g.dispatch({action:'propose',kind:'coop',npc:'lostelle'}),/motoristas/);
for(let i=0;i<4;i++){battle(g,'island_biker_'+i);assert(g.member.progress['island_biker_'+i]);}
const escaped=battle(g,'lostelle','escaped');assert(!g.member.progress.lostelle_rescued);assert.equal(g.member.position.map,find('lostelle').map.id);
battle(g,'lostelle');assert(g.member.progress.lostelle_rescued);assert.equal(g.member.position.map,'frlg_33_00');assert.equal(g.member.bag.iapapaberry,1);
quest(g,'lostelle_father');assert(g.member.progress.sevii_reunited);assert(!g.member.bag.meteorite);const stones=g.member.bag.moonstone;quest(g,'lostelle_father');assert.equal(g.member.bag.moonstone,stones);
g.member.caught=Object.fromEntries(Array.from({length:59},(_,i)=>[i+1,true]));quest(g,'pallet_lab_oak');assert(!g.member.progress.national);g.member.caught[60]=true;quest(g,'pallet_lab_oak');assert(g.member.progress.national);
battle(g,'ruby_rocket_0');battle(g,'ruby_rocket_1');quest(g,'ember_ruby');assert(g.member.progress.ruby);assert(g.member.bag.ruby);quest(g,'oneisland_center_celio');assert(g.member.progress.rainbow);assert(!g.member.bag.ruby);
assert.equal(g.state().journal.current[0],'icefall_rescued');quest(g,'cut_sapphire_door');assert(!g.member.progress.sapphire_door);
battle(g,'icefall_rescued');Object.assign(g.member.progress,{cut:true,surf_lesson:true,strength:true,waterfall:true});quest(g,'cut_sapphire_door');assert(g.member.progress.sapphire_door);quest(g,'sapphire_sighting');assert(g.member.progress.sapphire_seen);
for(const id of ['frlg_01_114_native_3','frlg_01_114_native_4','sapphire_recovered'])battle(g,id);
assert(g.member.progress.sapphire_recovered);assert.equal(g.member.bag.sapphire,1);quest(g,'oneisland_center_celio');assert(g.member.progress.network_repaired);assert(g.member.roamer?.mon.uid);assert.equal(new LocalGame(g.portable()).member.roamer.mon.uid,g.member.roamer.mon.uid);assert(!g.member.bag.sapphire);assert.equal(gate(campaignFor(g.row.state,g.member),'network_repaired'),'');
console.log('PASS Bill, four bikers, Hypno escape/retry/rescue, family reward once, 60 Kanto species, Ruby, Lorelei, Sapphire and Celio');
for(const starter of [1,4,7]){
 g.member.starter=starter;const rooms=Object.values(world.maps).filter(m=>!m.aliasOf&&m.npcs.some(n=>n.role==='league')).sort((a,b)=>a.npcs.find(n=>n.role==='league').data.round-b.npcs.find(n=>n.role==='league').data.round);
 for(let i=0;i<5;i++){g.member.league=i;const n=rooms[i].npcs.find(n=>n.role==='league'),e=encounter(campaignFor(g.row.state,g.member),g.member,{map:rooms[i].id},n);assert.equal(e.rematch,true);assert(e.team.every(([id,l])=>l>=63&&l<=75));assert(e.sets.every(q=>Array.isArray(q.moves)));const s={...g.row.state,battle:null,battles:{}};const b=newBattle(s,{kind:'coop',players:[g.member.id],encounter:e},Date.now());assert.deepEqual(s.battle.model.p2.map(m=>m.moves.map(p=>p.id)),e.sets.map(q=>q.moves));if(i===4){assert.equal(b.p2.pokemon.at(-1).item,'sitrusberry');assert.equal(s.battle.model.p2.at(-1).species,{1:6,4:9,7:3}[starter]);}}
}
console.log('PASS 15 League rematch teams, native moves/IV/items and all three rival starter branches');
for(const starter of [1,4,7]){const m=new LocalGame(newPersonal('Errante',starter)).member;m.progress.network_repaired=true;prepareRoamer(m,world,m.progress);assert.equal(m.roamer.mon.species,roamerSpecies(starter));const e=roamingEncounter(m,world,m.progress,world.maps[m.roamer.map],'land_mons',()=>0);assert(e.roamer);const r={...g.row.state,members:[m],battle:null,battles:{}};const b=newBattle(r,{kind:'coop',players:[m.id],encounter:e},Date.now());b.p2.pokemon[0].hp=11;b.p2.pokemon[0].status='par';r.battle.result='escaped';b.win(b.p2);refreshBattle(r,b,Date.now());assert.equal(m.roamer.mon.hp,11);assert.equal(m.roamer.mon.status,'par');assert.equal(roamingEncounter(m,world,m.progress,world.maps[m.roamer.map],'land_mons',()=>0).roamerMon.uid,e.roamerMon.uid);m.progress.roamer_caught=true;assert.equal(roamingEncounter(m,world,m.progress,world.maps[m.roamer.map],'land_mons',()=>0),null);}
console.log('PASS roaming starter choice, persistent identity/HP/status and no encounter after capture');
