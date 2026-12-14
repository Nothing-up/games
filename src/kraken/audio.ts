/**
 * Procedural Web Audio sound effects and adaptive music selector for Inky the Kraken.
 * Extracted from kraken/game.ts so audio synthesis stays cleanly decoupled from game rules.
 */
import { SOUND_LIBRARY, type Song } from '../engine/audio.ts';
import type { Services } from '../engine/types.ts';
import { CRAB as CRAB_SONG, CROWN as CROWN_SONG, DEEP, SHARK as SHARK_SONG, STORM as STORM_SONG } from './music.ts';
import { playMonsterRoar } from './roar.ts';
import { vpick, vrnd, type Mode, type Phase } from './constants.ts';

export interface KrakenAudio {
  playSea(): void;
  roarSound(): void;
  inkSound(): void;
  clackSound(): void;
  rumbleSound(): void;
  fanfare(): void;
  thunder(delay?: number): void;
  startRain(): void;
  stopRain(): void;
  whoosh(): void;
  growl(): void;
  boing(): void;
  splashSound(big?: boolean): void;
  squawk(): void;
  chime(): void;
  twinkle(): void;
  boop(): void;
  blip(): void;
  clang(): void;
  bonkSound(): void;
  ouch(): void;
  coinsSound(): void;
  keepMusic(phase: Phase, mode: Mode): void;
  stopMusic(): void;
  dispose(): void;
}

