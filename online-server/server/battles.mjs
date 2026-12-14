import {captureKeys,statusBonus} from './capture.mjs';
import {afterStoryBattle} from './postleague.mjs';
import {resetEncounterPace} from './encounter-pace.mjs';
import {trainerChoice} from './trainer-ai.mjs';
import {Battle, Dex, Pokemon} from '@pkmn/sim';
import {createClone,donorKey,legendaryDonor,nameClone} from './clones.mjs';
import {createMon,initializeMember,toSet,heal,stats,gainXP,gainEV,autoLearn,species,threshold,move,addMon,captureAttempt,captureOdds,rng,items,useItem} from './creatures.mjs';
import {victory,campaignFor,world,encounter} from './campaign.mjs';
for (const generation of [3,4]) if(!Dex.formats.get('gen'+generation+'companerosmulti').exists) Dex.formats.extend([
 {name:'[Gen '+generation+'] Companeros Doubles',mod:'gen'+generation,gameType:'doubles',ruleset:['Cancel Mod','Max Team Size = 6','Max Move Count = 4']},
 {name:'[Gen '+generation+'] Companeros Multi',mod:'gen'+generation,gameType:'multi',ruleset:['Cancel Mod','Max Team Size = 6','Max Move Count = 4']},
 {name:'[Gen '+generation+'] Companeros Singles',mod:'gen'+generation,gameType:'singles',ruleset:['Cancel Mod','Max Team Size = 6','Max Move Count = 4']},
]);
const hp=(n,max)=>Math.max(0,Math.min(max,Math.trunc(n)||0));
export const pokemon=(id,level)=>toSet(createMon(id,level));
export function party(member){initializeMember(member,true);return member.party.filter(m=>!m.eggSteps).map(toSet);}
export function newBattle(state,proposal,now){
 const ids=proposal.players,humans=ids.map(id=>state.members.find(m=>m.id===id));for(const m of humans)initializeMember(m,true);
 const enc=proposal.encounter||{kind:'practice',name:'Guías de Ruta',team:[[19,7],[10,7]],flag:'training'};
 const temporary=proposal.kind==='pvp'||enc.kind==='practice',multi=proposal.kind!=='pvp'&&enc.kind!=='wild'&&ids.length===2;
 const rewardOwners=humans.filter(m=>{if(!state.personal||!enc.flag||temporary)return true;const ctx=campaignFor(state,m),n=world.maps[humans[0].position.map]?.npcs.find(n=>n.id===proposal.npc);if(n){try{const own=encounter(ctx,m,m.position,n);return own.flag===enc.flag&&(enc.kind!=='league'||own.round===enc.round);}catch{return false;}}return enc.repeatable?(ctx.progress['wins_'+enc.flag]??Number(!!ctx.progress[enc.flag]))<3:enc.kind==='league'?ctx.league===enc.round:!ctx.progress[enc.flag];}).map(m=>m.id);
 const owners={p1:ids[0],...(proposal.kind==='pvp'?{p2:ids[1]}:multi?{p3:ids[1]}:{})};
 const humanParty=m=>{const mons=m.party.filter(p=>!p.eggSteps).map(p=>structuredClone(p));if(temporary)mons.forEach(heal);if(!mons.some(p=>p.hp>0))throw Error('Tu equipo está debilitado. Vuelve a un Centro Pokémon.');return mons.sort((a,b)=>Number(a.hp<=0)-Number(b.hp<=0));};
 const opponent=(id,l,i)=>{if(enc.roamer&&i===0)return structuredClone(enc.roamerMon);const set=enc.sets?.[i],preset=set?.species===id?{ivs:Object.fromEntries(['hp','atk','def','spa','spd','spe'].map(k=>[k,set.iv||0])),...(set.heldItemId?{heldItem:Object.keys(items).find(k=>items[k].held&&items[k].sourceItemIdFRLG===set.heldItemId)}:{}),...(Array.isArray(set.moves)?{moves:set.moves.filter(v=>move(v)).map(id=>({id,pp:move(id).pp}))}:{})}:{};return createMon(id,Math.min(100,l+(multi?1:0)),'npc',preset);};
 const model={p1:humanParty(humans[0]),p2:proposal.kind==='pvp'?humanParty(humans[1]):(multi&&enc.opponents?enc.opponents[0].team:enc.team).map(([id,l],i)=>opponent(id,l,i))};
 if(multi){model.p3=humanParty(humans[1]);model.p4=(enc.opponents?.[1]?.team||enc.team).map(([id,l],i)=>opponent(id,l,i));}
 if(enc.form&&model.p2[0]?.species===201)model.p2[0].form=enc.form;
 const doubles=enc.doubles&&ids.length===1&&proposal.kind==='coop';
 if(doubles&&model.p1.filter(p=>p.hp>0).length<2)throw Error('Para este combate doble necesitas dos Pokémon disponibles.');
 const opts={formatid:doubles?'gen4companerosdoubles':multi?'gen4companerosmulti':'gen4companerossingles',seed:Array.from(crypto.getRandomValues(new Uint16Array(4)))};
 for(const [side,mons] of Object.entries(model))opts[side]={name:owners[side]?side+' '+state.members.find(m=>m.id===owners[side]).name:(multi&&enc.opponents?enc.opponents[side==='p4'?1:0].name:enc.name+(side==='p4'?' · refuerzo':'')),team:mons.map((m,i)=>({...toSet(m),campaignUid:m.uid,campaignSlot:i,campaignForm:m.form,cloneVariant:!!m.clone||!!enc.cloneTeam&&!owners[side]}))};
 const b=new Battle(opts);
 for(const side of b.sides){for(const mon of side.pokemon){const saved=model[side.id].find(m=>m.uid===mon.set.campaignUid);mon.hp=hp(saved.hp,mon.maxhp);mon.fainted=mon.hp<=0;mon.status=saved.status;mon.statusState={id:mon.status,target:mon,...saved.statusState};for(const slots of [mon.moveSlots,mon.baseMoveSlots])for(const slot of slots){slot.maxpp=b.dex.moves.get(slot.id).pp;slot.pp=saved.moves.find(m=>move(m.id).slug.replaceAll('-','')===slot.id)?.pp??slot.maxpp;slot.ppUps=0;}}side.pokemonLeft=side.pokemon.filter(p=>!p.fainted).length;}
 if(enc.memory)b.add('message',enc.memory);
 b.makeRequest('move');state.battle={id:crypto.randomUUID(),kind:proposal.kind,npc:proposal.npc,encounter:enc,temporary,owners,rewardOwners,model,created:now,deadline:now+90000,revision:0,result:null,rewarded:false,participation:{},defeated:[],xp:{},evs:{},settled:false,xpImmediate:true,xpEvents:[],participationByFoe:{}};if(enc.safari){const f=campaignFor(state,humans[0]).progress,base=Math.floor(species(enc.team[0][0]).captureRate*100/1275);state.battle.safari={balls:f.safari_balls??30,steps:f.safari_steps??600,base,factor:base,escape:Math.max(2,Math.floor((enc.fleeRate??50)*100/1275)),bait:0,anger:0};}refreshBattle(state,b,now);return b;
}
function publicEvents(log,ownerSide,extra=[]){const out=[];for(let i=0;i<log.length;i++){let line=log[i];if(line.startsWith('|split|')){const privateSide=line.split('|')[2];i+=2;line=log[ownerSide===privateSide?i-1:i];}if(line&&!/^\|(debug|error|request|seed|teamsize|player|gametype|gen|tier|rule|start|t:|upkeep)\|/.test(line))out.push({seq:i,line});}return [...out,...extra.filter(e=>!ownerSide||e.side===ownerSide)].sort((a,b)=>a.seq-b.seq).slice(-100);}

