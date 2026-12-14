/**
 * Drake's World: sound, with Web Audio. The frame has no network, so recordings arrive from the host page by
 * postMessage after the game is up (look-and-feel plan, phase 3); until they do, and for any sound with no
 * recording, the sounds made in code below play as before.
 *
 * - Three volumes (music, effects, voices) into one master, through a limiter, so forty guns at once do not
 *   distort. At most six cannon sound at a time.
 * - A recording plays a random take, pitched up or down a little, louder near the middle of the view and when
 *   zoomed in, panned by its place on screen, and dulled at the edges.
 * - A bed under it all: the sea, the wind by its strength, gulls near land, creaks while ships are under way, and
 *   fire while a ship burns in view.
 * - Spoken lines (view/voices.ts) play on the voice volume; the music dips under them.
 *
 * Every sound stops while the page is hidden.
 */
import { startMusic } from './music.ts';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let buses: { music: GainNode; duck: GainNode; sfx: GainNode; voice: GainNode; bed: GainNode } | null = null;
let analyser: AnalyserNode | null = null;
let muted = false;
let lastPlayed: Record<string, number> = {};
const vol = { music: 0.8, sfx: 0.9, voice: 1 };

/**
 * The output stage: a limiter (hard knee, fast attack), then a soft clipper for the first milliseconds of a shot
 * that get past the limiter before it acts. The clipper is near linear below -6 dB and never passes CEILING, so
 * forty guns at once stay under full scale (frontend/scripts/drake-limiter-check.ts measures it).
 */
// one limiter for every game: the shared engine's (engine/audio.ts), which began as this one
export { LIMITER } from '../../engine/audio.ts';
import { LIMITER } from '../../engine/audio.ts';
export const CEILING = 0.95;
export function limiter(c: BaseAudioContext): AudioNode[] {
  const lim = c.createDynamicsCompressor();
  lim.threshold.value = LIMITER.threshold; lim.knee.value = LIMITER.knee; lim.ratio.value = LIMITER.ratio;
  lim.attack.value = LIMITER.attack; lim.release.value = LIMITER.release;
  const clip = c.createWaveShaper();
  clip.curve = clipCurve();
  clip.oversample = '2x';
  lim.connect(clip);
  return [lim, clip];
}
/** y = CEILING * tanh(x / CEILING), sampled over -2..2 (the shaper holds the ends beyond that). */
export function clipCurve(n = 2049): Float32Array<ArrayBuffer> {
  const k = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 4 - 2; k[i] = CEILING * Math.tanh(x / CEILING); }
  return k;
}

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    const [lim, clip] = limiter(ctx);
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(lim); clip.connect(analyser); analyser.connect(ctx.destination);
    const g = (v: number, to: AudioNode) => { const n = ctx!.createGain(); n.gain.value = v; n.connect(to); return n; };
    const duck = g(1, master);
    buses = { duck, music: g(vol.music, duck), sfx: g(vol.sfx, master), voice: g(vol.voice, master), bed: master };
    buses.bed = g(1, buses.sfx);
    decodePending();
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  return ctx;
}

/** The audio context and the music's volume, for the music; null while muted or before the first click. */
export function out(): { ctx: AudioContext; master: GainNode } | null {
  const c = ac();
  return c && buses ? { ctx: c, master: buses.music } : null;
}

// a hidden tab (another tab in front, the pane closed) goes quiet, and picks up again when shown
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (!muted) ctx.resume().catch(() => {});
  });
}

// ---- volumes ---------------------------------------------------------------------------------------------------
export function volumes() { return { ...vol }; }
export function setVolumes(v: Partial<typeof vol>) {
  for (const k of ['music', 'sfx', 'voice'] as const) if (typeof v[k] === 'number' && Number.isFinite(v[k])) vol[k] = Math.max(0, Math.min(1, v[k]!));
  if (buses) { buses.music.gain.value = vol.music; buses.sfx.gain.value = vol.sfx; buses.voice.gain.value = vol.voice; }
}
/** The loudest sample of the last few milliseconds at the output, in dB (0 is full scale). For the F8 readout. */
export function peakDb(): number {
  if (!analyser) return -Infinity;
  const d = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(d);
  let m = 0;
  for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  return m > 0 ? 20 * Math.log10(m) : -Infinity;
}

// ---- recordings ------------------------------------------------------------------------------------------------
/** Recordings by name: several takes each. Voices are named `v-<line id>`. */
const bank: Record<string, AudioBuffer[]> = {};
const pending: Record<string, ArrayBuffer[]> = {};

