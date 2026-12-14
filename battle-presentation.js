/* Replay authoritative simulator events in order. This never changes battle rules. */
var BattleReplay=(()=>{
 const copy=value=>JSON.parse(JSON.stringify(value));
 const sideOf=actor=>/^p[1-4]/.exec(actor||'')?.[0];
 function freshLines(previous,next){
  const events=next.you?.events||next.events,cursor=(previous.you?.events||previous.events)?.at(-1)?.seq;
  if(Number.isFinite(cursor)&&events)return events.filter(e=>e.seq>cursor).map(e=>e.line);
  const old=previous.log||[],current=next.log||[];
  for(let overlap=Math.min(old.length,current.length);overlap>0;overlap--)
   if(old.slice(-overlap).every((line,i)=>line===current[i]))return current.slice(overlap);
  return current;
 }
 function condition(view,sideId,value){
  const mon=view.sides.find(s=>s.id===sideId)?.active[0];if(!mon)return;
  const match=/^(-?\d+)(?:\/(\d+))?(?:\s+(\w+))?/.exec(value||'');if(!match)return;
  mon.hp=match[2]?Math.max(0,Math.min(100,Math.ceil(100*Number(match[1])/Math.max(1,Number(match[2]))))):0;
  const roster=view.sides.find(s=>s.id===sideId)?.roster?.find(m=>m.active);if(roster)roster.fainted=mon.hp===0;
  mon.fainted=mon.hp===0;mon.status=['psn','tox','brn','par','slp','frz'].includes(match[3])?match[3]:'';
  if(view.you&&(view.you.side===sideId||view.double&&sideId==='p3')){const own=view.you.team.find(p=>view.double?p.lane===sideId:p.active);if(own){own.hp=Math.min(own.maxHp,Math.max(0,view.you.events&&match[2]?Number(match[1]):Math.round(mon.hp*own.maxHp/100)));own.fainted=mon.fainted;own.status=mon.status;}}
 }
 function reaction(kind,p){
  const tag=p[3];
  if(kind==='-status'||kind==='cant'&&['slp','frz','par','flinch'].includes(tag))return tag;
  if(kind==='-boost'||kind==='-unboost')return kind==='-boost'?'up':'down';
  if(kind==='-curestatus'||kind==='-end'&&tag==='confusion')return 'cure';
  if(kind==='-heal')return 'heal';
  if(kind==='-damage'){
   const from=p.find(v=>v.startsWith('[from] '))?.slice(7);
   return ['psn','brn','tox','confusion'].includes(from)?from:null;
  }
  if((kind==='-start'||kind==='-activate')&&tag==='confusion')return 'confusion';
  if(kind==='-activate'&&/^move: (Protect|Detect)$/.test(tag))return 'shield';
  return null;
 }
 function frames(previous,next,translate){
  if(!previous||previous.id!==next.id||next.revision<=previous.revision)return [];
  const view=copy(previous),out=[];let messages=[];
  view.ended=false;view.result=null;view.rewarded=false;
  if(view.you){view.you.ready=true;view.you.wait=true;}
  const push=(actor=null,delay=650,sfx=null,target=null)=>out.push({view:copy(view),messages:[...messages],actor,delay,sfx,target});
  const lines=freshLines(previous,next);for(let ix=0;ix<lines.length;ix++){const line=lines[ix];
   const p=line.split('|'),kind=p[1],id=sideOf(p[2]),text=translate(line);
   const effect=reaction(kind,p);
   const cue=effect&&id?{side:id,kind:effect}:null;
   if(kind==='turn'){view.turn=Number(p[2]);continue;}
   if(kind==='exp'){
    const mon=view.you?.team.find(m=>m.uid===p[3]);
    if(mon){mon.xp=+p[6];mon.level=+p[7];mon.levelXp=+p[8];mon.nextXp=p[9]?+p[9]:null;mon.maxHp=+p[11];mon.hp=Math.max(0,Math.min(mon.maxHp,+p[10]));mon.xpEarned=(mon.xpEarned||0)+Number(p[5]);}
    messages=[`${p[4]} ganó ${p[5]} puntos de experiencia.`];push(null,950);continue;
   }

   // The simulator also logs a generic result for text-only clients.
   if(kind==='message'&&lines[ix-1]?.startsWith('|ball|')&&
      ['El Pokémon escapó de la Ball.','¡Pokémon capturado!'].includes(p[2]))continue;
   if(kind==='ball'){
    const capture={side:sideOf(p[3]),key:p[2],shakes:Number(p[4]),caught:p[5]==='caught'||p[5]==='copied',copied:p[5]==='copied'};
    messages=['Lanzaste '+(({ball:'una Poké Ball',superball:'una Super Ball',ultraball:'una Ultra Ball',masterball:'la Master Ball',safariball:'una Safari Ball',cloneball:'una Clon Ball'})[p[2]]||(typeof Coop!=='undefined'&&Coop.state?.catalog?.[p[2]]?'una '+Coop.state.catalog[p[2]].name:'una Ball'))+'.'];
    push(null,700,'capture');out.at(-1).capture={...capture,phase:'throw'};
    for(let i=0;i<capture.shakes;i++){messages=['…'];push(null,450);out.at(-1).capture={...capture,phase:'shake'};}
    messages=[capture.copied?(next.encounter==='wild'?'¡Copia completada! El original sigue en combate.':'¡Copia completada! El original sigue con su entrenador.'):capture.caught?'¡Capturado!':['¡Se liberó enseguida!','¡Se escapó al primer movimiento!','¡Casi lo tenías! Se movió dos veces.','Se liberó después de tres movimientos.'][capture.shakes]||'¡Se escapó de la Ball!'];push(null,650);out.at(-1).capture={...capture,phase:capture.copied?'copied':capture.caught?'caught':'escaped'};continue;
   }
   if(kind==='move'){
    const moveId=String(p[3]).toLowerCase().replace(/[^a-z]/g,'');
    const move=(typeof PersonalEngine!=='undefined'&&PersonalEngine.moveInfo?.(moveId))||(typeof MOVES!=='undefined'?Object.values(MOVES).find(m=>m.slug?.replaceAll('-','')===moveId||m.english?.toLowerCase().replace(/[^a-z]/g,'')===moveId):null);
    const type=move?.type?move.type[0].toUpperCase()+move.type.slice(1):'Normal';
    const sfx=typeof ClassicBattle!=='undefined'?ClassicBattle.family(p[3],type,move?.category):'normal';
    let hit=true,outcome=null,charging=false;for(let j=ix+1;j<lines.length&&!/^\|(move|turn|switch|faint)\|/.test(lines[j]);j++){const tag=lines[j].split('|')[1];if(tag==='-prepare')charging=true;if(['-miss','-immune','-fail'].includes(tag)||/^\|-activate\|.*\|move: (Protect|Detect)/.test(lines[j])){hit=false;outcome=tag==='-miss'?'miss':tag==='-immune'?'immune':'blocked';break;}}
    messages=[text||p[3]];push(id,760,sfx,sideOf(p[4]));Object.assign(out.at(-1),{moveId,moveType:type,moveCategory:move?.category,hit,outcome,charging});continue;
   }
   if(['switch','drag','replace'].includes(kind)){
    const side=view.sides.find(s=>s.id===id),target=next.sides.find(s=>s.id===id)?.active[0];
    if(side&&target)side.active=[copy(target)];
    if(view.double&&view.you&&['p1','p3'].includes(id)){
     const incoming=next.you?.team.find(p=>p.lane===id);
     if(incoming)view.you.team=view.you.team.map(p=>p.uid===incoming.uid?copy(incoming):p.lane===id?{...p,active:false,lane:undefined}:p);
    }else if(view.you?.side===id){const active=next.you?.team.find(m=>m.active);if(active)view.you.team=next.you.team.map(m=>m.uid===active.uid?copy(m):{...copy(view.you.team.find(old=>old.uid===m.uid)||m),active:false});}
    condition(view,id,p[4]);
    messages=[text||'Un nuevo Pokémon entra al combate.'];push(null,680);if(!view.safari&&(view.encounter!=='wild'||view.sides.find(s=>s.id===id)?.owner))out.at(-1).release=id;continue;
   }
   if(kind==='-damage'||kind==='-heal'){
    condition(view,id,p[3]);if(text)messages.push(text);
    if(!messages.length)messages=[kind==='-damage'?'El Pokémon recibe daño.':'El Pokémon recupera PS.'];
    push(null,540,kind==='-damage'?null:'heal');if(cue)out.at(-1).cue=cue;continue;
   }
   if(kind==='faint'){condition(view,id,'0 fnt');messages.push(text);push(null,700,'faint');continue;}
   if(kind==='-status'||kind==='-curestatus'){
    const mon=view.sides.find(s=>s.id===id)?.active[0];if(mon)mon.status=kind==='-status'?p[3]:'';
   }
   if(text||cue){
    const name=(p[2]||'').replace(/^p[1-4][ab]: /,'');
    const detail=cue?.kind==='confusion'?name+(kind==='-start'?' se ha confundido.':' sigue bajo los efectos de la confusión.'):
     cue?.kind==='shield'?name+' se protege.':cue?.kind==='cure'?name+' se ha recuperado.':null;
    if(text||detail)messages.push(text||detail);
    messages=messages.slice(-3);push(null,520);if(cue)out.at(-1).cue=cue;
   }
  }
  return out;
 }
 return {frames,freshLines,reaction};
})();
if(typeof module==='object'&&module.exports)module.exports=BattleReplay;

