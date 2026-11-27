// Story objects are a real, personal pocket, reconstructed for older saves.
export const adventureItems={
 rock_smash:{name:'MO06 · Golpe Roca',pocket:'machines',description:'Rompe rocas agrietadas con la Medalla Pantano. Pulsa A frente a una roca.'},
 old_rod:{name:'Caña Vieja',description:'Úsala desde la orilla para pescar. El Gurú de Carmín te enseñó a buscar Magikarp.'},
 good_rod:{name:'Caña Buena',description:'La caña del pescador de Fucsia. Consulta la Pokédex: atrae especies distintas según la zona.'},
 super_rod:{name:'Supercaña',description:'La caña del pescador de la Ruta 12. Permite buscar los Pokémon más raros de cada zona de pesca.'},
 bike_voucher:{name:'Bono Bici',description:'El regalo del presidente del Club Pokémon de Carmín. Canjéalo en la tienda de bicicletas de Ciudad Celeste.'},
 bicycle:{name:'Bicicleta',description:'Sube o baja de la bicicleta. Puedes pedalear al aire libre y por el Camino de Bicis. Atajo: B.'},
 coin_case:{name:'Monedero',description:'Guarda hasta 9.999 fichas del casino de Azulona. Se conservan al guardar tu partida.'},
 clone_invitation:{name:'Invitación de Isla Nueva',description:'Neesha te invita a Isla Nueva. Habla con la marinera de Ciudad Carmín.'},
 clone_remote:{name:'Dispositivo de clonación',description:'Transporta una copia idéntica desde tu laboratorio. Dos Clon Balls como máximo; recarga en Isla Nueva. Una captura consume un turno y recibir el clon en tu equipo consume otro.'},
 meteorite:{name:'Meteorito',description:'El encargo de Bill para el padre de Perdida en el salón recreativo de Isla Secunda.'},
 sapphire:{name:'Zafiro',description:'La gema recuperada del Almacén Rocket. Entrégasela a Celio en Isla Prima.'},
 map:{name:'Mapa de Kanto',description:'Muestra tu ubicación y los caminos de Kanto.'},
 parcel:{name:'Paquete de Oak',description:'Un pedido para el profesor Oak. Entrégalo en el laboratorio de Paleta.'},
 bill:{name:'Ticket del S. S. Anne',description:'El billete que Bill te entregó. Permite embarcar en Ciudad Carmín.'},
 scope:{name:'Scope Silph',description:'Identifica a los fantasmas de la Torre Pokémon.'},
 flute:{name:'Poké Flauta',description:'Despierta a los Snorlax de las rutas 12 y 16. Úsala junto a uno de ellos.'},
 tea:{name:'Té',description:'Permite atravesar los accesos vigilados de Ciudad Azafrán.'},
 lift_key:{name:'Llave del Ascensor',description:'Abre el ascensor del escondite Rocket.'},
 card_key:{name:'Tarjeta Llave',description:'Abre las puertas electrónicas de Silph S. A.'},
 secret_key:{name:'Llave Secreta',description:'Abre el gimnasio de Isla Canela.'},
 teeth:{name:'Dientes de Oro',description:'El guarda de Fucsia los perdió en la Zona Safari.'},
 helix:{name:'Fósil Helix',description:'El laboratorio de Isla Canela puede restaurarlo como Omanyte.'},
 dome:{name:'Fósil Domo',description:'El laboratorio de Isla Canela puede restaurarlo como Kabuto.'},
 ruby:{name:'Rubí',description:'Una piedra roja para la investigación de Celio, en Isla Prima.'},
 rainbow:{name:'Pase Arcoíris',description:'Permite viajar a Isla Quarta tras ayudar a Celio.'},
 cut:{name:'MO01 · Corte',pocket:'machines',description:'Corta los árboles señalados al conseguir la Medalla Cascada.'},
 fly:{name:'MO02 · Vuelo',pocket:'machines',description:'Viaja a un destino conocido con un compañero que sepa Vuelo.'},
 surf_lesson:{name:'MO03 · Surf',pocket:'machines',description:'Cruza el agua al conseguir la Medalla Alma.'},
 strength:{name:'MO04 · Fuerza',pocket:'machines',description:'Mueve las rocas señaladas con la Medalla Arcoíris.'},
 expShare:{name:'Repartir Exp.',pocket:'items',description:'El portador recibe la mitad de la experiencia; quienes participaron comparten la otra mitad. No funciona con huevos o Pokémon debilitados.'}
};
Object.assign(adventureItems,{
 flash:{name:'MO05 · Destello',pocket:'machines',description:'Ilumina el Túnel Roca con la Medalla Roca.'},
 waterfall:{name:'MO07 · Cascada',pocket:'machines',description:'Remonta saltos de agua con la Medalla Volcán.'}
});
adventureItems.fly.description='Vuela a un lugar que ya visitaste con la Medalla Trueno. Abre Vuelo en el mapa o en la ficha del compañero que lo conoce.';
for(const [key,id] of Object.entries({cut:15,fly:19,surf_lesson:57,strength:70,flash:148,rock_smash:249,waterfall:127}))
 Object.assign(adventureItems[key],{teach:id,reusable:true});
for(const item of Object.values(adventureItems))Object.assign(item,{keyItem:true,price:0,pocket:item.pocket||'key'});
export function syncAdventureItems(m,p={}){
 m.bag ||= {};m.rewards ||= {};
 const own={...p,meteorite:p.sevii_delivery&&!p.sevii_reunited,sapphire:p.sapphire_recovered&&!p.network_repaired,old_rod:p.old_rod||p.rod,bike_voucher:p.bike_voucher&&!p.bicycle,map:true,parcel:p.parcel&&!p.delivery,lift_key:p.rocket_b1_key,teeth:p.teeth&&!p.strength,ruby:p.ruby&&!p.rainbow,helix:p.fossils&&p.fossil!==140&&!m.rewards.fossil,dome:p.fossils&&p.fossil===140&&!m.rewards.fossil,expShare:!!p.delivery};
 for(const key of Object.keys(adventureItems)){if(own[key])m.bag[key]=1;else delete m.bag[key];}
 if(!m.bag.expShare||!m.party.some(p=>p.uid===m.expShareUid))m.expShareUid=null;
}
