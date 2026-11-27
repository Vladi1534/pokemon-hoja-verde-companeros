const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
module.exports=function(world){
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../assets/leafgreen-world/runtime-world.json.gz')))).maps;
 const story=require('../online-server/server/data/sevii-story.json'),maps=Object.values(world.maps).filter(m=>m.native&&!m.aliasOf&&!m.extension),byName=Object.fromEntries(maps.map(m=>[m.native.name,m]));
 const gfx=require('../assets/native-npcs/manifest.json').graphics;
 function npc(name,index,id,role,label,data={},hideWhen){
  const m=byName[name],o=raw[m.native.id].events.objects[index];if(!o)throw Error('Missing post-story actor '+name+index);
  const prev=m.npcs.find(n=>n.nativeIndex===index)||m.npcs.find(n=>n.x===o.x&&n.y===o.y);
  const next={id,x:o.x,y:o.y,homeX:o.x,homeY:o.y,name:label,dir:'down',role,look:gfx[o.symbols.graphics_id]?.key||'native_man',nativeIndex:index,nativeGraphic:o.symbols.graphics_id,nativeScript:o.symbols.script,data,...hideWhen?{hideWhen}:{}};
  if(prev)Object.assign(prev,next);else m.npcs.push(next);return next;
 }
 npc('OneIsland_PokemonCenter_1F',1,'post_bill','quest','Bill',{key:'post_bill'});
 npc('TwoIsland_JoyfulGameCorner',0,'lostelle_father','quest','Padre de Perdida',{key:'lostelle_father'});
 npc('ThreeIsland_BerryForest',0,'lostelle','quest','Perdida',{key:'lostelle'},'lostelle_rescued');
 for(let i=0;i<4;i++){const tr=story.bikers[i];npc('ThreeIsland',i+2,'island_biker_'+i,'trainer',i===3?'Motorista Guille':'Motorista Quique',{team:tr.team,sets:tr.sets,trainerPic:tr.trainerPic,key:'sevii_biker',sight:0,maxWins:1,requires:i?['island_biker_'+(i-1)]:[],quote:i===3?'¡Yo soy el jefe de esta banda!':'¡Este pueblo es nuestro!',after:'De acuerdo, nos iremos de Isla Tera.'},'island_biker_3');}
 for(const i of [6,7,13])npc('ThreeIsland',i,'island_biker_extra_'+i,'talk','Motorista',{lines:['El jefe de nuestra banda está en la plaza. Si quieres que nos vayamos, tendrás que vencer a los cuatro.']},'island_biker_3');
 npc('FourIsland_IcefallCave_Back',2,'post_lorelei','quest','Lorelei',{key:'post_lorelei'});
 for(const i of [0,1])npc('FourIsland_IcefallCave_Back',i,'icefall_extra_'+i,'talk','Recluta Rocket',{lines:['¡La jefa no nos dejará ir tan fácilmente!']},'icefall_rescued');
 npc('FourIsland_IcefallCave_Back',3,'icefall_rescued','trainer','Recluta Rocket',{key:'icefall_battle',team:story.icefall.team,sets:story.icefall.sets,trainerPic:109,requires:['rainbow'],maxWins:1,sight:0,quote:'¡No te metas en los negocios del Team Rocket!',after:'Llevamos los Pokémon al Almacén de Isla Inta… ¡no nos sigas!'},'icefall_rescued');
 // The existing reference marker is not a third invented Rocket battle.
 const ember=byName.MtEmber_Exterior;ember.npcs=ember.npcs.filter(n=>n.id!=='ember_rocket');
 const beth=require('../assets/leafgreen-world/native-trainers.json').trainers[597];npc('MtEmber_Exterior',5,'ember_native_6','trainer','Campista Beth',{nativeTrainer:597,trainerPic:beth.trainerPicId,team:beth.team.map(p=>[p.speciesId,p.level]),sight:3,maxWins:3,quote:'¿Sabes cómo se forman las cuevas en el interior de los volcanes?',after:'¡Eres increíble!'});
 for(const [i,tr] of story.ember.entries())npc('MtEmber_Exterior',i+1,'ruby_rocket_'+i,'trainer','Recluta Rocket',{key:'ruby_rocket',team:tr.team,sets:tr.sets,trainerPic:109,requires:i?['national','ruby_rocket_0']:['national'],maxWins:1,sight:0,quote:'¡Esta cueva tiene un tesoro que el Team Rocket necesita!',after:i?'¡Está bien! La contraseña es «Aron ama a Nora».':'No podrás detener a mi compañero.'},'ruby_rocket_1');
 for(const p of [...ember.portals,...ember.doors])if(world.maps[p.to]?.native?.name==='MtEmber_RubyPath_1F')p.gate='ruby_rocket_1';
 const warehouse=byName.FiveIsland_RocketWarehouse;(warehouse.nativeChanges||=[]).push({requires:['frlg_01_114_native_3'],unless:[],cells:[[26,20,672,0,86],[27,20,672,0,86]]});
 // Store event tiles and original teams with the actors, not ad hoc level bonuses.
 for(const m of maps)for(const n of m.npcs)if(n.data?.nativeTrainer){const tr=story.warehouse.find(t=>t.trainerId===n.data.nativeTrainer);if(tr)n.data.sets=tr.sets;}

 const hall=Object.values(world.maps).find(m=>!m.aliasOf&&m.native?.name==='PokemonLeague_HallOfFame');
 if(!hall)throw Error('Missing Hall of Fame');
 hall.name='Salón de la Fama';
 hall.npcs.push({id:'hall_professor_oak',x:6,y:4,homeX:6,homeY:4,dir:'down',name:'Profesor Oak',look:'oak',role:'quest',data:{key:'hall_ceremony'}});
 // This tile is the cartridge's arrival anchor. Credits perform the return;
 // the manual portal is a recovery path to Pallet for players who skip the UI.
 const home=world.maps.pallet.arrival;
 hall.portals=hall.portals.map(d=>({...d,dir:'down',nativeExit:true,to:'pallet',tx:home.x,ty:home.y,gate:'champion',arrivalDir:'down',hallReturn:true}));
 const names={TwoIsland:'Isla Secunda',ThreeIsland:'Isla Tera',FourIsland:'Isla Quarta',FiveIsland:'Isla Inta',SixIsland:'Isla Exta',SevenIsland:'Isla Sétima',FourIsland_IcefallCave_Entrance:'Cueva Glaciada · entrada',FourIsland_IcefallCave_1F:'Cueva Glaciada · primera planta',FourIsland_IcefallCave_B1F:'Cueva Glaciada · sótano',FourIsland_IcefallCave_Back:'Cueva Glaciada · gruta profunda',ThreeIsland_BerryForest:'Bosque Baya',ThreeIsland_BondBridge:'Puente Unión',TwoIsland_CapeBrink:'Cabo Extremo',SevenIsland_SevaultCanyon:'Cañón Sétano'};
 for(const m of Object.values(world.maps))if(names[m.native?.name])m.name=names[m.native.name];
 world.storyAnchors=Object.fromEntries(Object.values(world.maps).filter(m=>!m.aliasOf).flatMap(m=>m.npcs.map(n=>[n.id,{map:m.id,x:n.x,y:n.y}])));
};
