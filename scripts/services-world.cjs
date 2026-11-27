// Give imported residents their services without changing native map geometry.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
module.exports=function(world){
 const source=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../assets/leafgreen-world/runtime-world.json.gz')))).maps;
 const maps=Object.values(world.maps).filter(m=>!m.aliasOf&&!m.extension),byName=Object.fromEntries(maps.map(m=>[m.native.name,m]));
 const assign=(m,index,role,name,data)=>{const n=m.npcs.find(n=>n.nativeIndex===index);if(!n)throw Error('Missing service '+m.id+':'+index);Object.assign(n,{role,name,data:{...n.data,...data}});return n;};
 for(const m of maps){
  const name=m.native.name;
  const floor=/DepartmentStore_(\d)F/.exec(name);if(floor)m.name='Grandes Almacenes · '+floor[1]+'.º piso';if(name==='CeladonCity_DepartmentStore_Roof')m.name='Grandes Almacenes · Azotea';if(name==='CeladonCity_GameCorner_PrizeRoom')m.name='Casino · Sala de premios';if(name==='CeruleanCity_BikeShop')m.name='Tienda de bicicletas';
  for(const n of m.npcs){const obj=source[m.native.id]?.events.objects[n.nativeIndex];if(obj)n.nativeScript=obj.symbols?.script;}
  const rawMap=source[m.native.id],rocks=rawMap.events.objects.filter(o=>o.symbols.script==='EventScript_RockSmash');
  if(rocks.length)m.smashRocks=rocks.map(o=>({id:m.id+'_smash_'+o.index,x:o.x,y:o.y}));
  if(name==='Route2_EastBuilding')assign(m,1,'service','Ayudante de Oak',{key:'flash_gift'});
  if(name==='OneIsland_KindleRoad_EmberSpa')assign(m,4,'service','Maestro de Golpe Roca',{key:'rock_smash'});
  if(name==='SevenIsland_SevaultCanyon_TanobyKey')m.stonePuzzle={stones:rawMap.events.objects.filter(o=>o.symbols.script==='EventScript_StrengthBoulder').map(o=>[o.x,o.y]),targets:rawMap.events.coordinates.filter(o=>o.symbols.script?.includes('Switch')).map(o=>[o.x,o.y])};
  const rod={VermilionCity_House1:'old_rod',FuchsiaCity_House2:'good_rod',Route12_FishingHouse:'super_rod'}[name];if(rod)assign(m,0,'service','Gurú de la pesca',{key:'fishing_rod',rod});
  if(name==='FuchsiaCity_SafariZone_Entrance')assign(m,1,'service','Guía de la Zona Safari',{key:'safari_rules'});
  if(/PokemonCenter_1F$/.test(name)){
   const joy=m.npcs.find(n=>n.role==='heal');if(!joy)throw Error('Center has no nurse '+m.id);
   // The next workstation is an open native tile behind the raised counter;
   // two tiles from Joy is a solid machine whose artwork has no occlusion.
   const y=joy.y,open=(x,y)=>m.grid[y]?.[x]!==undefined&&![2,3,7,10].includes(m.grid[y][x]);
   const stations=[joy.x+1,joy.x-1,joy.x+2,joy.x-2].filter(x=>open(x,y)&&m.native.behavior[y+1]?.[x]===0x80&&open(x,y+2));
   let x=stations.find(x=>!m.npcs.some(n=>n.x===x&&n.y===y));
   if(x===undefined){
    // Indigo's imported visitor used the spare workstation. Put that resident
    // on the public floor, with the two nurses behind the actual counter.
    x=stations.find(x=>m.npcs.some(n=>n.x===x&&n.y===y&&n.role==='talk'));
    const visitor=m.npcs.find(n=>n.x===x&&n.y===y&&n.role==='talk');
    if(visitor){const spots=[];for(let yy=y+2;yy<Math.min(m.h,y+6);yy++)for(let xx=Math.max(0,x-3);xx<Math.min(m.w,x+5);xx++)if(open(xx,yy)&&![...m.npcs,...m.doors,...m.portals,...m.signs].some(n=>n.x===xx&&n.y===yy))spots.push({x:xx,y:yy});
     const at=spots.find(v=>v.x!==x)||spots[0];if(!at)throw Error('No visitor position '+m.id);Object.assign(visitor,at,{homeX:at.x,homeY:at.y});}
   }
   if(x===undefined)throw Error('No accessible workstation beside Joy in '+m.id);
   m.npcs.push({id:m.id+'_nature_nurse',x,y,homeX:x,homeY:y,dir:'down',name:'Enfermera Iris',look:'native_nurse',nativeGraphic:'OBJ_EVENT_GFX_NURSE',role:'nature',data:{key:'nature'}});
  }
  for(const n of m.npcs.filter(n=>n.role==='shop')){
   n.data.stock=/ViridianCity/.test(name)?'early':/PewterCity/.test(name)?'pewter':/CeruleanCity/.test(name)?'cerulean':/Fuchsia|Cinnabar|Saffron|Indigo|Island/.test(name)?'late':'standard';
  }
  if(name==='CeruleanCity'){
   const raw=source[m.native.id].events,object=raw.objects.find(o=>o.symbols.graphics_id==='OBJ_EVENT_GFX_BLUE'),triggers=raw.coordinates.filter(o=>o.symbols?.var==='VAR_MAP_SCENE_CERULEAN_CITY_RIVAL').map(o=>({x:o.x,y:o.y}));
   if(object&&triggers.length){const id='cerulean_bridge_rival';m.npcs.push({id,x:object.x,y:object.y,homeX:object.x,homeY:object.y,dir:'down',look:'native_blue',nativeGraphic:'OBJ_EVENT_GFX_BLUE',name:'Azul',role:'trainer',hideWhen:id,data:{team:[[17,17],[63,16],[19,15],[5,18]],trainerPic:106,sceneTriggers:triggers,sight:0,quote:'¡Ahí estás! ¿También vas a ver a Bill? Antes quiero ver cuánto ha crecido tu equipo.',after:'Vas por buen camino. Bill vive más allá del puente. ¡A ver quién llega más lejos!'}});}
  }
  if(name==='Route1'){
   const native=m.npcs.find(n=>n.nativeIndex===0),old=m.npcs.find(n=>n.id==='route1_gift');
   if(old&&old!==native)m.npcs.splice(m.npcs.indexOf(old),1);
   Object.assign(native,{id:'route1_gift',role:'service',name:'Empleado de la Tienda',data:{key:'route1_potion'}});
  }
  if(name==='CeruleanCity_BikeShop')assign(m,0,'service','Dueño de la tienda de bicicletas',{key:'bicycle'});
  if(name==='VermilionCity_PokemonFanClub')assign(m,0,'service','Presidente del Club Pokémon',{key:'bike_voucher'});
  if(name==='CeladonCity_DepartmentStore_1F')assign(m,0,'service','Recepcionista',{key:'department_guide'});
  if(name==='CeladonCity_DepartmentStore_2F'){assign(m,1,'shop','Dependiente · Objetos',{stock:'department_items'});assign(m,2,'shop','Dependiente · MT',{stock:'department_tm'});}
  if(name==='CeladonCity_DepartmentStore_3F')assign(m,0,'tutor','Tutor de Contraataque',{move:68,key:'counter_tutor'});
  if(name==='CeladonCity_DepartmentStore_4F')assign(m,2,'shop','Dependiente · Piedras',{stock:'department_stones'});
  if(name==='CeladonCity_DepartmentStore_5F'){assign(m,2,'shop','Dependiente · Combate',{stock:'department_battle'});assign(m,3,'shop','Dependiente · Vitaminas',{stock:'department_vitamins'});}
  if(name==='CeladonCity_DepartmentStore_Roof'){
   assign(m,1,'service','Niña sedienta',{key:'thirsty_girl'});
   for(const b of source[m.native.id].events.background.filter(b=>b.symbols?.script?.endsWith('VendingMachine')))m.npcs.push({id:m.id+'_vending_'+b.x,x:b.x,y:b.y,homeX:b.x,homeY:b.y,name:'Máquina de bebidas',role:'shop',look:'pc',dir:'down',staticObject:true,data:{stock:'vending'}});
  }
  if(name==='CeladonCity_Restaurant')assign(m,3,'service','Cliente del restaurante',{key:'coin_case'});
  if(name==='CeladonCity_GameCorner'){
   assign(m,0,'service','Información del casino',{key:'casino_info'});assign(m,1,'casino','Vendedor de fichas',{service:'coins'});
   for(const [index,amount]of [[4,10],[7,20],[9,20]])assign(m,index,'service','Cliente del casino',{key:'coin_gift',amount});
   for(const b of source[m.native.id].events.background.filter(b=>/_SlotMachine\d+$/.test(b.symbols?.script||'')))m.npcs.push({id:m.id+'_slot_'+b.x+'_'+b.y,x:b.x,y:b.y,homeX:b.x,homeY:b.y,name:'Tragaperras',role:'casino',look:'pc',dir:'down',staticObject:true,data:{service:'slots'}});
  }
  if(name==='CeladonCity_GameCorner_PrizeRoom'){assign(m,2,'casino','Premios · Pokémon',{service:'prizes',prizeGroup:'pokemon'});assign(m,3,'casino','Premios · MT',{service:'prizes',prizeGroup:'machines'});assign(m,4,'casino','Premios · Objetos',{service:'prizes',prizeGroup:'items'});}
 }
 // The original voucher gives the bicycle before the cycling road is reached.
 for(const m of maps)for(const d of [...m.portals,...m.doors,...m.nativeConnections])if(world.maps[d.to]?.native?.name==='Route17')d.gate='bicycle';
 world.servicesRevision=1;
 world.storyAnchors=Object.fromEntries(Object.values(world.maps).filter(m=>!m.aliasOf).flatMap(m=>m.npcs.map(n=>[n.id,{map:m.id,x:n.x,y:n.y}])));
};
