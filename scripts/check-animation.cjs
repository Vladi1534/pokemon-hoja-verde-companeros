// Check the actual shipped renderer and replay, including the p3/p4 lanes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),site=__dirname.endsWith('tests');
const game=fs.readFileSync(path.join(root,site?'public':'dist','kanto-game.js'),'utf8');
function part(name){
 const start=game.indexOf('var '+name+'='),end=game.indexOf('module.exports='+name+';',start);
 assert(start>0&&end>start,name);
 const ctx={module:{exports:{}}};
 vm.runInNewContext(game.slice(start,end)+('module.exports='+name+';'),ctx);
 return ctx.module.exports;
}
const field=part('FieldMotion'),battle=part('BattleTheatre'),replay=part('BattleReplay');
const {maps}=JSON.parse(fs.readFileSync(path.join(root,site?'server':'online-server/server','world.json')));
let count=0;
for(const m of Object.values(maps).filter(m=>m.native)){
 const before=JSON.stringify(m.npcs),paths=field.plan(m),reserved=new Set();
 for(const n of m.npcs){
  const p=paths.get(n.id);if(!p)continue;
  assert(!['trainer','gym','league','heal','service'].includes(n.role));
  const x=n.x+p.dir[0],y=n.y+p.dir[1];
  assert(!reserved.has(x+','+y));reserved.add(x+','+y);
  assert.equal(m.grid[y][x],0);
  for(const group of [m.npcs,m.items,m.doors,m.blockers,m.signs])assert(!group?.some(o=>o.x===x&&o.y===y));
  let moved=false;
  for(let i=0;i<260;i++)if(field.pose(n,p,{px:-8,py:-8},i/24,1/24,false)?.moving)moved=true;
  assert(moved);assert.equal(field.pose(n,p,{px:n.x+1,py:n.y},12,.03,false),null);
  count++;
 }
 assert.equal(JSON.stringify(m.npcs),before);
}
assert(count>50);
for(const duration of [.105,.17]){
 const g=field.gait({duration,elapsed:duration/2},1);
 assert.equal(g.running,duration===.105);assert(g.stride);
 assert.equal(field.gait({duration,elapsed:duration},0).lift,0);
}
const before={id:'qa',revision:1,double:true,sides:['p1','p2','p3','p4'].map(id=>({id,active:[{name:id,hp:100}]})),log:[]};
const frozen=JSON.stringify(before);
const next={...before,revision:2,log:[
 '|move|p3a: A|Supersonic|p4a: B','|-start|p4a: B|confusion',
 '|move|p2a: C|Tail Whip|p1a: D','|-unboost|p1a: D|def|1','|-unboost|p3a: A|def|1',
 '|-boost|p2a: C|atk|1','|-status|p4a: B|psn','|-damage|p4a: B|94/100 psn|[from] psn',
 '|-curestatus|p4a: B|psn','|-heal|p4a: B|100/100','|cant|p1a: D|par',
 '|move|p3a: A|Sleep Powder|p4a: B','|-miss|p3a: A|p4a: B'
]};
const frames=replay.frames(before,next,line=>line);
assert.deepEqual(Array.from(frames.filter(s=>s.cue),s=>s.cue.side+':'+s.cue.kind),['p4:confusion','p1:down','p3:down','p2:up','p4:psn','p4:psn','p4:cure','p4:heal','p1:par']);
assert.equal(frames.filter(s=>s.moveId).at(-1).hit,false);
assert.equal(JSON.stringify(before),frozen);
assert.equal(battle.recipe('Supersonic'),'pulse');
const art=JSON.parse(game.split('var BATTLE_THEATRE_ART=')[1].split('\n')[0].replace(/;\s*$/,''));
for(const k of ['psn','tox','brn','frz','par','slp','confusion','up','down','heal','cure','flinch','shield']){
 let peak=0;
 for(let i=0;i<40;i++){
  const objects=battle.reactionObjects(k,i/40,{x:142,y:60});
  peak=Math.max(peak,objects.length);
  assert(objects.every(q=>art.regions[q.id]&&[q.x,q.y,q.f,q.r,q.alpha,q.s,q.sy].every(Number.isFinite)));
 }
 assert(peak>0&&peak<12,k);
}
console.log('PASS',count,'resident paths, walking and running, 13 battle reactions, misses and doubles');

