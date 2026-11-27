import {collectFieldItem,pickupInReach} from './field-pickups.mjs';
import {fieldReason,fieldMoveIds} from './field-moves.mjs';
import {world,gate} from './campaign.mjs';
import {items} from './creatures.mjs';
export function explore(state,member,position,id){
 const map=world.maps[position.map],obstacle=map?.blockers?.find(b=>b.id===id),item=map?.items.find(i=>i.id===id),target=obstacle||item;
 if(!target||!pickupInReach(position,target))throw Error('Acércate al objeto y examínalo desde una casilla vecina.');
 if(obstacle){if(state.progress[target.id]||state.sharedGates?.[target.id])return 'El sendero ya está despejado.';const reason=gate(state,target.gate);if(reason)throw Error(reason);const k=({cut_use:'cut',strength_use:'strength'})[target.gate];if(k){const why=fieldReason(state.progress,fieldMoveIds(member),k);if(why)throw Error(why);}state.progress[target.id]=true;if(state.sharedGates)state.sharedGates[target.id]=true;return target.gate==='strength_use'?'Usaste Fuerza. El paso queda despejado.':'Usaste Corte. El sendero queda abierto.';}
 return collectFieldItem(state,member,target,items);
}
export function migrateTownPositions(state){
 const previous=state.worldRevision||0;if(previous>=7)return false;
 const blocked=(map,p)=>!map||map.grid[p.y]?.[p.x]===undefined||[2,3,7,10].includes(map.grid[p.y][p.x])||[...map.npcs,...map.signs].some(n=>!n.staticObject&&n.x===p.x&&n.y===p.y);
 for(const member of state.members){const map=world.maps[member.position.map];if(map?.arrival&&(previous<7||blocked(map,member.position))){const {x,y}=map.arrival;Object.assign(member.position,{x,y,fx:x,fy:y+1,notice:'El camino se ha renovado. Tu equipo y progreso se conservan; apareces en una zona segura.'});delete member.spotted;delete member.motion;member.travelGrace=3;}
  const c=world.maps[member.lastCenter?.map];if(c?.arrival&&(previous<7||blocked(c,member.lastCenter))){const b=c.buildings.find(b=>b.kind==='center');member.lastCenter={map:c.id,x:b?b.door.x:c.arrival.x,y:b?b.door.y+1:c.arrival.y};}
 }
 state.proposal=null;state.worldRevision=7;return true;
}
