// One catalogue for shop, inventory, field pickups and battle actions.
// Prices and grouping are local to Kanto. Only Master Ball bypasses the roll.
const group=(shelf,rows)=>Object.fromEntries(rows.map(([key,name,price,rate,description])=>
 [key,{name:(name+' Ball').replace(' de Hisui Ball',' Ball de Hisui'),price,rate,description,pocket:'balls',shelf}]));
export const captureBalls={
 ...group('base',[
  ['ball','Poké',200,1,'×1. La Ball básica para capturar Pokémon salvajes.'],
  ['superball','Super',600,1.5,'×1,5. Mejora la captura frente a la Poké Ball.'],
  ['ultraball','Ultra',1200,2,'×2 en todos los encuentros salvajes.'],
  ['masterball','Master',0,255,'Garantiza la captura de un Pokémon salvaje.']
 ]),
 ...group('campo',[
  ['quickball','Veloz',1000,1,'×5 si nadie ha usado un movimiento. Después, ×1.'],
  ['duskball','Ocaso',1000,1,'×3 en cuevas o de 20 a 6 h de Chile.'],
  ['timerball','Turno',1000,1,'×2 con 11 movimientos, ×3 con 21 y ×4 desde 30. Cuentan ambos rivales.'],
  ['dreamball','Ensueño',2400,1,'×4 si el rival está dormido.'],
  ['repeatball','Acopio',1000,1,'×3,5 si ya capturaste esa especie.'],
  ['netball','Malla',1000,1,'×3,5 si el rival es de tipo Agua o Bicho.'],
  ['diveball','Buceo',1000,1,'×3,5 al pescar o al encontrar un Pokémon en el agua.'],
  ['nestball','Nido',1000,1,'Hasta ×4 para niveles bajos. Desde el nivel 30, ×1.'],
  ['healball','Sana',300,1,'×1. Al capturar, restaura los PS, los PP y cura los estados.'],
  ['luxuryball','Lujo',1500,1,'×1. Duplica la amistad ganada al caminar o subir de nivel.']
 ]),
 ...group('johto',[
  ['fastball','Rapid',1800,1,'×4 si la Velocidad base del rival es de 100 o más.'],
  ['levelball','Nivel',1800,1,'×2 si superas su nivel, ×4 si lo duplicas y ×8 si lo cuadruplicas.'],
  ['lureball','Cebo',1800,1,'×4 en encuentros de pesca.'],
  ['heavyball','Peso',1800,1,'Modifica el ratio base según el peso. Favorece a los de 200 kg o más.'],
  ['loveball','Amor',1800,1,'×8 para la misma especie que tu Pokémon y de sexo opuesto.'],
  ['friendball','Amigo',1800,1,'×1. El Pokémon empieza con 150 de amistad.'],
  ['moonball','Luna',1800,1,'×4 si el rival evoluciona con Piedra Lunar.'],
  ['sportball','Competi',1000,1,'×1. Ball de colección del concurso de captura de bichos.']
 ]),
 ...group('special',[
  ['premierball','Honor',200,1,'×1. También recibes una por cada diez Balls distintas de Honor en una misma compra.'],
  ['safariball','Safari',500,1,'×1. Las de la reserva se entregan y se gastan aparte.'],
  ['cherishball','Gloria',1800,1,'×1. Edición conmemorativa de eventos.'],
  ['beastball','Ente',2000,0.1,'×5 con ultraentes y ×0,1 con otras especies. No hay ultraentes en Kanto.'],
  ['parkball','Parque',1800,1,'×1 en Kanto. La captura garantizada es exclusiva del Parque Compi.'],
  ['strangeball','Extraña',1500,0.75,'×0,75. Edición de colección de los intercambios entre épocas.'],
  ['originball','Origen',3000,1,'×1 en Kanto. Su efecto especial se reserva para el evento de Hisui.']
 ]),
 ...group('hisui',[
  ['hisuiball','Poké de Hisui',200,0.75,'×0,75. Modelo artesanal de madera de Hisui.'],
  ['hisuisuperball','Super de Hisui',650,1.5,'×1,5. Versión reforzada de Hisui.'],
  ['hisuiultraball','Ultra de Hisui',1600,2.25,'×2,25. Modelo artesanal de alta eficacia.'],
  ['featherball','Pluma',450,1,'×1,25 contra rivales de tipo Volador y ×1 con los demás.'],
  ['wingball','Ala',950,1.25,'×2 contra rivales de tipo Volador y ×1,25 con los demás.'],
  ['jetball','Aero',1800,2,'×2,75 contra rivales de tipo Volador y ×2 con los demás.'],
  ['hisuiheavyball','Peso de Hisui',650,1,'×1,25 en combate. Su efecto no depende del peso.'],
  ['leadenball','Kilo',1300,1.75,'×2 en combate. Versión reforzada de la Peso Ball de Hisui.'],
  ['gigatonball','Quintal',2400,2.5,'×2,75 en combate. La más pesada de Hisui.']
 ])
};
export const captureKeys=Object.keys(captureBalls);
export const specialStock=captureKeys.filter(k=>captureBalls[k].shelf!=='base');
const lunar=new Set([30,33,35,39,300,517]);
const beasts=new Set([793,794,795,796,797,798,799,803,804,805,806]);
export function ballBonus(p,key,status,c){
 const n=c.moves||0,level=c.level||1,types=c.types||p.types;
 if(beasts.has(p.id))return key==='beastball'?5:0.1;
 switch(key){
  case 'netball':return types.includes('water')||types.includes('bug')?3.5:1;
  case 'nestball':return level<30?(41-level)/10:1;
  case 'diveball':return c.water||c.fishing?3.5:1;
  case 'repeatball':return c.caught?3.5:1;
  case 'timerball':return n>=30?4:n>=21?3:n>=11?2:1;
  case 'quickball':return n===0?5:1;
  case 'duskball':return c.night||c.cave?3:1;
  case 'fastball':return p.stats.speed>=100?4:1;
  case 'levelball':return c.allyLevel>=4*level?8:c.allyLevel>=2*level?4:c.allyLevel>level?2:1;
  case 'loveball':return c.allySpecies===p.id&&['FM','MF'].includes(c.gender+c.allyGender)?8:1;
  case 'lureball':return c.fishing?4:1;
  case 'moonball':return lunar.has(p.id)?4:1;
  case 'dreamball':return status==='slp'||c.comatose?4:1;
  // Hisui variants retain their in-battle bonuses. Flying type stands in for altitude.
  case 'featherball':if(types.includes('flying'))return 1.25;break;
  case 'wingball':if(types.includes('flying'))return 2;break;
  case 'jetball':if(types.includes('flying'))return 2.75;break;
  case 'hisuiheavyball':return 1.25;
  case 'leadenball':return 2;
  case 'gigatonball':return 2.75;
 }
 return captureBalls[key].rate;
}
export function statusBonus(status){
 return ['slp','frz'].includes(status)?1.5:['brn','psn','tox','par'].includes(status)?1.2:1;
}
// Legends: Z-A, active battle. No overworld, rank, plush, alpha or donut
// modifiers exist in Kanto. Do not round the catch value between factors.
export function zaOdds(p,maxhp,hp,status,key,c={}){
 if(!p||!Number.isInteger(maxhp)||maxhp<=0||!Number.isInteger(hp)||hp<=0||hp>maxhp||!Object.hasOwn(captureBalls,key))throw Error('Objetivo de captura inválido.');
 if(key==='masterball')return {a:255,threshold:65536,chance:1,bonus:1,delta:0};
 let rate=c.safariRate??p.captureRate;
 const weight=p.weightKg;
 const delta=key==='heavyball'?weight>=300?30:weight>=200?20:weight<100?-20:0:0;
 rate=Math.max(1,rate+delta);
 if(rate===255)rate*=3;
 const bonus=ballBonus(p,key,status,c);
 const a=(3*maxhp-2*hp)/(3*maxhp)*rate*bonus*statusBonus(status)*(c.shiny?3:1);
 // The check uses a strict comparison against a 16-bit integer.
 const threshold=Math.max(0,Math.min(65536,65535-Math.floor(65536-(a+1)**2)));
 return {a,bonus,delta,threshold,chance:1-(1-threshold/65536)**3};
}
export function rollCapture(odds,random){
 if(odds.chance===1)return {...odds,caught:true,shakes:3};
 let caught=false;
 for(let i=0;i<3;i++)if(random(65536)<odds.threshold)caught=true;
 return {...odds,caught,shakes:3};
}
