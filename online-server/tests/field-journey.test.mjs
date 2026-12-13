import assert from 'node:assert/strict';
import {LocalGame,newPersonal,validatePortable} from '../browser/local-engine.mjs';
import {world,campaignFor} from '../server/campaign.mjs';
import {createMon,move} from '../server/creatures.mjs';
import {newBattle,refreshBattle} from '../server/battles.mjs';
import {navigationState,previewNavigation,nativeStep} from '../server/navigation.mjs';
import {fieldMoveIds,machineMoves,fieldReason,performFlight,flightPlan} from '../server/field-moves.mjs';
import {flyDestinations,recordVisit,hasVisited} from '../server/field-records.mjs';
import {paceStep,POST_BATTLE_STEPS} from '../server/encounter-pace.mjs';
import {boxLayout,storePokemon} from '../server/box-storage.mjs';
import {pureAction} from '../server/service.mjs';
const profile=(name='Noemí')=>new LocalGame(newPersonal(name,7));
const g=profile(),m=g.member;
m.party.push(createMon(151,38,m.id,{moves:[{id:1,pp:20},{id:10,pp:20},{id:45,pp:20},{id:33,pp:20}]}));
const uid=m.party[1].uid;Object.assign(m.progress,Object.fromEntries(Object.keys(machineMoves).map(k=>[k,true])));g.state();
for(const [key,id] of Object.entries(machineMoves)){
 const prior=structuredClone(g.member.party[1].moves);
 assert.throws(()=>g.dispatch({action:'teach_move',item:key,mon:uid}),/olvidar/);
 assert.deepEqual(g.member.party[1].moves,prior);
 g.dispatch({action:'teach_move',item:key,mon:uid,slot:1});
 assert.equal(g.member.bag[key],1);assert.deepEqual(g.member.party[1].moves[1],{id,pp:move(id).pp});
 assert.deepEqual(g.member.party[1].moves.filter((_,i)=>i!==1),prior.filter((_,i)=>i!==1));
 assert.throws(()=>g.dispatch({action:'teach_move',item:key,mon:uid,slot:2}),/conoce/);
}
assert.throws(()=>g.dispatch({action:'teach_move',item:'fly',mon:g.member.party[0].uid}),/aprender/);
g.member.party.push(createMon(16,12,g.member.id,{moves:[{id:16,pp:20}]}));g.dispatch({action:'teach_move',item:'fly',mon:g.member.party.at(-1).uid});
assert.deepEqual(g.member.party.at(-1).moves.at(-1),{id:19,pp:move(19).pp});
const t=g.member,fly=flyDestinations.find(d=>d.map==='cerulean');const from=flyDestinations.find(d=>d.map==='pallet');
t.position={...t.position,map:from.map,x:from.x,y:from.y,dir:'down'};let ctx=campaignFor(g.row.state,t);assert.match(flightPlan(t,world,ctx.progress).reason,/Trueno/);
t.progress.badge3=true;assert.throws(()=>performFlight(ctx,t,world,fly.map),/Visita/);recordVisit(t.progress,world,fly.map);
const oldPos={...t.position},airUid=t.party.at(-1).uid;t.party.at(-1).hp=0;assert.throws(()=>performFlight(ctx,t,world,fly.map),/con PS/);t.party.at(-1).hp=9;
const host=profile('Invitado').member,room={...g.row.state,members:[t,host]};const foreign={...host.position};
pureAction(room,t,{action:'fly',destination:fly.map},Date.now());assert.deepEqual(host.position,foreign);assert.equal(t.position.x,fly.x);assert.equal(t.position.y,fly.y);
assert.equal(t.position.seq,oldPos.seq);assert.equal(t.position.map,'cerulean');
t.position={...t.position,map:'cerulean_gym'};assert.throws(()=>performFlight(ctx,t,world,from.map),/aire libre/);t.position={...t.position,map:fly.map,x:fly.x,y:fly.y};
const restored=new LocalGame(g.portable());assert(hasVisited(restored.member.progress,fly.map));assert(restored.member.party.find(p=>p.uid===airUid).moves.some(v=>v.id===19));
const old=structuredClone(g.portable());delete old.trainer.fieldRevision;old.trainer.progress={surf_lesson:true,badge5:true};old.trainer.position={...t.lastCenter};const converted=validatePortable(old);
assert.equal(converted.trainer.progress.legacy_field_surf_lesson,true);assert(!converted.trainer.progress.legacy_field_fly);
assert(fieldReason({surf_lesson:true,badge5:true},[],'surf_lesson'));assert.equal(fieldReason(converted.trainer.progress,[],'surf_lesson'),'');
console.log('PASS seven reusable HMs, learn/four-slot cancellation and replacement, offline migration, personal flight/visits/healthy carrier and separate online traveler');
const w=profile(),owner=w.member,st=w.row.state;
const battle=newBattle(st,{kind:'coop',players:[owner.id],encounter:{kind:'wild',name:'Rattata',team:[[19,2]]}},Date.now());
battle.win(battle.p1);refreshBattle(st,battle,Date.now());assert.equal(owner.wildGrace,POST_BATTLE_STEPS);owner.wildGrace--;refreshBattle(st,battle,Date.now());assert.equal(owner.wildGrace,POST_BATTLE_STEPS-1);owner.wildGrace=POST_BATTLE_STEPS;
assert.equal(w.portable().trainer.wildGrace,7);assert.equal(new LocalGame(w.portable()).member.wildGrace,7);
const pos={map:'route1',x:10,y:6,seq:0,seen:0};owner.position={...pos};
let nav=navigationState(campaignFor(st,owner),owner,true);const dirs=['up','left','down','right'];const {habitatAt}=await import('../server/encounters.mjs');
for(let step=0;step<7;step++){
 const v=dirs.map(d=>previewNavigation(nav,d,0)).find(v=>v.moved&&v.position.map===pos.map&&habitatAt(world.maps[pos.map],v.position));
 assert(v);assert(!v.event);assert.equal(v.wildGrace,6-step);nav=v;
}
for(const habitat of ['land_mons','water_mons']){
 let encounters=0,last=-100;const lengths=[];let n={enabled:true,healthy:true,wildDistance:0,wildGrace:7,repel:0,grace:0};let seed=11;
 for(let i=0;i<12000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const next={...n};if(paceStep(next,n,habitat,21,seed/4294967296)){assert(i-last>7);lengths.push(i-last);encounters++;last=i;next.wildGrace=7;next.wildDistance=0;}n=next;}
 assert(encounters>350&&encounters<800);console.log('PASS '+habitat+', 12.000 pasos, media '+(12000/encounters).toFixed(1)+', mínimo '+Math.min(...lengths));
}
const gate=world.maps.frlg_01_110,x=17,at={map:gate.id,x,y:21,dir:'up'},p={surf_lesson:true,badge5:true,waterfall:true,badge7:true};
let result=nativeStep(at,'up',{progress:p,fieldMoves:[57]});assert.equal(result.y,21);assert.match(result.notice,/Cascada/);
result=nativeStep(at,'up',{progress:p,fieldMoves:[57,127]});assert.equal(result.y,13);
assert.equal(nativeStep({...at,y:13},'down',{progress:p,fieldMoves:[57]}).y,21);
console.log('PASS Icefall Cave requires Cascada to ascend and allows descent');
const pc=profile('Bill'),b=pc.member;b.party.push(createMon(12,14,b.id),createMon(92,20,b.id));const [a,c]=b.party.slice(1);
storePokemon(b,{mode:'deposit',mon:a.uid,slot:32},q=>{});storePokemon(b,{mode:'deposit',mon:c.uid,slot:101},q=>{});
storePokemon(b,{mode:'move',mon:c.uid,slot:32},()=>{});assert.equal(b.boxSlots[c.uid],32);assert.equal(b.boxSlots[a.uid],101);
assert.throws(()=>storePokemon(b,{mode:'deposit',mon:b.party[0].uid,slot:8},()=>{}),/al menos/);
b.box.push(createMon(143,30,b.id));assert.equal(boxLayout(b)[b.box.at(-1).uid],0);
assert.deepEqual(new LocalGame(pc.portable()).member.boxSlots,b.boxSlots);
storePokemon(b,{mode:'withdraw',mon:a.uid},()=>{});assert(!Object.hasOwn(b.boxSlots,a.uid));assert.equal(b.boxSlots[c.uid],32);
console.log('PASS stable six-box slots, swap, withdraw, capture allocation and portable save');

