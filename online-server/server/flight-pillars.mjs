// Each landmark has a solid base and a separate, unobstructed landing tile.
// IDs are stable across rematches, saved games and captures.
const sites=[
 ['frlg_01_101',146,'Moltres','Monte Ascuas · cima',11,6,9,7,'up',9,8],
 ['frlg_01_87',144,'Articuno','Islas Espuma · sótano 4',11,2,9,3,'up',10,3],
 ['frlg_01_95',145,'Zapdos','Central de Energía',3,11,5,12,'up',5,13],
 ['frlg_01_74',150,'Mewtwo','Cueva Celeste · sótano',5,12,7,13,'up',7,14],
 ['clone_arena',150,'Mewtwo','Isla Nueva · cámara',9,3,8,3,'left',8,2]
].map(([map,species,name,site,px,py,x,y,dir,fx,fy])=>({id:'pillar_'+map,map,species,name,site,px,py,x,y,dir,fx,fy}));
const byMap=new Map(sites.map(p=>[p.map,p]));
export function solidPillar(map,x,y){
 const p=byMap.get(map);
 return !!p&&p.px===x&&p.py===y;
}
function nearby(p,pos){
 if(!p||pos.map!==p.map)return false;
 const distance=(x,y)=>Math.abs(x-pos.x)+Math.abs(y-pos.y);
 // Include trainers who saved facing the legendary before pillars existed.
 if(distance(p.px,p.py)<=1)return true;
 if(p.roaming)return false;
 const lx=p.x-(p.dir==='left'?1:0),ly=p.y-(p.dir==='up'?1:0);
 return Math.max(Math.abs(lx-pos.x),Math.abs(ly-pos.y))<=1;
}

// Roamers move independently. The grass carries a walkable seal of the last
// encounter, never a new obstacle or a promise to respawn the Pokémon.
const routeCache=new WeakMap();
function routes(world){
 if(!routeCache.has(world)){
  const list=Object.values(world.maps).filter(m=>!m.aliasOf&&/^Route([1-9]|1[0-9]|2[0-5])$/.test(m.native?.name)&&m.encounters?.land_mons?.length);
  routeCache.set(world,new Map(list.map(m=>[Number(m.native.name.slice(5)),m])));
 }
 return routeCache.get(world);
}
export function rememberSighting(m,world){
 const {map,x,y}=m.position,route=Number(world.maps[map]?.native?.name?.slice(5));
 if(routes(world).get(route)?.id===map)m.rewards.pillar_sighting=route*1000000+x*1000+y;
}
function sighting(m,world,code){
 if(!code||!m.roamer?.seen)return null;
 const map=routes(world).get(Math.floor(code/1000000)),x=Math.floor(code/1000)%1000,y=code%1000;
 const species=m.roamer.mon.species,name=({243:'Raikou',244:'Entei',245:'Suicune'})[species];
 if(!name||map?.native.encounter[y]?.[x]!==1||[2,3,7,10].includes(map.grid[y][x]))return null;
 if([map.npcs,map.portals,map.doors,map.blockers,map.signs,map.items].some(list=>list?.some(q=>q.x===x&&q.y===y&&!q.hidden)))return null;
 return {id:'pillar_roamer',map:map.id,species,name,site:map.name,x,y,px:x,py:y,dir:'down',roaming:true,code};
}
export function pillarPlan(m,world){
 const flags=m.rewards||{},marked=sites.filter(p=>flags[p.id]===true);
 const trail=sighting(m,world,flags.pillar_roamer),recent=sighting(m,world,flags.pillar_sighting);
 if(trail)marked.push(trail);
 const local=byMap.get(m.position.map)||(nearby(recent,m.position)?recent:nearby(trail,m.position)?trail:
  [recent,trail].find(p=>p?.map===m.position.map));
 const pillar=local?{...local,near:nearby(local,m.position),marked:local.roaming?local.code===trail?.code:flags[local.id]===true}:null;
 return {pillar,pillars:marked,atPillar:!!(pillar?.near&&pillar.marked)};
}
export function markPillar(m,world,id){
 const {pillar}=pillarPlan(m,world);
 if(!pillar?.near||pillar.id!==id)throw Error('Acércate al pilar o al legendario para marcar el destino.');
 m.rewards[pillar.id]=pillar.code??true;
 return 'Pilar de '+pillar.name+' marcado. Puedes volver desde Mapa → Vuelo → Pilares.';
}
