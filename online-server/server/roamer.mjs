import {createMon,heal,rng,species} from './creatures.mjs';
export const roamerSpecies=starter=>({1:244,4:245,7:243}[starter]);
const routes=world=>Object.values(world.maps).filter(m=>!m.aliasOf&&/^Route(?:[1-9]|1[0-9]|2[0-5])$/.test(m.native?.name)&&m.encounters?.land_mons?.length);
export function prepareRoamer(m,world,progress){
 if(!progress.network_repaired||progress.roamer_caught)return;
 if(!m.roamer){const all=routes(world),map=all.find(q=>q.native.name==='Route2')||all[0];m.roamer={map:map.id,seen:false,mon:createMon(roamerSpecies(m.starter),50,'wild')};}
}
export function moveRoamer(m,world,progress,random=rng){
 prepareRoamer(m,world,progress);if(!m.roamer||progress.roamer_caught)return;
 const all=routes(world),near=all.find(q=>q.id===m.position.map);
 // The roaming encounter keeps its own Pokémon; maps change, not its IVs/HP.
 m.roamer.map=near&&random(4)===0?near.id:all[random(all.length)].id;
}
export function roamingEncounter(m,world,progress,map,method,random=rng){
 prepareRoamer(m,world,progress);const r=m.roamer;
 if(!r||progress.roamer_caught||method!=='land_mons'||r.map!==map.id||random(4)!==0)return null;
 r.seen=true;if(r.mon.hp<=0)heal(r.mon);
 return {kind:'wild',name:species(r.mon.species).name+' errante',team:[[r.mon.species,r.mon.level]],roamer:true,roamerMon:structuredClone(r.mon),captureFlag:'roamer_caught',habitat:'grass'};
}
export function roamingJournal(m,world,progress){
 if(!m?.roamer)return [];
 const r=m.roamer,loc=world.maps[r.map]?.name||'una ruta de Kanto';
 return [{species:r.mon.species,name:species(r.mon.species).name+' errante',level:50,caught:!!progress.roamer_caught,route:progress.roamer_caught?'Tu encuentro errante ya forma parte de tu equipo.':'Última señal del Pokégear: '+loc+'. Recorre su hierba alta; puede cambiar de ruta al viajar. Conserva los PS, estado, IV y naturaleza entre encuentros. Si se debilita, podrás volver a encontrarlo.'}];
}
