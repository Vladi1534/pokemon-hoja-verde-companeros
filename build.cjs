const fs=require('fs'),path=require('path');
const root=__dirname;
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const more=JSON.parse(read('assets/kanto-encounters/species-data.json')),art=JSON.parse(read('assets/kanto-encounters/species-art.json'));
const extraDex='Object.assign(SPECIES,'+JSON.stringify(more.species)+');{const a='+JSON.stringify(art)+';for(const k of ["front","back","follow","icon"]){Object.assign(ASSETS[k]||={},a[k]);if(k==="front"||k==="back"){Object.assign(BATTLE_SPRITES[k],a[k]);Object.assign(BATTLE_SPRITES.bounds[k],a.bounds[k]);}}}';
const html=read('index.template.html').replace('</style>',read('kanto-account.css')+'\n'+read('coop.css')+'\n'+read('handheld.css')+'\n'+read('classic-battle.css')+'\n'+read('hg-interface.css')+'\n'+read('adventure-upgrade.css')+'\n'+read('clone-client.css')+'\n'+read('trainer-services.css')+'\n'+read('battle-stage.css')+'\n'+read('battle-theatre.css')+'\n'+read('field-scenes.css')+'\n'+read('field-travel.css')+'\n'+read('cartridge-screens.css')+'\n'+read('cartridge-font.css')+'\n'+read('postleague-ui.css')+'\n'+read('advance.css')+'\n</style>').replace('/*__DATA__*/',['data.js','rules-data.js','people-data.js','character-data.js','campaign-extra.js','audio-data.js','battle-sprites.js','hg-ui-assets.js','hg-data.js','landmark-data.js','environment-data.js','trainer-presentation-data.js','assets/battle-theatre/art.js','assets/field-items/art.js','cartridge-art.js'].map(read).join('\n')+'\n'+extraDex).replace('/*__WORLD__*/',['world.js','town-design.js','town-apply.js','coop-world.js'].map(read).join('\n')).replace('/*__ENGINE__*/',['mechanics.js','rules.js','audio.js','game.js','battle.js','battle-rules.js','ui.js','adventure.js','adventure-ui.js','renderer.js','clone-appearance.js','character-renderer.js','visual-details.js','urban-renderer.js','interior-renderer.js','landmark-layout.js','landmark-renderer.js','remote-motion.js','coop.js','campaign-client.js','exploration.js','personal-client.js','kanto-account.js','responsive-movement.js','friends.js','classic-battle.js','battle-presentation.js','map-menu.js','handheld.js','audio-events.js','immersion.js','hg-game-rules.js','hg-interface.js','adventure-upgrade.js','native-facade-layout.js','field-motion.js','native-world-renderer.js','clone-client.js','trainer-services.js','battle-theatre.js','battle-stage.js','field-scenes.js','field-kit.js','ground-pickups.js','flight-art.js','field-travel.js','cartridge-screens.js','postleague-ui.js','advance.js','input.js'].map(read).join('\n'));
const dist=path.join(root,'dist');
fs.mkdirSync(dist,{recursive:true});
for(const name of ['personal-engine.js','personal-engine.js.LEGAL.txt','model-engine.js','model-engine.js.LEGAL.txt'])fs.copyFileSync(path.join(root,name),path.join(dist,name));
require('./scripts/build-launcher.cjs')(dist,'index.html',html.replace('/*__BOOTSTRAP__*/',''),read('sw.js'));
const serverPublic=path.join(root,'online-server/public');fs.mkdirSync(serverPublic,{recursive:true});
for(const name of ['index.html','kanto-game.js','personal-engine.js','personal-engine.js.LEGAL.txt','model-engine.js','model-engine.js.LEGAL.txt','sw.js'])fs.copyFileSync(path.join(root,'dist',name),path.join(serverPublic,name==='index.html'?'play.html':name));
console.log('Built '+Buffer.byteLength(html)+' bytes, HTML + shared local engine.');

fs.cpSync(path.join(root,'assets/audio'),path.join(root,'dist/audio'),{recursive:true});fs.cpSync(path.join(root,'assets/audio'),path.join(serverPublic,'audio'),{recursive:true});

for(const dest of ['dist','online-server/public']){fs.cpSync(path.join(root,'assets/heartgold-models/models'),path.join(root,dest,'models'),{recursive:true});fs.cpSync(path.join(root,'assets/heartgold-models/previews'),path.join(root,dest,'model-previews'),{recursive:true});const manifest=JSON.parse(read('assets/heartgold-models/manifest.json'));const previews=JSON.parse(read('assets/heartgold-models/previews/manifest.json'));manifest.previewFiles=Object.values(previews).flatMap(p=>[p.image,p.depth].filter(Boolean));fs.writeFileSync(path.join(root,dest,'model-manifest.json'),JSON.stringify(manifest));}

for(const dest of ['dist','online-server/public']){const atlas=path.join(root,dest,'native-maps');fs.rmSync(atlas,{recursive:true,force:true});fs.mkdirSync(atlas,{recursive:true});for(const file of fs.readdirSync(path.join(root,'assets/leafgreen-world/atlases')).filter(f=>f.endsWith('.under.png')||f.endsWith('.over.png')))fs.copyFileSync(path.join(root,'assets/leafgreen-world/atlases',file),path.join(atlas,file));const env=path.join(root,dest,'environment');fs.rmSync(env,{recursive:true,force:true});fs.mkdirSync(env,{recursive:true});for(const file of ['environment-atlas.png','environment-catalog.json','manifest.json','README.es.md'])fs.copyFileSync(path.join(root,'assets/heartgold-environment',file),path.join(env,file));}

for(const dest of ['dist','online-server/public']){const files=fs.readdirSync(path.join(root,'assets/leafgreen-world/atlases')).filter(f=>f.endsWith('.under.png')||f.endsWith('.over.png')).map(f=>'native-maps/'+f);files.push('environment/environment-atlas.png');fs.writeFileSync(path.join(root,dest,'world-assets.json'),JSON.stringify({version:3,files}));}
require('./scripts/build-rocket.cjs');

// The Auth SDK is local, versioned and fetched only after the player asks to log in.
const sdkDir=path.join(root,'node_modules/@supabase/supabase-js');
for(const target of [serverPublic,dist]){
 const dir=path.join(target,'vendor');fs.mkdirSync(dir,{recursive:true});
 fs.copyFileSync(path.join(sdkDir,'dist/umd/supabase.js'),path.join(dir,'supabase-2.120.0.js'));
 fs.copyFileSync(path.join(sdkDir,'LICENSE'),path.join(dir,'supabase.LICENSE.txt'));
}
