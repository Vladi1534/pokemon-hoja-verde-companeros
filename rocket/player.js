import {digest, credentials, decodeEpisode, startCore, trainer, validate} from './engine.js?v=tre2';

const el = id => document.getElementById(id);
const launch = el('launch'), back = el('back');
const status = el('status'), saved = el('saved'), volume = el('volume');
const ctx = el('display').getContext('2d', {alpha:false});
const frame = ctx.createImageData(240,160);
const cart = 'game/' + digest;
let db, slot, game, core, revision = 0, running = false, locked = false, leaving = false;
if (new URLSearchParams(location.search).get('from') === 'play') back.href = '../play.html';

function openDatabase() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('KantoRocket', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('local');
    request.onsuccess = () => resolve(request.result);
    request.onerror = request.onblocked = () => reject(Error('Activa el almacenamiento del navegador y vuelve a intentarlo.'));
  });
}

// Check and write a revision inside one transaction so another tab cannot erase a newer save.
function access(key, value) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('local', value !== undefined ? 'readwrite' : 'readonly');
    const store = tx.objectStore('local');
    let result;
    tx.onabort = () => reject(Error(locked ? 'Otra pestaña guardó esta partida. Recarga para continuar.' :
      'No se pudo guardar. Revisa el espacio disponible en tu navegador.'));
    tx.oncomplete = () => resolve(result);
    if (key === cart && value === null) { store.delete(key); return; }
    if (value && key === cart) { store.put(value, key); return; }
    const read = store.get(key);
    read.onsuccess = () => {
      result = read.result;
      if (!value) return;
      if ((result?.revision || 0) !== revision) {
        locked = true;
        tx.abort();
        return;
      }
      store.put({...value, revision:revision+1, time:Date.now()}, key);
    };
  });
}

// Reserve space for saves before keeping the replaceable cartridge.
async function cacheGame(bytes) {
  try {
    const space=await navigator.storage.estimate();
    if (space.quota-space.usage > bytes.length + 32*1024*1024) await access(cart,bytes);
  } catch { /* A full cache must not prevent playing. */ }
}
const fallbackKey=()=> 'KANTO_ROCKET_V1/'+slot;
async function readSlot() {
  const normal=await access(slot);
  const local=JSON.parse(localStorage.getItem(fallbackKey())||'null');
  if (!local || (normal && normal.revision>=local.revision)) return normal;
  try {
    const compressed=Uint8Array.from(atob(local.gz),c=>c.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    return {revision:local.revision,time:local.time,sram:bytes.slice(0,131072),state:bytes.slice(131072)};
  } catch { throw Error('No se pudo abrir el último guardado. Se conservó la partida.'); }
}
async function writeSlot(snapshot) {
  const write=async()=>{
    const key=fallbackKey();
    const fallback=JSON.parse(localStorage.getItem(key)||'null');
    if (!fallback || fallback.revision<revision) {
      try { await access(slot,snapshot); return; }
      catch(e) { if (locked) throw e; }
      // Keep all trainer records. Only discard the optional game download.
      try { await access(cart,null); await access(slot,snapshot); return; }
      catch(e) { if (locked) throw e; }
    }
    // An independent compressed checkpoint for browsers with limited IndexedDB.
    const stream=new Blob([snapshot.sram,snapshot.state]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    let raw='';
    for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
    const stored=await access(slot);
    const other=JSON.parse(localStorage.getItem(key)||'null');
    if (Math.max(stored?.revision||0,other?.revision||0)!==revision) {
      locked=true;
      throw Error('Otra pestaña guardó esta partida. Recarga para continuar.');
    }
    try {
      localStorage.setItem(key,JSON.stringify({revision:revision+1,time:Date.now(),gz:btoa(raw)}));
    } catch { throw Error('No hay espacio para guardar. Libera espacio sin borrar los datos de Kanto y reintenta.'); }
  };
  return navigator.locks ? navigator.locks.request(fallbackKey(),write) : write();
}

const server=location.hostname==='vladi1534.github.io'?'https://kanto-companeros-online.v-jimenez-moroni.chatgpt.site':location.origin;
function unpack(encoded) {
  return Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
}
async function block(index) {
  const url=server+'/rocket/episode-'+index+'.js';
  if (server===location.origin) {
    // Treat our own assets as data. Avoid duplicating them in the worker cache.
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(90000)});
    if (!response.ok) throw Error('No se pudo cargar la parte '+(index+1)+' de la historia. Reintenta.');
    const text=(await response.text()).trim();
    const prefix='window.rocketBlock("';
    if (!text.startsWith(prefix)||!text.endsWith('");'))throw Error('La historia llegó incompleta. Reintenta.');
    return unpack(text.slice(prefix.length,-3));
  }
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const finish=()=>{clearTimeout(timer);delete window.rocketBlock;script.remove();};
    const fail=()=>{finish();reject(Error('No pudimos cargar la historia. Revisa tu conexión y reintenta.'));};
    const timer=setTimeout(fail,90000);
    window.rocketBlock=encoded=>{
      try{
        const part=unpack(encoded);
        finish();resolve(part);
      }catch{fail();}
    };
    script.onerror=fail;
    script.referrerPolicy='no-referrer';
    script.src=url;
    document.head.append(script);
  });
}
async function loadEpisode(t) {
  const res=await fetch(server+'/api/episode',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(credentials(t)),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000)});
  const grant=await res.json();
  if(!res.ok||!grant.unlock)throw Error(grant.error||'No se pudo confirmar tu victoria en la Liga.');
  status.textContent='Preparando Team Rocket · 1 de 2…';
  const first=await block(0);
  status.textContent='Preparando Team Rocket · 2 de 2…';
  const second=await block(1);
  status.textContent='Iniciando la aventura…';
  return decodeEpisode([first,second],grant.unlock);
}
async function init() {
  const t = trainer(JSON.parse(localStorage.getItem('KANTO_PERSONAL_V1')), localStorage.getItem('KANTO_PERSONAL_PENDING'));
  if (!t) {
    el('welcome').textContent = 'Gana la Liga Pokémon en Kanto para desbloquear esta historia. Si juegas online, elige «Guardar y seguir solo» primero.';
    return;
  }
  slot = 'slot/' + digest + '/' + t.id;
  db = await openDatabase();
  const stored = await access(cart);
  if(stored)try { game=await validate(stored); } catch { game=null; }
  const previous=await readSlot();
  el('welcome').textContent=previous?t.name+', tu historia alternativa te espera. Tu equipo de Kanto sigue a salvo.':
    '¡Felicidades por ganar la Liga, '+t.name+'! En esta historia alternativa empezarás con un equipo nuevo. Tus Pokémon, medallas y avances de Kanto se conservarán en otra partida.';
  launch.textContent=previous?'Continuar historia':'Comenzar historia';
  status.textContent=previous?'Último guardado · '+new Date(previous.time).toLocaleString('es-CL'):'La partida se guarda en este navegador.';
  launch.hidden=false;
  launch.onclick=()=>begin(t);
  if(new URLSearchParams(location.search).has('start'))await begin(t);
}

