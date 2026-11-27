// FRLG's two-step ice: first crossing cracks it; the second opens a hole.
// Flags and coordinates are personal, portable, and shared by local prediction.
export function icefallStep(world,step,map,before,next,dir,state){
 if(state.iceSliding||next.map!==before.map||next.x===before.x&&next.y===before.y)return next;
 if(map.native.name==='FourIsland_IcefallCave_1F'&&map.native.behavior[next.y]?.[next.x]===0x26){
  const key='icefall_cracked_'+next.x+'_'+next.y,cracked=state.progress[key];
  if(!cracked)return {...next,icefallChanges:{[key]:1},notice:'El hielo cruje bajo tus pies…'};
  const below=Object.values(world.maps).find(m=>!m.aliasOf&&m.native?.name==='FourIsland_IcefallCave_B1F');
  return {...next,map:below.id,fx:next.x,fy:next.y,icefallChanges:{[key]:2},notice:'¡El hielo se rompió! Caíste al sótano de Cueva Glaciada.'};
 }
 if(map.native.name==='FourIsland_IcefallCave_B1F'){
  for(let i=0;i<64&&map.native.behavior[next.y]?.[next.x]===0x23;i++){
   const n=step(next,dir,{...state,iceSliding:true});
   if(n.x===next.x&&n.y===next.y&&n.map===next.map)break;
   next=n;if(next.map!==map.id)break;
  }
  next.fx=before.x;next.fy=before.y;
 }
 return next;
}
export function icefallTiles(map,f){
 const tiles={};if(map?.native?.name!=='FourIsland_IcefallCave_1F')return tiles;
 for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++)if(map.native.behavior[y][x]===0x26){const v=f['icefall_cracked_'+x+'_'+y];if(v)tiles[x+','+y]={tile:v===1?0x35a:0x35b,grid:0};}
 return tiles;
}
