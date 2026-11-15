# Encuentros de Kanto y las Islas Sete

Las tablas del juego usan **la edición española de Verde Hoja** aportada por el propietario. Una ruta no sustituye a otra si faltan encuentros; tampoco se mezclan Surf, cañas y hierba. Rojo Fuego y Radical Red 4.1 se examinaron por separado como contraste. Los archivos de distribución no contienen ninguna ROM y permiten jugar sin consultar un servicio externo.

| Qué se contrastó | Verde Hoja español | Rojo Fuego español | Radical Red 4.1, archivo adjunto | Base 3.2 antes de la corrección |
|---|---:|---:|---:|---:|
| Mapas con alguna tabla de encuentros | 124 | 124 | 134 en el directorio identificado | 115 |
| Entradas del directorio, incluidas variantes del mismo mapa | 132 | 132 | 142 | No conservaba el directorio |
| Especies distintas en tierra en Ruta 1 | 2 | 2 | 9 IDs distintos | Dos en datos nativos; la campaña añade encuentros tempranos |
| Especies distintas surfeando en Ruta 19 | 1, Tentacool | 1, Tentacool | 4 IDs distintos | 1, Tentacool |

Un mapa puede tener más de un método. Verde Hoja contiene 105 tablas de tierra (incluyendo cuevas y Safari), 50 de Surf, 14 de Golpe Roca y 50 **por caña**. Son **2.080 slots normales** y 96 adicionales si se incluyen los ocho eventos alternativos de Cueva Cambiante. La comparación exacta de cada slot con la [tabla de referencia de pret](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/src/data/wild_encounters.json) verificó 2.176 entradas de Verde Hoja y 2.176 de Rojo Fuego, además de las tasas de cada método y de las 22 especies de la Zona Safari.

La tabla anterior de 3.2 guardaba 95 de las 105 tablas terrestres y 49 de las 50 acuáticas. De las disponibles, 29 de tierra y 9 de Surf diferían porque se habían recortado especies fuera del catálogo de Kanto. Faltaban todas las tablas de pesca y Golpe Roca. No todas las repeticiones son un error: en Verde Hoja también se repiten los encuentros en las Rutas 5 y 6. Por el contrario, la Ruta 10 tiene Voltorb (40 %), Spearow (35 %) y Sandshrew (25 %), y en la 11 la mezcla es Sandshrew (40 %), Spearow (35 %) y Drowzee (25 %).

Rojo Fuego cambia al menos un slot en 89 de los 124 mapas compartidos (64 en tierra, 23 en Surf, 32 con Caña Buena y 49 con Supercaña; misma Caña Vieja). El directorio legible del Radical Red adjunto difiere en 106 de los 124 mapas compartidos. Sus IDs internos expandidos **no** se interpretaron como IDs de la Pokédex nacional. El contraste no cubre los modos aleatorios, encuentros por hora o scripts adicionales de Radical Red. La base de campaña conserva la composición de Verde Hoja.

## Casos que sirven para probar jugando

| Ubicación | Resultado nativo, antes de cualquier modificación expresa de la campaña |
|---|---|
| Ruta 1, hierba | Pidgey 50 %, Rattata 50 %. La ampliación temprana de Nidoran y Abra de esta campaña es una capa separada; no es una aparición original de esta tabla. |
| Ruta 3 | Nidoran♂ 1 %, Nidoran♀ 14 %, más cuatro especies. En la Ruta 22 original no hay Nidoran. |
| Monte Moon | 1F: Zubat 69 %, Geodude 25 %, Paras 5 %, Clefairy 1 %. B1F: Paras 100 %. B2F: Zubat 49 %, Geodude 30 %, Paras 15 %, Clefairy 6 %. |
| Ruta 19, Surf | Tentacool 100 %. Es un dato de esa costa, no una regla para todos los mares y estanques. |
| Ruta 19, Caña Vieja → Buena → Supercaña | Magikarp 100 % → Krabby 60 %, Magikarp 20 %, Horsea 20 % → Krabby 80 %, Gyarados 15 %, Kingler 4 %, Slowpoke 1 %. |
| Safari, hierba | Centro: Chansey 1 %, Pinsir 4 %; Este: Kangaskhan 4 %, Pinsir 1 %; Norte: Tauros 1 %, Chansey 4 %; Oeste: Tauros 4 %, Kangaskhan 1 %. Son ejemplos, no las listas completas. |
| Safari, cuatro lagos | Surf: Slowpoke. Caña Vieja: Magikarp. Caña Buena: Goldeen, Poliwag, Magikarp. Supercaña: Goldeen, Seaking, Dratini (15 %), Slowpoke y Dragonair (1 %). |
| Cueva Cambiante y Cámaras Tanoby | En Cueva Cambiante el encuentro inicial es Zubat; sus otras ocho tablas son eventos y **no se elige una al azar**. Las siete cámaras de Tanoby tienen pesos diferentes por letra de Unown y requieren haber desbloqueado las ruinas. |

## Contrato de datos e integración

