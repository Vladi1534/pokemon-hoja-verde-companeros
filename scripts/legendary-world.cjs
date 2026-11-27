/* Recover the event Pokémon that generic NPC import intentionally skips.
   Coordinates, field graphics, puzzle holes and doors come from the FRLG maps. */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
module.exports=function legendaryWorld(world,assetPath=path.resolve(__dirname,'../assets')){
 const read=f=>JSON.parse(fs.readFileSync(path.join(assetPath,f),'utf8'));
 const native=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(assetPath,'leafgreen-world/runtime-world.json.gz')))).maps;
 const market=read('native-npcs/manifest.json').graphics,roster=read('leafgreen-world/native-trainers.json').trainers,objects=read('leafgreen-world/native-trainer-objects.json').objects;
 const byName=Object.fromEntries(Object.values(world.maps).filter(m=>m.native&&!m.aliasOf&&!m.extension).map(m=>[m.native.name,m])),bySource=Object.fromEntries(Object.values(byName).map(m=>[m.native.id,m]));
 const obj=(m,what)=>{const a=native[m.native.id].events.objects.find(o=>o.symbols.script?.endsWith('_'+what)||o.symbols.graphics_id==='OBJ_EVENT_GFX_'+what.toUpperCase());if(!a)throw Error(m.id+' missing '+what);return a;};
 function add(m,source,spec){
  const blocker=m.npcs.find(n=>n.x===source.x&&n.y===source.y);
  if(blocker&&blocker.nativeIndex!==source.index)throw Error('Conflicting native objects: '+m.id+' '+source.x+','+source.y);
  const gfx=source.symbols?.graphics_id;
  const actor={x:source.x,y:source.y,homeX:source.x,homeY:source.y,dir:'down',nativeIndex:source.index,nativeScript:source.symbols?.script,nativeGraphic:gfx,look:market[gfx]?.key||'native_scientist',...spec};
  if(blocker)Object.assign(blocker,actor);else m.npcs.push(actor);return actor;
 }
 const defs=[
  [144,'Articuno',50,'SeafoamIslands_B4F','Islas Espuma · sótano 4',['surf','strength_use','seafoam_deep_calm'],'Desde Ciudad Fucsia, sigue las rutas 19 y 20 con Surf y entra por la boca oriental de las Islas Espuma. En el sótano 3 empuja dos rocas a los dos agujeros del extremo suroeste. Baja al sótano 4 y navega hacia el norte hasta el islote helado.'],
  [145,'Zapdos',50,'PowerPlant','Central de Energía',['surf'],'Desde la Ruta 9 entra en la Ruta 10. Antes de llegar al Túnel Roca, navega por el río hacia el sur hasta la entrada de la Central de Energía. Sigue los pasillos hasta la sala del noroeste.'],
  [146,'Moltres',50,'MtEmber_Summit','Monte Ascuas · cima',['badge7','surf','strength_use'],'Con la Medalla Volcán toma el ferry de Carmín a Isla Prima. Recorre el Camino Candente hacia el norte con Surf, atraviesa el monte y despeja las rocas de la cima con Fuerza. El Balneario Ascuas entrega Golpe Roca, útil en el camino.'],
  [150,'Mewtwo',70,'CeruleanCave_B1F','Cueva Celeste · sótano',['surf','network_repaired'],'Tras la Liga, consigue la Pokédex Nacional. Lleva a Celio el Rubí del Monte Ascuas y el Zafiro de las islas. Desde el Puente Pepita, baja el río con Surf hasta la Cueva Celeste; busca en el sótano al otro lado del lago. Si ya capturaste a Mewtwo en Isla Nueva, es el mismo ejemplar.']
 ];
 world.legendaries=[];
 for(const [species,name,level,sourceName,label,requires,route]of defs){
  const m=byName[sourceName],source=obj(m,name),id='legend_'+species,captureFlag=species===150?'mewtwo_owned':'legend_caught_'+species;
  m.name=label;
  add(m,source,{id,name,role:'wild',hideWhen:captureFlag,data:{key:'legendary',species,level,captureFlag,requires,route,team:[[species,level]],sight:0}});
  world.legendaries.push({species,name,level,map:m.id,npc:id,location:label,captureFlag,requires,route});
 }
 const names={CeruleanCave_1F:'Cueva Celeste · planta baja',CeruleanCave_2F:'Cueva Celeste · piso superior',MtEmber_Exterior:'Monte Ascuas',OneIsland_KindleRoad:'Camino Candente',FiveIsland:'Isla Inta',SixIsland:'Isla Exta',FiveIsland_Meadow:'Prado Isla Inta',FiveIsland_RocketWarehouse:'Almacén Rocket',SixIsland_RuinValley:'Valle Ruinas',SixIsland_DottedHole_1F:'Cueva Punteada · entrada',SixIsland_DottedHole_SapphireRoom:'Cueva Punteada · cámara del Zafiro',SixIsland_WaterPath:'Vía Acuática',FiveIsland_Harbor:'Isla Inta · puerto',SixIsland_Harbor:'Isla Exta · puerto'};
 for(const [k,v]of Object.entries(names))if(byName[k])byName[k].name=v;
 // Mark the individual chambers for boulder simulation and separate real holes from ladders.
 for(const [stage,k]of ['SeafoamIslands_1F','SeafoamIslands_B1F','SeafoamIslands_B2F','SeafoamIslands_B3F','SeafoamIslands_B4F'].entries()){
  const m=byName[k],raw=native[m.native.id],boulders=raw.events.objects.filter(o=>o.symbols.graphics_id==='OBJ_EVENT_GFX_PUSHABLE_BOULDER');
  m.seafoam={stage,stones:boulders.filter(o=>o.symbols.script==='EventScript_StrengthBoulder').map(o=>[o.x,o.y]),landed:boulders.filter(o=>o.symbols.script==='0x0').map(o=>[o.x,o.y]),holes:raw.warps.filter(w=>w.sourceCell.behavior===102).map(w=>[w.x,w.y])};
  m.blockers=m.blockers.filter(b=>!boulders.some(o=>o.x===b.x&&o.y===b.y));
 }
 const cave=byName.CeruleanCity,guard=obj(cave,'CeruleanCaveGuard');
 add(cave,guard,{id:'cerulean_cave_guard',role:'talk',name:'Guardián de la cueva',hideWhen:'network_repaired',data:{lines:['En la Cueva Celeste viven Pokémon muy poderosos. Regresa tras ser campeón y ayudar a Celio a reparar la Máquina de Redes de Isla Prima con el Rubí y el Zafiro.']}});
 const entrances=[...cave.portals,...cave.doors].filter(d=>d.to===byName.CeruleanCave_1F.id);
 if(!entrances.length)throw Error('No Cerulean Cave entrance');entrances.forEach(d=>d.gate='network_repaired');
 const holes=[
  ['SixIsland_RuinValley','SixIsland_DottedHole_1F','sapphire_door',856,'Inscripción en braille','cut_sapphire_door','Cueva Punteada'],
  ['FiveIsland_Meadow','FiveIsland_RocketWarehouse','sapphire_seen',687,'Puerta del almacén','rocket_password','Almacén Rocket']
 ];
 for(const [from,to,flag,tile,name,key,dungeon]of holes){
  const m=byName[from],d=byName[to],raw=native[m.native.id],warp=raw.warps.find(w=>w.destinationId===d.native.id);
  if(!warp?.arrival)throw Error('Missing '+dungeon+' entrance');
  m.npcs.push({id:key,x:warp.x,y:warp.y,homeX:warp.x,homeY:warp.y,dir:'down',role:'quest',staticObject:true,look:'pc',name,data:{key},hideWhen:flag});
  (m.nativeChanges||=[]).push({requires:[flag],unless:[],cells:[[warp.x,warp.y,tile,0]]});
  const possible=[warp.arrival,{x:warp.arrival.x,y:warp.arrival.y-1},{x:warp.arrival.x,y:warp.arrival.y+1}];
  const at=possible.find(p=>![2,3,7,8,10].includes(d.grid[p.y]?.[p.x])&&d.grid[p.y]?.[p.x]!=null&&!d.npcs.some(n=>n.x===p.x&&n.y===p.y));
  if(!at)throw Error('No landing '+to);
  m.doors.push({x:warp.x,y:warp.y,w:1,h:1,dir:'up',to:d.id,tx:at.x,ty:at.y,gate:flag,nativeWarp:warp.index,arrivalDir:'up'});
 }
 // Keep the route through the four braille holes, not the return ladder at the
 // side of the entrance room. After collecting the clue the ladder works both ways.
 const top=byName.SixIsland_DottedHole_1F,chamber=byName.SixIsland_DottedHole_SapphireRoom;
 for(const d of [...top.portals,...top.doors])if(d.to===chamber.id)d.gate='sapphire_seen';
 const visit=obj(chamber,'Sapphire');
 add(chamber,visit,{id:'sapphire_sighting',name:'Zafiro',look:'sapphire_crystal',role:'quest',hideWhen:'sapphire_seen',data:{key:'sapphire_sighting',groundModel:'sapphire'}});
 const ware=byName.FiveIsland_RocketWarehouse;
 for(const i of [2,3,4,5]){const raw=native[ware.native.id].events.objects[i],row=objects.find(t=>t.nativeMapId===ware.native.id&&t.eventIndex===i),tr=roster[row.initialTrainerId],gid=i===5?'sapphire_recovered':ware.id+'_native_'+raw.localId;
  const requires=i===5?['sapphire_seen',ware.id+'_native_4']:i===3?[ware.id+'_native_3']:['sapphire_seen'];
  add(ware,raw,{id:gid,name:i===5?'Científico Gil':i===4?'Recluta Rocket':'Admin. Rocket',role:'trainer',hideWhen:i===5?undefined:'frlg_01_114_native_4',data:{team:tr.team.map(p=>[p.speciesId,p.level]),nativeTrainer:tr.id,trainerPic:tr.trainerPicId,trainerClass:tr.classSymbol,requires,maxWins:1,sight:i===5?0:row.sight,quote:i===5?'¿Has llegado hasta mi mesa? ¡Veamos si de verdad mereces el Zafiro!':row.introSpanish,after:i===5?'Toma el Zafiro. Celio te espera en el Centro Pokémon de Isla Prima.':row.defeatSpanish}});
 }
 // Rebuild once here: the other compiler pass has already indexed the world.
 world.storyAnchors=Object.fromEntries(Object.values(world.maps).filter(m=>!m.aliasOf).flatMap(m=>m.npcs.map(n=>[n.id,{map:m.id,x:n.x,y:n.y}])));
 return world.legendaries;
};