function track(state,b){
 const st=state.battle;if(st.temporary)return;
 st.participationByFoe ||= {};st.xpEvents ||= [];
 for(const side of b.sides){if(st.owners[side.id])continue;
  for(const foe of side.pokemon){const uid=foe.set.campaignUid;if(st.defeated.includes(uid)||!foe.isActive&&!foe.fainted)continue;
   const facing=st.participationByFoe[uid] ||= {};
   for(const [sid,owner]of Object.entries(st.owners)){const part=facing[owner] ||= [];for(const mon of b.getSide(sid).active)if(mon&&!part.includes(mon.set.campaignUid))part.push(mon.set.campaignUid);}
  }
 }
 for(const side of b.sides){if(st.owners[side.id])continue;for(const foe of side.pokemon){
  const uid=foe.set.campaignUid;if(!foe.fainted||st.defeated.includes(uid))continue;st.defeated.push(uid);
  const yieldData=species(foe.baseSpecies.num);if(!yieldData)continue;
  const faintSeq=b.log.findLastIndex(line=>line.startsWith('|faint|'+side.id)&&line.endsWith(': '+foe.name));let offset=0;
  for(const [sid,owner]of Object.entries(st.owners)){
   if(st.rewardOwners&&!st.rewardOwners.includes(owner))continue;
   const member=state.members.find(m=>m.id===owner),alive=b.getSide(sid).pokemon.filter(p=>p.hp>0),facing=st.participationByFoe[uid]?.[owner]||st.participation[owner]||[];
   const participants=alive.filter(p=>facing.includes(p.set.campaignUid));
   const holder=member.bag.expShare&&alive.find(p=>p.set.campaignUid===member.expShareUid);
   const eligible=[...new Set([...participants,...holder?[holder]:[]])];
   for(const p of eligible){
    const id=p.set.campaignUid,m=member.party.find(m=>m.uid===id);if(!m||m.eggSteps)continue;
    let base=Math.floor(yieldData.baseExpYield*foe.level/7);
    const share=holder?.5:1;
    let xp=(participants.includes(p)?Math.floor(base*share/Math.max(1,participants.length)):0)+(p===holder?Math.floor(base*.5):0);
    if(!['wild','ghost'].includes(st.encounter.kind))xp=Math.floor(xp*1.5);
    if(m.ot!==owner)xp=Math.floor(xp*1.5);
    xp=Math.floor(xp/Object.keys(st.owners).length);
    if(m.level>=100)xp=0;
    st.xp[id]=(st.xp[id]||0)+xp;const ev=st.evs[id] ||= {};for(const [k,v]of Object.entries(yieldData.evYield))ev[k]=(ev[k]||0)+v;
    if(st.xpImmediate){
     copyBattleState(m,p);const oldLevel=m.level,oldMax=p.maxhp;
     gainEV(m,yieldData.evYield);gainXP(m,xp,{deferLearning:true});
     if(m.level!==oldLevel){const values=stats(m);p.level=p.set.level=m.level;p.maxhp=p.baseMaxhp=values.hp;p.hp=p.hp>0?Math.max(1,hp(p.hp+values.hp-oldMax,values.hp)):0;m.hp=p.hp;p.baseStoredStats={...values};if(!p.transformed)for(const k of ['atk','def','spa','spd','spe'])p.storedStats[k]=values[k];p.speed=p.storedStats.spe;}
    }
    const shown=structuredClone(m);if(!st.xpImmediate)gainXP(shown,st.xp[id]);
    st.xpEvents.push({side:sid,seq:(faintSeq<0?b.log.length-.5:faintSeq)+.001*(++offset),line:['','exp',sid,id,m.nickname||species(m.species).name,xp,shown.xp,shown.level,threshold(m.species,shown.level),shown.level<100?threshold(m.species,shown.level+1):'',p.hp,p.maxhp].join('|')});
   }
  }
 }}
}
function copyBattleState(m,p){m.hp=hp(p.hp,stats(m).hp);m.status=p.status;m.statusState={};for(const k of ['time','startTime','duration'])if(Number.isFinite(p.statusState?.[k]))m.statusState[k]=p.statusState[k];for(const v of m.moves){const slot=p.baseMoveSlots.find(q=>q.id===move(v.id).slug.replaceAll('-',''));if(slot)v.pp=Math.min(slot.pp,move(v.id).pp);}}
function persistTeams(state,b){const st=state.battle;for(const [side,owner]of Object.entries(st.owners)){const member=state.members.find(m=>m.id===owner);for(const p of b.getSide(side).pokemon){const m=member.party.find(m=>m.uid===p.set.campaignUid);if(!m)continue;copyBattleState(m,p);if(!st.xpImmediate){gainEV(m,st.evs[m.uid]||{});gainXP(m,st.xp[m.uid]||0);}autoLearn(m);}}
}
// Freeze the night bonus at encounter start, identical offline and on the Worker.
const chileanHour=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',hourCycle:'h23'});
function captureContext(st,b,member){
 const foe=b.p2.active[0],ally=b.p1.active[0],enc=st.encounter;
 const id=foe.baseSpecies.num,hour=Number(chileanHour.format(st.created));
 const fishing=['old_rod','good_rod','super_rod'].includes(enc.method);
 const c={id,level:foe.level,gender:foe.gender,types:foe.getTypes().map(t=>t.toLowerCase()),
  allySpecies:ally?.baseSpecies.num,allyLevel:ally?.level,allyGender:ally?.gender,
  caught:!!member.caught?.[id],shiny:!!foe.set.shiny,comatose:foe.hasAbility('comatose'),
  moves:b.log.reduce((count,line)=>count+Number(line.startsWith('|move|')),0),
  fishing,water:enc.habitat==='water'||enc.method==='water_mons',cave:enc.habitat==='cave',night:hour>=20||hour<6};
 // Preserve Safari bait/rock changes relative to the species' normal rate.
 if(st.safari&&st.safari.factor!==st.safari.base)c.safariRate=Math.max(1,Math.min(255,st.safari.factor*12.75));
 return c;
}
function captureView(st,b,member){
 const {hp,maxhp,status}=b.p2.active[0],c=captureContext(st,b,member);
 const capture={},info={rule:'za',hp,maxhp,status,statusFactor:statusBonus(status),moves:c.moves,balls:{}};
 const keys=st.safari?['safariball']:captureKeys;
 for(const key of keys){
  const at=(health,condition)=>captureOdds(c.id,maxhp,health,condition,key,c);
  const o=at(hp,status);
  capture[key]=o.chance;
  if(key!=='masterball')info.balls[key]={bonus:o.bonus,delta:o.delta,healthy:at(maxhp,'').chance,noStatus:at(hp,'').chance,bestHP:o.chance===at(1,status).chance};
 }
 return {capture,captureInfo:info};
}
function receiveCapture(member,caught,key){
 caught.ot=member.id;
 caught.captureBall=key;
 if(key==='healball')heal(caught);
 if(key==='friendball')caught.friendship=150;
 addMon(member,caught);
}
export function refreshBattle(state,b,now){
 const st=state.battle;st.healthRevision=1;track(state,b);st.revision++;st.turn=b.turn;st.ended=b.ended;
 if(b.ended&&!st.settled){st.settled=true;if(st.encounter.roamer){const m=state.members.find(m=>m.id===st.owners.p1);if(m.roamer){copyBattleState(m.roamer.mon,b.p2.pokemon[0]);m.roamer.seen=true;}}for(const id of Object.values(st.owners)){const member=state.members.find(m=>m.id===id);if(member)resetEncounterPace(member);}const winning=b.sides.find(s=>s.name===b.winner),owner=winning&&st.owners[winning.id];if(!st.result)st.result=b.winner?(st.kind==='pvp'?'pvp':owner?'victory':'defeat'):'draw';st.winner=owner||null;
  if(!st.temporary){persistTeams(state,b);if(owner){victory(state,st);st.rewarded=true;for(const id of st.rewardOwners||Object.values(st.owners)){const member=state.members.find(m=>m.id===id);afterStoryBattle(campaignFor(state,member),member,st.encounter,st.result);}if(!['wild','ghost'].includes(st.encounter.kind))for(const id of st.rewardOwners||Object.values(st.owners)){const m=state.members.find(m=>m.id===id);m.money+=Math.floor(st.encounter.team.at(-1)[1]*30*(st.encounter.rematch?1/3:1));}}else if(st.encounter.kind==='league')for(const id of Object.values(st.owners))campaignFor(state,state.members.find(m=>m.id===id)).league=0;}
  else if(st.encounter.kind==='practice'&&owner){for(const id of Object.values(st.owners))campaignFor(state,state.members.find(m=>m.id===id)).progress[st.encounter.flag||'training']=true;st.rewarded=true;}
 }
 st.common={id:st.id,rulesGeneration:b.gen,kind:st.kind,encounter:st.encounter.kind,habitat:st.encounter.habitat,method:st.encounter.method,safari:st.safari||null,title:st.encounter.name,temporary:st.temporary,revision:st.revision,turn:b.turn,ended:b.ended,result:st.result,winner:st.winner,rewarded:st.rewarded,deadline:st.deadline,log:publicEvents(b.log,null,st.xpEvents).map(e=>e.line),events:publicEvents(b.log,null,st.xpEvents),sides:b.sides.map(s=>({id:s.id,trainer:st.owners[s.id]?state.members.find(m=>m.id===st.owners[s.id]).name:s.name,owner:st.owners[s.id]||null,ready:s.isChoiceDone(),trainerLook:st.owners[s.id]?state.members.find(m=>m.id===st.owners[s.id]).avatar:st.encounter.trainerLook||'gentleman',trainerPic:st.owners[s.id]?null:st.encounter.trainerPic,trainerClass:st.owners[s.id]?null:st.encounter.trainerClass,roster:s.pokemon.map(p=>({fainted:p.fainted,status:p.status,active:p.isActive})),active:s.active.filter(Boolean).map(p=>({id:p.species.num,form:p.set.campaignForm,name:p.name,level:p.level,gender:p.gender,captureBall:st.model[s.id]?.find(m=>m.uid===p.set.campaignUid)?.captureBall,cloneVariant:!!p.set.cloneVariant,hp:Math.ceil(100*hp(p.hp,p.maxhp)/p.maxhp),status:p.status,fainted:p.fainted}))}))};
 st.views={};for(const [side,id]of Object.entries(st.owners)){const s=b.getSide(side),r=s.activeRequest;const pending=st.pendingClones?.[id],clone=pending&&state.members.find(m=>m.id===id).box.find(m=>m.uid===pending.uid);st.views[id]={side,pendingClone:clone?{uid:clone.uid,name:clone.nickname||species(clone.species).name,species:clone.species,level:clone.level,ready:st.ended||st.turn>pending.turn}:null,cloneUsed:!!st.cloneUsed?.[id],events:publicEvents(b.log,side,st.xpEvents),ready:s.isChoiceDone(),forceSwitch:!!r?.forceSwitch,wait:!!r?.wait,moves:(r?.active?.[0]?.moves||[]).map(m=>({...m,type:b.dex.moves.get(m.id).type,category:b.dex.moves.get(m.id).category,power:b.dex.moves.get(m.id).basePower,accuracy:b.dex.moves.get(m.id).accuracy})),...(st.encounter.kind==='wild'&&b.p2.active[0]?.hp>0?captureView(st,b,state.members.find(m=>m.id===id)):{capture:null}),trapped:!!r?.active?.[0]?.trapped,team:s.pokemon.map(p=>({ ...battleProgress(state,st,id,p),uid:p.set.campaignUid,id:p.species.num,form:p.set.campaignForm,name:p.name,cloneVariant:!!p.set.cloneVariant,active:p.isActive,fainted:p.fainted,hp:hp(p.hp,p.maxhp),maxHp:p.maxhp,status:p.status,pp:p.moveSlots.map(m=>({id:m.id,pp:m.pp,maxpp:m.maxpp}))}))};}
 if(b.gameType==='doubles')doubleView(st,b);
 st.serialized=JSON.stringify(b.toJSON());
}
// Project two active slots onto the same four display lanes used in co-op.
// The simulator still owns exactly two teams, one bag and one reward per trainer.
function doubleView(st,b){
 const common=st.common,you=st.views[st.owners.p1],s=b.p1,r=s.activeRequest;
 common.double=true;
 const lanes=[];
 for(let i=0;i<2;i++)for(const side of common.sides){
  const id='p'+(Number(side.id[1])+2*i);
  lanes.push({...side,id,trainer:side.owner?side.trainer:st.encounter.opponents?.[i]?.name||side.trainer,
   active:side.active.slice(i,i+1),roster:side.roster.filter((p,j)=>j%2===i)});
 }
 common.sides=lanes;
 // Keep replay hit, HP, switch and faint events tied to the correct sprite.
 for(const list of [common.events,you.events])for(const e of list)
  e.line=e.line.replace(/\|p([12])b(?=:)/g,(_,n)=>'|p'+(+n+2)+'a');
 common.log=common.events.map(e=>e.line);
 let reserves=s.pokemon.filter(p=>!p.isActive&&p.hp>0).length;
 you.orders=[];
 s.active.forEach((p,i)=>{
  const request=r?.active?.[i];
  if(!p||st.ended||r?.wait)return;
  if(r?.forceSwitch){if(!r.forceSwitch[i]||reserves<=0)return;reserves--;}
  else if(!request||!p.hp)return;
  you.orders.push({slot:i,uid:p.set.campaignUid,trapped:!!request?.trapped,
   moves:(request?.moves||[]).map(m=>{
    const {type,category,basePower:power,accuracy}=b.dex.moves.get(m.id);
    return {...m,type,category,power,accuracy};
   })});
 });
 you.team.forEach((m,i)=>{if(m.active)m.lane=i===1?'p3':'p1';});
}
function battleProgress(state,st,id,p){
 const m=state.members.find(m=>m.id===id)?.party.find(m=>m.uid===p.set.campaignUid);
 if(!m)return {};
 return {level:m.level,gender:m.gender,xp:m.xp,levelXp:threshold(m.species,m.level),nextXp:m.level<100?threshold(m.species,m.level+1):null,xpEarned:st.xp[m.uid]||0};
}
export const resume=state=>Battle.fromJSON(state.battle.serialized);
// Repair the 3.2 revival latch in stored local and shared battles before showing
// their first actionable view. Let the simulator settle a KO and request a switch.
export function migrateHealth(state){
 let changed=false;
 for(const m of state.members){for(const p of [...m.party||[],...m.box||[],...m.daycare?.mons||[]])if(Number.isInteger(p.hp)&&p.hp<0){p.hp=0;changed=true;}}
 const current=state.battle;
 for(const st of new Set([...Object.values(state.battles||{}),...(current?[current]:[])])){
  if(!st.serialized)continue;
  if(st.healthRevision===1){
   // Upgrade only the saved preview, without taking a turn or replaying events.
   if(!st.ended&&st.encounter?.kind==='wild'){
    for(const [id,view] of Object.entries(st.views||{}))if(view.capture&&view.captureInfo?.rule!=='za'){
     const sim=resume({battle:st}),member=state.members.find(m=>m.id===id);
     if(member&&sim.p2.active[0]?.hp>0){Object.assign(view,captureView(st,sim,member));changed=true;}
    }
   }
   continue;
  }
  state.battle=st;const b=resume(state);let knockout=false;
  for(const side of b.sides)for(const p of side.pokemon){
   if(p.hp>0&&!p.fainted&&p.faintQueued&&!b.faintQueue.some(e=>e.target===p)){p.faintQueued=false;p.subFainted=false;}
   if(p.hp<=0){p.hp=0;if(!b.ended&&!p.fainted&&!b.faintQueue.some(e=>e.target===p)){p.faintQueued=false;p.faint();knockout=true;}}
  }
  if(knockout){b.faintMessages(false,true);if(!b.ended){b.checkFainted();if(b.sides.some(side=>side.active.some(p=>p?.switchFlag)))b.makeRequest('switch');}}
  refreshBattle(state,b,Date.now());changed=true;
 }
 state.battle=current;return changed;
}
export function computerChoices(state,b){for(let pass=0;pass<16&&!b.ended;pass++){let acted=false;for(const s of b.sides){if(state.battle.owners[s.id]||s.isChoiceDone())continue;const choice=trainerChoice(state,b,s),ok=b.choose(s.id,choice)||b.choose(s.id,'default');acted=ok||acted;if(b.ended)break;}if(!acted)break;}}

