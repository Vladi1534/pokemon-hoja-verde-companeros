// Native island harbor captains. Keep authored quest/event ferries and their gates separate.
module.exports=function installFerryStops(world){
 const native=Object.values(world.maps).filter(m=>m.native&&!m.aliasOf&&!m.extension),at=Object.fromEntries(native.map(m=>[m.native.name,m]));
 const stops=[['VermilionCity','Ciudad Carmín',null],['OneIsland_Harbor','Isla Prima','badge7'],['TwoIsland_Harbor','Isla Secunda','badge7'],['ThreeIsland_Harbor','Isla Tera','badge7'],['FourIsland_Harbor','Isla Quarta','rainbow'],['FiveIsland_Harbor','Isla Inta','rainbow'],['SixIsland_Harbor','Isla Exta','rainbow'],['SevenIsland_Harbor','Isla Sétima','rainbow']].map(([n,label,gate],i)=>{
  const map=at[n];if(!map)throw Error('Falta el puerto nativo '+n);
  const id=map.id+'_ferry',extra=map.npcs.find(p=>p.id===id)?.data?.options||[];let npc;
  if(i){
   npc=map.npcs.find(p=>p.nativeScript===n+'_EventScript_Sailor')||map.npcs.find(p=>p.nativeGraphic==='OBJ_EVENT_GFX_SAILOR'&&p.x===8&&p.y===6);
   if(!npc)throw Error('Falta el marinero original en '+n);
   map.npcs=map.npcs.filter(p=>p===npc||p.id!==id);
  }else{npc=map.npcs.find(p=>p.id===id);if(!npc)throw Error('Falta el enlace desde el puerto de Carmín');}
  // In 3.3 the artificially added sailor at 8,5 stood on top of the teleport destination: convert the actual resident (8,6), keep the gangway open.
  Object.assign(npc,{id,name:'Marinero del ferry',role:'quest',data:{key:'native_travel',options:[]}});
  const x=i?8:24,y=i?5:29,t=map.grid[y]?.[x];
  if(t===undefined||[2,3,7,8,10].includes(t)||[...map.doors,...map.portals,...map.npcs,...map.blockers,...map.signs].some(o=>o.x===x&&o.y===y))throw Error('Desembarque ocupado en '+n);
  return {map:map.id,x,y,label,gate,npc,extra};
 });
 const standard=new Set(stops.map(o=>o.map));
 for(const s of stops)s.npc.data.options=stops.filter(o=>s!==o).map(({map,x,y,label,gate})=>({map,x,y,label,gate})).concat(s.extra.filter(o=>!standard.has(o.map)));
 return world;
};
