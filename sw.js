// The build writes the same release ID into this worker and its three scripts.
const RELEASE='__KANTO_RELEASE__';
const ROOT=new URL('./',self.location).href;
const PAGES=self.location.hostname.endsWith('.github.io');
const ENTRY=new URL(PAGES?'./':'play',ROOT).href;
const PREFIX='kanto-personal-';
const CACHE=PREFIX+'launch-'+RELEASE;
const urlFor=path=>new URL(path,ROOT).href;
const core=[ENTRY,...['personal-engine.js','model-engine.js','kanto-game.js'].map(file=>urlFor(file+'?v='+RELEASE))];
const readyKey=urlFor('.offline-'+RELEASE);
let warming;

// Storage access may be disabled, contended or out of space. It is never a
// prerequisite for returning a good network response.
function bounded(task,ms=1800){
 let timer;
 const timeout=new Promise(resolve=>{timer=setTimeout(resolve,ms);});
 return Promise.race([Promise.resolve().then(task).catch(()=>undefined),timeout]).finally(()=>clearTimeout(timer));
}
const openStore=()=>bounded(()=>caches.open(CACHE));
const read=(cache,key)=>cache&&bounded(()=>cache.match(key));
async function store(cache,key,r){
 if(!cache||r.status!==200||r.redirected||/\bno-store\b/i.test(r.headers.get('Cache-Control')||''))return false;
 // A CDN may still serve the previous page during a rollout. Keep each
 // offline entry paired with its own scripts.
 if(key===ENTRY&&(!r.headers.get('content-type')?.includes('text/html')||
     !(await r.clone().text()).includes("window.kantoBuild='"+RELEASE+"'")))return false;
 await cache.put(key,r);
 return true;
}
async function download(key,options,ms){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),ms);
 try{return await fetch(key,{...options,signal:controller.signal});}
 finally{clearTimeout(timer);}
}
async function prime(cache,key){
 if(await read(cache,key))return true;
 try {
  const r=await download(key,{cache:core.includes(key)&&key!==ENTRY?'force-cache':'no-cache'},key===ENTRY?12000:45000);
  return await store(cache,key,r);
 }catch{return false;}
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await openStore();
 if(cache)await bounded(()=>Promise.all(core.map(key=>prime(cache,key))),48000);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 // Only retire older game caches after verifying every part of this build.
 const cache=await openStore();
 if(cache&&(await Promise.all(core.map(key=>read(cache,key)))).every(Boolean)){
  await bounded(async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);});
 }
})()));

// Walk the optional offline catalogues after the menu is interactive. Parallel
// tabs share the work. A later visit can resume an interrupted installation.
async function prepareOffline(){
 const cache=await openStore();
 if(!cache)return false;
 if(await read(cache,readyKey))return true;
 const files=new Set();
 async function manifest(file){
  const key=urlFor(file);
  if(!await prime(cache,key))throw Error('Missing manifest');
  return (await read(cache,key)).json();
 }
 const world=await manifest('world-assets.json');
 for(const f of world.files)files.add(f);
 const music=await manifest('audio/manifest.json');
 for(const a of [...Object.values(music.music),...Object.values(music.sfx)])files.add('audio/'+a.file);
 const models=await manifest('model-manifest.json');
 for(const f of [...models.assets.map(a=>a.file),...(models.previewFiles||[])])files.add(f);
 const queue=[...core,...Array.from(files,urlFor)];
 let complete=true;
 async function next(){
  while(queue.length){
   const key=queue.shift();
   if(!key.startsWith(ROOT)||!await prime(cache,key)){complete=false;break;}
  }
 }
 await Promise.all([next(),next()]);
 return complete&&store(cache,readyKey,new Response('ok'));
}
self.addEventListener('message',event=>{
 if(event.data?.type!=='kanto-offline'||event.data.release!==RELEASE)return;
 warming ||=prepareOffline().catch(()=>false).finally(()=>{warming=null;});
 event.waitUntil(warming.then(ok=>{if(ok)event.source?.postMessage({type:'kanto-ready',release:RELEASE});}));
});

function assetKey(request){
 if(request.method!=='GET'||!request.url.startsWith(ROOT))return;
 const u=new URL(request.url),path=u.pathname.slice(new URL(ROOT).pathname.length);
 if(request.mode==='navigate'&&(PAGES?['','index.html']:['play','play.html']).includes(path))return ENTRY;
 if(core.slice(1).includes(u.href))return u.href;
 if(/^rocket\/episode-|^api\//.test(path))return;
 if(/^rocket\/(?:index\.html)?$/.test(path))return urlFor(PAGES?'rocket/index.html':'rocket/');
 if(/^(?:audio|models|model-previews|native-maps|environment)\//.test(path)||['model-manifest.json','world-assets.json'].includes(path))return u.href;
 if(/^rocket\/(?:engine\.js|player\.js|style\.css|mgba\.js|mgba\.wasm)$/.test(path))return u.href;
}
async function deliver(request,key){
 const cache=await openStore();
 const hit=await read(cache,key);
 // Even with an idle connection, a normal return to Kanto requires no network.
 if(hit&&request.cache!=='reload')return {response:hit};
 try{
  const r=await download(request,{},hit?6000:request.mode==='navigate'?12000:45000);
  if(!r.ok&&hit)return {response:hit};
  if(r.ok&&cache){
   // The caller consumes the stream immediately, including on a cache miss.
   // An explicit reload may pick up a later release. Do not mix its HTML into this one.
   const write=key===ENTRY&&hit?undefined:store(cache,key,r.clone());
   return {response:r,write};
  }
  return {response:r};
 }catch{
  if(hit)return {response:hit};
  if(request.mode==='navigate')return {response:new Response(
   '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kanto</title><body style="font:18px system-ui;background:#142942;color:white;margin:10%"><h1>Kanto</h1><p>No se pudo cargar el juego. Comprueba tu conexión. Tus partidas siguen en el navegador.</p><button style="font:inherit;padding:12px" onclick="location.reload()">Reintentar</button></body></html>',
   {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})};
  return {response:Response.error()};
 }
}
self.addEventListener('fetch',event=>{
 const key=assetKey(event.request);
 if(!key)return;
 const task=deliver(event.request,key);
 event.respondWith(task.then(result=>result.response));
 event.waitUntil(task.then(result=>result.write).catch(()=>{}));
});