function ready(state,member,input){const st=state.battle;if(!st||st.ended)throw Error('El combate ya terminó.');if(input.battle!==st.id||input.turn!==st.turn)throw Error('El turno cambió. Espera la actualización.');const side=Object.keys(st.owners).find(s=>st.owners[s]===member.id);if(!side)throw Error('Estás observando este combate.');const b=resume(state),s=b.getSide(side);if(s.isChoiceDone())throw Error('Ya enviaste tu decisión.');if(!!input.forceSwitch!==!!s.activeRequest?.forceSwitch)throw Error('El turno cambió. Espera la actualización.');return {st,b,s,side};}
export function choose(state,member,input,now){const {st,b,side}=ready(state,member,input);if(st.safari)throw Error('Tu equipo descansa durante el Safari.');const choice=String(input.choice||'');const valid=b.gameType==='doubles'
 ? /^(?:default|(?:move [1-4](?: -?[12])?|switch [1-6]|pass),(?:move [1-4](?: -?[12])?|switch [1-6]|pass))$/
 : /^(move [1-4]( -?[12])?|switch [1-6]|default)$/;
 if(!valid.test(choice))throw Error('Decisión no válida.');if(!b.choose(side,choice))throw Error('Esa acción no es válida ahora. Revisa el objetivo o cambia de Pokémon.');const prev=st.turn;computerChoices(state,b);if(b.turn!==prev)st.deadline=now+90000;if(b.turn>=150&&!b.ended)b.tie();refreshBattle(state,b,now);}
