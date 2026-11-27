// Geographical knowledge belongs to the traveler, including when friends share a world.
import hmData from './data/hm-data.json' with {type:'json'};
export {hmData};
export const flyDestinations=hmData.destinations;
const byMap=new Map(flyDestinations.map(d=>[d.map,d]));
const byNative=new Map(flyDestinations.map(d=>[d.native,d]));
const byCenter=new Map(flyDestinations.filter(d=>d.visitIndoor).map(d=>[d.visitIndoor,d]));
const flag=d=>'fly_visit_'+d.map;
function mapOf(world,key){const m=typeof key==='string'?world?.maps?.[key]:key;return m?.aliasOf?world?.maps?.[m.aliasOf]||m:m;}
function destination(key){return byMap.get(typeof key==='string'?key:key?.map||key?.id)||byNative.get(typeof key==='string'?key:key?.native?.id);}
export function hasVisited(progress,map){const d=destination(map);return !!d&&progress?.[flag(d)]===true;}
export function recordVisit(progress,world,mapId){
 const m=mapOf(world,mapId);if(!m||m.extension||!progress)return null;
 // Route 4 is divided by Mt. Moon; Route 10 by Rock Tunnel. On either route only entering the center unlocks that side as a Fly target.
 const dest=byCenter.get(m.id)||byNative.get(m.native?.id);if(!dest||(dest.visitIndoor&&dest.visitIndoor!==m.id))return null;
 progress[flag(dest)]=true;return dest.map;
}
export function flyRegion(world,mapId){
 const m=mapOf(world,mapId);return !m||m.extension||m.inside||m.dungeon?null:hmData.origins[m.native?.id]||null;
}
// Only milestones tied to actually being on site. Being given a pass does not prove having visited each island.
const evidence={viridian:['parcel','delivery','badge8'],pewter:['badge1'],cerulean:['badge2','bicycle'],vermilion:['badge3','cut','circuit','bike_voucher','old_rod'],celadon:['badge4','tea','scope','coin_case'],fuchsia:['badge5','surf_lesson','strength','good_rod'],saffron:['badge6','silph','card_key'],lavender:['flute','tower_2_ghost','tower_3_rocket'],cinnabar:['badge7','secret_key','statues'],indigo:['champion'],oneisland:['oneisland','ruby','rainbow','rock_smash']};
export function migrateVisits(progress,world,member={}){
 recordVisit(progress,world,'pallet');
 for(const pos of [member.position,member.lastCenter]){
  const m=mapOf(world,pos?.map);if(!m||m.extension)continue;
  if(!recordVisit(progress,world,m)&&m.inside&&m.parent)recordVisit(progress,world,m.parent);
 }
 if(member.league>0)recordVisit(progress,world,'indigo');
 for(const [city,flags] of Object.entries(evidence))if(flags.some(k=>progress[k]))recordVisit(progress,world,city);
 return progress;
}
