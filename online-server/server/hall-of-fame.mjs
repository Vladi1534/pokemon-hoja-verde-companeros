import {heal,species,nickname} from './creatures.mjs';
const hallName='PokemonLeague_HallOfFame',champName='PokemonLeague_ChampionsRoom';
const count=f=>Math.max(1,Number(f.league_clears)||1);
export function hallRecords(raw){
 if(!Array.isArray(raw))return [];
 return raw.slice(-30).filter(r=>r&&Number.isInteger(r.clear)&&r.clear>0&&r.clear<=99999&&Array.isArray(r.team)&&r.team.length>0&&r.team.length<=6)
  .map(r=>({clear:r.clear,date:typeof r.date==='string'?r.date.slice(0,30):'',team:r.team.filter(q=>species(q.species)&&Number.isInteger(q.level)&&q.level>=1&&q.level<=100).map(q=>({species:q.species,level:q.level,name:typeof q.name==='string'?q.name.slice(0,30):species(q.species).name,gender:['F','M'].includes(q.gender)?q.gender:'N',clone:!!q.clone}))}));
}
export function recordChampions(m,progress){
 const clear=count(progress);m.hallOfFame=hallRecords(m.hallOfFame);
 let record=m.hallOfFame.find(r=>r.clear===clear);
 if(!record){record={clear,date:new Date().toISOString(),team:m.party.filter(q=>!q.eggSteps).map(q=>({species:q.species,level:q.level,name:q.nickname||species(q.species).name,gender:q.gender,clone:!!q.clone}))};m.hallOfFame.push(record);m.hallOfFame=m.hallOfFame.slice(-30);}
 return record;
}
export function hallView(ctx,m,world){
 const name=world.maps[m.position.map]?.native?.name,inHall=name===hallName,won=!!ctx.progress.champion,clear=count(ctx.progress);
 return {available:won&&(inHall||name===champName),inHall,pending:won&&(ctx.progress.hall_completed||0)<clear,clear,record:m.hallOfFame?.find(r=>r.clear===clear)||null,records:hallRecords(m.hallOfFame)};
}
export function hallAction(ctx,m,world,action){
 if(!['hall_enter','hall_return'].includes(action))return undefined;
 const v=hallView(ctx,m,world);if(!v.available)throw Error('El registro está reservado al campeón, en la sala final de la Liga.');
 const record=recordChampions(m,ctx.progress);
 if(action==='hall_enter'){
  const room=Object.values(world.maps).find(q=>q.native?.name===hallName&&!q.aliasOf);
  Object.assign(m.position,{map:room.id,x:5,y:7,fx:5,fy:8,dir:'up',fdir:'up'});
 }else{
  const home=world.maps.pallet.arrival;
  Object.assign(m.position,{map:'pallet',x:home.x,y:home.y,fx:home.x,fy:home.y+1,dir:'down',fdir:'down',notice:'¡Bienvenido a casa, campeón! Tu siguiente aventura empieza con el profesor Oak.'});
  ctx.progress.hall_completed=Math.max(ctx.progress.hall_completed||0,record.clear);
  m.party.forEach(heal);m.lastCenter={map:'pallet',...home,dir:'down'};ctx.league=0;
 }
 delete m.position.returnWarp;delete m.motion;delete m.spotted;m.travelGrace=3;m.wildGrace=7;m.wildDistance=0;m.cycling=false;
 return action==='hall_enter'?'Profesor Oak: tu equipo merece un lugar en el Salón de la Fama.':'Tu equipo quedó registrado. Has regresado a Pueblo Paleta.';
}