export function battleItem(state,member,input,now){const {st,b,s}=ready(state,member,input);if(st.safari)throw Error('Usa las Safari Balls de la reserva.');if(st.temporary||s.activeRequest?.forceSwitch)throw Error('No puedes usar objetos en este combate o durante un cambio obligatorio.');const item=items[input.item];if(!item||!member.bag[input.item])throw Error('No tienes ese objeto.');if(item.rate){if(st.encounter.kind!=='wild'||b.gameType!=='singles')throw Error('Solo puedes capturar Pokémon salvajes en un encuentro individual.');if(member.party.length===6&&member.box.length>=180)throw Error('Tu PC está lleno.');const target=b.p2.active[0],context=captureContext(st,b,member);
 const attempt=captureAttempt(context.id,target.maxhp,target.hp,target.status,input.item,rng,context);
 member.bag[input.item]--;b.add('ball',input.item,target,attempt.shakes,attempt.caught?'caught':'escaped');if(attempt.caught){const caught=st.model.p2.find(m=>m.uid===target.set.campaignUid);copyBattleState(caught,target);receiveCapture(member,caught,input.item);if(st.encounter.captureFlag)campaignFor(state,member).progress[st.encounter.captureFlag]=true;st.result='captured';b.add('message','¡Pokémon capturado!');b.win(s);refreshBattle(state,b,now);return;}b.add('message','El Pokémon escapó de la Ball.');}
 else if(item.escape){if(st.encounter.kind!=='wild')throw Error('El Poké Muñeco solo funciona contra Pokémon salvajes.');member.bag[input.item]--;st.result='escaped';b.add('message','Usaste un Poké Muñeco y escapaste.');b.win(s);refreshBattle(state,b,now);return;}
 else if(item.volatileCure){const active=s.active[0];if(!active.volatiles[item.volatileCure])throw Error('Tu Pokémon no está confuso.');active.removeVolatile(item.volatileCure);b.add('message','Usaste '+item.name+'. La flauta permanece en tu mochila.');}
 else if(item.boost||item.volatile||item.sideCondition){const active=s.active[0];if(input.mon&&input.mon!==active.set.campaignUid)throw Error('El objeto se usa sobre tu Pokémon activo.');if(item.boost&&(active.boosts[item.boost]||0)>=6||item.volatile&&active.volatiles[item.volatile]||item.sideCondition&&s.sideConditions[item.sideCondition])throw Error('Ese objeto ya no tendrá efecto.');member.bag[input.item]--;b.add('message','Usaste '+item.name+'.');if(item.boost)b.boost({[item.boost]:1},active);if(item.volatile)active.addVolatile(item.volatile);if(item.sideCondition)s.addSideCondition(item.sideCondition);}
 else if(item.cloneBall){
  if(!campaignFor(state,member).progress.clone_remote)throw Error('Activa primero el dispositivo en el laboratorio de Isla Nueva.');
  const legend=legendaryDonor(st.encounter);
  if(st.kind==='pvp'||(!legend&&(!['trainer','league'].includes(st.encounter.kind)||!st.npc)))throw Error('La Clon Ball solo funciona con Pokémon de entrenadores NPC y legendarios salvajes.');
  if(st.cloneUsed?.[member.id])throw Error('El dispositivo ya se utilizó en este combate.');
  if(member.box.length>=180)throw Error('Deja una casilla libre en el PC para recibir el clon.');
  const second=b.gameType==='doubles'&&input.target==='p4';
  const enemy=b.sides.find(q=>q.id===(second?'p2':input.target||s.foe.id)&&!st.owners[q.id]),target=enemy?.active[second?1:0];
  if(!target||target.fainted||target.hp<=0)throw Error('Elige un Pokémon rival que siga combatiendo.');
  const original=st.model[enemy.id].find(m=>m.uid===target.set.campaignUid),slot=target.set.campaignSlot??st.model[enemy.id].indexOf(original);
  if(legend&&(enemy.id!=='p2'||slot!==0||original.species!==legend.species))throw Error('Elige al legendario salvaje.');
  const key=legend?.key??donorKey(st.npc,enemy.id,slot,original.species);
  if(member.rewards[key])throw Error(legend?'Ya clonaste a este legendario en tu partida.':'Ya clonaste este ejemplar. Su entrenador recuerda lo ocurrido.');
  const clone=createClone(original,{npc:legend?.npc??st.npc,trainer:st.encounter.name,side:enemy.id,slot,owner:member.id});
  member.bag[input.item]--;member.rewards[key]=true;member.caught[clone.species]=true;member.box.push(clone);
  (st.cloneUsed||={})[member.id]=true;(st.pendingClones||={})[member.id]={uid:clone.uid,turn:b.turn};
  b.add('ball','cloneball',target,3,'copied');
  b.add('message',legend?'¡Clonaste a '+target.name+'! El original sigue en combate.': '¡La Clon Ball capturó los datos de '+target.name+'! El original vuelve intacto a su entrenador.');
  b.add('message','El clon está a salvo en tu PC. Podrás ponerle un mote y recibirlo después de este turno.');
 }
 else{if(item.vitamin||item.teach||item.held||item.sourceItemId)throw Error('Usa ese objeto fuera del combate.');const p=s.pokemon.find(p=>p.set.campaignUid===input.mon);if(!p)throw Error('Elige un Pokémon de tu equipo.');const m=structuredClone(member.party.find(m=>m.uid===input.mon));m.hp=p.hp;m.status=p.status;const oldHp=p.hp,oldStatus=p.status;useItem(member,input.item,m);p.hp=m.hp;p.status=m.status;if(!p.status)p.statusState={};if(p.fainted&&p.hp>0){p.fainted=false;p.faintQueued=false;p.subFainted=false;p.switchFlag=false;s.pokemonLeft=s.pokemon.filter(q=>!q.fainted).length;}b.add('message','Usaste '+item.name+'.');if(p.hp>oldHp)b.add('-heal',p,p.getHealth,'[from] item: '+item.name);if(oldStatus&&!p.status)b.add('-curestatus',p,oldStatus,'[from] item: '+item.name);}
 // A bag action consumes this trainer's entire turn, before attacks.
 while(s.choice.actions.length<s.active.length)s.choice.actions.push({choice:'pass'});computerChoices(state,b);if(b.sides.every(q=>q.isChoiceDone()))b.commitChoices();st.deadline=now+90000;refreshBattle(state,b,now);
}
// Receiving a clone is a second bag action. The selected party and simulator
// slots are replaced by identity, never by the visually sorted battle index.
export function receiveClone(state,member,input,now){
 if(!['pc','add','replace'].includes(input.mode))throw Error('Elige un destino válido para tu clon.');
 const st=state.battle,pending=st?.pendingClones?.[member.id];
 if(!st||input.battle!==st.id||!pending)throw Error('No hay un clon pendiente de recibir.');
 const clone=member.box.find(m=>m.uid===pending.uid);if(!clone)throw Error('El clon ya no está en el PC.');
 if(input.mode==='pc'){
  if(!st.ended&&st.turn<=pending.turn)throw Error('Espera a que termine el turno de captura.');
  nameClone(clone,input.name);delete st.pendingClones[member.id];refreshBattle(state,resume(state),now);return;
 }
 const {b,s}=ready(state,member,input);
 if(st.turn<=pending.turn)throw Error('La recepción se realiza en el turno siguiente.');
 if(s.activeRequest?.forceSwitch)throw Error('Elige primero un relevo para tu Pokémon debilitado. El clon espera en el PC.');
 const old=s.pokemon.find(p=>p.set.campaignUid===input.mon),index=member.party.findIndex(m=>m.uid===input.mon),adding=input.mode==='add';
 if(adding&&member.party.length>=6||!adding&&(!old||index<0))throw Error('Elige un Pokémon de tu equipo para enviar al PC.');
 if(!adding&&old.isActive&&s.activeRequest?.active?.[0]?.trapped)throw Error('Tu Pokémon activo está atrapado. Puedes reemplazar uno de la banca.');
 if(!adding&&member.party[index].eggSteps)throw Error('No puedes enviar un huevo durante un combate.');
 nameClone(clone,input.name);
 const fresh=new Pokemon({...toSet(clone),campaignUid:clone.uid,cloneVariant:true},s);
 for(const slots of [fresh.moveSlots,fresh.baseMoveSlots])for(const moveSlot of slots){moveSlot.pp=moveSlot.maxpp=b.dex.moves.get(moveSlot.id).pp;moveSlot.ppUps=0;}
 const boxIndex=member.box.indexOf(clone);
 if(adding){fresh.position=s.pokemon.length;s.pokemon.push(fresh);s.pokemonLeft++;member.box.splice(boxIndex,1);member.party.push(clone);st.model[s.id].push(structuredClone(clone));}
 else{
  const saved=member.party[index];copyBattleState(saved,old);
  const position=s.pokemon.indexOf(old),wasActive=old.isActive;
  if(wasActive){
   fresh.position=s.pokemon.length;s.pokemon.push(fresh);
   if(!b.actions.switchIn(fresh,s.active.indexOf(old)))throw Error('No se pudo completar la recepción del clon.');
   s.pokemon.splice(s.pokemon.indexOf(old),1);old.position=position;
  }else{fresh.position=position;s.pokemon[position]=fresh;}
  // References such as Leech Seed and lastAttackedBy must serialize to an
  // existing battler after the original has been transferred out of the team.
  const visited=new WeakSet();function refs(obj){if(!obj||typeof obj!=='object'||visited.has(obj))return;visited.add(obj);for(const k of Object.keys(obj)){if(obj[k]===old)obj[k]=fresh;else if(Array.isArray(obj[k])||obj[k]?.constructor===Object)refs(obj[k]);}}
  for(const side of b.sides){for(const p of side.pokemon)refs(p);refs(side.sideConditions);refs(side.slotConditions);refs(side.choice);}refs(b.field);refs(b.queue.list);
  if(old.fainted)s.pokemonLeft++;
  member.box[boxIndex]=saved;member.party[index]=clone;
  const modelIndex=st.model[s.id].findIndex(m=>m.uid===saved.uid);st.model[s.id][modelIndex]=structuredClone(clone);
 }
 s.team=s.pokemon.map(p=>p.set);delete st.pendingClones[member.id];
 b.add('message',`${clone.nickname||species(clone.species).name} ocupa ${fresh.isActive?'el puesto activo':'el puesto en la banca'}. El envío conserva los PS y PP del Pokémon guardado.`);
 while(s.choice.actions.length<s.active.length)s.choice.actions.push({choice:'pass'});computerChoices(state,b);if(b.sides.every(q=>q.isChoiceDone()))b.commitChoices();st.deadline=now+90000;refreshBattle(state,b,now);
}
export function timeout(state,now){const st=state.battle;if(!st||st.ended||now<st.deadline)return false;const b=resume(state);if(st.safari){st.result='safari_fled';b.win(b.p2);}else if(st.kind==='pvp'){const missing=b.sides.filter(s=>!s.isChoiceDone());if(missing.length===1)b.win(missing[0].foe);else b.tie();}else{const turn=b.turn;for(const s of b.sides){if(b.turn!==turn||b.ended)break;if(!s.isChoiceDone())b.choose(s.id,'default');}computerChoices(state,b);}st.deadline=now+90000;refreshBattle(state,b,now);return true;}
export function concede(state,member,now){const st=state.battle;if(!st||st.ended)return;const side=Object.keys(st.owners).find(s=>st.owners[s]===member.id);if(!side)throw Error('Solo un participante puede retirarse.');const b=resume(state);if(st.encounter.kind==='wild')st.result='escaped';b.win(b.getSide(side).foe);refreshBattle(state,b,now);}

