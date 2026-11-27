# Cartridge presentation artwork

The Spanish HTML/CSS presentation and integration code in `cartridge-screens.js` and `cartridge-screens.css` are newly authored for this project. These preserve the game's existing authoritative action API.

`cartridge-art.js` and `cartridge-font.css` contain selected graphics reconstructed from the public [pret/pokefirered](https://github.com/pret/pokefirered) reference repository at revision [`ce6406d8c2eaf46d543c8a2606de0c3cb1951982`](https://github.com/pret/pokefirered/tree/ce6406d8c2eaf46d543c8a2606de0c3cb1951982):

| Runtime asset | Reference source | Transformation |
| --- | --- | --- |
| Six PC wallpapers | `graphics/pokemon_storage/wallpapers/{forest,city,desert,savanna,beach,cave}/tiles.png` and `tilemap.bin` | Decode original indexed tilemaps including horizontal/vertical flips, then crop the 160×120 box contents below the original title band. |
| Male/female bags | `graphics/interface/bag_male.png`, `graphics/interface/bag_female.png` | Select 64×64 pocket frames and make palette index zero transparent. |
| Latin pixel font | `graphics/fonts/latin_normal.png`, `charmap.txt` | Convert foreground bitmap pixels to rectangular glyph outlines; package as embedded WOFF with the original Latin accent mapping. |

Pokémon and the original artwork belong to their respective owners, including Nintendo, Game Freak and Creatures. Public availability of the reference source does not change ownership of the game artwork. These files contain selected presentation assets only; they do not include, download or distribute a ROM, nor import the Nintendo DS engine. Provenance and reconstructed dimensions are also recorded in `cartridge-proof.json`.

The checked-in embedded assets are the build inputs. Runtime compilation does not require the reference checkout, a cartridge image, or external downloads. The source paths and hashes in `cartridge-proof.json` document their provenance.
