/* Ship the player only. Kanto Online serves the separate episode after the League. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const engine = path.join(root, 'node_modules/@wasm-gaming/mgba-wasm/dist/mgba');
for (const dest of ['dist', 'online-server/public']) {
  const dir = path.join(root, dest, 'rocket');
  fs.mkdirSync(dir, { recursive: true });
  for (const file of ['index.html', 'style.css', 'player.js', 'engine.js']) {
    fs.copyFileSync(path.join(root, 'rocket', file), path.join(dir, file));
  }
  for (const file of ['mgba.js', 'mgba.wasm']) {
    fs.copyFileSync(path.join(engine, file), path.join(dir, file));
  }
}