/** Recordings from the host page, as encoded files. Decoded once a context exists (after the first click). */
export function addRecordings(files: Record<string, ArrayBuffer[]>) {
  for (const [k, list] of Object.entries(files)) if (Array.isArray(list) && list.length) pending[k] = list;
  if (ctx) decodePending();
}
function decodePending() {
  const c = ctx;
  if (!c) return;
  for (const [k, list] of Object.entries(pending)) {
    delete pending[k];
    void Promise.all(list.map((b) => c.decodeAudioData(b.slice(0)).catch(() => null))).then((bufs) => {
      const ok = bufs.filter((b): b is AudioBuffer => Boolean(b));
      if (ok.length) bank[k] = ok;
    });
  }
}
export function hasRecording(name: string) { return Boolean(bank[name]?.length); }
export function recordingCount() { return Object.keys(bank).length; }

/** Where a sound is: -1 left to 1 right, and 0 far to 1 in the middle of the view; zoom 1 is the usual. */
export interface Place { pan: number; near: number; zoom: number; edge: boolean }

const active: Record<string, number> = {};
const LIMIT: Record<string, number> = { cannon: 6, cannon_large: 6, cannon_small: 6, splash: 6, hit_wood: 5 };
const group = (k: string) => (k.startsWith('cannon') ? 'cannon' : k);

function playBuffer(key: string, opts: { gain?: number; rate?: number; place?: Place; bus?: 'sfx' | 'voice' | 'bed'; loop?: boolean } = {}): AudioBufferSourceNode | null {
  const c = ac();
  const takes = bank[key];
  if (!c || !buses || !takes?.length) return null;
  const g0 = group(key);
  if ((active[g0] || 0) >= (LIMIT[g0] ?? 12)) return null;
  const src = c.createBufferSource();
  src.buffer = takes[Math.floor(Math.random() * takes.length)];
  src.loop = Boolean(opts.loop);
  src.playbackRate.value = opts.rate ?? 1 + (Math.random() * 2 - 1) * 0.06;
  let node: AudioNode = src;
  const p = opts.place;
  if (p) {
    if (p.edge) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; node.connect(lp); node = lp; }
    if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = Math.max(-0.85, Math.min(0.85, p.pan)); node.connect(pn); node = pn; }
  }
  const g = c.createGain();
  const placed = p ? (0.35 + 0.65 * p.near) * (0.8 + 0.2 * Math.min(1.5, p.zoom)) : 1;
  g.gain.value = (opts.gain ?? 1) * placed;
  node.connect(g); g.connect(buses[opts.bus || 'sfx']);
  active[g0] = (active[g0] || 0) + 1;
  src.onended = () => { active[g0] = Math.max(0, (active[g0] || 1) - 1); };
  src.start();
  return src;
}

// ---- sounds made in code (the fallback, and the panel's own cues) -----------------------------------------------
function tone(freq: number, dur: number, type: OscillatorType = 'triangle', v = 0.06, slide = 0, delay = 0) {
  const c = ac();
  if (!c || !buses) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(buses.sfx);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur: number, v = 0.08, freq = 800, q = 0.7, delay = 0) {
  const c = ac();
  if (!c || !buses) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(buses.sfx);
  src.start(t);
}

function bell(f = 880, v = 0.05) { tone(f, 0.5, 'sine', v); tone(f * 2.76, 0.25, 'sine', v * 0.35); }
function whistle() { tone(1400, 0.09, 'sine', 0.04, 500); tone(1900, 0.16, 'sine', 0.035, -300, 0.09); }
function drum(n = 2) { for (let i = 0; i < n; i++) { tone(95, 0.16, 'sine', 0.12, -40, i * 0.13); noise(0.06, 0.05, 400, 0.7, i * 0.13); } }

/**
 * The coded sounds. Those marked "cue" stay coded on purpose: they are the game talking to the player (select,
 * order, objective, victory), short musical signals that a recording would only blur.
 */
