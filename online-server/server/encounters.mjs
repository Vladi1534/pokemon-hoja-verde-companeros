import {rng} from './creatures.mjs';
export const rods={old_rod:'Caña Vieja',good_rod:'Caña Buena',super_rod:'Supercaña'};
export const safariMap=map=>/^SafariZone_(Center|East|North|West)$/.test(map?.native?.name);
export const safariArea=map=>/^SafariZone_/.test(map?.native?.name);
export function encounterSlot(map,method='land_mons',random=rng){
 if(typeof method==='boolean')method=method?'water_mons':'land_mons';
 const table=map.encounters?.[method];
 if(table?.length){let roll=random(table.reduce((sum,e)=>sum+e.weight,0));const e=table.find(e=>(roll-=e.weight)<0);return {id:e.id,level:e.min+random(e.max-e.min+1),...(e.form?{form:e.form}:{})};}
 if(!map.native&&!map.encounters&&map.pool?.length&&method===(map.kind==='sea'?'water_mons':'land_mons'))return {id:map.pool[random(map.pool.length)],level:map.levels[0]+random(map.levels[1]-map.levels[0]+1)};
 throw Error('No hay encuentros con ese método en esta zona.');
}
export function habitatAt(map,p){
 const tile=map.grid[p.y]?.[p.x];if(map.native){
  const type=map.native.encounter[p.y]?.[p.x],field=type===2?'water_mons':type===1?'land_mons':null;
  return field&&map.encounters?.[field]?.length?field:null;
 }
 const field=tile===3||map.kind==='sea'?'water_mons':([4,6].includes(tile)||map.dungeon)?'land_mons':null;
 return field&&(map.encounters?.[field]?.length||!map.encounters&&map.pool?.length)?field:null;
}
export function canFish(map,p){const [dx,dy]=({up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]})[p.dir]||[0,1];
 const water=(x,y)=>map.grid[y]?.[x]===3||map.native?.encounter[y]?.[x]===2;
 return water(p.x+dx,p.y+dy)||water(p.x,p.y);
}
export function habitatName(map,method){return method==='water_mons'||method in rods?'water':safariMap(map)?'safari':map.dungeon||/cave|tunnel|MtMoon|VictoryRoad/i.test(map.native?.name)?'cave':/forest/i.test(map.native?.name)||map.kind==='forest'?'forest':'grass';}
