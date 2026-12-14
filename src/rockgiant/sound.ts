/**
 * Rock Giant: sound effects, music tracks, and voice shout/boom pacing.
 * Extracted from rockgiant/view.ts so audio/music can evolve independently from Canvas rendering.
 */
import type { GameAudio, Song, Voice } from '../engine/audio.ts';
import type { ColossusId, ShoutId } from './lines.ts';
import type { Game, GameEvent } from './sim.ts';

/** Effects this game fetches from the shared library. */
export const SOUNDS = [
  'hit_wood-1', 'hit_wood-2', 'hit_wood-3', 'explosion-1', 'cannon_small-1', 'cannon_small-2', 'cannon_large-1', 'cannon_large-2', 'cannon_large-3',
  'musket-1', 'musket-2', 'musket-3', 'steel-1', 'steel-2', 'steel-3', 'groan-1', 'mast-1', 'coins-1', 'coins-2', 'fire-1',
  'drum-1', 'creak-1', 'creak-2', 'creak-3', 'bell-1', 'splash-1', 'splash-2', 'splash-3', 'chop-1', 'hammer-1', 'hammer-2',
];

export interface Tune { song: Song; beat: string; vol: number }

export const TOWN_SONG: Tune = {
  // a stomping Tudor march: a fife tune over a drum and a bass that walks
  song: {
    bpm: 112,
    tracks: [
      { kind: 'drums', vol: 0.42, steps: 'k . h . s . h . k k h . s . h h' },
      { kind: 'melody', wave: 'triangle', vol: 0.2, steps: 'D2 . . . D2 . A1 . D2 . . . A1 . . . F2 . . . F2 . C2 . F2 . . . C2 . . . F2 . . . C2 . . . D2 . . . A1 . . . C2 . . . A1 . . . D2 . . . D2 . . .' },
      { kind: 'melody', wave: 'square', vol: 0.045, steps: 'D5 - . E5 F5 - E5 . D5 - . C5 D5 - - . A4 - . C5 D5 - E5 . F5 - E5 . D5 - - . F5 - . G5 A5 - G5 . F5 - . E5 D5 - - . C5 - . D5 E5 - C5 . A4 - . C5 D5 - - -' },
      { kind: 'melody', wave: 'triangle', vol: 0.06, steps: 'F4 - - - - - - - A4 - - - - - - - C4 - - - - - - - E4 - - - - - - - A4 - - - - - - - G4 - - - - - - - E4 - - - - - - - F4 - - - - - - -' },
    ],
  },
  beat: 'D . . . . . . . d . . . . . . . D . . . . . . . d . . . D . d .',
  vol: 0.3,
};

export const COLOSSUS_SONG: Tune = {
  // clockwork: a ticking hat, a grinding bass, the old riff, and a high bell that counts the time
  song: {
    bpm: 138,
    tracks: [
      { kind: 'drums', vol: 0.5, steps: 'k . k h s . k h k . k h s h s s' },
      { kind: 'drums', vol: 0.25, steps: 'h h h h h h h h h h h h h h h h' },
      { kind: 'melody', wave: 'sawtooth', vol: 0.07, steps: 'A1 . A1 A1 . A1 . A1 A1 . A1 A1 . A1 C2 . F1 . F1 F1 . F1 . F1 E1 . E1 E1 . E1 G1 .' },
      { kind: 'melody', wave: 'sawtooth', vol: 0.06, steps: 'A2 . A2 . C3 . A2 . D#3 . D3 . C3 . G2 . A2 . A2 . C3 . A2 . F3 . E3 . D#3 . D3 .' },
      { kind: 'melody', wave: 'square', vol: 0.025, steps: 'A5 . . . . . . . E5 . . . . . . . A5 . . . . . . . G#5 . . . . . . .' },
    ],
  },
  beat: 'D . . . D . . . D . . . D . d d',
  vol: 0.32,
};

