# Especies de la continuación posterior a la Liga

Se incorporan Crobat (169), Steelix (208), Kingdra (230), Raikou (243), Entei (244) y Suicune (245) al catálogo existente: **218 especies** en total. Sus registros están integrados en `../species-data.json` y `../species-art.json`, que utiliza la compilación normal. No hace falta descargar ni abrir una ROM para compilar.

Los datos de combate proceden de los registros de HeartGold español IPKS aportados para referencia. `species-data-manifest.json` identifica los archivos, registros y hashes originales. Incluye estadísticas, crecimiento, movimientos, habilidades, grupos huevo y compatibilidad de máquinas.

Los gráficos mantienen las fuentes de la versión anterior:

- [PokéAPI/sprites](https://github.com/PokeAPI/sprites/tree/c0542f7c51215d9672439012838c99f520596cbd): frente/espalda de Black/White e iconos de séptima generación.
- [pokeemerald-expansion](https://github.com/rh-hideout/pokeemerald-expansion/tree/f4dc700a130330fd2f9325a17bbb1e2d91dbf091): seguidores. Steelix se reduce proporcionalmente de cuadros de 64 a 32 píxeles para este renderizador.

`species-art-manifest.json` conserva las URL fijadas, hashes y dimensiones. Se comprobaron los 24 canales gráficos, sus transparencias, direcciones y límites de recorte. No se afirma que estos sprites de combate procedan de HeartGold.

Las especies se usan en revanchas y encuentros errantes. Esta incorporación no añade por sí sola las evoluciones de Golbat, Onix y Seadra: sus registros de referencia están en el manifiesto para una integración posterior. Los juegos y el arte original pertenecen a sus respectivos titulares; no se incluye una ROM.
