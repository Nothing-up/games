import { Camera } from '../engine/camera.js';
import { Particles, bar, clockText, gear, lump, outlined, roundRect, stone } from '../engine/kit.js';
import { Squash, breathe, strike } from '../engine/tween.js';
import { ComicWords } from './words.js';
import { PAINTED, drawFit, drawWide, part, puppetReady, setPainted } from './puppets.js';
import { ARENA_L, ARENA_R, BOSS_H, GIANT_H, GROUND, VIEW_H, VIEW_W, newGame, } from './sim.js';
import { SKINS } from './skins.js';
import { MOVES, POWERS, PULLS, RUNS, SPEED_PAR, SWIPE_BACK, SWIPE_REACH, SWIPE_WINDUP, UPGRADES } from './sim.js';
import { DRAGON, fireSpan, isLow } from './dragon.js';
import { DAYS } from './days.js';
import { gameImage } from '../engine/assets.js';
const img = gameImage;
const ready = (im) => !!im && im.complete && im.naturalWidth > 0;
let plates = null;
/** The painted plates, fetched once for every view (the play and the title share them). */
export function art() { return (plates ??= { town: img('/art/rockgiant/town.webp'), boss: img('/art/rockgiant/boss.webp'), title: img('/art/rockgiant/title.webp') }); }
/** Effects this game fetches from the shared library. */
export const SOUNDS = [
    'hit_wood-1', 'hit_wood-2', 'hit_wood-3', 'explosion-1', 'cannon_small-1', 'cannon_small-2', 'cannon_large-1', 'cannon_large-2', 'cannon_large-3',
    'musket-1', 'musket-2', 'musket-3', 'steel-1', 'steel-2', 'steel-3', 'groan-1', 'mast-1', 'coins-1', 'coins-2', 'fire-1',
    'drum-1', 'creak-1', 'creak-2', 'creak-3', 'bell-1', 'splash-1', 'splash-2', 'splash-3', 'chop-1', 'hammer-1', 'hammer-2',
];
const TOWN_SONG = {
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
const COLOSSUS_SONG = {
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
const CASTLE_SONG = {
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
const DRAGON_SONG = {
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
/** Rainbow day's roofs (days.ts). */
const RAINBOW = ['#e2453a', '#f08a2a', '#f2c63a', '#5bb04a', '#3a8ae0', '#8a5ad6'];
/** The giant's face in the world (his head in drawGiant: about (12, -170) facing right, mirrored when he turns). */
export function faceOf(g) {
    const gi = g.giant, cx = gi.x + gi.face * 18;
    return { x0: cx - 52, y0: gi.y - 212, x1: cx + 52, y1: gi.y - 136 };
}
export function makeView(audio, voice = null) {
    // the camera (shake, zoom punches, slow motion, the boss's entrance) and the giant's squash, from engine/
    const cam = new Camera(VIEW_W, VIEW_H);
    const squash = new Squash();
    let grinAt = -9;
    let skin = SKINS[0];
    let keyStrip = true;
    const plate = art();
    // the town's voices: a shout now and then, never two on top of each other
    const said = new Map();
    let quietUntil = 0;
    // the children's own recordings of some lines (title.ts records them): played in place of the Kokoro voice
    let clips = new Map();
    let drawings = new Map();
    function shout(id, every = 3) {
        if (!voice || clock < quietUntil || clock - (said.get(id) ?? -99) < every)
            return;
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
    /** The Colossus speaks slowed right down, for a big iron voice, over everything else (a child's recording too). */
    function boom(id, every = 0) {
        if (!audio || clock - (said.get(id) ?? -99) < every)
            return;
        said.set(id, clock);
        quietUntil = clock + 2.5;
        const clip = clips.get(id);
        if (clip) {
            audio.playBuffer(clip, { rate: 0.8, gain: 1.4 });
            quietUntil = clock + Math.max(2.5, clip.duration / 0.8 + 0.3);
        }
        else if (audio.has('v:' + id))
            audio.play('v:' + id, { rate: 0.8, gain: 1.4 });
        else
            voice?.say(id, { force: true });
    }
    /** What the townsfolk shout when they are knocked flying: they know his name (name.ts). */
    const KNOCKED = ['run1', 'run2', 'run3', 'rumble1', 'rumble3', 'rumble1'];
    const parts = new Particles(GROUND + 10);
    // the comic words, capped, merged and kept off his face (words.ts)
    const words = new ComicWords();
    /** A comic word: big ones (40 and up) are the big moments, small ones (28 and under) the chatter, unless told. */
    function word(x, y, text, color = '#ffd04a', size = 34, prio, key) {
        words.add(x, y, text, color, size, prio ?? (size >= 40 ? 2 : size <= 28 ? 0 : 1), key ?? text);
    }
    let lastClock = -1;
    let g;
    let clock = 0;
    /** Stage 1's time and alarms, carried for the speed run's clock and the Never seen badge in stage 2. */
    let timeBase = 0, alarmsBefore = 0;
    let song = null;
    /** The houses drawn as the child's drawing this frame. */
    const drawnHouses = new Set();
    // ---- sound ---------------------------------------------------------------------------------------------------
    const take = (keys, o = {}) => {
        const ready = keys.filter((k) => audio?.has(k));
        return ready.length > 0 && Boolean(audio?.playAny(ready, o));
    };
    /** A heavy hit made of layers: [samples, gain, rate, delay in ms]. Delays are decoration (wall time), never rules. */
    function layer(parts) {
        for (const [keys, gain, rate, ms] of parts) {
            if (ms <= 0)
                take(keys, { gain, rate });
            else
                setTimeout(() => take(keys, { gain, rate }), ms);
        }
    }
    /** The low thump under a big fall: a falling sine and a dark rumble of noise. */
    function thump(a, f = 48, dur = 0.8, vol = 0.6) { a.tone(f, dur, 'sine', vol, 0.5); a.noise(dur, vol * 0.7, 260); }
    const WOOD = ['hit_wood-1', 'hit_wood-2', 'hit_wood-3'], CREAK = ['creak-1', 'creak-2', 'creak-3'], STEEL = ['steel-1', 'steel-2', 'steel-3'];
    const SPLASH = ['splash-1', 'splash-2', 'splash-3'], BIG_GUN = ['cannon_large-1', 'cannon_large-2', 'cannon_large-3'];
    function sound(e) {
        const a = audio;
        if (!a)
            return;
        const rate = 0.85 + Math.random() * 0.3;
        switch (e.type) {
            case 'punch':
                if (!take(WOOD, { gain: 0.8, rate: 0.7 }))
                    a.noise(0.12, 0.35, 900);
                a.tone(90, 0.18, 'square', 0.2, 0.5);
                break;
            case 'whoosh':
            case 'swing':
                a.noise(0.15, 0.12, 2500);
                break;
            case 'crack':
                if (!take(WOOD, { gain: 0.5, rate }))
                    a.noise(0.18, 0.3, 1500);
                if (Math.random() < 0.4)
                    take(CREAK, { gain: 0.35, rate: 1.2 });
                break;
            case 'collapse':
                // a house comes down: timber, a creak and a groan, a boom, and a low thump under it all
                if (!take(['mast-1', 'groan-1'], { gain: 0.8 }))
                    a.noise(0.9, 0.6, 500);
                layer([[WOOD, 0.9, 0.6, 0], [['explosion-1'], 0.45, 0.55, 0], [CREAK, 0.6, 0.8, 70], [WOOD, 0.6, 0.5, 160], [['groan-1'], 0.45, 0.75, 220]]);
                thump(a, 50, 0.9, 0.55);
                break;
            case 'gateDown':
                // the gate: bigger still
                layer([[BIG_GUN, 0.9, 0.6, 0], [['explosion-1'], 0.9, 0.42, 30], [['groan-1'], 0.8, 0.55, 120], [CREAK, 0.8, 0.6, 200], [['hammer-1', 'hammer-2'], 0.7, 0.5, 320], [WOOD, 0.8, 0.45, 420]]);
                thump(a, 34, 1.4, 0.75);
                break;
            case 'knock':
                a.tone(520, 0.2, 'triangle', 0.18, 1.8);
                break;
            case 'stomp':
            case 'bossLand':
                a.tone(45, 0.5, 'sine', 0.6, 0.6);
                a.noise(0.4, 0.4, 300);
                break;
            case 'pound':
                take(['drum-1'], { gain: 0.9, rate: 0.7 });
                thump(a, 40, 0.7, 0.6);
                break;
            case 'jump':
                a.tone(120, 0.15, 'sine', 0.2, 1.5);
                break;
            case 'grab':
                a.tone(200, 0.1, 'square', 0.12, 0.8);
                break;
            case 'throw':
                a.noise(0.25, 0.2, 1800);
                break;
            case 'thud':
                a.tone(70, 0.15, 'sine', 0.3, 0.6);
                break;
            case 'break':
                if (!take(['hit_wood-1', 'hit_wood-3'], { gain: 0.9, rate: 1.2 }))
                    a.noise(0.35, 0.4, 2200);
                break;
            case 'hayBurst':
                take(['chop-1'], { gain: 0.6, rate: 0.8 });
                a.noise(0.5, 0.35, 3000);
                break;
            case 'bang':
                if (!take(['musket-1', 'musket-2', 'musket-3'], { gain: 0.45, rate }))
                    a.noise(0.12, 0.25, 4000);
                break;
            case 'boom':
                if (!take(e.big === 2 ? ['cannon_large-1'] : ['cannon_small-1', 'cannon_small-2'], { gain: 0.5, rate })) {
                    a.tone(60, 0.35, 'sine', 0.35, 0.5);
                    a.noise(0.3, 0.3, 600);
                }
                break;
            case 'blast':
                if (!take(['explosion-1'], { gain: 0.45, rate: 1.2 }))
                    a.noise(0.45, 0.45, 700);
                break;
            case 'ping':
                a.tone(1500, 0.08, 'square', 0.08, 0.6);
                break;
            case 'poke':
                a.tone(900, 0.06, 'square', 0.08);
                break;
            case 'hurt':
                a.tone(160, 0.25, 'sawtooth', 0.15, 0.5);
                break;
            case 'gem':
                if (!take(['coins-1'], { gain: 0.35, rate: 1.5 }))
                    a.tone(880, 0.12, 'triangle', 0.25);
                a.tone(1320, 0.18, 'triangle', 0.22, 0, 0.07);
                break;
            case 'hide':
                a.tone(600, 0.4, 'sine', 0.2, 0.3);
                break;
            case 'unhide':
                a.tone(200, 0.3, 'sine', 0.2, 3);
                break;
            case 'noHide':
                a.tone(150, 0.12, 'square', 0.1);
                break;
            case 'bossHit':
            case 'clang':
                if (!take(STEEL, { gain: 0.6, rate: 0.7 })) {
                    a.tone(320, 0.3, 'square', 0.18, 0.7);
                    a.tone(640, 0.2, 'triangle', 0.12, 0.9);
                }
                if ((e.big || 0) >= 12)
                    thump(a, 60, 0.4, 0.35);
                break;
            case 'shieldClang':
            case 'armour':
                if (!take(STEEL, { gain: 0.55, rate: e.type === 'armour' ? 0.85 : 1.15 }))
                    a.tone(700, 0.15, 'square', 0.12, 0.8);
                a.tone(1900, 0.12, 'triangle', 0.06, 0.9);
                break;
            case 'plateOff':
                layer([[STEEL, 0.8, 0.55, 0], [['hammer-1', 'hammer-2'], 0.6, 0.8, 40]]);
                a.tone(260, 0.4, 'square', 0.1, 0.4);
                break;
            case 'scatter':
                take(STEEL, { gain: 0.6, rate: 0.9 });
                layer([[STEEL, 0.4, 1.2, 90]]);
                break;
            case 'ram':
                layer([[['hammer-1', 'hammer-2'], 0.9, 0.6, 0], [WOOD, 0.8, 0.5, 30]]);
                thump(a, 55, 0.5, 0.45);
                break;
            case 'bellWarn':
                take(['bell-1'], { gain: 0.25, rate: 1.4 });
                break;
            case 'alarm':
                for (let i = 0; i < 5; i++)
                    layer([[['bell-1'], 0.55, 1, i * 420]]);
                break;
            case 'bellFall':
                layer([[['bell-1'], 0.7, 0.7, 250], [['bell-1'], 0.4, 0.5, 700]]);
                break;
            case 'splash':
                if (!take(SPLASH, { gain: 0.5, rate }))
                    a.noise(0.4, 0.3, 1500);
                break;
            case 'bridgeDown':
                layer([[SPLASH, 0.8, 0.8, 0], [WOOD, 0.7, 0.5, 0], [SPLASH, 0.6, 1, 180], [['groan-1'], 0.4, 0.8, 120]]);
                thump(a, 45, 0.7, 0.5);
                break;
            case 'fountainDown':
                layer([[SPLASH, 0.8, 1.1, 0], [['coins-1', 'coins-2'], 0.5, 1, 150]]);
                break;
            case 'sails':
                take(CREAK, { gain: 0.5, rate: 1.1 + Math.min(0.4, (e.big || 0) / 20) });
                a.noise(0.4, 0.15, 1200);
                break;
            case 'fling':
                a.noise(0.3, 0.2, 2000);
                break;
            case 'catapult':
                layer([[CREAK, 0.6, 0.9, 0], [WOOD, 0.6, 0.7, 120]]);
                break;
            case 'turn':
                layer([[CREAK, 0.7, 0.6, 0], [CREAK, 0.5, 0.8, 200]]);
                break;
            case 'pull':
                layer([[STEEL, 0.5, 0.55, 0], [CREAK, 0.7, 0.55, 60]]);
                thump(a, 50, 0.4, 0.3);
                break;
            case 'teach':
                a.jingle([[660, 0.07], [880, 0.12]], 'triangle', 0.12);
                break;
            case 'shopMove':
                a.tone(700, 0.06, 'triangle', 0.15);
                break;
            case 'bought':
                a.jingle([[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.25]], 'triangle', 0.25);
                take(['coins-1', 'coins-2'], { gain: 0.5 });
                break;
            case 'bossIntro':
                a.tone(70, 1.4, 'sawtooth', 0.25, 0.7);
                take(['drum-1'], { gain: 0.9, rate: 0.6 });
                break;
            case 'swipe':
                a.noise(0.3, 0.3, 1200);
                break;
            case 'stun':
                for (let i = 0; i < 3; i++)
                    a.tone(1200 + i * 300, 0.1, 'triangle', 0.15, 0, i * 0.09);
                break;
            case 'angry':
                a.tone(90, 0.9, 'sawtooth', 0.3, 1.6);
                break;
            case 'pop':
                if (!take(['explosion-1', 'fire-1'], { gain: 0.5, rate }))
                    a.noise(0.3, 0.4, 900);
                break;
            case 'bossDown':
                // the Colossus falls apart: steel on steel, two booms, a groan, a cracked bell, the deepest thump
                a.tone(200, 1.6, 'sawtooth', 0.3, 0.15);
                a.noise(1.5, 0.5, 400);
                layer([[['explosion-1'], 0.9, 0.6, 0], [STEEL, 0.8, 0.5, 80], [STEEL, 0.7, 0.7, 260], [['explosion-1'], 0.8, 0.45, 420], [['groan-1'], 0.8, 0.5, 300], [['bell-1'], 0.5, 0.45, 600], [BIG_GUN, 0.7, 0.5, 900]]);
                thump(a, 30, 1.8, 0.8);
                break;
            case 'dragonDown':
                layer([[['explosion-1'], 0.8, 0.6, 0], [['groan-1'], 0.7, 0.6, 200], [BIG_GUN, 0.6, 0.5, 500]]);
                thump(a, 32, 1.6, 0.7);
                break;
            case 'win':
                stopMusic();
                a.jingle([[523, 0.16], [659, 0.16], [784, 0.16], [1047, 0.4]]);
                break;
            case 'lose':
                stopMusic();
                a.jingle([[392, 0.22], [330, 0.22], [262, 0.5]]);
                break;
            case 'rockfall':
                a.noise(0.5, 0.15, 400);
                break;
        }
    }
    // ---- music: the song for the moment, and the big drum on its beat --------------------------------------------
    let tune = null;
    let beatAt = 0, beatStep = 0, lastBeatFrame = 0;
    let drumBuf = null;
    function stopMusic() { audio?.music.stop(); song = null; tune = null; }
    /** The drum-1 sample as a buffer, to start at exact times (play() starts at once; its source keeps the buffer). */
    function drum() {
        if (drumBuf || !audio?.has('drum-1'))
            return drumBuf;
        const src = audio.play('drum-1', { gain: 0 });
        if (src) {
            try {
                src.stop();
            }
            catch { /* already stopped */ }
            drumBuf = src.buffer;
        }
        return drumBuf;
    }
    function keepMusic() {
        if (!audio || !audio.ctx)
            return;
        const c = audio.ctx;
        const want = g.phase === 'town' ? (g.level === 'castle' ? CASTLE_SONG : TOWN_SONG) : g.phase === 'boss' ? (g.dragon ? DRAGON_SONG : COLOSSUS_SONG) : null;
        // back from a hidden tab or a pause: start the song again so the drum and the tune share one beat
        const resync = tune && c.currentTime - lastBeatFrame > 0.5;
        lastBeatFrame = c.currentTime;
        if (want && (want !== tune || resync)) {
            audio.music.stop();
            tune = want;
            song = want.song;
            audio.music.play(want.song, want.vol);
            // the engine's music starts its first step 0.1 s from now: the drum keeps the same grid
            beatAt = c.currentTime + 0.1;
            beatStep = 0;
        }
        if (!want) {
            if (tune)
                stopMusic();
            return;
        }
        const buf = drum();
        const stepDur = 60 / want.song.bpm / 4, steps = want.beat.split(' ');
        while (beatAt + beatStep * stepDur < c.currentTime + 0.15) {
            const t = beatAt + beatStep * stepDur, hit = steps[beatStep % steps.length];
            beatStep++;
            if (!buf || hit === '.' || t < c.currentTime - 0.02 || !audio.musicBus)
                continue;
            const src = c.createBufferSource(), gn = c.createGain();
            src.buffer = buf;
            src.playbackRate.value = hit === 'D' ? 0.8 : 1;
            gn.gain.value = hit === 'D' ? 0.5 : 0.3;
            src.connect(gn).connect(audio.musicBus);
            src.start(t);
        }
    }
    // ---- effects from events -------------------------------------------------------------------------------------
    const BIG_WORDS = ['CRASH!', 'KABOOM!', 'SMASH!', 'CRUNCH!', 'BOOM!'];
    /** A building's colours, for its debris. */
    function palette(b) {
        if (b.kind === 'house' || b.kind === 'tall')
            return { wall: '#efe2c4', roof: '#b5452f' };
        if (b.kind === 'market')
            return { wall: '#9a6a3e', roof: '#c4403a' };
        if (b.kind === 'gate')
            return { wall: '#8f897e', roof: '#5a3a1e' };
        if (b.kind === 'tower')
            return { wall: '#9b958a', roof: '#4e5a6a' };
        return { wall: '#9b958a', roof: '#7f796f' };
    }
    function onEvent(e, game) {
        g = game;
        sound(e);
        switch (e.type) {
            case 'knock':
                shout(KNOCKED[Math.floor(Math.random() * KNOCKED.length)], 4);
                break;
            case 'boom':
                shout('fire', 6);
                break;
            case 'hide':
                if (g.foes.some((f) => Math.abs(f.x - g.giant.x) < 700))
                    shout('where', 8);
                break;
            case 'rockfall':
                shout('run4', 8);
                break;
            case 'crack':
                if (g.buildings.some((b) => b.kind === 'gate' && b.hp > 0 && b.hp < b.max && Math.abs(b.x - e.x) < 200))
                    shout('gate', 20);
                break;
            case 'collapse':
                if (g.buildings.some((b) => b.kind === 'gate' && b.hp === 0 && Math.abs(b.x - e.x) < 200))
                    shout(g.level === 'castle' ? 'drawbridgeDown' : 'gateDown', 99);
                break;
            // the new defences and toys (third pass): each line now and then, never over another
            case 'shieldClang':
                shout('shields', 14);
                break;
            case 'scatter':
                shout('scatter', 10);
                break;
            case 'bang':
                if (e.y < GROUND - 140)
                    shout('tower', 16);
                break;
            case 'bellWarn':
                shout('bell', 20);
                break;
            case 'alarm':
                shout('alarm', 30);
                break;
            case 'pull':
                if ((e.big || 0) < 3)
                    shout('drawbridge', 6);
                break;
            case 'sails':
                if ((e.big || 0) >= 4)
                    shout('windmill', 20);
                break;
            case 'bridgeDown':
                shout('bridge', 99);
                break;
            case 'fountainDown':
                shout('fountain', 99);
                break;
            case 'hayBurst':
                shout('hay', 99);
                break;
            case 'timber':
                shout('timber', 20);
                break;
            case 'catapult':
                shout('catapult', 18);
                break;
            case 'armour':
                boom('armour', 12);
                break;
            case 'plateOff':
                boom(e.big === 0 || (e.big || 0) % 2 ? 'plateOff' : 'plates', 7);
                break;
            case 'chestOpen':
                if (Math.random() < 0.5)
                    boom('clockOpen', 14);
                break;
            case 'bullseye':
                boom('bullseye', 12);
                break;
            case 'bossIntro':
                boom('bossIntro');
                break;
            case 'angry':
                boom('bossAngry');
                break;
            case 'bossHit':
                if (Math.random() < 0.35)
                    boom('bossHit', 8);
                break;
            case 'bossDown':
                boom('bossDown');
                break;
            case 'frantic':
                boom('bossFrantic');
                break;
            case 'grabSoldier':
                shout('putDown', 5);
                break;
            case 'scare':
                shout('hot', 6);
                break;
        }
        switch (e.type) {
            case 'combo': {
                const n = e.big ?? 2;
                word(e.x, e.y - 40, `COMBO x${n}!`, n >= 4 ? '#ff5ad6' : n >= 3 ? '#ffb347' : '#ffe08a', 34 + Math.min(4, n) * 6, 2, 'combo');
                audio?.jingle([[523 * 2 ** ((n - 2) / 12 * 2), 0.07], [659 * 2 ** ((n - 2) / 12 * 2), 0.07], [784 * 2 ** ((n - 2) / 12 * 2), 0.14]], 'square', 0.12);
                break;
            }
            case 'grabSoldier':
                word(e.x, e.y - 50, Math.random() < 0.5 ? 'HEY!' : 'EEK!', '#ffffff', 28, 0, 'hey');
                audio?.tone(700, 0.12, 'square', 0.08, 1.6);
                break;
            case 'fire':
                parts.burst(16, e.x, GROUND - 10, 'spark', '#ff7a2a', 260, 7, 0.7, 120);
                parts.burst(8, e.x, GROUND - 20, 'smoke', '#5a3a2a', 80, 20, 0.9);
                audio?.noise(0.5, 0.35, 900);
                break;
            case 'scare':
                word(e.x, e.y - 30, 'HOT!', '#ff9a3a', 28);
                break;
            case 'chestOpen':
                // the moment to strike: NOW! over its chest, and rings burst from the clock (drawOpenClock)
                openAt = clock;
                word(e.x, e.y - 130, 'NOW!', '#ffef6a', 72, 2, 'now');
                cam.zoomPunch(0.25, e.x - g.cam, e.y);
                audio?.jingle([[880, 0.06], [1175, 0.06], [1568, 0.14]], 'square', 0.1);
                break;
            case 'bullseye':
                word(e.x, e.y - 60, 'BULLSEYE! DOUBLE!', '#ffef6a', 52, 2, 'bullseye');
                parts.burst(26, e.x, e.y, 'spark', '#ffef6a', 520, 8, 0.7);
                audio?.tone(1568, 0.25, 'triangle', 0.18, 1.5);
                audio?.tone(2093, 0.3, 'square', 0.08, 0.5, 0.08);
                break;
            case 'frantic':
                word(e.x, e.y - 40, 'TICK TOCK!', '#ff5a3a', 46);
                break;
            case 'freeze':
                parts.burst(26, e.x, GROUND - 30, 'spark', '#bfeaff', 520, 7, 0.8, 80);
                if (e.big)
                    word(e.x, GROUND - 230, 'FREEZE!', '#bfeaff', 44);
                audio?.tone(1800, 0.4, 'sine', 0.12, 0.4);
                audio?.tone(2400, 0.3, 'triangle', 0.08, 0.5, 0.05);
                break;
            case 'skin': {
                const k = SKINS.find((x) => x.id === g.skin);
                if (k) {
                    parts.burst(22, g.giant.x, g.giant.y - GIANT_H / 2, 'spark', k.eye, 300, 7, 0.7);
                    word(g.giant.x, g.giant.y - GIANT_H - 70, `${k.name.toUpperCase()} GIANT!`, k.eye, 40);
                    word(g.giant.x, g.giant.y - GIANT_H - 30, POWERS[k.id], '#ffffff', 20);
                }
                audio?.jingle([[392, 0.08], [523, 0.08], [784, 0.16]], 'triangle', 0.2);
                break;
            }
        }
        switch (e.type) {
            case 'punch':
                parts.burst(8, e.x, e.y, 'dust', '#cbb89a', 220, 14, 0.5);
                break;
            case 'crack': {
                // roof tiles fly off a house, stones off a tower, splinters off the gate; dust puffs from the base
                const b = g.buildings.find((o) => Math.abs(o.x + o.w / 2 - e.x) < 4);
                const look = b ? palette(b) : { wall: '#a58e6c', roof: '#8d6b4a' };
                parts.burst(6, e.x, e.y, 'chunk', look.wall, 300, 9, 0.9, 150);
                if (b)
                    parts.burst(5, b.x + b.w * (0.2 + Math.random() * 0.6), GROUND - b.h + 10, 'chunk', look.roof, 360, 11, 1.1, 260);
                parts.burst(4, e.x, GROUND - 6, 'dust', '#c9b896', 140, 14, 0.7, 30);
                break;
            }
            case 'collapse': {
                grinAt = clock;
                cam.shake(0.35);
                cam.zoomPunch(0.35, e.x - g.cam, e.y);
                cam.rumble(0.5, 160);
                const b = g.buildings.find((o) => Math.abs(o.x + o.w / 2 - e.x) < 4);
                const look = b ? palette(b) : { wall: '#8d6b4a', roof: '#8d6b4a' };
                // a cloud of dust that rolls out along the street and hangs, then the debris
                parts.burst(30, e.x, GROUND - 30, 'dust', '#bfae90', 300, 30, 1.2, 60);
                for (let i = 0; i < 14; i++)
                    parts.puff(e.x + (Math.random() - 0.5) * (e.big ?? 120) * 1.4, GROUND - Math.random() * 60, i % 2 ? '#cdbd9e' : '#a89880', 26 + Math.random() * 20, 2.2 + Math.random() * 1.2);
                parts.burst(16, e.x, e.y, 'chunk', look.wall, 450, 12, 1.4, 250);
                parts.burst(10, e.x, e.y - 40, 'chunk', look.roof, 520, 13, 1.5, 300);
                word(e.x, e.y - 60, BIG_WORDS[Math.floor(Math.random() * BIG_WORDS.length)], '#ffd04a', 40, 2, 'crash');
                break;
            }
            case 'gateDown':
                cam.shake(0.8);
                cam.zoomPunch(0.6, e.x - g.cam, e.y);
                cam.rumble(1, 500);
                cam.slowMo(0.5, 0.6);
                parts.burst(40, e.x, GROUND - 40, 'dust', '#bfae90', 520, 36, 1.6, 80);
                parts.burst(26, e.x, e.y, 'chunk', '#5a3a1e', 600, 14, 1.6, 300);
                word(e.x, e.y - 120, 'THE GATE IS DOWN!', '#ffd04a', 52);
                break;
            case 'teach':
                parts.burst(10, g.giant.x, g.giant.y - GIANT_H - 20, 'spark', '#ffe08a', 160, 5, 0.5);
                break;
            case 'shieldClang':
                parts.burst(8, e.x, e.y, 'spark', '#fff2a8', 260, 5, 0.35);
                word(e.x, e.y - 30, 'CLANG!', '#d8dce4', 30, 1, 'shield');
                break;
            case 'armour':
                parts.burst(12, e.x, e.y, 'spark', '#fff2a8', 320, 5, 0.35);
                word(e.x, e.y - 40, 'CLANG! ARMOUR!', '#d8dce4', 34, 1, 'armour');
                cam.shake(0.15);
                break;
            case 'plateOff':
                parts.burst(14, e.x, e.y, 'chunk', '#6f7684', 520, 16, 1.4, 280);
                parts.burst(16, e.x, e.y, 'spark', '#ffb14a', 420, 6, 0.6);
                word(e.x, e.y - 90, e.big ? `PLATE OFF! ${e.big} left` : 'ARMOUR OFF!', '#ffb14a', 40);
                cam.zoomPunch(0.4, e.x - g.cam, e.y);
                break;
            case 'scatter':
                word(e.x, e.y - 70, 'SCATTER!', '#ffd04a', 44);
                parts.burst(18, e.x, e.y, 'spark', '#d8dce4', 380, 6, 0.6);
                cam.shake(0.3);
                break;
            case 'ram':
                parts.burst(16, e.x, e.y, 'chunk', '#6a4424', 420, 11, 1.1, 200);
                word(e.x, e.y - 50, 'WHAM!', '#ffd04a', 40);
                cam.shake(0.35);
                cam.rumble(0.5, 160);
                break;
            case 'bellWarn':
                word(e.x, e.y - 30, 'HE SEES YOU!', '#ff6a4a', 30);
                break;
            case 'alarm':
                word(e.x, e.y - 40, 'DING DONG!', '#ffd04a', 48);
                cam.shake(0.3);
                break;
            case 'bellFall':
                word(e.x, e.y - 30, e.big ? 'BONG!' : 'BONG! (too late to ring)', '#ffd04a', 36);
                break;
            case 'timber':
                word(e.x, e.y - 60, 'TIMBER!', '#ff9a3a', 44);
                cam.shake(0.4);
                break;
            case 'splash':
                parts.burst(14, e.x, GROUND + 10, 'spark', '#9fdcff', 300, 6, 0.8, 260);
                word(e.x, GROUND - 70, 'SPLASH!', '#bfeaff', 28);
                break;
            case 'bridgeDown':
                parts.burst(30, e.x, GROUND, 'chunk', '#8f897e', 500, 14, 1.5, 300);
                parts.burst(30, e.x, GROUND + 10, 'spark', '#9fdcff', 420, 7, 1, 320);
                cam.shake(0.5);
                cam.rumble(0.6, 250);
                break;
            case 'fountainDown':
                parts.burst(40, e.x, GROUND - 40, 'spark', '#9fdcff', 460, 7, 1.1, 420);
                word(e.x, GROUND - 160, 'WISHING GEMS!', '#8ff7ff', 38);
                break;
            case 'sails':
                if ((e.big || 0) >= 2)
                    word(e.x, e.y - 80, (e.big || 0) >= 6 ? 'WHIRRR!' : 'WHOOSH!', '#ffffff', 32);
                break;
            case 'fling':
                parts.burst(6, e.x, e.y, 'dust', '#e8e0c8', 200, 10, 0.5);
                break;
            case 'catapult':
                parts.burst(6, e.x, e.y, 'dust', '#cbb89a', 160, 12, 0.6);
                break;
            case 'turn':
                word(e.x, e.y - 40, 'TURNED ROUND!', '#ffd04a', 38);
                parts.burst(14, e.x, e.y, 'spark', '#ffe08a', 260, 6, 0.6);
                break;
            case 'pull':
                word(e.x, e.y - 30, 'PULL!', '#ffd04a', 44);
                parts.burst(10, e.x, e.y, 'spark', '#d8dce4', 260, 5, 0.5);
                cam.shake(0.3);
                break;
            case 'hayBurst':
                for (let i = 0; i < 26; i++)
                    parts.burst(1, e.x, e.y, 'chunk', i % 2 ? '#e8c35a' : '#c9a03a', 420, 8, 1.6, 260);
                parts.burst(10, e.x, e.y, 'dust', '#e8d8a0', 200, 22, 1.2, 40);
                break;
            case 'bought':
                parts.burst(30, e.x, e.y - 100, 'spark', '#8ff7ff', 360, 7, 0.9);
                break;
            case 'knock':
                parts.burst(5, e.x, e.y, 'spark', '#fff2a8', 200, 5, 0.3);
                word(e.x, e.y - 30, Math.random() < 0.5 ? 'WHEE!' : 'YIKES!', '#ffffff', 30, 0, 'knock');
                break;
            case 'stomp':
                parts.burst(18, e.x, GROUND, 'dust', '#c9b896', 320, 22, 0.8, 40);
                word(e.x, GROUND - 210, 'STOMP!');
                squash.hit(1);
                cam.shake(0.3);
                cam.rumble(0.4, 120);
                break;
            case 'jump':
            case 'dive':
                squash.stretch(e.type === 'dive' ? 1.2 : 0.8);
                break;
            case 'slam':
                parts.burst(14, e.x, e.y, 'dust', '#cbb89a', 320, 18, 0.6);
                word(e.x, e.y - 50, 'SLAM!', '#ffd04a', 40);
                cam.shake(0.35);
                cam.zoomPunch(0.4, e.x - g.cam, e.y);
                cam.rumble(0.5, 140);
                break;
            case 'charge':
                parts.burst(24, e.x, e.y, 'spark', '#ffe18a', 420, 8, 0.6);
                word(e.x, e.y - 60, 'KA-POW!', '#ffe18a', 46);
                cam.shake(0.5);
                cam.zoomPunch(0.7, e.x - g.cam, e.y);
                cam.rumble(0.8, 220);
                break;
            case 'charged':
                parts.burst(18, e.x, e.y + 60, 'spark', '#ffe18a', 160, 6, 0.6);
                break;
            case 'pound':
                parts.burst(36, e.x, GROUND, 'dust', '#c9b896', 520, 30, 1, 60);
                word(e.x, GROUND - 240, 'GROUND POUND!', '#ffd04a', 42);
                squash.hit(1.6);
                cam.shake(0.7);
                cam.zoomPunch(0.5, e.x - g.cam, GROUND);
                cam.rumble(1, 300);
                break;
            case 'domino':
                word(e.x, e.y - 80, 'DOMINO!', '#ff9a3a', 38);
                cam.shake(0.3);
                break;
            case 'bossLand':
                parts.burst(30, e.x, GROUND, 'dust', '#c9b896', 420, 28, 1, 40);
                break;
            case 'break':
                parts.burst(14, e.x, e.y, 'chunk', '#7a4e2a', 350, 9, 1, 200);
                break;
            case 'blast':
                parts.burst(14, e.x, e.y, 'smoke', '#55504a', 160, 26, 0.9);
                parts.burst(10, e.x, e.y, 'spark', '#ffb14a', 300, 6, 0.4);
                break;
            case 'boom':
                parts.burst(8, e.x, e.y, 'smoke', '#6d6a66', 90, 18, 0.8);
                break;
            case 'bang':
                parts.burst(4, e.x, e.y, 'smoke', '#d8d8d8', 60, 8, 0.5);
                break;
            case 'gem':
                parts.burst(10, e.x, e.y, 'spark', '#8ff7ff', 220, 6, 0.6);
                word(e.x, e.y - 30, '+6', '#8ff7ff', 30, 0);
                break;
            case 'hurt':
                parts.burst(6, g.giant.x, g.giant.y - GIANT_H / 2, 'chunk', '#8a8070', 260, 8, 0.7, 120);
                break;
            case 'bossHit':
            case 'clang':
                if ((e.big || 0) >= 8)
                    cam.zoomPunch(0.3, e.x - g.cam, e.y);
                parts.burst(12, e.x, e.y, 'spark', '#ffe18a', 380, 6, 0.5);
                if (e.big && e.big >= 10)
                    word(e.x, e.y - 80, 'CLANG!', '#ffe18a', 40, 2, 'bossClang');
                break;
            case 'hide':
            case 'unhide':
                parts.burst(16, g.giant.x, g.giant.y - GIANT_H / 2, 'spark', '#b8e8ff', 200, 6, 0.6);
                break;
            case 'stun':
                word(e.x, e.y - 30, 'DIZZY!', '#ffe18a', 34, 1);
                break;
            case 'pop':
                parts.burst(14, e.x, e.y, 'smoke', '#3d3a38', 200, 28, 1.1);
                parts.burst(12, e.x, e.y, 'spark', '#ff9a3a', 380, 7, 0.5);
                break;
            case 'bossDown':
                parts.burst(40, e.x, e.y, 'chunk', '#5d6069', 600, 14, 1.8, 250);
                cam.slowMo(0.3, 1.8);
                cam.zoomPunch(1, e.x - g.cam, e.y);
                cam.shake(0.9);
                cam.rumble(1, 700);
                break;
            case 'bossIntro':
                if (g.dragon)
                    cam.intro('THE DRAGON', 'Grab it when it swoops! Throw rocks up at it! Stay out of the fire!', 3.2);
                else
                    cam.intro('THE CLOCKWORK COLOSSUS', 'Punches clang off its armour: THROW rocks to knock the plates off!', 3.2);
                break;
            case 'fire':
                parts.burst(20, e.x, GROUND - 20, 'spark', '#ff9a3a', 260, 8, 0.8, 200);
                cam.shake(0.25);
                audio?.noise(1.4, 0.4, 900);
                break;
            case 'spit':
                audio?.noise(0.3, 0.25, 1600);
                break;
            case 'pullDown':
                parts.burst(40, e.x, GROUND, 'dust', '#c9b896', 520, 30, 1.2, 60);
                word(e.x, GROUND - 260, 'PULLED DOWN!', '#ffd04a', 46);
                cam.shake(0.8);
                cam.zoomPunch(0.7, e.x - g.cam, GROUND - 100);
                cam.rumble(1, 400);
                audio?.tone(50, 0.8, 'sine', 0.6, 0.5);
                break;
            case 'knockDown':
                parts.burst(30, e.x, GROUND, 'dust', '#c9b896', 420, 26, 1, 50);
                word(e.x, GROUND - 240, 'THUD!', '#ffd04a', 44);
                cam.shake(0.6);
                cam.rumble(0.8, 300);
                audio?.tone(55, 0.7, 'sine', 0.5, 0.5);
                break;
            case 'dragonHit':
                parts.burst(10, e.x, e.y, 'spark', '#ffb347', 320, 6, 0.5);
                if ((e.big || 0) >= 8)
                    cam.zoomPunch(0.3, e.x - g.cam, e.y);
                audio?.tone(260, 0.2, 'sawtooth', 0.15, 0.6);
                break;
            case 'dragonRoar':
            case 'dragonAngry':
                audio?.tone(90, 1.1, 'sawtooth', 0.28, 0.6);
                audio?.noise(0.9, 0.3, 700);
                cam.shake(0.3);
                break;
            case 'dragonRise':
                audio?.noise(0.6, 0.2, 500);
                break;
            case 'swoopHit':
                cam.shake(0.4);
                cam.rumble(0.5, 150);
                break;
            case 'dragonDown':
                parts.burst(40, e.x, e.y, 'chunk', '#8a2a1a', 600, 14, 1.8, 250);
                cam.slowMo(0.3, 1.8);
                cam.zoomPunch(1, e.x - g.cam, e.y);
                cam.shake(0.9);
                cam.rumble(1, 700);
                break;
            case 'bossLand':
                cam.shake(0.5);
                cam.rumble(0.6, 200);
                break;
            case 'poke':
                word(e.x, e.y - 20, 'poke!', '#ffffff', 26);
                break;
        }
    }
    // ---- drawing -----------------------------------------------------------------------------------------------------
    function draw(ctx, game, now, hud = true) {
        g = game;
        clock = now;
        skin = SKINS.find((k) => k.id === g.skin) ?? skin;
        const real = lastClock < 0 ? 0 : Math.min(0.1, Math.max(0, now - lastClock));
        lastClock = now;
        cam.update(real);
        squash.step(real);
        const dt = real * cam.timeScale;
        parts.update(dt);
        words.update(dt, g.phase === 'lost' ? null : faceOf(g));
        if (hud)
            keepMusic();
        // the shield wall sees him coming (a voice now and then; the lines are the town reacting, never an order to him)
        if (hud && voice && g.phase === 'town' && !g.giant.invisible && g.foes.some((f) => f.shield && f.state === 'march' && Math.abs(f.x - g.giant.x) < 560))
            shout('shields', 14);
        // the town sees him coming down the street, and says who it is
        if (hud && voice && g.phase === 'town' && g.t > 1.5 && !g.giant.invisible && g.foes.some((f) => f.state === 'march' && f.perch === undefined && Math.abs(f.x - g.giant.x) < 800))
            shout('rumble2', 45);
        // every other timber house is the child's own drawing, when there is one
        drawnHouses.clear();
        if (drawings.has('house')) {
            let n = 0;
            for (const bd of g.buildings)
                if (bd.kind === 'house' && n++ % 2 === 0)
                    drawnHouses.add(bd.id);
        }
        const b = g.boss;
        if (b && b.action !== 'enter' && Math.random() < (b.angry ? 0.6 : 0.3))
            parts.puff(b.x - b.face * 55, b.y - BOSS_H - 30, b.angry ? '#3a2e2a' : '#77726c');
        const sx = (Math.random() - 0.5) * g.shake, sy = (Math.random() - 0.5) * g.shake;
        ctx.save();
        ctx.translate(sx, sy);
        cam.apply(ctx);
        drawBackdrop(ctx);
        ctx.save();
        ctx.translate(-Math.round(g.cam), 0);
        drawGround(ctx);
        for (const p of g.pieces)
            if (p.kind === 'windmill' || p.kind === 'bridge')
                drawPiece(ctx, p);
        for (const bd of g.buildings)
            drawBuilding(ctx, bd);
        for (const p of g.pieces)
            if (p.kind === 'fountain' || p.kind === 'catapult')
                drawPiece(ctx, p);
        for (const fi of g.fires)
            drawFire(ctx, fi.x, fi.t);
        drawArenaWalls(ctx);
        for (const m of g.gems)
            drawGem(ctx, m.x, m.y, m.t);
        for (const t of g.things)
            if (t.state !== 'held')
                drawThing(ctx, t);
        for (const w of g.waves)
            drawWave(ctx, w.x, w.t);
        if (g.boss)
            drawBoss(ctx, g.boss);
        if (g.dragon)
            drawDragon(ctx, g.dragon);
        for (const f of g.foes)
            drawFoe(ctx, f);
        drawGiant(ctx);
        for (const s of g.shots)
            drawShot(ctx, s.kind, s.x, s.y, s.vx);
        parts.draw(ctx);
        words.draw(ctx);
        ctx.restore();
        ctx.restore();
        ctx.restore();
        if (hud)
            drawHud(ctx);
        if (hud)
            cam.drawOverlay(ctx);
    }
    function drawBackdrop(ctx) {
        const boss = g.phase === 'boss' || g.phase === 'won' || (g.phase === 'lost' && g.reachedBoss);
        const pic = boss ? plate.boss : plate.town;
        if (ready(pic)) {
            // the painted far landscape, its meadow line just above the street, sliding slowly as the giant walks
            const h = 860, w = (pic.naturalWidth / pic.naturalHeight) * h, y = GROUND - 0.84 * h;
            const travel = Math.max(0, w - VIEW_W), along = boss ? 0.5 : Math.min(1, Math.max(0, g.cam / ARENA_L));
            ctx.drawImage(pic, -travel * along, y, w, h);
            // a haze over it, so the far town sits behind the street's houses rather than beside them
            const haze = ctx.createLinearGradient(0, 0, 0, GROUND);
            haze.addColorStop(0, boss ? 'rgba(40,20,40,0.12)' : 'rgba(250,215,170,0.10)');
            haze.addColorStop(1, boss ? 'rgba(60,24,30,0.38)' : 'rgba(250,220,180,0.38)');
            ctx.fillStyle = haze;
            ctx.fillRect(0, 0, VIEW_W, GROUND);
            return;
        }
        const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
        if (boss) {
            sky.addColorStop(0, '#2a1838');
            sky.addColorStop(0.6, '#8a3a3a');
            sky.addColorStop(1, '#e0874a');
        }
        else {
            sky.addColorStop(0, '#4a6fb5');
            sky.addColorStop(0.55, '#e9a46b');
            sky.addColorStop(1, '#f7d38a');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
        ctx.fillStyle = boss ? 'rgba(255,120,80,.55)' : 'rgba(255,240,190,.8)';
        ctx.beginPath();
        ctx.arc(980 - g.cam * 0.03, 200, 70, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = boss ? '#4a2a3a' : '#8e88a8';
        hills(ctx, 0.15, 420, 90, 0.004, 1);
        ctx.fillStyle = boss ? '#3a2230' : '#6f7d8e';
        hills(ctx, 0.35, 470, 70, 0.007, 2);
        ctx.fillStyle = boss ? '#2a1824' : '#5c6876';
        const off = g.cam * 0.35;
        for (let i = -1; i < 12; i++) {
            const x = ((i * 160 - off) % (VIEW_W + 160) + VIEW_W + 160) % (VIEW_W + 160) - 80;
            const h = 30 + ((i * 37) % 4) * 12;
            ctx.fillRect(x, 470 - h, 44, h);
            ctx.beginPath();
            ctx.moveTo(x - 4, 470 - h);
            ctx.lineTo(x + 22, 470 - h - 22);
            ctx.lineTo(x + 48, 470 - h);
            ctx.fill();
        }
    }
    function hills(ctx, par, base, amp, freq, seed) {
        const off = g.cam * par;
        ctx.beginPath();
        ctx.moveTo(-20, VIEW_H);
        for (let x = -20; x <= VIEW_W + 20; x += 20) {
            const wx = x + off;
            ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * freq + seed)) - amp * 0.3 * Math.sin(wx * freq * 2.3 + seed * 3));
        }
        ctx.lineTo(VIEW_W + 20, VIEW_H);
        ctx.closePath();
        ctx.fill();
    }
    function drawGround(ctx) {
        const x0 = g.cam - 40, x1 = g.cam + VIEW_W + 40;
        ctx.fillStyle = '#6b5a45';
        ctx.fillRect(x0, GROUND, x1 - x0, VIEW_H - GROUND + 40);
        ctx.fillStyle = '#857058';
        ctx.fillRect(x0, GROUND, x1 - x0, 14);
        ctx.fillStyle = '#5a4a39';
        const startX = Math.floor(x0 / 46) * 46;
        for (let x = startX; x < x1; x += 46) {
            for (let row = 0; row < 4; row++) {
                const ox = row % 2 ? 23 : 0;
                roundRect(ctx, x + ox + 3, GROUND + 22 + row * 26, 38, 18, 6);
                ctx.fill();
            }
        }
    }
    /** A number from a seed, the same every frame: for where cracks and holes go. */
    const hash = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    function drawBuilding(ctx, b) {
        if (b.x > g.cam + VIEW_W + 260 || b.x + b.w < g.cam - 260)
            return;
        const shake = b.hitT > 0 ? (Math.random() - 0.5) * 8 : 0;
        const dmg = 1 - b.hp / b.max;
        if (b.downT >= 0) {
            const tall = b.kind === 'tall' || b.kind === 'tower' || b.kind === 'keep';
            if (tall && b.downT < 0.7) {
                // it topples across the street, away from the giant, pivoting on its foot
                const k = Math.min(1, b.downT / 0.7), dir = b.fell ?? 1, px = dir > 0 ? b.x + b.w : b.x;
                ctx.save();
                ctx.beginPath();
                ctx.rect(b.x - b.h - 60, -400, b.w + b.h * 2 + 120, GROUND + 400);
                ctx.clip();
                ctx.translate(px, GROUND);
                ctx.rotate(dir * (k * k) * 1.45);
                ctx.translate(-px, -GROUND - b.h * 0.15 * k);
                drawBuildingBody(ctx, b, 0, true);
                ctx.restore();
            }
            else if (!tall && b.downT < 0.5) {
                const sink = Math.min(1, b.downT / 0.5);
                ctx.save();
                ctx.beginPath();
                ctx.rect(b.x - 30, 0, b.w + 60, GROUND);
                ctx.clip();
                ctx.translate(0, b.h * sink);
                drawBuildingBody(ctx, b, 0, true);
                ctx.restore();
            }
            drawRubble(ctx, b);
            return;
        }
        // badly hit, it leans a little
        const lean = dmg >= 0.67 ? (hash(b.id) < 0.5 ? -1 : 1) * 0.035 : dmg >= 0.34 ? (hash(b.id) < 0.5 ? -1 : 1) * 0.012 : 0;
        ctx.save();
        if (lean) {
            ctx.translate(b.x + b.w / 2, GROUND);
            ctx.rotate(lean);
            ctx.translate(-b.x - b.w / 2, -GROUND);
        }
        drawBuildingBody(ctx, b, shake, false);
        ctx.restore();
    }
    /** What is left: a heap of stones and beams, the dust still settling over it for a few seconds. */
    function drawRubble(ctx, b) {
        const grow = Math.min(1, b.downT / 0.5);
        const look = palette(b), dir = b.fell ?? 1;
        const tall = b.kind === 'tall' || b.kind === 'tower' || b.kind === 'keep';
        // a tall one spreads its heap the way it fell
        const x0 = tall && dir > 0 ? b.x : tall ? b.x - b.h * 0.5 : b.x - 10;
        const span = (tall ? b.w + b.h * 0.5 : b.w + 20);
        const rh = Math.min(b.h * 0.3, 54) * grow;
        if (b.kind === 'gate' && g.level === 'castle') {
            // the drawbridge lies flat across the way
            ctx.fillStyle = '#6a4424';
            ctx.fillRect(b.x - 10, GROUND - 14, b.w + 120, 14);
            ctx.strokeStyle = '#3a2410';
            ctx.lineWidth = 3;
            for (let i = 0; i < 9; i++) {
                ctx.beginPath();
                ctx.moveTo(b.x - 10 + i * 30, GROUND - 14);
                ctx.lineTo(b.x - 10 + i * 30, GROUND);
                ctx.stroke();
            }
        }
        for (let i = 0; i < 7; i++) {
            const fx = x0 + span * (0.08 + i * 0.14), hh = rh * (0.6 + hash(b.id * 7 + i) * 0.7) + 6;
            stone(ctx, fx, GROUND - hh * 0.4, span * 0.2, hh, b.id + i, i % 3 === 0 ? look.roof : '#6e6256', i % 3 === 0 ? '#d07a60' : '#a39684');
        }
        // beams sticking out
        ctx.strokeStyle = '#3a2716';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0 + span * 0.2, GROUND - rh * 0.6);
        ctx.lineTo(x0 + span * 0.62, GROUND - rh * 1.25);
        ctx.moveTo(x0 + span * 0.55, GROUND - rh * 0.4);
        ctx.lineTo(x0 + span * 0.85, GROUND - rh * 0.95);
        ctx.stroke();
        ctx.lineCap = 'butt';
        // the dust settling
        if (b.downT < 3) {
            const a = Math.max(0, 1 - b.downT / 3);
            for (let i = 0; i < 6; i++) {
                const px = x0 + span * hash(b.id * 3 + i), rise = b.downT * (20 + 14 * i), r = 30 + b.downT * 26 + i * 6;
                ctx.fillStyle = `rgba(205,189,158,${0.32 * a})`;
                ctx.beginPath();
                ctx.arc(px + Math.sin(clock + i) * 8, GROUND - 30 - rise, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    function drawBuildingBody(ctx, b, shake, falling) {
        const x = b.x + shake, top = GROUND - b.h, w = b.w;
        const dmg = 1 - b.hp / b.max;
        if (b.kind === 'gate') {
            drawGate(ctx, b, x);
            return;
        }
        if (b.kind === 'market') {
            ctx.fillStyle = '#7a5230';
            ctx.fillRect(x + 8, top + 30, 8, b.h - 30);
            ctx.fillRect(x + w - 16, top + 30, 8, b.h - 30);
            ctx.fillStyle = '#9a6a3e';
            ctx.fillRect(x, GROUND - 40, w, 40);
            for (let i = 0; i < 6; i++) {
                ctx.fillStyle = i % 2 ? '#e8e0c8' : '#c4403a';
                ctx.fillRect(x - 6 + i * (w + 12) / 6, top, (w + 12) / 6, 34);
            }
            ctx.fillStyle = '#e8b04a';
            for (let i = 0; i < 5; i++) {
                ctx.beginPath();
                ctx.arc(x + 25 + i * 30, GROUND - 46, 9, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#7ab04a';
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.arc(x + 40 + i * 32, GROUND - 52, 8, 0, Math.PI * 2);
                ctx.fill();
            }
            cracks(ctx, b, x, top, w, dmg);
            return;
        }
        if (b.kind === 'wall' || b.kind === 'keep') {
            // the castle: grey stone, battlements, arrow slits; a keep flies a pennant
            ctx.fillStyle = b.kind === 'keep' ? '#8d887e' : '#9b958a';
            ctx.fillRect(x, top + 18, w, b.h - 18);
            ctx.fillStyle = '#7f796f';
            for (let yy = top + 30; yy < GROUND; yy += 24)
                for (let xx = ((yy / 24) % 2) * 16; xx < w - 10; xx += 32)
                    ctx.fillRect(x + xx, yy, 28, 3);
            ctx.fillStyle = b.kind === 'keep' ? '#8d887e' : '#9b958a';
            for (let i = 0; i < Math.floor(w / 26); i++)
                ctx.fillRect(x + i * 26 + 3, top, 16, 20);
            ctx.fillStyle = '#2b2620';
            for (let i = 1; i <= (b.kind === 'keep' ? 3 : 2); i++)
                roundRect(ctx, x + (w * i) / ((b.kind === 'keep' ? 3 : 2) + 1) - 5, top + 40 + (i % 2) * 30, 10, 30, 5), ctx.fill();
            if (b.kind === 'keep') {
                ctx.strokeStyle = '#3a2a1e';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(x + w / 2, top);
                ctx.lineTo(x + w / 2, top - 40);
                ctx.stroke();
                ctx.fillStyle = '#c4403a';
                ctx.beginPath();
                ctx.moveTo(x + w / 2, top - 40);
                ctx.lineTo(x + w / 2 + 30, top - 33 + Math.sin(clock * 5 + b.id) * 3);
                ctx.lineTo(x + w / 2, top - 26);
                ctx.fill();
            }
            cracks(ctx, b, x, top + 20, w, dmg);
            return;
        }
        if (b.kind === 'tower') {
            ctx.fillStyle = '#9b958a';
            ctx.fillRect(x, top + 60, w, b.h - 60);
            ctx.fillStyle = '#857f74';
            for (let yy = top + 70; yy < GROUND; yy += 22)
                for (let xx = ((yy / 22) % 2) * 15; xx < w; xx += 30)
                    ctx.fillRect(x + xx, yy, 26, 3);
            ctx.fillStyle = g.day === 'rainbow' ? RAINBOW[(b.id + 3) % RAINBOW.length] : '#4e5a6a';
            ctx.beginPath();
            ctx.moveTo(x - 10, top + 62);
            ctx.lineTo(x + w / 2, top - 10);
            ctx.lineTo(x + w + 10, top + 62);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#d9b44a';
            ctx.fillRect(x + w / 2 - 2, top - 34, 4, 26);
            ctx.fillRect(x + w / 2 - 10, top - 26, 20, 4);
            ctx.fillStyle = '#2b2620';
            roundRect(ctx, x + w / 2 - 14, top + 90, 28, 44, 14);
            ctx.fill();
            ctx.fillStyle = '#c9a03a';
            ctx.beginPath();
            ctx.arc(x + w / 2, top + 116, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#3b2c1e';
            roundRect(ctx, x + w / 2 - 18, GROUND - 56, 36, 56, 16);
            ctx.fill();
            if (b.bell)
                drawBell(ctx, b, x);
            cracks(ctx, b, x, top + 60, w, falling ? 1 : dmg);
            return;
        }
        const pic = drawnHouses.has(b.id) ? drawings.get('house') : undefined;
        if (pic) {
            // the child's drawing, standing on the street at the house's size (a little bigger, for the pride of it)
            const bw = w + 24, bh = b.h + 30, k = Math.min(bw / pic.width, bh / pic.height), dw = pic.width * k, dh = pic.height * k;
            ctx.drawImage(pic, x + w / 2 - dw / 2, GROUND - dh, dw, dh);
            cracks(ctx, b, x, GROUND - dh + 10, w, falling ? 1 : dmg);
            return;
        }
        const roofH = b.kind === 'tall' ? 48 : 40;
        const wallTop = top + roofH;
        ctx.fillStyle = '#efe2c4';
        ctx.fillRect(x, wallTop, w, GROUND - wallTop);
        ctx.strokeStyle = '#4a3020';
        ctx.lineWidth = 7;
        ctx.strokeRect(x + 3, wallTop + 3, w - 6, GROUND - wallTop - 6);
        const floors = b.kind === 'tall' ? 3 : 2;
        const fh = (GROUND - wallTop) / floors;
        ctx.lineWidth = 6;
        for (let f = 1; f < floors; f++) {
            ctx.beginPath();
            ctx.moveTo(x, wallTop + f * fh);
            ctx.lineTo(x + w, wallTop + f * fh);
            ctx.stroke();
        }
        for (let f = 0; f < floors; f++) {
            const y0 = wallTop + f * fh;
            ctx.beginPath();
            ctx.moveTo(x + w / 2, y0);
            ctx.lineTo(x + w / 2, y0 + fh);
            ctx.stroke();
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x + 4, y0 + fh);
            ctx.lineTo(x + w * 0.22, y0);
            ctx.moveTo(x + w - 4, y0 + fh);
            ctx.lineTo(x + w * 0.78, y0);
            ctx.stroke();
            ctx.lineWidth = 6;
            if (f < floors - 1 || b.kind === 'tall') {
                for (const wx of [w * 0.3, w * 0.7]) {
                    ctx.fillStyle = '#ffd77a';
                    ctx.fillRect(x + wx - 12, y0 + fh * 0.28, 24, fh * 0.42);
                    ctx.strokeStyle = '#4a3020';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x + wx - 12, y0 + fh * 0.28, 24, fh * 0.42);
                    ctx.beginPath();
                    ctx.moveTo(x + wx, y0 + fh * 0.28);
                    ctx.lineTo(x + wx, y0 + fh * 0.7);
                    ctx.stroke();
                    ctx.lineWidth = 6;
                }
            }
        }
        ctx.fillStyle = '#4a3020';
        roundRect(ctx, x + w / 2 - 13, GROUND - 40, 26, 40, 9);
        ctx.fill();
        ctx.fillStyle = g.day === 'rainbow' ? RAINBOW[b.id % RAINBOW.length] : '#b5452f';
        ctx.beginPath();
        ctx.moveTo(x - 14, wallTop + 4);
        ctx.lineTo(x + w / 2, top);
        ctx.lineTo(x + w + 14, wallTop + 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#7d2d1e';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#6b5a4a';
        ctx.fillRect(x + w * 0.68, top + 6, 14, 28);
        cracks(ctx, b, x, wallTop, w, falling ? 1 : dmg);
    }
    /**
     * Damage in stages, by the strength left: cracks first; then broken windows, holes in the roof and stones at its
     * foot; then a wall caved in, its beams showing.
     */
    function cracks(ctx, b, x, top, w, dmg) {
        if (dmg <= 0)
            return;
        const h = GROUND - top;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 20, top - 70, w + 40, h + 70);
        ctx.clip();
        // cracks, branching, more of them the harder it has been hit
        ctx.strokeStyle = 'rgba(40,25,15,.85)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        const n = Math.ceil(dmg * 6);
        for (let i = 0; i < n; i++) {
            const cx = x + w * (0.12 + hash(b.id * 7 + i) * 0.76);
            let cy = top + 8 + hash(b.id * 13 + i) * h * 0.4, px = cx;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            for (let k = 0; k < 4; k++) {
                px += (hash(b.id + i * 5 + k) - 0.5) * 26;
                cy += 14 + hash(i + k * 3) * 10;
                ctx.lineTo(px, cy);
                if (k === 1) {
                    ctx.moveTo(px, cy);
                    ctx.lineTo(px + 12, cy + 10);
                    ctx.moveTo(px, cy);
                }
            }
            ctx.stroke();
        }
        ctx.lineCap = 'butt';
        if (dmg >= 0.34) {
            // broken windows, holes in the roof, stones fallen at its foot
            ctx.fillStyle = '#2a1a10';
            if (b.kind === 'house' || b.kind === 'tall') {
                for (const wx of [0.3, 0.7]) {
                    ctx.beginPath();
                    ctx.moveTo(x + w * wx - 12, top + h * 0.2);
                    ctx.lineTo(x + w * wx + 6, top + h * 0.22);
                    ctx.lineTo(x + w * wx - 4, top + h * 0.34);
                    ctx.closePath();
                    ctx.fill();
                }
                for (let i = 0; i < 3; i++) {
                    const rx = x + w * (0.2 + hash(b.id + i * 11) * 0.6), ry = top - 8 - hash(b.id + i) * 22;
                    ctx.beginPath();
                    ctx.moveTo(rx - 10, ry + 8);
                    ctx.lineTo(rx, ry - 6);
                    ctx.lineTo(rx + 12, ry + 6);
                    ctx.lineTo(rx + 2, ry + 14);
                    ctx.closePath();
                    ctx.fill();
                }
            }
            else {
                for (let i = 0; i < 3; i++) {
                    const rx = x + w * (0.15 + hash(b.id + i * 9) * 0.7);
                    ctx.beginPath();
                    ctx.moveTo(rx - 9, top);
                    ctx.lineTo(rx + 9, top);
                    ctx.lineTo(rx + 2, top + 16);
                    ctx.closePath();
                    ctx.fill();
                }
            }
            for (let i = 0; i < 3; i++)
                stone(ctx, x + w * (0.15 + i * 0.32), GROUND - 8, 24, 16, b.id * 3 + i, '#6e6256', '#a39684');
        }
        if (dmg >= 0.67) {
            // a wall caved in: a dark jagged hole with broken beams across it
            const hx = x + w * (0.25 + hash(b.id * 5) * 0.4), hy = top + h * (0.35 + hash(b.id * 9) * 0.25), r = Math.min(w, h) * 0.26;
            ctx.fillStyle = '#1e140c';
            ctx.beginPath();
            for (let i = 0; i < 9; i++) {
                const a = (i / 9) * Math.PI * 2, rr = r * (0.7 + hash(b.id + i * 17) * 0.5);
                i ? ctx.lineTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr * 0.9) : ctx.moveTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr * 0.9);
            }
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#4a3020';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(hx - r, hy - r * 0.3);
            ctx.lineTo(hx + r * 0.8, hy + r * 0.4);
            ctx.moveTo(hx - r * 0.4, hy + r * 0.7);
            ctx.lineTo(hx + r * 0.5, hy - r * 0.6);
            ctx.stroke();
        }
        ctx.restore();
    }
    /** The market square's bell, up in the church tower: it swings when rung; the ringer reaches for the rope when he sees the giant. */
    function drawBell(ctx, b, x) {
        const top = GROUND - b.h, cx = x + b.w / 2, by = top + 112;
        const bell = b.bell;
        const swing = bell.rung ? Math.sin(clock * 6) * 0.5 : bell.seen > 0 ? Math.sin(clock * 14) * 0.15 : 0;
        ctx.fillStyle = '#1e1a16';
        roundRect(ctx, cx - 22, top + 84, 44, 58, 20);
        ctx.fill();
        ctx.save();
        ctx.translate(cx, by - 18);
        ctx.rotate(swing);
        ctx.fillStyle = '#d9b44a';
        ctx.beginPath();
        ctx.moveTo(-14, 26);
        ctx.quadraticCurveTo(-14, 0, 0, 0);
        ctx.quadraticCurveTo(14, 0, 14, 26);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a07a20';
        ctx.beginPath();
        ctx.arc(0, 28, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (!bell.rung && bell.seen > 0) {
            // the ringer has seen him: a warning, filling as he reaches the rope
            const k = Math.min(1, bell.seen / 0.7);
            outlined(ctx, '!', cx, top - 60, '900 52px system-ui, sans-serif', Math.floor(clock * 10) % 2 ? '#ff3a2a' : '#ffffff');
            ctx.fillStyle = 'rgba(0,0,0,.5)';
            ctx.fillRect(cx - 30, top - 34, 60, 8);
            ctx.fillStyle = '#ff6a4a';
            ctx.fillRect(cx - 30, top - 34, 60 * k, 8);
        }
        if (bell.rung)
            for (let i = 0; i < 3; i++) {
                ctx.strokeStyle = `rgba(255,224,138,${0.6 - i * 0.18})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(cx, by, 30 + i * 14 + (clock * 40) % 14, -0.9, 0.9);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(cx, by, 30 + i * 14 + (clock * 40) % 14, Math.PI - 0.9, Math.PI + 0.9);
                ctx.stroke();
            }
    }
    function drawGate(ctx, b, x) {
        const top = GROUND - b.h, w = b.w;
        const towerW = 56, castle = g.level === 'castle';
        // the gatehouse towers, shaded, with their battlements
        for (const tx of [x - towerW / 2, x + w - towerW / 2]) {
            const gr = ctx.createLinearGradient(tx, 0, tx + towerW, 0);
            gr.addColorStop(0, '#a19b8f');
            gr.addColorStop(1, '#7a746a');
            ctx.fillStyle = gr;
            ctx.fillRect(tx, top, towerW, b.h);
            ctx.fillStyle = '#8f897e';
            for (let i = 0; i < 3; i++)
                ctx.fillRect(tx + i * 21, top - 16, 14, 16);
            ctx.fillStyle = '#6f695f';
            for (let yy = top + 24; yy < GROUND; yy += 26)
                ctx.fillRect(tx, yy, towerW, 3);
        }
        ctx.fillStyle = '#a19b8f';
        ctx.fillRect(x, top + 50, w, b.h - 50);
        ctx.fillStyle = '#8f897e';
        for (let i = 0; i < 5; i++)
            ctx.fillRect(x + 8 + i * 28, top + 36, 16, 14);
        ctx.fillStyle = '#1e1a16';
        roundRect(ctx, x + 25, GROUND - 150, w - 50, 150, 40);
        ctx.fill();
        if (castle) {
            // the drawbridge, raised in front of the arch on its chains; each pull tips its top a little towards us
            const k = Math.min(1, g.pulls / PULLS) * 0.45, bw = w - 44, bh = 156 * (1 - k), top2 = GROUND - bh, sh = b.hitT > 0 ? (Math.random() - 0.5) * 5 : 0;
            ctx.fillStyle = '#7a4e2a';
            ctx.fillRect(x + 22 + sh, top2, bw, bh);
            ctx.strokeStyle = '#4a2f18';
            ctx.lineWidth = 4;
            for (let i = 1; i < 5; i++) {
                ctx.beginPath();
                ctx.moveTo(x + 22 + sh + (i * bw) / 5, top2);
                ctx.lineTo(x + 22 + sh + (i * bw) / 5, GROUND);
                ctx.stroke();
            }
            ctx.fillStyle = '#3d3d3d';
            ctx.fillRect(x + 22 + sh, top2 + 10, bw, 7);
            ctx.fillRect(x + 22 + sh, GROUND - 22, bw, 7);
            // the chains, from the towers to its top corners
            ctx.strokeStyle = '#5a5856';
            ctx.lineWidth = 4;
            ctx.setLineDash([7, 4]);
            ctx.beginPath();
            ctx.moveTo(x + 2, top + 40);
            ctx.lineTo(x + 26 + sh, top2 + 4);
            ctx.moveTo(x + w - 2, top + 40);
            ctx.lineTo(x + w - 26 + sh, top2 + 4);
            ctx.stroke();
            ctx.setLineDash([]);
        }
        else {
            // the iron-bound gate: oak planks and iron straps, rivets that shine
            ctx.fillStyle = '#5a3a1e';
            roundRect(ctx, x + 28, GROUND - 146, w - 56, 146, 38);
            ctx.fill();
            ctx.strokeStyle = '#3a2410';
            ctx.lineWidth = 3;
            for (let i = 1; i < 5; i++) {
                ctx.beginPath();
                ctx.moveTo(x + 28 + i * (w - 56) / 5, GROUND - 140);
                ctx.lineTo(x + 28 + i * (w - 56) / 5, GROUND);
                ctx.stroke();
            }
            ctx.fillStyle = '#3d3d40';
            for (let i = 0; i < 3; i++)
                ctx.fillRect(x + 28, GROUND - 120 + i * 42, w - 56, 9);
            ctx.fillStyle = '#9aa0a8';
            for (let i = 0; i < 3; i++)
                for (let k = 0; k < 5; k++) {
                    ctx.beginPath();
                    ctx.arc(x + 38 + k * (w - 76) / 4, GROUND - 116 + i * 42, 2.6, 0, Math.PI * 2);
                    ctx.fill();
                }
            // barred harder when the alarm rang: a great beam across it
            if (g.alarms > 0) {
                ctx.fillStyle = '#4a2f18';
                ctx.fillRect(x + 14, GROUND - 92, w - 28, 18);
                ctx.fillStyle = '#9aa0a8';
                ctx.fillRect(x + 20, GROUND - 90, 10, 14);
                ctx.fillRect(x + w - 30, GROUND - 90, 10, 14);
            }
        }
        for (const bx of [x - 12, x + w - 12]) {
            ctx.fillStyle = '#b83a32';
            ctx.beginPath();
            ctx.moveTo(bx, top + 30);
            ctx.lineTo(bx + 24, top + 30);
            ctx.lineTo(bx + 24, top + 100);
            ctx.lineTo(bx + 12, top + 88);
            ctx.lineTo(bx, top + 100);
            ctx.fill();
            ctx.fillStyle = '#f2c94a';
            ctx.beginPath();
            ctx.arc(bx + 12, top + 55, 6, 0, Math.PI * 2);
            ctx.fill();
        }
        cracks(ctx, b, x - 20, top + 20, w + 40, 1 - b.hp / b.max);
        if (g.giant.x > b.x - 700) {
            // how much is left, as a bar (the town's gate takes a lot)
            const bw = w + 60, bx = x - 30, by = top - 74;
            ctx.fillStyle = 'rgba(0,0,0,.6)';
            roundRect(ctx, bx, by, bw, 42, 10);
            ctx.fill();
            ctx.fillStyle = '#ffe9a8';
            ctx.font = '700 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(castle ? `Pull it down! (Grab) ${'●'.repeat(g.pulls)}${'○'.repeat(Math.max(0, PULLS - g.pulls))}` : g.alarms ? 'The gate (barred!)' : 'Smash the gate!', x + w / 2, by + 17);
            ctx.fillStyle = '#3a1a1a';
            roundRect(ctx, bx + 8, by + 25, bw - 16, 10, 4);
            ctx.fill();
            ctx.fillStyle = '#e8913a';
            roundRect(ctx, bx + 8, by + 25, (bw - 16) * Math.max(0, b.hp / b.max), 10, 4);
            ctx.fill();
        }
    }
    // ---- the set pieces ---------------------------------------------------------------------------------------------
    function drawPiece(ctx, p) {
        if (p.x + p.w / 2 + 160 < g.cam || p.x - p.w / 2 - 160 > g.cam + VIEW_W)
            return;
        const wob = p.hitT > 0 ? (Math.random() - 0.5) * 6 : 0;
        if (p.kind === 'windmill')
            drawWindmill(ctx, p, wob);
        else if (p.kind === 'bridge')
            drawBridge(ctx, p, wob);
        else if (p.kind === 'fountain')
            drawFountain(ctx, p, wob);
        else
            drawCatapult(ctx, p, wob);
    }
    function drawWindmill(ctx, p, wob) {
        const x = p.x + wob, base = GROUND, top = GROUND - 190;
        // a tapered tower of whitewashed stone, shaded, with a door and a little window
        const gr = ctx.createLinearGradient(x - 50, 0, x + 50, 0);
        gr.addColorStop(0, '#f4ead2');
        gr.addColorStop(1, '#bfb293');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(x - 52, base);
        ctx.lineTo(x - 34, top);
        ctx.lineTo(x + 34, top);
        ctx.lineTo(x + 52, base);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#7a6a50';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#4a3020';
        roundRect(ctx, x - 14, base - 46, 28, 46, 12);
        ctx.fill();
        ctx.fillStyle = '#ffd77a';
        ctx.fillRect(x - 8, top + 50, 16, 20);
        // the cap
        ctx.fillStyle = '#7d2d1e';
        ctx.beginPath();
        ctx.moveTo(x - 44, top + 4);
        ctx.quadraticCurveTo(x, top - 46, x + 44, top + 4);
        ctx.closePath();
        ctx.fill();
        // the sails: four lattice blades round the hub, a blur when they spin fast
        const hx = x, hy = top - 6, L = 125;
        ctx.save();
        ctx.translate(hx, hy);
        for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate(p.angle + (i * Math.PI) / 2);
            ctx.fillStyle = '#5a3a1e';
            ctx.fillRect(-3, -L, 6, L);
            ctx.fillStyle = 'rgba(240,228,200,.92)';
            ctx.fillRect(4, -L + 6, 22, L - 30);
            ctx.strokeStyle = '#6a4a2a';
            ctx.lineWidth = 2;
            for (let k = 1; k < 6; k++) {
                ctx.beginPath();
                ctx.moveTo(4, -L + 6 + k * (L - 30) / 6);
                ctx.lineTo(26, -L + 6 + k * (L - 30) / 6);
                ctx.stroke();
            }
            ctx.restore();
        }
        if (p.spin > 2) {
            ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.5, p.spin / 16)})`;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.arc(0, 0, L - 20, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = '#3a2716';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // the wind it makes: streaks along the ground both ways while it whirls
        if (p.spin >= 2) {
            ctx.strokeStyle = 'rgba(255,255,255,.5)';
            ctx.lineWidth = 3;
            for (let i = 0; i < 4; i++) {
                const o = ((clock * 400 + i * 60) % 220);
                ctx.beginPath();
                ctx.moveTo(x + 40 + o, GROUND - 30 - i * 14);
                ctx.lineTo(x + 70 + o, GROUND - 30 - i * 14);
                ctx.moveTo(x - 40 - o, GROUND - 30 - i * 14);
                ctx.lineTo(x - 70 - o, GROUND - 30 - i * 14);
                ctx.stroke();
            }
        }
        if (p.spin < 0.5 && Math.abs(g.giant.x - p.x) < 260 && g.phase === 'town')
            outlined(ctx, 'Punch the sails!', x, top - 150, '800 22px system-ui, sans-serif', '#ffffff');
    }
    function drawBridge(ctx, p, wob) {
        const l = p.x - p.w / 2, r = p.x + p.w / 2;
        // the stream, cut across the street, rippling
        ctx.fillStyle = '#3d6f8f';
        ctx.fillRect(l, GROUND, p.w, 90);
        ctx.fillStyle = '#5a93b5';
        ctx.fillRect(l, GROUND + 12, p.w, 10);
        ctx.strokeStyle = 'rgba(220,240,255,.6)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
            const yy = GROUND + 30 + i * 9, o = (clock * 30 + i * 37) % 40;
            ctx.beginPath();
            for (let xx = l + o; xx < r - 10; xx += 40) {
                ctx.moveTo(xx, yy);
                ctx.quadraticCurveTo(xx + 8, yy - 4, xx + 16, yy);
            }
            ctx.stroke();
        }
        // the banks
        ctx.fillStyle = '#5a4a39';
        ctx.fillRect(l - 8, GROUND, 12, 90);
        ctx.fillRect(r - 4, GROUND, 12, 90);
        if (p.downT < 0) {
            // a stone arch with a parapet
            const x = l + wob;
            ctx.fillStyle = '#9b958a';
            ctx.fillRect(x - 10, GROUND - 26, p.w + 20, 34);
            ctx.fillStyle = '#857f74';
            for (let i = 0; i < 9; i++)
                ctx.fillRect(x - 6 + i * 25, GROUND - 40, 16, 14);
            ctx.fillStyle = '#3d6f8f';
            ctx.beginPath();
            ctx.ellipse(x + p.w / 2, GROUND + 60, p.w * 0.4, 56, 0, Math.PI, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#6f695f';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(x + p.w / 2, GROUND + 60, p.w * 0.4, 56, 0, Math.PI, Math.PI * 2);
            ctx.stroke();
            cracksAt(ctx, p.id, x, GROUND - 26, p.w, 1 - p.hp / p.max);
        }
        else {
            // broken: stumps at either bank, stones in the water
            ctx.fillStyle = '#9b958a';
            ctx.fillRect(l - 10, GROUND - 22, 34, 30);
            ctx.fillRect(r - 24, GROUND - 22, 34, 30);
            for (let i = 0; i < 5; i++)
                stone(ctx, l + 30 + i * 34, GROUND + 26 + (i % 2) * 8, 30, 22, p.id + i, '#7a746a', '#a19b8f');
        }
    }
    function drawFountain(ctx, p, wob) {
        const x = p.x + wob;
        if (p.downT >= 0) {
            // the basin cracked open, a puddle spreading
            ctx.fillStyle = 'rgba(90,147,181,.7)';
            ctx.beginPath();
            ctx.ellipse(x, GROUND + 4, 70 + Math.min(40, p.downT * 30), 8, 0, 0, Math.PI * 2);
            ctx.fill();
            for (let i = 0; i < 4; i++)
                stone(ctx, x - 40 + i * 26, GROUND - 10, 28, 20, p.id + i, '#8f897e', '#b8b2a6');
            return;
        }
        // a stone basin, a column and water arcing out of it
        ctx.fillStyle = '#a19b8f';
        roundRect(ctx, x - 52, GROUND - 34, 104, 34, 8);
        ctx.fill();
        ctx.fillStyle = '#5a93b5';
        ctx.fillRect(x - 46, GROUND - 34, 92, 8);
        ctx.fillStyle = '#8f897e';
        ctx.fillRect(x - 8, GROUND - 92, 16, 60);
        ctx.beginPath();
        ctx.ellipse(x, GROUND - 92, 24, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180,225,255,.85)';
        ctx.lineWidth = 4;
        for (const d of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(x, GROUND - 100);
            ctx.quadraticCurveTo(x + d * 30, GROUND - 130 - Math.sin(clock * 6) * 4, x + d * 44, GROUND - 36);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,230,120,.9)';
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(x - 26 + i * 26, GROUND - 28, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        cracksAt(ctx, p.id, x - 52, GROUND - 34, 104, 1 - p.hp / p.max);
    }
    function drawCatapult(ctx, p, wob) {
        const x = p.x + wob, y = GROUND - p.y;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(p.face, 1);
        // the frame and wheels
        ctx.fillStyle = '#6a4424';
        ctx.fillRect(-40, -18, 80, 12);
        ctx.strokeStyle = '#5a3a1e';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-26, -18);
        ctx.lineTo(0, -56);
        ctx.lineTo(26, -18);
        ctx.stroke();
        for (const wx of [-28, 28]) {
            ctx.fillStyle = '#4a2f18';
            ctx.beginPath();
            ctx.arc(wx, -6, 9, 0, Math.PI * 2);
            ctx.fill();
        }
        // the arm: cocked back while it reloads, flung forward as it fires
        const cocked = Math.min(1, Math.max(0, p.cool / 1.2));
        ctx.save();
        ctx.translate(0, -50);
        ctx.rotate(-0.4 - cocked * 0.9);
        ctx.fillStyle = '#7a4e2a';
        ctx.fillRect(-60, -4, 80, 8);
        ctx.fillStyle = '#3d2a18';
        ctx.beginPath();
        ctx.arc(-60, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        if (cocked > 0.3) {
            ctx.fillStyle = '#8a7a68';
            ctx.beginPath();
            ctx.arc(-60, -8, 9, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        ctx.restore();
        if (p.face < 0 && Math.abs(g.giant.x - p.x) < 260 && g.phase === 'town')
            outlined(ctx, 'GRAB! (K) to turn it', x, y - 90, '800 22px system-ui, sans-serif', '#ffd04a');
    }
    /** Cracks on a set piece, by how hard it has been hit. */
    function cracksAt(ctx, id, x, y, w, dmg) {
        if (dmg <= 0)
            return;
        ctx.strokeStyle = 'rgba(40,25,15,.8)';
        ctx.lineWidth = 3;
        for (let i = 0; i < Math.ceil(dmg * 4); i++) {
            const cx = x + w * (0.15 + hash(id + i * 7) * 0.7);
            ctx.beginPath();
            ctx.moveTo(cx, y + 2);
            ctx.lineTo(cx + 8, y + 12);
            ctx.lineTo(cx - 4, y + 24);
            ctx.stroke();
        }
    }
    function drawArenaWalls(ctx) {
        if (g.cam + VIEW_W < ARENA_L - 10)
            return;
        ctx.fillStyle = '#4b3a34';
        ctx.beginPath();
        ctx.moveTo(ARENA_R - 10, GROUND);
        ctx.lineTo(ARENA_R - 30, 300);
        ctx.lineTo(ARENA_R + 40, 120);
        ctx.lineTo(ARENA_R + 40, GROUND);
        ctx.fill();
    }
    function drawGem(ctx, x, y, t) {
        const bob = Math.sin(t * 5) * 4;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.shadowColor = '#7ff4ff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#58e0f0';
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(12, -4);
        ctx.lineTo(0, 14);
        ctx.lineTo(-12, -4);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#c9fbff';
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(5, -4);
        ctx.lineTo(-5, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function drawThing(ctx, t) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        const r = t.r;
        if (t.kind === 'soldier') {
            ctx.rotate(t.state === 'held' ? Math.sin(clock * 14) * 0.25 : 0);
            drawPerson(ctx, 0, 30, t.from === 'musket' ? '#a33a32' : '#2f5a8a', 'none', clock * 2, true, 0);
        }
        else if (t.kind === 'rock')
            stone(ctx, 0, 0, r * 2.2, r * 1.9, t.id, '#6d655c', '#a69d90');
        else if (t.kind === 'barrel') {
            ctx.fillStyle = '#8b5a2b';
            roundRect(ctx, -r * 0.8, -r, r * 1.6, r * 2, 8);
            ctx.fill();
            ctx.fillStyle = '#3d3d3d';
            ctx.fillRect(-r * 0.8, -r * 0.6, r * 1.6, 4);
            ctx.fillRect(-r * 0.8, r * 0.45, r * 1.6, 4);
        }
        else if (t.kind === 'cart') {
            ctx.fillStyle = '#9a6b3c';
            ctx.fillRect(-r * 1.3, -r * 0.8, r * 2.6, r * 1.1);
            ctx.strokeStyle = '#5a3a1e';
            ctx.lineWidth = 3;
            ctx.strokeRect(-r * 1.3, -r * 0.8, r * 2.6, r * 1.1);
            ctx.fillStyle = '#e8c35a';
            ctx.beginPath();
            ctx.arc(-r * 0.5, -r * 0.9, 9, 0, Math.PI * 2);
            ctx.arc(r * 0.3, -r, 10, 0, Math.PI * 2);
            ctx.fill();
            for (const wx of [-r * 0.8, r * 0.8]) {
                ctx.fillStyle = '#4a2f18';
                ctx.beginPath();
                ctx.arc(wx, r * 0.45, r * 0.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#8a6a40';
                ctx.beginPath();
                ctx.arc(wx, r * 0.45, r * 0.18, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        else if (t.kind === 'hay') {
            // the hay wagon: a heaped load on a little cart
            ctx.fillStyle = '#8a5a2b';
            ctx.fillRect(-r * 1.3, -r * 0.2, r * 2.6, r * 0.6);
            ctx.fillStyle = '#e8c35a';
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.3, r * 1.35, r * 0.75, 0, Math.PI, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#c9a03a';
            ctx.lineWidth = 2;
            for (let i = 0; i < 7; i++) {
                ctx.beginPath();
                ctx.moveTo(-r + i * r * 0.33, -r * 0.3);
                ctx.lineTo(-r * 0.9 + i * r * 0.33, -r * 0.9);
                ctx.stroke();
            }
            for (const wx of [-r * 0.85, r * 0.85]) {
                ctx.fillStyle = '#4a2f18';
                ctx.beginPath();
                ctx.arc(wx, r * 0.45, r * 0.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#8a6a40';
                ctx.beginPath();
                ctx.arc(wx, r * 0.45, r * 0.13, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        else {
            ctx.fillStyle = '#2d2d30';
            roundRect(ctx, -r * 1.4, -r * 0.45, r * 2.6, r * 0.9, 8);
            ctx.fill();
            ctx.fillStyle = '#5a3a1e';
            ctx.beginPath();
            ctx.arc(0, r * 0.4, r * 0.55, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
    function drawWave(ctx, x, t) {
        const a = Math.max(0, 1 - t / 1.6);
        ctx.strokeStyle = `rgba(255,220,150,${a})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(x, GROUND, 30, 26, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 4; i++)
            stone(ctx, x - 20 + i * 13, GROUND - 6 - (i % 2) * 10, 14, 12, i + Math.floor(x / 10), '#8a7a68', '#b8a890');
    }
    function drawShot(ctx, kind, x, y, vx) {
        if (kind === 'bullet') {
            ctx.strokeStyle = 'rgba(255,240,170,.9)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - Math.sign(vx) * 22, y);
            ctx.stroke();
            return;
        }
        if (g.level === 'castle' && kind === 'ball') {
            // the dragon's fireball: a glowing ball with a trail
            ctx.save();
            ctx.shadowColor = '#ff7a2a';
            ctx.shadowBlur = 24;
            ctx.fillStyle = '#ffb347';
            ctx.beginPath();
            ctx.arc(x, y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,90,40,.6)';
            ctx.beginPath();
            ctx.arc(x - Math.sign(vx) * 14, y - 10, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            return;
        }
        const r = kind === 'bossball' ? 15 : 12;
        ctx.fillStyle = kind === 'bossball' ? '#2a2020' : '#1c1c1c';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = kind === 'bossball' ? '#ff7a2a' : '#ffb84a';
        ctx.beginPath();
        ctx.arc(x - 4, y - 5, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    function drawFire(ctx, x, left) {
        const fade = Math.min(1, left / 0.8);
        ctx.save();
        ctx.globalAlpha = fade;
        for (let i = 0; i < 5; i++) {
            const fx = x - 50 + i * 25, h = 34 + Math.sin(clock * 12 + i * 1.7) * 12 + (i % 2) * 10;
            const gr = ctx.createLinearGradient(fx, GROUND, fx, GROUND - h);
            gr.addColorStop(0, '#ff3a10');
            gr.addColorStop(0.6, '#ff9a2a');
            gr.addColorStop(1, 'rgba(255,230,120,0)');
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.moveTo(fx - 14, GROUND);
            ctx.quadraticCurveTo(fx - 10, GROUND - h * 0.5, fx, GROUND - h);
            ctx.quadraticCurveTo(fx + 10, GROUND - h * 0.5, fx + 14, GROUND);
            ctx.fill();
        }
        ctx.restore();
    }
    function drawFrozen(ctx, f) {
        const a = Math.min(1, f.frozen / 0.6);
        ctx.save();
        ctx.globalAlpha = 0.55 * a;
        ctx.fillStyle = '#bfeaff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        roundRect(ctx, f.x - 46, f.y - 86, 92, 88, 10);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.9 * a;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(f.x - 30, f.y - 70);
        ctx.lineTo(f.x - 10, f.y - 50);
        ctx.moveTo(f.x + 16, f.y - 76);
        ctx.lineTo(f.x + 30, f.y - 60);
        ctx.stroke();
        ctx.restore();
    }
    function drawFoe(ctx, f) {
        if (f.x < g.cam - 80 || f.x > g.cam + VIEW_W + 80)
            return;
        if (f.swim) {
            // in the stream: a head and a waving arm, bobbing, ripples round him
            const bob = Math.sin(f.t * 8) * 3, y = GROUND + 22 + bob;
            ctx.strokeStyle = 'rgba(220,240,255,.7)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(f.x, y + 6, 18 + Math.sin(f.t * 5) * 3, 4, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#f0c8a0';
            ctx.beginPath();
            ctx.arc(f.x, y - 4, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#b8bcc4';
            ctx.beginPath();
            ctx.ellipse(f.x, y - 8, 11, 5, 0, Math.PI, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f0c8a0';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(f.x + 6, y);
            ctx.lineTo(f.x + 14, y - 16 + Math.sin(f.t * 12) * 4);
            ctx.stroke();
            return;
        }
        if (f.perch !== undefined) {
            // a lookout's little platform on the roof
            ctx.fillStyle = '#5a3a1e';
            ctx.fillRect(f.x - 22, f.y - 4, 44, 6);
            ctx.strokeStyle = '#5a3a1e';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(f.x - 20, f.y - 4);
            ctx.lineTo(f.x - 20, f.y - 22);
            ctx.lineTo(f.x + 20, f.y - 22);
            ctx.lineTo(f.x + 20, f.y - 4);
            ctx.stroke();
        }
        if (f.frozen > 0) {
            drawFoeBody(ctx, f);
            drawFrozen(ctx, f);
            return;
        }
        drawFoeBody(ctx, f);
    }
    function drawFoeBody(ctx, f) {
        if (f.kind === 'cannon') {
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.scale(f.face, 1);
            ctx.save();
            ctx.translate(0, -30);
            ctx.rotate(-0.35);
            ctx.fillStyle = '#2d2d30';
            roundRect(ctx, -20, -10, 62, 20, 8);
            ctx.fill();
            ctx.fillStyle = '#4a4a4f';
            ctx.fillRect(36, -12, 8, 24);
            ctx.restore();
            ctx.fillStyle = '#6a4424';
            ctx.fillRect(-26, -30, 46, 14);
            ctx.fillStyle = '#4a2f18';
            ctx.beginPath();
            ctx.arc(-6, -14, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#8a6a40';
            ctx.beginPath();
            ctx.arc(-6, -14, 5, 0, Math.PI * 2);
            ctx.fill();
            drawPerson(ctx, -40, 0, '#2f5a8a', 'none', f.t, false, 0);
            ctx.restore();
            if (g.giant.invisible)
                question(ctx, f.x - 10 * f.face, f.y - 90, f.t);
            return;
        }
        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.state === 'flying') {
            ctx.translate(0, -25);
            ctx.rotate(f.t * 12 * Math.sign(f.vx));
            ctx.translate(0, 25);
        }
        ctx.scale(f.face, 1);
        drawPerson(ctx, 0, 0, f.kind === 'pike' ? (g.level === 'castle' ? '#7d838f' : '#2f5a8a') : '#a33a32', f.kind, f.t, f.state === 'flee' || f.state === 'flying', f.pokeT);
        if (f.shield && f.state === 'march') {
            // a tall shield, braced, with the town's arms on it; it turns slowly when he gets behind
            const turning = (f.turnT ?? 0) > 0;
            ctx.save();
            if (turning)
                ctx.rotate(Math.sin(f.t * 20) * 0.08);
            const sg = ctx.createLinearGradient(8, -70, 30, 0);
            sg.addColorStop(0, '#d8dce4');
            sg.addColorStop(1, '#8a909c');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.moveTo(8, -72);
            ctx.lineTo(30, -72);
            ctx.lineTo(30, -18);
            ctx.quadraticCurveTo(19, -2, 8, -18);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#4a4e58';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.fillStyle = '#b83a32';
            ctx.fillRect(16, -62, 6, 34);
            ctx.fillRect(11, -50, 16, 6);
            ctx.restore();
            if (turning) {
                ctx.scale(f.face, 1);
                question(ctx, 0, -92, f.t);
            }
        }
        ctx.restore();
        if (g.giant.invisible && f.state === 'march')
            question(ctx, f.x, f.y - 90, f.t);
    }
    function question(ctx, x, y, t) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', x, y + Math.sin(t * 4) * 4);
    }
    function drawPerson(ctx, x, y, coat, held, t, scared, poke) {
        ctx.save();
        ctx.translate(x, y);
        const stepA = Math.sin(t * (scared ? 18 : 9)) * 7;
        ctx.strokeStyle = '#3b2a20';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(-stepA, 0);
        ctx.moveTo(0, -22);
        ctx.lineTo(stepA, 0);
        ctx.stroke();
        ctx.fillStyle = coat;
        roundRect(ctx, -9, -46, 18, 28, 5);
        ctx.fill();
        ctx.fillStyle = '#f0c8a0';
        ctx.beginPath();
        ctx.arc(0, -54, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b8bcc4';
        ctx.beginPath();
        ctx.ellipse(0, -58, 12, 6, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-13, -59, 26, 3);
        ctx.beginPath();
        ctx.moveTo(-4, -64);
        ctx.quadraticCurveTo(0, -72, 4, -64);
        ctx.fill();
        ctx.strokeStyle = '#f0c8a0';
        ctx.lineWidth = 4;
        if (scared) {
            ctx.beginPath();
            ctx.moveTo(-6, -42);
            ctx.lineTo(-12, -62);
            ctx.moveTo(6, -42);
            ctx.lineTo(12, -62);
            ctx.stroke();
        }
        else if (held === 'pike') {
            const px = poke > 0 ? 18 : 0;
            ctx.beginPath();
            ctx.moveTo(4, -40);
            ctx.lineTo(12, -34);
            ctx.stroke();
            ctx.strokeStyle = '#6a4a2a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-6 + px, -14);
            ctx.lineTo(40 + px, -86);
            ctx.stroke();
            ctx.fillStyle = '#d8dce4';
            ctx.beginPath();
            ctx.moveTo(40 + px, -86);
            ctx.lineTo(46 + px, -100);
            ctx.lineTo(36 + px, -90);
            ctx.fill();
        }
        else if (held === 'musket') {
            ctx.beginPath();
            ctx.moveTo(4, -40);
            ctx.lineTo(14, -44);
            ctx.stroke();
            ctx.strokeStyle = '#4a3220';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-4, -42);
            ctx.lineTo(30, -46);
            ctx.stroke();
        }
        else {
            ctx.beginPath();
            ctx.moveTo(4, -40);
            ctx.lineTo(14, -30);
            ctx.stroke();
        }
        ctx.restore();
    }
    /**
     * One of the giant's rocks, drawn with more care than the kit's stone: lit from the top left, darker at the edge,
     * a bright facet, a few chips, and an outline.
     */
    function rockPart(ctx, cx, cy, w, h, seed, base, light) {
        lump(ctx, cx, cy, w, h, seed);
        const gr = ctx.createRadialGradient(cx - w * 0.25, cy - h * 0.3, Math.min(w, h) * 0.08, cx, cy, Math.max(w, h) * 0.62);
        gr.addColorStop(0, light);
        gr.addColorStop(0.55, base);
        gr.addColorStop(1, shade(base, -0.35));
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.strokeStyle = 'rgba(25,20,15,.7)';
        ctx.lineWidth = 3;
        ctx.stroke();
        // a facet catching the light
        lump(ctx, cx - w * 0.14, cy - h * 0.18, w * 0.42, h * 0.32, seed + 5, 6);
        ctx.fillStyle = 'rgba(255,255,255,.16)';
        ctx.fill();
        // chips and pits
        ctx.fillStyle = 'rgba(20,16,12,.35)';
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(cx + (hash(seed * 3 + i) - 0.5) * w * 0.6, cy + (hash(seed * 7 + i) - 0.3) * h * 0.5, 2 + hash(seed + i) * 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    /** A colour made lighter (amount > 0) or darker (< 0). */
    function shade(hex, amount) {
        const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
        return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
    }
    /**
     * One of the giant's parts: the painted boulder (puppets.ts, in his skin's colour, darker on the far side) where the
     * code part would go, or the code lump while the paintings load.
     */
    let painted = false;
    function stonePart(ctx, name, cx, cy, w, h, seed, back, area = 1.5) {
        const src = painted ? part('giant', name, { skin, back }) : null;
        if (src)
            drawFit(ctx, src, cx, cy, w, h, area);
        else
            rockPart(ctx, cx, cy, w, h, seed, back ? skin.dark : skin.base, back ? skin.darkLight : skin.light);
    }
    function drawGiant(ctx) {
        const gi = g.giant;
        const x = gi.x, y = gi.y;
        painted = puppetReady('giant');
        ctx.save();
        if (gi.invisible)
            ctx.globalAlpha = 0.22 + 0.06 * Math.sin(clock * 10);
        if (gi.hurtT > 0 && Math.floor(gi.hurtT * 20) % 2 === 0)
            ctx.globalAlpha *= 0.55;
        if (g.phase === 'lost') {
            for (let i = 0; i < 6; i++) {
                const src = painted ? part('giant', i % 2 ? 'head' : 'trunk', { skin, back: i % 3 === 0 }) : null;
                if (src)
                    drawFit(ctx, src, x - 70 + i * 28, y - 22 - (i % 2) * 18, 46, 40, 1.4);
                else
                    rockPart(ctx, x - 70 + i * 28, y - 22 - (i % 2) * 18, 46, 40, i + 3, '#6e665c', '#a49a8c');
            }
            ctx.fillStyle = '#ff9a3a';
            ctx.fillRect(x - 6, y - 40, 6, 4);
            ctx.fillRect(x + 8, y - 40, 6, 4);
            ctx.restore();
            return;
        }
        // his shadow on the street, smaller as he leaves the ground
        const lift = Math.max(0, GROUND - y);
        ctx.fillStyle = `rgba(20,12,8,${0.32 * Math.max(0.2, 1 - lift / 260)})`;
        ctx.beginPath();
        ctx.ellipse(x, GROUND + 4, 70 * Math.max(0.5, 1 - lift / 400), 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(x, y);
        // squash from the feet when he lands, a stretch when he jumps, a slow breath when he stands
        const still = Math.abs(gi.vx) < 1 && gi.onGround && gi.punchT <= 0;
        const br = still ? breathe(clock, 0.6) : 0;
        ctx.scale(gi.face * squash.sx, squash.sy * (1 + br * 0.025));
        const sw = gi.onGround ? Math.sin(gi.walk) : 0.4;
        const holding = !!gi.holding;
        const backFist = holding || gi.pound ? { x: -18, y: -200 } : { x: -36 - sw * 14, y: -70 };
        stonePart(ctx, 'trunk', -34, -128, 40, 54, 21, true);
        stonePart(ctx, 'fist', backFist.x, backFist.y, 40, 38, 22, true);
        stonePart(ctx, 'leg', -22 + sw * 16, -32, 44, 64, 11, true, 1.7);
        stonePart(ctx, 'leg', 22 - sw * 16, -32, 44, 64, 12, false, 1.7);
        stonePart(ctx, 'trunk', 0, -110, 114, 100, 1, false, 1.45);
        if (!painted) {
            ctx.fillStyle = skin.moss;
            ctx.beginPath();
            ctx.ellipse(-28, -150, 18, 7, -0.3, 0, Math.PI * 2);
            ctx.ellipse(30, -146, 12, 5, 0.3, 0, Math.PI * 2);
            ctx.fill();
        }
        // the seams: every giant glows a little from inside (stone and ice faintly, from the belly's fire); lava,
        // crystal and gold blaze; it pulses with his breath and burns brighter as he winds up a punch
        const heat = 0.55 + 0.25 * Math.sin(clock * 4) + Math.min(0.4, gi.chargeT);
        const seam = skin.glow ?? skin.belly;
        ctx.save();
        ctx.globalAlpha *= skin.glow ? Math.min(1, heat + 0.2) : 0.35 * heat;
        ctx.strokeStyle = seam;
        ctx.shadowColor = seam;
        ctx.shadowBlur = skin.glow ? 12 : 8;
        ctx.lineWidth = skin.glow ? 3 + Math.sin(clock * 4) * 0.8 : 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, -140);
        ctx.lineTo(4, -118);
        ctx.lineTo(-6, -96);
        ctx.moveTo(24, -100);
        ctx.lineTo(36, -84);
        ctx.moveTo(-40, -90);
        ctx.lineTo(-26, -78);
        ctx.lineTo(-30, -62);
        ctx.moveTo(-14, -34);
        ctx.lineTo(-24, -18);
        ctx.moveTo(-50, -120);
        ctx.lineTo(-38, -134);
        ctx.moveTo(14, -66);
        ctx.lineTo(30, -72);
        ctx.lineTo(40, -60);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = 'rgba(30,24,18,.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-30, -150);
        ctx.lineTo(-18, -136);
        ctx.moveTo(40, -118);
        ctx.lineTo(48, -104);
        ctx.stroke();
        ctx.fillStyle = gi.invisible ? '#b8e8ff' : skin.belly;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(6, -118);
        ctx.lineTo(16, -104);
        ctx.lineTo(6, -88);
        ctx.lineTo(-4, -104);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        stonePart(ctx, 'head', 12, -170, 58, 46, 5, false, 1.6);
        if (!painted) {
            ctx.fillStyle = skin.moss;
            ctx.beginPath();
            ctx.ellipse(4, -190, 20, 7, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        const angryEyes = gi.punchT > 0 || holding;
        ctx.fillStyle = gi.invisible ? '#b8e8ff' : skin.eye;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.fillRect(16, -176, 10, angryEyes ? 5 : 7);
        ctx.fillRect(32, -176, 8, angryEyes ? 5 : 7);
        ctx.shadowBlur = 0;
        if (angryEyes) {
            ctx.strokeStyle = '#3a3028';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(14, -184);
            ctx.lineTo(27, -179);
            ctx.moveTo(42, -184);
            ctx.lineTo(31, -179);
            ctx.stroke();
        }
        // today's hat (days.ts), on top of his head
        const hat = DAYS.find((d) => d.id === g.day)?.hat;
        if (hat)
            drawHat(ctx, hat, 10, -194, clock);
        // a grin for a second after a house comes down
        if (clock - grinAt < 1 && !angryEyes) {
            ctx.strokeStyle = '#2a2018';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(26, -160, 11, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
        }
        let fist = { x: 40 + sw * 14, y: -66 };
        if (holding || gi.pound)
            fist = { x: 22, y: -204 };
        else if (gi.punchT > 0) {
            // a wind-up, a strike and a follow-through; the slam is an uppercut, the charged punch reaches furthest
            const mv = MOVES[gi.move];
            const p = strike(1 - gi.punchT / mv.dur);
            const reach = mv.reach * 0.72;
            fist = gi.move === 'slam' ? { x: 40 + p * reach * 0.6, y: -70 - Math.max(0, p) * 140 } : { x: 40 + p * reach, y: -82 - Math.max(0, p) * 20 };
        }
        else if (gi.throwT > 0)
            fist = { x: 90, y: -150 };
        stonePart(ctx, 'trunk', 36, -130, 44, 56, 31, false);
        stonePart(ctx, 'head', (36 + fist.x) / 2, (-118 + fist.y) / 2, 36, 40, 32, false);
        stonePart(ctx, 'fist', fist.x, fist.y, 48, 44, 33, false, 1.6);
        // a fist charging up glows brighter until it is ready
        if (gi.chargeT > 0.2 && gi.onGround) {
            const k = Math.min(1, gi.chargeT / 0.6);
            ctx.fillStyle = k >= 1 ? `rgba(255,225,138,${0.5 + 0.3 * Math.sin(clock * 20)})` : `rgba(255,200,90,${0.3 * k})`;
            ctx.shadowColor = '#ffe18a';
            ctx.shadowBlur = 30 * k;
            ctx.beginPath();
            ctx.arc(fist.x, fist.y, 30 + 10 * k, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        ctx.restore();
        if (gi.holding)
            drawThing(ctx, gi.holding);
        if (gi.invisible) {
            ctx.fillStyle = 'rgba(184,232,255,.9)';
            ctx.font = '700 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('shh… invisible', x, y - GIANT_H - 30);
        }
    }
    /** Where the Colossus's six armour plates sit (in its own drawing frame): shoulders, hips and thighs. */
    const PLATES = [[-96, -258, 56, 40], [40, -258, 56, 40], [-92, -150, 50, 40], [42, -150, 50, 40], [-64, -106, 48, 44], [16, -106, 48, 44]];
    /**
     * The armour plates: riveted, lit from above, with fire glowing in the seams round them. A plate knocked off leaves a
     * hole where its works show: a turning gear and the furnace's glow.
     */
    /** Where the six plates sit on the painted Colossus: its shoulders, its back, its belly below the clock, its thighs. */
    const PAINTED_PLATES = [[-100, -292, 50, 38], [28, -292, 50, 38], [-104, -206, 44, 36], [-34, -142, 48, 36], [-64, -96, 44, 34], [18, -96, 44, 34]];
    function drawPlates(ctx, b, iron, ironL, brass, paintedPlate = null) {
        const heat = 0.5 + 0.5 * Math.sin(clock * (b.angry ? 12 : 5));
        (paintedPlate ? PAINTED_PLATES : PLATES).forEach(([px, py, pw, ph], i) => {
            const on = i < b.plates;
            if (!on) {
                ctx.fillStyle = '#1a1210';
                roundRect(ctx, px + 4, py + 4, pw - 8, ph - 8, 8);
                ctx.fill();
                ctx.fillStyle = `rgba(255,120,40,${0.35 + 0.35 * heat})`;
                ctx.shadowColor = '#ff7a2a';
                ctx.shadowBlur = 16;
                roundRect(ctx, px + 10, py + 10, pw - 20, ph - 20, 6);
                ctx.fill();
                ctx.shadowBlur = 0;
                gear(ctx, px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.3, 7, clock * (i % 2 ? 4 : -4), brass);
                return;
            }
            // the seam's glow first, then the plate over it
            ctx.strokeStyle = `rgba(255,${b.angry ? 80 : 140},40,${0.35 + 0.4 * heat})`;
            ctx.shadowColor = '#ff7a2a';
            ctx.shadowBlur = 12;
            ctx.lineWidth = 4;
            roundRect(ctx, px - 1, py - 1, pw + 2, ph + 2, 10);
            ctx.stroke();
            ctx.shadowBlur = 0;
            if (paintedPlate) {
                // the painted plate, turned on its side so its rounded end faces out (a pauldron on each shoulder)
                ctx.save();
                ctx.translate(px + pw / 2, py + ph / 2);
                ctx.rotate(px + pw / 2 < -10 ? -Math.PI / 2 : Math.PI / 2);
                ctx.drawImage(paintedPlate, -ph / 2 - 2, -pw / 2 - 2, ph + 4, pw + 4);
                ctx.restore();
                return;
            }
            const gr = ctx.createLinearGradient(px, py, px, py + ph);
            gr.addColorStop(0, ironL);
            gr.addColorStop(0.5, iron);
            gr.addColorStop(1, '#2a2c32');
            ctx.fillStyle = gr;
            roundRect(ctx, px, py, pw, ph, 9);
            ctx.fill();
            ctx.strokeStyle = '#1d1f24';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,.18)';
            ctx.fillRect(px + 6, py + 4, pw - 12, 4);
            ctx.fillStyle = brass;
            for (const [rx, ry] of [[px + 7, py + 7], [px + pw - 7, py + 7], [px + 7, py + ph - 7], [px + pw - 7, py + ph - 7]]) {
                ctx.beginPath();
                ctx.arc(rx, ry, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    }
    /** Where the clock face is in the Colossus's own frame: on the code chest, or on the painted one. */
    const CODE_CLOCK = { x: -22, y: -177, r: 30 };
    /** The painted Colossus's layout in its own frame (facing right, feet at 0): chest, helmet, legs, the swipe arm. */
    const PC = { body: { x: -92, y: -290, w: 160 }, head: { x: -38, y: -362, w: 100 }, leg: { w: 92 }, shoulder: { x: 46, y: -246 }, arm: { w: 152, h: 28 } };
    function paintedClock() {
        const bw = PC.body.w, bh = bw * (512 / 373);
        return { x: PC.body.x + PAINTED.clock.x * bw, y: PC.body.y + PAINTED.clock.y * bh, r: PAINTED.clock.r * bw };
    }
    /** When the clock last swung open (wall time), for the NOW! flash. */
    let openAt = -9;
    /**
     * Fair warnings on the ground, drawn under everything (28 November, third pass): while a swipe winds up, a red band
     * as long as its reach fills from its feet outward, so stepping off the band is the dodge; while it crouches for a
     * leap and all through the leap, the landing ring (as wide as the stomp that hurts) tightens and brightens.
     */
    function drawBossWarnings(ctx, b) {
        const fast = b.frantic ? 1.7 : b.angry ? 1.4 : 1;
        if (b.action === 'swipe' && !b.struck) {
            const k = Math.min(1, b.t / (SWIPE_WINDUP / fast));
            const x0 = b.x - b.face * SWIPE_BACK, x1 = b.x + b.face * SWIPE_REACH, lo = Math.min(x0, x1), w = Math.abs(x1 - x0);
            const flash = k > 0.75 && Math.floor(clock * 16) % 2 === 0;
            ctx.save();
            ctx.fillStyle = 'rgba(255,60,30,.22)';
            roundRect(ctx, lo, GROUND - 10, w, 24, 12);
            ctx.fill();
            // the fill grows from its feet to the end of its reach as the arm comes up
            const fw = w * k;
            ctx.fillStyle = flash ? 'rgba(255,240,200,.75)' : `rgba(255,70,30,${0.35 + 0.3 * k})`;
            roundRect(ctx, b.face > 0 ? lo : lo + w - fw, GROUND - 10, fw, 24, 12);
            ctx.fill();
            // the edge of the reach: step past this and it misses
            const edge = x1;
            ctx.strokeStyle = flash ? '#ffffff' : '#ff3a2a';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(edge, GROUND - 40);
            ctx.lineTo(edge, GROUND + 14);
            ctx.stroke();
            // the arm's path, a dashed arc from over its head down to the end of its reach
            ctx.setLineDash([14, 12]);
            ctx.lineWidth = 4;
            ctx.strokeStyle = `rgba(255,90,50,${0.3 + 0.5 * k})`;
            ctx.beginPath();
            ctx.moveTo(b.x + b.face * 60, b.y - BOSS_H - 20);
            ctx.quadraticCurveTo(b.x + b.face * (SWIPE_REACH + 40), b.y - BOSS_H, edge, GROUND - 30);
            ctx.stroke();
            ctx.restore();
        }
        if (b.action === 'crouch' || b.action === 'leap') {
            const k = b.action === 'crouch' ? 0.3 * Math.min(1, b.t / (0.55 / fast)) : 0.3 + 0.7 * Math.min(1, b.t / 1.07);
            const pulse = 0.5 + 0.5 * Math.sin(clock * 16);
            ctx.save();
            // the ring is the stomp's reach (130 each side); the inner rings tighten as it comes down
            ctx.fillStyle = `rgba(255,50,30,${0.12 + 0.25 * k})`;
            ctx.beginPath();
            ctx.ellipse(b.leapX, GROUND + 6, 130, 22, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(255,50,30,${0.6 + 0.4 * pulse})`;
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.lineWidth = 4;
            ctx.strokeStyle = `rgba(255,230,200,${0.4 + 0.5 * k})`;
            for (const r of [1 - k * 0.6, 0.45 * (1 - k * 0.5)]) {
                ctx.beginPath();
                ctx.ellipse(b.leapX, GROUND + 6, 130 * r, 22 * r, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            // an arrow bobbing over the spot
            // (over his head when he is standing on the spot, so the giant never hides it)
            const ay = (Math.abs(g.giant.x - b.leapX) < 170 ? g.giant.y - GIANT_H - 60 : GROUND - 70) - Math.abs(Math.sin(clock * 6)) * 18;
            ctx.fillStyle = '#ff3a2a';
            ctx.strokeStyle = '#2a1010';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(b.leapX - 22, ay - 26);
            ctx.lineTo(b.leapX + 22, ay - 26);
            ctx.lineTo(b.leapX + 22, ay - 6);
            ctx.lineTo(b.leapX + 38, ay - 6);
            ctx.lineTo(b.leapX, ay + 30);
            ctx.lineTo(b.leapX - 38, ay - 6);
            ctx.lineTo(b.leapX - 22, ay - 6);
            ctx.closePath();
            ctx.stroke();
            ctx.fill();
            ctx.restore();
        }
    }
    /** The clock face swung open: a bright, pulsing bullseye; just after it opens, rings burst out from it (NOW!). */
    function drawOpenClock(ctx, b, c) {
        const since = clock - openAt;
        if (b.open > 0) {
            const pulse = 0.5 + 0.5 * Math.sin(clock * 12);
            ctx.fillStyle = '#fff4c0';
            ctx.shadowColor = '#ffef6a';
            ctx.shadowBlur = 30 + pulse * 20;
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            // the bullseye's rings
            ctx.strokeStyle = '#d63a2a';
            ctx.lineWidth = Math.max(3, c.r * 0.14);
            for (const f of [0.75, 0.42]) {
                ctx.beginPath();
                ctx.arc(c.x, c.y, c.r * f, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.fillStyle = '#d63a2a';
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r * 0.16, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#2a1a10';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(c.x + Math.cos(clock * 6) * c.r * 0.7, c.y + Math.sin(clock * 6) * c.r * 0.7);
            ctx.stroke();
            ctx.strokeStyle = `rgba(255,60,40,${0.5 + pulse * 0.5})`;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r + 10 + pulse * 8, 0, Math.PI * 2);
            ctx.stroke();
            // a bar round it that empties as the clock closes again
            const left = Math.min(1, b.open / (b.frantic ? 2.6 : 2.2));
            ctx.strokeStyle = '#ffef6a';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r + 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
            ctx.stroke();
        }
        if (since >= 0 && since < 0.8) {
            const t = since / 0.8;
            ctx.save();
            ctx.globalAlpha = 1 - t;
            ctx.fillStyle = 'rgba(255,255,255,.8)';
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r * (1 + t), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffef6a';
            ctx.lineWidth = 12 * (1 - t) + 2;
            for (const d of [0, 0.18]) {
                const r = c.r + 220 * Math.max(0, t - d);
                ctx.beginPath();
                ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
    }
    function drawBoss(ctx, b) {
        drawBossWarnings(ctx, b);
        ctx.save();
        ctx.translate(b.x, b.y);
        let tilt = 0, sink = 0;
        if (b.action === 'fall') {
            tilt = Math.min(1.3, b.t * 0.6) * -b.face;
            sink = Math.min(60, b.t * 30);
        }
        if (b.action === 'crouch')
            sink = 24;
        ctx.translate(0, sink);
        ctx.rotate(tilt);
        ctx.scale(b.face, 1);
        const fast = b.frantic ? 1.7 : b.angry ? 1.4 : 1;
        const hurt = b.hurtT > 0;
        const iron = hurt ? '#c9cdd6' : '#4c515c', ironL = hurt ? '#ffffff' : '#6f7684', brass = '#c3943a';
        const lg = b.action === 'walk' ? Math.sin(b.t * 8) * 16 : 0;
        const swipe = b.action === 'swipe';
        const sp = swipe ? Math.min(1, b.t / (SWIPE_WINDUP / fast)) : 0;
        const raised = swipe && !b.struck;
        const stunned = b.action === 'stun';
        // the swipe arm's angle: up and back as it winds up, down and through once it has struck
        let armA = 0.5;
        if (b.action === 'aim')
            armA = -0.55;
        if (raised)
            armA = -1.9 * sp;
        else if (swipe)
            armA = 0.15;
        const windGlow = (c, len) => {
            // the wind-up: the arm glows hotter and wider the longer it is held up, and flickers white just before it falls
            if (!raised)
                return;
            const late = sp > 0.75 && Math.floor(clock * 16) % 2 === 0;
            c.save();
            c.strokeStyle = late ? 'rgba(255,250,230,.95)' : `rgba(255,${Math.round(150 - 90 * sp)},30,${0.45 + 0.45 * sp})`;
            c.shadowColor = late ? '#ffffff' : '#ff4a1a';
            c.shadowBlur = 14 + 36 * sp;
            c.lineCap = 'round';
            c.lineWidth = 26 + 22 * sp;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(len, 0);
            c.stroke();
            c.restore();
            c.shadowColor = late ? '#ffffff' : '#ff4a1a';
            c.shadowBlur = 10 + 30 * sp;
        };
        let clockAt = CODE_CLOCK;
        if (puppetReady('colossus')) {
            // ---- the painted Colossus (puppets.ts), moved like the code one ----
            const tint = hurt ? 'white' : null;
            const leg = part('colossus', 'leg', tint), legBack = part('colossus', 'leg', hurt ? 'white' : 'dark');
            for (const [lx, off, src] of [[-40, lg, legBack], [40, -lg, leg]]) {
                const w = PC.leg.w, h = w * (441 / 371);
                ctx.drawImage(src, lx - w / 2 + off * 0.6, -h + 4, w, h);
            }
            const body = part('colossus', 'body', tint);
            drawWide(ctx, body, PC.body.x, PC.body.y, PC.body.w);
            clockAt = paintedClock();
            // the furnace glow in its seams when it is angry
            if (b.angry) {
                ctx.fillStyle = `rgba(255,90,40,${0.15 + 0.1 * Math.sin(clock * 12)})`;
                ctx.beginPath();
                ctx.arc(clockAt.x, clockAt.y, clockAt.r + 14, 0, Math.PI * 2);
                ctx.fill();
            }
            drawPlates(ctx, b, iron, ironL, brass, part('colossus', 'plate', tint));
            drawOpenClock(ctx, b, clockAt);
            const head = part('colossus', 'head', tint);
            const hh = drawWide(ctx, head, PC.head.x, PC.head.y, PC.head.w);
            // its eye, a red glow in the helmet's slit (it slides forward as it aims), or dizzy crosses
            const ex0 = PC.head.x + PAINTED.slit.x0 * PC.head.w, ex1 = PC.head.x + PAINTED.slit.x1 * PC.head.w, ey = PC.head.y + PAINTED.slit.y * hh;
            if (stunned) {
                ctx.fillStyle = '#ffe18a';
                ctx.font = '700 16px system-ui';
                ctx.textAlign = 'center';
                ctx.fillText('x  x', (ex0 + ex1) / 2, ey + 6);
            }
            else {
                ctx.fillStyle = b.angry ? '#ff2a1a' : '#ff5a2a';
                ctx.shadowColor = '#ff3a2a';
                ctx.shadowBlur = 14;
                const ew = (ex1 - ex0) * 0.5, ex = b.action === 'aim' ? ex1 - ew : ex0 + (ex1 - ex0 - ew) / 2;
                ctx.fillRect(ex, ey - 3, ew, 6);
                ctx.shadowBlur = 0;
            }
            ctx.save();
            ctx.translate(PC.shoulder.x, PC.shoulder.y);
            ctx.rotate(armA);
            windGlow(ctx, PC.arm.w - 20);
            ctx.drawImage(part('colossus', 'arm', tint), -16, -PC.arm.h / 2, PC.arm.w, PC.arm.h);
            ctx.shadowBlur = 0;
            if (b.action === 'aim') {
                ctx.fillStyle = `rgba(255,150,60,${0.5 + 0.5 * Math.sin(clock * 20)})`;
                ctx.beginPath();
                ctx.arc(PC.arm.w - 18, 0, 12, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        else {
            // ---- the code-drawn Colossus (the fallback while the paintings load) ----
            for (const [lx, off, col] of [[-40, lg, '#3d414a'], [40, -lg, iron]]) {
                ctx.fillStyle = col;
                roundRect(ctx, lx - 22 + off * 0.5, -110, 44, 70, 10);
                ctx.fill();
                ctx.fillStyle = brass;
                ctx.beginPath();
                ctx.arc(lx + off * 0.5, -40, 16, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = col;
                roundRect(ctx, lx - 18 + off, -40, 36, 40, 8);
                ctx.fill();
                ctx.fillStyle = '#2a2c32';
                roundRect(ctx, lx - 30 + off, -10, 60, 12, 5);
                ctx.fill();
            }
            ctx.fillStyle = '#3a3d44';
            ctx.fillRect(-70, -300, 26, 80);
            ctx.fillStyle = brass;
            ctx.fillRect(-74, -304, 34, 8);
            const tg = ctx.createLinearGradient(-90, -250, 90, -110);
            tg.addColorStop(0, ironL);
            tg.addColorStop(1, iron);
            ctx.fillStyle = tg;
            roundRect(ctx, -88, -250, 176, 140, 34);
            ctx.fill();
            ctx.strokeStyle = '#25272c';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.fillStyle = brass;
            for (let i = 0; i < 6; i++) {
                ctx.beginPath();
                ctx.arc(-70 + i * 28, -238, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(-70 + i * 28, -122, 4, 0, Math.PI * 2);
                ctx.fill();
            }
            drawPlates(ctx, b, iron, ironL, brass);
            const glow = 0.6 + 0.4 * Math.sin(clock * (b.angry ? 14 : 6));
            ctx.fillStyle = `rgba(255,${b.angry ? 70 : 140},40,${glow})`;
            ctx.shadowColor = '#ff7a2a';
            ctx.shadowBlur = 25;
            roundRect(ctx, -50, -200, 56, 46, 10);
            ctx.fill();
            ctx.shadowBlur = 0;
            drawOpenClock(ctx, b, clockAt);
            // the door, swung out
            if (b.open > 0) {
                ctx.fillStyle = '#6f7684';
                ctx.save();
                ctx.translate(-52, -200);
                ctx.rotate(-1.1);
                roundRect(ctx, -6, 0, 12, 48, 4);
                ctx.fill();
                ctx.restore();
            }
            ctx.strokeStyle = '#25272c';
            ctx.lineWidth = 3;
            for (let i = 1; i < 4; i++) {
                ctx.beginPath();
                ctx.moveTo(-50 + i * 14, -200);
                ctx.lineTo(-50 + i * 14, -154);
                ctx.stroke();
            }
            gear(ctx, 42, -180, 22, 9, clock * (b.angry ? 5 : 2), brass);
            ctx.fillStyle = iron;
            ctx.beginPath();
            ctx.arc(10, -268, 36, Math.PI, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(-26, -268, 72, 24);
            ctx.fillStyle = '#25272c';
            ctx.fillRect(-14, -266, 60, 10);
            ctx.fillStyle = stunned ? '#ffe18a' : '#ff3a2a';
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = 14;
            if (stunned) {
                ctx.font = '700 16px system-ui';
                ctx.textAlign = 'center';
                ctx.fillText('x  x', 18, -256);
            }
            else
                ctx.fillRect(8 + (b.action === 'aim' ? 14 : 0), -265, 26, 7);
            ctx.shadowBlur = 0;
            ctx.fillStyle = brass;
            ctx.beginPath();
            ctx.moveTo(4, -304);
            ctx.lineTo(14, -326);
            ctx.lineTo(24, -304);
            ctx.fill();
            ctx.save();
            ctx.translate(76, -210);
            ctx.rotate(armA);
            windGlow(ctx, 100);
            ctx.fillStyle = raised ? (sp > 0.75 && Math.floor(clock * 16) % 2 === 0 ? '#ffd0b0' : `rgb(${58 + Math.round(150 * sp)},61,68)`) : '#3a3d44';
            roundRect(ctx, -14, -14, 110, 30, 12);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = brass;
            ctx.fillRect(90, -18, 14, 38);
            if (b.action === 'aim') {
                ctx.fillStyle = `rgba(255,150,60,${0.5 + 0.5 * Math.sin(clock * 20)})`;
                ctx.beginPath();
                ctx.arc(108, 1, 10, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
            ctx.save();
            ctx.translate(-70, -205);
            ctx.rotate(swipe ? (raised ? -2.2 * sp : 0.4) : 0.35 + Math.sin(b.t * 3) * 0.05);
            ctx.fillStyle = '#3d414a';
            roundRect(ctx, -12, -10, 26, 120, 12);
            ctx.fill();
            gear(ctx, 0, 120, 26, 8, clock * 3, brass);
            ctx.restore();
        }
        if (stunned) {
            for (let i = 0; i < 3; i++) {
                const a = clock * 4 + (i * Math.PI * 2) / 3;
                ctx.fillStyle = '#ffe18a';
                ctx.font = '700 22px system-ui';
                ctx.textAlign = 'center';
                ctx.fillText('★', 10 + Math.cos(a) * 46, -340 + Math.sin(a) * 12);
            }
        }
        ctx.restore();
        if (g.giant.invisible && b.action !== 'fall' && b.action !== 'enter')
            question(ctx, b.x, b.y - BOSS_H - 70, clock);
        // fair warning: a red "!" as an attack winds up
        const warn = (b.action === 'swipe' && !b.struck) || b.action === 'crouch' || (b.action === 'aim' && b.t < 0.35);
        if (warn) {
            const flash = Math.floor(clock * 10) % 2 === 0;
            ctx.save();
            ctx.translate(b.x, b.y - BOSS_H - 90 + (b.action === 'crouch' ? 24 : 0));
            ctx.fillStyle = flash ? '#ff3a2a' : '#ffffff';
            ctx.strokeStyle = '#2a1010';
            ctx.lineWidth = 6;
            ctx.font = '900 56px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.strokeText('!', 0, 0);
            ctx.fillText('!', 0, 0);
            ctx.restore();
        }
    }
    /** The dragon: red, winged, glowing-eyed; its fire on the ground (with a warning glow first), a GRAB! when in reach. */
    function drawDragon(ctx, d) {
        // the fire: a glow on the ground while it draws breath, then a strip of flames
        if (d.action === 'breathe') {
            const span = fireSpan(d);
            if (!span) {
                const a = 0.25 + 0.25 * Math.sin(clock * 12);
                ctx.fillStyle = `rgba(255,120,40,${a})`;
                ctx.fillRect(d.fireX - 130, GROUND - 8, 260, 12);
            }
            else {
                for (let i = 0; i < 14; i++) {
                    const fx = span[0] + (i / 13) * (span[1] - span[0]);
                    const h = 60 + 40 * Math.abs(Math.sin(clock * 9 + i * 1.7));
                    const gr = ctx.createLinearGradient(fx, GROUND, fx, GROUND - h);
                    gr.addColorStop(0, 'rgba(255,220,90,.95)');
                    gr.addColorStop(0.5, 'rgba(255,110,30,.85)');
                    gr.addColorStop(1, 'rgba(200,40,20,0)');
                    ctx.fillStyle = gr;
                    ctx.beginPath();
                    ctx.moveTo(fx - 18, GROUND);
                    ctx.quadraticCurveTo(fx, GROUND - h * 1.1, fx + 18, GROUND);
                    ctx.fill();
                }
                // the breath itself, from its mouth to the ground
                ctx.strokeStyle = 'rgba(255,140,40,.55)';
                ctx.lineWidth = 26;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(d.x + d.face * 120, d.y - 30);
                ctx.lineTo(d.fireX, GROUND - 30);
                ctx.stroke();
            }
        }
        const down = d.action === 'grounded';
        const fallTilt = d.action === 'fall' ? Math.min(1.2, d.t * 0.7) : 0;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(fallTilt * d.face);
        ctx.scale(d.face, 1);
        const hurt = d.hurtT > 0;
        const red = hurt ? '#ffd0c0' : d.angry ? '#c0281c' : '#a8321e', dark = hurt ? '#ffb0a0' : '#6e1e12', belly = '#e8b060';
        const flap = down ? 0.2 : Math.sin(clock * (d.action === 'swoop' ? 14 : 7));
        if (puppetReady('dragon')) {
            // ---- the painted dragon (puppets.ts): wings beat about their roots, the tail sways, the head bobs on its neck ----
            const tint = hurt ? 'white' : null;
            const wingAt = (src, rx, ry, w, lift) => {
                ctx.save();
                ctx.translate(rx, ry);
                ctx.rotate(lift);
                ctx.scale(-1, 1);
                ctx.drawImage(src, -8, -w * 0.5 * 0.66, w, w * 0.5);
                ctx.restore();
            };
            const lift = down ? 0.05 : 0.15 + 0.6 * (0.5 + 0.5 * flap);
            wingAt(part('dragon', 'wing', hurt ? 'white' : 'dark'), -8, -36, 160, lift + 0.15);
            ctx.save();
            ctx.translate(-34, down ? 34 : 22);
            ctx.rotate(Math.sin(clock * 3) * 0.08 + (down ? 0.2 : 0));
            ctx.scale(-1, 1);
            ctx.drawImage(part('dragon', 'tail', tint), -16, -76, 236, 131);
            ctx.restore();
            const hx = 112, hy = down ? 18 : -54 + Math.sin(clock * 2) * 8;
            ctx.strokeStyle = hurt ? '#ffd0c0' : '#b5402f';
            ctx.lineWidth = 30;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(50, -10);
            ctx.quadraticCurveTo(100, -30, hx, hy + 8);
            ctx.stroke();
            ctx.drawImage(part('dragon', 'body', tint), -105, -84, 210, 176);
            ctx.drawImage(part('dragon', 'head', tint), hx - 22, hy - 50, 104, 83);
            if (down)
                for (let i = 0; i < 3; i++) {
                    const a = clock * 4 + (i * Math.PI * 2) / 3;
                    ctx.fillStyle = '#ffe18a';
                    ctx.font = '700 20px system-ui';
                    ctx.textAlign = 'center';
                    ctx.fillText('★', hx + 30 + Math.cos(a) * 40, hy - 60 + Math.sin(a) * 10);
                }
            if (d.action === 'breathe' && d.t < 0.9 && Math.random() < 0.4)
                parts.puff(d.x + d.face * (hx + 78), d.y + hy + 8, '#5a4a44', 8, 0.8);
            wingAt(part('dragon', 'wing', tint), 14, -30, 196, lift);
            ctx.restore();
            if (isLow(d) && Math.abs(d.x - g.giant.x) < 240)
                outlined(ctx, 'GRAB! (K)', d.x, d.y - DRAGON.h, '900 34px system-ui, sans-serif', '#ffd04a');
            return;
        }
        // the far wing
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(-10, -30);
        ctx.lineTo(-70, -30 - 110 * (0.5 + 0.5 * flap));
        ctx.lineTo(-130, -20 - 60 * flap);
        ctx.lineTo(-40, 0);
        ctx.closePath();
        ctx.fill();
        // tail
        ctx.strokeStyle = red;
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-60, 10);
        ctx.quadraticCurveTo(-140, 40 + Math.sin(clock * 3) * 20, -200, down ? 60 : 10);
        ctx.stroke();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(-200, (down ? 60 : 10) - 14);
        ctx.lineTo(-232, down ? 60 : 10);
        ctx.lineTo(-200, (down ? 60 : 10) + 14);
        ctx.fill();
        // body and belly
        ctx.fillStyle = red;
        ctx.beginPath();
        ctx.ellipse(0, 0, 95, 52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = belly;
        ctx.beginPath();
        ctx.ellipse(10, 20, 70, 26, 0, 0, Math.PI);
        ctx.fill();
        // legs
        ctx.fillStyle = dark;
        for (const lx of [-40, 40]) {
            ctx.beginPath();
            ctx.ellipse(lx, 45, 16, down ? 14 : 22, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        // neck and head
        ctx.strokeStyle = red;
        ctx.lineWidth = 34;
        const hx = 120, hy = down ? 10 : -60 + Math.sin(clock * 2) * 8;
        ctx.beginPath();
        ctx.moveTo(60, -20);
        ctx.quadraticCurveTo(110, -40, hx, hy);
        ctx.stroke();
        ctx.fillStyle = red;
        ctx.beginPath();
        ctx.ellipse(hx + 10, hy, 42, 26, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(hx - 10, hy - 20);
        ctx.lineTo(hx - 30, hy - 56);
        ctx.lineTo(hx + 4, hy - 26);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(hx + 6, hy - 22);
        ctx.lineTo(hx - 4, hy - 60);
        ctx.lineTo(hx + 20, hy - 24);
        ctx.fill();
        // eyes: glowing, or dizzy crosses when it is down
        if (down) {
            ctx.strokeStyle = '#ffe18a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(hx + 12, hy - 10);
            ctx.lineTo(hx + 22, hy);
            ctx.moveTo(hx + 22, hy - 10);
            ctx.lineTo(hx + 12, hy);
            ctx.stroke();
            for (let i = 0; i < 3; i++) {
                const a = clock * 4 + (i * Math.PI * 2) / 3;
                ctx.fillStyle = '#ffe18a';
                ctx.font = '700 20px system-ui';
                ctx.textAlign = 'center';
                ctx.fillText('★', hx + Math.cos(a) * 40, hy - 50 + Math.sin(a) * 10);
            }
        }
        else {
            ctx.fillStyle = d.action === 'breathe' && d.t < 0.9 ? '#fff6a0' : '#ffd84a';
            ctx.shadowColor = '#ffb347';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.ellipse(hx + 18, hy - 6, 7, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        // smoke from its nose while it draws breath
        if (d.action === 'breathe' && d.t < 0.9 && Math.random() < 0.4)
            parts.puff(d.x + d.face * (hx + 50), d.y + hy, '#5a4a44', 8, 0.8);
        // the near wing
        ctx.fillStyle = red;
        ctx.beginPath();
        ctx.moveTo(10, -30);
        ctx.lineTo(-30, -30 - 140 * (0.5 + 0.5 * flap));
        ctx.lineTo(-100, -10 - 80 * flap);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
        // in reach while swooping low: tell him what to do
        if (isLow(d) && Math.abs(d.x - g.giant.x) < 240)
            outlined(ctx, 'GRAB! (K)', d.x, d.y - DRAGON.h, '900 34px system-ui, sans-serif', '#ffd04a');
    }
    function drawHud(ctx) {
        const gi = g.giant;
        bar(ctx, 20, 18, 300, 'Strength', gi.hp, gi.max, gi.hp < 30 ? '#e2533a' : '#e8913a', gi.hurtT > 0.45);
        bar(ctx, 20, 54, 220, gi.invisible ? 'Sneak (on)' : 'Sneak', gi.energy, 100, gi.energy < 25 ? '#5a6f88' : '#58b8ff');
        ctx.fillStyle = 'rgba(0,0,0,.5)';
        roundRect(ctx, VIEW_W - 250, 18, 230, 66, 12);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Smashed: ${g.smashed}`, VIEW_W - 36, 44);
        ctx.fillStyle = '#8ff7ff';
        ctx.fillText(`Gems eaten: ${g.gemsEaten}`, VIEW_W - 36, 72);
        if (g.combo.n >= 2 && g.t - g.combo.t < 2.5) {
            const left = 1 - (g.t - g.combo.t) / 2.5;
            ctx.fillStyle = 'rgba(0,0,0,.5)';
            roundRect(ctx, VIEW_W - 250, 92, 230, 40, 12);
            ctx.fill();
            ctx.fillStyle = '#ffb347';
            ctx.font = '900 22px system-ui, sans-serif';
            ctx.fillText(`COMBO x${g.combo.n}`, VIEW_W - 36, 120);
            ctx.fillStyle = '#ffb347';
            ctx.fillRect(VIEW_W - 244, 126, 218 * left, 4);
        }
        const dr = g.dragon;
        if (dr && g.phase === 'boss') {
            const w = 560, x = (VIEW_W - w) / 2, y = VIEW_H - 56;
            ctx.fillStyle = 'rgba(0,0,0,.6)';
            roundRect(ctx, x - 6, y - 30, w + 12, 70, 12);
            ctx.fill();
            ctx.fillStyle = '#ffe9a8';
            ctx.font = '800 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(dr.action === 'grounded' ? 'The Dragon (DOWN! Punch it!)' : dr.angry ? 'The Dragon (CROSS!)' : 'The Dragon', VIEW_W / 2, y - 8);
            ctx.fillStyle = '#3a1a1a';
            roundRect(ctx, x, y, w, 22, 8);
            ctx.fill();
            ctx.fillStyle = dr.hurtT > 0 ? '#ffffff' : '#e0602a';
            roundRect(ctx, x, y, w * (dr.hp / dr.max), 22, 8);
            ctx.fill();
        }
        const b = g.boss;
        if (b && g.phase === 'boss') {
            const w = 560, x = (VIEW_W - w) / 2, y = VIEW_H - 56;
            ctx.fillStyle = 'rgba(0,0,0,.6)';
            roundRect(ctx, x - 6, y - 30, w + 12, 70, 12);
            ctx.fill();
            ctx.fillStyle = '#ffe9a8';
            ctx.font = '800 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(b.frantic ? 'The Clockwork Colossus (WOUND UP!)' : b.angry ? 'The Clockwork Colossus (ANGRY!)' : 'The Clockwork Colossus', VIEW_W / 2, y - 8);
            if (b.open > 0) {
                ctx.fillStyle = '#ffef6a';
                ctx.font = '900 18px system-ui, sans-serif';
                ctx.fillText('The clock is open: hits count double!', VIEW_W / 2, y - 34);
            }
            ctx.fillStyle = '#3a1a1a';
            roundRect(ctx, x, y, w, 22, 8);
            ctx.fill();
            ctx.fillStyle = b.hurtT > 0 ? '#ffffff' : '#d63a2a';
            roundRect(ctx, x, y, w * (b.hp / b.max), 22, 8);
            ctx.fill();
        }
        if (g.banner) {
            ctx.globalAlpha = Math.min(1, g.banner.t * 2);
            // a long banner shrinks to fit the screen
            ctx.font = '900 40px system-ui, sans-serif';
            const wide = ctx.measureText(g.banner.text).width, size = wide > VIEW_W - 80 ? Math.max(22, Math.floor(40 * (VIEW_W - 80) / wide)) : 40;
            outlined(ctx, g.banner.text, VIEW_W / 2, 170, `900 ${size}px system-ui, sans-serif`, '#ffd04a');
            ctx.globalAlpha = 1;
        }
        if (keyStrip && g.phase === 'town' && g.t < 14) {
            ctx.fillStyle = 'rgba(0,0,0,.45)';
            roundRect(ctx, VIEW_W / 2 - 330, VIEW_H - 62, 660, 40, 12);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = '600 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('← → walk   ↑ jump   J punch   K grab / throw   L invisible   P pause', VIEW_W / 2, VIEW_H - 36);
        }
        if (g.phase === 'boss' && g.boss && g.boss.action === 'roar') {
            ctx.fillStyle = '#fff';
            ctx.font = '600 20px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Throw rocks to knock its armour off! Throws count double when the clock opens! Jump the shock waves!', VIEW_W / 2, 220);
        }
        // the challenge run and the upgrade, under the bars; the speed run's clock for the whole game
        const run = RUNS.find((r) => r.id === g.run);
        let y = 104;
        ctx.textAlign = 'left';
        ctx.font = '700 16px system-ui, sans-serif';
        if (run && run.id !== 'normal') {
            const total = timeBase + g.t, late = run.id === 'speed' && total > SPEED_PAR, lost = run.id === 'unseen' && (g.alarms > 0 || alarmsBefore > 0);
            const text = run.id === 'speed' ? `Speed run ${clockText(total)} / ${clockText(SPEED_PAR)}` : lost ? `${run.name}: seen!` : run.name;
            ctx.fillStyle = 'rgba(0,0,0,.5)';
            roundRect(ctx, 20, y - 16, ctx.measureText(text).width + 28, 26, 9);
            ctx.fill();
            ctx.fillStyle = late || lost ? '#ff8a6a' : '#ffd04a';
            ctx.fillText(text, 34, y + 3);
            y += 32;
        }
        if (g.day === 'gems') {
            const text = '💎 Gem day: extra gems!';
            ctx.fillStyle = 'rgba(0,0,0,.5)';
            roundRect(ctx, 20, y - 16, ctx.measureText(text).width + 28, 26, 9);
            ctx.fill();
            ctx.fillStyle = '#8ff7ff';
            ctx.fillText(text, 34, y + 3);
            y += 32;
        }
        const up = UPGRADES.find((u) => u.id === g.upgrade);
        if (up) {
            const text = `💎 ${up.name}`;
            ctx.fillStyle = 'rgba(0,0,0,.5)';
            roundRect(ctx, 20, y - 16, ctx.measureText(text).width + 28, 26, 9);
            ctx.fill();
            ctx.fillStyle = '#8ff7ff';
            ctx.fillText(text, 34, y + 3);
        }
    }
    return {
        onEvent, draw,
        setDrawings(d) { drawings = d; },
        setClips(c) { clips = c; },
        setSkin(s) { skin = s; },
        setPainted,
        setKeyStrip(on) { keyStrip = on; },
        say(text, color = '#ffd04a') { if (g)
            word(g.giant.x, g.giant.y - GIANT_H - 60, text, color, 44, 2); },
        setTimeBase(t) { timeBase = t; alarmsBefore = g?.alarms ?? 0; },
    };
}
/**
 * The title's backdrop: the painted poster (the giant facing the Colossus) with a slow drift, and the skin row under
 * the host's card. Until the poster loads, the town with the giant striding on the spot.
 */
export function makeTitleArt(row) {
    const view = makeView(null);
    const scene = newGame(3);
    scene.banner = null;
    scene.foes = [];
    const plate = art();
    return (ctx, clock) => {
        if (ready(plate.title)) {
            const im = plate.title, z = 1.06 + Math.sin(clock * 0.15) * 0.03;
            const w = VIEW_W * z, h = (im.naturalHeight / im.naturalWidth) * w;
            ctx.drawImage(im, (VIEW_W - w) / 2 + Math.sin(clock * 0.11) * 14, (VIEW_H - h) / 2, w, h);
        }
        else {
            scene.giant.x = 300;
            scene.giant.walk = clock * 3;
            scene.cam = 0;
            scene.shake = 0;
            view.draw(ctx, scene, clock, false);
        }
        row?.(ctx, clock);
    };
}
/** Today's hat (days.ts) on the giant's head: (x, y) is the top of his head in his own drawing frame. */
export function drawHat(ctx, hat, x, y, clock) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    if (hat === 'party') {
        // a striped cone with spots and a bobbing pom-pom
        ctx.rotate(-0.12);
        ctx.fillStyle = '#ff5ad6';
        ctx.beginPath();
        ctx.moveTo(-24, 4);
        ctx.lineTo(0, -60);
        ctx.lineTo(24, 4);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#ffd04a';
        for (let i = 0; i < 4; i++)
            ctx.fillRect(-30, -50 + i * 16, 60, 6);
        ctx.restore();
        ctx.strokeStyle = '#2a1a10';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-24, 4);
        ctx.lineTo(0, -60);
        ctx.lineTo(24, 4);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#8ff7ff';
        ctx.beginPath();
        ctx.arc(0, -62 + Math.sin(clock * 6) * 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    else if (hat === 'crown') {
        ctx.fillStyle = '#ffd04a';
        ctx.strokeStyle = '#8a6408';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-28, 4);
        ctx.lineTo(-28, -22);
        ctx.lineTo(-16, -8);
        ctx.lineTo(-6, -30);
        ctx.lineTo(4, -8);
        ctx.lineTo(16, -30);
        ctx.lineTo(24, -8);
        ctx.lineTo(30, -24);
        ctx.lineTo(30, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 8;
        for (const [gx, col] of [[-16, '#e2453a'], [2, '#3a8ae0'], [20, '#5bb04a']]) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(gx, -6, 4.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.shadowBlur = 0;
        const tw = 0.5 + 0.5 * Math.sin(clock * 3);
        ctx.fillStyle = `rgba(255,255,255,${tw})`;
        ctx.beginPath();
        ctx.arc(-6, -30, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (hat === 'pirate') {
        // a black tricorn with a gold edge and a white star
        ctx.fillStyle = '#1e1a22';
        ctx.strokeStyle = '#d9b44a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-40, 2);
        ctx.quadraticCurveTo(-30, -14, -20, -26);
        ctx.quadraticCurveTo(0, -44, 20, -26);
        ctx.quadraticCurveTo(30, -14, 42, 2);
        ctx.quadraticCurveTo(0, -10, -40, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 3.5 : 8;
            ctx.lineTo(Math.cos(a) * r, -20 + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
    }
    else {
        // a big flower growing out of the moss on his head
        const sway = Math.sin(clock * 2) * 0.15;
        ctx.rotate(sway);
        ctx.strokeStyle = '#3f8a2a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.quadraticCurveTo(-6, -18, 2, -36);
        ctx.stroke();
        ctx.fillStyle = '#5bb04a';
        ctx.beginPath();
        ctx.ellipse(-8, -14, 8, 4, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(2, -42);
        ctx.fillStyle = '#ff8fd8';
        for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + clock * 0.4;
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * 11, Math.sin(a) * 11, 9, 6, a, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = '#ffd04a';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