export const CASTLE_SONG: Tune = {
  // up the hill: a slower, braver tune in E minor, horns over a marching bass
  song: {
    bpm: 100,
    tracks: [
      { kind: 'drums', vol: 0.4, steps: 'k . . h s . . h k . k h s . h .' },
      { kind: 'melody', wave: 'triangle', vol: 0.2, steps: 'E2 . . . B1 . . . E2 . . . B1 . . . C2 . . . G1 . . . C2 . . . G1 . . . A1 . . . E2 . . . B1 . . . D2 . . . E2 . . . B1 . . . E2 . . . E2 . . .' },
      { kind: 'melody', wave: 'sawtooth', vol: 0.035, steps: 'E4 - - G4 B4 - - - A4 - G4 - F#4 - - - G4 - - A4 B4 - - - C5 - B4 - A4 - - - A4 - - B4 C5 - - - B4 - A4 - G4 - - - F#4 - - G4 A4 - - - G4 - F#4 - E4 - - -' },
      { kind: 'melody', wave: 'triangle', vol: 0.06, steps: 'B3 - - - - - - - B3 - - - - - - - G3 - - - - - - - G3 - - - - - - - E3 - - - - - - - F#3 - - - - - - - G3 - - - - - - - B3 - - - - - - -' },
    ],
  },
  beat: 'D . . . . . . . D . . . . . d .',
  vol: 0.3,
};

export const DRAGON_SONG: Tune = {
  // the dragon: a galloping bass, fast drums, a wild tune and a high shriek
  song: {
    bpm: 150,
    tracks: [
      { kind: 'drums', vol: 0.5, steps: 'k h k h s h k h k h k k s h s s' },
      { kind: 'melody', wave: 'sawtooth', vol: 0.07, steps: 'E1 . E1 E1 E1 . E1 E1 G1 . G1 G1 A1 . A1 A1 C2 . C2 C2 B1 . B1 B1 E1 . E1 E1 D#1 . D#1 D#1' },
      { kind: 'melody', wave: 'square', vol: 0.04, steps: 'E4 . G4 . B4 . E5 - D#5 . B4 . G4 . A4 . C5 . E5 . A5 - G5 . E5 . C5 . B4 - - .' },
      { kind: 'melody', wave: 'triangle', vol: 0.05, steps: 'E5 - - - - - - - G5 - - - - - - - A5 - - - - - - - B5 - - - D#5 - - -' },
    ],
  },
  beat: 'D . . D . . D . D . . D . . d d',
  vol: 0.32,
};

const WOOD = ['hit_wood-1', 'hit_wood-2', 'hit_wood-3'];
const CREAK = ['creak-1', 'creak-2', 'creak-3'];
const STEEL = ['steel-1', 'steel-2', 'steel-3'];
const SPLASH = ['splash-1', 'splash-2', 'splash-3'];
const BIG_GUN = ['cannon_large-1', 'cannon_large-2', 'cannon_large-3'];

export interface RockAudioController {
  shout(id: ShoutId, every?: number): void;
  boom(id: ColossusId, every?: number): void;
  sound(e: GameEvent): void;
  stopMusic(): void;
  keepMusic(g: Game): void;
  setClips(c: ReadonlyMap<string, AudioBuffer>): void;
}