let audio, gain, nextTime = 0;
function enableSound() {
  try {
    if (!audio) {
      audio = new AudioContext();
      gain = audio.createGain();
      gain.connect(audio.destination);
      volume.value = localStorage.getItem('rocket-volume') || '45';
      gain.gain.value = volume.value / 100;
      volume.oninput = () => {
        gain.gain.value = volume.value / 100;
        localStorage.setItem('rocket-volume',volume.value);
      };
    }
    audio.resume().catch(()=>{});
  } catch { volume.disabled = true; }
}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,()=>{if(running&&audio?.state==='suspended')enableSound();});
function play(samples, rate) {
  if (audio?.state !== 'running' || !gain || nextTime > audio.currentTime + .14) return;
  // Some GBA titles change mixer frequency during play.
  const count = samples.length / 2;
  const buffer = audio.createBuffer(2, count, rate);
  for (let c=0; c<2; c++) {
    const out = buffer.getChannelData(c);
    for (let i=0; i<count; i++) out[i] = samples[2*i+c] / 32768;
  }
  const node = audio.createBufferSource();
  node.buffer = buffer;
  node.connect(gain);
  if (nextTime < audio.currentTime + .005) nextTime = audio.currentTime + .055;
  node.start(nextTime);
  nextTime += buffer.duration;
}

