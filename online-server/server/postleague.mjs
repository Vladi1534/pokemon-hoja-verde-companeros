import rematches from './data/league-rematches.json' with {type:'json'};
import {items} from './creatures.mjs';
export function rematchParty(starter,round){return round<4?rematches.leaders[round]:rematches.rivalByPlayerStarter?.[starter]||rematches.rivals?.[starter];}
export function postleagueObjective(s){
 const f=s.progress,member=s.members?.[0],chapter=(id,title,map,npc,text)=>[id,title,map,npc,text];
 if((f.hall_completed||0)<(f.league_clears||1))return chapter('hall_completed','Tu equipo, en el Salón de la Fama','frlg_01_80','hall_professor_oak','Registra al equipo campeón con Oak en el Salón de la Fama y vuelve a Pueblo Paleta.');
 if(!f.national&&!f.rainbow){
  if(!f.sevii_delivery)return chapter('sevii_delivery','El encargo de Bill','oneisland_center','post_bill','Toma el ferry de Carmín a Isla Prima. Bill te entregará un meteorito para el padre de Perdida en Isla Secunda.');
  if(!f.lostelle_rescued)return chapter('lostelle_rescued','Perdida en el Bosque Baya','frlg_01_109','lostelle','Habla con su padre en Isla Secunda. En Isla Tera, enfrenta a los cuatro motoristas y busca a Perdida al noroeste del Bosque Baya.');
  if(!f.sevii_reunited)return chapter('sevii_reunited','La familia reunida','frlg_33_00','lostelle_father','Devuelve a Perdida con su padre en Isla Secunda y entrégale el meteorito de Bill.');
  return chapter('national','La Pokédex Nacional','pallet_lab','pallet_lab_oak','Muestra a Oak 60 especies capturadas de Kanto. Llevas '+Object.keys(member?.caught||{}).filter(id=>+id<=151).length+' de 60; una evolución también cuenta como especie nueva.');
 }
 if(!f.rainbow)return chapter('rainbow','El Rubí de Celio','oneisland_center','oneisland_center_celio','Investiga la cueva oriental del Monte Ascuas, vence a los dos Rocket y baja hasta el Rubí. Entrégaselo a Celio para recibir el Pase Arcoíris.');
 if(!f.icefall_rescued&&!f.sapphire_seen&&!f.network_repaired)return chapter('icefall_rescued','Lorelei necesita ayuda','frlg_01_113','icefall_rescued','En Isla Quarta, encuentra la MO07 en Cueva Glaciada, enseña Cascada y remonta el salto de agua. Ayuda a Lorelei contra los Rocket.');
 if(!f.sapphire_seen&&!f.sapphire_recovered&&!f.network_repaired)return chapter('sapphire_seen','La inscripción de la Cueva Punteada','frlg_01_120','sapphire_sighting','Toma el ferry a Isla Exta, cruza el Valle Ruinas y usa Corte en la puerta inscrita. Sigue los agujeros: norte, oeste, este, sur.');
 if(!f.sapphire_recovered&&!f.network_repaired)return chapter('sapphire_recovered','El Zafiro robado','frlg_01_114','sapphire_recovered','El científico huyó al Almacén Rocket de Isla Inta. Supera el laberinto de cintas, derrota a los administradores y recupera la gema.');
 if(!f.network_repaired)return chapter('network_repaired','La Máquina de Redes','oneisland_center','oneisland_center_celio','Lleva el Zafiro a Celio en Isla Prima. Se abrirá la Cueva Celeste y el Alto Mando preparará su revancha.');
 if(!f.league_rematch_won)return chapter('league_rematch_won','El nuevo Alto Mando','indigo_arena','indigo_arena_league','Vuelve a la Liga: los cinco equipos han cambiado. Sus Pokémon alcanzan los niveles 63–75. Prepara seis compañeros y suficientes objetos.');
 if(!f.mewtwo_owned)return chapter('mewtwo_owned','El Pokémon de la Cueva Celeste','frlg_01_74','legend_150','Consulta Legendarios en el mapa. Entra con Surf en la Cueva Celeste y busca a Mewtwo en el sótano.');
 return chapter('postgame_complete','Kanto sigue vivo','pallet_lab','pallet_lab_oak','Explora las siete islas, busca los legendarios en el Pokégear, descifra las cámaras Tanoby, cría Pokémon o invita a tus amigos. Puedes volver a desafiar la Liga.');
}
export function postleagueInteract(ctx,m,n){
 const f=ctx.progress,k=n.data?.key;
 if(k==='post_bill'){f.oneisland=true;if(f.sevii_reunited)return '¡Perdida está a salvo! Ahora habla con Oak y muéstrale sesenta especies de Kanto para ampliar tu Pokédex. Celio continuará su investigación contigo.';
  f.sevii_delivery=true;return '¡Bienvenido a las Islas Sete! Lleva este Meteorito a mi amigo, el padre de Perdida, en el salón recreativo de Isla Secunda. El ferry te lleva allí; si falta su hija, investiga en Isla Tera.';}
 if(k==='lostelle_father'){if(!f.lostelle_rescued){f.lostelle_search=true;return '¡Mi hija Perdida no ha regresado! Fue a recoger bayas al Bosque Baya, en Isla Tera. Por favor, búscala. Un grupo de motoristas está causando problemas en la ciudad.';}
  if(!f.sevii_delivery)return '¡Gracias por salvar a mi hija! Bill dijo que traías un paquete para mí. Habla con él en el Centro Pokémon de Isla Prima.';
  if(!f.sevii_reunited){f.sevii_reunited=true;m.bag.moonstone=(m.bag.moonstone||0)+1;return '¡Perdida está a salvo! Gracias por traer también el Meteorito. Toma esta Piedra Lunar. Bill te espera en Isla Prima y Oak puede ayudarte a continuar con tu Pokédex.';}
  return '¡Nuestra familia te debe mucho! Perdida ya puede ir a recoger bayas sin miedo.';}
 if(k==='lostelle'){if(!f.lostelle_rescued)return {service:'lostelle',npc:n.id,text:'¡Tengo miedo! Un Hypno salvaje se acerca. ¿Me ayudas?'};return 'Gracias por ayudarme. Mi padre está en Isla Secunda.';}
 if(k==='post_lorelei')return f.icefall_rescued?'Los Rocket revelaron que llevan a los Pokémon al Almacén de Isla Inta. Investiga primero la inscripción de la Cueva Punteada en Isla Exta.':'Estos Rocket están robando Pokémon. Yo protegeré a los pequeños; tú enfréntate al recluta de la izquierda.';
 return undefined;
}
export function afterStoryBattle(ctx,m,enc,result){
 const f=ctx.progress;if(enc.storyKey==='lostelle'&&['victory','captured'].includes(result)){
  f.lostelle_rescued=true;if(!m.rewards.lostelle_berry){const key=items.berry_iapapa?'berry_iapapa':items.iapapaberry?'iapapaberry':null;if(key)m.bag[key]=(m.bag[key]||0)+1;m.rewards.lostelle_berry=true;}
  Object.assign(m.position,{map:'frlg_33_00',x:6,y:6,fx:6,fy:7,dir:'up',fdir:'up',notice:'Acompañaste a Perdida de vuelta a Isla Secunda. Su padre quiere darte las gracias.'});delete m.motion;delete m.spotted;m.travelGrace=3;
 }
 if(enc.kind==='league'&&enc.round===4&&enc.rematch&&result==='victory')f.league_rematch_won=true;
}
