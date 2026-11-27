/* All coordinates, quantities and flags are imported from the supplied cartridge.
   Keep scripted story rewards in their original quest so they cannot duplicate. */
const fs=require('node:fs'),path=require('node:path');
module.exports=function groundPickups(world,root=path.resolve(__dirname,'..')){
 const source=JSON.parse(fs.readFileSync(path.join(root,'assets/leafgreen-world/native-map-items.json'),'utf8')).pickups;
 const data=JSON.parse(fs.readFileSync(path.join(root,'online-server/server/data/field-items.json'),'utf8'));
 const maps=Object.values(world.maps).filter(m=>m.native&&!m.aliasOf&&!m.extension),byId=Object.fromEntries(maps.map(m=>[m.native.id,m]));
 const story={teeth:['teeth','Dientes de Oro'],scope:['scope','Scope Silph'],card_key:['card_key','Tarjeta Llave'],secret_key:['secret_key','Llave Secreta'],ruby:['ruby','Rubí'],sapphire_sighting:['sapphire_seen','Zafiro']};
 const report={visible:0,hidden:0,scripted:[],underfoot:0,coins:0};
 for(const m of maps)for(const n of m.npcs){const info=story[n.data?.key];if(!info)continue;
  if(n.nativeGraphic!=='OBJ_EVENT_GFX_ITEM_BALL'&&!['ruby','sapphire_sighting'].includes(n.data.key))continue;
  n.groundModel=n.data.key==='sapphire_sighting'?'sapphire':n.data.key;n.hideWhen=info[0];n.name=info[1];n.walk=false;n.rotate=false;
 }
 for(const row of source){const m=byId[row.nativeMapId];if(!m)throw Error('Pickup map missing: '+row.nativeMapId);
  const id=row.id.replaceAll(':','_'),script=m.npcs.find(n=>n.x===row.x&&n.y===row.y&&n.groundModel);
  if(script){m.items=m.items.filter(i=>i.id!==id);report.scripted.push({id,mission:script.id,flag:script.hideWhen});continue;}
  const key=row.itemId===0?'coins':data.byId[String(row.itemId)];if(!key)throw Error('Unmapped pickup '+row.itemSymbol);
  const item={id,x:row.x,y:row.y,key,qty:row.quantity,hidden:row.kind==='hidden',underfoot:!!row.underfoot,groundModel:row.kind==='hidden'?null:'ball',sourceItemIdFRLG:row.itemId,nativeFlag:row.oneTimeFlagId,...key==='waterfall'?{progressFlag:'waterfall'}:{},...key==='coins'?{coins:true}:{}};
  const previous=m.items.find(i=>i.id===id);if(previous)Object.assign(previous,item);else m.items.push(item);
  report[item.hidden?'hidden':'visible']++;if(item.underfoot)report.underfoot++;if(item.coins)report.coins++;
 }
 world.groundPickupsRevision=1;world.groundPickupsAudit=report;return report;
};
