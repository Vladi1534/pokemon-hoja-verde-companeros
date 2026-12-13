// Copy to online-server/tests with fixtures/spinner-routes.json.
import fs from 'node:fs';import {pathToFileURL}from'node:url';import assert from'node:assert/strict';import test from'node:test';
const server=process.env.KANTO_ROOT?pathToFileURL(process.env.KANTO_ROOT+'/online-server/server/'):new URL('../server/',import.meta.url);
const {world,challengeBlock}=await import(new URL('campaign.mjs',server));
const {explore}=await import(new URL('exploration.mjs',server));
const {nativeStep}=await import(new URL('navigation.mjs',server));
const {nativeCell}=await import(new URL('native-state.mjs',server));
const f=JSON.parse(fs.readFileSync(new URL('./fixtures/spinner-routes.json',import.meta.url)));
const at=p=>[p.map,p.x,p.y];
function replay(leg,progress){
 const member={rewards:{},bag:{}},state={progress,fieldMoves:[15,57,70],collected:member.rewards};
 let p=leg.start;const expected=new Map(leg.spins.map(s=>[s.input,s.trace.at(-1)]));
 for(const [index,d]of leg.directions.entries()){
  // These routes cross a Moon Stone and an Upgrade on ordinary floor.
  // Pick them up from the adjacent tile before continuing the recorded path.
  const [dx,dy]=({up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]})[d];
  const item=world.maps[p.map].items.find(i=>!i.hidden&&!member.rewards[i.id]&&i.x===p.x+dx&&i.y===p.y+dy);
  if(item){
   assert.deepEqual(at(nativeStep(p,d,state)),at(p));
   explore(state,member,p,item.id);assert.equal(member.bag[item.key],item.qty);
  }
  p=nativeStep(p,d,state);
  const end=expected.get(index);if(end)assert.deepEqual([p.x,p.y],[end.x,end.y],'The complete spin must end at the reference stop, not at the first arrow');
 }
 assert.deepEqual(at(p),at(leg.end));return p;
}
test('Warehouse: six conveyor chains lead through both admins and Gideon, with an exit',()=>{
 const progress={sapphire_seen:true,rainbow:true},map=world.maps[f.warehouse.first.start.map];
 let p=replay(f.warehouse.first,progress);const first=map.npcs.find(n=>n.data?.nativeTrainer===543);assert.equal(Math.abs(first.x-p.x)+Math.abs(first.y-p.y),1);assert.equal(challengeBlock({progress},first),'');
 progress.frlg_01_114_native_3=true;p=replay(f.warehouse.second,progress);const second=map.npcs.find(n=>n.data?.nativeTrainer===544);assert.equal(Math.abs(second.x-p.x)+Math.abs(second.y-p.y),1);assert.equal(challengeBlock({progress},second),'');
 progress.frlg_01_114_native_4=true;p=replay(f.warehouse.scientist,progress);const scientist=map.npcs.find(n=>n.id==='sapphire_recovered');assert.equal(Math.abs(scientist.x-p.x)+Math.abs(scientist.y-p.y),1);assert.equal(challengeBlock({progress},scientist),'');
 replay(f.warehouse.exit,progress);assert(f.warehouse.first.spins.length>=6);
});
test('The administrator reverses both entrance arrows in collision and graphics',()=>{
 const before={},after={frlg_01_114_native_3:true},map=world.maps[f.arrows.start.map];
 for(const x of[26,27]){assert.equal(nativeCell(map,x,20,{progress:before}).behavior,87);const cell=nativeCell(map,x,20,{progress:after});assert.equal(cell.behavior,86);assert.equal(cell.tile,672);}
 const a=nativeStep(f.arrows.start,f.arrows.direction,{progress:before,fieldMoves:[]}),b=nativeStep(f.arrows.start,f.arrows.direction,{progress:after,fieldMoves:[]});
 assert.deepEqual(at(a),at(f.arrows.before.position));assert.deepEqual(at(b),at(f.arrows.after.position));assert.notDeepEqual(at(a),at(b));
});
test('Original Rocket Hideout B2/B3 conveyor puzzles still reach stairs and return',()=>{
 for(const leg of Object.values(f.hideout))replay(leg,{});
 assert(f.hideout.b2maze.spins.length>=6);assert(f.hideout.b3to4.spins.length>=3);
});