// Wild escape uses Gen 3 speed/attempt odds; a failed attempt consumes the turn.
export function flee(state,member,input,now,random=()=>crypto.getRandomValues(new Uint8Array(1))[0]){
 const {st,b,s}=ready(state,member,input);
 if(st.safari)return safariTurn(state,member,{...input,command:'run'},now);
 if(st.encounter.kind!=='wild')throw Error('¡No puedes huir de un combate contra un entrenador!');
 if(s.activeRequest?.forceSwitch)throw Error('Elige primero un Pokémon capaz de continuar.');
 if(s.activeRequest?.active?.[0]?.trapped&&!s.active[0].hasAbility('runaway')&&!s.active[0].hasItem('smokeball'))throw Error('Tu Pokémon está atrapado y no puede huir.');
 const mon=s.active[0],foe=s.foe.active[0],speed=mon.getStat('spe'),enemySpeed=foe.getStat('spe');
 st.escapeAttempts=(st.escapeAttempts||0)+1;
 const chance=Math.floor(speed*128/Math.max(1,enemySpeed))+30*st.escapeAttempts;
 if(speed>=enemySpeed||mon.hasAbility('runaway')||mon.hasItem('smokeball')||chance>255||random()<chance){st.result='escaped';b.add('message','¡Escapaste sin problemas!');b.win(s.foe);refreshBattle(state,b,now);return;}
 b.add('message','¡No pudiste escapar!');while(s.choice.actions.length<s.active.length)s.choice.actions.push({choice:'pass'});computerChoices(state,b);
 if(b.sides.every(q=>q.isChoiceDone()))b.commitChoices();st.deadline=now+90000;refreshBattle(state,b,now);
}

