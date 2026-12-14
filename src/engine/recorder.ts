/**
 * Recording children's own voices for any game (28 November 2026; grew from Inky's roar, kraken/roar.ts). A grown-up
 * taps a microphone, the child says the line, and from then on the game plays that recording in place of the
 * narrator's or the townsfolk's line. Each clip is kept in this browser (IndexedDB, under the game and the line's id)
 * and goes nowhere else. With no microphone, no permission or no storage, the game keeps its own voices.
 *
 * The recording must start inside the tap itself (browsers ask for the microphone only from a user gesture), so call
 * `startClip` from a host hook that runs in the tap's event (Cartridge.titleTap, Instance.uiTap), not from step().
 */

const DB = 'games-voices', STORE = 'clips';

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function withStore<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = f(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

export const micSupported = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

const key = (game: string, id: string) => `${game}/${id}`;

/** Every clip this browser holds for a game: line id -> decoded, trimmed sound. */
export async function loadClips(ctx: AudioContext, game: string): Promise<Map<string, AudioBuffer>> {
  const out = new Map<string, AudioBuffer>();
  const keys = (await withStore<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) || [];
  for (const k of keys) {
    const ks = String(k);
    if (!ks.startsWith(game + '/')) continue;
    const blob = await withStore<Blob>('readonly', (s) => s.get(ks));
    if (!blob) continue;
    try { const b = trim(ctx, await ctx.decodeAudioData(await blob.arrayBuffer())); if (b) out.set(ks.slice(game.length + 1), b); } catch { /* unreadable: skip it */ }
  }
  return out;
}

export async function clearClip(game: string, id: string) { await withStore('readwrite', (s) => s.delete(key(game, id))); }

/** A recording under way: its loudness now (0 to 1) for a meter, and the clip when it is done (null if nothing was said). */
export interface Recording { level(): number; done: Promise<AudioBuffer | null> }

/**
 * Start recording at once (call this inside the tap), for up to `ms`; it saves the clip under game/id. Throws when the
 * browser has no microphone; the promise gives null if the microphone is refused.
 */
export function startClip(ctx: AudioContext, game: string, id: string, ms = 2500): Recording {
  let lvl = 0;
  const done = (async () => {
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
    catch { return null; }
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 512; src.connect(an);
    const data = new Uint8Array(an.fftSize);
    const meter = setInterval(() => {
      an.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
      lvl = lvl * 0.6 + peak * 0.4;
    }, 40);
    const stopped = new Promise<void>((resolve) => { rec.onstop = () => resolve(); });
    rec.start();
    await new Promise((r) => setTimeout(r, ms));
    rec.stop();
    await stopped;
    clearInterval(meter); src.disconnect();
    for (const t of stream.getTracks()) t.stop();
    const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
    let buf: AudioBuffer | null = null;
    try { buf = trim(ctx, await ctx.decodeAudioData(await blob.arrayBuffer())); } catch { buf = null; }
    if (buf) await withStore('readwrite', (s) => s.put(blob, key(game, id)));
    return buf;
  })();
  return { level: () => lvl, done };
}

/** Cut the silence before and after, and bring the loudest point to full scale; null when nothing was said. */
export function trim(ctx: AudioContext, b: AudioBuffer): AudioBuffer | null {
  const d = b.getChannelData(0);
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (peak < 0.02) return null;
  const gate = peak * 0.08;
  let a = 0, z = d.length - 1;
  while (a < d.length && Math.abs(d[a]) < gate) a++;
  while (z > a && Math.abs(d[z]) < gate) z--;
  a = Math.max(0, a - Math.round(b.sampleRate * 0.02));
  z = Math.min(d.length - 1, z + Math.round(b.sampleRate * 0.15));
  const out = ctx.createBuffer(1, z - a + 1, b.sampleRate);
  const o = out.getChannelData(0), gain = 0.95 / peak;
  for (let i = a; i <= z; i++) o[i - a] = d[i] * gain;
  return out;
}
