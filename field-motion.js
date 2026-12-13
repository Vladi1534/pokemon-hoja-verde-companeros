// Presentation only. Home tiles, movement prediction and the trainer's gaze stay authoritative.
var FieldMotion=(()=>{
 const reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const tau=2*Math.PI,clamp=t=>Math.min(1,Math.max(0,t));
 const dirs=[[1,0,'right','left'],[0,1,'down','up'],[-1,0,'left','right'],[0,-1,'up','down']];
 const hash=s=>{let n=17;for(const c of s)n=(n*31+c.charCodeAt(0))>>>0;return n;};
 const residents=new Set(['talk','guide','coach']);
 const key=(x,y)=>x+','+y;
 function plan(m){
  const taken=new Set(),paths=new Map();
  for(const list of [m.npcs,m.signs,m.blockers,m.items,m.doors,m.warps,m.portals,m.smashRocks]){
   for(const o of list||[])for(let dy=0;dy<(o.h||1);dy++)for(let dx=0;dx<(o.w||1);dx++)taken.add(key(o.x+dx,o.y+dy));
  }
  for(const b of m.buildings||[])for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)taken.add(key(x,y));
  for(const n of m.npcs){
   if(n.staticObject||n.groundModel||n.hideWhen||n.data?.challenge||n.data?.key||!residents.has(n.role)||
      /sitting|seated|clerk|nurse|statue|swimmer|fisher|snorlax|doll|rock_|_pc|_item|sign|guard|officer/.test(n.look))continue;
   const seed=hash(n.id);
   for(let j=0;j<4;j++){
    const dir=dirs[(seed+j)%4],x=n.x+dir[0],y=n.y+dir[1];
    if(taken.has(key(x,y))||m.grid[y]?.[x]!==0||m.native.semantic[y]?.[x]!==0||m.native.behavior[y]?.[x]!==0)continue;
    taken.add(key(x,y));paths.set(n.id,{seed,dir,amount:0});break;
   }
  }
  return paths;
 }
 // Draw a short trip while distant, then meet the visitor at the interaction tile.
 // A fast rider covers one tile in 75 ms. Begin the return well before contact.
 function pose(n,path,p,time,dt,near){
  if(!path)return null;
  const {dir:[dx,dy,out,back],seed}=path;
  const distance=Math.hypot(n.x-p.px,n.y-p.py);
  const period=5.9+seed%36*.1,t=(time+(seed%997)*.13)%period;
  const old=path.amount,away=t<period*.45&&!near&&distance>3.45;
  const next=clamp(old+(away?dt/.39:-dt/((distance<3.8||near) ? .16 : .4)));
  path.amount=Math.min(next,clamp((distance-1.9)/1.6));
  if(!path.amount)return null;
  const moving=old!==path.amount;
  return {x:n.x+dx*path.amount,y:n.y+dy*path.amount,moving,
   dir:moving?(path.amount>old?out:back):t<period*.27?out:dy?'left':'down'};
 }
 // The two stride frames alternate by distance instead of sampling a wall clock.
 function gait(anim,foot){
  const phase=anim?clamp(anim.elapsed/anim.duration):0;
  const stride=!!anim&&phase>.1&&phase<.86;
  const running=!!anim&&!anim.path&&anim.duration>=.09&&anim.duration<.14;
  return {phase,foot,stride,running,lift:stride?Math.round(Math.sin(phase*Math.PI)*(running?3:1)):0};
 }
 let map,paths,lastTime,step,foot=0,clock=0,lastFootfall=-1,tracks=[];
 function begin(m){
  const t=Game.time,a=Game.anim,off=reduce?.matches;
  if(map!==m||t<lastTime){
   map=m;paths=plan(m);tracks=[];step=null;lastTime=t;clock=0;lastFootfall=t;
  }
  const dt=Math.max(0,Math.min(.05,t-lastTime));lastTime=t;
  const live=Game.mode==='world'&&!UI.opened&&!off;
  if(live)clock+=dt;
  if(a&&step!==a){foot=1-foot;lastFootfall=clock;}
  step=a;
  const g=gait(a,foot),p=Game.player;
  if(!off&&a&&!a.path&&g.phase>=.32&&lastMark!==a){
   lastMark=a;
   const {x,y}=a.from,sem=m.native.semantic[y]?.[x],surf=sem===2;
   if(sem===1||surf||(!m.inside&&(g.running||Coop.state?.trainer?.cycling))){
    const [dx,dy]=DIR[p.dir]||[0,0];
    tracks.push({x:x*32+16+dx*10,y:y*32+28+dy*10,at:t,dx,dy,foot,sem});
   }
  }
  if(off)tracks.length=0;
  while(tracks.length&&t-tracks[0].at>.44)tracks.shift();
  const visitors=(Coop.state?.members||[]).filter(v=>v.id!==Coop.state.me&&v.position?.map===m.id);
  return {g,off,clock,still:clock-lastFootfall,
   resident(n){
    if(off||!paths.has(n.id)||Immersion.focus?.npc===n||n.restUntil>t||n.walkUntil>t)return null;
    const near=visitors.some(v=>Math.abs(v.position.x-n.x)+Math.abs(v.position.y-n.y)<5);
    return pose(n,paths.get(n.id),p,clock,live?dt:0,near);
   }};
 }
 let lastMark=null;
 // Avoid scaling a full sprite. In profile the front knee and trailing shoe
 // separate at toe-off, while the head leads the bag by one source pixel.
 function player(renderer,c,x,y,dir,look,frame){
  const {g,off}=frame,im=ASSET.people[look];
  if(!Game.anim||!['red','leaf'].includes(look)||!im?.complete||im.naturalWidth<144||Game.anim.path)
   return renderer.person(c,x,y,dir,look,!!Game.anim);
  const side=dir==='left'||dir==='right',base=side?2:dir==='up'?1:0;
  const index=g.stride?3+base*2+g.foot:base;
  const sprint=g.running&&!off&&g.stride;
  const lift=off?0:g.lift;
  renderer.ellipse(c,Math.round(x+16),Math.round(y+28),11-lift*.55,4,'#17363455');
  c.save();c.translate(Math.round(x+16),Math.round(y+32-lift));if(dir==='right')c.scale(-1,1);
  const blit=(row,h,shift=0)=>c.drawImage(im,index*16,row,16,h,-12+shift,-43+row*1.5,24,h*1.5);
  if(sprint&&side){
   blit(12,12,-2);blit(24,4); // forward lean, planted hip
   const leaf=look==='leaf',dark='#151627',shoe=leaf?'#b4b4d5':'#41417f',leg=leaf?'#de9473':'#73a4c5';
   const dot=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
   // Rear calf and raised heel, with the front shoe reaching out under the knee.
   dot(dark,0,-2,8,5);dot(dark,6,-4,5,5);dot(shoe,7,-3,3,3);dot(leg,2,-1,4,2);
   const knee=g.foot?-9:-7;
   dot(dark,knee,-2,10,4);dot(dark,knee-2,0,7,4);dot(leg,knee+1,-1,5,2);
   dot(shoe,knee-1,1,5,2);dot('#e1e4ff',knee-1,2,3,1);
  }else if(sprint){
   blit(12,16);blit(28,4,g.foot?2:-2);
  }else blit(0,32);
  c.restore();
 }
 function follower(renderer,c,x,y,dir,frame){
  const {g,clock,still,off}=frame;
  const idle=(clock+(Game.lead?.id||0)*.37)%5.7;
  const hop=off?0:Game.anim?Math.round(Math.sin(Math.PI*g.phase)*(g.running?4:2)):
   still>.65&&idle<.54?Math.round(Math.abs(Math.sin(tau*idle/.54))*3):0;
  renderer.follow(c,Math.round(x),Math.round(y-hop),dir,!!Game.anim||hop>0);
 }
 function sparkle(c,x,y,px,py,clock){
  const seed=(x*43+y*79+x*y*7)%101;
  const t=(clock+seed*.21)%4.2;
  if(t>.85||seed%3!==0)return;
  const w=Math.round(5*Math.sin(t/.85*Math.PI)),cx=px+8+seed%12+Math.floor(t*5),cy=py+7+seed%16;
  c.fillStyle='#baf7ff97';c.fillRect(cx-w,cy,2*w,2);c.fillRect(cx+3,cy+5,w,1);
  if(w>=4){c.fillStyle='#e6ffff';c.fillRect(cx,cy-2,2,6);}
 }
 function trail(c,ox,oy){
  for(const mark of tracks){
   const {dx,dy,sem}=mark,x=mark.x-ox,y=mark.y-oy,u=clamp((Game.time-mark.at)/.44);
   c.save();c.globalAlpha=1-u*u;
   if(sem===2){
    const w=Math.round(5+u*10);c.fillStyle='#d9ffff';
    for(const s of [-1,1]){c.fillRect(x+s*w-2,y-1,4,3);c.fillRect(x-4,y+s*Math.round(w*.4),8,2);}
   }else for(let i=0;i<(sem===1?5:3);i++){
    const side=(i%2!==mark.foot?1:-1)*(3+u*(6+i*2));
    const px=Math.round(x+dy*side-dx*(i*2+u*6)),py=Math.round(y-dx*side-dy*(i*2+u*6)-Math.sin(Math.PI*u)*(sem===1?8+i*2:4+i));
    const w=Math.max(1,Math.round(5*(1-u)));
    c.fillStyle=sem===1?'#256443':'#a77b4d88';c.fillRect(px,py,w+1,3);
    c.fillStyle=sem===1?(i%2?'#9cdd51':'#5eb64f'):'#ffe6b6cf';c.fillRect(px+(i%2),py-1,w,2);
   }
   c.restore();
  }
 }
 return {begin,player,follower,trail,sparkle,pose,gait,plan};
})();
if(typeof module==='object'&&module.exports)module.exports=FieldMotion;