export function createRockAudio(
  audio: GameAudio | null,
  voice: Voice | null,
  getClock: () => number,
): RockAudioController {
  const said = new Map<string, number>();
  let quietUntil = 0;
  let clips: ReadonlyMap<string, AudioBuffer> = new Map();
  let tune: Tune | null = null;
  let beatAt = 0;
  let beatStep = 0;
  let lastBeatFrame = 0;
  let drumBuf: AudioBuffer | null = null;

  function shout(id: ShoutId, every = 3) {
    const clock = getClock();
    if (!voice || clock < quietUntil || clock - (said.get(id) ?? -99) < every) return;
    said.set(id, clock);
    quietUntil = clock + 1.2;
    const clip = clips.get(id);
    if (clip && audio) {
      audio.playBuffer(clip, { dest: audio.voiceBus ?? undefined, gain: 1.15 });
      audio.duck(clip.duration + 0.2);
      quietUntil = clock + Math.max(1.2, clip.duration + 0.3);
      return;
    }
    voice.say(id, { skippable: true });
  }

  function boom(id: ColossusId, every = 0) {
    const clock = getClock();
    if (!audio || clock - (said.get(id) ?? -99) < every) return;
    said.set(id, clock);
    quietUntil = clock + 2.5;
    const clip = clips.get(id);
    if (clip) {
      audio.playBuffer(clip, { rate: 0.8, gain: 1.4 });
      quietUntil = clock + Math.max(2.5, clip.duration / 0.8 + 0.3);
    } else if (audio.has('v:' + id)) {
      audio.play('v:' + id, { rate: 0.8, gain: 1.4 });
    } else {
      voice?.say(id, { force: true });
    }
  }

  const take = (keys: string[], o: { gain?: number; rate?: number } = {}) => {
    const ready = keys.filter((k) => audio?.has(k));
    return ready.length > 0 && Boolean(audio?.playAny(ready, o));
  };

  function layer(parts: [string[], number, number, number][]) {
    for (const [keys, gain, rate, ms] of parts) {
      if (ms <= 0) take(keys, { gain, rate });
      else setTimeout(() => take(keys, { gain, rate }), ms);
    }
  }

  function thump(a: GameAudio, f = 48, dur = 0.8, vol = 0.6) {
    a.tone(f, dur, 'sine', vol, 0.5);
    a.noise(dur, vol * 0.7, 260);
  }

  function stopMusic() {
    audio?.music.stop();
    tune = null;
  }

  function drum(): AudioBuffer | null {
    if (drumBuf || !audio?.has('drum-1')) return drumBuf;
    const src = audio.play('drum-1', { gain: 0 });
    if (src) {
      try { src.stop(); } catch { /* already stopped */ }
      drumBuf = src.buffer;
    }
    return drumBuf;
  }

  function keepMusic(g: Game) {
    if (!audio || !audio.ctx) return;
    const c = audio.ctx;
    const want = g.phase === 'town' ? (g.level === 'castle' ? CASTLE_SONG : TOWN_SONG) : g.phase === 'boss' ? (g.dragon ? DRAGON_SONG : COLOSSUS_SONG) : null;
    const resync = tune && c.currentTime - lastBeatFrame > 0.5;
    lastBeatFrame = c.currentTime;
    if (want && (want !== tune || resync)) {
      audio.music.stop();
      tune = want;
      audio.music.play(want.song, want.vol);
      beatAt = c.currentTime + 0.1;
      beatStep = 0;
    }
    if (!want) {
      if (tune) stopMusic();
      return;
    }
    const buf = drum();
    const stepDur = 60 / want.song.bpm / 4;
    const steps = want.beat.split(' ');
    while (beatAt + beatStep * stepDur < c.currentTime + 0.15) {
      const t = beatAt + beatStep * stepDur;
      const hit = steps[beatStep % steps.length];
      beatStep++;
      if (!buf || hit === '.' || t < c.currentTime - 0.02 || !audio.musicBus) continue;
      const src = c.createBufferSource();
      const gn = c.createGain();
      src.buffer = buf;
      src.playbackRate.value = hit === 'D' ? 0.8 : 1;
      gn.gain.value = hit === 'D' ? 0.5 : 0.3;
      src.connect(gn).connect(audio.musicBus);
      src.start(t);
    }
  }

  function sound(e: GameEvent) {
    const a = audio;
    if (!a) return;
    const rate = 0.85 + Math.random() * 0.3;
    switch (e.type) {
      case 'punch': if (!take(WOOD, { gain: 0.8, rate: 0.7 })) a.noise(0.12, 0.35, 900); a.tone(90, 0.18, 'square', 0.2, 0.5); break;
      case 'whoosh': case 'swing': a.noise(0.15, 0.12, 2500); break;
      case 'crack': if (!take(WOOD, { gain: 0.5, rate })) a.noise(0.18, 0.3, 1500); if (Math.random() < 0.4) take(CREAK, { gain: 0.35, rate: 1.2 }); break;
      case 'collapse':
        if (!take(['mast-1', 'groan-1'], { gain: 0.8 })) a.noise(0.9, 0.6, 500);
        layer([[WOOD, 0.9, 0.6, 0], [['explosion-1'], 0.45, 0.55, 0], [CREAK, 0.6, 0.8, 70], [WOOD, 0.6, 0.5, 160], [['groan-1'], 0.45, 0.75, 220]]);
        thump(a, 50, 0.9, 0.55);
        break;
      case 'gateDown':
        layer([[BIG_GUN, 0.9, 0.6, 0], [['explosion-1'], 0.9, 0.42, 30], [['groan-1'], 0.8, 0.55, 120], [CREAK, 0.8, 0.6, 200], [['hammer-1', 'hammer-2'], 0.7, 0.5, 320], [WOOD, 0.8, 0.45, 420]]);
        thump(a, 34, 1.4, 0.75);
        break;
      case 'knock': a.tone(520, 0.2, 'triangle', 0.18, 1.8); break;
      case 'stomp': case 'bossLand': a.tone(45, 0.5, 'sine', 0.6, 0.6); a.noise(0.4, 0.4, 300); break;
      case 'pound': take(['drum-1'], { gain: 0.9, rate: 0.7 }); thump(a, 40, 0.7, 0.6); break;
      case 'jump': a.tone(120, 0.15, 'sine', 0.2, 1.5); break;
      case 'grab': a.tone(200, 0.1, 'square', 0.12, 0.8); break;
      case 'throw': a.noise(0.25, 0.2, 1800); break;
      case 'thud': a.tone(70, 0.15, 'sine', 0.3, 0.6); break;
      case 'break': if (!take(['hit_wood-1', 'hit_wood-3'], { gain: 0.9, rate: 1.2 })) a.noise(0.35, 0.4, 2200); break;
      case 'hayBurst': take(['chop-1'], { gain: 0.6, rate: 0.8 }); a.noise(0.5, 0.35, 3000); break;
      case 'bang': if (!take(['musket-1', 'musket-2', 'musket-3'], { gain: 0.45, rate })) a.noise(0.12, 0.25, 4000); break;
      case 'boom': if (!take(e.big === 2 ? ['cannon_large-1'] : ['cannon_small-1', 'cannon_small-2'], { gain: 0.5, rate })) { a.tone(60, 0.35, 'sine', 0.35, 0.5); a.noise(0.3, 0.3, 600); } break;
      case 'blast': if (!take(['explosion-1'], { gain: 0.45, rate: 1.2 })) a.noise(0.45, 0.45, 700); break;
      case 'ping': a.tone(1500, 0.08, 'square', 0.08, 0.6); break;
      case 'poke': a.tone(900, 0.06, 'square', 0.08); break;
      case 'hurt': a.tone(160, 0.25, 'sawtooth', 0.15, 0.5); break;
      case 'gem': if (!take(['coins-1'], { gain: 0.35, rate: 1.5 })) a.tone(880, 0.12, 'triangle', 0.25); a.tone(1320, 0.18, 'triangle', 0.22, 0, 0.07); break;
      case 'hide': a.tone(600, 0.4, 'sine', 0.2, 0.3); break;
      case 'unhide': a.tone(200, 0.3, 'sine', 0.2, 3); break;
      case 'noHide': a.tone(150, 0.12, 'square', 0.1); break;
      case 'bossHit': case 'clang': if (!take(STEEL, { gain: 0.6, rate: 0.7 })) { a.tone(320, 0.3, 'square', 0.18, 0.7); a.tone(640, 0.2, 'triangle', 0.12, 0.9); } if ((e.big || 0) >= 12) thump(a, 60, 0.4, 0.35); break;
      case 'shieldClang': case 'armour': if (!take(STEEL, { gain: 0.55, rate: e.type === 'armour' ? 0.85 : 1.15 })) a.tone(700, 0.15, 'square', 0.12, 0.8); a.tone(1900, 0.12, 'triangle', 0.06, 0.9); break;
      case 'plateOff': layer([[STEEL, 0.8, 0.55, 0], [['hammer-1', 'hammer-2'], 0.6, 0.8, 40]]); a.tone(260, 0.4, 'square', 0.1, 0.4); break;
      case 'scatter': take(STEEL, { gain: 0.6, rate: 0.9 }); layer([[STEEL, 0.4, 1.2, 90]]); break;
      case 'ram': layer([[['hammer-1', 'hammer-2'], 0.9, 0.6, 0], [WOOD, 0.8, 0.5, 30]]); thump(a, 55, 0.5, 0.45); break;
      case 'bellWarn': take(['bell-1'], { gain: 0.25, rate: 1.4 }); break;
      case 'alarm': for (let i = 0; i < 5; i++) layer([[['bell-1'], 0.55, 1, i * 420]]); break;
      case 'bellFall': layer([[['bell-1'], 0.7, 0.7, 250], [['bell-1'], 0.4, 0.5, 700]]); break;
      case 'splash': if (!take(SPLASH, { gain: 0.5, rate })) a.noise(0.4, 0.3, 1500); break;
      case 'bridgeDown': layer([[SPLASH, 0.8, 0.8, 0], [WOOD, 0.7, 0.5, 0], [SPLASH, 0.6, 1, 180], [['groan-1'], 0.4, 0.8, 120]]); thump(a, 45, 0.7, 0.5); break;
      case 'fountainDown': layer([[SPLASH, 0.8, 1.1, 0], [['coins-1', 'coins-2'], 0.5, 1, 150]]); break;
      case 'sails': take(CREAK, { gain: 0.5, rate: 1.1 + Math.min(0.4, (e.big || 0) / 20) }); a.noise(0.4, 0.15, 1200); break;
      case 'fling': a.noise(0.3, 0.2, 2000); break;
      case 'catapult': layer([[CREAK, 0.6, 0.9, 0], [WOOD, 0.6, 0.7, 120]]); break;
      case 'turn': layer([[CREAK, 0.7, 0.6, 0], [CREAK, 0.5, 0.8, 200]]); break;
      case 'pull': layer([[STEEL, 0.5, 0.55, 0], [CREAK, 0.7, 0.55, 60]]); thump(a, 50, 0.4, 0.3); break;
      case 'teach': a.jingle([[660, 0.07], [880, 0.12]], 'triangle', 0.12); break;
      case 'shopMove': a.tone(700, 0.06, 'triangle', 0.15); break;
      case 'bought': a.jingle([[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.25]], 'triangle', 0.25); take(['coins-1', 'coins-2'], { gain: 0.5 }); break;
      case 'bossIntro': a.tone(70, 1.4, 'sawtooth', 0.25, 0.7); take(['drum-1'], { gain: 0.9, rate: 0.6 }); break;
      case 'swipe': a.noise(0.3, 0.3, 1200); break;
      case 'stun': for (let i = 0; i < 3; i++) a.tone(1200 + i * 300, 0.1, 'triangle', 0.15, 0, i * 0.09); break;
      case 'angry': a.tone(90, 0.9, 'sawtooth', 0.3, 1.6); break;
      case 'pop': if (!take(['explosion-1', 'fire-1'], { gain: 0.5, rate })) a.noise(0.3, 0.4, 900); break;
      case 'bossDown':
        a.tone(200, 1.6, 'sawtooth', 0.3, 0.15); a.noise(1.5, 0.5, 400);
        layer([[['explosion-1'], 0.9, 0.6, 0], [STEEL, 0.8, 0.5, 80], [STEEL, 0.7, 0.7, 260], [['explosion-1'], 0.8, 0.45, 420], [['groan-1'], 0.8, 0.5, 300], [['bell-1'], 0.5, 0.45, 600], [BIG_GUN, 0.7, 0.5, 900]]);
        thump(a, 30, 1.8, 0.8);
        break;
      case 'dragonDown': layer([[['explosion-1'], 0.8, 0.6, 0], [['groan-1'], 0.7, 0.6, 200], [BIG_GUN, 0.6, 0.5, 500]]); thump(a, 32, 1.6, 0.7); break;
      case 'win': stopMusic(); a.jingle([[523, 0.16], [659, 0.16], [784, 0.16], [1047, 0.4]]); break;
      case 'lose': stopMusic(); a.jingle([[392, 0.22], [330, 0.22], [262, 0.5]]); break;
      case 'rockfall': a.noise(0.5, 0.15, 400); break;
    }
  }

  return {
    shout,
    boom,
    sound,
    stopMusic,
    keepMusic,
    setClips(c) { clips = c; },
  };
}
