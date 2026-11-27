// Only a successful capture claims a stationary legendary. Escaping or losing
// keeps it reachable; the personal flag is also used by the field sprite.
export const legendaryGateText={
 seafoam_deep_calm:'La corriente rodea el islote. Con Fuerza, empuja dos rocas a los dos agujeros del suroeste del sótano 3 de las Islas Espuma.',
 network_repaired:'Muestra 60 especies a Oak tras la Liga y tu visita a Isla Prima. Entrega a Celio el Rubí del Monte Ascuas y el Zafiro que custodia el Almacén Rocket.',
 sapphire_door:'Examina la inscripción de la Cueva Punteada con Corte y el Pase Arcoíris.',
 sapphire_seen:'El Zafiro está bajo los cuatro pisos de la Cueva Punteada en Isla Exta: norte, oeste, este y sur.',
 frlg_01_114_native_3:'La administradora Rocket vigila primero el corredor del almacén; véncela para abrirte paso.',
 frlg_01_114_native_4:'Derrota al segundo administrador Rocket del almacén antes de alcanzar al científico.'
};
export function legendaryEncounter(ctx,n){
 if(n.data?.key!=='legendary')return null;
 const {species,level,captureFlag}=n.data;
 if(ctx.progress[captureFlag])throw Error(n.name+' ya fue capturado en tu partida.');
 return {kind:'wild',name:n.name,team:[[species,level]],flag:null,captureFlag,legendary:true,habitat:n.name==='Zapdos'?'building':'cave'};
}
export function legendaryJournal(world,p){return (world.legendaries||[]).map(l=>({...l,caught:!!p[l.captureFlag]}));}
export function legendaryInteraction(ctx,n,canCut){
 const f=ctx.progress,k=n.data?.key;
 if(k==='cut_sapphire_door'){
  if(!f.rainbow)return 'Las letras braille de la puerta esconden una pista. Primero lleva el Rubí a Celio para recibir el Pase Arcoíris.';
  if(!f.icefall_rescued&&!f.sapphire_seen&&!f.network_repaired)return 'El investigador bloquea la entrada. Ayuda primero a Lorelei en la gruta de la Cueva Glaciada, en Isla Quarta.';
  if(!canCut)return 'Las letras braille dicen «Corte». Usa Corte y la Medalla Cascada para abrir la entrada.';
  f.sapphire_door=true;return '¡Corte! La inscripción se separa y la entrada de la Cueva Punteada queda abierta. Desciende por los agujeros: norte, oeste, este y sur.';
 }
 if(k==='rocket_password')return 'El almacén tiene dos contraseñas. Busca el Zafiro en Isla Exta: el científico conoce la segunda.';
 if(k==='sapphire_sighting'){
  if(!f.rainbow||!f.sapphire_door)return 'Un extraño mecanismo protege el Zafiro. Habla primero con Celio.';
  f.sapphire_seen=true;return '¡El científico Gil te arrebata el Zafiro! Antes de huir revela la contraseña del Almacén Rocket en el Prado de Isla Inta. Síguelo para recuperar la gema.';
 }
 if(k==='celio'&&f.rainbow){
  if(f.network_repaired)return '¡La Máquina de Redes funciona! La Cueva Celeste está abierta. Allí te espera Mewtwo si aún no lo has capturado en Isla Nueva.';
  if(f.sapphire_recovered){f.network_repaired=true;return '¡El Zafiro encaja junto al Rubí! Celio repara la Máquina de Redes. El guardián de la Cueva Celeste ya permitirá el paso.';}
  if(f.sapphire_seen)return 'Gil huyó al Almacén Rocket del Prado de Isla Inta. Recupera allí el Zafiro y tráelo a esta máquina.';
  return 'El Rubí ya está instalado. Toma el ferry a Isla Exta y busca la Cueva Punteada en el Valle Ruinas. Su puerta guarda una inscripción para Corte.';
 }
}
