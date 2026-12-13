import {prepareRoamer,moveRoamer,roamingEncounter} from './roamer.mjs';
import {hallAction,hallView} from './hall-of-fame.mjs';
import {markPillar,rememberSighting} from './flight-pillars.mjs';
import {prepareField,performFlight,flightPlan,fieldMoveIds,fieldReason} from './field-moves.mjs';
import {recordVisit} from './field-records.mjs';
import {boxLayout,storePokemon} from './box-storage.mjs';
import {encounterSlot,rods,canFish,habitatName,safariMap,safariArea} from './encounters.mjs';
import {serviceAction,canCycle} from './trainer-services.mjs';
import {syncAdventureItems} from './adventure-items.mjs';
import {migrateRules,RULES_VERSION} from './rules-migration.mjs';
import {socialExecute} from './social.mjs';
import {advance,previewNavigation,navigationState,visibleTrainer,movementClock} from './navigation.mjs';
export {advance} from './navigation.mjs';
import {recordMotion} from './motion.mjs';
import {validatePortable,portable} from './portable.mjs';
import {recoverAtCenter} from './recovery.mjs';
import {explore,migrateTownPositions} from './exploration.mjs';
import {legendaryDonor} from './clones.mjs';
import {newBattle,migrateHealth,safariTurn,choose,timeout,concede,battleItem,flee,receiveClone} from './battles.mjs';
import {world,gate,done,locate,interact,encounter,journal,catchUp,campaignFor,challengeBlock} from './campaign.mjs';
import {initializeMember,detail,items,useItem,decide,walked,heal,addMon,createMon,evolve,species,rng,nickname} from './creatures.mjs';
const NOW=()=>Date.now(),dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
export class GameError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const fail=(s,status)=>{throw new GameError(s,status)};
export const spawn=()=>({...world.spawn,dir:'down',fx:world.spawn.x,fy:world.spawn.y+1,fdir:'down'});
function near(p,q,r=3){return p.map===q.map&&Math.abs(p.x-q.x)+Math.abs(p.y-q.y)<=r;}
function memberInput(v){const name=String(v.name||'').trim().slice(0,16);if(!/^[\p{L}\p{N} _-]{1,16}$/u.test(name))fail('Escribe un nombre de 1 a 16 letras o números.');if(![1,4,7].includes(v.starter))fail('Elige tu inicial.');return {name,starter:v.starter,avatar:v.avatar==='leaf'?'leaf':'red'};}
async function parse(db,row){row={...row,state:JSON.parse(row.state)};if(row.state.schema!==2){const old=await db.prepare('SELECT * FROM presence WHERE room = ?').bind(row.id).all();const positions=Object.fromEntries(old.results.map(p=>[p.id,{...JSON.parse(p.position),seq:p.seq,seen:p.seen}]));for(const m of row.state.members){initializeMember(m,true);m.position=positions[m.id]||{...spawn(),seq:0,seen:0};if(row.state.progress.delivered){m.bag.ball+=5;m.rewards.dex=true;}}row.state.progress.delivery=!!row.state.progress.delivered;row.state.schema=2;if(row.state.battle&&!row.state.battle.model)Object.assign(row.state.battle,{temporary:true,encounter:{kind:'practice',name:'Guías de Ruta',team:[[19,7],[10,7]],flag:'training'},model:{},participation:{},defeated:[],xp:{},evs:{},settled:!!row.state.battle.ended});row.dirty=true;}if(migrateTownPositions(row.state))row.dirty=true;if(migrateRules(row.state))row.dirty=true;if(migrateHealth(row.state))row.dirty=true;return row;}
async function rowFor(db,id){const row=await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first();if(!row)fail('No encontramos esa sala.',404);return parse(db,row);}
async function auth(row,token){const h=await digest(token||'');const m=row.state.members.find(m=>m.secret===h);if(!m)fail('La llave de este entrenador no es válida. Recupera su enlace privado.',401);return m;}
async function save(db,row){const r=await db.prepare('UPDATE rooms SET state = ?, revision = revision + 1, updated = ? WHERE id = ? AND revision = ?').bind(JSON.stringify(row.state),NOW(),row.id,row.revision).run();return r.meta.changes===1;}
export function view(row,me,extra={}){const s=row.state,b=battleFor(s,me),donor=legendaryDonor(b?.encounter),ctx=campaignFor(s,me);prepareField(me,world,ctx.progress);prepareRoamer(me,world,ctx.progress);syncAdventureItems(me,ctx.progress);return {ok:true,version:'3.4.0-beta',room:row.id,invite:row.invite,revision:row.revision,me:me.id,serverTime:NOW(),navigation:navigationState(ctx,me,!s.proposal&&!inBattle(s,me)&&!me.spotted),personal:!!s.personal,host:s.hostId||s.members[0].id,open:s.open!==false,progress:{...ctx.progress,...s.sharedGates},journal:journal(ctx),members:s.members.filter(m=>!m.departed).map(m=>({id:m.id,name:m.name,starter:m.starter,avatar:m.avatar,levelBonus:m.levelBonus||0,medals:Object.keys(campaignFor(s,m).progress).filter(k=>/^badge[1-8]$/.test(k)&&campaignFor(s,m).progress[k]).length,leader:m.party.find(p=>!p.eggSteps)?.species||m.starter,leaderClone:!!m.party.find(p=>!p.eggSteps)?.clone,cycling:!!m.cycling,position:m.position,motion:m.motion||null})),catalog:items,trainer:{hall:hallView(ctx,me,world),flight:flightPlan(me,world,ctx.progress),collected:Object.fromEntries(world.maps[me.position.map].items.filter(i=>me.rewards[i.id]).map(i=>[i.id,true])),party:me.party.map(detail),box:me.box.map(detail),boxSlots:boxLayout(me),bag:me.bag,expShareUid:me.expShareUid||null,caughtIds:Object.keys(me.caught).map(Number),money:me.money,coins:me.coins||0,cycling:!!me.cycling,caught:Object.keys(me.caught).length,daycare:{location:me.daycare.location,mons:me.daycare.mons.map(detail),egg:!!me.daycare.egg},spotted:me.spotted||null,repel:me.repel||0},proposal:s.proposal&&s.proposal.expires>NOW()?s.proposal:null,battles:allBattles(s).filter(b=>!b.ended).map(b=>({id:b.id,title:b.encounter.name,players:Object.values(b.owners)})),battle:b?{...b.common,legendaryClone:donor?{species:donor.species,copied:!!me.rewards?.[donor.key]}:null,you:b.views[me.id]||null}:null,...extra};}
function adopt(s){if(s.personal)return;for(const m of s.members){m.progress=structuredClone(s.progress);m.league=s.league||0;}s.personal=true;s.hostId=s.members[0].id;s.sharedGates={};s.open=true;}
function importMember(raw,secret,atStart=false){const value=validatePortable(raw),m=value.trainer;m.secret=secret;if(atStart)m.position=spawn();Object.assign(m.position,{seen:NOW(),seq:0});return m;}
async function host(db,v,request){
 if(!/^[a-f0-9]{36}$/.test(v.key||'')||!/^[-a-zA-Z0-9]{8,80}$/.test(v.requestId||''))fail('Falta la identidad de tu partida.');
 const id=(await digest(v.key+':personal:'+v.requestId)).slice(0,20),old=await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first();
 if(old){const row=await parse(db,old),me=await auth(row,v.key);return view(row,me,{portable:portable(row.state,me)});}
 const profile=validatePortable(v.portable),me=importMember(profile,await digest(v.key));await limit(db,request);
 const row={id,invite:code().slice(0,8).toUpperCase(),revision:0,state:{schema:2,worldRevision:7,rulesVersion:RULES_VERSION,personal:true,hostId:me.id,open:true,sharedGates:profile.world.gates,members:[me],progress:{},battle:null,proposal:null,actions:[]}};
 await db.prepare('INSERT INTO rooms(id,invite,revision,state,updated) VALUES (?,?,0,?,?)').bind(id,row.invite,JSON.stringify(row.state),NOW()).run();return view(row,me,{portable:portable(row.state,me)});
}
async function joinPersonal(db,v){
 if(!/^[a-f0-9]{36}$/.test(v.key||''))fail('Falta la identidad de tu partida.');const imported=validatePortable(v.portable),invite=String(v.invite||'').trim(),normalized=invite.length===8?invite.toUpperCase():invite.toLowerCase();
 for(let attempt=0;attempt<6;attempt++){
  const r=await db.prepare('SELECT * FROM rooms WHERE invite = ?').bind(normalized).first();if(!r)fail('No encontramos ese código. Comprueba los ocho caracteres.',404);
  const row=await parse(db,r),s=row.state,secret=await digest(v.key);if(s.open===false)fail('Tu amigo cerró su mundo. Pídele un nuevo código.');const migrated=!s.personal;adopt(s);
  let me=s.members.find(m=>m.secret===secret);if(me&&!me.departed){if(migrated||row.dirty){if(!await save(db,row))continue;row.revision++;}return view(row,me,{portable:portable(s,me)});}
  if(s.members.filter(m=>!m.departed).length>=4)fail('El mundo ya tiene cuatro entrenadores.');
  if(s.members.some(m=>m.id===imported.trainer.id&&m.secret!==secret))fail('Esa identidad ya está en este mundo. Recupera su llave privada.');
  if(s.members.some(m=>!m.departed&&m.secret!==secret&&m.name.toLowerCase()===imported.trainer.name.toLowerCase()))fail('Ya hay un entrenador con ese nombre en este mundo.');
  const next=importMember(imported,secret,true);if(me)s.members.splice(s.members.indexOf(me),1,next);else s.members.push(next);me=next;
  if(await save(db,row)){row.revision++;return view(row,me,{portable:portable(s,me)});}
 }fail('Otra persona está entrando. Inténtalo de nuevo.',409);
}

