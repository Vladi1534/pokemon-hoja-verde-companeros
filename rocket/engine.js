// Only this edition can share the cartridge and per-trainer save format.
export const digest = '4326db588696c6248a8c6c36f7f73f039f2c1dd0071bc1987d2b85c6a01afda8';
const SIZE = 32 * 1024 * 1024;
export function trainer(record, pending) {
  const t = record?.portable?.trainer;
  return !pending && record?.mode === 'solo' && t?.progress?.champion && t.id ? t : null;
}

async function extract(zip) {
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const u32 = offset => dv.getUint32(offset, true);
  const u16 = offset => dv.getUint16(offset, true);
  let end = zip.length - 22;
  const limit = Math.max(0, end - 65535);
  while (end >= limit && (u32(end) !== 0x06054b50 || end + 22 + u16(end+20) !== zip.length)) end--;
  if (end < limit) throw Error();
  let at = u32(end+16);
  for (let i = 0; i < u16(end+10); i++) {
    if (u32(at) !== 0x02014b50) throw Error();
    const length = u16(at+28);
    const name = new TextDecoder().decode(zip.subarray(at+46, at+46+length));
    if (/\.gba$/i.test(name) && u32(at+24) === SIZE && !/(^|\/)(__MACOSX\/|\._)/.test(name)) {
      const local = u32(at+42), method = u16(at+10);
      if (u16(at+8) & 1 || u32(local) !== 0x04034b50) throw Error();
      const start = local + 30 + u16(local+26) + u16(local+28);
      const data = zip.subarray(start, start + u32(at+20));
      if (method === 0) return data.slice();
      if (method !== 8) throw Error();
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader = stream.getReader(), bytes = new Uint8Array(SIZE);
      let offset = 0;
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        if (offset + value.length > SIZE) {
          await reader.cancel();
          throw Error();
        }
        bytes.set(value, offset);
        offset += value.length;
      }
      if (offset !== SIZE) throw Error();
      return bytes;
    }
    at += 46 + length + u16(at+30) + u16(at+32);
  }
  throw Error();
}

export async function validate(bytes) {
  if (bytes?.length === SIZE) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(hash, n => n.toString(16).padStart(2, '0')).join('') === digest) return bytes;
  }
  throw Error('Selecciona la edición de Dragonsden 2026. Este archivo es de otra versión o está incompleto.');
}

export async function readGame(file) {
  if (!file?.size || file.size > 128 * 1024 * 1024 || !/\.(gba|zip)$/i.test(file.name)) {
    throw Error('Elige el ZIP original o PkmnTeamRocket.gba de 32 MB.');
  }
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.zip$/i.test(file.name)) {
    try { bytes = await extract(bytes); }
    catch { throw Error('No pude abrir el ZIP. Descomprímelo y selecciona PkmnTeamRocket.gba.'); }
  }
  return validate(bytes);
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