const SOUNDS: Record<string, (size?: number) => void> = {
  select: () => tone(520, 0.06, 'sine', 0.045, 80), // cue
  order: () => { tone(440, 0.07, 'triangle', 0.045); tone(660, 0.08, 'triangle', 0.04, 0, 0.055); }, // cue
  ack_small: () => bell(1320, 0.035),
  ack_large: () => bell(660, 0.05),
  ack_worker: () => whistle(),
  ack_troop: () => drum(1),
  attack: () => drum(2),
  chop: () => tone(165 + Math.random() * 40, 0.045, 'square', 0.022, -45),
  chink: () => tone(1800 + Math.random() * 300, 0.06, 'sine', 0.025),
  deposit: () => { tone(620, 0.07, 'sine', 0.04); tone(880, 0.1, 'sine', 0.04, 0, 0.06); }, // cue
  build: () => noise(0.05, 0.03, 1800, 3),
  cannon: (size = 16) => { noise(0.35, 0.09 * Math.min(1.4, size / 16), 300 + 4000 / size, 0.8); tone(80 + 400 / size, 0.2, 'sawtooth', 0.04, -40); },
  musket: () => noise(0.12, 0.05, 2400, 1.2),
  clash: () => { tone(2200, 0.05, 'square', 0.015); noise(0.05, 0.03, 3000, 2); },
  boom: () => { noise(0.7, 0.14, 180, 0.6); tone(60, 0.5, 'sine', 0.1, -25); },
  launch: () => { bell(880, 0.04); tone(330, 0.2, 'triangle', 0.03, 0, 0.1); },
  fanfare: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.05, 0, i * 0.11)), // cue
  spyglass: () => { tone(900, 0.25, 'sine', 0.03, 600); tone(1500, 0.3, 'sine', 0.02, -400, 0.15); }, // cue
  drum: () => drum(3),
  whistle: () => whistle(),
  board: () => tone(300, 0.1, 'triangle', 0.04, 120),
  land: () => { noise(0.3, 0.05, 600); drum(1); },
  warhorn: () => { tone(147, 0.9, 'sawtooth', 0.04, 10); tone(220, 0.9, 'sawtooth', 0.025, 5); },
  alarm: () => { for (let i = 0; i < 3; i++) bell(1046, 0.06); for (let i = 0; i < 3; i++) tone(1046, 0.12, 'square', 0.025, 0, i * 0.18); },
  objective: () => [659, 880].forEach((f, i) => tone(f, 0.28, 'sine', 0.05, 0, i * 0.12)), // cue
  fail: () => [330, 247].forEach((f, i) => tone(f, 0.35, 'triangle', 0.05, 0, i * 0.18)), // cue
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.07, 0, i * 0.12)), // cue
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'sine', 0.06, 0, i * 0.22)), // cue
  splash: () => noise(0.25, 0.04, 900, 0.6),
  hit_wood: () => { noise(0.08, 0.05, 1200, 1.5); tone(140, 0.08, 'square', 0.02, -40); },
  mast: () => { noise(0.4, 0.06, 700, 1); tone(90, 0.35, 'sawtooth', 0.03, -30); },
  groan: () => tone(70, 0.9, 'sawtooth', 0.025, -15),
};

/**
 * Which recording a sound name plays, by size where it matters. A name with no recording falls back to its coded
 * sound. Names not listed play a recording of the same name if there is one.
 */
function recordingFor(name: string, size?: number): string {
  switch (name) {
    case 'cannon': return (size ?? 16) >= 17 && bank.cannon_large ? 'cannon_large' : bank.cannon_small ? 'cannon_small' : 'cannon_large';
    case 'boom': return 'explosion';
    case 'chink': return 'coins';
    case 'build': return 'hammer';
    case 'clash': return 'steel';
    case 'ack_worker': return 'whistle';
    case 'alarm': return 'bell';
    // boats going alongside and ashore: a splash (no public-domain oars were found)
    case 'board': case 'land': return 'splash';
    case 'launch': return 'bell';
    default: return name;
  }
}

/** Loudness of each recording against the others, set by ear. */
const LEVEL: Record<string, number> = {
  cannon_large: 0.75, cannon_small: 0.6, explosion: 0.9, musket: 0.45, steel: 0.35, splash: 0.45, hit_wood: 0.5,
  chop: 0.3, coins: 0.35, hammer: 0.3, mast: 0.6, groan: 0.45, bell: 0.4, whistle: 0.35, drum: 0.5,
};

export function play(name: string, size?: number, place?: Place) {
  if (muted) return;
  const now = performance.now() / 1000;
  const gap = MIN_GAP[name] ?? 0.03;
  if (now - (lastPlayed[name] || 0) < gap) return;
  lastPlayed[name] = now;
  const rec = recordingFor(name, size);
  if (bank[rec] && playBuffer(rec, { gain: LEVEL[rec] ?? 0.5, place })) return;
  if (bank[rec]) return; // a recording exists but its group is at its limit: stay quiet rather than fall back
  SOUNDS[name]?.(size);
}

const MIN_GAP: Record<string, number> = { cannon: 0.04, boom: 0.08, chop: 0.05, chink: 0.05, build: 0.08, musket: 0.06, clash: 0.06, splash: 0.05, hit_wood: 0.05 };

// ---- voices ----------------------------------------------------------------------------------------------------
let speaking: AudioBufferSourceNode | null = null;
let speakingUntil = 0;

