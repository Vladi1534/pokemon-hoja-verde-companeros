// Copy to online-server/tests together with fixtures/postleague-routes.json.
// KANTO_ROOT exists only to run this review file outside the project checkout.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
const server=process.env.KANTO_ROOT?pathToFileURL(process.env.KANTO_ROOT+'/online-server/server/'):new URL('../server/',import.meta.url);
const {world,challengeBlock}=await import(new URL('campaign.mjs',server));
const {nativeStep}=await import(new URL('navigation.mjs',server));
const {seafoamTransition}=await import(new URL('seafoam.mjs',server));
const {icefallTiles}=await import(new URL('icefall.mjs',server));
const {legendaryInteraction}=await import(new URL('legendary.mjs',server));
const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures/postleague-routes.json',import.meta.url)));
const byName=Object.fromEntries(Object.values(world.maps).filter(m=>!m.aliasOf&&m.native).map(m=>[m.native.name,m]));
const adjacent=(p,map,object)=>p.map===map.id&&Math.abs(p.x-object.x)+Math.abs(p.y-object.y)===1;
function step(position,dir,progress,fieldMoves){
 const old=world.maps[position.map],f={...progress};
 const next=nativeStep(position,dir,{progress:f,fieldMoves});
 Object.assign(f,next.seafoamChanges,next.icefallChanges);
 delete next.seafoamChanges;delete next.icefallChanges;
 seafoamTransition(position,old,next,f);
 return {position:next,progress:f};
}
function replay(position,directions,progress,fieldMoves){
 for(const d of directions)({position,progress}=step(position,d,progress,fieldMoves));
 return {position,progress};
}
function bfs(position,progress,fieldMoves,allowed,goal){
 const key=(p,f)=>p.map+':'+p.x+','+p.y+':'+Object.entries(f).filter(([k])=>k.startsWith('icefall_')||k.startsWith('seafoam_')).sort().map(v=>v.join('=')).join(';');
 const q=[{position,progress,prev:-1,d:null}],seen=new Set([key(position,progress)]);
 for(let i=0;i<q.length;i++){
  const n=q[i];if(goal(n.position)){const directions=[];for(let j=i;q[j].prev>=0;j=q[j].prev)directions.push(q[j].d);return {...n,directions:directions.reverse()};}
  for(const d of ['up','down','left','right']){
   const next=step(n.position,d,n.progress,fieldMoves);
   if(!allowed.has(next.position.map))continue;const k=key(next.position,next.progress);
   if(seen.has(k))continue;seen.add(k);q.push({...next,prev:i,d});
  }
  assert(seen.size<250000,'Route search exceeded its deterministic budget');
 }
 return null;
}

test('Seafoam: reach lower boulders, stop both currents, meet Articuno and leave',()=>{
 const f=fixtures.seafoam;let state={position:f.start,progress:{surf_lesson:true,badge5:true,strength:true,badge4:true}};
 state=replay(state.position,f.intoPuzzle,state.progress,[57,70]);
 assert.equal(state.position.map,byName.SeafoamIslands_B3F.id);assert.deepEqual([state.position.x,state.position.y],[8,16]);
 assert(!state.progress.seafoam_deep_calm);
 state=replay(state.position,f.puzzle,state.progress,[57,70]);
 assert.equal(state.progress.seafoam_deep_calm,true);assert.equal(state.progress.seafoam_drop_3_0,true);assert.equal(state.progress.seafoam_drop_3_1,true);
 state=replay(state.position,f.intoArticuno,state.progress,[57,70]);
 const map=byName.SeafoamIslands_B4F,bird=map.npcs.find(n=>n.id==='legend_144');assert(adjacent(state.position,map,bird));assert.equal(challengeBlock({progress:state.progress},bird),'');
 state=replay(state.position,f.returnToRoute20,state.progress,[57,70]);assert.equal(state.position.map,byName.Route20.id);assert.equal(state.progress.seafoam_deep_calm,true);
});

test('Icefall: crack and fall twice, slide through B1F and obtain the reachable MO07',()=>{
 const f=fixtures.icefall;let state=replay(f.start,f.directions,{surf_lesson:true,badge5:true,badge7:true,rainbow:true},[57]);
 const floor=byName.FourIsland_IcefallCave_1F,hm=floor.items.find(i=>i.key==='waterfall');assert(adjacent(state.position,floor,hm));assert(!state.progress.waterfall);
 assert.equal(state.progress.icefall_cracked_8_3,2);assert.equal(state.progress.icefall_cracked_16_9,2);
 const tiles=icefallTiles(floor,state.progress);assert.equal(tiles['16,9'].tile,0x35b);assert.equal(tiles['8,14'].tile,0x35a);
 const roundTrip=JSON.parse(JSON.stringify(state.progress));assert.deepEqual(roundTrip,state.progress);
 state.progress.waterfall=true;
 const allowed=new Set(Object.values(byName).filter(m=>m.native.name==='FourIsland'||m.native.name.startsWith('FourIsland_IcefallCave')).map(m=>m.id));
 const back=byName.FourIsland_IcefallCave_Back,lorelei=back.npcs.find(n=>n.id==='post_lorelei');
 const into=bfs(state.position,state.progress,[57,127],allowed,p=>adjacent(p,back,lorelei));assert(into,'Waterfall must connect the MO07 route to Lorelei');
 const out=bfs(into.position,into.progress,[57,127],allowed,p=>p.map===byName.FourIsland.id);assert(out,'The deep grotto must have a route back to Four Island');
});

