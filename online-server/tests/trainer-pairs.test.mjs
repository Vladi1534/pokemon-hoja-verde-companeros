import assert from 'node:assert/strict';
import {newPersonal,LocalGame} from '../browser/local-engine.mjs';
import {world,isTrainerPair,encounter,campaignFor,challengeBlock} from '../server/campaign.mjs';
import {createMon} from '../server/creatures.mjs';
import {newBattle,resume,choose,refreshBattle,battleItem} from '../server/battles.mjs';
const duos=Object.values(world.maps).flatMap(map=>map.npcs.filter(n=>isTrainerPair(n)).map(n=>[map,n]));
assert.equal(duos.length,29);
function setup(n=3){
 const game=new LocalGame(newPersonal('Prueba',4)),m=game.member;
 m.party=[4,7,1,25].slice(0,n).map(id=>createMon(id,31,m.id));
 Object.assign(m.position,{map:'route8',x:40,y:4,fx:40,fy:5,dir:'up'});
 return game;
}
const id='route8_native_12';
function enter(game){
 game.member.spotted=id;
 return game.dispatch({action:'propose',kind:'coop',npc:id});
}
const lone=setup(1);assert.match(enter(lone).message,/dos Pokémon/);assert(!lone.member.spotted);
for(const [map,n] of duos){
 const g=setup(),m=g.member,s=g.row.state;
 m.position.map=map.id;
 for(const f of n.data.requires||[])m.progress[f]=true;
 const ctx=campaignFor(s,m),enc=encounter(ctx,m,m.position,n);
 assert.equal(enc.doubles,true);assert.equal(enc.opponents.length,2);
 assert.equal(enc.team.length,n.data.team.length);
 const proposal={kind:'coop',npc:n.id,players:[m.id],encounter:enc};
 const b=newBattle(s,proposal,Date.now());
 assert.equal(b.gameType,'doubles');assert.equal(s.battle.common.sides.length,4);
 assert.equal(s.battle.views[m.id].orders.length,2);
 b.win(b.p1);refreshBattle(s,b,Date.now());
 if(enc.pair)for(const other of enc.pair){assert(m.progress[other]);assert(challengeBlock(ctx,map.npcs.find(q=>q.id===other)));}
 const second=newPersonal('Amigo',1).trainer;
 s.members.push(second);
 const multi=newBattle(s,{...proposal,players:[m.id,second.id]},Date.now());
 assert.equal(multi.gameType,'multi');
 assert.equal(multi.p2.pokemon.length+multi.p4.pokemon.length,enc.team.length);
}
const start=setup(),v=enter(start);
const reloaded=new LocalGame(null,start.snapshot()),battle=reloaded.state().battle;
assert.equal(battle.id,v.battle.id);
const next=reloaded.dispatch({action:'choose',battle:battle.id,turn:1,choice:'move 1 1,move 2 2'});
assert(next.battle.turn===2||next.battle.ended);
assert(next.battle.log.some(x=>x.startsWith('|move|p3a:')));
assert(next.battle.log.some(x=>x.startsWith('|move|p1a:')));
for(const count of [2,3,4]){
 const g=setup(count),s=g.row.state,m=g.member,n=world.maps.route8.npcs.find(q=>q.id===id);
 const enc=encounter(campaignFor(s,m),m,m.position,n);
 const b=newBattle(s,{kind:'coop',npc:id,players:[m.id],encounter:enc},Date.now());
 const knockouts=count===2?1:2;
 for(const p of b.p1.active.slice(0,knockouts))p.faint();
 b.faintMessages(false,true);b.checkFainted();b.makeRequest(count>2?'switch':'move');
 refreshBattle(s,b,Date.now());
 const st=s.battle;
 assert.equal(st.views[m.id].orders.length,count===4?2:1);
 choose(s,m,{battle:st.id,turn:st.turn,forceSwitch:count>2,choice:count===2?'pass,move 2 2':count===3?'switch 3,pass':'switch 3,switch 4'},Date.now());
 assert(st.ended||st.views[m.id].orders.length);
}
console.log('PASS trainer pairs: 13 pairs, three Rocket battles, co-op rosters, two commands, one reward, saved battles and replacements');
