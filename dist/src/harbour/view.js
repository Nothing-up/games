import { Camera } from '../engine/camera.js';
import { Particles, bar, outlined, roundRect, stone } from '../engine/kit.js';
import { Spring, Squash, breathe, easeInOut, easeOut, easeOutBack, strike } from '../engine/tween.js';
import { drawFit, part, puppetReady } from '../rockgiant/puppets.js';
import { SKINS } from '../rockgiant/skins.js';
import { ComicWords } from '../rockgiant/words.js';
import { CHARGE_TIME, DOCK_EDGE, FLOAT_LIFE, GIANT_H, GROUND, H, INKY, ROAR_FULL, SEA_Y, W, WAVES, afloat, flagship, inSight, roarFull, shipBox, } from './sim.js';
export const SOUNDS = ['splash-1', 'splash-2', 'splash-3', 'hit_wood-1', 'hit_wood-2', 'hit_wood-3', 'cannon_small-1', 'cannon_small-2', 'cannon_large-1', 'explosion-1', 'musket-1', 'musket-2', 'coins-1', 'gulls-1', 'sea-1', 'mast-1', 'groan-1', 'bell-1'];
const HARBOUR_SONG = {
    bpm: 120,
    tracks: [
        { kind: 'drums', vol: 0.45, steps: 'k . h . s . h h k . h . s . h .' },
        { kind: 'melody', wave: 'triangle', vol: 0.15, steps: 'G2 - . G2 . . D2 . G2 - . B2 . . A2 . E2 - . E2 . . B1 . C2 - . D2 . . G1 .' },
        { kind: 'melody', wave: 'square', vol: 0.035, steps: 'D4 . G4 . B4 . G4 . A4 . F#4 . D4 . . . E4 . G4 . C5 . B4 . A4 . G4 . F#4 . . .' },
    ],
};
const BOSS_SONG = {
    bpm: 140,
    tracks: [
        { kind: 'drums', vol: 0.55, steps: 'k . k h s . k h k . k h s h s s' },
        { kind: 'melody', wave: 'sawtooth', vol: 0.08, steps: 'D2 . D2 . F2 . D2 . G#2 . G2 . F2 . C2 . D2 . D2 . F2 . D2 . A#2 . A2 . G#2 . G2 .' },
    ],
};
const STONE = SKINS.find((s) => s.id === 'stone') ?? SKINS[0];
const GOLD = '#ffd54a';
export function makeView(audio, voice) {
    const parts = new Particles(GROUND + 10);
    const words = new ComicWords();
    const cam = new Camera(W, H);
    const squash = new Squash();
    const inkySquash = new Squash();
    const inkyBob = new Spring(0, 90, 7);
    const armReach = [0, 1, 2].map(() => new Spring(0, 160, 13));
    let last = -1;
    let clock = 0;
    let song = null;
    let seaLoop = false;
    let introDone = false;
    let flagDownAt = -1;
    let teamAt = -9, teamN = 0;
    let roarSaidAt = -99;
    const said = new Set();
    /** The starfish popped in after a win: where, and when. */
    const stars = [];
    let g;
    const take = (keys, o = {}) => {
        const ready = keys.filter((k) => audio?.has(k));
        return ready.length > 0 && Boolean(audio?.playAny(ready, o));
    };
    const talk = (id, skippable = false) => voice?.say(id, { skippable });
    /** Say a line the first time only. */
    const once = (id, skippable = false) => { if (said.has(id))
        return false; said.add(id); talk(id, skippable); return true; };
    /** A comic word: merged with the same word near it, capped, and kept off the giant's face (rockgiant/words.ts). */
    const word = (x, y, text, color = '#ffd04a', size = 34, prio, key) => {
        // kept on the screen: a word by Inky in the corner would run off the edge
        const half = (text.length + 3) * size * 0.33 + 12; // room for a count ("×3")
        return words.add(Math.max(half, Math.min(W - half, x)), Math.max(size + 10, y), text, color, size, prio ?? (size >= 40 ? 2 : size <= 28 ? 0 : 1), key ?? text);
    };
    function sound(e) {
        const a = audio;
        if (!a)
            return;
        const rate = 0.85 + Math.random() * 0.3;
        switch (e.type) {
            case 'punch':
                if (!take(['hit_wood-1', 'hit_wood-2', 'hit_wood-3'], { gain: 0.8, rate: 0.7 }))
                    a.noise(0.12, 0.35, 900);
                a.tone(90, 0.18, 'square', 0.2, 0.5);
                break;
            case 'bigPunch':
                take(['hit_wood-1', 'hit_wood-3'], { gain: 1, rate: 0.55 });
                a.tone(70, 0.35, 'square', 0.28, 0.4);
                a.noise(0.3, 0.45, 700);
                break;
            case 'whoosh':
            case 'swing':
            case 'throw':
            case 'inkyThrow':
            case 'passBack':
                a.noise(0.18, 0.14, 2200);
                break;
            case 'superThrow':
                a.noise(0.3, 0.25, 3200);
                a.tone(300, 0.35, 'triangle', 0.2, 3);
                break;
            case 'aimSwat':
                a.tone(500, 0.2, 'triangle', 0.18, 2);
                break;
            case 'charged':
                a.tone(440, 0.25, 'triangle', 0.18, 2.2);
                a.tone(1320, 0.15, 'triangle', 0.12, 0, 0.2);
                break;
            case 'dive':
                a.tone(600, 0.25, 'sine', 0.2, 0.3);
                break;
            case 'pound':
                a.tone(38, 0.8, 'sine', 0.7, 0.5);
                a.noise(0.6, 0.55, 260);
                take(['explosion-1'], { gain: 0.35, rate: 0.6 });
                break;
            case 'poundWave':
                take(['splash-1', 'splash-2', 'splash-3'], { gain: 1.2, rate: 0.6 });
                break;
            case 'crack':
                if (!take(['hit_wood-1', 'hit_wood-2'], { gain: 0.5, rate }))
                    a.noise(0.18, 0.3, 1500);
                break;
            case 'collapse':
                if (!take(['mast-1', 'groan-1'], { gain: 0.9 }))
                    a.noise(0.9, 0.6, 500);
                a.tone(55, 0.8, 'sine', 0.5, 0.5);
                break;
            case 'knock':
                a.tone(520, 0.2, 'triangle', 0.18, 1.8);
                break;
            case 'stomp':
                a.tone(45, 0.5, 'sine', 0.6, 0.6);
                a.noise(0.4, 0.4, 300);
                break;
            case 'jump':
                a.tone(120, 0.15, 'sine', 0.2, 1.5);
                break;
            case 'grab':
            case 'pluck':
                a.tone(200, 0.1, 'square', 0.12, 0.8);
                break;
            case 'catch':
                a.tone(260, 0.12, 'sine', 0.2, 1.6);
                take(['splash-3'], { gain: 0.35, rate: 1.4 });
                break;
            case 'thud':
                a.tone(70, 0.15, 'sine', 0.3, 0.6);
                break;
            case 'bang':
                if (!take(['musket-1', 'musket-2'], { gain: 0.45, rate }))
                    a.noise(0.12, 0.25, 4000);
                break;
            case 'boom':
                if (!take(['cannon_small-1', 'cannon_small-2'], { gain: 0.45, rate })) {
                    a.tone(60, 0.35, 'sine', 0.35, 0.5);
                    a.noise(0.3, 0.3, 600);
                }
                break;
            case 'blast':
                if (!take(['explosion-1'], { gain: 0.4, rate: 1.2 }))
                    a.noise(0.45, 0.45, 700);
                break;
            case 'splash':
                take(['splash-1', 'splash-2', 'splash-3'], { gain: e.big === 2 ? 1.2 : 0.7, rate: e.big === 2 ? 0.7 : rate });
                break;
            case 'bubble':
                a.tone(360, 0.12, 'sine', 0.08, 1.6);
                a.tone(520, 0.1, 'sine', 0.06, 1.6, 0.08);
                break;
            case 'swat':
                a.noise(0.15, 0.3, 3000);
                a.tone(700, 0.12, 'triangle', 0.2, 1.6);
                break;
            case 'slap':
                a.noise(0.2, 0.4, 1200);
                a.tone(160, 0.18, 'sine', 0.3, 0.7);
                break;
            case 'shipHit':
            case 'clang':
                take(['hit_wood-1', 'hit_wood-3'], { gain: 0.8, rate: 0.6 });
                break;
            case 'sink':
                take(['splash-1', 'splash-2'], { gain: 1.3, rate: 0.6 });
                take(['groan-1'], { gain: 0.5, rate: 1.3 });
                break;
            case 'teamUp':
                take(['explosion-1'], { gain: 0.6, rate: 0.8 });
                a.jingle([[659, 0.08], [880, 0.08], [1319, 0.22]], 'square', 0.12);
                break;
            case 'roarReady':
                a.tone(880, 0.15, 'triangle', 0.2);
                a.tone(1320, 0.25, 'triangle', 0.2, 0, 0.12);
                break;
            case 'superRoar':
                a.tone(90, 1.1, 'sawtooth', 0.32, 0.55);
                a.tone(140, 0.9, 'square', 0.12, 0.5);
                a.noise(1, 0.5, 500);
                break;
            case 'reel':
                take(['groan-1'], { gain: 0.8, rate: 0.8 });
                break;
            case 'golden':
                if (!take(['coins-1'], { gain: 0.5, rate: 1.2 }))
                    a.tone(990, 0.15, 'triangle', 0.25);
                a.tone(1480, 0.2, 'triangle', 0.18, 0, 0.1);
                break;
            case 'flagshipDown':
                take(['cannon_large-1'], { gain: 0.8, rate: 0.6 });
                take(['groan-1', 'mast-1'], { gain: 1 });
                a.noise(2, 0.5, 400);
                break;
            case 'gem':
            case 'goldGem':
                if (!take(['coins-1'], { gain: 0.35, rate: e.type === 'goldGem' ? 1.2 : 1.5 }))
                    a.tone(880, 0.12, 'triangle', 0.25);
                a.tone(1320, 0.18, 'triangle', 0.22, 0, 0.07);
                break;
            case 'gemToss':
                a.tone(990, 0.1, 'triangle', 0.18, 1.4);
                break;
            case 'hurt':
                a.tone(160, 0.25, 'sawtooth', 0.15, 0.5);
                break;
            case 'poke':
                a.tone(900, 0.06, 'square', 0.08);
                break;
            case 'wiggle':
                a.tone(300 + Math.random() * 200, 0.12, 'sine', 0.12, 1.5);
                break;
            case 'wave':
                take(['bell-1'], { gain: 0.6 });
                break;
            case 'landing':
                a.noise(0.3, 0.25, 900);
                break;
            case 'bossIntro':
                take(['bell-1'], { gain: 0.8, rate: 0.7 });
                a.tone(70, 1.4, 'sawtooth', 0.22, 0.7);
                break;
            case 'starfish':
                a.tone(1047 + (e.big || 1) * 120, 0.18, 'triangle', 0.2);
                a.tone(1568 + (e.big || 1) * 120, 0.22, 'triangle', 0.14, 0, 0.09);
                break;
            case 'win':
                a.music.stop();
                song = null;
                a.jingle([[523, 0.16], [659, 0.16], [784, 0.16], [1047, 0.5]]);
                break;
            case 'lose':
                a.music.stop();
                song = null;
                a.jingle([[392, 0.22], [330, 0.22], [262, 0.5]]);
                break;
        }
    }
    function speech(e) {
        switch (e.type) {
            case 'wave':
                talk(e.big === 1 ? 'ships' : 'moreShips');
                break;
            case 'swat':
                if (g.superT <= 0)
                    talk('swat', true);
                break;
            case 'sink':
                if (g.stats.sunk === 1)
                    talk('firstSink');
                else if (g.superT <= 0)
                    talk('sunk', true);
                break;
            case 'gemToss':
                talk('gemToss', true);
                break;
            case 'teamUp':
                if (!once('teamUpFirst'))
                    talk('teamUp', true);
                break;
            case 'roarReady':
                roarSaidAt = clock;
                talk('roarReady');
                break;
            case 'superRoar':
                talk('superRoar', true);
                break;
            case 'golden':
                talk('golden', true);
                break;
            case 'floatUp':
                if (g.stats.flings === 0 && g.ships.some(inSight))
                    once('floatHint', true);
                break;
            case 'superThrow':
                talk('superThrow', true);
                break;
            case 'passBack':
                talk('passBack', true);
                break;
            case 'bigPunch':
                talk('superPunch', true);
                break;
            case 'pound':
                talk('pound', true);
                break;
            case 'bossIntro':
                talk('flagship');
                break;
            case 'flagshipDown':
                talk('flagshipDown');
                break;
            case 'win':
                talk('win');
                break;
            case 'starfish':
                if (e.big === 1)
                    talk('starfish');
                break;
            case 'lose':
                talk('lose');
                break;
        }
    }
    const BIG = ['CRASH!', 'KABOOM!', 'SMASH!', 'CRUNCH!'];
    function onEvent(e, game) {
        g = game;
        sound(e);
        speech(e);
        switch (e.type) {
            case 'punch':
                parts.burst(8, e.x, e.y, 'dust', '#cbb89a', 220, 14, 0.5);
                cam.shake(0.12);
                break;
            case 'bigPunch':
                parts.burst(16, e.x, e.y, 'dust', '#e8d8b0', 340, 18, 0.6);
                parts.burst(10, e.x, e.y, 'spark', '#ffe18a', 300, 6, 0.4);
                word(e.x, e.y - 50, 'SUPER PUNCH!', '#ffe18a', 44);
                cam.shake(0.3);
                cam.zoomPunch(0.4, e.x, e.y);
                break;
            case 'charged':
                parts.burst(10, e.x, e.y, 'spark', '#ffe18a', 160, 6, 0.4);
                word(e.x, e.y - 20, 'READY!', '#ffe18a', 26, 0);
                break;
            case 'dive':
                squash.stretch(1);
                break;
            case 'pound':
                parts.burst(30, e.x, GROUND, 'dust', '#c9b896', 420, 26, 1, 60);
                parts.burst(14, e.x, GROUND, 'chunk', '#857058', 380, 9, 1, 300);
                word(e.x, GROUND - 230, 'KA-THOOM!', '#ffd04a', 48);
                squash.hit(1.3);
                cam.shake(0.5);
                cam.rumble(0.6, 200);
                cam.zoomPunch(0.4, e.x, GROUND - 100);
                break;
            case 'poundWave':
                parts.burst(28, e.x, SEA_Y, 'spark', '#e8f6ff', 420, 7, 1, 340);
                word(e.x + 80, SEA_Y - 120, 'WHOOSH!', '#bfe9ff', 36);
                break;
            case 'crack':
                parts.burst(6, e.x, e.y, 'chunk', '#8d6b4a', 300, 9, 0.9, 150);
                break;
            case 'collapse':
                parts.burst(28, e.x, GROUND - 30, 'dust', '#bfae90', 300, 30, 1.2, 60);
                parts.burst(22, e.x, e.y, 'chunk', '#7a5a3a', 450, 12, 1.4, 250);
                word(e.x, e.y - 60, BIG[Math.floor(Math.random() * BIG.length)], '#ffd04a', 44, 2, 'collapse');
                cam.shake(0.45);
                cam.zoomPunch(0.6, e.x, e.y);
                cam.rumble(0.6, 220);
                break;
            case 'knock':
                parts.burst(5, e.x, e.y, 'spark', '#fff2a8', 200, 5, 0.3);
                word(e.x, e.y - 30, Math.random() < 0.5 ? 'WHEE!' : 'YIKES!', '#ffffff', 28, 0, 'whee');
                break;
            case 'stomp':
                parts.burst(18, e.x, GROUND, 'dust', '#c9b896', 320, 22, 0.8, 40);
                word(e.x, GROUND - 210, 'STOMP!');
                squash.hit(1);
                cam.shake(0.3);
                cam.rumble(0.4, 120);
                break;
            case 'jump':
                squash.stretch(0.8);
                break;
            case 'splash':
                parts.burst(e.big === 2 ? 26 : 14, e.x, SEA_Y, 'spark', '#e8f6ff', 360, 6, 0.9, 260);
                if (e.big === 2)
                    word(e.x, SEA_Y - 80, 'SPLOOSH!', '#bfe9ff');
                break;
            case 'bubble':
                parts.burst(5, e.x, SEA_Y, 'spark', '#e8f6ff', 80, 4, 0.6, 100);
                break;
            case 'floatUp':
                parts.burst(6, e.x, SEA_Y, 'spark', '#e8f6ff', 120, 4, 0.5, 120);
                break;
            case 'catch':
                parts.burst(8, e.x, e.y, 'spark', '#e8f6ff', 200, 5, 0.5, 160);
                word(e.x, e.y - 50, 'GOT IT!', '#d8ff40', 28, 0);
                inkyBob.kick(40);
                break;
            case 'inkyThrow':
                parts.burst(6, e.x, e.y, 'spark', '#d8ff40', 180, 5, 0.4);
                inkySquash.stretch(0.5);
                break;
            case 'passBack':
                parts.burst(6, e.x, e.y, 'spark', '#8ff7ff', 180, 5, 0.4);
                word(e.x - 80, e.y - 50, 'CATCH, RUMBLE!', '#8ff7ff', 30);
                inkySquash.stretch(0.5);
                break;
            case 'superThrow':
                parts.burst(14, e.x, e.y, 'spark', '#ffe18a', 300, 7, 0.5);
                word(e.x - 60, e.y - 70, 'SUPER THROW!', GOLD, 46);
                inkySquash.stretch(1);
                cam.shake(0.2);
                break;
            case 'aimSwat':
                word(e.x, e.y - 40, 'AIMED!', '#d8ff40', 28, 0);
                break;
            case 'swat':
                parts.burst(10, e.x, e.y, 'spark', '#d8ff40', 300, 6, 0.4);
                word(e.x, e.y - 30, 'SWAT!', '#d8ff40', 30, 1);
                cam.shake(0.15);
                break;
            case 'slap':
                parts.burst(12, e.x, e.y, 'spark', '#e8f6ff', 300, 6, 0.5, 200);
                word(e.x, e.y - 50, 'SLAP!', '#d8ff40', 30, 1);
                cam.shake(0.18);
                break;
            case 'shipHit':
            case 'clang':
                parts.burst(10, e.x, e.y, 'chunk', '#6a4424', 320, 8, 0.8, 200);
                if ((e.big || 0) >= 10)
                    word(e.x, e.y - 60, 'BONK!', '#ffd04a', 34, 1);
                cam.zoomPunch(0.3, e.x, e.y);
                break;
            case 'sink':
                parts.burst(26, e.x, SEA_Y, 'spark', '#e8f6ff', 380, 7, 1, 280);
                word(e.x, SEA_Y - 120, 'GLUG GLUG!', '#bfe9ff');
                cam.shake(0.3);
                break;
            case 'teamUp':
                // both brothers on one ship: the biggest word there is, and a count
                teamAt = clock;
                teamN = e.big || 1;
                parts.burst(36, e.x, e.y + 60, 'spark', GOLD, 520, 9, 1, 200);
                parts.burst(20, e.x, e.y + 60, 'chunk', '#6a4424', 460, 10, 1.2, 260);
                word(e.x, e.y, 'TEAM-UP!', GOLD, 64, 2, 'teamUp');
                cam.shake(0.5);
                cam.zoomPunch(0.8, e.x, e.y + 60);
                cam.rumble(0.5, 200);
                break;
            case 'roarReady':
                word(INKY.x - 90, INKY.y - 260, 'ROAR READY!', GOLD, 44, 2);
                inkyBob.kick(80);
                break;
            case 'superRoar':
                word(INKY.x - 200, INKY.y - 300, 'SUPER ROAR!', GOLD, 72, 2);
                inkySquash.hit(1.4);
                cam.shake(0.9);
                cam.zoomPunch(1, INKY.x - 200, INKY.y - 150);
                cam.rumble(0.9, 500);
                break;
            case 'reel':
                word(e.x, e.y - 60, 'WOBBLE!', '#ffffff', 40, 2);
                break;
            case 'golden':
                parts.burst(16, e.x, e.y, 'spark', GOLD, 280, 7, 0.8, 120);
                word(e.x, e.y - 50, 'GOLDEN SAILOR!', GOLD, 40, 2);
                break;
            case 'flagshipDown':
                parts.burst(50, e.x, SEA_Y - 80, 'chunk', '#5a3a1e', 600, 14, 1.8, 300);
                cam.shake(0.9);
                cam.slowMo(0.35, 1.6);
                cam.zoomPunch(1, e.x, SEA_Y - 80);
                cam.rumble(1, 600);
                flagDownAt = clock;
                break;
            case 'blast':
                parts.burst(14, e.x, e.y, 'smoke', '#55504a', 160, 26, 0.9);
                parts.burst(10, e.x, e.y, 'spark', '#ffb14a', 300, 6, 0.4);
                cam.shake(0.2);
                break;
            case 'boom':
                parts.burst(8, e.x, e.y, 'smoke', '#6d6a66', 90, 18, 0.8);
                break;
            case 'bang':
                parts.burst(4, e.x, e.y, 'smoke', '#d8d8d8', 60, 8, 0.5);
                break;
            case 'gem':
                parts.burst(10, e.x, e.y, 'spark', '#8ff7ff', 220, 6, 0.6);
                word(e.x, e.y - 30, '+6', '#8ff7ff', 26, 0, '+gem');
                break;
            case 'goldGem':
                parts.burst(14, e.x, e.y, 'spark', GOLD, 240, 7, 0.7);
                word(e.x, e.y - 30, '+12', GOLD, 30, 1, '+gold');
                break;
            case 'gemToss':
                word(e.x - 60, e.y - 100, 'Catch!', '#8ff7ff', 28, 0);
                break;
            case 'hurt':
                parts.burst(6, g.giant.x, g.giant.y - GIANT_H / 2, 'chunk', '#8a8070', 260, 8, 0.7, 120);
                squash.hit(0.4);
                cam.shake(0.25);
                cam.rumble(0.3, 90);
                break;
            case 'wiggle':
                inkyBob.kick(60);
                parts.burst(4, e.x, e.y, 'spark', '#d8ff40', 120, 5, 0.4);
                break;
            case 'poke':
                word(e.x, e.y - 20, 'poke!', '#ffffff', 24, 0);
                break;
            case 'pluck':
                word(e.x, e.y - 40, 'PLUCK!', '#d8ff40', 28, 0);
                break;
            case 'bossIntro':
                cam.intro("THE ADMIRAL'S FLAGSHIP", 'Throw things! Swat the cannonballs! Slap the ship!', 3);
                break;
            case 'starfish':
                stars.push({ x: e.x, y: e.y, at: clock });
                parts.burst(18, e.x, e.y, 'spark', '#ffb35a', 300, 7, 0.8);
                break;
        }
    }
    // ---- drawing -----------------------------------------------------------------------------------------------------
    function draw(ctx, game, now, hud = true) {
        if (game !== g) {
            stars.length = 0;
            said.clear();
        }
        g = game;
        clock = now;
        const real = last < 0 ? 0 : Math.min(0.1, Math.max(0, now - last));
        last = now;
        cam.update(real);
        const dt = real * cam.timeScale;
        parts.update(dt);
        squash.step(real);
        inkySquash.step(real);
        inkyBob.step(real);
        words.update(dt, g.phase === 'lost' ? null : faceOf());
        if (hud && audio?.ctx) {
            const want = g.phase === 'boss' ? BOSS_SONG : g.phase === 'waves' ? HARBOUR_SONG : null;
            if (want && want !== song) {
                song = want;
                audio.music.play(want, 0.28);
            }
            if (!seaLoop && audio.has('sea-1')) {
                seaLoop = Boolean(audio.play('sea-1', { gain: 0.18, rate: 0.9, loop: true }));
            }
            if (!introDone) {
                introDone = true;
                talk(g.phase === 'boss' ? 'flagship' : 'intro');
            }
            // the roar full and not used: say so again now and then (the hand points at Inky meanwhile)
            if (roarFull(g) && clock - roarSaidAt > 15 && (g.phase === 'waves' || g.phase === 'boss')) {
                roarSaidAt = clock;
                talk('roarReady', true);
            }
        }
        // a little screen shake from the rules' own big moments too
        if (g.shake > 6)
            cam.shake(g.shake / 120);
        cam.apply(ctx);
        drawSky(ctx);
        drawSea(ctx, false);
        for (const s of g.ships)
            drawShip(ctx, s);
        for (const t of g.things)
            if (t.state === 'float')
                drawFloat(ctx, t);
        drawSea(ctx, true);
        drawDock(ctx);
        for (const b of g.buildings)
            drawBuilding(ctx, b);
        for (const m of g.gems)
            drawGem(ctx, m.x, m.y, m.t, !!m.gold);
        for (const t of g.things)
            if (t.state !== 'held' && t.state !== 'float')
                drawThing(ctx, t);
        for (const f of g.foes)
            drawFoe(ctx, f);
        drawGiant(ctx);
        drawInky(ctx);
        drawHeld(ctx);
        for (const s of g.shots)
            drawShot(ctx, s.kind, s.x, s.y, s.vx, s.vy, s.swatted);
        parts.draw(ctx);
        words.draw(ctx);
        ctx.restore();
        if (hud) {
            drawHud(ctx);
            drawShowHow(ctx);
        }
        if (g.phase === 'won')
            drawCelebration(ctx);
        cam.drawOverlay(ctx);
    }
    /** Rumble's face, which small words slide off. */
    function faceOf() {
        const gi = g.giant, fx = gi.x + gi.face * 26;
        return { x0: fx - 46, y0: gi.y - 205, x1: fx + 46, y1: gi.y - 135 };
    }
    function drawSky(ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, SEA_Y);
        const boss = g.phase === 'boss';
        sky.addColorStop(0, boss ? '#2b2a52' : '#3f6fb0');
        sky.addColorStop(0.6, boss ? '#a05a4a' : '#f0a86a');
        sky.addColorStop(1, boss ? '#e08a50' : '#ffd99a');
        ctx.fillStyle = sky;
        ctx.fillRect(-40, -40, W + 80, SEA_Y + 60);
        ctx.fillStyle = 'rgba(255,240,190,.75)';
        ctx.beginPath();
        ctx.arc(1000, 170, 60, 0, Math.PI * 2);
        ctx.fill();
        // far hills and a far town across the bay
        ctx.fillStyle = boss ? '#4a3a5a' : '#7f8fa8';
        ctx.beginPath();
        ctx.moveTo(-40, SEA_Y);
        for (let x = -40; x <= W + 40; x += 40)
            ctx.lineTo(x, SEA_Y - 70 - 40 * Math.sin(x * 0.006 + 1) - 20 * Math.sin(x * 0.017));
        ctx.lineTo(W + 40, SEA_Y);
        ctx.fill();
        // gulls
        ctx.strokeStyle = 'rgba(40,40,50,.7)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const x = (i * 330 + clock * (24 + i * 6)) % (W + 100) - 50, y = 110 + i * 34 + Math.sin(clock * 2 + i) * 8;
            const f = Math.sin(clock * 8 + i) * 5;
            ctx.beginPath();
            ctx.moveTo(x - 12, y - f);
            ctx.quadraticCurveTo(x - 5, y - 6, x, y);
            ctx.quadraticCurveTo(x + 5, y - 6, x + 12, y - f);
            ctx.stroke();
        }
    }
    function wave(x, layer) { return Math.sin(x * 0.02 + clock * (1.6 + layer * 0.4) + layer) * (4 + layer * 2) + Math.sin(x * 0.047 - clock * 2.2) * 2; }
    function drawSea(ctx, front) {
        const top = SEA_Y + (front ? 10 : -6);
        ctx.fillStyle = front ? 'rgba(30,80,130,.78)' : '#2f6f9f';
        ctx.beginPath();
        ctx.moveTo(DOCK_EDGE - 20, H + 40);
        for (let x = DOCK_EDGE - 20; x <= W + 40; x += 16)
            ctx.lineTo(x, top + wave(x, front ? 1 : 0));
        ctx.lineTo(W + 40, H + 40);
        ctx.fill();
        if (front) {
            ctx.strokeStyle = 'rgba(232,246,255,.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let x = DOCK_EDGE - 20; x <= W + 40; x += 16) {
                const y = top + wave(x, 1);
                if (x === DOCK_EDGE - 20)
                    ctx.moveTo(x, y);
                else
                    ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
    }
    function drawDock(ctx) {
        ctx.fillStyle = '#6b5a45';
        ctx.fillRect(-40, GROUND, DOCK_EDGE + 40, H - GROUND + 40);
        ctx.fillStyle = '#857058';
        ctx.fillRect(-40, GROUND, DOCK_EDGE + 40, 14);
        ctx.fillStyle = '#5a4a39';
        for (let x = -40; x < DOCK_EDGE; x += 46)
            for (let row = 0; row < 4; row++) {
                roundRect(ctx, x + (row % 2 ? 23 : 0) + 3, GROUND + 22 + row * 26, 38, 18, 6);
                ctx.fill();
            }
        // the quay's edge, posts and a coil of rope
        ctx.fillStyle = '#4a3a2a';
        ctx.fillRect(DOCK_EDGE - 14, GROUND, 18, H - GROUND + 40);
        for (const px of [DOCK_EDGE - 90, DOCK_EDGE - 30]) {
            ctx.fillStyle = '#3a2a1e';
            roundRect(ctx, px, GROUND - 26, 16, 30, 5);
            ctx.fill();
        }
    }
    function drawBuilding(ctx, b) {
        const shake = b.hitT > 0 ? (Math.random() - 0.5) * 8 : 0;
        const x = b.x + shake, top = GROUND - b.h;
        if (b.downT >= 0) {
            const sink = Math.min(1, b.downT / 0.5);
            if (sink < 1) {
                ctx.save();
                ctx.beginPath();
                ctx.rect(b.x - 40, 0, b.w + 80, GROUND);
                ctx.clip();
                ctx.translate(0, b.h * easeOut(sink));
                body();
                ctx.restore();
            }
            const rh = Math.min(b.h * 0.2, 40) * sink;
            for (let i = 0; i < 4; i++)
                stone(ctx, b.x + b.w * (0.15 + i * 0.23), GROUND - rh * 0.4, b.w * 0.36, rh * 0.9 + 6, b.id + i, '#6e6256', '#a39684');
            return;
        }
        body();
        function body() {
            const dmg = 1 - b.hp / b.max;
            if (b.kind === 'warehouse') {
                ctx.fillStyle = '#9a4a32';
                ctx.fillRect(x, top + 30, b.w, b.h - 30);
                ctx.strokeStyle = 'rgba(60,25,15,.5)';
                ctx.lineWidth = 2;
                for (let yy = top + 40; yy < GROUND; yy += 14) {
                    ctx.beginPath();
                    ctx.moveTo(x, yy);
                    ctx.lineTo(x + b.w, yy);
                    ctx.stroke();
                }
                ctx.fillStyle = '#4a3a3a';
                ctx.beginPath();
                ctx.moveTo(x - 10, top + 34);
                ctx.lineTo(x + b.w / 2, top);
                ctx.lineTo(x + b.w + 10, top + 34);
                ctx.fill();
                ctx.fillStyle = '#3a2a1e';
                roundRect(ctx, x + b.w / 2 - 30, GROUND - 70, 60, 70, 6);
                ctx.fill();
                ctx.fillStyle = '#f2e6c8';
                ctx.font = '800 16px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('CARGO', x + b.w / 2, top + 56);
            }
            else if (b.kind === 'crane') {
                ctx.strokeStyle = '#6a4424';
                ctx.lineWidth = 10;
                ctx.beginPath();
                ctx.moveTo(x + 15, GROUND);
                ctx.lineTo(x + b.w / 2, top + 20);
                ctx.lineTo(x + b.w - 15, GROUND);
                ctx.stroke();
                ctx.lineWidth = 8;
                ctx.beginPath();
                ctx.moveTo(x + b.w / 2, top + 20);
                ctx.lineTo(x + b.w / 2 + 120, top + 30);
                ctx.stroke();
                const sway = Math.sin(clock * 1.5 + b.id) * 6;
                ctx.strokeStyle = '#2a2a2a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x + b.w / 2 + 115, top + 30);
                ctx.lineTo(x + b.w / 2 + 115 + sway, top + 120);
                ctx.stroke();
                ctx.fillStyle = '#9a6b3c';
                ctx.fillRect(x + b.w / 2 + 100 + sway, top + 120, 30, 26);
            }
            else {
                // the lighthouse: red and white, its lamp turning
                for (let i = 0; i < 6; i++) {
                    ctx.fillStyle = i % 2 ? '#f2ede0' : '#c4403a';
                    const y0 = top + 40 + i * ((b.h - 40) / 6);
                    ctx.fillRect(x + i * 1.5, y0, b.w - i * 3, (b.h - 40) / 6 + 1);
                }
                ctx.fillStyle = '#2a2a2a';
                ctx.fillRect(x - 6, top + 30, b.w + 12, 12);
                const glow = 0.5 + 0.5 * Math.sin(clock * 3);
                ctx.fillStyle = `rgba(255,230,120,${0.6 + 0.4 * glow})`;
                ctx.shadowColor = '#ffe680';
                ctx.shadowBlur = 24;
                ctx.fillRect(x + 10, top + 6, b.w - 20, 26);
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#c4403a';
                ctx.beginPath();
                ctx.moveTo(x, top + 6);
                ctx.lineTo(x + b.w / 2, top - 18);
                ctx.lineTo(x + b.w, top + 6);
                ctx.fill();
            }
            if (dmg > 0) {
                ctx.strokeStyle = 'rgba(40,25,15,.8)';
                ctx.lineWidth = 3;
                for (let i = 0; i < Math.ceil(dmg * 5); i++) {
                    const cx = x + b.w * (0.15 + ((b.id * 7 + i * 31) % 70) / 100);
                    let cy = top + 30 + ((b.id * 13 + i * 17) % 60), px = cx;
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    for (let s = 0; s < 4; s++) {
                        px += ((i + s) % 2 ? 10 : -9);
                        cy += 16;
                        ctx.lineTo(px, cy);
                    }
                    ctx.stroke();
                }
            }
        }
    }
    function drawShip(ctx, s) {
        if (s.state === 'gone')
            return;
        const b = shipBox(s);
        const cx = s.x, sink = s.state === 'sinking';
        const rock = Math.sin(clock * 1.4 + s.id) * (sink ? 0.25 : 0.04) + (sink ? Math.min(0.5, s.sinkT * 0.3) * (s.id % 2 ? 1 : -1) : 0);
        const big = s.kind === 'flagship' ? 1.7 : s.kind === 'gunboat' ? 1 : 0.62;
        // the flagship reels from the super roar
        const reel = s.kind === 'flagship' && g.superT > 0 ? Math.sin(g.superT * 14) * 0.12 * (g.superT / 1.6) : 0;
        ctx.save();
        ctx.translate(cx, b.y1 - 20 + wave(cx, 0) * 0.6);
        ctx.rotate(rock + reel);
        if (s.hitT > 0)
            ctx.translate((Math.random() - 0.5) * 8, 0);
        // hull
        ctx.fillStyle = s.hitT > 0 ? '#c08860' : s.kind === 'flagship' ? '#4a2a1a' : '#6a4424';
        ctx.beginPath();
        ctx.moveTo(-90 * big, -30 * big);
        ctx.lineTo(90 * big, -30 * big);
        ctx.lineTo(70 * big, 8 * big);
        ctx.lineTo(-74 * big, 8 * big);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c9a03a';
        ctx.fillRect(-88 * big, -30 * big, 176 * big, 5 * big);
        if (s.kind !== 'rowboat') {
            // cannons' ports
            ctx.fillStyle = '#1e1a16';
            for (let i = -2; i <= 2; i++) {
                ctx.beginPath();
                ctx.arc(i * 28 * big, -14 * big, 5 * big, 0, Math.PI * 2);
                ctx.fill();
            }
            // mast and sails
            ctx.fillStyle = '#3a2a1e';
            ctx.fillRect(-4 * big, -150 * big, 8 * big, 122 * big);
            ctx.fillStyle = '#f2ede0';
            ctx.beginPath();
            ctx.moveTo(-6 * big, -140 * big);
            ctx.quadraticCurveTo(-60 * big, -100 * big, -6 * big, -50 * big);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(6 * big, -140 * big);
            ctx.quadraticCurveTo(54 * big, -96 * big, 6 * big, -60 * big);
            ctx.fill();
            ctx.fillStyle = s.kind === 'flagship' ? '#c4403a' : '#2f5a8a';
            ctx.beginPath();
            ctx.moveTo(4 * big, -150 * big);
            ctx.lineTo(34 * big, -144 * big + Math.sin(clock * 6) * 3);
            ctx.lineTo(4 * big, -138 * big);
            ctx.fill();
            if (s.kind === 'flagship') {
                // the Admiral on deck, in his big hat
                ctx.fillStyle = '#2f3a6a';
                roundRect(ctx, 40 * big, -50 * big, 14 * big, 20 * big, 3);
                ctx.fill();
                ctx.fillStyle = '#f0c8a0';
                ctx.beginPath();
                ctx.arc(47 * big, -56 * big, 6 * big, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#1e1a16';
                ctx.beginPath();
                ctx.moveTo(36 * big, -60 * big);
                ctx.quadraticCurveTo(47 * big, -74 * big, 58 * big, -60 * big);
                ctx.fill();
            }
            if (s.golden && !sink)
                goldenSailor(ctx, -46 * big, -30 * big, s.id);
        }
        else {
            // two soldiers rowing (the golden one in gold)
            for (const ox of [-22, 18]) {
                const gold = s.golden && ox > 0 && !sink;
                ctx.fillStyle = gold ? GOLD : '#2f5a8a';
                ctx.fillRect(ox * big, -52 * big, 12 * big, 22 * big);
                ctx.fillStyle = gold ? '#fff2b0' : '#b8bcc4';
                ctx.beginPath();
                ctx.ellipse((ox + 6) * big, -56 * big, 9 * big, 5 * big, 0, Math.PI, Math.PI * 2);
                ctx.fill();
                if (gold)
                    twinkle(ctx, (ox + 14) * big, -66 * big, s.id);
            }
            ctx.strokeStyle = '#6a4a2a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            const oar = Math.sin(clock * 5) * 8;
            ctx.moveTo(-30 * big, -30 * big);
            ctx.lineTo(-60 * big, 10 * big + oar);
            ctx.stroke();
        }
        ctx.restore();
        if (s.kind === 'flagship' && afloat(s)) {
            // its health over it
            const w = 220, x = cx - w / 2, y = b.y0 - 30;
            ctx.fillStyle = 'rgba(0,0,0,.55)';
            roundRect(ctx, x - 4, y - 4, w + 8, 18, 8);
            ctx.fill();
            ctx.fillStyle = s.hitT > 0 ? '#fff' : '#d63a2a';
            roundRect(ctx, x, y, w * (s.hp / s.max), 10, 5);
            ctx.fill();
        }
    }
    /** A golden sailor on deck: in gold, waving, with a twinkle (worth a tap). */
    function goldenSailor(ctx, x, y, id) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(0.85, 0.85);
        drawPerson(ctx, 0, 0, GOLD, true, clock * 0.6 + id);
        ctx.restore();
        twinkle(ctx, x + 16, y - 62, id);
    }
    function twinkle(ctx, x, y, id) {
        const k = 0.5 + 0.5 * Math.sin(clock * 6 + id);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(clock * 2);
        ctx.scale(0.6 + 0.5 * k, 0.6 + 0.5 * k);
        ctx.fillStyle = '#fffbe0';
        ctx.shadowColor = GOLD;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4, r = j % 2 ? 3 : 10;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function drawThing(ctx, t) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        const r = t.r;
        if (t.big && t.state === 'flying') {
            ctx.shadowColor = GOLD;
            ctx.shadowBlur = 22;
        }
        if (t.kind === 'rock')
            stone(ctx, 0, 0, r * 2.2, r * 1.9, t.id, '#6d655c', '#a69d90');
        else if (t.kind === 'barrel') {
            ctx.fillStyle = '#8b5a2b';
            roundRect(ctx, -r * 0.8, -r, r * 1.6, r * 2, 8);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#3d3d3d';
            ctx.fillRect(-r * 0.8, -r * 0.6, r * 1.6, 4);
            ctx.fillRect(-r * 0.8, r * 0.45, r * 1.6, 4);
        }
        else if (t.kind === 'crate') {
            ctx.fillStyle = '#b07a42';
            ctx.fillRect(-r, -r, r * 2, r * 2);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#6a4424';
            ctx.lineWidth = 4;
            ctx.strokeRect(-r, -r, r * 2, r * 2);
            ctx.beginPath();
            ctx.moveTo(-r, -r);
            ctx.lineTo(r, r);
            ctx.moveTo(r, -r);
            ctx.lineTo(-r, r);
            ctx.stroke();
        }
        else
            drawPerson(ctx, 0, r, '#2f5a8a', true, clock * 3);
        ctx.restore();
    }
    /** A crate or barrel bobbing in the sea, with a ring that says "grab me" (fading as it is about to sink). */
    function drawFloat(ctx, t) {
        const fade = Math.min(1, (FLOAT_LIFE - t.floatT) / 1.2);
        const bob = Math.sin(clock * 2.4 + t.id) * 4 + (1 - fade) * 18;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        drawThing(ctx, { ...t, y: t.y + 6 + bob });
        if (g.phase === 'waves' || g.phase === 'boss') {
            const p = 0.5 + 0.5 * Math.sin(clock * 6 + t.id);
            ctx.strokeStyle = t.passed ? `rgba(255,213,74,${0.5 + 0.4 * p})` : `rgba(216,255,64,${0.35 + 0.35 * p})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(t.x, t.y + bob, t.r + 18 + p * 5, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }
    /** What Inky holds up, and a dotted line to where a tap would throw it. */
    function drawHeld(ctx) {
        const h = g.hold;
        if (!h)
            return;
        const t = g.things.find((x) => x.id === h.id);
        if (!t)
            return;
        const ships = g.ships.filter(inSight);
        if (ships.length) {
            const s = ships.reduce((a, b) => (Math.abs(b.x - t.x) < Math.abs(a.x - t.x) ? b : a));
            const b = shipBox(s), tx = s.x, ty = (b.y0 + b.y1) / 2;
            ctx.save();
            ctx.setLineDash([10, 12]);
            ctx.lineDashOffset = -clock * 60;
            ctx.strokeStyle = 'rgba(216,255,64,.75)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(t.x, t.y);
            ctx.quadraticCurveTo((t.x + tx) / 2, Math.min(t.y, ty) - 140, tx, ty);
            ctx.stroke();
            ctx.restore();
        }
        drawThing(ctx, t);
    }
    function drawFoe(ctx, f) {
        if (f.state === 'swim') {
            ctx.fillStyle = f.golden ? GOLD : '#f0c8a0';
            ctx.beginPath();
            ctx.arc(f.x, f.y - 6, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = f.golden ? GOLD : '#e8f6ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(f.x, f.y, 12 + Math.sin(clock * 6) * 2, Math.PI, Math.PI * 2);
            ctx.stroke();
            if (f.golden)
                twinkle(ctx, f.x + 10, f.y - 22, f.id);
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
        drawPerson(ctx, 0, 0, f.kind === 'pike' ? '#2f5a8a' : '#a33a32', f.state !== 'march', f.t, f.kind, f.pokeT);
        ctx.restore();
    }
    function drawPerson(ctx, x, y, coat, scared, t, held = '', poke = 0) {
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
            ctx.strokeStyle = '#4a3220';
            ctx.beginPath();
            ctx.moveTo(-4, -42);
            ctx.lineTo(30, -46);
            ctx.stroke();
        }
        ctx.restore();
    }
    /**
     * One of Rumble's parts: the painted boulder (rockgiant/puppets.ts, darker on the far side) where the code part would
     * go, or the code stone while the paintings load (and in node).
     */
    let painted = false;
    function stonePart(ctx, name, cx, cy, w, h, seed, back, area = 1.5) {
        const src = painted ? part('giant', name, { skin: STONE, back }) : null;
        if (src)
            drawFit(ctx, src, cx, cy, w, h, area);
        else
            stone(ctx, cx, cy, w, h, seed, back ? '#5a534a' : '#6e665c', back ? '#8d8478' : '#aaa092');
    }
    function drawGiant(ctx) {
        const gi = g.giant;
        painted = puppetReady('giant');
        ctx.save();
        if (gi.hurtT > 0 && Math.floor(gi.hurtT * 20) % 2 === 0)
            ctx.globalAlpha = 0.55;
        if (g.phase === 'lost') {
            for (let i = 0; i < 6; i++)
                stonePart(ctx, i % 2 ? 'head' : 'trunk', gi.x - 70 + i * 28, gi.y - 22 - (i % 2) * 18, 46, 40, i + 3, i % 3 === 0, 1.4);
            ctx.fillStyle = '#ff9a3a';
            ctx.fillRect(gi.x - 6, gi.y - 40, 6, 4);
            ctx.fillRect(gi.x + 8, gi.y - 40, 6, 4);
            ctx.restore();
            return;
        }
        // his shadow on the boards, smaller as he leaves the ground
        const lift = Math.max(0, GROUND - gi.y);
        ctx.fillStyle = `rgba(20,12,8,${0.3 * Math.max(0.2, 1 - lift / 260)})`;
        ctx.beginPath();
        ctx.ellipse(gi.x, GROUND + 4, 70 * Math.max(0.5, 1 - lift / 400), 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(gi.x, gi.y);
        // squash from the feet, breathing when he stands still
        const still = Math.abs(gi.vx) < 1 && gi.onGround && gi.punchT <= 0;
        const br = still ? breathe(clock, 0.6) : 0;
        ctx.scale(gi.face * squash.sx, squash.sy * (1 + br * 0.025));
        const sw = gi.onGround ? Math.sin(gi.walk) : 0.4;
        const holding = !!gi.holding;
        const up = holding || gi.pound;
        const bob = gi.onGround ? Math.abs(Math.sin(gi.walk)) * 5 : 0;
        stonePart(ctx, 'trunk', -34, -128 + bob, 40, 54, 21, true);
        stonePart(ctx, 'fist', up ? -18 : -36 - sw * 14, up ? -200 : -70 + bob, 40, 38, 22, true);
        stonePart(ctx, 'leg', -22 + sw * 16, -32, 44, 64, 11, true, 1.7);
        stonePart(ctx, 'leg', 22 - sw * 16, -32, 44, 64, 12, false, 1.7);
        // the body leans into a punch (anticipation: back first, then through)
        const dur = gi.charged ? 0.45 : 0.4;
        const p = gi.punchT > 0 ? strike(1 - gi.punchT / dur) : 0;
        ctx.save();
        ctx.rotate(p * (gi.charged ? 0.2 : 0.12));
        stonePart(ctx, 'trunk', 0, -110 + bob, 114, 100, 1, false, 1.45);
        if (!painted) {
            ctx.fillStyle = '#5f8a3a';
            ctx.beginPath();
            ctx.ellipse(-28, -150 + bob, 18, 7, -0.3, 0, Math.PI * 2);
            ctx.fill();
        }
        // the belly crystal glows, brighter as he charges a punch
        const heat = Math.min(1, gi.chargeT / CHARGE_TIME);
        ctx.fillStyle = '#ff9a3a';
        ctx.shadowColor = '#ff9a3a';
        ctx.shadowBlur = 16 + heat * 20;
        ctx.beginPath();
        ctx.moveTo(6, -118 + bob);
        ctx.lineTo(16, -104 + bob);
        ctx.lineTo(6, -88 + bob);
        ctx.lineTo(-4, -104 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        stonePart(ctx, 'head', 12, -170 + bob - br * 3, 58, 46, 5, false, 1.6);
        const angry = gi.punchT > 0 || holding || gi.pound || gi.chargeT > 0.2;
        // eyes look where the action is: out to sea when ships are there
        const look = g.ships.some(afloat) ? 3 : 0;
        ctx.fillStyle = '#ffb347';
        ctx.shadowColor = '#ffb347';
        ctx.shadowBlur = 12;
        const blink = (clock % 3.7) < 0.12 ? 1 : angry ? 5 : 7;
        ctx.fillRect(16 + look, -176 + bob - br * 3, 10, blink);
        ctx.fillRect(32 + look, -176 + bob - br * 3, 8, blink);
        ctx.shadowBlur = 0;
        if (angry) {
            ctx.strokeStyle = '#3a3028';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(14, -184 + bob);
            ctx.lineTo(27, -179 + bob);
            ctx.moveTo(42, -184 + bob);
            ctx.lineTo(31, -179 + bob);
            ctx.stroke();
        }
        // a grin after a team-up
        else if (clock - teamAt < 1.2) {
            ctx.strokeStyle = '#2a2018';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(26, -160 + bob, 11, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
        }
        ctx.restore();
        let fist = { x: 40 + sw * 14, y: -66 + bob };
        if (up)
            fist = { x: 22, y: -204 };
        else if (gi.punchT > 0)
            fist = { x: 40 + p * (gi.charged ? 150 : 100), y: -82 - Math.max(0, p) * 20 };
        else if (gi.throwT > 0)
            fist = { x: 90, y: -150 };
        stonePart(ctx, 'trunk', 36, -130 + bob, 44, 56, 31, false);
        stonePart(ctx, 'head', (36 + fist.x) / 2, (-118 + fist.y) / 2, 36, 40, 32, false);
        stonePart(ctx, 'fist', fist.x, fist.y, 48, 44, 33, false, 1.6);
        // a fist charging up glows brighter until it is ready
        if (gi.chargeT > 0.2 && gi.onGround) {
            const k = Math.min(1, gi.chargeT / CHARGE_TIME);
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
    }
    function drawInky(ctx) {
        const bobY = Math.sin(clock * 0.9) * 8 + inkyBob.x * 0.3;
        const cx = INKY.x, cy = INKY.y + bobY;
        const full = roarFull(g) && (g.phase === 'waves' || g.phase === 'boss');
        // full of roar: a gold glow pulses round him (tap him!); the super roar itself blasts out rings
        if (full || g.superT > 0) {
            ctx.save();
            const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
            const rr = g.superT > 0 ? 200 + (1.6 - g.superT) * 900 : 170 + pulse * 24;
            const grd = ctx.createRadialGradient(cx, cy - 40, 40, cx, cy - 40, rr);
            grd.addColorStop(0, `rgba(255,213,74,${g.superT > 0 ? 0 : 0.25 + 0.2 * pulse})`);
            grd.addColorStop(0.75, `rgba(255,213,74,${g.superT > 0 ? 0.4 * (g.superT / 1.6) : 0.18})`);
            grd.addColorStop(1, 'rgba(255,213,74,0)');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(cx, cy - 40, rr, 0, Math.PI * 2);
            ctx.fill();
            if (g.superT > 0) {
                for (let i = 0; i < 3; i++) {
                    const r = (1.6 - g.superT) * 700 - i * 90;
                    if (r <= 0)
                        continue;
                    ctx.strokeStyle = `rgba(255,236,160,${0.6 * (g.superT / 1.6)})`;
                    ctx.lineWidth = 10 - i * 2;
                    ctx.beginPath();
                    ctx.arc(cx, cy - 40, r, Math.PI * 0.9, Math.PI * 1.9);
                    ctx.stroke();
                }
            }
            ctx.restore();
        }
        // arms: each one a curve from his body to where it reaches
        g.arms.forEach((a, i) => {
            const sp = armReach[i];
            sp.target = a.busy > 0 ? 1 : 0;
            sp.step(1 / 60);
            const restX = cx - 120 + i * 90 + Math.sin(clock * 1.3 + i) * 30, restY = SEA_Y + 30 + Math.cos(clock + i) * 12;
            const k = Math.max(0, Math.min(1.15, sp.x));
            const tx = restX + (a.tx - restX) * k, ty = restY + (a.ty - restY) * k;
            const bx = cx - 60 + i * 60, by = cy - 30;
            ctx.strokeStyle = '#2a1a3a';
            ctx.lineWidth = 24 - k * 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo((bx + tx) / 2 + Math.sin(clock * 3 + i) * 40, Math.min(by, ty) - 60 * k, tx, ty);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(180,120,255,.5)';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.fillStyle = '#d8ff40';
            ctx.beginPath();
            ctx.arc(tx, ty, 6, 0, Math.PI * 2);
            ctx.fill();
        });
        // the head, half out of the water, with glowing eyes that follow the nearest danger
        ctx.save();
        ctx.translate(cx, cy + 20);
        ctx.scale(inkySquash.sx, inkySquash.sy);
        ctx.translate(-cx, -(cy + 20));
        ctx.fillStyle = '#1a1028';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 20, 95, 85, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 95, cy - 21, 190, 40);
        const ball = g.shots.find((s) => !s.swatted && s.kind === 'ball');
        const look = ball ? { x: Math.sign(ball.x - cx) * 6, y: Math.sign(ball.y - cy) * 3 } : { x: -5, y: 0 };
        for (const ex of [-34, 34]) {
            ctx.fillStyle = full ? GOLD : '#d8ff40';
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = 18;
            ctx.beginPath();
            ctx.ellipse(cx + ex, cy - 50, 18, (clock % 4.1) < 0.12 ? 2 : 14, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#10131f';
            ctx.beginPath();
            ctx.arc(cx + ex + look.x, cy - 50 + look.y, 6, 0, Math.PI * 2);
            ctx.fill();
        }
        // his mouth: wide open with teeth when he roars, a grin after a team-up
        if (g.superT > 0) {
            const o = Math.sin(Math.min(1, g.superT / 1.6) * Math.PI) * 26 + 8;
            ctx.fillStyle = '#3a0712';
            ctx.beginPath();
            ctx.ellipse(cx, cy - 6, 44, o, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f4f1e8';
            for (const dx of [-26, -9, 9, 26]) {
                ctx.beginPath();
                ctx.moveTo(dx - 6, cy - 6 - o + 2);
                ctx.lineTo(dx + 6, cy - 6 - o + 2);
                ctx.lineTo(dx, cy - 6 - o + 14);
                ctx.fill();
            }
        }
        else if (clock - teamAt < 1.2) {
            ctx.strokeStyle = '#d8ff40';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(cx, cy - 22, 20, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
        }
        ctx.restore();
        drawSea(ctx, true);
    }
    function drawShot(ctx, kind, x, y, vx, vy, swatted) {
        if (kind === 'bullet') {
            ctx.strokeStyle = 'rgba(255,240,170,.9)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - Math.sign(vx) * 22, y);
            ctx.stroke();
            return;
        }
        ctx.fillStyle = '#1c1c1c';
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = swatted ? '#d8ff40' : '#ffb84a';
        ctx.beginPath();
        ctx.arc(x - 4, y - 5, 4, 0, Math.PI * 2);
        ctx.fill();
        // a ring round a ball heading for the giant, so the little brother sees what to tap
        if (!swatted && vy > -100) {
            const p = 0.5 + 0.5 * Math.sin(clock * 10);
            ctx.strokeStyle = `rgba(216,255,64,${0.4 + 0.4 * p})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(x, y, 30 + p * 6, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    function drawGem(ctx, x, y, t, gold) {
        ctx.save();
        ctx.translate(x, y + Math.sin(t * 5) * 4);
        if (gold)
            ctx.scale(1.25, 1.25);
        ctx.fillStyle = gold ? GOLD : '#58e0f0';
        ctx.shadowColor = gold ? '#fff2a0' : '#7ff4ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(12, -4);
        ctx.lineTo(0, 14);
        ctx.lineTo(-12, -4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function drawHud(ctx) {
        const gi = g.giant;
        bar(ctx, 20, 18, 300, 'Rumble', gi.hp, gi.max, gi.hp < 30 ? '#e2533a' : '#e8913a', gi.hurtT > 0.45);
        ctx.fillStyle = 'rgba(0,0,0,.5)';
        roundRect(ctx, W - 250, 18, 230, 108, 12);
        ctx.fill();
        ctx.fillStyle = '#d8ff40';
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Inky: ${g.stats.sunk} ships sunk`, W - 36, 44);
        ctx.fillStyle = '#fff';
        ctx.fillText(`Swats: ${g.stats.swatted}`, W - 36, 72);
        drawRoar(ctx, W - 222, 104);
        const f = flagship(g);
        if (!f && g.phase === 'waves') {
            ctx.font = '600 16px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#fff';
            ctx.fillText(`Wave ${Math.max(1, g.wave)} of ${WAVES.length}`, 24, 76);
        }
        // the team-ups so far, with a pop when one lands
        if (g.stats.teamUps > 0 && g.phase !== 'won') {
            const pop = clock - teamAt < 0.4 ? 1 + 0.4 * (1 - (clock - teamAt) / 0.4) : 1;
            ctx.save();
            ctx.translate(W / 2, 46);
            ctx.scale(pop, pop);
            ctx.fillStyle = 'rgba(0,0,0,.5)';
            roundRect(ctx, -96, -24, 192, 40, 14);
            ctx.fill();
            outlined(ctx, `TEAM-UPS ×${Math.max(teamN, g.stats.teamUps)}`, 0, 6, '900 22px system-ui, sans-serif', GOLD);
            ctx.restore();
        }
        if (g.banner) {
            ctx.globalAlpha = Math.min(1, g.banner.t * 2);
            outlined(ctx, g.banner.text, W / 2, 150, '900 40px system-ui, sans-serif', '#ffd04a');
            ctx.globalAlpha = 1;
        }
        if (flagDownAt >= 0 && clock - flagDownAt < 2.5)
            outlined(ctx, 'TOGETHER!', W / 2, 250, '900 72px system-ui, sans-serif', '#d8ff40');
    }
    /** Inky's roar: eight bubbles that fill with swats, plucks, golden sailors and team-ups; gold and bouncing when full. */
    function drawRoar(ctx, x0, y) {
        const full = roarFull(g);
        ctx.save();
        for (let i = 0; i < ROAR_FULL; i++) {
            const x = x0 + i * 26, lit = i < g.roar;
            const r = 9 + (full ? Math.sin(clock * 8 + i * 0.6) * 2 : 0);
            ctx.fillStyle = lit ? (full ? GOLD : '#ff9f3a') : 'rgba(255,255,255,0.16)';
            if (full) {
                ctx.shadowColor = GOLD;
                ctx.shadowBlur = 14;
            }
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        ctx.restore();
    }
    /** The pointing hand (as Inky's): its fingertip at (x, y + 48), pointing down. */
    function drawHand(ctx, x, y, alpha = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffe3c4';
        ctx.strokeStyle = '#7a4e2d';
        ctx.lineWidth = 4;
        roundRect(ctx, -9, -10, 18, 58, 9);
        ctx.fill();
        ctx.stroke();
        roundRect(ctx, -26, -48, 52, 50, 16);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    /**
     * Showing how, with no words: until the first swish, a hand that presses on a floating barrel and swishes it towards
     * a ship; and with the roar full, a hand tapping on Inky.
     */
    function drawShowHow(ctx) {
        if (g.phase !== 'waves' && g.phase !== 'boss')
            return;
        if (roarFull(g) && g.t - g.roarFullAt > 1.5 && g.superT <= 0) {
            drawHand(ctx, INKY.x - 20, INKY.y - 210 - Math.abs(Math.sin(clock * 4)) * 26);
            return;
        }
        if (g.stats.flings > 0 || g.hold)
            return;
        const t = g.things.find((x) => x.state === 'float' && x.floatT > 0.6 && x.floatT < FLOAT_LIFE - 1.5);
        const ships = g.ships.filter(inSight);
        if (!t || !ships.length)
            return;
        const s = ships.reduce((a, b) => (Math.abs(b.x - t.x) < Math.abs(a.x - t.x) ? b : a));
        const k = (clock * 0.7) % 1;
        const push = Math.min(1, k / 0.2), move = Math.max(0, Math.min(1, (k - 0.2) / 0.5)), fade = 1 - Math.max(0, Math.min(1, (k - 0.75) / 0.25));
        // swish towards the ship and up a little (where a throw arcs); left of the barrel when the ship is to its left
        const dir = s.x >= t.x ? 1 : -1;
        const ex = t.x + dir * Math.max(160, Math.abs(s.x - t.x)), ey = t.y - 140;
        const hx = t.x + (ex - t.x) * easeInOut(move), hy = t.y + (ey - t.y) * easeInOut(move) - (1 - push) * 30;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(216,255,64,${0.6 * fade})`;
        ctx.lineWidth = 12;
        if (move > 0) {
            ctx.beginPath();
            ctx.moveTo(t.x, t.y);
            ctx.lineTo(hx, hy);
            ctx.stroke();
        }
        ctx.restore();
        drawHand(ctx, hx, hy - 48, fade);
    }
    /** After a win: TOGETHER!, the starfish popping in one by one (only those won), and the team-ups. */
    function drawCelebration(ctx) {
        outlined(ctx, 'TOGETHER!', W / 2, 200, '900 72px system-ui, sans-serif', '#d8ff40');
        for (const [i, s] of stars.entries()) {
            const k = Math.min(1, (clock - s.at) / 0.45);
            const sc = k < 1 ? easeOutBack(k) * 1.1 : 1;
            starfish(ctx, s.x, s.y, sc, i);
        }
        if (stars.length && g.stats.teamUps > 0) {
            outlined(ctx, g.stats.teamUps === 1 ? '1 TEAM-UP!' : `${g.stats.teamUps} TEAM-UPS!`, W / 2, 470, '900 44px system-ui, sans-serif', GOLD);
        }
    }
    function starfish(ctx, x, y, sc, i) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        ctx.rotate(Math.sin(clock * 2 + i) * 0.12);
        ctx.fillStyle = '#ff8a3d';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#ffb35a';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        for (let j = 0; j < 10; j++) {
            const a = (j * Math.PI) / 5 - Math.PI / 2, rr = j % 2 ? 24 : 58;
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.stroke();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(-9, -4, 4.5, 0, Math.PI * 2);
        ctx.arc(9, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 4, 8, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.restore();
    }
    return { onEvent, draw };
}