- `catalog.json`: `maps[map.native.id]`. La clave es `frlg_{grupo decimal, mínimo 2 dígitos}_{número decimal, mínimo 2 dígitos}`. Por ejemplo `frlg_03_37` es Ruta 19, `frlg_01_01` Monte Moon 1F y `frlg_01_63` a `frlg_01_66` las cuatro áreas Safari.
- Los nombres de métodos son `land_mons`, `water_mons`, `rock_smash_mons`, `old_rod`, `good_rod` y `super_rod`. Cada slot `{id,min,max,weight}` contiene ID de especie nacional, límites de nivel **inclusivos** y peso relativo de 100. El índice dentro de la lista se conserva. Las tasas nativas aparecen en `rates`, con una entrada `fishing_mons` compartida por las tres cañas. La tasa de tabla **no** es un porcentaje literal por paso: en el original influyen el tipo de casilla, la bicicleta y otros modificadores. Véase [`wild_encounter.c`](https://github.com/pret/pokefirered/blob/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/src/wild_encounter.c).
- Las casillas `native.encounter`/`encounterType[y][x]` indican 0 sin encuentro al andar, 1 tierra (hierba **o suelo de cueva**), 2 agua; en el original también cuenta el agua cuando se surfea bajo un puente. Una interacción explícita en una roca o pescar mirando una casilla válida de agua solicita el método correspondiente. Falta de método = sin encuentro. Verde Hoja no divide estas tablas por mañana/día/noche.
- Muestras transitables `(x,y)` del trazado: Ruta 1 `(10,6)` tierra y `(4,4)` paso seguro; Ruta 19 `(4,9)` agua; Safari Centro `(14,7)` tierra, `(18,13)` agua; Monte Moon 1F `(4,4)` tierra.
- Los pescadores reales usan estos `nativeScript` y coordenadas: Vieja `frlg_09_00` `(4,5)` `VermilionCity_House1_EventScript_FishingGuru`; Buena `frlg_11_08` `(6,5)` `FuchsiaCity_House2_EventScript_FishingGurusBrother`; Supercaña `frlg_23_02` `(4,4)` `Route12_FishingHouse_EventScript_FishingGuruBrother`. Los tres tienen `localId=1` **en sus respectivos mapas**.
- `eventVariants['frlg_01_122']` conserva las ocho alternativas de Cueva Cambiante; `maps['frlg_01_122']` siempre contiene la versión ordinaria con Zubat. `tanoby.formsBySlot[idMapa][índice]` es la letra del Unown de esa casilla de la tabla y `tanoby.flag` el bloqueo original. No agregar las variantes al índice de hábitat normal.
- `safari.safariFleeRate[id]` brinda el byte original de `gSpeciesInfo`, desplazamiento `0x18` de cada registro de 28 bytes, para las 22 especies que realmente aparecen en Safari (Magikarp 25, Dratini 100, Chansey y Dragonair 125, por ejemplo). No son porcentajes: el motor calcula el factor de huida a partir de estos valores.
- `species-data.json` contiene las 20 especies nuevas de encuentros naturales, ocho **solo** de evento y 25 familiares de evolución/cría, diferenciadas en `groups`. Las 53 fichas se extrajeron del HeartGold español `IPKS`: tipos, stats, habilidades, probabilidad de captura, experiencia, curvas, aprendizaje, MT/MO, huevo y evolución. En los 53 casos coinciden tipos, estadísticas y slots de habilidad con `@pkmn/sim` Gen4. No se añaden especies al azar ni surgen las ocho de evento por tener ficha. La tabla de 467 movimientos del proyecto ya cubre todos sus movimientos.
- `species-data.species` y `.abilities` son complementos de `data.species` y `data.abilities` de 3.2. `ability-descriptions-es.json` añade las once descripciones que no estaban en el diccionario HG de 3.2 y utiliza como clave el identificador sin guiones del simulador. Los métodos de evolución especiales conservan sus condiciones: `level-move` con `moveId`, `level-party` con `partySpecies`, `held-item-night` con `sourceItemId`. Las entradas de cría conservan los tres inciensos; sin ellos corresponde Marill, Wobbuffet o Mantine. La existencia de estos datos no implementa por sí misma un sistema de objetos equipados.
- `species-art.json`: frontales/dorsos del mismo juego de sprites de 96×96 que la versión 3.2, iconos y hojas de seguidores de 6 u 8 fotogramas de 32×32; `bounds.front/back` contienen los límites dibujados para ajustar la cámara sin cortar la imagen. Claves numéricas para las 53 especies y `201-B`…`201-Z`, `201-!`, `201-?` para las otras 27 formas de Unown (`201` es A). Los sprites de frente, dorso e iconos conservan los PNG de origen. Se prepara la transparencia de los seguidores como en el importador anterior. Procedencia y hashes: `species-art-manifest.json`, [PokéAPI/sprites](https://github.com/PokeAPI/sprites) y [créditos de los seguidores de pokeemerald-expansion](../../reference/expansion-CREDITS.md).

## Reproducir o auditar

`manifest.json` identifica cada archivo de origen por código, revisión, tamaño y SHA-256. El lector rechaza revisiones desconocidas. Las firmas se buscan en vez de asumir que dos idiomas comparten direcciones. Con los archivos propios:

```sh
python assets/kanto-encounters/extract.py verde-hoja.zip --firered rojo-fuego.zip --radicalred radical-red.gba --check
python assets/kanto-encounters/import-species.py heartgold.zip --check
python assets/kanto-encounters/verify-reference.py --wild-json pret/src/data/wild_encounters.json --species-h pret/include/constants/species.h --species-info pret/src/data/pokemon/species_info.h --firered rojo-fuego.zip --check assets/kanto-encounters/reference-audit.json
python assets/kanto-encounters/import-art.py --sprites repos/sprites --expansion repos/pokeemerald-expansion --check
```

Quitar `--check` regenera los datos (`--output` en el comparador). Para los gráficos públicos se fijaron los commits `c0542f7c51215d9672439012838c99f520596cbd` (PokéAPI) y `f4dc700a130330fd2f9325a17bbb1e2d91dbf091` (expansion); `import-art.py --paths sprites` y `--paths expansion` enumeran solo los recursos necesarios para una descarga dispersa. El importador de especies no necesita conectar a Internet: `species-labels.json` conserva nombres/peso de PokéAPI; los datos de combate proceden de los archivos personales, de aprendizaje, crianza y evolución de HeartGold. Los nombres, sprites y personajes pertenecen a sus respectivos titulares.
