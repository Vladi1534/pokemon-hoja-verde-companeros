// Box positions are trainer-owned. Preserve order for legacy saves and allocate
// only unassigned Pokémon when trades, captures or the clone lab add one.
export const BOX_SIZE=30, BOX_COUNT=6, BOX_CAPACITY=BOX_SIZE*BOX_COUNT;
const valid=i=>Number.isInteger(i)&&i>=0&&i<BOX_CAPACITY;
export function boxLayout(m){
 const slots={},used=new Set();
 for(const p of m.box){const i=m.boxSlots?.[p.uid];if(valid(i)&&!used.has(i)){slots[p.uid]=i;used.add(i);}}
 let next=0;
 for(const p of m.box)if(!Object.hasOwn(slots,p.uid)){while(used.has(next))next++;if(next>=BOX_CAPACITY)throw Error('El PC está lleno.');slots[p.uid]=next;used.add(next++);}
 return m.boxSlots=slots;
}
export function storePokemon(m,v,heal){
 const layout=boxLayout(m),slot=v.slot;
 if(slot!==undefined&&!valid(slot))throw Error('Elige una casilla válida del PC.');
 if(v.mode==='deposit'){
  const q=m.party.find(p=>p.uid===v.mon);if(!q)throw Error('Elige un Pokémon de tu equipo.');
  if(m.party.length<=1||!m.party.some(p=>p!==q&&!p.eggSteps&&p.hp>0))throw Error('Lleva al menos un Pokémon capaz de combatir.');
  if(m.box.length>=BOX_CAPACITY)throw Error('El PC está lleno.');
  if(slot!==undefined&&Object.values(layout).includes(slot))throw Error('La casilla ya está ocupada.');
  m.party.splice(m.party.indexOf(q),1);heal(q);m.box.push(q);if(slot!==undefined)layout[q.uid]=slot;boxLayout(m);return '';
 }
 const q=m.box.find(p=>p.uid===v.mon);if(!q)throw Error('Elige un Pokémon de tu PC.');
 if(v.mode==='move'){
  if(!valid(slot))throw Error('Elige la casilla de destino.');
  const occupant=m.box.find(p=>layout[p.uid]===slot);if(occupant)layout[occupant.uid]=layout[q.uid];layout[q.uid]=slot;return '';
 }
 if(v.mode!=='withdraw')throw Error('Operación del PC desconocida.');
 if(m.party.length>=6)throw Error('Necesitas un espacio libre en el equipo.');
 m.box.splice(m.box.indexOf(q),1);delete layout[q.uid];m.party.push(q);return '';
}