async function limit(db,request){const ip=request.headers.get('cf-connecting-ip')||'local',hour=Math.floor(NOW()/3600000),id=(await digest(ip+':'+hour)).slice(0,32);const r=await db.prepare('INSERT INTO limits (id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count = count + 1 RETURNING count').bind(id,(hour+2)*3600000).first();if(r.count>12)fail('Se han creado varias salas. Vuelve a una existente o espera una hora.',429);await db.prepare('DELETE FROM limits WHERE expires < ?').bind(NOW()).run();}
function newMember(info,secret){const m={id:code().slice(0,16),...info,secret,position:{...spawn(),seen:NOW(),seq:0}};initializeMember(m);return m;}
async function create(db,v,request){if(!/^[a-f0-9]{36}$/.test(v.key||''))fail('Falta la llave de recuperación.');const info=memberInput(v),id=(await digest(v.key)).slice(0,20),old=await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first();if(old){const r=await mutate(db,id,v.key,{action:'sync'});return view(r.row,r.me);}await limit(db,request);const me=newMember(info,await digest(v.key)),row={id,invite:code(),revision:0,state:{schema:2,worldRevision:7,rulesVersion:RULES_VERSION,members:[me],progress:{accepted:false,parcel:false,delivered:false,training:false},proposal:null,battle:null,actions:[]}};await db.prepare('INSERT INTO rooms(id,invite,revision,state,updated) VALUES (?,?,0,?,?)').bind(id,row.invite,JSON.stringify(row.state),NOW()).run();return view(row,me);}
async function join(db,v){if(!/^[a-f0-9]{36}$/.test(v.key||''))fail('Falta la llave de recuperación.');const info=memberInput(v);for(let attempt=0;attempt<6;attempt++){const r=await db.prepare('SELECT * FROM rooms WHERE invite = ?').bind(String(v.invite||'')).first();if(!r)fail('La invitación no existe. Pide a tu amigo el enlace completo.',404);const row=await parse(db,r),secret=await digest(v.key);let me=row.state.members.find(m=>m.secret===secret);if(me){if(row.dirty){if(!await save(db,row))continue;row.revision++;}return view(row,me);}if(row.state.open===false)fail('El anfitrión cerró este mundo.');if(row.state.members.filter(m=>!m.departed).length>=4)fail('La sala ya tiene cuatro entrenadores.');if(row.state.members.some(m=>m.name.toLowerCase()===info.name.toLowerCase()))fail('Ese nombre ya está en la sala. Elige otro.');me=newMember(info,secret);if(row.state.personal){me.progress={};me.league=0;}else catchUp(row.state,me);row.state.members.push(me);if(await save(db,row)){row.revision++;return view(row,me);}}fail('La sala está ocupada. Intenta entrar otra vez.',409);}
function allBattles(s){const list=Object.values(s.battles||{});if(s.battle&&!list.some(b=>b.id===s.battle.id))list.push(s.battle);return list;}
export function battleFor(s,m){if(!s.personal)return s.battle;const list=allBattles(s),owned=list.filter(b=>Object.values(b.owners).includes(m.id));return owned.find(b=>!b.ended)||list.find(b=>b.id===m.watching&&!b.ended)||owned.at(-1)||null;}
const inBattle=(s,m)=>allBattles(s).some(b=>!b.ended&&Object.values(b.owners).includes(m.id));
function stashBattle(s){s.battles ||= {};if(s.battle)s.battles[s.battle.id]=s.battle;delete s.battle;const keep=new Set(s.members.map(m=>Object.values(s.battles).filter(b=>Object.values(b.owners).includes(m.id)).at(-1)?.id));for(const b of Object.values(s.battles))if(b.ended&&!keep.has(b.id))delete s.battles[b.id];}
export function pureAction(s,me,v,now){
 if(!s.personal)return campaignAction(s,me,v,now);
 stashBattle(s);const own=Object.values(s.battles).filter(b=>Object.values(b.owners).includes(me.id));s.battle=own.find(b=>!b.ended)||own.at(-1)||null;
 const result=campaignAction(s,me,v,now);stashBattle(s);return result;
}
function tickBattles(s,now){if(!s.personal)return timeout(s,now);stashBattle(s);let changed=false;for(const b of Object.values(s.battles)){s.battle=b;changed=timeout(s,now)||changed;stashBattle(s);}return changed;}

