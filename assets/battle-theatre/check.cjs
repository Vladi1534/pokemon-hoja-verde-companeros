/* Validate the compiled resources together with the actual production sampler. No ROM required. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'../..'),b=require(path.join(root,'battle-theatre.js'));
const art=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'art.js'),'utf8')+'\nBATTLE_THEATRE_ART;');
const dims=s=>{const png=Buffer.from(s.split(',')[1],'base64');assert.equal(png.subarray(1,4).toString(),'PNG');return [png.readUInt32BE(16),png.readUInt32BE(20)];};
const [W,H]=dims(art.atlas);let frames=0;
// Compare decoded pixels rather than keys/URLs: the regression was every item showing the same Ball.
function atlasPixels(s){
 const p=Buffer.from(s.split(',')[1],'base64'),chunks=[];const bpp=({2:3,3:1,6:4})[p[25]];
 assert.equal(p[24],8);assert(bpp);for(let offset=8;offset+12<=p.length;){const n=p.readUInt32BE(offset);if(p.toString('ascii',offset+4,offset+8)==='IDAT')chunks.push(p.subarray(offset+8,offset+8+n));offset+=12+n;}
 const raw=require('node:zlib').inflateSync(Buffer.concat(chunks)),stride=W*bpp,rows=Buffer.alloc(H*stride);let off=0;
 const paeth=(a,b,c)=>{const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c;};
 for(let y=0;y<H;y++){const filter=raw[off++];assert(filter<=4);for(let i=0;i<stride;i++){
  const k=y*stride+i,a=i>=bpp?rows[k-bpp]:0,b=y?rows[k-stride]:0,c=y&&i>=bpp?rows[k-stride-bpp]:0;
  rows[k]=raw[off++]+[0,a,b,(a+b)>>1,paeth(a,b,c)][filter];
 }}assert.equal(off,raw.length);
 return (id,frame)=>{const r=art.regions[id],x=r.xy[frame*2],y=r.xy[frame*2+1],parts=[];
  for(let j=0;j<r.h;j++)parts.push(rows.subarray((y+j)*stride+x*bpp,(y+j)*stride+(x+r.w)*bpp));
  return require('node:crypto').createHash('sha256').update(Buffer.concat(parts)).digest('hex');};
}
const pixels=atlasPixels(art.atlas);
for(const [id,r] of Object.entries(art.regions)){
 assert(r.w>0&&r.h>0&&r.xy.length%2===0,id);
 for(let i=0;i<r.xy.length;i+=2){assert(r.xy[i]>=0&&r.xy[i]+r.w<=W&&r.xy[i+1]>=0&&r.xy[i+1]+r.h<=H,id);frames++;}
}
assert.equal(Object.keys(art.fields).length,16);
for(const f of Object.values(art.fields)){assert.deepEqual(dims(f.bg),[256,160]);const base=art.bases[f.base];assert(base);const near=dims(base.near),far=dims(base.far);assert(near[0]>far[0]&&far[1]>8);}
assert.notEqual(art.fields.cave.bg,art.fields.forest.bg);assert.notEqual(art.fields.water.bg,art.fields.ice.bg);
assert.equal(b.field('hall',{title:'Alto Mando Agatha'}),'leagueGhost');assert.equal(b.field('hall',{title:'Campeón Azul'}),'champion');assert.equal(b.field('water',{title:'Tentacool salvaje'}),'water');
const a={x:52,y:85},z={x:194,y:36};
const examples={
 'Tackle':'tackle','Vine Whip':'vine','Sleep Powder':'powderSleep','Stun Spore':'powderStun','Poison Powder':'powderPoison',
 'Absorb':'drain','Leech Seed':'seed','Razor Leaf':'leaf','Solar Beam':'sunbeam','Ember':'ember','Flamethrower':'flame','Bubble':'bubble','Water Gun':'jet','Surf':'wave','Thunderbolt':'bolt','Thunder Wave':'zap','Rock Throw':'rock','Earthquake':'earth','Sand Attack':'sand','Bonemerang':'bone','Bite':'fang','Scratch':'slash','Double Kick':'kick','Karate Chop':'fist','Pin Missile':'spike','Psybeam':'psychic','Hypnosis':'hypnosis','Shadow Ball':'ghost','Sludge':'poison','Ice Beam':'ice','Gust':'wind','Sing':'song','Reflect':'guard','Recover':'restore','Calm Mind':'focus','Tail Whip':'taunt','Gyro Ball':'metal','Dragon Rage':'bluefire'
};
for(const [move,id] of Object.entries(examples)){
 assert.equal(b.recipe(move,'Normal','Physical'),id);let count=0;
 for(let i=1;i<32;i++)for(const [from,to] of [[a,z],[z,a]]){
  for(const q of b.moveObjects(id,i/32,from,to)){assert(art.regions[q.id],q.id);for(const n of ['f','x','y','s','sy','r','alpha'])assert(Number.isFinite(q[n]),move+n);assert(q.alpha>0&&q.alpha<=1);count++;}
 }
 assert(count>3,move);
}
assert.equal(b.recipe('UncataloguedMove','Ice','Special'),'ice');assert.equal(b.recipe('UncataloguedMove','Water','Status'),'focus');
const balls=['ball','superball','ultraball','masterball','safariball','netball','diveball','nestball','repeatball','timerball','luxuryball','premierball','cloneball'];
assert.equal(new Set(balls.map(k=>pixels(k,0))).size,balls.length,'Closed Balls must be visually unique');
for(const k of balls)assert.equal(new Set([0,1,2].map(i=>pixels(k,i))).size,3,'Closed, opening and open '+k);
assert.equal(b.ballKey('Great Ball'),'superball');assert.equal(b.ballKey('Poké Ball'),'ball');
for(const key of balls){
 assert.equal(b.ballKey(key),key);assert.equal(art.regions[key].xy.length,6);
 for(const [phase,states] of Object.entries({throw:[.08,.53,.64,.93],shake:[.2,.72],caught:[.4,.8],escaped:[.04,.36,.9],copied:[.04,.36,.9]})){
  for(const t of states){const q=b.captureObjects({key,phase},t,a,z,58);assert(q.opacity>=0&&q.opacity<=1);assert(q.size>0&&q.size<=1);assert(q.objects.every(o=>o.id===key||!balls.includes(o.id)));if(t<.7||phase==='caught')assert(q.objects.some(o=>o.id===key));}
 }
 assert.equal(b.captureObjects({key,phase:'throw'},.99,a,z,58).opacity,0);
 assert.equal(b.captureObjects({key,phase:'caught'},.99,a,z,58).opacity,0);
 assert.equal(b.captureObjects({key,phase:'sendout'},.1,a,z,58).opacity,0);
 for(const phase of ['escaped','copied','sendout'])assert.equal(b.captureObjects({key,phase},.99,a,z,58).opacity,1);
}
console.log('Battle theatre OK:',frames,'frames,',balls.length,'balls,',Object.keys(examples).length,'motion families,',Object.keys(art.fields).length,'fields.');