test('Ruby cave gate is controlled by the two original Rocket victories',()=>{
 const flags={surf_lesson:true,badge5:true,strength:true,badge4:true,rock_smash:true,badge6:true,champion:true,national:true,oneisland:true};
 const maps=Object.values(byName).filter(m=>m.native.name.startsWith('MtEmber')||['OneIsland','OneIsland_KindleRoad'].includes(m.native.name)),allowed=new Set(maps.map(m=>m.id));
 for(const m of maps)for(const b of [...m.blockers||[],...m.smashRocks||[]])flags[b.id]=true;
 const island=byName.OneIsland,start={map:island.id,...island.arrival,dir:'up'},ruby=byName.MtEmber_RubyPath_B5F;
 assert.equal(bfs(start,flags,[57,70,249],allowed,p=>p.map===ruby.id),null);
 flags.ruby_rocket_0=true;assert.equal(bfs(start,flags,[57,70,249],allowed,p=>p.map===ruby.id),null);
 flags.ruby_rocket_1=true;const into=bfs(start,flags,[57,70,249],allowed,p=>p.map===ruby.id);assert(into);
 assert(bfs(into.position,into.progress,[57,70,249],allowed,p=>p.map===island.id));
});

test('Dotted Hole: Lorelei and Cut unlock the door; N/W/E/S reaches Sapphire and exit',()=>{
 const f=fixtures.dotted,ruin=byName.SixIsland_RuinValley,door=ruin.npcs.find(n=>n.id==='cut_sapphire_door'),top=byName.SixIsland_DottedHole_1F,chamber=byName.SixIsland_DottedHole_SapphireRoom,gem=chamber.npcs.find(n=>n.id==='sapphire_sighting');
 let flags={cut:true,badge2:true,surf_lesson:true,badge5:true,strength:true,badge4:true,champion:true,national:true,ruby:true,rainbow:true};
 legendaryInteraction({progress:flags},door,true);assert(!flags.sapphire_door);
 flags.icefall_rescued=true;legendaryInteraction({progress:flags},door,false);assert(!flags.sapphire_door);
 let state=replay(f.start,f.toDoor,flags,[15,57,70]);assert(adjacent(state.position,ruin,door));
 legendaryInteraction({progress:state.progress},door,true);assert.equal(state.progress.sapphire_door,true);assert(!state.progress.sapphire_seen);
 const expected=['SixIsland_DottedHole_1F','SixIsland_DottedHole_B1F','SixIsland_DottedHole_B2F','SixIsland_DottedHole_B3F','SixIsland_DottedHole_B4F','SixIsland_DottedHole_SapphireRoom'],observed=[];
 for(const d of f.toGem){state=step(state.position,d,state.progress,[15,57,70]);const name=world.maps[state.position.map].native.name;if(name.includes('DottedHole')&&observed.at(-1)!==name)observed.push(name);}
 assert.deepEqual(observed,expected);assert(adjacent(state.position,chamber,gem));
 const correct=[[6,1],[1,5],[11,5],[6,9]];
 for(let i=1;i<=4;i++){
  const map=byName['SixIsland_DottedHole_B'+i+'F'],good=map.portals.filter(p=>p.to!==top.id);assert.equal(good.length,1);assert.deepEqual([good[0].x,good[0].y],correct[i-1]);
  for(const p of map.portals.filter(p=>p.to===top.id)){const dir=p.y===1?'up':p.y===9?'down':p.x===1?'left':'right',delta={up:[0,1],down:[0,-1],left:[1,0],right:[-1,0]}[dir];assert.equal(step({map:map.id,x:p.x+delta[0],y:p.y+delta[1],dir},dir,state.progress,[15,57,70]).position.map,top.id);}
 }
 legendaryInteraction({progress:state.progress},gem,true);assert.equal(state.progress.sapphire_seen,true);
 state=replay(state.position,f.returnRoute,state.progress,[15,57,70]);assert.equal(state.position.map,byName.SixIsland.id);
});
