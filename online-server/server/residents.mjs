// Small talk belongs to the trainer. Never mutate shared maps, rewards or quest flags.
const sounds={
 Wigglytuff:'¡Wiii!|Se infla hasta rozar el techo del camarote.',Machoke:'¡Ma… choke!|Levanta dos cajas de un tirón. Te ofrece la más pequeña.',
 Slowbro:'…¿Bro?|Por fin te devuelve el saludo. Ya te habías dado la vuelta.',Machop:'¡Chop, chop!|Ha apilado todas las piedras por tamaño.',
 Poliwrath:'¡Poli!|Su espiral se refleja en el agua. Te estás mareando un poco.',Doduo:'¡Do! ¡Dú!|Una cabeza te saluda y la otra le roba la merienda.',
 Speary:'¡Prrri!|Picotea el cristal cuando ve pasar una bandada.',Nidoran:'¡Nido, nido!|Levanta las orejas al oír tus pasos.',
 Jigglypuff:'♪ Jiggly…|Se te cierran los ojos. ¿De dónde sacó ese marcador?',Nidorino:'¡Niii!|Aparta el cuerno con cuidado para que lo acaricies.',
 Psyduck:'¿Psy…?|Parece que iba a decirte algo. Se ha olvidado.',Cubone:'…|Agarra su hueso con fuerza y se sienta a tu lado.',
 Pikachu:'¡Pika, pika!|Salta una chispa. Se te ha erizado el pelo.',Seel:'¡Orr, orr!|Te aplaude con las aletas.',
 Pidgey:'¡Prrrú!|Trae una nota atada a la pata. Va dirigida a otra persona.',Meowth:'¡Miau!|Ha escondido una moneda bajo la pata.',
 Clefairy:'¡Cle, cle!|Da dos pasitos a la izquierda y espera a que lo imites.',Chansey:'¡Chansi!|Te ofrece un abrazo con las dos patitas.',
 Fearow:'¡Kraa!|Esconde la cabeza bajo el ala. Hora de la siesta.'
};
const guards=['Boulder','Cascade','Thunder','Rainbow','Soul','Marsh','Volcano','Earth'];
const medals=['Roca','Cascada','Trueno','Arcoíris','Alma','Pantano','Volcán','Tierra'];
const tutors={
 MegaPunch:'Mi hermano insiste en usar los pies. Yo prefiero un buen Megapuño.|Hasta para lanzar un puñetazo necesitas tener los pies firmes.',
 MegaKick:'¡Megapatada! ¿Has visto la marca en esa roca?|Mi hermano se ríe, pero yo también sé abrir una puerta con las manos.',
 DreamEater:'Soñé que un Pokémon se comía mi sueño.|Para usar Comesueños, el rival tiene que estar dormido.',
 DoubleEdge:'Doble Filo puede decidir un combate en un instante.|Acuérdate del daño de retroceso antes de dar la orden.',
 RockSlide:'Cuando el techo cruje, me alejo de las paredes.|En dobles, Avalancha puede alcanzar a los dos rivales.',
 ThunderWave:'Me dio una descarga probando un prototipo. Apenas podía mover las piernas.|Onda Trueno también paraliza, pero los de tipo Tierra se libran.',
 Explosion:'¡Bum! Perdón, estaba ensayando.|Si usas Explosión en un combate doble, piensa en tu compañero.',
 Substitute:'Hice un muñeco para distraer a los Pokémon del Safari.|Un Sustituto te protege a cambio de parte de tus PS.',
 Softboiled:'Una Chansey me enseñó a cuidar los huevos.|Con Amortiguador puede recuperar fuerzas en plena batalla.',
 SwordsDance:'¿Ves cómo giro los brazos? Es una Danza Espada.|A veces vale la pena dedicar un turno a subir el Ataque.',
 SeismicToss:'¡Un buen lanzamiento empieza en las piernas!|Movimiento Sísmico causa tantos puntos de daño como niveles tiene quien lo usa.',
 Counter:'Espera el golpe y responde. Así funciona Contraataque.|Si esperas un ataque especial, tendrás que cambiar de táctica.',
 Metronome:'Levanta un dedo y muévelo de lado a lado.|Con Metrónomo, hasta yo me sorprendo del resultado.',
 BodySlam:'Probé Golpe Cuerpo en el sofá de casa.|Ahora tenemos dos sillones.',
 Starter:'El viento del cabo se lleva mis palabras. Tu compañero parece entenderlas igual.|Un buen entrenador reconoce el paso de su primer Pokémon sin mirar atrás.'
};
const stories={
 Woman2:'Dejé unas flores junto a la escalera de la torre.|A veces vengo a sentarme aquí y recuerdo nuestras caminatas.',
 MartClerk:'Ordené las pociones por tamaño para que nadie las confunda.|Los más nerviosos siempre se llevan una de cada.',
 OldMan1:'Mi Machop lleva todo el día despejando el terreno.|En cuanto amanece, se pone el casco él solito.',
 Boy:'¡Salí del Monte Moon con todos los bolsillos llenos de piedras!|Mi mamá me hizo dejar las más pesadas en la entrada.',
 Camper:'El oleaje me ha dado dos vueltas y he vuelto a la misma roca.|Desde aquí se ven las entradas de las Islas Espuma.',
 Elyssa:'Cada vez que vuelven los barcos, miro qué Pokémon traen.|El último marinero me enseñó una foto de un Lapras.',
 Designer:'He tardado toda la mañana en decidir el color de una gorra.|Al final la dejé roja. Se ve bien hasta entre los árboles.',
 Scientist:'Intento averiguar si estas máquinas siguen un patrón.|Mis cálculos dicen que ya debería haberme ido a casa.',
 Clifton:'El laboratorio recibe fósiles de toda la región.|Este parece una caracola, pero tiene millones de años.',
 Norma:'El polvo del laboratorio se mete hasta en el café.|Al menos hoy no nos han traído más rocas del volcán.',
 Garett:'El aparato de la esquina lleva toda la noche zumbando.|Cuando deja de sonar es que el experimento ha terminado.',
 Daisy:'Azul se fue con tanta prisa que dejó el desayuno en la mesa.|Cuando vuelve, lo primero que hace es preguntar por ti.',
 Aide1:'Oak me pidió que ordenara los informes por hábitat.|Los de agua están empapados. Creo que alguien se lo tomó demasiado en serio.',
 Aide2:'¿Has visto cómo te sigue tu compañero?|Anoto sus reacciones cada vez que pasan por el laboratorio.',
 Aide3:'Dejé una Poké Ball vacía en la mesa y ahora hay dos.|Si una de ellas se mueve, me avisas.',
 Hiker:'Hay una humedad tremenda en el Monte Moon.|Desde que crucé la cueva llevo los fósiles envueltos en un pañuelo.',
 OldAmberScientist:'Mira el ámbar a contraluz. ¿Distingues algo dentro?|En Isla Canela investigan cómo devolver la vida a los fósiles.',
 MagikarpSalesman:'¡Parece poca cosa, pero este Magikarp hará temblar el mar algún día!|De momento, lo único que tiembla es mi cubo.',
 Chairman:'Esta mañana mi Pokémon me trajo las zapatillas.|¡Y eso que no tengo perro! ¿Quieres que te cuente lo de ayer?',
 ThirstyGirl:'He subido todas las escaleras para llegar a la azotea. ¡Qué sed!|¿Hay ascensor? ¿Y ahora me lo dices?',
 DaycareMan:'Cuando dos Pokémon se llevan bien, se nota hasta en cómo comparten la comida.|Los huevos viajan mejor si les haces sitio en el equipo.',
 MemorialMan:'Vengo a cambiar las flores. A mi Onix le gustaba este lugar.|Si guardas silencio, se oye el mar entre las piedras.',
 Prospector:'Empecé a cavar por curiosidad. Ahora tengo compañía.|Oigo patitas al otro lado de la pared.',
 MrPsychic:'Sabía que ibas a hablarme.|También sabía que volverías para comprobarlo.',
 Copycat:'«¡Hola! ¿Cómo estás?» ¿A que hablo igual que tú?|¡Esa cara también sé hacerla!',
 BlackBelt:'En este cañón entreno con mi propio eco.|Nunca consigo que se rinda primero.',
 RockSmashMan:'Después de romper rocas, un baño aquí me deja como nuevo.|El truco es buscar la grieta antes de golpear.',
 Sailor:'Fíjate en el cabo que sujeta el barco. Está tenso por la corriente.|Cuando afloje, será buen momento para zarpar.',
 EggGentleman:'Crucé el laberinto con un huevo en brazos.|Yo terminé empapado. El huevo, ni una gota.',
 FerrySailor:'El olor a sal se te queda en la ropa hasta en tierra firme.|Desde este muelle salen los barcos hacia las islas.',
 ChanseyDanceMan:'Un paso, dos pasos… ¡Ahora le toca a Chansey!|Nos cuesta ponernos de acuerdo en el último giro.',
 BerryPowderMan:'Para moler bayas hace falta paciencia.|Mi mortero todavía huele a la cosecha del año pasado.',
 WonderNewsBerryMan:'Esta baya creció justo donde dejé mi mochila.|¡Debió caer una semilla del bolsillo!',
 StickerMan:'Tengo una pegatina por cada viaje que he hecho.|El reverso de la maleta es mi parte favorita.',
 GymGuy:'En un combate doble importa a quién apuntas.|A veces conviene concentrar los dos ataques en el mismo rival.',
 MoveManiac:'A veces echo de menos los primeros movimientos de mi compañero.|Todavía da un saltito cuando oye la orden de Placaje.',
 InfoMan:'Las máquinas hacen tanto ruido que ya conozco cada melodía.|Cuando cerramos, sigo oyendo las campanitas.',
 LaprasGuy:'Un Lapras puede llevar a alguien sobre el agua sin que se moje los pies.|Al nuestro le encanta escuchar cantar.',
 Receptionist:'Llevo la cuenta de cada desafío desde este mostrador.|Lo más difícil es recordar quién ha venido con quién.',
 VSSeekerWoman:'Me gusta volver con los entrenadores que me vencieron.|Una revancha es la mejor manera de saber cuánto has mejorado.',
 FishingGuruBrother:'Antes de lanzar la caña miro dónde se forman los remolinos.|Cada caña atrae a Pokémon distintos.',
 FishingGurusBrother:'Mi hermano presume de su caña. Yo prefiero presumir de paciencia.|¿Ves esas burbujas? Algo ha picado.',
 Attendant:'Antes de entrar, acuerda con tu amigo qué van a hacer.|Cada uno puede llevar su propio equipo.',
 UnionRoomAttendant:'Si alguien te pasa un código, abre Online y entra en su mundo.|Antes de explorar juntos, reúnanse en un Centro Pokémon.',
 WirelessClubAttendant:'En un mundo caben hasta cuatro entrenadores.|Dos pueden luchar juntos. Los demás pueden ver el combate.',
 DirectCornerAttendant:'Para intercambiar, acércate al otro entrenador.|Revisen los dos Pokémon antes de confirmar el intercambio.'
};
const local={
 moon:'Hay piedras que brillan solas en esta cueva.|El otro día guardé una en la mochila y resultó ser un Geodude.',
 frlg_01_15:'Desde el camarote se oye el trajín de la cocina.|¡Y hasta aquí llega el olor de la sopa!',
 frlg_01_18:'He dado tres vueltas al barco buscando la cubierta.|Acabo de recordar que dejé las gafas en la almohada.',
 frlg_01_30:'Aquí abajo el eco llega antes que los pasos.|A veces encuentro monedas entre las baldosas.',
 frlg_01_69:'Seiscientos pasos parecen muchos al entrar al Safari.|Ahora que estoy aquí, me gustaría haber corrido menos en círculos.',
 pewter:'Mi hijo quiere buscar fósiles en el Monte Moon.|De momento ha desenterrado tres macetas en el patio.',
 cerulean:'El agua del gimnasio se mueve incluso cuando no hay nadie nadando.|Misty dice que son sus Pokémon entrenando bajo la superficie.',
 cinnabar:'Anoche volví a ver luz en la mansión abandonada.|Las ventanas están rotas, pero la puerta del gimnasio sigue cerrada con llave.',
 oneisland:'Años atrás solo subían al Monte Ascuas los más valientes.|Ahora vienen hasta en sandalias. Qué cosas.',
 frlg_03_13:'La sal del mar se cuela hasta en los cajones de la tienda.|Por eso guardamos las bayas en frascos bien cerrados.',
 cape:'Desde el cabo se ve la ciudad entera.|Por la noche cuento las luces del puente. Siempre me falta una.',
 frlg_03_49:'Cuando atraca el ferry salgo a recibir a mi hermana.|A veces trae bayas del bosque para los dos.',
 pewter_center:'He venido a recuperar fuerzas antes de cruzar el monte.|Una Cuerda Huida me ahorró un buen susto la última vez.',
 cerulean_center:'Hoy llegué al tercer entrenador del puente.|Mañana voy a probar con otro Pokémon al frente.',
 frlg_07_06:'Me aprendí el precio de esa bicicleta de memoria.|Ahora solo me falta aprender a ahorrar.',
 frlg_07_02:'Las huellas del patio desaparecen justo al lado de la pared.|Aquí los ladrones son bastante malos disimulando.',
 frlg_08_03:'A Cubone le cuesta acercarse a la gente.|Si te quedas a su lado en silencio, tal vez te elija como compañía.',
 frlg_11_04:'El abuelo del Safari perdió algo muy importante.|Si lo ves hablar con las manos, ten paciencia.',
 frlg_14_09:'Colecciono autógrafos de entrenadores que llegan a la Liga.|Mi favorito es uno que dejó una huella de pata al lado de su nombre.',
 frlg_15_01:'A veces oigo a los Diglett bajo las tablas del suelo.|Cada mañana alguna silla aparece en otro sitio.',
 frlg_22_01:'Desde esta ventana se ve el camino a Lavanda.|Con un poco de suerte se distingue algún Pokémon enorme dormido.',
 frlg_23_01:'Solía venir aquí a mirar a los pescadores con mi padre.|Aún me sé los nombres de todos sus Pokémon.',
 frlg_26_01:'Los ciclistas llegan con ganas de descansar las piernas.|Yo hice el camino a pie una vez. Una vez nada más.',
 frlg_31_00:'Los niños me traen piedras de las ruinas.|Una de ellas parece una letra del alfabeto.',
 oneisland_center:'Me entreno subiendo las cuestas del monte.|Mi compañero llega antes que yo y baja a buscarme.',
 frlg_34_04:'Vivimos tan cerca del Bosque Baya que hasta las cortinas huelen a fruta.|Cuando hace viento, se llena el patio de hojas de colores.',
 frlg_34_07:'Hoy encontré una baya con forma de corazón.|La partí en dos para compartirla con mi Pokémon.',
 frlg_35_07:'Desde que abrió la guardería se terminan enseguida las provisiones.|Los recién nacidos comen más de lo que parece.',
 frlg_37_04:'Si sales con marea alta, envuelve la mochila en una toalla.|Lo aprendí después de estropear tres mapas.',
 frlg_41_00:'Al amanecer se ve el fondo del canal desde mi ventana.|A veces pasa un Tentacool y me tapa las vistas.'
};
const after=[
 [/^(pallet_neighbor|pallet_town_1)$/,'champion','¡Todo Paleta se quedó despierto para ver la final!|Oak aplaudía tan fuerte que se le cayeron los papeles.'],
 [/^(pallet_neighbor|pallet_town_1|viridian_town_0|viridian_house_neighbor)$/,'delivery','Oak ya abrió el paquete que le llevaste. ¿Cómo va esa Pokédex?|Me pregunto cuál será tu próxima captura.'],
 [/^cerulean_(town_0|house_neighbor)$/,'bill','Bill ha vuelto a salir al jardín. ¡Por fin se le ve con su aspecto de siempre!|Dice que la próxima vez probará la máquina con una maceta.'],
 [/^lavender_(resident|town_0|town_1|house_neighbor)$/,'flute','Fuji vuelve a regar las flores cada mañana.|Desde que volvió, hasta Cubone sale a tomar el sol.'],
 [/^celadon_(resident|town_1)$/,'scope','Ya nadie monta guardia en el cartel del casino.|Todavía se ve la esquina doblada.'],
 [/^vermilion_(town_0|house_neighbor|boathouse_host)$/,'cut','El capitán me contó que le ayudaste cuando estaba mareado.|¡Nunca lo había visto tan contento de tener los pies en tierra!'],
 [/^saffron_(resident|town_0|town_1|house_neighbor)$/,'silph','Ya volvieron los empleados a Silph. Se echaba de menos el ruido de la hora de almuerzo.|Hasta el ascensor vuelve a estar lleno.'],
 [/^cinnabar_(resident|town_0|town_1|house_neighbor)$/,'secret_key','¡Así que la llave estaba en la mansión!|Blaine debería hacer una copia de repuesto.'],
 [/^indigo_(resident|town_0|town_1|house_neighbor)$/,'champion','¡He visto a tu equipo en el Salón de la Fama!|¿Repetirás la próxima vez con el mismo equipo?']
];
function conversation(n,map,m,f){
 const role=n.nativeScript?.split('_EventScript_').pop()||'';
 for(const [ids,flag,text] of after)if(ids.test(n.id)&&f[flag])return text;
 if(n.id==='pallet_neighbor'&&f.parcel)return '¡Ese paquete lleva el nombre de Oak!|Seguro que lo está esperando en el laboratorio.';
 const old=n.data.lines.join(' ');
 if(!old.includes('Consulta el Pokégear')){
  if(old.startsWith('Los entrenadores giran y patrullan.')){
   const byTown={viridian:1,pewter:1,cerulean:2,vermilion:3,fuchsia:5,saffron:6,cinnabar:7,indigo:8};
   const badge=byTown[map];
   if(badge&&f['badge'+badge])return '¡La Medalla '+medals[badge-1]+'! Me costó tres intentos conseguirla.|La llevo guardada con mi primera Poké Ball.';
   return old+'|Cuando dos entrenadores forman pareja, lleva dos Pokémon en condiciones de combatir.';
  }
  return null;
 }
 if(sounds[role])return sounds[role];
 if(role.endsWith('BadgeGuard')){
  const i=guards.indexOf(role.slice(0,-10)),name=medals[i];
  return f['badge'+(i+1)]?'¡Medalla '+name+' comprobada! Buen viaje.|La próxima vez te reconoceré por tu equipo.':'Aquí revisamos la Medalla '+name+'.|La entrega '+['Brock','Misty','Surge','Erika','Koga','Sabrina','Blaine','Giovanni'][i]+'.';
 }
 if(role==='DoorGuard')return f.champion?'¡De vuelta a la Liga! Me alegra ver a ese equipo otra vez.|¿Vienes por una revancha?':'Una vez dentro te esperan cinco combates seguidos.|Si necesitas provisiones, es mejor comprarlas antes de entrar.';
 if(role==='SignLady')return f.champion?'¡La persona que salió por ese camino ganó la Liga!|Ahora los niños quieren empezar su viaje igual que tú.':f.delivery?'¿Ya anotaste las huellas que viste en la Ruta 1?|Con la Pokédex podrás comparar tus hallazgos.':'Cada vez que alguien parte hacia Ciudad Verde, le digo adiós desde aquí.|Si es tu primer viaje, ve al norte. Desde la salida se ve la Ruta 1.';
 if(role==='Aide')return 'Llevo el recuento para Oak. ¡Ya has registrado '+Object.values(m.caught||{}).filter(Boolean).length+' especies!|Al evolucionar un Pokémon también descubres una especie nueva.';
 if(role.endsWith('Tutor')&&tutors[role.slice(0,-5)])return tutors[role.slice(0,-5)];
 if(/^(Worker|Scientist|HealWoman)/.test(role)&&n.nativeScript.includes('Silph')){
  const lines=f.silph?
   ['Hoy por fin hemos vuelto a encender los ordenadores.','Aún aparecen guantes negros detrás de los escritorios.','Por primera vez en días, me tomé el café caliente.','Hemos cambiado las claves de todas las puertas.','Qué gusto volver a oír las impresoras.','¡Ya puedo llamar a mi familia y contarle que estamos bien!']:
   ['Habla bajito. Se oyen botas en el pasillo.','Los reclutas se pierden en los teletransportadores tanto como nosotros.','Escondí los planos dentro de mi bocadillo.','Ni siquiera me dejaron recoger las fotos del escritorio.','Alguien ha bloqueado el acceso al despacho del presidente.','Oí que buscan una Poké Ball capaz de capturar a cualquier Pokémon.'];
  const i=(n.nativeIndex||0)%lines.length;
  return lines[i]+'|'+(f.silph?lines[(i+2)%lines.length]:f.card_key?'¡Tienes la Llave Magnética! Con ella puedes abrir las puertas.':'Busca la Llave Magnética en el departamento de Desarrollo.');
 }
 if(map==='viridian')return role==='OldMan'?(f.badge8?'Hacía mucho que no veía brillar la Medalla Tierra.|¡Menudo viaje has hecho desde que te vi pasar por aquí!':'Una vez intenté atrapar un Weedle antes de tomar café.|Lancé el termo en vez de la Poké Ball.'):(f.badge7?'Por fin se oyen pasos dentro del gimnasio.|Parece que el líder ha vuelto.':'El gimnasio de Ciudad Verde lleva días cerrado.|El de Ciudad Plateada está al otro lado del bosque.');
 if(map==='cerulean'&&role==='LittleBoy')return '¡Mi Slowbro es rapidísimo! Le pedí que se sentara ayer…|…y mira, ¡ya está doblando las rodillas!';
 if(map==='fourisland'&&role==='LittleGirl')return 'Estoy contando los pasos que doy con mi huevo.|¡Creo que se acaba de mover!';
 if(map==='fourisland'&&role==='OldWoman')return 'Lorelei pasaba horas jugando en la nieve.|Dicen que todavía guarda muñecos de cuando era niña.';
 if(map==='lavender_house')return role==='LittleGirl'?'Psyduck siempre parece preocupado.|Le dibujé una sonrisa en el espejo para animarlo.':'Nidorino me deja cepillarlo si empiezo por las orejas.|Una vez lo hice al revés y me quedé sin cepillo.';
 if(map==='vermilion_fanclub'&&role!=='Chairman')return role==='WorkerF'?'Apunto las historias del presidente para la revista.|Ya voy por el tercer cuaderno.':'Nuestro Seel aplaude cada vez que alguien termina su historia.|Por eso rara vez lo oyes cuando habla el presidente.';
 if(map==='saffron_center')return f.silph?'¡Han vuelto los combates al gimnasio de Sabrina!|Pienso llevar un Pokémon que resista sus ataques psíquicos.':'Hay gente de Silph refugiada aquí.|Ojalá pronto puedan volver al trabajo.';
 if(map==='frlg_14_09'){
  if(f.champion)return ['¡Reconocería a tu equipo en cualquier parte!','¡Mi entrenador favorito está aquí!','¿Me firmas la gorra?','Yo vi la final desde la primera fila.'][n.nativeIndex%4]+'|Cuéntame cómo se siente entrar al Salón de la Fama.';
  if(role==='Youngster')return 'Practico la pose de victoria delante del espejo.|Ahora tengo que ganar un combate.';
  if(role==='CrushGirl')return 'Vengo a ver las estrategias de los grandes entrenadores.|Luego intento repetirlas en el dojo.';
  if(role==='LittleGirl')return '¡He hecho una bandera para mi equipo favorito!|Cuando la agito no veo nada.';
 }
 return stories[role]||local[map];
}
export function residentLine(n,map,member,progress){
 const dialogue=conversation(n,map,member,progress);
 if(!dialogue)return n.data.lines.join(' ');
 const lines=dialogue.split('|'),last=member.lastResident;
 const turn=last?.id===n.id&&last.first===lines[0]?(last.turn+1)%lines.length:0;
 member.lastResident={id:n.id,turn,first:lines[0]};
 return lines[turn];
}
