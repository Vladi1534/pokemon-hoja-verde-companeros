import {pillarPlan} from './flight-pillars.mjs';
import {hmData,flyDestinations,flyRegion,hasVisited,recordVisit,migrateVisits} from './field-records.mjs';
export const machineMoves={cut:15,fly:19,surf_lesson:57,strength:70,flash:148,rock_smash:249,waterfall:127};
const badges={cut:2,fly:3,surf_lesson:5,strength:4,flash:1,rock_smash:6,waterfall:7};
const labels={cut:'Corte',fly:'Vuelo',surf_lesson:'Surf',strength:'Fuerza',flash:'Destello',rock_smash:'Golpe Roca',waterfall:'Cascada'};
const badgeNames=['','Roca','Cascada','Trueno','Arcoíris','Alma','Pantano','Volcán'];
export const fieldMoveIds=m=>m.party.filter(p=>!p.eggSteps&&p.hp>0).flatMap(p=>p.moves.map(v=>v.id));
export function machineAllows(q,id){return (hmData.learnsets[String(q.species)]||[]).includes(id);}
export function fieldReason(progress,known,key){
 if(!progress[key])return 'Aún no tienes la MO de '+labels[key]+'.';
 if(!progress['badge'+badges[key]])return 'Necesitas la Medalla '+badgeNames[badges[key]]+' para usar '+labels[key]+' fuera de combate.';
 if(!(known||[]).includes(machineMoves[key])&&!progress['legacy_field_'+key])return 'Enseña '+labels[key]+' a un Pokémon compatible y llévalo en el equipo con PS.';
 return '';
}
export function prepareField(m,world,progress){
 if(!m.fieldRevision){
  // Keep pre-3.4 field licences. Never overwrite a move or grant Fly/Flash/Waterfall.
  for(const k of ['cut','surf_lesson','strength','rock_smash'])if(progress[k]&&progress['badge'+badges[k]])progress['legacy_field_'+k]=true;
  migrateVisits(progress,world,m);m.fieldRevision=1;
 }
 recordVisit(progress,world,m.position.map);
}
export function flightPlan(m,world,progress){
 const marks=pillarPlan(m,world);
 const region=flyRegion(world,m.position.map)||(marks.atPillar?'kanto':null);
 const reason=fieldReason(progress,fieldMoveIds(m),'fly')||(!region?(marks.pillar?.near?'Marca el pilar para volar desde aquí.':'Sal a un lugar al aire libre o acércate a un pilar marcado.'):'');
 return {...marks,reason,region,destinations:flyDestinations.map(({map,name,x,y,mapX,mapY,section})=>({map,name,x,y,mapX,mapY,section,visited:hasVisited(progress,map)}))};
}
export function performFlight(ctx,m,world,destination){
 const plan=flightPlan(m,world,ctx.progress);
 if(plan.reason)throw Error(plan.reason);
 const pillar=plan.pillars.find(p=>p.id===destination);
 const d=pillar||plan.destinations.find(d=>d.map===destination);
 if(!pillar&&!d?.visited)throw Error('Visita ese destino antes de volar hasta él.');
 if(!pillar&&!plan.atPillar&&d.section!==plan.region)throw Error('Ese destino pertenece a otra carta aérea. Usa el barco para cambiar de archipiélago.');
 if(m.position.map===d.map&&m.position.x===d.x&&m.position.y===d.y)throw Error('Ya estás en ese punto de aterrizaje.');
 // Mutate only this traveler. Keep the network sequence, discard old motion and warp state.
 Object.assign(m.position,{map:d.map,x:d.x,y:d.y,fx:pillar?.fx??d.x,fy:pillar?.fy??d.y,fdir:pillar?.dir||'down',dir:pillar?.dir||'down'});
 delete m.position.returnWarp;delete m.position.notice;delete m.motion;delete m.spotted;
 m.cycling=false;m.travelGrace=3;m.wildGrace=Math.max(3,m.wildGrace||0);m.wildDistance=0;
 recordVisit(ctx.progress,world,m.position.map);return 'Aterrizaste en '+(pillar?d.site:d.name)+'.';
}
