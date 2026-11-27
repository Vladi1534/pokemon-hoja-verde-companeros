import source from './data/field-items.json' with {type:'json'};
// Spread first, then the established adventure/service/battle catalogue, so
// existing consumable rules and prices always take precedence.
export const fieldItems=source.catalog;
export function collectFieldItem(state,member,target,catalog){
 if(member.rewards[target.id])return 'Ya recogiste este objeto.';
 if(target.coins){
  if(!state.progress.coin_case)throw Error('Necesitas el Monedero para guardar estas fichas. Lo tiene un cliente del restaurante de Azulona.');
  if((member.coins||0)+target.qty>9999)throw Error('Tu Monedero no tiene espacio para estas fichas. Puedes volver después.');
  member.coins=(member.coins||0)+target.qty;
 }else{
  if(!catalog[target.key])throw Error('Objeto no disponible.');
  if((member.bag[target.key]||0)+target.qty>9999)throw Error('No hay espacio para más unidades de este objeto.');
  if(target.progressFlag){state.progress[target.progressFlag]=true;member.bag[target.key]=1;}
  else member.bag[target.key]=(member.bag[target.key]||0)+target.qty;
 }
 member.rewards[target.id]=true;
 return (target.hidden?'¡Encontraste un objeto oculto! ':'¡Has encontrado un objeto! ')+target.qty+' × '+(target.coins?'fichas':catalog[target.key].name)+'. '+(target.coins?'Las guardaste en el Monedero.':'Lo guardaste en tu mochila.');
}
export function pickupInReach(position,target){const distance=Math.abs(position.x-target.x)+Math.abs(position.y-target.y);return target.underfoot?distance===0:distance===1;}
