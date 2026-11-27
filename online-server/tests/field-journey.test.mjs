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
