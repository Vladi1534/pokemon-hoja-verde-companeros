/* Trainers keep their registered collision tile. The player stands still while
   a scene animates their approach over the same passable native cells. */
var FieldScenes=(()=>{
 const directions=[[0,-1,'up'],[-1,0,'left'],[1,0,'right'],[0,1,'down']],dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
 function path(map,n,player,flags={}){
  const start={x:n.x,y:n.y},q=[{...start,route:[start]}],seen=new Set([start.x+','+start.y]);if(dist(n,player)>12)return [start];
  for(let i=0;i<q.length;i++){const cur=q[i];if(dist(cur,player)===1)return cur.route;if(cur.route.length>=13)continue;
   for(const [dx,dy,dir] of directions){const x=cur.x+dx,y=cur.y+dy,k=x+','+y,t=map.grid[y]?.[x];
    if(seen.has(k)||t===undefined||[2,3,7,8,10].includes(t)||x===player.x&&y===player.y)continue;seen.add(k);
    const blocks=(map.blockers||[]).some(b=>b.x===x&&b.y===y&&!flags[b.id])||[...(map.doors||[]),...(map.portals||[]),...(map.signs||[])].some(b=>b.x===x&&b.y===y)||(map.npcs||[]).some(b=>b.id!==n.id&&b.x===x&&b.y===y&&!(b.hideWhen&&flags[b.hideWhen]));
    if(!blocks)q.push({x,y,route:[...cur.route,{x,y,dir}]});
   }
  }return [start];
 }
 let current=null;const dirTo=(a,b)=>Math.abs(a.x-b.x)>Math.abs(a.y-b.y)?b.x>a.x?'right':'left':b.y>a.y?'down':'up';
 function pose(n,at=performance.now()){
  const s=current;if(!s||s.id!==n.id||s.map!==Game.mapId)return null;
  const t=(at-s.start-s.alert)/s.step,i=Math.max(0,Math.min(s.path.length-1,Math.floor(t))),a=s.path[i],b=s.path[i+1],f=Math.max(0,Math.min(1,t-i));
  return {x:a.x+(b?b.x-a.x:0)*f,y:a.y+(b?b.y-a.y:0)*f,dir:b&&t>=0?b.dir:dirTo(a,Game.player),moving:!!b&&t>=0,notice:t<0};
 }
 function depart(n,route,done){
  if(!route?.length||window.matchMedia('(prefers-reduced-motion: reduce)').matches){done();return;}
  const reversed=route.slice().reverse().map((p,i,a)=>({...p,dir:i?dirTo(a[i-1],p):'up'}));
  const s=current={map:Game.mapId,id:n.id,path:reversed,start:performance.now(),alert:0,step:140,departing:true};
  Input.clear();Game.mode='approach';s.timer=setTimeout(()=>{if(current!==s)return;clear();if(Game.mode==='approach')Game.mode='world';done();},Math.max(1,reversed.length-1)*s.step);
 }
 const clear=()=>{if(current?.timer)clearTimeout(current.timer);current=null;};
 function begin(n,after){
  const slow=!window.matchMedia('(prefers-reduced-motion: reduce)').matches,route=path(Game.map,n,Game.player,Game.flags),s=current={id:n.id,map:Game.mapId,path:route,start:performance.now(),alert:slow?300:0,step:slow?145:1};
  Input.clear();Game.mode='approach';Audio.effect('notice');Game.player.dir=dirTo(Game.player,route.at(-1));
  s.timer=setTimeout(()=>{if(current!==s||Game.mapId!==s.map||!Coop.active||Game.mode==='coop-battle'){clear();return;}
   const line=n.data?.quote||({gym:'Has llegado hasta aquí con tu equipo. ¡Veamos cómo combates!',league:'Has cruzado las puertas de la Liga. ¡Adelante!'}[n.role])||'¡Nuestras miradas se han cruzado! Te reto a un combate.';
   Game.say(n.name,(PersonalEngine.isTrainerPair?.(n)?'¡Combate doble! ':'')+String(line).replace(/\s+/g,' ').trim(),()=>after(s));
  },s.alert+Math.max(0,route.length-1)*s.step);
 }
 function beginAfter(n,route){const at=route?.at(-1);if(at)current={id:n.id,map:Game.mapId,path:[at],start:performance.now(),step:1,alert:0,departing:true};}
 return {path,pose,begin,clear,depart,beginAfter,get current(){return current;}};
})();
if(typeof module==='object'&&module.exports)module.exports=FieldScenes;
if(typeof Coop!=='undefined')(()=>{
 const challenge=Coop.challenge,apply=Coop.apply,show=Game.showLine,next=Game.next;
 let speakerNpc=null,typed=null,lastEncounter=null,postId=null;
 const say=Game.say;Game.say=function(w,lines,end){speakerNpc=FieldScenes.current?Game.map.npcs.find(n=>n.id===FieldScenes.current.id):Immersion.focus?.map===Game.mapId?Immersion.focus.npc:null;return say.call(this,w,lines,end);};
 Game.showLine=function(){show.call(this);const box=$('dialog'),text=$('dialogText'),n=speakerNpc;box.classList.toggle('with-portrait',!!n);let portrait=$('fieldPortrait');if(!portrait){portrait=document.createElement('span');portrait.id='fieldPortrait';portrait.setAttribute('aria-hidden','true');box.prepend(portrait);}
  if(n&&(n.role==='trainer'||n.role==='gym'||n.role==='league'||n.data?.trainerPic!=null)){portrait.innerHTML=BattleStage.portrait({trainerLook:n.look,trainerPic:n.data?.trainerPic});}
  else if(n&&ASSETS.people[n.look]){portrait.innerHTML='<canvas width="48" height="46"></canvas>';const ctx=portrait.firstChild.getContext('2d');ctx.imageSmoothingEnabled=false;Renderer.person(ctx,8,8,'down',n.look,false);}
  else {portrait.replaceChildren();box.classList.remove('with-portrait');}
  const line=text.textContent;typed={line,time:performance.now()};if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){typed=null;return;}
  const rec=typed;text.textContent='';const write=()=>{if(typed!==rec||Game.mode!=='dialog')return;const chars=Math.min(line.length,Math.ceil((performance.now()-rec.time)/13));text.textContent=line.slice(0,chars);if(chars<line.length)requestAnimationFrame(write);else typed=null;};requestAnimationFrame(write);
 };
 Game.next=function(){if(typed&&this.mode==='dialog'){$('dialogText').textContent=typed.line;typed=null;return;}return next.call(this);};
 Coop.challenge=function(kind,id='guide'){
  const n=Game.map?.npcs.find(n=>n.id===id);if(kind!=='coop'||!n||!['trainer','gym','league'].includes(n.role))return challenge.call(this,kind,id);
  if(FieldScenes.current)return;const reason=PersonalEngine.challengeBlock({progress:this.state.progress,league:this.state.journal?.leagueRound},n);
  if(reason){Game.say(n.name,reason);return;}
  const f=this.state.progress,key=n.data?.flag||id;if(n.role!=='league'&&(f['wins_'+key]>=3||f[key]&&(n.data?.maxWins===1||n.hideWhen||/rival|recruiter|bridge\d/.test(id)))){Game.say(n.name,n.data?.after||'Fue un buen combate. Sigue entrenando, nos veremos por Kanto.');return;}
  const friends=this.state.members.filter(m=>m.id!==this.state.me&&!m.departed&&m.position.map===Game.mapId&&this.state.serverTime-m.position.seen<20000);
  FieldScenes.begin(n,async s=>{
   if(friends.length){FieldScenes.clear();lastEncounter={id:n.id,npc:n,map:Game.mapId,path:s.path};challenge.call(this,kind,id);return;}
   Game.mode='approach';lastEncounter={id:n.id,npc:n,map:Game.mapId,path:s.path};try{await this.action('propose',{kind,npc:id});}
   finally{if(FieldScenes.current===s)FieldScenes.clear();if(Game.mode==='approach')Game.mode='world';}
  });
 };
 Coop.apply=function(data,initial=false){
  const was=FieldScenes.current,mode=Game.mode,out=apply.call(this,data,initial);if(was&&FieldScenes.current===was){if(was.map!==Game.mapId||Game.mode==='coop-battle')FieldScenes.clear();else if(Game.mode==='world'&&['approach','dialog'].includes(mode))Game.mode=mode;}
  const e=lastEncounter,b=data.battle;if(e&&b?.ended&&this.dismissed===b.id&&postId!==b.id){
   postId=b.id;lastEncounter=null;if(b.result==='victory'&&Game.mapId===e.map&&e.npc.data?.after){Immersion.focus={npc:e.npc,map:e.map,original:e.npc.dir,until:Game.time+.5};const n=e.npc,leaves=n.id==='cerulean_bridge_rival';if(leaves)FieldScenes.beginAfter?.(n,e.path);
   Game.say(n.name,String(n.data.after).replace(/\s+/g,' '),()=>{if(leaves)FieldScenes.depart(n,e.path,()=>{});});}
  }return out;
 };
})();
