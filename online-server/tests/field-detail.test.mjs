import assert from 'node:assert/strict';
import {LocalGame,newPersonal} from '../browser/local-engine.mjs';
import {world} from '../server/campaign.mjs';
import {residentLine} from '../server/residents.mjs';
import {advance,walkable,navigationState,previewNavigation} from '../server/navigation.mjs';
const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
let visible=0,hidden=0,special=0,talk=0;
for(const map of Object.values(world.maps)){
 const state={progress:{},collected:{}};
 for(const i of map.items){
  const old=walkable(map.id,i.x,i.y,state),after={...state,collected:{[i.id]:true}};
  if(i.hidden){hidden++;assert.equal(old,walkable(map.id,i.x,i.y,after));continue;}
  visible++;assert(!old,i.id);
  for(const [dir,[dx,dy]] of Object.entries(dirs)){
   const p={map:map.id,x:i.x-dx,y:i.y-dy};
   if(!walkable(map.id,p.x,p.y,state))continue;
   const b=advance(p,[dir],state);
   assert(!(b.map===p.map&&b.x===i.x&&b.y===i.y),i.id);
  }
 }
 for(const n of map.npcs){
  if(n.groundModel){
   special++;assert(!walkable(map.id,n.x,n.y,state));
   for(const [dir,[dx,dy]] of Object.entries(dirs)){
    const p={map:map.id,x:n.x-dx,y:n.y-dy};
    if(!walkable(p.map,p.x,p.y,state))continue;
    const b=advance(p,[dir],state);assert(!(b.x===n.x&&b.y===n.y),n.id);
   }
  }
  if(n.role!=='talk'||!n.data.lines.join(' ').includes('Consulta el Pokégear'))continue;
  const player={},before=JSON.stringify(n);
  for(const flags of [{},{delivery:true,silph:true,badge8:true,champion:true}]){
   const a=residentLine(n,map.id,player,flags),b=residentLine(n,map.id,player,flags);
   assert(a&&b&&!/Consulta el Pokégear|undefined/.test(a+b),n.id);
   assert.notEqual(a,b,n.id);
   assert.equal(residentLine(n,map.id,{},flags),a);
  }
  assert.equal(JSON.stringify(n),before);talk++;
 }
}
assert.deepEqual([visible,hidden,special,talk],[165,183,6,212]);
const game=new LocalGame(newPersonal('Alba',4)),id='frlg_03_20_visible_4';
Object.assign(game.member.position,{map:'route2',x:17,y:55,dir:'up',fx:17,fy:56});
const step=g=>previewNavigation(g.state().navigation,'up',0);
assert.equal(step(game).moved,false);
const visitor=newPersonal('Paz',7).trainer;visitor.position={...game.member.position};
game.dispatch({action:'explore',object:id});
assert.equal(step(game).position.y,54);
assert(!previewNavigation(navigationState({progress:{}},visitor),'up',0).moved);
const loaded=new LocalGame(game.portable());
assert.equal(step(loaded).position.y,54);
const first=JSON.stringify(loaded.member.bag);
loaded.dispatch({action:'explore',object:id});
assert.equal(JSON.stringify(loaded.member.bag),first);
const npc=world.maps.pallet.npcs.find(n=>n.id==='pallet_neighbor');
assert.match(residentLine(npc,'pallet',loaded.member,{champion:true}),/final/);
console.log('PASS',visible,'objects,',hidden,'hidden finds,',special,'quest items,',talk,'adaptive conversations, multiplayer and saves');
