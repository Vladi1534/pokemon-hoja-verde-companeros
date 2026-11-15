/* Field gear shares one dispatcher on Pages, offline and in a room. */
(()=>{
 const entries=HGInterface.entries,use=HGInterface.use,interact=Game.interact,open=TrainerServices.open;
 const rods=PersonalEngine.rods||{},known=()=>Object.keys(rods).filter(k=>Coop.state?.trainer.bag[k]);
 let casting=false;
 async function cast(rod){
  if(casting||Game.mode!=='world')return;UI.close(true);casting=true;Game.mode='fishing';Input.clear();
  const a=document.createElement('div');a.className='field-cast';a.setAttribute('role','status');a.innerHTML='<i></i><b>El sedal toca el agua…</b>';$('screen').append(a);
  try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)await new Promise(r=>setTimeout(r,430));await Coop.action('fish',{rod});}
  finally{casting=false;a.remove();if(Game.mode==='fishing')Game.mode='world';}
 }
 HGInterface.entries=function(){return entries.call(this).map(i=>Object.hasOwn(rods,i.key)?{...i,passive:false}:i);};
 HGInterface.use=function(i,b){if(i&&Object.hasOwn(rods,i.key)){if(b)return UI.toast('Usa la caña fuera del combate.');return cast(i.key);}return use.call(this,i,b);};
 Game.interact=function(){
  if(!Coop.active||this.mode!=='world'||this.busy)return interact.call(this);const p=this.player,m=this.map,[dx,dy]=DIR[p.dir],x=p.x+dx,y=p.y+dy;
  if(m.npcs.some(n=>!(n.hideWhen&&this.flags[n.hideWhen])&&n.x===x&&n.y===y)||m.signs.some(n=>n.x===x&&n.y===y)||m.doors.some(n=>n.x===x&&n.y===y)||m.items.some(n=>!this.flags[n.id]&&n.x===x&&n.y===y))return interact.call(this);
  const water=m.grid[y]?.[x]===3||m.native?.encounter[y]?.[x]===2;
  if(water){const owned=known();if(!owned.length){this.say('Orilla','El Gurú de la pesca de Ciudad Carmín regala una Caña Vieja. Con Surf también puedes explorar el agua.');return;}
   if(owned.length===1)return cast(owned[0]);return UI.ask('Pescar','¿Qué caña quieres lanzar?',[...owned.map(rod=>({label:rods[rod],fn:()=>cast(rod)})),{label:'Guardar la caña',fn:()=>UI.close(true)}]);}
  const rock=m.smashRocks?.find(n=>n.x===x&&n.y===y&&!this.flags[n.id]);if(rock)return Coop.action('smash',{rock:rock.id});
  return interact.call(this);
 };
 TrainerServices.open=function(d){if(d.service==='safari_pass'){return UI.ask('Zona Safari',d.text,[{label:'Entrar · ₽500',fn:()=>{UI.close(true);Coop.action('quest',{npc:d.npc,buyPass:true});}},{label:'Ahora no',fn:()=>UI.close(true)}]);}return open.call(this,d);};
 const objective=HGInterface.objective;HGInterface.objective=function(){objective.call(this);const p=Coop.state?.progress;if(!p?.safari_pass||!/^SafariZone_/.test(Game.map?.native?.name))return;const sub=$('placeSub');if(sub)sub.textContent='Safari · '+p.safari_balls+' Balls · '+p.safari_steps+' pasos';};
})();