/**
 * Speak a line by its id (view/voices.ts) if it was recorded. Returns its length in seconds, or 0 when there is no
 * recording or another line is still being spoken and this one is only an answer (`interrupt` false).
 */
export function speak(id: string, interrupt = true): number {
  const key = 'v-' + id;
  const c = ac();
  if (!c || !buses || !bank[key]?.length) return 0;
  const now = c.currentTime;
  if (!interrupt && now < speakingUntil) return 0;
  if (speaking) { try { speaking.stop(); } catch { /* ended */ } }
  const src = playBuffer(key, { bus: 'voice', rate: 1, gain: 1 });
  if (!src || !src.buffer) return 0;
  const dur = src.buffer.duration;
  speaking = src;
  speakingUntil = now + dur;
  // the music dips under the voice and comes back after
  const d = buses.duck.gain;
  d.cancelScheduledValues(now);
  d.setTargetAtTime(0.35, now, 0.08);
  d.setTargetAtTime(1, now + dur, 0.3);
  return dur;
}

// ---- the bed: sea, wind, gulls, creaks, fire ----------------------------------------------------------------------
let bed: { sea: AudioBufferSourceNode | GainNode | null; wind: GainNode | null; fire: GainNode | null; seaCoded: boolean } = { sea: null, wind: null, fire: null, seaCoded: false };
let nextGull = 0, nextCreak = 0;

function loop(key: string, gain: number): GainNode | null {
  const c = ac();
  if (!c || !buses || !bank[key]?.length) return null;
  const g = c.createGain();
  g.gain.value = gain;
  g.connect(buses.bed);
  const src = c.createBufferSource();
  src.buffer = bank[key][0]; src.loop = true;
  src.connect(g); src.start(0, Math.random() * Math.max(0, src.buffer.duration - 1));
  return g;
}

/** The sea made in code: brown noise through a slow-swelling low-pass, very quiet. Used until a recording comes. */
function codedSea() {
  const c = ac();
  if (!c || !buses) return;
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const src = c.createBufferSource();
  src.buffer = buf; src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 420;
  const lfo = c.createOscillator(), lg = c.createGain();
  lfo.frequency.value = 0.09; lg.gain.value = 180;
  lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const g = c.createGain();
  g.gain.value = 0.05;
  src.connect(f); f.connect(g); g.connect(buses.bed);
  src.start();
  bed.sea = g; bed.seaCoded = true;
}

export function startSea() {
  if (!ac() || bed.sea) return;
  const rec = loop('sea', 0.35);
  if (rec) bed.sea = rec; else codedSea();
}

/**
 * What the view hears, a few times a second: the wind's strength (0 to 1), whether land is near the middle of the
 * view, how many ships are under way in view and how many burn. Swaps the coded sea for the recording once it is in.
 */
export function listen(ear: { wind: number; land: boolean; sailing: number; burning: number }) {
  const c = ctx;
  if (!c || muted || !buses) return;
  const now = c.currentTime;
  if (bed.seaCoded && bank.sea) { (bed.sea as GainNode).gain.setTargetAtTime(0, now, 0.5); bed.sea = null; bed.seaCoded = false; startSea(); }
  if (!bed.sea) startSea();
  if (!bed.wind && bank.wind) bed.wind = loop('wind', 0);
  if (bed.wind) bed.wind.gain.setTargetAtTime(0.05 + ear.wind * 0.3, now, 1.5);
  if (!bed.fire && bank.fire) bed.fire = loop('fire', 0);
  if (bed.fire) bed.fire.gain.setTargetAtTime(Math.min(0.4, ear.burning * 0.15), now, 0.6);
  if (ear.land && bank.gulls && now > nextGull) {
    nextGull = now + 7 + Math.random() * 10;
    playBuffer('gulls', { gain: 0.25, bus: 'bed', place: { pan: Math.random() * 1.2 - 0.6, near: 0.5, zoom: 1, edge: false } });
  }
  if (ear.sailing > 0 && bank.creak && now > nextCreak) {
    nextCreak = now + Math.max(2.5, 8 - ear.sailing) + Math.random() * 4;
    playBuffer('creak', { gain: 0.3, bus: 'bed', place: { pan: Math.random() * 1.2 - 0.6, near: 0.6, zoom: 1, edge: false } });
  }
}

// ---- switches ----------------------------------------------------------------------------------------------------
export function setMuted(m: boolean) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.9;
  if (!m) { ac(); startSea(); startMusic(); }
}
export function isMuted() { return muted; }
export function unlock() { if (!muted) { ac(); startSea(); startMusic(); } }
export function resetThrottle() { lastPlayed = {}; }
