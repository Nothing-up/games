/**
 * Sound for every game (27 November 2026): one Web Audio graph with Drake's World's limiter on the end, the shared
 * sound library (licence-checked effects in public/drake/sounds, listed in its sources.json), quick synth tones and
 * noise, a small sequencer for music made in code, and a narrator that plays recorded lines and falls back to the
 * browser's own speech. It comes from three engines that grew separately (Drake's, the Kraken's, Rock Giant's).
 *
 * Headless (node tests, sandboxed frames without network) everything is a quiet no-op, so games never check.
 */
import { track } from './assets.ts';

/** The shared effects: cannon, musket, splash, wood, steel, explosion, fire, gulls, sea and the rest. */
export const SOUND_LIBRARY = '/drake/sounds/';
/** The limiter every game's sound ends in (Drake's World's settings), so a crowd of sounds stays under full scale. */
export const LIMITER = { threshold: -9, knee: 4, ratio: 20, attack: 0.002, release: 0.18 };

const hasWindow = typeof window !== 'undefined';

export interface PlayOpts { gain?: number; rate?: number; loop?: boolean; dest?: AudioNode }

/**
 * The mix (28 November 2026): three channels meet before the limiter. Effects (what games call `master`), music and
 * the narrator each have a level, and while the narrator speaks the music and the effects duck under her, so a child
 * who cannot read always hears what to do.
 */
export const MIX = { effects: 0.85, music: 0.6, voice: 1, duckMusic: 0.3, duckEffects: 0.65 };
/** Where the effects and music levels go while ducked (or not): pure, for the tests. */
export function duckLevels(ducked: boolean): { effects: number; music: number } {
  return ducked ? { effects: MIX.effects * MIX.duckEffects, music: MIX.music * MIX.duckMusic } : { effects: MIX.effects, music: MIX.music };
}

export class GameAudio {
  ctx: AudioContext | null = null;
  /** The effects channel: everything a game plays goes in here (the name is kept from before there were channels). */
  master: GainNode | null = null;
  /** The music channel and the narrator's channel; all three meet in the mix, then the limiter, then the speakers. */
  musicBus: GainNode | null = null;
  voiceBus: GainNode | null = null;
  private mix: GainNode | null = null;
  private duckUntil = 0;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;
  noiseBuf: AudioBuffer | null = null;
  muted = false;
  readonly headless: boolean;
  readonly music: Music;
  private raw = new Map<string, Promise<ArrayBuffer | null>>();
  private bufs = new Map<string, AudioBuffer>();
  private onDecoded = new Map<string, (() => void)[]>();
  /** Sounds that will never play: the file was missing, or would not decode. */
  private failed = new Set<string>();
  private out: GainNode | null = null;

  constructor(opts: { headless?: boolean } = {}) {
    this.headless = Boolean(opts.headless) || !hasWindow;
    this.music = new Music(this);
  }

