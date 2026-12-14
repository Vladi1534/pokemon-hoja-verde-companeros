const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Replay=require('../battle-presentation.js');
const root=path.resolve(__dirname,'..');
const memory=new Map(),nodes=new Map();
const node=()=>({dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},prepend(){},remove(){},querySelector(){return node()},innerHTML:''});
const getNode=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
const storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const context=vm.createContext({crypto,structuredClone,TextEncoder,TextDecoder,console,URLSearchParams,
 setTimeout:()=>1,clearTimeout(){},localStorage:storage,sessionStorage:storage,
 location:{hostname:'test.local',protocol:'http:',pathname:'/',search:'',hash:''},navigator:{},window:{},
 document:{querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node(),addEventListener(){},body:{classList:{add(){},remove(){},toggle(){}}}},
 $:getNode,esc:v=>String(v),Game:{move(){},save(){},map:{pool:[],grid:[]},player:{},settings:{}},UI:{toast(){},close(){},refresh(){},open(){},top(){return ""}},Story:{},Renderer:{},
 ASSETS:{front:{1:'front',19:'rat'},back:{1:'back'}},TYPE_NAMES:{},MOVES:{}});
vm.runInContext(fs.readFileSync(path.join(root,'personal-engine.js'),'utf8'),context);
vm.runInContext('window.PersonalEngine=PersonalEngine;',context);
for(const file of ['coop.js','personal-client.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);

// A title-screen map has no active trainer and cannot process movement.
const startup=vm.createContext({...context,Game:{...context.Game,mode:'title',saved:()=>null},
 Input:{clear(){}},SPECIES:{1:{name:'Bulbasaur'},4:{name:'Charmander'},7:{name:'Squirtle'}}});
for(const file of ['ui.js','coop.js','personal-client.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),startup);
const menu=vm.runInContext('UI',startup);
getNode('game').focus=()=>{};
(async()=>{
 await vm.runInContext('Personal.title()',startup);
 assert.equal(menu.kind,'personal-title');
 assert(!getNode('modal').innerHTML.includes('data-action="close"'));
 menu.close();
 assert.equal(menu.opened,true);
 getNode('personalNew').onclick();
 assert.equal(menu.kind,'personal-new');
 for(const kind of ['personal-new','ask','console-settings','online']){
  if(kind!=='personal-new')menu.open(kind,'');
  menu.close(kind==='ask');
  assert.equal(menu.kind,'personal-title',kind+' must return to the start menu');
  assert.equal(getNode('modalShade').hidden,false);
 }
 assert.equal(memory.size,0,'cancel must not create or replace a save');
 const client=vm.runInContext('Personal',startup);
 assert.equal(client.inviteCode('#sala=bad-code'),'');
 startup.location.hash='#sala=1234ABCD';
 await menu.title();
 assert.match(getNode('modal').innerHTML,/Te invitaron a jugar/);
 getNode('personalNew').onclick();
 assert.match(getNode('modal').innerHTML,/Crear y unirme/);
 assert.match(getNode('modal').innerHTML,/Jugar en solitario/);
 menu.close();
 startup.location.hash='';client.invitation=null;
 assert.equal(memory.size,0);
 const prior=JSON.stringify({portable:{trainer:{name:'QA'}}});
 memory.set('KANTO_PERSONAL_V1',prior);
 await vm.runInContext('Personal.title()',startup);
 getNode('personalNew').onclick();
 assert.equal(menu.kind,'ask');
 menu.close();
 assert.equal(menu.kind,'personal-title');
 assert.equal(memory.get('KANTO_PERSONAL_V1'),prior);
 memory.clear();
 // Emergency restart must work even when an interrupted transfer locks movement.
 const coop=vm.runInContext('Coop',startup);
 const legacy='POKEMON_HOJA_VERDE_COMPANEROS_V1';
 const savedKey=client.storage, pendingKey='KANTO_PERSONAL_PENDING';
 const fixture=new Map([
  [savedKey,prior],[pendingKey,'{"action":"join","invite":"12345678"}'],[legacy,'invalid'],
  ['KANTO_COOP_ACTIVE','old-session'],['KANTO_COOP_TRAINERS_V1','[null,{},{"room":3}]'],
  ['kanto-auth-v1','keep'],['kanto-state-v1:trainer:1','keep'],['KANTO_AUDIO_V1','on'],
  ['rocket-test-save','keep'],['unrelated','keep']
 ]);
 for(const [k,v] of fixture)memory.set(k,v);
 startup.location.hash='#sala=ABCD1234';
 await menu.title();
 assert.match(getNode('modal').innerHTML,/Reiniciar desde cero/);
 assert.match(getNode('modal').innerHTML,/Completar conexión pendiente/);
 assert.equal(coop.saved().length,0);
 getNode('personalReset').onclick();
 assert.equal(menu.kind,'personal-reset');
 getNode('resetCancel').onclick();
 assert.deepEqual(memory,fixture,'cancel is non-destructive');
 getNode('personalReset').onclick();
 memory.set(savedKey,'changed');
 getNode('resetConfirm').onclick();
 assert.equal(memory.get(savedKey),'changed','do not delete another tab’s updated save');
 memory.set(savedKey,prior);await menu.title();
 coop.queue=['left'];coop.seq=19;coop.flight={seq:18};startup.Game.anim={elapsed:1};
 getNode('personalReset').onclick();getNode('resetConfirm').onclick();
 assert.equal(menu.kind,'personal-new');
 assert.match(getNode('modal').innerHTML,/ABCD1234/);
 assert.match(getNode('modal').innerHTML,/Crear y unirme/);
 assert.match(getNode('modal').innerHTML,/Jugar en solitario/);
 assert.equal(client.pending(),null);assert.equal(client.read(),null);
 assert.equal(coop.seq,0);assert.equal(coop.queue.length,0);assert.equal(coop.flight,null);
 assert.equal(startup.Game.anim,null);
 for(const [k,v] of fixture){
  if([savedKey,pendingKey,legacy,'KANTO_COOP_ACTIVE'].includes(k))assert(!memory.has(k));
  else assert.equal(memory.get(k),v,k);
 }
 menu.close();
 assert.match(getNode('modal').innerHTML,/Deshacer reinicio/);
 getNode('personalUndoReset').onclick();
 assert.equal(client.pending().action,'join');
 assert.equal(memory.get(savedKey),prior);assert.equal(memory.get(legacy),'invalid');
 memory.clear();startup.location.hash='';client.invitation=null;await menu.title();
 getNode('personalReset').onclick();
 assert.equal(menu.kind,'personal-new');
 assert.match(getNode('modal').innerHTML,/Elige tu entrenador/);
 assert(!getNode('modal').innerHTML.includes('Crear y unirme'));
 assert.equal(memory.size,0,'no saved data is required to use the emergency button');
 menu.close();
 console.log('PASS isolated emergency reset, guest link, interrupted transfer, cancel, undo, other tab and unrelated storage');

 vm.runInContext("Coop.active=true;Game.mode='world'",startup);
 menu.open('start','');menu.close();
 assert.equal(getNode('modalShade').hidden,true,'an active trainer can return to the map');
 console.log('PASS title and trainer creation: closing before play never exposes an inactive map');

 await vm.runInContext(`(async()=>{
  const profile=PersonalEngine.newPersonal('Client QA',1);
  const game=new PersonalEngine.LocalGame(profile);
  Object.assign(game.member.position,{map:'viridian_center',x:7,y:4,seq:10,seen:Date.now()-5000});
  Personal.engine=game;Personal.mode='solo';Personal.record={format:'kanto-player',version:1,key:'1'.repeat(36),portable:profile};
  Coop.active=true;Coop.session={room:'local',key:Personal.record.key};Coop.state=game.state();
  Coop.apply=function(data){this.state=data;this.offline=false;};
  Coop.seq=25;Coop.flight={seq:26,steps:['down']};Coop.queue=['down'];Game.anim={elapsed:1};
  await Coop.poll();
  this.resynced={seq:Coop.seq,flight:Coop.flight,queued:Coop.queue.length,anim:Game.anim};
  Coop.queue=['down'];await Coop.flushMovement();
  this.moved={seq:Coop.seq,y:game.member.position.y};
  Personal.remote=async payload=>{this.hostPayload=payload;return {...game.state(),room:'test-room',invite:'1234ABCD'};};
  Personal.install=(data,session)=>{Coop.state=data;Coop.session=session;};
  Personal.invite=()=>{this.invited=true};
  await Personal.connect('host');
  this.connected={mode:Personal.mode,pending:Personal.pending(),id:Personal.record.portable.trainer.id,original:profile.trainer.id};
 })()`,context);
 assert.equal(context.resynced.seq,10);assert.equal(context.resynced.flight,null);
 assert.equal(context.resynced.queued,0);assert.equal(context.resynced.anim,null);
 assert.equal(context.moved.seq,11);assert.equal(context.moved.y,5);
 assert.equal(context.hostPayload.action,'host');assert.equal(context.hostPayload.portable.trainer.position.seq,11);
 assert.equal(context.connected.mode,'online');assert.equal(context.connected.pending,null);
 assert.equal(context.connected.id,context.connected.original);assert(context.invited);
 // Simulate a dropped reply. Closing the dialog must not leave a frozen map.
 const active=vm.runInContext('Coop',startup);
 const profile=vm.runInContext("PersonalEngine.newPersonal('Visita',7)",startup);
 client.record={format:'kanto-player',version:1,key:'3'.repeat(36),portable:profile};
 client.engine=vm.runInContext("new PersonalEngine.LocalGame(Personal.record.portable)",startup);
 active.state=client.engine.state();active.poll=async()=>{};
 const pending={action:'join',invite:'1234ABCD',portable:profile,key:client.record.key,requestId:crypto.randomUUID()};
 memory.set('KANTO_PERSONAL_PENDING',JSON.stringify(pending));
 client.remote=async()=>{throw new TypeError('sin red')};
 await client.retryTransfer();
 assert.equal(menu.kind,'transfer');
 assert.match(getNode('modal').innerHTML,/Reintentar conexión/);
 menu.close();assert.equal(menu.opened,true);
 assert.equal(client.pending().requestId,pending.requestId);
 client.remote=async()=>{throw Object.assign(new Error('Código incorrecto'),{httpStatus:404})};
 await getNode('transferRetry').onclick();
 assert.equal(client.pending(),null);assert.equal(active.offline,false);
 assert.equal(menu.kind,'guest-invite');getNode('guestSolo').onclick();
 assert.equal(menu.opened,false);assert.equal(client.mode,'solo');
 console.log('PASS guest invitation, dropped response, retry, rejection and solo fallback');
 console.log('PASS actual client: repair old movement sequence, walk, flush and open the same trainer to friends');

 const battles=vm.runInContext(`(()=>{
  const profile=PersonalEngine.newPersonal('Replay QA',4);const mon=profile.trainer.party[0];
  // No Guard makes the presentation fixture deterministic even against a Hustle Rattata.
  mon.species=68;mon.abilitySlot=1;
  mon.level=5;mon.xp=135;mon.moves=[{id:45,pp:40}];
  Object.assign(profile.trainer.position,${JSON.stringify({...require('../online-server/server/world.json').storyAnchors.guide,y:require('../online-server/server/world.json').storyAnchors.guide.y+1})});const game=new PersonalEngine.LocalGame(profile);
  const before=game.dispatch({action:'propose',kind:'coop',npc:'guide',requestId:crypto.randomUUID()}).battle;
  const after=game.dispatch({action:'choose',battle:before.id,turn:1,choice:'move 1',requestId:crypto.randomUUID()}).battle;
  return {before,after};
 })()`,context);
 const before=JSON.parse(JSON.stringify(battles.before)),after=JSON.parse(JSON.stringify(battles.after));
 const saved=JSON.stringify({before,after});
 const frames=Replay.frames(before,after,line=>line.includes('|move|')?'Ataque':line.includes('|-unboost|')?'Baja ataque':'');
 const moves=Replay.freshLines(before,after).filter(l=>l.startsWith('|move|')).map(l=>/^p\d/.exec(l.split('|')[2])[0]);
 assert.deepEqual(frames.filter(f=>f.actor).map(f=>f.actor),moves);assert.equal(moves.length,2);
 for(const frame of frames)assert.equal(frame.view.ended,false);
 const ownHP=view=>view.you.team.find(m=>m.active).hp;
 const enemyMove=frames.findIndex(f=>f.actor==='p2'),damage=frames.findIndex(f=>ownHP(f.view)<ownHP(before));
 assert(enemyMove>=0&&damage>enemyMove,'damage is shown after its own attacker, never on the first snapshot');
 assert.equal(JSON.stringify({before,after}),saved,'presentation cannot mutate battle authority');
 assert.equal(Replay.frames(after,after,()=>'' ).length,0);
 const repeatEvent={seq:after.events.at(-1).seq+1,line:'|move|p1a: Charmander|Growl|p2a: Rattata'};
 const repeated={...after,revision:after.revision+1,events:[...after.events,repeatEvent],you:{...after.you,events:[...after.you.events,repeatEvent]}};
 assert.equal(Replay.freshLines(after,repeated).length,1,'identical moves on later turns remain distinct events');
 const legacyBefore=structuredClone(after),legacyNext=structuredClone(repeated);delete legacyBefore.you.events;delete legacyNext.you.events;assert.equal(Replay.freshLines(legacyBefore,legacyNext).length,1);
 console.log('PASS actual simulator replay: action order, delayed HP, repeated moves and immutable snapshots');

 vm.runInContext(`Personal.mode='solo';Coop.dismissed=null;Coop.state.members=[];
 const outcome={...${JSON.stringify(after)},ended:true,result:'victory',rewarded:true};
 Coop.renderBattle(outcome,true);`,context);
 assert(getNode('coopBattle').innerHTML.includes('¡Has ganado el combate!'));
 assert(!getNode('coopBattle').innerHTML.includes('¡Victoria en equipo!'));
 vm.runInContext(`outcome.sides.push({...outcome.sides[0],id:'p3',owner:'other'});Coop.renderBattle(outcome,true);`,context);
 assert(getNode('coopBattle').innerHTML.includes('¡Victoria en equipo!'));
 console.log('PASS victory text follows combat participants, including solo battles in an online world');

 const c=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(root,'coop-world.js'),'utf8')+';this.world=COOP_WORLD',c);
 for(const map of ['route1','route2','route22']){const table=c.world.maps[map].encounters.land_mons;assert.equal(table.reduce((n,e)=>n+e.weight,0),100);assert(table.every(e=>e.min>=2&&e.max<=7));}
 assert(c.world.maps.route22.pool.includes(29)&&c.world.maps.route22.pool.includes(32));
 assert.equal(c.world.maps.route2.encounters.land_mons.find(e=>e.id===63).weight,5);
 console.log('PASS early encounters: Nidoran pair, rare Abra and bounded starting levels');
})().catch(e=>{console.error(e);process.exitCode=1});