function showError(error) {
  status.textContent = error.message;
  status.className = 'error';
}
async function begin(t) {
  if (launch.disabled) return;
  enableSound();
  launch.disabled = true;
  status.className = '';
  status.textContent='Preparando la partida…';
  try {
    const current=trainer(JSON.parse(localStorage.getItem('KANTO_PERSONAL_V1')),localStorage.getItem('KANTO_PERSONAL_PENDING'));
    if(current?.id!==t.id)throw Error('La partida de Kanto cambió. Vuelve al menú para continuar.');
    if(!game){
      game=await loadEpisode(current);
      await cacheGame(game);
    }
    const previous = await readSlot();
    revision = previous?.revision || 0;
    const module = await window.createMgbaModule().catch(() => {
      throw Error('No se pudo cargar el motor. Revisa tu conexión y vuelve a intentarlo.');
    });
    core = startCore(module, game, previous);
    game = null;
    el('cover').hidden = true;
    el('console').hidden = false;
    resume();
  } catch (e) {
    launch.textContent='Reintentar';
    launch.disabled = false;
    showError(e instanceof TypeError||e.name==='TimeoutError'?Error('No pudimos cargar la historia. Comprueba tu conexión y reintenta.'):e);
  }
}

let saving = Promise.resolve(), lastSave = 0;
function save() {
  if (!core || locked) return Promise.resolve(false);
  lastSave = performance.now();
  // Capture now, including when the browser is about to hide the tab.
  let checkpoint;
  try { checkpoint = core.snapshot(); }
  catch (e) { saved.textContent = e.message; saved.className = 'error'; return Promise.resolve(false); }
  saving = saving.then(async () => {
    if (locked) return false;
    try {
      await writeSlot(checkpoint);
      revision++;
      saved.textContent = 'Guardado · ' + new Date().toLocaleTimeString('es-CL');
      saved.className = '';
      return true;
    } catch (e) {
      saved.textContent = e.message;
      saved.className = 'error';
      if (locked) pause(false);
      return false;
    }
  });
  return saving;
}

let lastFrame, animation, elapsed;
const pressed = new Map();
const buttons = Array.from(document.querySelectorAll('[data-key]'));
const shortcuts = {KeyZ:0,KeyX:1,ShiftLeft:2,ShiftRight:2,Enter:3,ArrowRight:4,ArrowLeft:5,ArrowUp:6,ArrowDown:7,KeyW:8,KeyQ:9};
function refresh() {
  const keys = new Set(pressed.values());
  for (const b of buttons) b.classList.toggle('down', keys.has(+b.dataset.key));
}
function release(id) { if (pressed.delete(id)) refresh(); }
for (const b of buttons) {
  b.oncontextmenu = e => e.preventDefault();
  b.onpointerdown = e => {
    if (!running) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    pressed.set(e.pointerId, +b.dataset.key);
    refresh();
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = e => release(e.pointerId);
  b.onclick = e => {
    if (!running || e.detail) return;
    pressed.set(b, +b.dataset.key);
    refresh();
    setTimeout(()=>release(b),110);
  };
}
window.addEventListener('keydown', e => {
  if (!core || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && !e.repeat) { toggle(); return; }
  if (!running || !(e.code in shortcuts) || (e.code==='Enter' && e.target.tagName==='BUTTON')) return;
  e.preventDefault();
  pressed.set(e.code, shortcuts[e.code]);
  refresh();
});
window.addEventListener('keyup', e => release(e.code));
window.addEventListener('blur', () => { pressed.clear(); refresh(); });

function tick(now) {
  if (!running) return;
  elapsed += Math.min(Math.max(0,now-lastFrame), core.interval*4);
  lastFrame = now;
  let mask = 0;
  for (const bit of pressed.values()) mask |= 1 << bit;
  if (elapsed >= core.interval) {
    while (elapsed >= core.interval) {
      core.frame(mask, play);
      elapsed -= core.interval;
    }
    frame.data.set(core.pixels());
    ctx.putImageData(frame,0,0);
  }
  if (now-lastSave > 15000) save();
  animation = requestAnimationFrame(tick);
}
function pause(persist = true) {
  running = false;
  cancelAnimationFrame(animation);
  pressed.clear();
  refresh();
  audio?.suspend().catch(()=>{});
  el('pause').textContent = 'Reanudar';
  el('resume').hidden = locked;
  if (persist) save();
}
function resume() {
  if (running || locked || leaving) return;
  document.activeElement?.blur();
  el('pause').textContent = 'Pausa';
  el('resume').hidden = true;
  running = true;
  enableSound();
  lastFrame = lastSave = performance.now();
  elapsed = core.interval;
  animation = requestAnimationFrame(tick);
}
function toggle() { if (running) pause(); else resume(); }
el('pause').onclick = toggle;
el('resume').onclick = resume;
el('leave').onclick = async () => {
  if (leaving) return;
  leaving = true;
  pause(false);
  if (locked || await save()) location.replace(back.href);
  else leaving = false;
};
document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause(); });
window.addEventListener('pagehide', () => { if (running) pause(); });
init().catch(showError);