export function safariTurn(state,member,input,now,random=rng){
 const {st,b,s}=ready(state,member,input),z=st.safari,t=b.p2.active[0];if(!z)throw Error('No estás en una expedición Safari.');
 const f=campaignFor(state,member).progress,cmd=input.command;
 if(!['ball','bait','rock','run'].includes(cmd))throw Error('Acción Safari desconocida.');
 if(cmd==='run'){st.result='escaped';b.win(b.p2);}
 else{
  if(cmd==='ball'){
   if(member.party.length>=6&&member.box.length>=180)throw Error('El PC está lleno.');if(z.balls<=0)throw Error('No quedan Safari Balls.');
   f.safari_balls=--z.balls;
   const attempt=captureAttempt(t.baseSpecies.num,t.maxhp,t.hp,t.status,'safariball',random,captureContext(st,b,member));
   b.add('ball','safariball',t,attempt.shakes,attempt.caught?'caught':'escaped');
   if(attempt.caught){const caught=st.model.p2[0];receiveCapture(member,caught,'safariball');st.result='captured';b.win(s);}
  }else if(cmd==='bait'){z.bait=Math.min(6,z.bait+2+random(5));z.anger=0;z.factor=Math.max(3,z.factor>>1);b.add('message','Lanzaste cebo. '+t.name+' se acerca a comer.');}
  else{z.anger=Math.min(6,z.anger+2+random(5));z.bait=0;z.factor=Math.min(20,z.factor*2);b.add('message','Lanzaste una piedra. ¡'+t.name+' se ha enfadado!');}
  if(!b.ended){const chance=5*(z.anger?Math.min(20,z.escape*2):z.bait?Math.max(1,z.escape>>2):z.escape);
   if(!z.balls||random(100)<chance){st.result='safari_fled';b.add('message',z.balls?t.name+' huyó entre la vegetación.':'No te quedan Safari Balls.');b.win(b.p2);}
   else{if(z.anger&&!--z.anger)z.factor=z.base;else if(z.bait)--z.bait;b.add('message',z.anger?t.name+' sigue enfadado.':z.bait?t.name+' está comiendo.':t.name+' te observa con cautela.');++b.turn;b.add('turn',b.turn);}
  }
 }
 st.deadline=now+90000;refreshBattle(state,b,now);
}