  /** Browsers start sound only after a tap or a key: call this from one. */
  wake() {
    if (this.headless) return;
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = new AC();
    this.ctx = c;
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = LIMITER.threshold; lim.knee.value = LIMITER.knee; lim.ratio.value = LIMITER.ratio;
    lim.attack.value = LIMITER.attack; lim.release.value = LIMITER.release;
    this.mix = c.createGain();
    this.mix.gain.value = 0.8;
    this.mix.connect(lim).connect(this.out).connect(c.destination);
    const bus = (level: number) => { const b = c.createGain(); b.gain.value = level; b.connect(this.mix!); return b; };
    this.master = bus(MIX.effects);
    this.musicBus = bus(MIX.music);
    this.voiceBus = bus(MIX.voice);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const key of this.raw.keys()) this.decode(key);
  }

  /** Duck the music and the effects under the narrator for `seconds`, then ease them back. */
  duck(seconds: number) {
    const c = this.ctx;
    if (!c || !this.master || !this.musicBus) return;
    this.duckUntil = Math.max(this.duckUntil, c.currentTime + seconds);
    const down = duckLevels(true);
    this.master.gain.setTargetAtTime(down.effects, c.currentTime, 0.04);
    this.musicBus.gain.setTargetAtTime(down.music, c.currentTime, 0.06);
    if (this.duckTimer) clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => {
      if (!this.ctx || !this.master || !this.musicBus) return;
      const up = duckLevels(false);
      this.master.gain.setTargetAtTime(up.effects, this.ctx.currentTime, 0.25);
      this.musicBus.gain.setTargetAtTime(up.music, this.ctx.currentTime, 0.35);
    }, Math.max(0, (this.duckUntil - c.currentTime) * 1000));
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03);
    if (m && hasWindow) window.speechSynthesis?.cancel();
  }
  /** Quiet while the tab is hidden, and back after. */
  suspend() { void this.ctx?.suspend(); this.music.pause(); }
  resume() { void this.ctx?.resume(); this.music.unpause(); }
  /** Wire document `visibilitychange` to suspend/resume audio automatically. */
  autoVisibility() {
    if (typeof document === 'undefined' || this.headless) return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspend();
      else if (!this.muted) this.resume();
    });
  }
  close() { this.music.stop(); if (this.duckTimer) clearTimeout(this.duckTimer); void this.ctx?.close(); this.ctx = null; }

  /** Ingest pre-fetched ArrayBuffers (e.g. streamed over postMessage) into the same decode cache as `load()`. */
  ingestBuffers(pack: Record<string, ArrayBuffer>) {
    if (this.headless) return;
    for (const [key, buf] of Object.entries(pack)) {
      if (!buf || buf.byteLength <= 0) continue;
      this.raw.set(key, Promise.resolve(buf));
      if (this.ctx) this.decode(key);
    }
  }

  /** Speak plain text via browser speechSynthesis with automatic music/SFX ducking. */
  speakText(text: string, opts: { lang?: string; rate?: number } = {}) {
    if (this.headless || this.muted || !hasWindow || !('speechSynthesis' in window)) return;
    const clean = text.replace(/[“”"']/g, '').trim();
    if (!clean) return;
    const lang = opts.lang || 'en-AU';
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = lang;
      u.rate = opts.rate ?? 0.96;
      const voices = window.speechSynthesis.getVoices?.() || [];
      const prefix = lang.toLowerCase();
      const match =
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix.split('-')[0]));
      if (match) u.voice = match;
      this.duck(Math.max(1.8, Math.min(9, clean.length * 0.065)));
      window.speechSynthesis.speak(u);
    } catch {
      /* ignore speech errors */
    }
  }

  /** Fetch a sound now (it decodes once sound is woken). `then` runs when it is ready to play. */
  load(key: string, url: string, then?: () => void) {
    if (this.headless) return;
    if (then) this.onDecoded.set(key, [...(this.onDecoded.get(key) || []), then]);
    if (!this.raw.has(key)) {
      const p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      p.then((b) => { if (!b) this.failed.add(key); });
      this.raw.set(key, p);
      track(p);
      if (this.ctx) this.decode(key);
    }
  }
  /** Fetch effects from the shared library by name, e.g. ['splash-1', 'cannon_large-2']. */
  library(names: string[]) { for (const n of names) this.load(n, `${SOUND_LIBRARY}${n}.mp3`); }
  has(key: string) { return this.bufs.has(key); }
  /** Asked for and still on its way (fetching or decoding): worth waiting a moment for rather than doing without. */
  waiting(key: string) { return this.raw.has(key) && !this.bufs.has(key) && !this.failed.has(key); }
  duration(key: string) { return this.bufs.get(key)?.duration ?? 0; }
  private decode(key: string) {
    const c = this.ctx;
    const p = this.raw.get(key);
    if (!c || !p) return;
    void p.then((b) => {
      if (!b || !this.ctx) return;
      this.ctx.decodeAudioData(b.slice(0)).then((buf) => {
        this.bufs.set(key, buf);
        for (const f of this.onDecoded.get(key) || []) f();
        this.onDecoded.delete(key);
      }).catch(() => { this.failed.add(key); });
    });
  }

  play(key: string, o: PlayOpts = {}): AudioBufferSourceNode | null {
    const b = this.bufs.get(key);
    return b ? this.playBuffer(b, o) : null;
  }
  /** Play a buffer the game made itself (a roar recorded on the microphone, say). */
  playBuffer(b: AudioBuffer, o: PlayOpts = {}): AudioBufferSourceNode | null {
    if (!this.ctx || !this.master) return null;
    const s = this.ctx.createBufferSource();
    s.buffer = b; s.playbackRate.value = o.rate ?? 1; s.loop = Boolean(o.loop);
    const g = this.ctx.createGain(); g.gain.value = o.gain ?? 1;
    s.connect(g).connect(o.dest || this.master);
    s.start();
    return s;
  }
  /** One of several takes, so a sound repeated often does not repeat exactly. */
  playAny(keys: string[], o: PlayOpts = {}) { return this.play(keys[Math.floor(Math.random() * keys.length)], o); }

  tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.4, slide = 0, delay = 0) {
    const c = this.ctx; if (!c || !this.master) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur: number, vol = 0.4, lowpass = 800, delay = 0) {
    const c = this.ctx; if (!c || !this.master || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t); s.stop(t + dur + 0.02);
  }
  /** A short tune of [frequency, seconds] notes. */
  jingle(notes: [number, number][], type: OscillatorType = 'triangle', vol = 0.3) {
    let at = 0;
    for (const [f, d] of notes) { this.tone(f, d + 0.12, type, vol, 0, at); at += d; }
  }
  /** The raw graph, for a game's own synth sounds (a roar, say). Null until sound is woken. */
  graph(): { ctx: AudioContext; master: GainNode; noise: AudioBuffer } | null {
    return this.ctx && this.master && this.noiseBuf ? { ctx: this.ctx, master: this.master, noise: this.noiseBuf } : null;
  }
}

