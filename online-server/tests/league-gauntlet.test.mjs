import assert from 'node:assert/strict';
import {newPersonal,LocalGame} from '../browser/local-engine.mjs';
import {createMon,dex,move} from '../server/creatures.mjs';
import {world} from '../server/campaign.mjs';
const p=newPersonal('Liga',7),m=p.trainer;
for(let i=1;i<=8;i++)m.progress['badge'+i]=true;
Object.assign(m.progress,{surf_lesson:true,strength:true,delivery:true,bill:true});
const sets=[[150,[94,85,58,247]],[149,[200,89,53,85]],[9,[57,58,89,44]]];m.party=sets.map(([id,ids])=>createMon(id,100,m.id,{moves:ids.map(x=>({id:x,pp:move(x).pp})),ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}}));
let g=new LocalGame(p),foes=0,turns=0;
const rooms=Object.values(world.maps).filter(q=>!q.aliasOf&&q.npcs.some(n=>n.role==='league')).sort((a,b)=>a.npcs.find(n=>n.role==='league').data.round-b.npcs.find(n=>n.role==='league').data.round);
for(const [i,map]of rooms.entries()){
 const n=map.npcs.find(n=>n.role==='league');
 // Start next to each member in their registered room. Every decision and KO
 // from here is resolved by the shared simulator, including the champion.
 g.member.position={...g.member.position,map:map.id,x:n.x,y:n.y+1,dir:'up'};let v=g.dispatch({action:'propose',kind:'coop',npc:n.id});
 assert.equal(v.battle.title,n.name);const count=v.battle.sides[1].roster.length;foes+=count;
 for(let j=0;!v.battle.ended&&j<130;j++){const b=v.battle,y=b.you,target=dex.species.get(b.sides[1].active[0].name);
  let choice;if(y.forceSwitch)choice='switch '+(y.team.findIndex(p=>!p.active&&p.hp>0)+1);
  else{const rated=y.moves.map((p,k)=>({k,score:p.disabled||!p.pp||!dex.getImmunity(p.type,target)?-1000:(p.power||0)*2**dex.getEffectiveness(p.type,target)})).sort((a,b)=>b.score-a.score);choice='move '+(rated[0].k+1);}
  v=g.dispatch({action:'choose',battle:b.id,turn:b.turn,forceSwitch:y.forceSwitch,choice});turns++;assert(v.battle.you.team.every(p=>p.hp>=0&&p.hp<=p.maxHp));
  if(i===2&&j===1){g=new LocalGame(null,g.snapshot());v=g.state();assert(v.battle);}
 }
 assert.equal(v.battle.result,'victory',n.name);assert(v.battle.sides[1].roster.every(p=>p.fainted));assert.equal(g.member.league,(i+1)%5);
}
assert.equal(g.member.progress.champion,true);assert.equal(g.member.progress.league_clears,1);assert.equal(new LocalGame(g.portable()).member.progress.champion,true);
console.log('PASS Liga: five registered rooms, '+foes+' opponents, '+turns+' decisions, save/reload against Agatha and permanent champion');

const hall=g.dispatch({action:'hall_enter'});assert(hall.trainer.hall.inHall);assert.equal(hall.trainer.hall.record.team.length,3);g.dispatch({action:'hall_return'});assert.equal(g.member.position.map,'pallet');assert.equal(g.member.progress.hall_completed,1);assert.equal(g.state().journal.current[0],'sevii_delivery');console.log('PASS completed League proceeds through Oak ceremony to Pallet and Sevii chapter');
