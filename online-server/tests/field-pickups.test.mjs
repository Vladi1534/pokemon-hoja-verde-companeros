import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';
import {collectFieldItem,pickupInReach,fieldItems} from '../server/field-pickups.mjs';
const require=createRequire(import.meta.url),root=process.env.GAME_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),assets=process.env.FIELD_ASSET_ROOT||root;
const world=JSON.parse(fs.readFileSync(path.join(root,'online-server/server/world.json')));
const install=require(path.join(assets,'scripts/ground-pickups.cjs'));
// The fixture uses the generated map plus only the separately prepared item catalogue.
const merged=path.join(assets,'test-input');fs.mkdirSync(path.join(merged,'assets/leafgreen-world'),{recursive:true});fs.mkdirSync(path.join(merged,'online-server/server/data'),{recursive:true});
fs.copyFileSync(path.join(root,'assets/leafgreen-world/native-map-items.json'),path.join(merged,'assets/leafgreen-world/native-map-items.json'));fs.copyFileSync(path.join(assets,'online-server/server/data/field-items.json'),path.join(merged,'online-server/server/data/field-items.json'));
const audit=install(world,merged),source=JSON.parse(fs.readFileSync(path.join(root,'assets/leafgreen-world/native-map-items.json'))).pickups,maps=Object.values(world.maps).filter(m=>m.native&&!m.aliasOf&&!m.extension),byId=Object.fromEntries(maps.map(m=>[m.native.id,m]));
assert.equal(audit.visible+audit.hidden+audit.scripted.length,351);assert.equal(audit.underfoot,6);assert.equal(audit.coins,12);
for(const row of source){const m=byId[row.nativeMapId],id=row.id.replaceAll(':','_'),matches=m.items.filter(i=>i.id===id),script=audit.scripted.find(x=>x.id===id);assert.equal(matches.length,script?0:1,id);if(matches.length){assert.equal(matches[0].hidden,row.kind==='hidden');assert.equal(matches[0].underfoot,!!row.underfoot);}}
const before=JSON.stringify(maps.map(m=>m.items));install(world,merged);assert.equal(JSON.stringify(maps.map(m=>m.items)),before);
const teeth=maps.flatMap(m=>m.npcs).find(n=>n.id==='safari_teeth');assert.deepEqual([teeth.x,teeth.y,teeth.groundModel,teeth.hideWhen],[28,14,'teeth','teeth']);
const mo=maps.flatMap(m=>m.items).find(i=>i.key==='waterfall');assert(mo);assert.deepEqual([mo.x,mo.y,mo.progressFlag],[12,16,'waterfall']);
const state={progress:{}},member={bag:{},rewards:{},coins:0},catalog={...fieldItems,waterfall:{name:'MO07 · Cascada'}};
assert(pickupInReach({x:mo.x,y:mo.y+1},mo));assert(!pickupInReach({x:mo.x,y:mo.y},mo));collectFieldItem(state,member,mo,catalog);collectFieldItem(state,member,mo,catalog);assert.equal(member.bag.waterfall,1);assert.equal(state.progress.waterfall,true);
const coins=maps.flatMap(m=>m.items).find(i=>i.coins);assert.throws(()=>collectFieldItem(state,member,coins,catalog),/Monedero/);assert(!member.rewards[coins.id]);state.progress.coin_case=true;collectFieldItem(state,member,coins,catalog);collectFieldItem(state,member,coins,catalog);assert.equal(member.coins,coins.qty);
const foot=maps.flatMap(m=>m.items).find(i=>i.underfoot);assert(pickupInReach({x:foot.x,y:foot.y},foot));assert(!pickupInReach({x:foot.x+1,y:foot.y},foot));
const art=fs.readFileSync(path.join(assets,'assets/field-items/art.js'),'utf8'),keys=Object.keys(JSON.parse(art.slice(art.indexOf('=')+1).replace(/;\s*$/,'')));assert(keys.includes('teeth'));assert(keys.includes('sapphire'));assert(keys.includes('waterfall'));
fs.rmSync(merged,{recursive:true});console.log('PASS '+audit.visible+' visibles + '+audit.scripted.length+' misiones físicas + '+audit.hidden+' ocultos; 6 bajo los pies; 12 fichas; MO07 reusable; no duplicación; '+keys.length+' iconos originales');
