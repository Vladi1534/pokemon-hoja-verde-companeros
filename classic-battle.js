/* Presentation only: every choice still goes through the shared simulator. */
var ClassicBattle = (() => {
 const clamp=n=>Math.max(0,Math.min(100,Number(n)||0));
 function experience(mon){return !mon?.nextXp?(mon?.level>=100?100:0):clamp(100*(mon.xp-mon.levelXp)/(mon.nextXp-mon.levelXp));}
 function family(name,type,category){
  const id=String(name).toLowerCase().replace(/[^a-z]/g,'');
  if(/growl|tailwhip|leer|harden|defensecurl|withdraw|swordsdance|agility|focusenergy/.test(id))return 'status';
  if(/recover|rest|softboiled|synthesis|moonlight|morningsun/.test(id))return 'heal';
  if(/bite|crunch/.test(id))return 'bite';
  if(/scratch|slash|cut|claw|fury/.test(id))return 'scratch';
  if(category==='Status'||category==='status')return ['Psychic','Ghost'].includes(type)?'psychic':'status';
  return ({Water:'water',Fire:'fire',Grass:'grass',Electric:'electric',Psychic:'psychic',Ghost:'ghost',Ice:'ice',Ground:'ground',Rock:'rock',Flying:'wind',Bug:'bug',Poison:'poison',Dragon:'dragon',Fighting:'fighting',Steel:'steel',Dark:'dark'})[type]||(/scratch|slash|cut|claw|fury/.test(id)?'scratch':'normal');
 }
 return {experience,family};
})();
if(typeof module==='object'&&module.exports)module.exports=ClassicBattle;
if(typeof Coop!=='undefined')(()=>{
 const gender=p=>p.gender==='F'?'<em class="female">♀</em>':p.gender==='M'?'<em class="male">♂</em>':'';
 const status=p=>p.fainted?'DEB':({psn:'ENV',tox:'ENV',brn:'QUE',par:'PAR',slp:'DOR',frz:'CON'})[p.status]||'';
 Coop.battleMenu='root';
 Coop.renderBattle=function(b,force=false){
  if(!this.active||this.dismissed===b.id)return;
  let el=$('coopBattle');
  if(!el){el=document.createElement('div');el.id='coopBattle';$('screen').append(el);document.body.classList.add('online-battle');}
  const stamp=b.id+':'+b.revision;
  if(!force&&el.dataset.stamp===stamp)return;
  el.dataset.stamp=stamp;
  const ours=s=>you?['p1','p3'].includes(you.side)===['p1','p3'].includes(s.id):['p1','p3'].includes(s.id);
  const key=b.id+':'+b.turn+':'+!!b.you?.forceSwitch+(b.double?':'+b.revision:'');
  if(this.commandTurn!==key)this.firstOrder=null;
  const orders=b.you?.orders||[],order=orders[this.firstOrder?1:0];
  const you=order?{...b.you,moves:order.moves,trapped:order.trapped}:b.you;
  if(this.commandTurn!==key){this.commandTurn=key;this.battleMenu=you?.forceSwitch?'party':'root';}
  const own=you?.team.find(p=>order?p.uid===order.uid:p.active),multi=b.sides.length>2;
  const map=typeof Game!=='undefined'?Game.map:{};
  const terrain=({grass:'meadow',safari:'forest'})[b.habitat]||b.habitat||(map?.dungeon?'cave':map?.kind==='sea'?'water':map?.kind==='gym'?'gym':map?.kind==='forest'?'forest':map?.inside?'hall':map?.kind==='town'?'town':'meadow');
  el.className='coop-battle classic-battle '+(multi?'doubles':'singles');
  el.dataset.terrain=terrain;el.dataset.wild=String(['wild','ghost'].includes(b.encounter));el.dataset.safari=String(!!b.safari);
  const count={ally:0,enemy:0};
  const airborne=new Set([12,15,16,17,18,21,22,41,42,49,81,82,92,93,109,110,142,144,145,146,149,151,166,169,176,178,187,188,189,193,198,200,201,207,226,227,249,250,251]);
  const stance=(p,hp)=>p.fainted?'out':p.status==='frz'?'frozen':p.status==='slp'?'asleep':hp<=20?'tired':airborne.has(p.id)?'flying':'ready';
  const fighters=b.sides.slice().sort((a,c)=>Number(ours(a))-Number(ours(c))).map(s=>s.active.map(p=>{
   const ally=ours(s),side=ally?'ally':'enemy',slot=count[side]++,active=b.double?you?.team.find(m=>m.lane===s.id):you?.side===s.id?you.team.find(m=>m.active):null;
   const mine=active?{...this.state.trainer?.party.find(m=>m.uid===active.uid),...active}:null;
   const mon=mine?{...p,...mine}:p,progress=mine?ClassicBattle.experience(mine):0;
   const sprites=typeof BATTLE_SPRITES!=='undefined'?BATTLE_SPRITES:ASSETS;
   const artId=mon.form&&mon.form!=='A'?p.id+'-'+mon.form:p.id;const source=(ally?sprites.back:sprites.front)[artId]||ASSETS.front[p.id],cloned=!!mon.clone||mon.cloneVariant;
   const pic=CloneAppearance.sprite(source,p.id,cloned);
   const bounds=sprites.bounds?.[ally?'back':'front']?.[artId];
   const pad=bounds?(96-bounds[3])/96*100:0;
   const scale=bounds?96/Math.max(1,bounds[3]-bounds[1]):1;
   if(mine)mine.hp=Math.max(0,Math.min(mine.maxHp,mine.hp));const hp=Math.max(0,Math.min(100,mine?Math.ceil(mine.hp/mine.maxHp*100):p.hp));
   if(b.safari&&ally)return '';return `<div data-side="${s.id}" data-stance="${stance(p,hp)}" class="coop-fighter ${side} slot-${slot} ${p.fainted?'fainted':''}">
    <div class="battle-platform"></div><img class="battle-sprite" style="--sprite-pad:${pad}%;--sprite-scale:${scale}" src="${pic}" ${cloned?`data-clone-source="${esc(source)}" data-clone-species="${p.id}"`:""} alt="${esc(p.name)} ${ally?'de espaldas':'rival'}">
    <section class="coop-fighter-card" aria-label="${esc(p.name)}: ${mine?mine.hp+' de '+mine.maxHp:hp+'%'} PS">
     <div class="classic-name"><b>${esc(p.name)}${gender(mon)}</b><span>Nv. ${mon.level||p.level}</span></div>
     <div class="battle-health"><strong>${status(p)||'PS'}</strong><div class="hpbar"><i style="width:${hp}%;--health:${hp<=20?'#ed6564':hp<50?'#efc958':'#5fd7a0'}"></i></div></div>
     ${mine?`<div class="battle-hp-number">${mine.hp} / ${mine.maxHp}</div><div class="battle-exp" role="progressbar" aria-label="Experiencia de ${esc(p.name)}" aria-valuenow="${Math.round(progress)}" aria-valuemin="0" aria-valuemax="100"><small>EXP</small><div><i style="width:${progress}%"></i></div></div>`:''}
     ${multi?`<small class="battle-trainer">${esc(s.trainer)}</small>`:''}
    </section></div>`;
  }).join('')).join('');
  const gains=b.ended?(you?.team||[]).filter(p=>p.xpEarned).map(p=>`${p.name} +${p.xpEarned} EXP`).join(' · '):'';
  const result=b.result==='victory'?(new Set(b.sides.filter(s=>s.owner).map(s=>s.owner)).size>1?'¡Victoria en equipo!':'¡Has ganado el combate!'):b.result==='captured'?'¡Pokémon capturado!':b.result==='escaped'?'¡Escapaste sin problemas!':b.result==='safari_fled'?'El Pokémon se alejó.':b.result==='defeat'?'Tu equipo necesita descansar.':b.result==='draw'?'El combate termina en empate':b.result==='pvp'?`Gana ${this.state.members.find(m=>m.id===b.winner)?.name||'tu rival'}`:'';
  const logs=(b.log||[]).map(l=>this.logText(l)).filter(Boolean).slice(-1);
  let message=b.ended?result:you?.forceSwitch?'Elige otro Pokémon para continuar.':you?.ready||you?.wait?(logs.at(-1)||'Esperando el siguiente turno…'):`¿Qué hará ${own?.name||'tu Pokémon'}?`;
  if(order&&!you.wait&&!you.ready){
   const which=orders.length===2?(this.firstOrder?'2/2':'1/2'):'2 vs. 2';
   message=which+' · '+(you.forceSwitch?'Elige el relevo de '+own.name:'¿Qué hará '+own.name+'?');
  }
  if(b.safari&&!b.ended)message=b.safari.bait?'Está comiendo. ¿Qué harás?':b.safari.anger?'Está enfadado. ¿Qué harás?':'Te observa con cautela. ¿Qué harás?';
  const menu=this.battleMenu;
  let commands='';
  if(b.ended)commands=`<button class="battle-continue" id="coopBattleDone">${b.result==='defeat'?'Continuar la aventura':'Volver al mapa'} <span>▶</span></button>${gains?`<small class="battle-reward">${esc(gains)}</small>`:''}`;
  else if(!you)commands='<p>Observando el combate.</p><button id="coopBattleDone">Volver al mapa</button>';
  else if(you.ready||you.wait)commands='<p class="coop-wait">Esperando la decisión del otro entrenador…</p>';
  else if(b.safari)commands='<div class="battle-command-grid"><button class="fight" data-safari="ball">SAFARI BALL <small>×'+b.safari.balls+'</small></button><button class="bag" data-safari="bait">CEBO</button><button class="party" data-safari="rock">PIEDRA</button><button class="run" data-safari="run">HUIR</button></div>';
  else if(menu==='moves'&&!you.forceSwitch)commands=`<div class="battle-move-grid">${you.moves.map((m,i)=>`<button data-online-choice data-move="${i}" ${m.disabled||m.pp===0?'disabled':''} style="--move-color:${typeof TYPE_COLORS!=='undefined'?TYPE_COLORS[(m.type||'normal').toLowerCase()]||'#829273':'#829273'}"><b>${esc(this.moveName(m.move))}</b><small>${esc(TYPE_NAMES[(m.type||'').toLowerCase()]||m.type||'')} · ${{Physical:'Físico',Special:'Especial',Status:'Estado'}[m.category]||''} <span>${m.pp===undefined?'Preparado':m.pp+'/'+m.maxpp+' PP'}</span></small></button>`).join('')}</div><button class="battle-back" data-battle-menu="root">‹ Volver</button>`;
  else if(menu==='party'||you.forceSwitch)commands=`<div class="battle-party-grid">${you.team.map((p,i)=>`<button data-online-choice data-switch="${i+1}" ${p.active||p.fainted||you.trapped||this.firstOrder==='switch '+(i+1)?'disabled':''}>${CloneAppearance.image(ASSETS.front[p.id],p.id,p.cloneVariant)}<span><b>${esc(p.name)}</b><small>${p.hp}/${p.maxHp} PS</small></span></button>`).join('')}</div>${!you.forceSwitch?'<button class="battle-back" data-battle-menu="root">‹ Volver</button>':''}`;
  else commands='<div class="battle-command-grid"><button class="fight" data-battle-menu="moves"><span>⚔</span> LUCHA</button><button class="bag" id="onlineBattleBag"><span>▣</span> MOCHILA</button><button class="party" data-battle-menu="party"><span>◉</span> POKÉMON</button><button class="run" id="battleRun"><span>➜</span> HUIDA</button></div>';
  if(order&&this.firstOrder){
   const undo='<button id="redoOrder">↶ Repetir órdenes</button>';
   commands=you.forceSwitch?commands+undo:commands.replace(/<button class="bag".*?<\/button>/,undo);
  }
  if(you?.pendingClone?.ready)commands=`<div class="clone-ready"><span>◈ ${esc(you.pendingClone.name)} · clon listo en el PC</span><button id="cloneReceive">Elegir destino / mote</button></div>`+commands;
  el.innerHTML=`<div class="coop-battle-top"><span>${esc(b.title||'Combate Pokémon')}</span><b>Turno ${b.turn} <small id="coopDeadline"></small></b><button id="coopBattleExit" aria-label="Opciones del combate">•••</button></div><div class="coop-arena"><div class="battle-scenery" aria-hidden="true"></div>${fighters}${b.safari&&typeof BattleStage!=='undefined'?`<div class="safari-observer" aria-hidden="true">${BattleStage.portrait(b.sides.find(s=>s.id===(you?.side||'p1')),true)}</div><section class="safari-counter" aria-label="Expedición Safari"><small>PARQUE SAFARI</small><b>Safari Balls <em>×${b.safari.balls}</em></b><span>${b.safari.steps} pasos restantes</span></section>`:''}${typeof BattleStage!=='undefined'?BattleStage.rosters(b):''}</div><div class="coop-combat-log" role="status"><span>${esc(message)}</span>${b.ended&&b.result==='defeat'?'<small>Tu progreso se conserva.</small>':''}</div><div class="coop-command-area">${commands}</div>`;
  if(typeof BattleTheatre!=='undefined')BattleTheatre.scene(el,terrain,b);
  el.querySelectorAll('[data-safari]').forEach(button=>button.onclick=()=>this.action('safari',{battle:b.id,turn:b.turn,command:button.dataset.safari}));
  if($('redoOrder'))$('redoOrder').onclick=()=>{this.firstOrder=null;this.battleMenu=you.forceSwitch?'party':'root';this.renderBattle(b,true);};
  const done=()=>{this.dismissed=b.id;this.battleMenu='root';this.apply(this.state);this.side();};
  if($('cloneReceive'))$('cloneReceive').onclick=()=>CloneUI.receive(b);
  if($('coopBattleDone'))$('coopBattleDone').onclick=done;
  $('coopBattleExit').onclick=()=>{if(b.ended||!you)return done();UI.ask('Combate en curso','La partida se guarda automáticamente. Puedes continuar o retirarte del combate.',[{label:'Seguir combatiendo',fn:()=>UI.close(true)},{label:'Registro y reglas',fn:()=>this.battleJournal(b)},{label:b.encounter==='wild'?'Huir':'Rendirme',fn:async()=>{UI.close(true);await this.action('concede');}}]);};
  el.querySelectorAll('[data-battle-menu]').forEach(button=>button.onclick=()=>{this.battleMenu=button.dataset.battleMenu;Audio.effect('menu');this.renderBattle(b,true);});
  if($('onlineBattleBag'))$('onlineBattleBag').onclick=()=>{if(b.double)UI.toast('Un objeto consume el turno de ambos Pokémon.');if(b.temporary)return UI.toast('En duelos y prácticas no se usan objetos.');this.bag(b);};
  if($('battleRun'))$('battleRun').onclick=()=>{if(b.encounter!=='wild'){UI.toast('¡No puedes huir de un combate contra un entrenador!');return;}this.action('flee',{battle:b.id,turn:b.turn,forceSwitch:false});};
  el.querySelectorAll('[data-move]').forEach(button=>button.onclick=()=>{
   const i=+button.dataset.move,m=you.moves[i];
   if(multi&&['normal','any','adjacentFoe','adjacentAlly','adjacentAllyOrSelf'].includes(m.target)){
    if(b.double&&m.target.startsWith('adjacentAlly')){
     const allies=you.team.filter(p=>p.active&&!p.fainted&&(m.target==='adjacentAllyOrSelf'||p.uid!==order.uid));
     if(!allies.length)return UI.toast('No hay otro aliado disponible.');
     return UI.ask('Elige un aliado',this.moveName(m.move),allies.map(p=>({label:p.name,fn:()=>{UI.close(true);this.sendChoice(b,'move '+(i+1)+(p.lane==='p1'?' -1':' -2'));}})));
    }
    const targets=b.sides.filter(s=>!ours(s)).flatMap((s,j)=>s.active.filter(p=>!p.fainted).map(p=>({label:p.name+' · '+s.trainer,loc:j+1})));
    UI.ask('Elige el objetivo',this.moveName(m.move),targets.map(t=>({label:t.label,fn:()=>{UI.close(true);this.sendChoice(b,'move '+(i+1)+' '+t.loc);}})));
   }else this.sendChoice(b,'move '+(i+1));
  });
  el.querySelectorAll('[data-switch]').forEach(button=>button.onclick=()=>this.sendChoice(b,'switch '+button.dataset.switch));
 };
 const singleChoice=Coop.sendChoice;
 Coop.sendChoice=function(b,choice){
  if(!b.double)return singleChoice.call(this,b,choice);
  if(this.requestBusy||this.playback||b.id!==this.state.battle?.id||b.revision!==this.state.battle.revision)return;
  const orders=b.you.orders;
  if(!orders.length)return;
  if(orders.length===2&&!this.firstOrder){
   this.firstOrder=choice;
   this.battleMenu=b.you.forceSwitch?'party':'root';
   return this.renderBattle(b,true);
  }
  const pair=['pass','pass'];
  if(this.firstOrder)pair[orders[0].slot]=this.firstOrder;
  pair[orders.at(-1).slot]=choice;
  this.firstOrder=null;
  this.battleMenu=b.you.forceSwitch?'party':'root';
  this.renderBattle(b,true);
  return singleChoice.call(this,b,pair.join(','));
 };
 const translate=Coop.logText;
 Coop.logText=function(line){const p=line.split('|');if(p[1]==='message')return p[2];if(p[1]==='-fail')return '¡Pero falló!';if(p[1]==='-immune')return 'No afecta al rival…';return translate.call(this,line);};
})();
