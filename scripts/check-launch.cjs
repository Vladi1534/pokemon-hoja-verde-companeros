// Run the actual shipped service worker with controlled network and storage delays.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'..',process.env.KANTO_PUBLIC||(__dirname.endsWith('tests')?'public':'dist'));
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const html=read(fs.existsSync(path.join(dir,'index.html'))?'index.html':'play.html');
const worker=read('sw.js'),version=html.match(/window\.kantoBuild='([a-f\d]+)'/)[1];
assert(html.includes('id="kantoLaunch"')&&Buffer.byteLength(html)<512*1024);
assert(worker.includes("const RELEASE='"+version+"'"));
const scripts=Array.from(html.matchAll(/<script defer src="\.\/([^"]+)"/g),m=>m[1]);
assert.deepEqual(scripts,['personal-engine.js','model-engine.js','kanto-game.js'].map(n=>n+'?v='+version));
assert(read('kanto-game.js').includes('window.kantoStarted()'));
const hang=new Promise(()=>{});
async function within(task){
 let timer;
 try{return await Promise.race([task,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Navigation waited on I/O')),750);})]);}
 finally{clearTimeout(timer);}
}
async function test(pages){
 const root=pages?'https://vladi1534.github.io/pokemon-hoja-verde-companeros/':'https://example.test/';
 const entry=pages?'':'play';
 const objects=new Map(),listeners={};
 let calls=[],stall=false,blocked=false,closed=false,stale=false;
 const self={location:new URL('sw.js',root),addEventListener:(type,fn)=>listeners[type]=fn,
  skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 const cache={
  async put(k,r){if(blocked)return hang;objects.set(k,await r.text());},
  async match(k){if(objects.has(k))return new Response(objects.get(k));}
 };
 const caches={async open(){if(closed)throw Error('Storage disabled');return cache;},keys:async()=>[]};
 const fetch=async (req,{signal})=>{
  const u=typeof req==='string'?req:req.url;
  calls.push(u);if(stall)return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('timeout'))));
  if(u===root+entry)return new Response(stale?'old release':html,{headers:{'Content-Type':'text/html'}});
  return new Response('content for '+u);
 };
 vm.runInNewContext(worker,{URL,Response,self,caches,fetch,setTimeout:(fn,ms)=>setTimeout(fn,ms===12000?10:ms),clearTimeout,AbortController});
 function start(type){
  let task;listeners[type]({waitUntil:p=>{task=p;}});return task;
 }
 function get(file,mode='navigate',method='GET',cache='default'){
  let response,background;
  listeners.fetch({request:{url:root+file,mode,method,cache},respondWith:p=>response=p,waitUntil:p=>background=p});
  return {response,background};
 }
 await start('install');await start('activate');
 assert.equal(calls.length,4,'audio and maps must not compete with first paint');
 stall=true;calls=[];
 for(const page of pages?['','index.html','?visita=1']:['play','play.html','play?visita=1']){
  const r=await within(get(page).response);assert.equal(await r.text(),html);
 }
 for(const file of scripts)assert.equal(await (await within(get(file,'no-cors').response)).text(),'content for '+root+file);
 assert.equal(calls.length,0);
 assert.equal(get('api/coop','cors','POST').response,undefined);
 assert.equal(get('rocket/episode-0.js','no-cors').response,undefined);
 assert.equal(get('missing-script.js','no-cors').response,undefined);
 stall=false;blocked=true;
 objects.delete(root+entry);
 assert.equal(await (await within(get(entry).response)).text(),html);
 const asset='native-maps/test.png';
 assert.equal(await (await within(get(asset,'no-cors').response)).text(),'content for '+root+asset);
 blocked=false;closed=true;
 assert.equal(await (await within(get(entry).response)).text(),html);
 stall=true;
 const retry=await within(get(entry).response);
 assert.equal(retry.status,503);assert.match(await retry.text(),/Reintentar/);
 stall=false;
 closed=false;
 stale=true;
 const old=get(entry);await old.response;await old.background;
 assert(!objects.has(root+entry),'a stale document must not poison the new cache');
 stale=false;
 const rocket='rocket/'+(pages?'index.html':'');
 const open=get(rocket+'?start=1');
 await open.response;await open.background;
 stall=true;
 assert.equal(await (await within(get(rocket+'?from=play').response)).text(),'content for '+root+rocket+'?start=1');
 console.log('PASS '+(pages?'Pages':'Online')+' launches from cache, handles pending network, stalled writes and unavailable storage');
}
(async()=>{await test(true);await test(false);})().catch(e=>{console.error(e);process.exitCode=1;});
