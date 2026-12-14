// Exercise real LocalGame snapshots with IndexedDB unavailable and no network.
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const guide=JSON.parse(read('online-server/server/world.json')).storyAnchors.guide;
const memory=new Map();
let full=false,notice='';
const localStorage={getItem:k=>memory.get(k)||null,setItem(k,v){
 if(full)throw new DOMException('no space','QuotaExceededError');
 memory.set(k,String(v));
}};
const Coop={active:true,queue:[]};
const UI={opened:false,toast:m=>{notice=m}};
const Personal={
 mode:'solo',pending:()=>null,storage:'test',read:()=>JSON.parse(localStorage.getItem('test')),
 install(data){this.last=data}
};
const ctx=vm.createContext({console,crypto,structuredClone,TextEncoder,TextDecoder,setTimeout,clearTimeout,localStorage,
 Personal,Coop,UI,Game:{},MAPS:{},COOP_WORLD:{maps:{}}});
vm.runInContext(read('dist/personal-engine.js'),ctx);
const src=read('advance.js').split('\n(()=>{')[0];
const slots=vm.runInContext(src+'\nQuickSlots',ctx);
function start(){
 const profile=ctx.PersonalEngine.newPersonal('Prueba',4);
 Object.assign(profile.trainer.position,guide,{y:guide.y+1});
 Object.assign(profile.trainer.party[0],{level:50,xp:117360,moves:[{id:45,pp:40}]});
 Personal.record={portable:profile,key:crypto.randomUUID(),mode:'solo'};
 return Personal.engine=new ctx.PersonalEngine.LocalGame(profile);
}
(async()=>{
 const g=start(),id=g.member.id;
 await slots.perform('save',1);
 const b=g.dispatch({action:'propose',kind:'coop',npc:'guide',requestId:crypto.randomUUID()}).battle;
 await slots.perform('save',2);
 const next=g.dispatch({action:'choose',battle:b.id,turn:1,choice:'move 1',requestId:crypto.randomUUID()});
 assert.equal(next.battle.turn,2);
 await slots.perform('save',3);
 UI.opened=true;UI.kind='cart-bag';
 await slots.perform('load',2);
 assert.equal(Personal.last.battle.turn,1);
 assert.equal(Personal.last.battle.you.moves[0].pp,40);
 assert.equal(Personal.engine.member.id,id);
 UI.opened=false;
 await slots.perform('load',0);
 assert.equal(Personal.last.battle.turn,2);
 assert.equal(Personal.last.battle.you.moves[0].pp,39);
 await slots.perform('save',2);
 await slots.perform('load','prev2');
 assert.equal(Personal.last.battle.turn,1);
 await slots.perform('load',1);
 assert.equal(Personal.engine.activeBattle,false);
 const world=Personal.engine;
 full=true;await slots.perform('save',3);
 assert.match(notice,/Falta espacio/);
 await slots.perform('load',3);assert.equal(Personal.engine,world);
 full=false;
 Personal.mode='online';await slots.perform('load',3);assert.equal(Personal.engine,world);
 Personal.mode='solo';await slots.perform('load',3);
 assert.equal(Personal.last.battle.turn,2);
 const other=start();await slots.perform('load',3);
 assert.equal(Personal.engine,other);assert.match(notice,/vacío/);
 console.log('PASS quick slots: 3 states, turns, PP, bag, undo, previous version, quota, online and trainer isolation');
})().catch(e=>{console.error(e);process.exitCode=1});