import {solidPillar,rememberSighting} from '../server/flight-pillars.mjs';
import {prepareRoamer} from '../server/roamer.mjs';
function traveler(){
 const game=profile('Ala'),m=game.member;
 m.party.push(createMon(18,59,m.id,{moves:[{id:19,pp:15}]}));
 Object.assign(m.progress,{fly:true,badge3:true,delivery:true,badge4:true,badge5:true,surf_lesson:true,strength:true,badge7:true});
 recordVisit(m.progress,world,'pewter');recordVisit(m.progress,world,'oneisland');
 return game;
}
function placePillar(game,map,x,y){
 Object.assign(game.member.position,{map,x,y,dir:'up',fx:x,fy:y});
 return game.state().trainer.flight;
}
{
 const game=traveler(),plan=placePillar(game,'frlg_01_101',9,7),p=plan.pillar;
 assert(p.near&&!p.marked);assert.match(plan.reason,/Marca/);
 assert.throws(()=>game.dispatch({action:'fly',destination:'pewter'}),/Marca/);
 assert.throws(()=>game.dispatch({action:'mark_pillar',pillar:'pillar_frlg_01_95'}),/Acércate/);
 const mark={action:'mark_pillar',pillar:p.id,requestId:crypto.randomUUID()};
 assert(game.dispatch(mark).trainer.flight.atPillar);assert.equal(game.dispatch(mark).trainer.flight.pillars.length,1);
 const reopened=new LocalGame(null,JSON.parse(JSON.stringify(game.snapshot())));
 assert(reopened.state().trainer.flight.atPillar);
 assert.throws(()=>reopened.dispatch({action:'fly',destination:'cinnabar'}),/Visita/);
 const seq=reopened.member.position.seq;
 reopened.dispatch({action:'fly',destination:'pewter'});
 assert.equal(reopened.member.position.map,'pewter');assert.equal(reopened.member.position.seq,seq);
 assert.throws(()=>reopened.dispatch({action:'fly',destination:'oneisland'}),/archipiélago/);
 const street={...reopened.member.position};
 placePillar(reopened,'pewter_shop',2,4);
 reopened.dispatch({action:'buy',item:'ball',qty:2});
 assert.throws(()=>reopened.dispatch({action:'fly',destination:p.id}),/aire libre/);
 reopened.member.position=street;
 const after=new LocalGame(reopened.portable());
 after.dispatch({action:'fly',destination:p.id});
 assert.equal(after.member.bag.ball,2);assert.equal(after.member.position.map,p.map);
 assert.deepEqual([after.member.position.x,after.member.position.y,after.member.position.dir],[9,7,'up']);
 assert(!after.member.progress.legend_caught_146);
 assert.equal(after.dispatch({action:'propose',kind:'coop',npc:'legend_146'}).battle.title,'Moltres');
 assert.throws(()=>after.dispatch({action:'fly',destination:'pewter'}),/combate/);
 assert.throws(()=>after.dispatch(mark),/combate/);
 console.log('PASS saved beside Moltres without balls, mark, reload, fly to Pewter, buy, exit, import, return and start the original encounter');
}
{
 const g=traveler(),m=g.member,guest=traveler().member;
 const room={...g.row.state,members:[m,guest]};
 const p=placePillar(g,'frlg_01_101',9,7).pillar;
 Object.assign(guest.position,m.position);
 pureAction(room,m,{action:'mark_pillar',pillar:p.id},Date.now());
 assert(!flightPlan(guest,world,guest.progress).atPillar);
 assert.throws(()=>pureAction(room,guest,{action:'fly',destination:'pewter'},Date.now()),/Marca/);
 placePillar(g,p.map,9,10);
 assert.throws(()=>g.dispatch({action:'mark_pillar',pillar:p.id}),/Acércate/);
 assert.throws(()=>g.dispatch({action:'fly',destination:'pewter'}),/aire libre/);
 placePillar(g,p.map,9,7);m.progress.badge3=false;
 assert.match(g.state().trainer.flight.reason,/Trueno/);m.progress.badge3=true;
 m.party.at(-1).hp=0;assert.throws(()=>g.dispatch({action:'fly',destination:'pewter'}),/con PS/);
 console.log('PASS pillar range, personal ownership, badge and conscious Fly user');
}
{
 const game=traveler();
 for(const [map,x,y,dir] of [['frlg_01_101',9,7,'up'],['frlg_01_87',9,3,'up'],['frlg_01_95',5,12,'up'],['frlg_01_74',7,13,'up'],['clone_arena',8,3,'left']]){
  const {pillar:p}=placePillar(game,map,x,y);assert(p.near);assert(solidPillar(map,p.px,p.py));
  const state=campaignFor(game.row.state,game.member);
  const from={...game.member.position,x:p.px-1,y:p.py};
  assert.equal(nativeStep(from,'right',state).x,from.x);
  const npc=world.maps[map].npcs.find(n=>n.id==='clone_mewtwo'||n.data?.key==='legendary');
  assert.equal(Math.abs(npc.x-x)+Math.abs(npc.y-y),1);
  game.dispatch({action:'mark_pillar',pillar:p.id});
  game.dispatch({action:'fly',destination:'oneisland'});
  game.dispatch({action:'fly',destination:p.id});
  const {fx,fy}=game.member.position;
  assert((fx!==x||fy!==y)&&!solidPillar(map,fx,fy));
  assert(![2,3,7,10].includes(world.maps[map].grid[fy][fx]));
  const a=new LocalGame(game.portable()).member.position;
  assert.deepEqual([a.map,a.x,a.y,a.dir],[map,x,y,dir]);
 }
 assert.equal(game.state().trainer.flight.pillars.length,5);
 console.log('PASS collision, return, safe landing and save validation at all five stationary sites');
}
{
 const game=traveler(),m=game.member;
 m.progress.network_repaired=true;prepareRoamer(m,world,m.progress);m.roamer.seen=true;
 const map=world.maps[m.roamer.map],y=map.native.encounter.findIndex(row=>row.includes(1)),x=map.native.encounter[y].indexOf(1);
 placePillar(game,map.id,x,y);rememberSighting(m,world);
 const p=game.state().trainer.flight.pillar;assert(p.roaming&&p.near);const uid=m.roamer.mon.uid;
 game.dispatch({action:'mark_pillar',pillar:p.id});game.dispatch({action:'fly',destination:'pewter'});
 const restored=new LocalGame(game.portable());restored.dispatch({action:'fly',destination:p.id});
 const a=restored.member;assert.deepEqual([a.position.map,a.position.x,a.position.y],[map.id,x,y]);
 assert.equal(a.roamer.mon.uid,uid);assert(!a.progress.roamer_caught);
 console.log('PASS roaming encounter remembers its grass tile without relocating or recreating the individual');
}