function endSafari(m,f,notice){delete f.safari_pass;delete f.safari_steps;delete f.safari_balls;const gate=world.maps.frlg_11_00;m.position={...m.position,map:gate.id,...gate.arrival,fx:gate.arrival.x,fy:gate.arrival.y,dir:'down',notice};m.travelGrace=3;delete m.spotted;}
function startWild(s,m,map,method,now){
 const roaming=roamingEncounter(m,world,campaignFor(s,m).progress,map,method);if(roaming){rememberSighting(m,world);newBattle(s,{kind:'coop',players:[m.id],encounter:roaming},now);return;}
 const {id,level,form}=encounterSlot(map,method);
 if(safariMap(map)){const f=campaignFor(s,m).progress;if(!f.safari_pass){f.safari_pass=true;f.safari_balls=30;f.safari_steps=600;}}
 newBattle(s,{kind:'coop',players:[m.id],encounter:{kind:'wild',name:species(id).name+' salvaje',team:[[id,level]],form,method,habitat:habitatName(map,method),safari:safariMap(map),fleeRate:map.safariRates?.[id]}},now);
}
function movePlayer(s,m,v,now){
 const ctx=campaignFor(s,m),steps=Array.isArray(v.steps)?v.steps:[];
 // Older saves can contain a sight lock for an unavailable/completed trainer.
 let released=false;
 if(m.spotted){const n=world.maps[m.position.map]?.npcs.find(n=>n.id===m.spotted);if(!n||done(ctx,n.id)||challengeBlock(ctx,n)){delete m.spotted;m.travelGrace=3;released=true;}}
 if(steps.length>20||steps.some(d=>!dirs[d]))fail('Paquete de movimiento inválido.');
 const old=m.position;
 if(!steps.length){
  const spotted=visibleTrainer(navigationState(ctx,m,!s.proposal&&!inBattle(s,m)&&!m.spotted),movementClock(now,v.lookTime));
  if(spotted){m.spotted=spotted;old.seen=now;return true;}
  if(now-old.seen>8000){old.seen=now;return true;}return released;
 }
 if(v.seq!==old.seq+1)return false;
 if(inBattle(s,m)||m.spotted){old.seq=v.seq;old.seen=now;return true;}
 if(steps.length>Math.ceil(Math.max(0,now-old.seen)/(m.cycling?70:90))+2)fail('Espera antes de seguir caminando.');
 let nav=navigationState(ctx,m,!s.proposal),moved=0;const path=[];
 for(let i=0;i<steps.length;i++){
  const before=m.position;nav=previewNavigation(nav,steps[i],movementClock(now,v.times?.[i]));
  m.position=nav.position;path.push(...(nav.path?.length?nav.path.map(q=>({...q,fx:q.x,fy:q.y,fdir:q.dir})): [{...m.position}]));
  if(!nav.moved)continue;
  for(const [k,val] of Object.entries(nav.progress))if(k.startsWith('icefall_cracked_'))ctx.progress[k]=val;
  if(world.maps[before.map].seafoam){for(const k of Object.keys(ctx.progress))if(k.startsWith('seafoam_')&&!Object.hasOwn(nav.progress,k))delete ctx.progress[k];for(const [k,val] of Object.entries(nav.progress))if(k.startsWith('seafoam_'))ctx.progress[k]=val;}
  if(world.maps[before.map].stonePuzzle){for(const [k,vv]of Object.entries(nav.progress))if(k.startsWith('tanoby_'))ctx.progress[k]=vv;if(before.map!==m.position.map&&!ctx.progress.tanoby_unlocked)for(let k=0;k<7;k++)delete ctx.progress['tanoby_stone_'+k];}
  if(before.map!==m.position.map&&world.maps[before.map]?.native?.name==='PokemonLeague_HallOfFame'&&ctx.progress.champion){m.position={...m.position,map:before.map};hallAction(ctx,m,world,'hall_return');nav.position=m.position;nav.grace=3;nav.wildGrace=7;nav.wildDistance=0;}
  if(before.map!==m.position.map){recordVisit(ctx.progress,world,m.position.map);moveRoamer(m,world,ctx.progress);}
  if(before.map!==m.position.map)for(const r of world.maps[before.map].smashRocks||[])delete ctx.progress[r.id];
  if(safariArea(world.maps[before.map])&&!safariArea(world.maps[m.position.map])){delete ctx.progress.safari_pass;delete ctx.progress.safari_steps;delete ctx.progress.safari_balls;}
  else if(safariMap(world.maps[before.map])&&before.map===m.position.map){
   const f=ctx.progress;if(!f.safari_pass){f.safari_pass=true;f.safari_steps=600;f.safari_balls=30;}
   if(--f.safari_steps<=0){endSafari(m,f,'Se acabaron los pasos. ¡Gracias por visitar la Zona Safari!');path[path.length-1]={...m.position};moved++;break;}
  }
  moved++;m.repel=nav.repel;m.travelGrace=nav.grace;m.wildGrace=nav.wildGrace;m.wildDistance=nav.wildDistance;
  if(!canCycle(world.maps[m.position.map],m.position))m.cycling=false;else if(world.maps[m.position.map].native?.name==='Route17'&&ctx.progress.bicycle)m.cycling=true;
  if(m.position.map==='oneisland')ctx.progress.oneisland=true;
  if(world.maps[before.map]?.native?.name.startsWith('PokemonLeague_')&&!world.maps[m.position.map]?.native?.name.startsWith('PokemonLeague_'))ctx.league=0;
  if(nav.event?.kind==='trainer'){m.spotted=nav.event.npc;break;}
  if(nav.event?.kind==='wild'){
   startWild(s,m,world.maps[m.position.map],nav.event.method,now);break;
  }
  // Never accept a later map's inputs in the same packet as its portal.
  if(nav.event?.kind==='portal')break;
 }
 recordMotion(m,old,path,now);walked(m,moved);m.position.seq=v.seq;m.position.seen=now;return true;
}
function closeEnough(s,me,other,now){if(!other||other.departed||now-other.position.seen>20000||!near(me.position,other.position,12))fail('Tu compañero debe estar conectado y cerca, en el mismo mapa.');}
function selectedMon(m,uid){const mon=m.party.find(p=>p.uid===uid);if(!mon)fail('Elige un Pokémon de tu equipo.');return mon;}
function giftOffer(m,v){
 if(v.mon){const mon=selectedMon(m,v.mon);if(mon.eggSteps||mon.pending.length)fail('Resuelve las decisiones de ese Pokémon.');if(m.party.filter(p=>!p.eggSteps&&p.hp>0&&p.uid!==mon.uid).length<1)fail('Conserva un Pokémon capaz de combatir.');return {type:'pokemon',uid:mon.uid,name:species(mon.species).name,level:mon.level};}
 const item=items[v.item];if(!item||item.keyItem||item.bound||!Number.isInteger(v.qty)||v.qty<1||v.qty>99||(m.bag[v.item]||0)<v.qty)fail('Elige un objeto y una cantidad disponible (1–99).');return {type:'item',item:v.item,name:item.name,qty:v.qty};
}
function transferGift(origin,recipient,gift){
 if(gift.type==='item'){giftOffer(origin,{item:gift.item,qty:gift.qty});if((recipient.bag[gift.item]||0)+gift.qty>9999)fail('La mochila del destinatario está llena.');origin.bag[gift.item]-=gift.qty;recipient.bag[gift.item]=(recipient.bag[gift.item]||0)+gift.qty;}
 else{giftOffer(origin,{mon:gift.uid});if(recipient.party.length>=6&&recipient.box.length>=180)fail('El destinatario necesita espacio en el equipo o PC.');const mon=selectedMon(origin,gift.uid);origin.party.splice(origin.party.indexOf(mon),1);addMon(recipient,mon);}
}
function campaignAction(s,me,v,now){const ctx=campaignFor(s,me),p=me.position,busy=s.battle&&!s.battle.ended;if(v.action==='tick')return '';
 if(v.action==='adopt'){adopt(s);return '';}
 if(v.action==='checkpoint')return '';
 if(v.action==='watch'){if(inBattle(s,me))fail('Termina tu combate antes de observar otro.');me.watching=v.battle||null;return '';}
 if(v.action==='depart'){
  if(inBattle(s,me)||s.hostId===me.id&&allBattles(s).some(b=>!b.ended))fail('Termina el combate antes de guardar y salir.');
  if(s.proposal?.players.includes(me.id))s.proposal=null;
  me.departed=true;if(s.hostId===me.id)s.open=false;return 'Partida guardada. Puedes continuar en solitario.';
 }
 if(s.open===false){if(v.action==='sync')return false;fail('El anfitrión cerró el mundo. Guarda y continúa en solitario.');}

 if(v.action==='sync')return movePlayer(s,me,v,now);
 if(v.action==='safari'){safariTurn(s,me,v,now);const f=ctx.progress;if(!f.safari_balls&&s.battle?.ended)endSafari(me,f,'Se acabaron las Safari Balls. Has vuelto a la entrada.');return '';}
 if(v.action==='choose'){choose(s,me,v,now);return '';}
 if(v.action==='battle_item'){battleItem(s,me,v,now);return '';}
 if(v.action==='clone_receive'){receiveClone(s,me,v,now);return ''; }
 if(v.action==='flee'){flee(s,me,v,now);return '';}
 if(v.action==='concede'){concede(s,me,now);return '';}
 if(inBattle(s,me))fail('Termina el combate antes de continuar.');
 const hallResult=hallAction(ctx,me,world,v.action);if(hallResult!==undefined){recordVisit(ctx.progress,world,me.position.map);return hallResult;}
 if(v.action==='mark_pillar'){
  if(me.spotted||s.proposal?.players?.includes(me.id))fail('Termina primero el encuentro pendiente.');
  return markPillar(me,world,v.pillar);
 }
 if(v.action==='fly'||v.action==='light_cave'){if(me.spotted||s.proposal?.players?.includes(me.id))fail('Termina primero el encuentro pendiente.');if(v.action==='fly'){const result=performFlight(ctx,me,world,v.destination);moveRoamer(me,world,ctx.progress);return result;}const why=fieldReason(ctx.progress,fieldMoveIds(me),'flash');if(why)fail(why);if(!world.maps[p.map].native?.name.startsWith('RockTunnel_'))fail('Aquí hay luz suficiente.');ctx.progress.rock_tunnel_lit=true;return '¡Destello iluminó el Túnel Roca!';}
 if(v.action==='smash'){if(me.spotted||s.proposal)fail('Termina primero el encuentro pendiente.');const map=world.maps[p.map],r=map.smashRocks?.find(r=>r.id===v.rock);
  if(!r||Math.abs(p.x-r.x)+Math.abs(p.y-r.y)!==1||ctx.progress[r.id])fail('Acércate a una roca agrietada.');if(!ctx.progress.rock_smash||!ctx.progress.badge6)fail('Necesitas la MO06 del Balneario Ascuas y la Medalla Pantano.');const why=fieldReason(ctx.progress,fieldMoveIds(me),'rock_smash');if(why)fail(why);ctx.progress[r.id]=true;
  if(map.encounters?.rock_smash_mons?.length&&me.party.some(q=>!q.eggSteps&&q.hp>0)&&rng(100)<map.encounters.rates.rock_smash_mons)startWild(s,me,map,'rock_smash_mons',now);return 'Usaste Golpe Roca. ¡La roca se hizo añicos!';}
 if(v.action==='fish'){
  if(me.spotted||s.proposal)fail('Atiende primero al entrenador que te espera.');
  if(!Object.hasOwn(rods,v.rod))fail('Elige una caña válida.');syncAdventureItems(me,ctx.progress);if(!me.bag[v.rod])fail('Todavía no tienes esa caña.');
  const map=world.maps[p.map];if(!canFish(map,p)||!map.encounters?.[v.rod]?.length)fail('Mira hacia un tramo de agua en el que se pueda pescar.');if(!me.party.some(q=>!q.eggSteps&&q.hp>0))fail('Primero recupera a tu equipo.');
  if(rng(100)<20)return 'Lanzaste el sedal… No ha picado nada.';startWild(s,me,map,v.rod,now);return '¡Ha picado un Pokémon!';
 }
 if(v.action==='explore')return explore(ctx,me,p,v.object);
 if(v.action==='quest'){const n=locate(p,v.npc);const res=interact(ctx,me,p,n,v);prepareRoamer(me,world,ctx.progress);recordVisit(ctx.progress,world,me.position.map);return res;}
 if(v.action==='propose'){
  if(busy)fail('Ya hay un combate en curso. Puedes observarlo o seguir explorando.');if(s.proposal&&s.proposal.expires>now)fail('Hay una invitación pendiente. Aceptadla o canceladla.');const kind=['pvp','trade','gift'].includes(v.kind)?v.kind:'coop',other=v.other?s.members.find(m=>m.id===v.other&&m.id!==me.id&&!m.departed):null;if(kind!=='coop'&&!other)fail('Elige a otro entrenador.');let enc=null;if(kind==='coop'){let n;if(me.spotted===v.npc)n=world.maps[p.map].npcs.find(n=>n.id===v.npc);else n=locate(p,v.npc||'guide');const reason=challengeBlock(ctx,n);if(reason){delete me.spotted;me.travelGrace=3;return reason;}enc=encounter(ctx,me,p,n);
   if(enc.doubles&&!other&&me.party.filter(q=>q.hp>0&&!q.eggSteps).length<2){
    delete me.spotted;me.travelGrace=4;
    return 'Combate doble. Trae dos Pokémon en condiciones de combatir o invita a un amigo.';
   }
   if(enc.kind==='wild'&&other)fail('Los encuentros de captura son individuales.');}if(other){closeEnough(s,me,other,now);if(inBattle(s,other))fail('Tu compañero debe terminar su combate.');}let gift;if(kind==='gift')gift=giftOffer(me,v);let offer;if(kind==='trade'){offer=selectedMon(me,v.mon);if(offer.eggSteps||offer.pending.length)fail('Resuelve las decisiones de ese Pokémon antes de intercambiarlo.');}
  s.proposal={id:code().slice(0,16),kind,npc:v.npc||'guide',map:p.map,encounter:enc,from:me.id,players:[me.id,...other?[other.id]:[]],accepted:[me.id],expires:now+60000,...gift?{gift}:{},...offer?{offer:{uid:offer.uid,name:species(offer.species).name,level:offer.level}}:{}};
  if(!other){newBattle(s,s.proposal,now);delete me.spotted;s.proposal=null;}return '';
 }
 if(v.action==='respond'){
  const pr=s.proposal;if(!pr||pr.id!==v.proposal||pr.expires<now)fail('La invitación caducó.');if(!pr.players.includes(me.id))fail('No estás en esa invitación.');if(!v.accept){s.proposal=null;return 'Invitación cancelada.';}const origin=s.members.find(m=>m.id===pr.from);closeEnough(s,origin,me,now);
  if(pr.kind==='gift'){
   if(me.id===origin.id)fail('El destinatario debe aceptar el regalo.');
   transferGift(origin,me,pr.gift);s.proposal=null;return 'Regalo aceptado y guardado en ambas partidas.';
  }
  if(pr.kind==='trade'){
   const partner=s.members.find(m=>m.id===pr.players.find(id=>id!==pr.from));closeEnough(s,origin,partner,now);
   if(!pr.returnOffer){if(me.id===pr.from)fail('Tu compañero debe ofrecer un Pokémon.');const mon=selectedMon(me,v.mon);if(mon.pending.length||mon.eggSteps)fail('Resuelve las decisiones antes de intercambiar.');pr.returnOffer={uid:mon.uid,name:species(mon.species).name,level:mon.level};pr.accepted=[me.id];return 'Oferta enviada. Falta que el otro entrenador confirme ambos Pokémon.';}
   if(me.id!==pr.from)fail('El otro entrenador debe confirmar el intercambio final.');
   const a=selectedMon(origin,pr.offer.uid),b=selectedMon(partner,pr.returnOffer.uid);if(a.pending.length||b.pending.length)fail('Resuelve los aprendizajes pendientes.');const ai=origin.party.indexOf(a),bi=partner.party.indexOf(b);origin.party[ai]=b;partner.party[bi]=a;origin.caught[b.species]=true;partner.caught[a.species]=true;for(const mon of [a,b]){const ev=species(mon.species).evolutions.find(e=>e.method==='trade');if(ev)evolve(mon,ev.to);}origin.caught[b.species]=true;partner.caught[a.species]=true;s.proposal=null;return 'Intercambio completado. Los Pokémon conservan sus IV, EV, naturaleza y movimientos.';}
  if(!pr.accepted.includes(me.id))pr.accepted.push(me.id);if(pr.accepted.length===pr.players.length){if(busy)fail('Ya hay un combate en curso.');if(pr.kind==='coop'){if(origin.position.map!==pr.map)fail('Volved al lugar del desafío.');const n=world.maps[pr.map].npcs.find(n=>n.id===pr.npc);if(!n||Math.abs(origin.position.x-n.x)+Math.abs(origin.position.y-n.y)>6)fail('Acercaos al entrenador del desafío.');pr.encounter=encounter(campaignFor(s,origin),origin,origin.position,n);}newBattle(s,pr,now);for(const id of pr.players)delete s.members.find(m=>m.id===id).spotted;s.proposal=null;}return '';
 }
 if(['trade','gift'].includes(s.proposal?.kind)&&s.proposal.players.includes(me.id)&&s.proposal.expires>now)fail('Cancela o termina el intercambio antes de modificar el equipo.');
 const serviceResult=serviceAction(ctx,me,p,v,world);if(serviceResult!==undefined)return serviceResult;
 if(v.action==='decision'){const mon=selectedMon(me,v.mon);decide(mon,v);me.caught[mon.species]=true;return '';}
 if(v.action==='lead'){const mon=selectedMon(me,v.mon);if(mon.eggSteps)fail('Un huevo no puede liderar.');me.party.splice(me.party.indexOf(mon),1);me.party.unshift(mon);return 'Tu nuevo líder caminará contigo.';}
 if(v.action==='nickname'){const mon=selectedMon(me,v.mon);if(mon.eggSteps)fail('Ponle un mote cuando haya nacido.');mon.nickname=nickname(v.name);return 'Mote guardado.';}
 if(v.action==='exp_share'){syncAdventureItems(me,ctx.progress);if(!me.bag.expShare)fail('Oak te entregará Repartir Exp. junto con la Pokédex.');const mon=v.mon?selectedMon(me,v.mon):null;if(mon?.eggSteps)fail('Un huevo no puede llevar Repartir Exp.');me.expShareUid=mon?.uid||null;return mon?'Repartir Exp. equipado.':'Repartir Exp. guardado en la mochila.';}
 if(v.action==='key_item'){syncAdventureItems(me,ctx.progress);const item=items[v.item];if(!item?.keyItem||!me.bag[v.item])fail('No tienes ese objeto clave.');return item.description;}
 if(v.action==='item'){const mon=items[v.item]?.steps?null:selectedMon(me,v.mon);useItem(me,v.item,mon);if(mon)me.caught[mon.species]=true;return 'Objeto utilizado.';}

 if(v.action==='pc'){const n=world.maps[p.map].npcs.find(n=>n.role==='pc'&&Math.abs(p.x-n.x)+Math.abs(p.y-n.y)<=3);if(!n)fail('Acércate al PC de un Centro Pokémon.');return storePokemon(me,v,heal);}
 if(v.action==='daycare'){const n=world.maps[p.map].npcs.find(n=>n.role==='daycare'&&Math.abs(p.x-n.x)+Math.abs(p.y-n.y)<=3);if(!n)fail('Acércate al cuidador de la guardería.');const d=me.daycare;if(d.location&&d.location!==p.map&&(d.mons.length||d.egg))fail('Tus Pokémon están en otra guardería.');d.location=p.map;
  if(v.mode==='deposit'){const m=selectedMon(me,v.mon);if(d.mons.length>=n.data.slots)fail('La guardería está completa.');if(m.pending.length||m.eggSteps)fail('No puedes dejar un huevo o un Pokémon con decisiones pendientes.');if(me.party.filter(p=>!p.eggSteps&&p.hp>0).length<=1&&m.hp>0)fail('Conserva un Pokémon capaz de combatir.');me.party.splice(me.party.indexOf(m),1);m.depositLevel=m.level;d.mons.push(m);}
  else if(v.mode==='withdraw'){const m=d.mons.find(m=>m.uid===v.mon);if(!m||me.party.length>=6)fail('Necesitas un espacio libre en tu equipo.');const price=100*(m.level-m.depositLevel+1);if(me.money<price)fail('Necesitas '+price+' para recuperar a tu Pokémon.');me.money-=price;d.mons.splice(d.mons.indexOf(m),1);delete m.depositLevel;heal(m);me.party.push(m);}
  else if(v.mode==='egg'){if(!d.egg)fail('Todavía no hay un huevo.');if(me.party.length>=6)fail('Necesitas un espacio libre para el huevo.');me.party.push(d.egg);d.egg=null;}else fail('Acción de guardería desconocida.');return 'La guardería ha actualizado tu equipo.';
 }
 fail('Acción desconocida.');
}
async function mutate(db,id,token,input){for(let attempt=0;attempt<6;attempt++){const row=await rowFor(db,id),me=await auth(row,token),s=row.state,now=NOW();if(input.requestId&&s.actions.includes(input.requestId))return {row,me};if(me.departed){if(['depart','checkpoint'].includes(input.action))return {row,me};fail('Esta visita terminó. Continúa desde tu partida personal.',409);}const timed=tickBattles(s,now);if(s.proposal?.expires<now)s.proposal=null;let response;
 try{response=pureAction(s,me,input,now);}catch(e){if(e instanceof TypeError||e instanceof ReferenceError)throw e;throw new GameError(e.message);}
 for(const m of s.members){if(!inBattle(s,m)&&!m.party.some(p=>!p.eggSteps&&p.hp>0))recoverAtCenter(m);}
 if(input.action==='sync'&&!response&&!timed&&!row.dirty)return {row,me};if(input.requestId){s.actions.push(input.requestId);s.actions=s.actions.slice(-100);}if(await save(db,row)){row.revision++;return {row,me,message:typeof response==='string'?response:'',dialog:response&&typeof response==='object'?response:null};}}
 fail('Otra acción se está resolviendo. Inténtalo otra vez.',409);
}
export async function execute(db,v,token,request){if(String(v.action).startsWith('social_')){try{return await socialExecute(db,v,token,request);}catch(e){throw new GameError(e.message,e.status||400);}}if(v.action==='host')return host(db,v,request);if(v.action==='create')return create(db,v,request);if(v.action==='join')return v.portable?joinPersonal(db,v):join(db,v);if(v.action!=='sync'&&!/^[a-zA-Z0-9-]{8,80}$/.test(v.requestId||''))fail('Falta el identificador de la acción.');const r=await mutate(db,String(v.room||''),token,v);return view(r.row,r.me,{message:r.message,dialog:r.dialog,...v.action!=='sync'?{portable:portable(r.row.state,r.me)}:{}});}
const origins=new Set(['https://vladi1534.github.io','http://terminal.local:4173']);
export async function handle(request,db){const url=new URL(request.url),origin=request.headers.get('origin'),allowed=!origin||origin===url.origin||origins.has(origin),headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, GET, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Referrer-Policy':'no-referrer'};if(origin&&allowed)headers['Access-Control-Allow-Origin']=origin;const respond=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers});if(!allowed)return respond({error:'Origen no permitido.'},403);if(request.method==='OPTIONS')return new Response(null,{status:204,headers});if(request.method==='GET')return respond({service:'Kanto Compañeros',version:'3.4.0-beta',ok:!!db});if(request.method!=='POST')return respond({error:'Método no permitido.'},405);
 try{if(!db)fail('El servicio está iniciando.',503);const raw=await request.text();if(raw.length>2000000)fail('Solicitud demasiado grande.',413);const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))fail('Solicitud inválida.');return respond(await execute(db,v,(request.headers.get('authorization')||'').replace(/^Bearer /,''),request));}catch(e){if(e instanceof SyntaxError)return respond({error:'Solicitud inválida.'},400);if(!(e instanceof GameError))console.error('coop request failed',e.stack);return respond({error:e instanceof GameError?e.message:'No pudimos completar la acción. Vuelve a intentarlo.'},e.status||500);}}
