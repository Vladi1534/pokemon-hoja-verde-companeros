// Only this edition can share the cartridge and per-trainer save format.
export const digest = '4326db588696c6248a8c6c36f7f73f039f2c1dd0071bc1987d2b85c6a01afda8';
const SIZE = 32 * 1024 * 1024;
export function trainer(record, pending) {
  const t = record?.portable?.trainer;
  return !pending && record?.mode === 'solo' && t?.progress?.champion && t.id ? t : null;
}

export async function validate(bytes) {
  if (bytes?.length === SIZE) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(hash, n => n.toString(16).padStart(2, '0')).join('') === digest) return bytes;
  }
  throw Error('La historia no llegó completa. Vuelve a intentarlo.');
}

export function credentials(t) {
 const f=t.progress, last=t.hallOfFame?.at(-1);
 return {champion:!!f.champion,clears:f.league_clears||last?.clear||1,
  badges:Array.from({length:8},(_,i)=>f['badge'+(i+1)]).filter(Boolean).length,
  hall:last?{clear:last.clear,teamSize:last.team.length}:null};
}
export async function decodeEpisode(parts,unlock) {
 const packed=new Uint8Array(parts.reduce((size,part)=>size+part.length,0));
 let at=0;
 for(const part of parts){packed.set(part,at);at+=part.length;}
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(unlock),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt']);
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:packed.subarray(0,12)},key,packed.subarray(12));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return validate(new Uint8Array(await new Response(stream).arrayBuffer()));
}

// mGBA 0.3.1. Never write a new checkpoint if an earlier one failed to load.
export function startCore(m, bytes, previous) {
  function copyIn(buffer, use) {
    const ptr = m._malloc(buffer.length);
    if (!ptr) throw Error('Memoria insuficiente para iniciar.');
    try { m.HEAPU8.set(buffer, ptr); return use(ptr); }
    finally { m._free(ptr); }
  }
  m._mgbawasm_init();
  m._mgbawasm_set_log_level(1);
  if (!copyIn(bytes, p => m._mgbawasm_load(p, bytes.length, 0, 0, 0, 0, 1))) {
    throw Error('No se pudo iniciar el juego.');
  }
  m._mgbawasm_set_idle_optimization(1);
  const size = m._mgbawasm_state_size();
  if (previous) {
    if (previous.state?.length !== size || previous.sram?.length !== 131072 ||
        !copyIn(previous.sram, p => m._mgbawasm_sram_load(p, previous.sram.length)) ||
        !copyIn(previous.state, p => m._mgbawasm_state_load(p))) {
      throw Error('No se pudo reanudar. Se conservó tu partida anterior.');
    }
  }
  const sound = m._malloc(4096 * 4), snap = m._malloc(size);
  return {
    interval: 1e9 / m._mgbawasm_framerate_micro(),
    frame(mask, play) {
      m._mgbawasm_set_keys(mask);
      m._mgbawasm_run_frame();
      const n = m._mgbawasm_read_audio(sound, 4096);
      if (n && play) play(new Int16Array(m.HEAPU8.buffer, sound, n*2), m._mgbawasm_sample_rate());
    },
    pixels() {
      const p = m._mgbawasm_video_ptr();
      return m.HEAPU8.subarray(p, p+240*160*4);
    },
    snapshot() {
      const n = m._mgbawasm_sram_save(), p = m._mgbawasm_sram_ptr();
      if (n !== 131072 || !p || !m._mgbawasm_state_save(snap)) throw Error('No se pudo guardar la partida.');
      return {state: m.HEAPU8.slice(snap, snap+size), sram: m.HEAPU8.slice(p, p+n)};
    }
  };
}
