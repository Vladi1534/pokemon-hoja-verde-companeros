const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const c=vm.createContext({console,performance,setInterval:()=>1,clearInterval(){},localStorage:{getItem(){return null},setItem(){}},document:{hidden:false,addEventListener(){}},window:{},$:()=>null,Game:{mode:'world',map:{id:'route1',natural:true}},Coop:{active:true,state:{}},COOP_WORLD:{maps:{}}});
vm.runInContext(fs.readFileSync('audio-data.js','utf8')+'\n'+fs.readFileSync('audio.js','utf8')+'\nthis.audio=Soundtrack;this.catalog=AUDIO_CATALOG;',c);
const a=c.audio;assert.equal(a.scene(),'route');c.Game.map={id:'pallet'};assert.equal(a.scene(),'pallet');c.Game.map={id:'moon',kind:'cave'};assert.equal(a.scene(),'cave');
c.Game.map={id:'route24',natural:true};assert.equal(a.scene(),'route24');c.Game.map={id:'pallet_home',inside:true,parent:'pallet'};c.COOP_WORLD.maps.pallet={id:'pallet'};assert.equal(a.scene(),'pallet');
c.Game.mode='coop-battle';for(const [encounter,title,key]of [['wild','Pidgey','wild'],['trainer','Jessie y James','rocket'],['gym','Giovanni','giovanni'],['gym','Brock','leader'],['league','Lance','champion']]){c.Coop.state.battle={encounter,title};assert.equal(a.scene(),key);}
let started=0,stopped=0;const gain=()=>({gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}},connect(){},disconnect(){}});
a.ctx={currentTime:0,createGain:gain,createBufferSource:()=>({connect(){},disconnect(){},start(){started++},stop(){stopped++}})};a.musicGain=gain();a.effectsGain=gain();
let saved;
c.localStorage.setItem=(key,value)=>{if(key==='KANTO_AUDIO_V1')saved=JSON.parse(value);};
const effects=a.effectsVolume;
a.volume('music',0);assert.equal(a.musicVolume,.05);assert.equal(saved.music,.05);
assert.equal(saved.on,true);assert.equal(saved.effects,effects);
a.volume('music',.17);assert.equal(saved.music,.17);
a.volume('music',1.2);assert.equal(saved.music,1);
a.volume('effects',0);assert.equal(a.effectsVolume,0);assert.equal(a.musicVolume,1);
a.volume('effects',effects);
(async()=>{
 const pending=new Map();a.buffer=(type,key)=>new Promise(resolve=>pending.set(key,resolve));a.musicKey=null;a.scene=()=> 'cave';const old=a.update();a.scene=()=> 'route';const latest=a.update();pending.get('cave')({duration:10});await old;assert.equal(started,0,'old decode cannot start stale theme');pending.get('route')({duration:10});await latest;assert.equal(started,1);await a.update();assert.equal(started,1,'opening menus does not restart the current track');
 const playing=a.current;
 a.volume('music',.05);assert.equal(a.current,playing);assert.equal(stopped,0);
 a.scene=()=> 'leader';const decoding=a.update();a.toggle();pending.get('leader')({duration:10});await decoding;assert.equal(started,1,'mute cancels pending decode');assert(stopped>0);
 a.on=true;a.buffer=async()=>({duration:2});a.scene=()=> 'coast';await a.update();const beforeAlias=started;a.scene=()=> 'vermilion';await a.update();assert.equal(started,beforeAlias,'aliases of the same track preserve playback');const beforeEffectStop=stopped;await a.effect('water');await a.effect('fire');assert(stopped>beforeEffectStop,'next effect fades and stops the previous voice');
 for(const group of ['music','sfx'])for(const asset of Object.values(c.catalog[group]))assert(fs.statSync('assets/audio/'+asset.file).size>100);
 console.log('PASS contextual soundtrack, stable loops, stale decoding cancellation, mute and all packaged audio assets');
})().catch(e=>{console.error(e);process.exitCode=1});