// ---- music made in code ----------------------------------------------------------------------------------------
/**
 * A song is a few tracks of steps (sixteenth notes). A melody step is a note name ('C4', 'F#3'), '.' for a rest or
 * '-' to hold. A drum track uses 'k' kick, 's' snare, 'h' hat and '.'.
 */
export interface Song {
  bpm: number;
  tracks: ({ kind: 'melody'; wave: OscillatorType; vol: number; steps: string } | { kind: 'drums'; vol: number; steps: string })[];
}
const NOTE: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4,
  'E#': 5, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8,
  A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11,
};
export function noteFreq(n: string): number {
  const m = /^([A-G][#b]?)(\d)$/.exec(n);
  if (!m) return 0;
  const semi = NOTE[m[1]];
  if (semi === undefined) return 0;
  return 440 * 2 ** ((semi + (Number(m[2]) + 1) * 12 - 69) / 12);
}

export class Music {
  private song: Song | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextAt = 0;
  private paused = false;
  private gain: GainNode | null = null;
  private audio: GameAudio;
  constructor(audio: GameAudio) { this.audio = audio; }

  play(song: Song, vol = 0.35) {
    if (this.song === song) return;
    this.stop();
    const g = this.audio.graph();
    if (!g) return;
    this.song = song;
    this.gain = g.ctx.createGain(); this.gain.gain.value = vol; this.gain.connect(this.audio.musicBus || g.master);
    this.step = 0; this.nextAt = g.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.song = null;
    const g = this.gain; this.gain = null;
    if (g && this.audio.ctx) { g.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.1); setTimeout(() => g.disconnect(), 600); }
  }
  pause() { this.paused = true; }
  unpause() { this.paused = false; if (this.audio.ctx) this.nextAt = this.audio.ctx.currentTime + 0.05; }

  private schedule() {
    const c = this.audio.ctx; const song = this.song;
    if (!c || !song || !this.gain || this.paused) return;
    const stepDur = 60 / song.bpm / 4;
    while (this.nextAt < c.currentTime + 0.12) {
      for (const tr of song.tracks) {
        const steps = tr.steps.replace(/\s+/g, ' ').trim().split(' ');
        const s = steps[this.step % steps.length];
        if (tr.kind === 'drums') this.drum(s, this.nextAt, tr.vol);
        else if (s !== '.' && s !== '-') {
          let len = 1;
          while (steps[(this.step + len) % steps.length] === '-' && len < steps.length) len++;
          this.note(noteFreq(s), this.nextAt, len * stepDur, tr.wave, tr.vol);
        }
      }
      this.nextAt += stepDur;
      this.step++;
    }
  }
  private note(f: number, t: number, dur: number, wave: OscillatorType, vol: number) {
    const c = this.audio.ctx!; if (!f) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = wave; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.95);
    o.connect(g).connect(this.gain!); o.start(t); o.stop(t + dur);
  }
  private drum(s: string, t: number, vol: number) {
    const c = this.audio.ctx!; const nb = this.audio.noiseBuf;
    if (s === 'k') {
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(this.gain!); o.start(t); o.stop(t + 0.25);
    } else if ((s === 's' || s === 'h') && nb) {
      const n = c.createBufferSource(); n.buffer = nb;
      const f = c.createBiquadFilter(); f.type = s === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = s === 'h' ? 7000 : 1800;
      const g = c.createGain(); const d = s === 'h' ? 0.05 : 0.14;
      g.gain.setValueAtTime(vol * (s === 'h' ? 0.35 : 0.8), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      n.connect(f).connect(g).connect(this.gain!); n.start(t); n.stop(t + d + 0.02);
    }
  }
}

// ---- the narrator --------------------------------------------------------------------------------------------------
/**
 * Speaks a game's lines one at a time: the recorded file `<base><id>.mp3` when there is one (made by
 * backend/scripts/game_voices.py), else the browser's speech. `skippable` lines (counting, say) are dropped when she
 * is busy; the rest wait their turn. `log` keeps every line asked for, so tests can check what was said.
 */
export class Voice {
  readonly log: string[] = [];
  private queue: string[] = [];
  private until = 0;
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  /** When the line at the front of the queue started waiting for its recording to arrive. */
  private waitSince = 0;

  private audio: GameAudio;
  private text: (id: string) => string;
  constructor(audio: GameAudio, text: (id: string) => string = () => '', base: string | null = null, ids: string[] = []) {
    this.audio = audio;
    this.text = text;
    if (base) for (const id of ids) audio.load('v:' + id, `${base}${id}.mp3`);
  }
  private now() { return this.audio.ctx ? this.audio.ctx.currentTime : hasWindow ? performance.now() / 1000 : 0; }
  busy() { return this.now() < this.until || this.queue.length > 0; }

  say(id: string, o: { force?: boolean; skippable?: boolean } = {}) {
    this.log.push(id);
    if (this.audio.headless) return;
    if (o.force) this.cancel();
    if (o.skippable && this.busy()) return;
    this.queue.push(id);
    this.pump();
  }
  cancel() {
    this.queue.length = 0;
    this.waitSince = 0;
    if (this.src) try { this.src.stop(); } catch { /* already stopped */ }
    this.until = 0;
    if (hasWindow) window.speechSynthesis?.cancel();
  }
  /** Call every frame: starts the next line when the last one is done. */
  pump() {
    if (this.audio.headless || this.now() < this.until || !this.queue.length) return;
    const g = this.audio.graph();
    // the recording is still arriving (a slow connection, or sound only just woken): wait for it a little rather than
    // speak in the browser's robot voice
    if (g && this.audio.waiting('v:' + this.queue[0])) {
      if (!this.waitSince) this.waitSince = this.now();
      if (this.now() - this.waitSince < 2.5) return;
    }
    this.waitSince = 0;
    const id = this.queue.shift()!;
    if (g && this.audio.has('v:' + id)) {
      if (!this.gain) { this.gain = g.ctx.createGain(); this.gain.gain.value = 1.15; this.gain.connect(this.audio.voiceBus || g.master); }
      this.src = this.audio.play('v:' + id, { dest: this.gain });
      this.until = this.now() + this.audio.duration('v:' + id) + 0.15;
      this.audio.duck(this.audio.duration('v:' + id) + 0.2);
      return;
    }
    const line = this.text(id);
    this.until = this.now() + line.length * 0.075 + 0.5;
    this.audio.duck(line.length * 0.075 + 0.6);
    if (line && !this.audio.muted && hasWindow && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(line); u.rate = 0.9; u.pitch = 1.05;
      window.speechSynthesis.speak(u);
    }
  }
}