if(typeof Coop!=='undefined')(()=>{
 const render=Coop.renderBattle,action=Coop.action;
 Coop.cancelPlayback=function(){clearTimeout(this.playbackTimer);this.playback=null;this.presentedBattle=null;};
 Coop.finishPlayback=function(){
  const latest=this.playback?.latest,notice=this.playback?.notice;if(!latest)return;
  clearTimeout(this.playbackTimer);this.playback=null;this.presentedBattle=structuredClone(latest);
  render.call(this,latest,true);$('coopBattle')?.classList.remove('playing-turn');if($('coopBattle'))delete $('coopBattle').dataset.phase;this.side();this.status();if(notice)UI.toast(notice);
 };
 Coop.playNextFrame=function(){
  const replay=this.playback;if(!replay)return;
  if(!this.active||this.dismissed===replay.latest.id||this.state?.battle?.id!==replay.latest.id){this.cancelPlayback();return;}
  const step=replay.queue.shift();if(!step){this.finishPlayback();return;}
  const previousFrame=replay.frame||this.presentedBattle;step.view.revision='animation-'+(++replay.serial);replay.frame=step.view;if(step.sfx&&typeof Audio!=='undefined')Audio.effect(step.sfx);
  render.call(this,step.view,true);
  const el=$('coopBattle');if(!el){this.cancelPlayback();return;}
  for(const side of step.view.sides){
   const was=previousFrame?.sides?.find(s=>s.id===side.id)?.active?.[0];
   if(was&&!was.fainted&&side.active[0]?.fainted&&/^p[1-4]$/.test(side.id))
    el.querySelector('.coop-fighter[data-side="'+side.id+'"]')?.classList.add('just-fainted');
  }
  if(typeof BattleStage!=='undefined')BattleStage.frame(step,previousFrame,el);
  el.classList.add('playing-turn');el.dataset.phase=step.actor?'attack-'+step.actor:'effect';if(step.sfx)el.dataset.effect=step.sfx;
  if(step.hit!==false&&step.moveCategory!=='Status'&&step.target&&step.target!==step.actor)el.querySelector(`[data-side="${step.target}"]`)?.classList.add('hurt');
  if(step.actor)el.querySelector(`[data-side="${step.actor}"]`)?.classList.add('attacking');
  el.querySelector('.coop-combat-log').innerHTML=step.messages.map(t=>`<span>${esc(t)}</span>`).join('');
  el.querySelector('.coop-command-area').innerHTML='<span class="replay-pips" aria-hidden="true">◆ ◇ ◇</span><button id="coopReplaySkip">Avanzar ▸</button>';
  $('coopBattleExit').disabled=true;
  $('coopReplaySkip').onclick=()=>this.finishPlayback();
  this.side();
  this.playbackTimer=setTimeout(()=>this.playNextFrame(),step.delay);
 };
 Coop.renderBattle=function(b,force=false){
  if(!this.active||this.dismissed===b.id){this.cancelPlayback();return;}
  if(this.playback&&this.playback.latest.id!==b.id)this.cancelPlayback();
  if(this.playback){
   if(b.revision>this.playback.latest.revision){
    this.playback.queue.push(...BattleReplay.frames(this.playback.latest,b,line=>this.logText(line)));
    this.playback.latest=structuredClone(b);
   }
   return;
  }
  const frames=BattleReplay.frames(this.presentedBattle,b,line=>this.logText(line));
  if(frames.length){
   this.playback={latest:structuredClone(b),queue:frames,serial:0};this.playNextFrame();return;
  }
  this.presentedBattle=structuredClone(b);render.call(this,b,force);
  $('coopBattle')?.classList.remove('playing-turn');
 };
 Coop.action=async function(name,args={}){
  if(this.playback&&!['checkpoint','sync'].includes(name)){UI.toast('Espera a que termine la secuencia del turno.');return;}
  return action.call(this,name,args);
 };
})();