export function createKrakenAudio(svc: Services, getMyRoar: () => AudioBuffer | null): KrakenAudio {
  const audio = svc.audio;
  let sea: AudioBufferSourceNode | null = null;
  let rain: AudioBufferSourceNode | null = null;
  let song: Song | null = null;

  function playSea() {
    if (!sea && !svc.headless) sea = audio.play('sea-1', { gain: 0.22, rate: 0.85, loop: true });
  }
  if (audio.has('sea-1')) playSea();
  else audio.load('sea-1', `${SOUND_LIBRARY}sea-1.mp3`, playSea);

  function noiseSrc(ac: AudioContext, noise: AudioBuffer) {
    const s = ac.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    return s;
  }

  function roarSound() {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    const t = ac.currentTime, dur = 1.15;
    // a roar recorded on the title screen leads, and the made-up growl sits under it
    let peak = 0.9;
    const myRoar = getMyRoar();
    if (myRoar) { playMonsterRoar(ac, master, myRoar, 1.1); peak = 0.4; }
    const out = ac.createGain(); out.connect(master);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(peak, t + 0.09); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(260, t + dur); lp.connect(out);
    const shaper = ac.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 4); }
    shaper.curve = curve; shaper.connect(lp);
    const growlNode = ac.createGain(); growlNode.gain.value = 0.7; growlNode.connect(shaper);
    const lfo = ac.createOscillator(); lfo.frequency.value = 23; const lfoG = ac.createGain(); lfoG.gain.value = 0.35; lfo.connect(lfoG); lfoG.connect(growlNode.gain);
    for (const [f0, f1] of [[78, 44], [117, 58], [61, 39]]) {
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * vrnd(0.95, 1.05), t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      o.connect(growlNode); o.start(t); o.stop(t + dur);
    }
    const n = noiseSrc(ac, noise); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
    const ng = ac.createGain(); ng.gain.value = 0.5; n.connect(bp); bp.connect(ng); ng.connect(shaper); n.start(t); n.stop(t + dur);
    lfo.start(t); lfo.stop(t + dur);
  }

  function inkSound() {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    const t = ac.currentTime;
    const n = noiseSrc(ac, noise); const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.4);
    const g = ac.createGain(); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    n.connect(lp); lp.connect(g); g.connect(master); n.start(t); n.stop(t + 0.45);
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
    const og = ac.createGain(); og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.34);
  }

  function clackSound() {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    for (const dt of [0, 0.09]) {
      const t = ac.currentTime + dt;
      const n = noiseSrc(ac, noise); const hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2400; hp.Q.value = 2;
      const g = ac.createGain(); g.gain.setValueAtTime(0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      n.connect(hp); hp.connect(g); g.connect(master); n.start(t); n.stop(t + 0.06);
    }
  }

  function rumbleSound() {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    const t = ac.currentTime;
    const n = noiseSrc(ac, noise); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4, t + 1); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    n.connect(lp); lp.connect(g); g.connect(master); n.start(t); n.stop(t + 2.7);
  }

  function fanfare() {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master } = gr;
    const notes = [523, 659, 784, 1047, 784, 1047];
    const lens = [0.14, 0.14, 0.14, 0.3, 0.14, 0.7];
    let t = ac.currentTime + 0.05;
    notes.forEach((f, i) => {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + lens[i] + 0.15);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + lens[i] + 0.2);
      t += lens[i];
    });
  }

  function thunder(delay = 0) {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    const t = ac.currentTime + delay;
    const n = noiseSrc(ac, noise); const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1000, t); lp.frequency.exponentialRampToValueAtTime(110, t + 2.2);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.0, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    n.connect(lp); lp.connect(g); g.connect(master); n.start(t); n.stop(t + 2.5);
  }

  /** The storm's rain: a soft hiss under everything while the stormy sea is up. */
  function startRain() {
    if (rain || svc.headless) return;
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    const n = noiseSrc(ac, noise);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = ac.createGain(); g.gain.value = 0.05;
    n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(master); n.start();
    rain = n;
  }

  function stopRain() {
    try { rain?.stop(); } catch { /* already stopped */ }
    rain = null;
  }

  function whoosh() {
    const gr = audio.graph(); if (!gr) return;
    const { ctx: ac, master, noise } = gr;
    const t = ac.currentTime;
    const n = noiseSrc(ac, noise); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1600, t + 0.9);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    n.connect(bp); bp.connect(g); g.connect(master); n.start(t); n.stop(t + 1.2);
  }

  function growl() { audio.tone(82, 0.7, 'sawtooth', 0.12, 0.7); audio.tone(98, 0.6, 'sawtooth', 0.08, 0.6, 0.1); }
  function boing() { audio.tone(170, 0.45, 'sine', 0.32, 2.6); audio.tone(340, 0.3, 'triangle', 0.1, 1.8, 0.05); }
  function splashSound(big = false) { audio.play(vpick(['splash-1', 'splash-2', 'splash-3']), { gain: big ? 1.6 : 0.9, rate: big ? 0.62 : vrnd(0.9, 1.15) }); }
  function squawk() { audio.noise(0.14, 0.22, 3200); audio.tone(950, 0.22, 'square', 0.1, 0.5); audio.tone(800, 0.2, 'square', 0.08, 0.5, 0.16); }
  function chime() { audio.jingle([[1319, 0.08], [1760, 0.22]], 'sine', 0.18); }
  function twinkle() { audio.jingle([[2093, 0.05], [2637, 0.05], [3136, 0.12]], 'triangle', 0.08); }
  function boop() { audio.tone(330, 0.28, 'sine', 0.25, 2.2); }
  function blip() { audio.tone(1200, 0.08, 'square', 0.06, 0.7); audio.tone(900, 0.08, 'square', 0.06, 0.7, 0.07); }
  function clang() { if (!audio.playAny(['steel-1', 'steel-2'], { gain: 0.7, rate: 0.75 })) audio.tone(330, 0.5, 'triangle', 0.2, 0.9); }
  function bonkSound() { audio.tone(240, 0.16, 'square', 0.16, 0.5); audio.noise(0.07, 0.2, 2400); }
  function ouch() { audio.tone(560, 0.22, 'triangle', 0.18, 0.6); }
  function coinsSound() { if (!audio.playAny(['coins-1', 'coins-2'], { gain: 0.7, rate: vrnd(0.95, 1.1) })) audio.jingle([[988, 0.08], [1319, 0.16]], 'triangle', 0.2); }

  // the music follows the story: the deep sea under the ships, the crab's own tune, quiet for the crown, then happy
  function keepMusic(phase: Phase, mode: Mode) {
    if (svc.headless || !audio.ctx) return;
    const want = phase === 'title' || phase === 'crown' ? null : phase.startsWith('crab') ? CRAB_SONG : phase.startsWith('shark') ? SHARK_SONG
      : phase === 'done' ? CROWN_SONG : mode === 'storm' ? STORM_SONG : DEEP;
    if (want === song) return;
    song = want;
    if (want) audio.music.play(want, want === DEEP || want === STORM_SONG ? 0.2 : 0.24); else audio.music.stop();
  }

  function stopMusic() {
    audio.music.stop();
    song = null;
  }

  function dispose() {
    try { sea?.stop(); } catch { /* already stopped */ }
    sea = null;
    stopRain();
    stopMusic();
  }

  return {
    playSea, roarSound, inkSound, clackSound, rumbleSound, fanfare, thunder,
    startRain, stopRain, whoosh, growl, boing, splashSound, squawk, chime,
    twinkle, boop, blip, clang, bonkSound, ouch, coinsSound, keepMusic, stopMusic, dispose,
  };
}
