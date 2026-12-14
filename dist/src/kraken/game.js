/**
 * Inky the Kraken: a tapping game for a five-year-old (27 November 2026). Justin's son designed it by answering
 * questions:
 *
 *   who you are      the kraken, Inky: a big scary monster, black with glowing eyes, from the deep dark sea
 *   what he does     throws sailors off ships (giant SPLASH, and they swim away fine) and squirts ink
 *   the baddie       a giant crab, beaten with ink in its eyes, then grabbing its claws
 *   how you play     tap or click; the game talks out loud (he does not read yet)
 *   how it goes      waves of ships, then the crab; Inky gives a big ROAR, and wins a crown
 *
 * Nothing can be lost: ships that still have sailors turn around at the edge, and the crab waits for you. If nothing
 * is tapped for a while, the narrator says what to do again and a ring pulses round the thing to tap.
 *
 * Everything is drawn here on a 1600x900 canvas over two painted fal plates (the night sky and the deep sea); the
 * sound is the Drake's World sea, splashes and coins, the narrator's recorded lines (lines.ts), music made in code
 * (music.ts), and a roar, ink and crab clacks made with Web Audio.
 *
 * The upgrades of 27 November: a hit-stop on every grab and splat, slow motion and a camera push for the crab's
 * throw, "SPLASH!" words, Inky squashing when he roars; a rowing boat, a pirate ship with its captain and a galleon;
 * treasure chests to catch for Inky's pile; a sticker book (stickers.ts); and your own roar (roar.ts).
 *
 * The second round (27 November, Justin: "top three each"): every tap gets an answer (Inky roars and wiggles,
 * jellyfish light up, fish scatter, the moon winks, a seagull squawks off, the anchor clangs, stars shoot); a sailor
 * held up waits a moment for a tap that says where to throw him, and one thrown onto a ship knocks a sailor off it
 * (or a seagull out of the sky); and the crab guards its eyes with its claws, so the ink goes in when they open, and
 * pinches Inky's arms (harmlessly) while it is blind.
 *
 * The third round (28 November): Inky's crown grows a jewel with every win and he wears it from then on; and after
 * the first crown, Inky's Sea: a play-forever mode with ships coming without end, a duck boat, a submarine, and a
 * whale that spouts when tapped. The count goes on past fifteen (spoken to fifteen, shown after).
 *
 * The fourth round (28 November): the shared camera (engine/camera.ts: shake, zoom punches, slow motion, a name card
 * as each boss walks on) and springy animation (engine/tween.ts: Inky squashes on a grab and stretches on a throw, his
 * arms wind up and follow through). The crab's last stand: with one claw caught it rears up, clacks and sends a great
 * wave, and must be tickled quickly, five taps, before it topples over dizzy. And a second sea, picked by the
 * five-year-old: a STORMY NIGHT SEA (lightning, rain, big waves) with a GIANT SHARK. It opens after the first crown and
 * is picked from the title with the lightning button. Two waves of ships in the storm, then the shark circles Inky and
 * charges; tapping its nose as it comes (or inking its eyes) makes it dizzy, three times, and then Inky grabs it and
 * tosses it far away (it swims off, fine). A crown jewel and the shark sticker. Nothing can be lost here either: a
 * charge that is not stopped just bounces off Inky ("BOING!").
 *
 * The fifth round (28 November, Justin: "do all ten"): the SUPER ROAR (splashes, bonks, ink and treasure fill eight
 * bubbles; full, a tap on Inky sends every sailor in sight overboard, scares the crab's claws off its eyes, bonks the
 * shark); DRAG AND FLING (the engine's new drags: the finger that taps a sailor keeps hold of him, and a swish throws
 * him that way, a long one a SUPER THROW; a plain tap still works as before); TREASURE THAT LASTS (chests, golden
 * sailors and starfish go in the book) and a picture-only TREASURE SHOP (shop.ts: new glows for his eyes, things for his
 * cave); STARFISH for style at every crown, only ever the ones won (one for the crown, one for a flourish, one for a
 * trick); and the BIG VOYAGE: the play button sails the deep sea, then the stormy sea, then Treasure Bay (45 seconds of
 * ships that all drop treasure), a crown at each and the map between, picking up where it got to next time.
 */
import { SOUND_LIBRARY } from '../engine/audio.js';
import { Camera } from '../engine/camera.js';
import { Spring, Squash, breathe, strike } from '../engine/tween.js';
import { certificateFrame, certificateLine } from '../engine/certificate.js';
import { dayFromVariant } from '../engine/daily.js';
import { loadDrawings, pickDrawing } from '../engine/drawing.js';
import { loadClips, startClip } from '../engine/recorder.js';
import { ALTS } from './lines.js';
import { CRAB as CRAB_SONG, CROWN as CROWN_SONG, DEEP, SHARK as SHARK_SONG, STORM as STORM_SONG } from './music.js';
import { loadRoar, playMonsterRoar, recordRoar, roarSupported } from './roar.js';
import { EYES, SHOP, drawChestIcon, drawDeco, drawShop, drawShopButton, loadDecoPics, tileHit, useItem } from './shop.js';
import { addWin, drawBook, drawBookButton, drawNewSticker, earn, loadBook, loadPics, saveBook } from './stickers.js';
import { gameImage } from '../engine/assets.js';
export const W = 1600, H = 900;
/**
 * A surprise each day (engine/daily.ts), carried in the play's variant: a golden-sailor day (one sailor in four is
 * golden: a rule), a rainbow ship, a party hat for Inky, a jellyfish disco, a sky full of shooting stars.
 */
export const DAYS = ['golden', 'rainbow', 'hat', 'disco', 'stars'];
/** The baby kraken grows with all the treasure ever found: an egg, then hatched at 5, bigger at 15, grown at 30. */
const BABY_AT = [5, 15, 30];
const STEP_DT = 1 / 60;
const SURF = 240, FLOOR = 862, G = 900;
const CRAB = 0.8; // the crab's drawing scale: big, but with both claws clear of Inky
const HOME = { x: 800, y: 610 };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
/** Decoration only (screen shake, a sound's pitch): game state draws from the seeded svc.rng. */
const vrnd = (a, b) => a + Math.random() * (b - a);
const vpick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** The sea's surface; `amp` above 1 is the storm's big waves. */
const surfY = (x, time, amp = 1) => SURF + (Math.sin(x * 0.012 + time * 1.5) * 6 + Math.sin(x * 0.031 - time * 2.1) * 3) * amp;
const SKINS = ['#f2c9a0', '#d9a066', '#8d5524', '#c68642', '#ffdbac'];
const SHIRTS = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad'];
// three waves of ships, then the crab: 3 + 5 + 7 = 15 sailors, and Inky counts every one out loud. Each wave brings
// something new: a sloop; two rowing boats either side of a sloop; a pirate ship and a great galleon.
const WAVES = [
    [{ kind: 'sloop', size: 1, n: 3, left: true, delay: 0 }],
    [{ kind: 'boat', size: 1, n: 1, left: false, delay: 0 }, { kind: 'sloop', size: 1, n: 3, left: true, delay: 1.5 }, { kind: 'boat', size: 1, n: 1, left: false, delay: 5 }],
    [{ kind: 'pirate', size: 1.05, n: 3, left: true, delay: 0 }, { kind: 'galleon', size: 1.12, n: 4, left: false, delay: 2.5 }],
];
// the stormy sea: two waves (4 then 7 sailors), then the shark. Short on purpose: about three minutes for a five-year-old
const STORM_WAVES = [
    [{ kind: 'sloop', size: 1, n: 3, left: true, delay: 0 }, { kind: 'boat', size: 1, n: 1, left: false, delay: 2 }],
    [{ kind: 'pirate', size: 1.05, n: 3, left: false, delay: 0 }, { kind: 'galleon', size: 1.12, n: 4, left: true, delay: 2.5 }],
];
const STORM_SAILORS = 11;
/** Tickles to topple the crab in its last stand; bonks and inks to make the shark dizzy. */
const LAST_NEED = 5, SHARK_NEED = 3;
/** The shark's loop round Inky: centre, half-width, half-height. */
const LOOP = { x: 800, y: 470, rx: 610, ry: 140 };
const DECK = { sloop: 34, boat: 12, pirate: 34, galleon: 46, duck: 34, sub: 30 };
/** Inky's Sea: what comes by, as [kind, size, sailors], picked at random (the sloop and the duck most often). */
const SEA_SHIPS = [
    ['sloop', 1, 3], ['sloop', 0.95, 2], ['boat', 1, 1], ['duck', 1, 1], ['duck', 1, 1], ['sub', 1, 2], ['pirate', 1.05, 3], ['galleon', 1.12, 4],
];
/** The jewels Inky's crown gains, one a win, in this order. */
const JEWELS = ['#ff3b6b', '#3bb4ff', '#36e07a', '#b36bff', '#ff9f1c', '#ffffff', '#ff6bd5', '#2ef2e0'];
const JEWEL_AT = [[0, -70], [-90, -50], [90, -50], [-64, 10], [64, 10], [-26, 12], [26, 12], [0, -38]];
const SEA_BTN = { x: W / 2, y: H - 92 }, HOME_BTN = { x: W - 64, y: 168 };
/** The stormy sea's button: a lightning bolt and a shark fin, big, beside Inky's Sea's (shown once Inky has a crown). */
const STORM_BTN = { x: W / 2 + 250, y: H - 92 }; // the sea button sits in the bottom row, between the microphone and the book
const MIC = { x: 92, y: H - 92 }, BOOK = { x: W - 92, y: H - 92 }, BOOK_SMALL = { x: W - 64, y: 64 };
const PILE = { x: 230, y: FLOOR - 52 }; // left, clear of Inky's resting arms
/** The treasure shop's button, on the title and the end, left of Inky's Sea's. */
const SHOP_BTN = { x: W / 2 - 250, y: H - 92 };
/** The camera (draw a ship, take its photo), right of the microphone. */
const CAM = { x: 230, y: H - 92 };
/** The voices panel: Inky's roar, a SPLASH shout and a HOORAY, as three big pictures. */
const VOICE_BTNS = [{ id: 'roar', x: W / 2 - 300, y: H / 2 }, { id: 'splash', x: W / 2, y: H / 2 }, { id: 'hooray', x: W / 2 + 300, y: H / 2 }];
/** Where the baby kraken lives: left of Inky, over the treasure. */
const BABY = { x: 360, y: 650 };
/** Splashes, bonks, ink and treasure fill Inky's roar; this full, a tap on Inky is the super roar. */
const POWER_FULL = 8;
/** A fling this long (game units) is a super throw. */
const SUPER_POW = 380;
/** Two splashes this close together are a double splash. */
const DOUBLE_GAP = 0.9;
/** Treasure Bay: how long the ships keep coming, in seconds. */
const BAY_TIME = 45;
/** The cave's things on the sea floor (bought in the shop): where each sits, and its size. */
const DECO_AT = {
    starfish: [420, FLOOR - 2, 0.9], shell: [1060, FLOOR - 4, 0.9], castle: [1460, FLOOR - 2, 0.85], coral: [560, FLOOR, 1.1], wreck: [1210, FLOOR + 6, 0.8],
};
/** The voyage's map: where each sea sits on it (deep sea, stormy sea, Treasure Bay, then the crown at the end). */
const MAP_STOPS = [{ x: 300, y: 560 }, { x: 640, y: 380 }, { x: 980, y: 560 }, { x: 1300, y: 360 }];
const img = gameImage;
const ready = (im) => !!im && im.complete && im.naturalWidth > 0;
/** Draw a picture to fill a box, cropping what does not fit (like CSS object-fit: cover). */
function cover(ctx, im, x, y, w, h) {
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / s, sh = h / s;
    ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
// the eight arms: where each leaves the body, which way it rests, how long it is
const ARM_OFF = [-150, -112, -68, -24, 24, 68, 112, 150];
const ARM_ANG = [168, 142, 116, 98, 82, 64, 38, 12];
const ARM_LEN = [330, 300, 230, 165, 165, 230, 300, 330];
const REACH = 0.42, WINDUP = 0.26, FLING = 0.16, RETURN = 0.5;
/** How long a sailor is held up waiting for a tap that says where to throw him, before Inky throws him anyway. */
const AIM_WAIT = 1.2;
const MOON = { x: 150, y: 92 };
/** The anchor painted on the sea floor (deep.webp), to clang. */
const ANCHOR = { x: 1300, y: 740 };
/** The narrator's line ids: recorded files are public/games/kraken/voice/<id>.mp3 (backend/scripts/game_voices.py kraken). */
export const VOICE_IDS = ['intro', 'intro2', 'hintShip', 'wave2', 'wave3', 'waveDone', 'crabComing', 'crabHere', 'hintCrab', 'crabBlind', 'hintClaw', 'oneClaw', 'crabThrown', 'crown', 'again',
    'pirate', 'treasure', 'sticker', 'roarAsk', 'roarDone', 'aim', 'wait', 'seaHello', 'jewel', 'whale',
    'lastStand', 'lastTap', 'hintLast', 'lastWin', 'stormOpen', 'stormHello', 'stormWave2', 'sharkComing', 'sharkHere', 'sharkCharge',
    'sharkBump', 'sharkInk', 'hintShark', 'sharkDizzy', 'hintGrab', 'sharkBye', 'stormCrown',
    'roarReady', 'superRoar', 'superThrow', 'doubleSplash', 'golden', 'starfish', 'shop', 'buy', 'needMore',
    'mapStorm', 'mapBay', 'mapDeep', 'bayHello', 'bayCrown',
    'day_golden', 'day_rainbow', 'day_hat', 'day_disco', 'day_stars', 'babyHatch', 'babyGrow', 'babyBig',
    'voicePick', 'askSplash', 'askHooray', 'voiceDone', 'camAsk', 'camDone'];
for (let i = 1; i <= 15; i++)
    VOICE_IDS.push(`n${i}`);
for (const alts of Object.values(ALTS))
    VOICE_IDS.push(...alts);
/** One game of Inky, run by the shared host (engine/host.ts): taps in, pictures out. */
export function makeKraken(svc, opts = {}) {
    let ctx;
    let time = 0, startedAt = 0;
    // the game's own chances come from the seeded number, so a play can be replayed and tested
    const rnd = (a, b) => svc.rng.range(a, b);
    const pick = (xs) => svc.rng.pick(xs);
    // ---- sound (the shared engine: engine/audio.ts) --------------------------------------------------------------
    const audio = svc.audio;
    let sea = null;
    function playSea() { if (!sea && !svc.headless)
        sea = audio.play('sea-1', { gain: 0.22, rate: 0.85, loop: true }); }
    if (audio.has('sea-1'))
        playSea();
    else
        audio.load('sea-1', `${SOUND_LIBRARY}sea-1.mp3`, playSea);
    function noiseSrc(ac, noise) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; return s; }
    function roarSound() {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        const t = ac.currentTime, dur = 1.15;
        // a roar recorded on the title screen leads, and the made-up growl sits under it
        let peak = 0.9;
        if (myRoar) {
            playMonsterRoar(ac, master, myRoar, 1.1);
            peak = 0.4;
        }
        const out = ac.createGain();
        out.connect(master);
        out.gain.setValueAtTime(0.0001, t);
        out.gain.exponentialRampToValueAtTime(peak, t + 0.09);
        out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1100, t);
        lp.frequency.exponentialRampToValueAtTime(260, t + dur);
        lp.connect(out);
        const shaper = ac.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
            const x = i / 512 - 1;
            curve[i] = Math.tanh(x * 4);
        }
        shaper.curve = curve;
        shaper.connect(lp);
        const growl = ac.createGain();
        growl.gain.value = 0.7;
        growl.connect(shaper);
        const lfo = ac.createOscillator();
        lfo.frequency.value = 23;
        const lfoG = ac.createGain();
        lfoG.gain.value = 0.35;
        lfo.connect(lfoG);
        lfoG.connect(growl.gain);
        for (const [f0, f1] of [[78, 44], [117, 58], [61, 39]]) {
            const o = ac.createOscillator();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(f0 * vrnd(0.95, 1.05), t);
            o.frequency.exponentialRampToValueAtTime(f1, t + dur);
            o.connect(growl);
            o.start(t);
            o.stop(t + dur);
        }
        const n = noiseSrc(ac, noise);
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 420;
        bp.Q.value = 0.8;
        const ng = ac.createGain();
        ng.gain.value = 0.5;
        n.connect(bp);
        bp.connect(ng);
        ng.connect(shaper);
        n.start(t);
        n.stop(t + dur);
        lfo.start(t);
        lfo.stop(t + dur);
    }
    function inkSound() {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        const t = ac.currentTime;
        const n = noiseSrc(ac, noise);
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1800, t);
        lp.frequency.exponentialRampToValueAtTime(180, t + 0.4);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.7, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        n.connect(lp);
        lp.connect(g);
        g.connect(master);
        n.start(t);
        n.stop(t + 0.45);
        const o = ac.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(220, t);
        o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
        const og = ac.createGain();
        og.gain.setValueAtTime(0.5, t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        o.connect(og);
        og.connect(master);
        o.start(t);
        o.stop(t + 0.34);
    }
    function clackSound() {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        for (const dt of [0, 0.09]) {
            const t = ac.currentTime + dt;
            const n = noiseSrc(ac, noise);
            const hp = ac.createBiquadFilter();
            hp.type = 'bandpass';
            hp.frequency.value = 2400;
            hp.Q.value = 2;
            const g = ac.createGain();
            g.gain.setValueAtTime(0.8, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
            n.connect(hp);
            hp.connect(g);
            g.connect(master);
            n.start(t);
            n.stop(t + 0.06);
        }
    }
    function rumbleSound() {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        const t = ac.currentTime;
        const n = noiseSrc(ac, noise);
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 110;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(1.4, t + 1);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
        n.connect(lp);
        lp.connect(g);
        g.connect(master);
        n.start(t);
        n.stop(t + 2.7);
    }
    function fanfare() {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master } = gr;
        const notes = [523, 659, 784, 1047, 784, 1047];
        const lens = [0.14, 0.14, 0.14, 0.3, 0.14, 0.7];
        let t = ac.currentTime + 0.05;
        notes.forEach((f, i) => {
            const o = ac.createOscillator();
            o.type = 'triangle';
            o.frequency.value = f;
            const g = ac.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + lens[i] + 0.15);
            o.connect(g);
            g.connect(master);
            o.start(t);
            o.stop(t + lens[i] + 0.2);
            t += lens[i];
        });
    }
    function thunder(delay = 0) {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        const t = ac.currentTime + delay;
        const n = noiseSrc(ac, noise);
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1000, t);
        lp.frequency.exponentialRampToValueAtTime(110, t + 2.2);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(1.0, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
        n.connect(lp);
        lp.connect(g);
        g.connect(master);
        n.start(t);
        n.stop(t + 2.5);
    }
    /** The storm's rain: a soft hiss under everything while the stormy sea is up. */
    let rain = null;
    function startRain() {
        if (rain || svc.headless)
            return;
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        const n = noiseSrc(ac, noise);
        const hp = ac.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1500;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 7000;
        const g = ac.createGain();
        g.gain.value = 0.05;
        n.connect(hp);
        hp.connect(lp);
        lp.connect(g);
        g.connect(master);
        n.start();
        rain = n;
    }
    function stopRain() { try {
        rain?.stop();
    }
    catch { /* already stopped */ } rain = null; }
    function whoosh() {
        const gr = audio.graph();
        if (!gr)
            return;
        const { ctx: ac, master, noise } = gr;
        const t = ac.currentTime;
        const n = noiseSrc(ac, noise);
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(300, t);
        bp.frequency.exponentialRampToValueAtTime(1600, t + 0.9);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.6, t + 0.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        n.connect(bp);
        bp.connect(g);
        g.connect(master);
        n.start(t);
        n.stop(t + 1.2);
    }
    function growl() { audio.tone(82, 0.7, 'sawtooth', 0.12, 0.7); audio.tone(98, 0.6, 'sawtooth', 0.08, 0.6, 0.1); }
    function boing() { audio.tone(170, 0.45, 'sine', 0.32, 2.6); audio.tone(340, 0.3, 'triangle', 0.1, 1.8, 0.05); }
    function splashSound(big = false) { audio.play(vpick(['splash-1', 'splash-2', 'splash-3']), { gain: big ? 1.6 : 0.9, rate: big ? 0.62 : vrnd(0.9, 1.15) }); }
    function squawk() { audio.noise(0.14, 0.22, 3200); audio.tone(950, 0.22, 'square', 0.1, 0.5); audio.tone(800, 0.2, 'square', 0.08, 0.5, 0.16); }
    function chime() { audio.jingle([[1319, 0.08], [1760, 0.22]], 'sine', 0.18); }
    function twinkle() { audio.jingle([[2093, 0.05], [2637, 0.05], [3136, 0.12]], 'triangle', 0.08); }
    function boop() { audio.tone(330, 0.28, 'sine', 0.25, 2.2); }
    function blip() { audio.tone(1200, 0.08, 'square', 0.06, 0.7); audio.tone(900, 0.08, 'square', 0.06, 0.7, 0.07); }
    function clang() { if (!audio.playAny(['steel-1', 'steel-2'], { gain: 0.7, rate: 0.75 }))
        audio.tone(330, 0.5, 'triangle', 0.2, 0.9); }
    function bonkSound() { audio.tone(240, 0.16, 'square', 0.16, 0.5); audio.noise(0.07, 0.2, 2400); }
    function ouch() { audio.tone(560, 0.22, 'triangle', 0.18, 0.6); }
    function coinsSound() { if (!audio.playAny(['coins-1', 'coins-2'], { gain: 0.7, rate: vrnd(0.95, 1.1) }))
        audio.jingle([[988, 0.08], [1319, 0.16]], 'triangle', 0.2); }
    // the music follows the story: the deep sea under the ships, the crab's own tune, quiet for the crown, then happy
    let song = null;
    function keepMusic() {
        if (svc.headless || !audio.ctx)
            return;
        const want = phase === 'title' || phase === 'crown' ? null : phase.startsWith('crab') ? CRAB_SONG : phase.startsWith('shark') ? SHARK_SONG
            : phase === 'done' ? CROWN_SONG : mode === 'storm' ? STORM_SONG : DEEP;
        if (want === song)
            return;
        song = want;
        if (want)
            audio.music.play(want, want === DEEP || want === STORM_SONG ? 0.2 : 0.24);
        else
            audio.music.stop();
    }
    // the narrator (engine Voice): numbers are dropped when she is busy, the rest wait their turn
    /**
     * The lines heard most have other ways of saying them (lines.ts ALTS): on a page she picks one at random, so she does
     * not nag; with no screen (the tests) it is always the main line. Decoration only: the rules never hear her.
     */
    const spoken = (id) => { const alts = ALTS[id]; return alts && !svc.headless ? vpick([id, ...alts]) : id; };
    const say = (id, force = false) => svc.voice.say(spoken(id), { force, skippable: id.startsWith('n') });
    const busy = () => svc.voice.busy();
    // ---- the world ---------------------------------------------------------------------------------------------
    let phase = 'title', phaseT = 0, wave = 0, thrown = 0, lastTap = 0, hintAt = 0, firstPlay = true;
    // for the playtest report: how long the longest wait for a tap was, and how often the narrator had to help
    let longestWait = 0, hints = 0, tapCount = 0;
    let ships = [], sailors = [], shots = [], clouds = [], drops = [], splashes = [];
    let crab = null, crowned = 0, crownY = -120, roarT = 0, lastRoar = -9, blinkT = 3, blink = 0;
    let look = { x: 800, y: 300 }, hint = null, hintR = 120;
    // feel: a hit-stop freezes the world for a few frames on a big moment; slow motion and a camera push for the crab
    let freeze = 0, slow = 0, flash = 0;
    // the shared camera (shake, zoom punches, slow motion, the boss's name card) and springs for Inky's body and arms.
    // Drawing only: the rules never read any of it, so a play replays exactly; headless, none of it is even poked.
    const camera = new Camera(W, H);
    const body = new Squash();
    const armFx = ARM_OFF.map(() => ({ x: new Spring(0, 190, 10), y: new Spring(0, 190, 10) }));
    const deco = (f) => { if (!svc.headless)
        f(); };
    const jolt = (amount) => deco(() => camera.shake(amount));
    // squashes and stretches asked for between two frames are kept to the biggest of each, so a roar and a grab on the
    // same step do not add up to a pancake
    let wantSquash = 0, wantStretch = 0;
    const squish = (amount) => { wantSquash = Math.max(wantSquash, amount); };
    const stretchy = (amount) => { wantStretch = Math.max(wantStretch, amount); };
    const buzz = (strength, ms) => deco(() => { if (!svc.replay)
        camera.rumble(strength, ms); });
    // the stormy sea: which sea this is, the shark, the crab's wave, lightning (decoration: Math.random)
    let mode = 'story', shark = null, surge = null, sharkSaid = 0;
    let bolt = null, boltAt = 3;
    const cam = { z: 1, x: W / 2, y: H / 2 };
    let words = [];
    let chests = [], pile = 0;
    // the sticker book, kept in this browser (never written by a replay or the tests: the treasure is spent once)
    const book = loadBook();
    if (svc.headless || svc.replay)
        book.dry = true;
    const vparts = (opts.variant || '').split('|');
    /** The stormy sea and Inky's Sea open after the first crown (or when the play began with them open: the variant). */
    const unlocked = () => book.wins > 0 || vparts.includes('unlocked');
    // ---- the fifth round (28 November) ----
    /** Inky's roar: filled by splashes, bonks, ink and treasure; full, a tap on Inky sends everyone overboard. */
    let power = 0, powerSaid = false, superT = 0, superRoars = 0, fullAt = 0, roarSaidAt = 0;
    /** Style, for the starfish at the crown: double splashes, super throws, golden sailors, treasure caught and dropped. */
    let lastSplashAt = -9, doubles = 0, superThrows = 0, golden = 0, chestsCaught = 0, chestsDropped = 0;
    let starfishWon = 0, starfishT = 0, saidDouble = false, saidSuper = false, saidGolden = false, dblShownAt = -9;
    /** The arm the finger has hold of (dragging a sailor to throw him), and where the finger is now. */
    let grabbed = null, pointer = null, grabbedTap = null;
    /**
     * The big voyage: the deep, dark sea, then the stormy sea, then Treasure Bay, a crown at each. `stop` is the sea being
     * sailed (from the play's variant, so a replay sails the same one); `voyage` is whether this game is on the voyage.
     */
    let voyage = false, stop = Math.max(0, Math.min(2, Number(vparts.find((p) => p.startsWith('stop='))?.slice(5)) || 0));
    let mapT = 0, mapFrom = 0, bay = false, bayT = 0;
    // ---- the seventh round (28 November): their drawings and voices, today's surprise, the baby kraken ----
    /** Today's surprise (from the variant, so a replay has the same day). */
    const day = dayFromVariant(opts.variant);
    /** Their drawings (a ship) and their recorded shouts: decoration, kept in this browser, never in the rules. */
    let drawings = new Map(), clips = new Map(), clipsLoaded = false;
    if (!svc.headless && !svc.replay)
        void loadDrawings('kraken').then((m) => { drawings = m; });
    let voicePanel = false, recording = null, voiceT = 0;
    /** The baby kraken's stage when this game began, and a bounce when it cheers. */
    const babyStage = (n = book.found) => (n >= BABY_AT[2] ? 3 : n >= BABY_AT[1] ? 2 : n >= BABY_AT[0] ? 1 : 0);
    let babyCheer = 0, babyGiggle = 0, daySaid = false;
    /** The shop's page, and a tile shaking "not enough treasure". */
    let shopOpen = false, shopShake = null;
    const pics = svc.headless ? {} : loadPics('/art/kraken/');
    if (!svc.headless)
        loadDecoPics('/art/kraken/');
    let bookOpen = false, bookT = 0;
    const newStickers = [];
    // your own roar: recorded on the title screen, never during a replay
    let myRoar = null, roarLoaded = false;
    let rec = 'idle', recT = 0, recLevel = 0;
    const micOn = () => !svc.headless && !svc.replay && roarSupported();
    // the painted plates; the code-drawn sea is the fallback until they load (or if they never do)
    const art = svc.headless ? null : { sky: img('/art/kraken/sky.webp'), deep: img('/art/kraken/deep.webp') };
    // a slow device (an older tablet) drops the glows, which are the dearest thing to draw
    let lowFx = false, frameMs = 16, lastClock = -1;
    // things that answer a tap: jellyfish, a shoal of fish, a seagull now and then, the moon, shooting stars
    const jellies = [230, 470, 1130, 1380].map((x) => ({ x, y: rnd(380, 600), p: rnd(0, 6), glow: 0, zip: 0, hue: pick(['#8ff7ff', '#ff9ff3', '#b6ff7a', '#ffd36b']) }));
    const fish = Array.from({ length: 7 }, (_, i) => ({ dx: (i % 4) * 34 - 50, dy: Math.floor(i / 4) * 26 - 12 + (i % 2) * 6, sx: 0, sy: 0 }));
    const school = { x: -220, y: 470, dir: 1, scatter: 0 };
    let gull = null, gullAt = 9;
    let moonWink = 0, shooting = null, aimSaid = false, bonks = 0;
    // Inky's Sea, and the crown's jewels: whether he wore the crown when this game began, and the one falling now
    let seaT = 0, wore = false, jewelY = -80;
    let whale = null, whaleAt = 15;
    const jellyPos = (j) => ({
        x: j.x + Math.sin(time * 0.4 + j.p) * 20, y: j.y + Math.sin(time * 0.9 + j.p) * 16 - Math.sin((j.zip / 0.6) * Math.PI) * 90,
    });
    const glow = (n) => (lowFx ? 0 : n);
    const timers = [];
    const after = (s, fn) => timers.push({ at: time + s, fn });
    const stars = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(0, SURF - 30), r: rnd(0.8, 2.2), p: rnd(0, 6) }));
    const motes = Array.from({ length: 50 }, () => ({ x: rnd(0, W), y: rnd(SURF + 20, FLOOR), r: rnd(1, 3), p: rnd(0, 6), v: rnd(4, 12) }));
    const bubbles = [];
    const rocks = Array.from({ length: 14 }, (_, i) => ({ x: i * 125 + rnd(-30, 30), w: rnd(90, 190), h: rnd(25, 70) }));
    const weeds = Array.from({ length: 16 }, () => ({ x: rnd(20, W - 20), h: rnd(60, 140), p: rnd(0, 6) }));
    const tents = ARM_OFF.map((off, i) => ({
        i, off, ang: (ARM_ANG[i] * Math.PI) / 180, len: ARM_LEN[i], phase: rnd(0, 6),
        base: { x: 0, y: 0 }, tip: { x: HOME.x + off * 2, y: 780 }, from: { x: 0, y: 0 },
        mode: 'idle', t: 0, sailor: null, claw: -1, chest: null, grab: { x: 0, y: 0 }, dir: 1, aimX: null, pow: 0,
    }));
    const inkyY = () => HOME.y + Math.sin(time * 0.8) * 8;
    function reset() {
        ships = [];
        sailors = [];
        shots = [];
        clouds = [];
        drops = [];
        splashes = [];
        crab = null;
        crowned = 0;
        crownY = -120;
        wave = 0;
        thrown = 0;
        timers.length = 0;
        chests = [];
        words = [];
        pile = 0;
        freeze = 0;
        slow = 0;
        bookOpen = false;
        shark = null;
        surge = null;
        sharkSaid = 0;
        bolt = null;
        stopRain();
        for (const t of tents) {
            t.mode = 'idle';
            t.sailor = null;
            t.claw = -1;
            t.chest = null;
            t.aimX = null;
            t.pow = 0;
        }
        power = 0;
        powerSaid = false;
        superT = 0;
        superRoars = 0;
        lastSplashAt = -9;
        bonks = 0;
        doubles = 0;
        superThrows = 0;
        golden = 0;
        chestsCaught = 0;
        chestsDropped = 0;
        starfishWon = 0;
        starfishT = 0;
        grabbed = null;
        bay = false;
        bayT = 0;
        shopOpen = false;
    }
    function setPhase(p) { phase = p; phaseT = 0; lastTap = time; hintAt = 0; }
    function start() {
        audio.wake();
        loadMyRoar();
        reset();
        mode = 'story';
        wore = book.wins > 0;
        startedAt = time;
        setPhase('between');
        roar();
        if (firstPlay) {
            say('intro', true);
            say('intro2');
        }
        else
            say('intro2', true);
        if (day && !daySaid) {
            daySaid = true;
            say(`day_${day}`);
        }
        after(firstPlay ? 2 : 1.2, () => startWave(0));
        firstPlay = false;
    }
    function loadMyRoar() {
        const gr = audio.graph();
        loadMyClips();
        if (roarLoaded || !gr || svc.headless)
            return;
        roarLoaded = true;
        void loadRoar(gr.ctx).then((b) => { if (b)
            myRoar = b; });
    }
    function startRecording() {
        audio.wake();
        if (!audio.graph())
            return;
        rec = 'ask';
        recT = 0;
        say('roarAsk', true);
    }
    /** Treasure found: it goes in the book for the shop, and counts for ever towards the baby kraken growing up. */
    function findGold(n) {
        const was = babyStage();
        book.gold += n;
        book.found += n;
        saveBook(book);
        const now = babyStage();
        if (now > was) {
            babyCheer = 2;
            word(BABY.x, BABY.y - 120, now === 1 ? 'HATCHED!' : 'GROWING!', '#bfffd0', 60);
            after(0.8, () => say(now === 1 ? 'babyHatch' : now === 2 ? 'babyGrow' : 'babyBig'));
        }
    }
    /** One of their recorded shouts, if there is one (decoration: never in a replay or the tests). */
    function playClip(id, gain = 0.9, rate = 1) {
        const b = clips.get(id), gr = audio.graph();
        if (!b || !gr || svc.headless || svc.replay)
            return false;
        const s = gr.ctx.createBufferSource();
        s.buffer = b;
        s.playbackRate.value = rate;
        const g = gr.ctx.createGain();
        g.gain.value = gain;
        s.connect(g).connect(audio.voiceBus || gr.master);
        s.start();
        return true;
    }
    function loadMyClips() {
        const gr = audio.graph();
        if (clipsLoaded || !gr || svc.headless || svc.replay)
            return;
        clipsLoaded = true;
        void loadClips(gr.ctx, 'kraken').then((m) => { for (const [k, v] of m)
            clips.set(k, v); });
    }
    /** A sticker earned for the first time: it pops up, and the narrator says so. */
    function sticker(id) {
        if (!earn(book, id))
            return;
        newStickers.push({ id, t: 0 });
        svc.voice.say(spoken('sticker'), { skippable: true });
    }
    /**
     * A comic word. They no longer pile up (28 November): the same word again close by joins the first ("SPLASH! ×3")
     * and starts it over; and with more than five up, the smallest and oldest goes first, so the big moments always show.
     */
    function word(x, y, text, color = '#ffffff', size = 64) {
        const same = words.find((w) => w.text === text && w.t < 0.7 && Math.abs(w.x - x) < 260 && Math.abs(w.y - y) < 200);
        if (same) {
            same.n++;
            same.t = 0.12;
            same.x = (same.x + x) / 2;
            same.size = Math.min(size * 1.25, same.size + 4);
            return;
        }
        words.push({ x, y, text, t: 0, color, size, n: 1 });
        while (words.length > 5) {
            let k = 0;
            for (let i = 1; i < words.length - 1; i++)
                if (words[i].size < words[k].size || (words[i].size === words[k].size && words[i].t > words[k].t))
                    k = i;
            words.splice(k, 1);
        }
    }
    const waveList = () => (mode === 'storm' ? STORM_WAVES : WAVES);
    function startWave(n) {
        wave = n;
        for (const s of waveList()[n])
            addShip(s.kind, s.size, s.n, s.left, s.delay);
        setPhase('ships');
    }
    function addShip(kind, size, n, left, delay) {
        const ship = {
            kind, x: left ? -220 : W + 220, dir: left ? 1 : -1, speed: kind === 'boat' || kind === 'duck' ? rnd(95, 115) : rnd(70, 95),
            size, n0: n, sailors: [], phase: rnd(0, 6), fleeing: false, gone: false, entered: false, delay,
        };
        for (let k = 0; k < n; k++) {
            const pirate = kind === 'pirate', captain = pirate && k === 1;
            const gold = !captain && rnd(0, 1) < (bay || day === 'golden' ? 0.25 : 1 / 12);
            const sl = {
                x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, state: 'deck', ship, slot: k, skin: pick(SKINS),
                shirt: gold ? '#ffd54a' : captain ? '#2a2440' : pirate ? '#1d1d1d' : pick(SHIRTS),
                hat: captain ? 3 : pirate ? 1 : Math.floor(rnd(0, 3)), t: rnd(0, 6), dir: 1, targeted: false, pirate, captain, bonked: false,
                golden: gold, super: false,
            };
            ship.sailors.push(sl);
            sailors.push(sl);
        }
        ships.push(ship);
    }
    // ---- the big voyage ----------------------------------------------------------------------------------------
    /** Crowns won in this game (the first ever goes straight to the sea, with no map). */
    let crownsHere = 0;
    /**
     * The play button: on with the voyage, at the sea it has got to. The very first game goes straight in; after that the
     * map shows Inky swimming on from the sea just won (or, from the title, waiting at the sea he has got to).
     */
    function startVoyage() {
        if (stop === 0 && crownsHere === 0 && !vparts.includes('unlocked')) {
            sail();
            return;
        }
        audio.wake();
        loadMyRoar();
        reset();
        const fromDone = phase === 'done' && crownsHere > 0;
        showMap(fromDone && stop > 0 ? stop - 1 : stop, stop);
        // from the end screen the narrator has just named the next sea; from the title, say it now
        if (!fromDone || stop === 0)
            say(stop === 0 ? 'mapDeep' : stop === 1 ? 'mapStorm' : 'mapBay', true);
    }
    /** The map: Inky swims from one sea to the next, then off he goes (a tap goes sooner). */
    function showMap(from, to) {
        voyage = true;
        mapFrom = from;
        stop = to;
        mapT = 0;
        setPhase('map');
    }
    function sail() {
        if (stop === 0)
            start();
        else if (stop === 1)
            startStorm();
        else
            startBay();
        voyage = true;
    }
    /** Treasure Bay, the voyage's last sea: ships for 45 seconds, more golden sailors, and every ship drops treasure. */
    function startBay() {
        audio.wake();
        loadMyRoar();
        reset();
        mode = 'story';
        wore = book.wins > 0;
        startedAt = time;
        bay = true;
        bayT = BAY_TIME;
        setPhase('sea');
        seaT = 1;
        whaleAt = rnd(8, 14);
        roar();
        say('bayHello', true);
    }
    // ---- the super roar, and style --------------------------------------------------------------------------------
    function addPower(n) {
        if (power >= POWER_FULL)
            return;
        power = Math.min(POWER_FULL, power + n);
        if (power < POWER_FULL)
            return;
        fullAt = time;
        roarSaidAt = time;
        chime();
        word(HOME.x, inkyY() - 340, 'ROAR READY!', '#ffd54a', 60);
        if (!powerSaid) {
            powerSaid = true;
            say('roarReady');
        }
    }
    /** Inky full of roar, tapped: he roars so hard that every sailor in sight jumps overboard, and the boss reels. */
    function superRoar() {
        power = 0;
        superRoars++;
        superT = 1.6;
        lastRoar = -9;
        roar();
        roarT = 1.3;
        freeze = Math.max(freeze, 0.1);
        flash = Math.max(flash, 0.45);
        squish(1);
        deco(() => { camera.zoomPunch(1, HOME.x, inkyY() - 100); camera.shake(0.9); });
        buzz(1, 500);
        rumbleSound();
        word(HOME.x, inkyY() - 360, 'SUPER ROAR!', '#ffd54a', 104);
        say('superRoar', true);
        for (const sh of ships) {
            if (sh.gone || sh.fleeing || sh.delay > 0 || sh.x < 0 || sh.x > W)
                continue;
            for (const s of sh.sailors.filter((x) => !x.targeted)) {
                sh.sailors = sh.sailors.filter((x) => x !== s);
                s.state = 'flying';
                s.ship = null;
                s.bonked = true;
                s.vx = (s.x < HOME.x ? -1 : 1) * rnd(120, 260);
                s.vy = -rnd(520, 700);
                s.vr = rnd(-9, 9);
            }
            if (!sh.sailors.length)
                shipEmptied(sh);
        }
        if (crab && phase === 'crabInk') {
            // the crab drops its claws in fright: its eyes stay open a good while, and one ink goes in for free
            crab.open = true;
            crab.cycleT = -2.5;
            crab.recoil = 0.6;
            squirt(eyesPos(), () => { if (crab && phase === 'crabInk')
                crabSplat(); });
        }
        else if (crab && crab.state === 'frenzy') {
            crab.lastTaps = LAST_NEED - 1;
            tickle(crabPt(0, -40));
        }
        if (shark && phase === 'sharkFight' && (shark.state === 'circle' || shark.state === 'warn' || shark.state === 'charge' || shark.state === 'shake')) {
            const s = shark;
            s.dizzy++;
            s.bonks++;
            s.state = 'bonked';
            s.t = 0;
            s.vx = (s.x < HOME.x ? -1 : 1) * 520;
            word(s.x, s.y - 150, 'BONK!', '#ffe08a', 80);
        }
    }
    /** Ink in the crab's eyes. */
    function crabSplat() {
        const c = crab;
        c.inked++;
        c.recoil = 0.5;
        clackSound();
        freeze = Math.max(freeze, 0.07);
        addPower(1);
        word(eyesPos().x, eyesPos().y - 110, 'SPLAT!', '#c9a2ff', 60);
        const eye = c.inked === 3 ? 2 : (c.inked - 1) % 2;
        c.splats.push({ eye, dx: rnd(-8, 8), dy: rnd(-6, 6), r: eye === 2 ? 70 : 42 });
        cloud(eyesPos().x, eyesPos().y);
        if (c.inked >= 3 && phase === 'crabInk') {
            c.state = 'blind';
            setPhase('crabClaws');
            say('crabBlind', true);
            sticker('crab');
        }
    }
    /** Is this point on Inky's body? */
    const onInky = (p) => ((p.x - HOME.x) / 190) ** 2 + ((p.y - (inkyY() - 90)) / 230) ** 2 < 1;
    /** A drag let go: the sailor the finger had hold of is thrown that way; a long, fast one is a super throw. */
    function fling(f) {
        const t = grabbed && grabbed.sailor && (grabbed.mode === 'aim' || grabbed.mode === 'reach') ? grabbed : null;
        grabbed = null;
        grabbedTap = null;
        if (!t)
            return;
        const end = toWorld({ x: f.x, y: f.y });
        t.aimX = clamp(end.x + f.dx * 0.8, 70, W - 70);
        t.pow = Math.hypot(f.dx, f.dy);
        flings++;
        // already held up: away he goes at once (still reaching: he goes as soon as the arm has him)
        if (t.mode === 'aim') {
            t.dir = t.aimX >= t.tip.x ? 1 : -1;
            t.grab = { ...t.tip };
            t.mode = 'fling';
            t.t = 0;
            t.from = { ...t.tip };
        }
    }
    let flings = 0;
    /** Inky's Sea: no waves and no crab, ships for ever, a whale now and then. Open after the first crown. */
    function startSea() {
        audio.wake();
        loadMyRoar();
        reset();
        mode = 'story';
        wore = book.wins > 0;
        startedAt = time;
        setPhase('sea');
        seaT = 1;
        whaleAt = rnd(10, 16);
        say('seaHello', true);
    }
    /**
     * The stormy sea (the five-year-old's own pick): lightning, rain and big waves, two waves of ships, then the giant
     * shark. Open after the first crown, from the lightning button.
     */
    function startStorm() {
        audio.wake();
        loadMyRoar();
        reset();
        mode = 'storm';
        wore = book.wins > 0;
        startedAt = time;
        setPhase('between');
        roar();
        startRain();
        boltAt = 0.5;
        say('stormHello', true);
        after(2.6, () => startWave(0));
    }
    /** The last storm ship is empty: the fin comes, then the shark itself. */
    function startShark() {
        setPhase('sharkIn');
        say('sharkComing', true);
        rumbleSound();
        jolt(0.6);
        buzz(0.5, 300);
        shark = {
            x: W + 260, y: SURF + 30, dir: -1, face: -1, state: 'fin', t: 0, a: Math.PI, vx: 0, vy: 0, rot: 0, vr: 0,
            next: 3, dizzy: 0, inkedLap: false, splats: 0, charges: 0, bonks: 0, bumps: 0, grabs: 0, holds: 0, liftFrom: { x: 0, y: 0 },
        };
    }
    /** A lightning bolt from the clouds down to the sea at x (decoration: the jags come from Math.random). */
    function strikeAt(x) {
        const pts = [];
        let px = x + vrnd(-60, 60);
        for (let y = -10; y < SURF; y += vrnd(22, 40)) {
            pts.push({ x: px, y });
            px += vrnd(-34, 34);
        }
        pts.push({ x, y: surfY(x, time, 3.4) });
        bolt = { pts, t: 0 };
        flash = Math.max(flash, 0.32);
        thunder(vrnd(0.12, 0.45));
        jolt(0.12);
    }
    const toWorld = (p) => ({ x: cam.x + (p.x - cam.x) / cam.z, y: cam.y + (p.y - cam.y) / cam.z });
    function roar() {
        if (time - lastRoar < 0.8)
            return;
        lastRoar = time;
        roarT = 0.95;
        jolt(0.22);
        squish(0.7);
        roarSound();
    }
    // where a sailor stands on his rocking ship
    function deckPos(s) {
        const sh = s.ship;
        const rock = shipRock(sh);
        const lx = (s.slot - (sh.n0 - 1) / 2) * 46 * sh.size, ly = -DECK[sh.kind] * sh.size;
        const cy = SURF + 8 + Math.sin(time * 2 + sh.phase) * 3 + heave(sh);
        return { x: sh.x + lx * Math.cos(rock) - ly * Math.sin(rock), y: cy + lx * Math.sin(rock) + ly * Math.cos(rock) };
    }
    const shipRock = (sh) => Math.sin(time * 1.6 + sh.phase) * (mode === 'storm' ? (sh.fleeing ? 0.24 : 0.13) : sh.fleeing ? 0.16 : 0.05);
    /** In the storm the ships ride up and down the big waves. */
    const heave = (sh) => (mode === 'storm' ? Math.sin(time * 1.4 + sh.phase + sh.x * 0.004) * 16 : 0);
    // ---- crab geometry (in the crab's own frame, turned by its rot) ---------------------------------------------
    function crabPt(lx, ly) {
        const c = crab;
        const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
        const wob = c.state === 'blind' ? Math.sin(time * 3) * 18 : c.state === 'frenzy' ? Math.sin(time * 22) * 7 : 0;
        lx *= CRAB;
        ly *= CRAB;
        return { x: c.x + wob + lx * cs - ly * sn, y: c.y + lx * sn + ly * cs };
    }
    const clawPos = (i) => { const gd = crab?.guard ?? 0; return crabPt((i === 0 ? -1 : 1) * lerp(285, 95, gd), lerp(-175, -150, gd)); };
    const eyesPos = () => crabPt(0, -150);
    /** Where an arm holds on: a claw of the crab, or (in the storm) the shark's head (0) and tail (1). */
    const holdPos = (i) => (shark ? sharkGrab(i) : clawPos(i));
    // ---- shark geometry: it faces `dir` (1 right, -1 left), smaller on the far side of its loop ------------------
    const sharkScale = () => { const s = shark; return s.state === 'circle' ? 0.86 + 0.14 * Math.sin(s.a) : 1; };
    const sharkNose = () => { const s = shark, sc = sharkScale(); return { x: s.x + s.dir * 250 * sc, y: s.y + 12 * sc }; };
    const sharkEye = () => { const s = shark, sc = sharkScale(); return { x: s.x + s.dir * 165 * sc, y: s.y - 26 * sc }; };
    const sharkGrab = (i) => { const s = shark; return { x: s.x + s.dir * (i === 0 ? 130 : -190), y: s.y + (i === 0 ? 0 : -10) }; };
    function onShark(p) {
        if (!shark)
            return false;
        const s = shark, sc = sharkScale();
        return ((p.x - s.x) / (290 * sc)) ** 2 + ((p.y - s.y) / (115 * sc)) ** 2 < 1 || dist(p, sharkNose()) < 150;
    }
    const loopPt = (a) => ({ x: LOOP.x + Math.cos(a) * LOOP.rx, y: LOOP.y + Math.sin(a) * LOOP.ry });
    /** The angle on the loop nearest where the shark is now, so it swims back onto it smoothly. */
    const loopAngle = (s) => Math.atan2(clamp((s.y - LOOP.y) / LOOP.ry, -1, 1), clamp((s.x - LOOP.x) / LOOP.rx, -1, 1));
    function onCrab(p) {
        if (!crab)
            return false;
        const c = crabPt(0, 0);
        if (((p.x - c.x) / (250 * CRAB)) ** 2 + ((p.y - c.y) / (150 * CRAB)) ** 2 < 1)
            return true;
        return dist(p, clawPos(0)) < 120 || dist(p, clawPos(1)) < 120 || dist(p, eyesPos()) < 110;
    }
    // ---- arms --------------------------------------------------------------------------------------------------
    function freeArm(target) {
        let best = null, bd = Infinity;
        for (const t of tents) {
            if (t.mode !== 'idle')
                continue;
            const d = Math.abs(t.base.x - target.x) + Math.abs(t.base.y - target.y) * 0.2;
            if (d < bd) {
                bd = d;
                best = t;
            }
        }
        return best;
    }
    function restTip(t) {
        const x = t.base.x + Math.cos(t.ang) * t.len + Math.sin(time * 0.9 + t.phase) * 30;
        const y = t.base.y + Math.sin(t.ang) * t.len + Math.cos(time * 0.7 + t.phase) * 20;
        return { x, y: Math.min(y, FLOOR - 12) };
    }
    function reachFor(t, s, claw, chest = null) {
        t.mode = 'reach';
        t.t = 0;
        t.from = { ...t.tip };
        t.sailor = s;
        t.claw = claw;
        t.chest = chest;
        t.aimX = null;
        t.pow = 0;
        if (s)
            s.targeted = true;
        if (chest)
            chest.state = 'targeted';
        if (claw >= 0 && crab)
            crab.claws[claw].pending = true;
        roar();
    }
    function stepArm(t, dt) {
        const ib = inkyY();
        t.base = { x: HOME.x + t.off, y: ib + 40 + (1 - (Math.abs(t.off) / 150) ** 2) * 62 };
        t.t += dt;
        if (t.mode === 'idle') {
            const r = restTip(t);
            t.tip.x = lerp(t.tip.x, r.x, 0.08);
            t.tip.y = lerp(t.tip.y, r.y, 0.08);
            return;
        }
        if (t.mode === 'reach') {
            const target = t.chest ? { x: t.chest.x, y: t.chest.y } : t.sailor ? (t.sailor.state === 'deck' ? deckPos(t.sailor) : t.tip) : holdPos(t.claw);
            const k = easeOut(t.t / REACH);
            t.tip = { x: lerp(t.from.x, target.x, k), y: lerp(t.from.y, target.y, k) };
            if (t.t >= REACH) {
                if (t.chest) {
                    t.chest.state = 'held';
                    t.mode = 'carry';
                    t.t = 0;
                    t.from = { ...t.tip };
                    freeze = Math.max(freeze, 0.05);
                }
                else if (t.sailor) {
                    const s = t.sailor;
                    if (s.state !== 'deck') {
                        t.mode = 'return';
                        t.t = 0;
                        t.from = { ...t.tip };
                        t.sailor = null;
                        return;
                    }
                    const sh = s.ship;
                    sh.sailors = sh.sailors.filter((x) => x !== s);
                    if (!sh.sailors.length)
                        shipEmptied(sh);
                    s.state = 'held';
                    s.ship = null;
                    freeze = Math.max(freeze, 0.06);
                    // the grab: Inky squashes, the arm gives a tug
                    squish(0.35);
                    deco(() => armFx[t.i].y.kick(-160));
                    t.dir = s.x - HOME.x > 0 ? 1 : s.x - HOME.x < 0 ? -1 : pick([-1, 1]);
                    if (Math.abs(clamp(s.x + t.dir * 560, 70, W - 70) - s.x) < 300)
                        t.dir = -t.dir;
                    t.grab = { ...t.tip };
                    t.t = 0;
                    // flung while the arm was still reaching (grab and swish in one go): straight into the throw
                    if (t.aimX !== null) {
                        t.dir = t.aimX >= t.tip.x ? 1 : -1;
                        t.mode = 'fling';
                        t.from = { ...t.tip };
                    }
                    else
                        t.mode = 'aim';
                    if (!aimSaid && t.mode === 'aim') {
                        aimSaid = true;
                        say('aim');
                    }
                }
                else if (shark) {
                    // the dizzy shark: an arm takes its head, another its tail, and when they all hold, up it goes
                    t.mode = 'hold';
                    shark.holds++;
                    freeze = Math.max(freeze, 0.07);
                    squish(0.6);
                    bonkSound();
                    if (shark.holds >= shark.grabs && shark.state === 'dizzy') {
                        setPhase('sharkToss');
                        shark.state = 'lift';
                        shark.t = 0;
                        shark.liftFrom = { x: shark.x, y: shark.y };
                        after(0.4, roar);
                    }
                }
                else if (crab) {
                    if (crab.state !== 'blind') {
                        // the crab is up on its legs for its last stand: the claw snaps away from the arm (try again after)
                        crab.claws[t.claw].pending = false;
                        t.claw = -1;
                        t.mode = 'return';
                        t.t = 0;
                        t.from = { ...t.tip };
                        word(t.tip.x, t.tip.y - 50, 'SNAP!', '#ffb3a8', 44);
                        return;
                    }
                    crab.claws[t.claw].grab = true;
                    t.mode = 'hold';
                    clackSound();
                    freeze = Math.max(freeze, 0.08);
                    squish(0.6);
                    if (crab.claws.every((c) => c.grab)) {
                        setPhase('crabThrow');
                        crab.state = 'lift';
                        crab.t = 0;
                        crab.liftFrom = crab.y;
                        after(0.4, roar);
                    }
                    else if (!crab.lastDone)
                        startLastStand();
                    else
                        say('oneClaw', true);
                }
            }
            return;
        }
        if (t.mode === 'aim') {
            if (t === grabbed && pointer) {
                // the finger has hold of him: he follows it on a short leash, and waits as long as the finger stays down
                const dx = pointer.x - t.grab.x, dy = pointer.y - t.grab.y, d = Math.hypot(dx, dy) || 1, k = d > 260 ? 260 / d : 1;
                t.tip = { x: lerp(t.tip.x, t.grab.x + dx * k, 0.35), y: lerp(t.tip.y, Math.min(SURF + 120, t.grab.y + dy * k), 0.35) };
                t.t = Math.min(t.t, 0.25);
            }
            else {
                // held up high and wriggling, waiting for a tap that says where to throw; after a moment Inky throws anyway
                const k = easeOut(t.t / 0.25);
                t.tip = { x: t.grab.x + Math.sin(t.t * 9) * 6, y: t.grab.y - 60 * k };
            }
            if (t.t >= AIM_WAIT) {
                t.grab = { ...t.tip };
                t.mode = 'windup';
                t.t = 0;
            }
        }
        else if (t.mode === 'windup') {
            const k = easeInOut(t.t / WINDUP);
            t.tip = { x: t.grab.x - t.dir * 90 * k, y: t.grab.y - 50 * k };
            if (t.t >= WINDUP) {
                t.mode = 'fling';
                t.t = 0;
                t.from = { ...t.tip };
            }
        }
        else if (t.mode === 'fling') {
            const k = easeOut(t.t / FLING);
            t.tip = { x: lerp(t.from.x, t.grab.x + t.dir * 140, k), y: lerp(t.from.y, t.grab.y - 80, k) };
            if (t.t >= FLING && t.sailor) {
                const s = t.sailor, p = t.tip;
                const auto = clamp(p.x + t.dir * rnd(460, 640), 70, W - 70);
                const land = t.aimX ?? auto;
                const sup = t.pow >= SUPER_POW;
                t.aimX = null;
                t.pow = 0;
                // a high arc that stays on screen: the top of the flight is just under the top edge (a super throw goes higher)
                s.vy = -Math.sqrt(2 * G * Math.max(40, p.y - (sup ? 30 : 90))) * rnd(0.92, 1);
                if (sup) {
                    s.super = true;
                    superThrows++;
                    word(p.x, p.y - 90, 'SUPER THROW!', '#ff9ff3', 72);
                    whoosh();
                    jolt(0.25);
                    if (!saidSuper) {
                        saidSuper = true;
                        say('superThrow');
                    }
                }
                const ft = (-s.vy + Math.sqrt(s.vy * s.vy + 2 * G * (SURF - p.y))) / G;
                s.vx = (land - p.x) / ft;
                s.vr = t.dir * rnd(6, 10);
                s.state = 'flying';
                s.dir = t.dir;
                t.sailor = null;
                t.mode = 'return';
                t.t = 0;
                t.from = { ...t.tip };
                // the throw: Inky stretches, and the arm follows through past the release and springs back
                stretchy(0.55);
                deco(() => { armFx[t.i].x.kick(t.dir * 680); armFx[t.i].y.kick(-280); });
            }
        }
        else if (t.mode === 'hold') {
            if (crab || shark)
                t.tip = holdPos(t.claw);
        }
        else if (t.mode === 'carry' && t.chest) {
            const k = easeInOut(t.t / 0.75);
            t.tip = { x: lerp(t.from.x, PILE.x, k), y: lerp(t.from.y, PILE.y - 30, k) - Math.sin(k * Math.PI) * 120 };
            t.chest.x = t.tip.x;
            t.chest.y = t.tip.y;
            if (t.t >= 0.75) {
                // the treasure lasts now: it goes in the book, for the shop
                t.chest.state = 'gone';
                t.chest = null;
                pile++;
                chestsCaught++;
                findGold(1);
                addPower(2);
                coinsSound();
                for (let i = 0; i < 24; i++)
                    drops.push({ x: PILE.x + rnd(-30, 30), y: PILE.y - 30, vx: rnd(-160, 160), vy: -rnd(200, 420), r: rnd(4, 7), life: 2.2, t: 0, color: pick(['#ffd54a', '#ffe98a', '#f4b400']) });
                word(PILE.x, PILE.y - 120, 'TREASURE!', '#ffd54a', 52);
                sticker('treasure');
                t.mode = 'return';
                t.t = 0;
                t.from = { ...t.tip };
            }
        }
        else if (t.mode === 'poke') {
            // a quick bop (a tickle for the crab, a tap on the shark's nose), then home
            const k = easeOut(t.t / 0.14);
            t.tip = { x: lerp(t.from.x, t.grab.x, k), y: lerp(t.from.y, t.grab.y, k) };
            if (t.t >= 0.14) {
                t.mode = 'return';
                t.t = 0;
                t.from = { ...t.tip };
                deco(() => armFx[t.i].x.kick((t.grab.x - t.base.x) * 2));
            }
        }
        else if (t.mode === 'return') {
            const r = restTip(t), k = easeInOut(t.t / RETURN);
            t.tip = { x: lerp(t.from.x, r.x, k), y: lerp(t.from.y, r.y, k) };
            if (t.t >= RETURN) {
                t.mode = 'idle';
                t.claw = -1;
                t.chest = null;
            }
        }
        if (t.sailor && t.sailor.state === 'held') {
            t.sailor.x = t.tip.x;
            t.sailor.y = t.tip.y - 10;
        }
    }
    function poke(p) {
        const arm = freeArm(p);
        if (arm) {
            arm.mode = 'poke';
            arm.t = 0;
            arm.from = { ...arm.tip };
            arm.grab = { x: p.x, y: p.y };
        }
    }
    // ---- the crab's last stand ----------------------------------------------------------------------------------
    /** One claw caught: the crab rears up, clacks both claws, stamps out a great wave, then must be tickled quickly. */
    function startLastStand() {
        const c = crab;
        c.state = 'rear';
        c.t = 0;
        c.lastTaps = 0;
        say('lastStand', true);
        clackSound();
        deco(() => camera.zoomPunch(0.6, c.x, c.y - 120));
    }
    /** A tap on the crab in its last stand: an arm tickles it. Five, and over it goes. */
    function tickle(p) {
        const c = crab;
        c.lastTaps++;
        c.recoil = 0.3;
        clackSound();
        squish(0.25);
        jolt(0.16);
        poke(p);
        word(p.x + vrnd(-40, 40), p.y - 90, c.lastTaps % 2 ? 'TICKLE!' : 'BOP!', '#ffe08a', 54);
        audio.tone(480 + c.lastTaps * 110, 0.12, 'square', 0.1, 1.4);
        if (c.lastTaps < LAST_NEED)
            return;
        // the big finish: a hit-stop, slow motion, a zoom on the crab and KER-PLONK, and it topples over dizzy
        c.state = 'topple';
        c.t = 0;
        freeze = Math.max(freeze, 0.12);
        slow = Math.max(slow, 0.7);
        say('lastWin', true);
        roar();
        rumbleSound();
        fanfare();
        deco(() => { camera.zoomPunch(1, c.x, c.y - 80); camera.shake(0.85); camera.slowMo(0.45, 0.8); });
        buzz(1, 400);
        word(c.x, c.y - 300, 'KER-PLONK!', '#ffd54a', 96);
        for (let i = 0; i < 36; i++)
            drops.push({ x: c.x + vrnd(-120, 120), y: c.y - 120, vx: vrnd(-260, 260), vy: -vrnd(120, 380), r: vrnd(6, 11), life: 2.2, t: 0, color: vpick(['#fff36b', '#ffd54a', '#ff9ff3', '#8ff7ff']) });
    }
    /** A tap while an arm holds a sailor up: throw him there. */
    function throwAt(t, p) {
        t.aimX = clamp(p.x, 70, W - 70);
        t.dir = t.aimX >= t.grab.x ? 1 : -1;
        t.grab = { ...t.tip };
        t.mode = 'windup';
        t.t = 0;
    }
    /** A flying sailor hits a seagull, or comes down on a ship and knocks one of its sailors off. One bonk each. */
    function bonk(s) {
        if (gull && gull.state === 'fly' && dist(s, gull) < 70) {
            s.bonked = true;
            gull.state = 'hit';
            gull.t = 0;
            gull.vy = -220;
            freeze = Math.max(freeze, 0.05);
            word(gull.x, gull.y - 30, 'BONK!', '#ffe08a', 50);
            squawk();
            return;
        }
        if (s.vy <= 0 || s.y > SURF - 10)
            return;
        for (const sh of ships) {
            if (sh.gone || sh.fleeing || sh.delay > 0 || !sh.sailors.length)
                continue;
            if (Math.abs(s.x - sh.x) > 115 * sh.size || s.y < SURF - 230 * sh.size)
                continue;
            const k = sh.sailors.filter((x) => !x.targeted).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
            s.bonked = true;
            s.vx = -s.vx * 0.35;
            s.vy = -330;
            freeze = Math.max(freeze, 0.06);
            word(s.x, s.y - 60, 'BONK!', '#ffe08a', 58);
            bonkSound();
            bonks++;
            addPower(1);
            if (k) {
                sh.sailors = sh.sailors.filter((x) => x !== k);
                k.state = 'flying';
                k.ship = null;
                k.bonked = true;
                k.vx = (k.x < sh.x ? -1 : 1) * rnd(140, 220);
                k.vy = -rnd(480, 560);
                k.vr = rnd(-8, 8);
                if (!sh.sailors.length)
                    shipEmptied(sh);
            }
            return;
        }
    }
    /** Taps on everything else: nothing in the sea is dead to a five-year-old's finger. True when something answered. */
    function react(p) {
        if (whale && whale.spout <= 0 && Math.abs(p.x - whale.x) < 190 && Math.abs(p.y - whale.y) < 90) {
            // the whale spouts a fountain and sings
            whale.spout = 1.6;
            splash(whale.x + whale.dir * 90, 1.4);
            word(whale.x, SURF - 230, 'WHOOSH!', '#bfe9ff', 60);
            audio.tone(220, 0.9, 'sine', 0.22, 1.6);
            audio.tone(330, 0.7, 'sine', 0.16, 0.7, 0.5);
            if (!svc.voice.busy())
                say('whale');
            return true;
        }
        if (gull && gull.state === 'fly' && dist(p, gull) < 75) {
            gull.state = 'flee';
            squawk();
            word(gull.x, gull.y + 50, 'SQUAWK!', '#ffffff', 40);
            return true;
        }
        if (p.y < SURF) {
            // the stormy sky: a tap calls down the lightning
            if (mode === 'storm') {
                strikeAt(p.x);
                word(p.x, Math.max(70, p.y), 'CRACK!', '#fff36b', 56);
                return true;
            }
            if (dist(p, MOON) < 75) {
                moonWink = 1.6;
                chime();
                return true;
            }
            shooting = { x: p.x, y: p.y, t: 0 };
            twinkle();
            return true;
        }
        for (const j of jellies)
            if (dist(p, jellyPos(j)) < 65) {
                j.glow = 1;
                j.zip = 0.6;
                boop();
                return true;
            }
        if (dist(p, school) < 120) {
            school.scatter = 1.2;
            for (const f of fish) {
                f.sx = rnd(-70, 70);
                f.sy = rnd(-60, 60);
            }
            blip();
            return true;
        }
        // Inky himself: he roars and wiggles
        const iy = inkyY();
        if (((p.x - HOME.x) / 190) ** 2 + ((p.y - (iy - 90)) / 230) ** 2 < 1) {
            roar();
            squish(0.9);
            return true;
        }
        if (!crab && dist(p, ANCHOR) < 110) {
            clang();
            word(ANCHOR.x, ANCHOR.y - 130, 'CLANG!', '#e6e6e6', 48);
            return true;
        }
        return false;
    }
    /** A tap in the shark fight: its nose as it charges is a BONK; anywhere on it squirts ink at its eyes. */
    function tapShark(p) {
        const s = shark;
        if ((s.state === 'warn' || s.state === 'charge') && dist(p, sharkNose()) < 150) {
            const n = sharkNose();
            s.dizzy++;
            s.bonks++;
            s.state = 'bonked';
            s.t = 0;
            s.vx = -s.dir * 520;
            addPower(1);
            freeze = Math.max(freeze, 0.09);
            bonkSound();
            boing();
            squish(0.4);
            poke(n);
            word(n.x, n.y - 90, 'BONK!', '#ffe08a', 76);
            deco(() => { camera.zoomPunch(0.7, n.x, n.y); camera.shake(0.45); });
            buzz(0.6, 160);
            return true;
        }
        if ((s.state === 'circle' || s.state === 'warn' || s.state === 'charge' || s.state === 'bump') && onShark(p)) {
            squirt(sharkEye(), () => {
                if (!shark)
                    return;
                const e = sharkEye();
                cloud(e.x, e.y);
                // one ink a lap: then it shakes its head and comes straight for Inky
                if (shark.inkedLap || !(shark.state === 'circle' || shark.state === 'warn' || shark.state === 'charge'))
                    return;
                shark.inkedLap = true;
                shark.dizzy++;
                shark.splats++;
                shark.state = 'shake';
                shark.t = 0;
                shark.rot = 0;
                addPower(1);
                freeze = Math.max(freeze, 0.07);
                clackSound();
                word(e.x, e.y - 100, 'SPLAT!', '#c9a2ff', 64);
                if (shark.splats === 1)
                    say('sharkInk');
            });
            return true;
        }
        return false;
    }
    /** The last sailor is off: the ship runs for it, and a big ship drops its treasure. */
    function shipEmptied(sh) {
        sh.fleeing = true;
        sh.dir = sh.x < W / 2 ? -1 : 1;
        sticker('ship');
        // big ships drop treasure; in Treasure Bay every ship does
        if (sh.kind === 'pirate' || sh.kind === 'galleon' || bay) {
            chests.push({ x: clamp(sh.x, 220, W - 220), y: SURF + 6, state: 'sink', t: 0, wob: rnd(0, 6) });
            chestsDropped++;
            splash(clamp(sh.x, 220, W - 220), 0.8);
            after(0.6, () => say('treasure'));
        }
    }
    // ---- ink and water -----------------------------------------------------------------------------------------
    function squirt(to, hit) {
        const from = { x: HOME.x, y: inkyY() + 78 };
        sticker('ink');
        shots.push({ from, to, t: 0, hit: hit || (() => cloud(to.x, to.y)) });
        inkSound();
    }
    function cloud(x, y, big = false) {
        clouds.push({ x, y, t: 0, life: big ? 3.2 : 2.4, blobs: Array.from({ length: big ? 12 : 8 }, () => ({ dx: rnd(-50, 50), dy: rnd(-40, 40), r: rnd(30, 60) * (big ? 1.4 : 1) })) });
    }
    function splash(x, s = 1) {
        splashes.push({ x, t: 0, s });
        // a big splash shakes the picture; the biggest punch in on it too
        if (s > 2) {
            jolt(0.7);
            deco(() => camera.zoomPunch(0.8, x, SURF));
            buzz(0.8, 300);
        }
        else if (s > 1.2)
            jolt(0.12);
        flash = Math.max(flash, s > 2 ? 0.6 : s > 1.2 ? 0.16 : 0);
        if (s > 1.2)
            word(x, SURF - 150 * Math.min(2, s / 1.7), s > 2 ? 'KER-SPLOOSH!' : 'SPLASH!', '#e8f6ff', s > 2 ? 96 : 66);
        // their own SPLASH! shout: on the biggest splashes, and on one in three of the rest
        if (s > 1.2 && (s > 2 || vrnd(0, 1) < 0.34))
            playClip('splash', 0.8, vrnd(0.92, 1.1));
        if (s > 1.2)
            babyCheer = Math.max(babyCheer, 0.8);
        for (let i = 0; i < 26 * s; i++) {
            drops.push({ x: x + rnd(-20, 20) * s, y: SURF, vx: rnd(-160, 160) * s, vy: -rnd(250, 620) * Math.sqrt(s), r: rnd(3, 7) * Math.sqrt(s), life: rnd(0.8, 1.4), t: 0, color: pick(['#e8f6ff', '#a9dcff', '#ffffff']) });
        }
        splashSound(s > 2);
    }
    // ---- taps --------------------------------------------------------------------------------------------------
    function tap(screen) {
        lastTap = time;
        hint = null;
        hintAt = 0;
        tapCount++;
        // the buttons on the title and the end: the sticker book, and the microphone for your own roar
        if (bookOpen) {
            bookOpen = false;
            return;
        }
        if (shopOpen) {
            shopTap(screen);
            return;
        }
        if (rec === 'ask' || rec === 'recording')
            return;
        const menu = phase === 'title' || (phase === 'done' && phaseT > 1.5);
        if (menu && dist(screen, BOOK) < 60) {
            bookOpen = true;
            bookT = 0;
            return;
        }
        if (menu && shopShown() && dist(screen, SHOP_BTN) < 64) {
            shopOpen = true;
            shopShake = null;
            bookT = 0;
            say('shop', true);
            return;
        }
        if (phase === 'title' && micOn() && dist(screen, MIC) < 60) {
            startRecording();
            return;
        }
        if (menu && unlocked() && dist(screen, SEA_BTN) < 64) {
            voyage = false;
            startSea();
            return;
        }
        if (menu && unlocked() && dist(screen, STORM_BTN) < 70) {
            startStorm();
            voyage = false;
            return;
        }
        if (phase === 'sea' && dist(screen, HOME_BTN) < 50) {
            reset();
            setPhase('title');
            audio.music.stop();
            song = null;
            return;
        }
        if (phase === 'map') {
            if (mapT > 1)
                sail();
            return;
        }
        // the big button: on with the voyage
        if (phase === 'title') {
            startVoyage();
            return;
        }
        // play again: on with the voyage, or the same sea as the one just won
        if (phase === 'done') {
            if (phaseT > 1.5) {
                if (voyage)
                    startVoyage();
                else if (mode === 'storm')
                    startStorm();
                else
                    start();
            }
            return;
        }
        const p = toWorld(screen);
        look = { ...p };
        // Inky full of roar: a tap on him is the super roar
        const fighting = phase === 'ships' || phase === 'between' || phase === 'sea' || phase === 'crabInk' || phase === 'crabClaws' || phase === 'sharkFight';
        if (power >= POWER_FULL && fighting && onInky(p)) {
            superRoar();
            return;
        }
        // treasure first: it is small and sinking, so a tap anywhere near it counts
        const chest = chests.find((c) => (c.state === 'sink' || c.state === 'floor') && dist(p, c) < 90);
        if (chest) {
            const arm = freeArm(chest);
            if (arm) {
                reachFor(arm, null, -1, chest);
                return;
            }
        }
        // an arm holding a sailor up: this tap says where to throw him (the longest-waiting one first)
        const aiming = tents.filter((t) => t.mode === 'aim').sort((a, b) => b.t - a.t)[0];
        if (aiming) {
            // a finger put down on the held sailor takes hold of him: drag, and let go to throw (lift it straight off and
            // Inky throws him himself); anywhere else, the tap says where to throw him
            // a tap while he is held takes hold of him: let go where you are and he is thrown there, as before; drag and let
            // go, and he is flung that way
            if (aiming.sailor) {
                grabbed = aiming;
                grabbedTap = { ...p };
                return;
            }
            throwAt(aiming, p);
            return;
        }
        if (phase === 'ships' || phase === 'between' || phase === 'sea') {
            let best = null, bd = Infinity;
            for (const sh of ships) {
                if (sh.gone || sh.fleeing)
                    continue;
                const inside = Math.abs(p.x - sh.x) < 150 * sh.size && p.y > SURF - 250 * sh.size && p.y < SURF + 70;
                if (!inside)
                    continue;
                for (const s of sh.sailors) {
                    if (s.targeted)
                        continue;
                    const d = dist(p, deckPos(s));
                    if (d < bd) {
                        bd = d;
                        best = s;
                    }
                }
            }
            // the finger that tapped him keeps hold: drag it off the ship and let go, and he is thrown that way
            if (best) {
                const arm = freeArm(deckPos(best));
                if (arm) {
                    reachFor(arm, best, -1);
                    grabbed = arm;
                    grabbedTap = null;
                }
                return;
            }
        }
        if (phase === 'crabInk' && crab && onCrab(p)) {
            // the ink goes in if the claws were open when it left Inky or when it arrives: generous to small fingers
            const openAtFire = crab.guard < 0.5;
            squirt(eyesPos(), () => {
                if (!crab)
                    return;
                if (!openAtFire && crab.guard >= 0.5) {
                    clackSound();
                    crab.recoil = 0.3;
                    cloud(eyesPos().x, eyesPos().y);
                    word(eyesPos().x, eyesPos().y - 110, 'BLOCKED!', '#ffb3a8', 50);
                    if (!crab.warned) {
                        crab.warned = true;
                        say('wait', true);
                    }
                    return;
                }
                crabSplat();
            });
            return;
        }
        if (phase === 'crabClaws' && crab && crab.state !== 'blind') {
            // the last stand: rearing up and toppling over take no taps; while it rages, every tap on it is a tickle
            if (crab.state === 'frenzy' && (onCrab(p) || dist(p, clawPos(0)) < 170 || dist(p, clawPos(1)) < 170))
                tickle(p);
            return;
        }
        if ((phase === 'sharkFight' || phase === 'sharkIn') && shark && tapShark(p))
            return;
        if (phase === 'sharkDizzy' && shark && shark.state === 'dizzy' && (onShark(p) || dist(p, shark) < 260)) {
            if (shark.grabs === 0)
                for (const i of [0, 1]) {
                    const arm = freeArm(sharkGrab(i));
                    if (arm) {
                        reachFor(arm, null, i);
                        shark.grabs++;
                    }
                }
            return;
        }
        if (phase === 'crabClaws' && crab) {
            let best = -1, bd = Infinity;
            for (let i = 0; i < 2; i++) {
                if (crab.claws[i].grab || crab.claws[i].pending)
                    continue;
                const d = dist(p, clawPos(i));
                if (d < bd) {
                    bd = d;
                    best = i;
                }
            }
            if (best >= 0 && (bd < 170 || onCrab(p))) {
                const arm = freeArm(clawPos(best));
                if (arm)
                    reachFor(arm, null, best);
                return;
            }
        }
        if (react(p))
            return;
        if (p.y > SURF + 30)
            squirt(p);
    }
    // ---- the treasure shop -------------------------------------------------------------------------------------
    const shopShown = () => book.gold > 0 || book.owned.length > 0;
    function shopTap(screen) {
        const i = tileHit(screen.x, screen.y, W / 2, H / 2);
        if (i < 0) {
            shopOpen = false;
            return;
        }
        const res = useItem(book, SHOP[i]);
        if (res === 'short') {
            shopShake = { i, t: 0 };
            boop();
            say('needMore', true);
            return;
        }
        if (res === 'bought') {
            coinsSound();
            fanfare();
            say('buy', true);
        }
        else
            chime();
        // the eyes go on at once: Inky blinks his new glow at you
        if (SHOP[i].kind === 'eyes') {
            blink = 0.16;
            roar();
        }
    }
    // ---- the shark ---------------------------------------------------------------------------------------------
    function toDizzy() {
        const s = shark;
        s.state = 'dizzy';
        s.t = 0;
        s.rot = 0;
        s.vx = 0;
        setPhase('sharkDizzy');
        say('sharkDizzy', true);
        roar();
        word(s.x, s.y - 170, 'DIZZY!', '#fff36b', 80);
    }
    /** After a bonk, a bump or a shake: back onto the loop, and round again before the next charge. */
    function backToLoop(s, wait) {
        s.state = 'circle';
        s.t = 0;
        s.rot = 0;
        s.a = loopAngle(s);
        s.next = wait;
    }
    function stepShark(dt) {
        const s = shark;
        s.t += dt;
        s.face = lerp(s.face, s.dir, Math.min(1, dt * 7));
        if (s.state === 'fin') {
            // first only its fin, cutting across the stormy surface; then it comes up into its loop round Inky
            s.x -= 520 * dt;
            s.y = SURF + 30;
            if (s.x < -320) {
                s.x = -260;
                s.y = LOOP.y + 120;
                s.a = Math.PI * 0.9;
                s.state = 'circle';
                s.t = 0;
                s.next = 3.5;
                s.dir = 1;
                setPhase('sharkFight');
                say('sharkHere');
                growl();
                jolt(0.4);
                deco(() => camera.intro('GIANT SHARK', 'the king of the stormy sea', 3.2));
            }
        }
        else if (s.state === 'circle') {
            s.a += 0.6 * dt;
            const p = loopPt(s.a), k = Math.min(1, dt * 2.4);
            s.x = lerp(s.x, p.x, k);
            s.y = lerp(s.y, p.y, k);
            // it swims to the right along the far side of the loop and to the left along the near side
            s.dir = -Math.sin(s.a) >= 0 ? 1 : -1;
            s.next -= dt;
            if (s.next <= 0 && Math.abs(s.x - LOOP.x) > 420 && phase === 'sharkFight') {
                s.state = 'warn';
                s.t = 0;
                s.dir = s.x < LOOP.x ? 1 : -1;
                s.charges++;
                growl();
                if (sharkSaid < 2) {
                    sharkSaid++;
                    say('sharkCharge');
                }
            }
        }
        else if (s.state === 'warn') {
            // it stops, turns to face Inky and wiggles its tail: here it comes
            s.y = lerp(s.y, LOOP.y + 30, Math.min(1, dt * 3));
            if (s.t >= 0.9) {
                s.state = 'charge';
                s.t = 0;
                whoosh();
            }
        }
        else if (s.state === 'charge') {
            // slow enough for a small finger to find its nose
            s.x += s.dir * 300 * dt;
            s.y = lerp(s.y, LOOP.y + 40, Math.min(1, dt * 2));
            if (Math.abs(s.x - HOME.x) <= 300) {
                // nobody stopped it: it bounces off Inky's big rubbery arms. BOING. Nobody is hurt.
                s.state = 'bump';
                s.t = 0;
                s.vx = -s.dir * 430;
                s.bumps++;
                squish(1);
                jolt(0.45);
                boing();
                buzz(0.5, 160);
                word(HOME.x + s.dir * -200, s.y - 140, 'BOING!', '#bfe9ff', 72);
                deco(() => { for (const f of armFx)
                    f.x.kick(s.dir * 380); });
                if (s.bumps === 1)
                    say('sharkBump');
            }
        }
        else if (s.state === 'bump' || s.state === 'bonked') {
            s.x += s.vx * dt;
            s.vx *= Math.pow(0.06, dt);
            if (s.state === 'bonked')
                s.rot = Math.sin(s.t * 14) * 0.25 * Math.max(0, 1 - s.t / 1.3);
            if (s.t >= (s.state === 'bonked' ? 1.3 : 1)) {
                s.inkedLap = false;
                if (s.dizzy >= SHARK_NEED)
                    toDizzy();
                else
                    backToLoop(s, rnd(2.5, 4));
            }
        }
        else if (s.state === 'shake') {
            // shaking the ink out of its eyes, then straight at Inky if it is out at the side
            s.rot = Math.sin(s.t * 18) * 0.12;
            if (s.t >= 1) {
                s.rot = 0;
                if (s.dizzy >= SHARK_NEED)
                    toDizzy();
                else if (Math.abs(s.x - LOOP.x) > 420) {
                    s.state = 'warn';
                    s.t = 0.3;
                    s.dir = s.x < LOOP.x ? 1 : -1;
                    s.charges++;
                    growl();
                }
                else
                    backToLoop(s, 0);
            }
        }
        else if (s.state === 'dizzy') {
            // floating, rolled half over, stars round its head: drifts out to the side, waiting to be grabbed
            const side = s.x < LOOP.x ? -1 : 1;
            s.x = lerp(s.x, LOOP.x + side * 430, Math.min(1, dt * 1.2));
            s.y = lerp(s.y, LOOP.y + 10, Math.min(1, dt * 1.2));
            s.dir = -side;
            s.rot = Math.sin(s.t * 1.6) * 0.22;
        }
        else if (s.state === 'lift') {
            const k = easeInOut(s.t / 1.1);
            s.x = lerp(s.liftFrom.x, HOME.x, k);
            s.y = lerp(s.liftFrom.y, 250, k);
            s.rot = Math.sin(s.t * 9) * 0.08;
            if (s.t >= 1.1) {
                // the toss: far over the waves, in slow motion
                s.state = 'thrown';
                s.t = 0;
                s.dir = 1;
                s.vx = 300;
                s.vy = -1000;
                s.vr = 2.6;
                roarT = 0.6;
                freeze = 0.1;
                slow = 1.1;
                stretchy(1);
                deco(() => { camera.zoomPunch(1, s.x, s.y); camera.shake(0.5); camera.slowMo(0.5, 1); });
                buzz(0.8, 300);
                for (const t of tents)
                    if (t.mode === 'hold') {
                        t.mode = 'return';
                        t.t = 0;
                        t.from = { ...t.tip };
                        deco(() => armFx[t.i].y.kick(-500));
                    }
            }
        }
        else if (s.state === 'thrown') {
            s.vy += G * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.rot += s.vr * dt;
            if (s.vy > 0 && s.y >= SURF - 20) {
                s.state = 'swim';
                s.t = 0;
                s.y = SURF + 26;
                s.rot = 0;
                s.dir = 1;
                s.face = 1;
                splash(clamp(s.x, 200, W - 120), 3);
                freeze = 0.15;
                say('sharkBye', true);
                sticker('shark');
                after(3.6, () => { setPhase('crown'); crowned = 0; crownY = -140; });
            }
        }
        else if (s.state === 'swim') {
            // off it swims, waving a fin: friends after all
            s.x += 170 * dt;
            if (s.x > W + 420)
                s.state = 'gone';
        }
    }
    // ---- step --------------------------------------------------------------------------------------------------
    function step(dt) {
        time += dt;
        phaseT += dt;
        for (let i = timers.length - 1; i >= 0; i--)
            if (time >= timers[i].at) {
                const f = timers[i].fn;
                timers.splice(i, 1);
                f();
            }
        roarT = Math.max(0, roarT - dt);
        superT = Math.max(0, superT - dt);
        // the voyage's map: Inky swims to the next sea, then off he goes by himself (a five-year-old need not tap)
        if (phase === 'map') {
            mapT += dt;
            if (mapT >= 5)
                sail();
        }
        blinkT -= dt;
        if (blinkT < 0) {
            blink = 0.16;
            blinkT = rnd(2.5, 5.5);
        }
        blink = Math.max(0, blink - dt);
        for (const sh of ships) {
            if (sh.gone)
                continue;
            if (sh.delay > 0) {
                sh.delay -= dt;
                continue;
            }
            // in quickly from the edge (a five-year-old will not wait), then slow enough to tap
            sh.x += sh.dir * (sh.fleeing ? 290 : sh.entered ? sh.speed : 260) * dt;
            if (!sh.entered && sh.x > 260 && sh.x < W - 260)
                sh.entered = true;
            if (!sh.fleeing && sh.entered) {
                if (sh.x > W - 150)
                    sh.dir = -1;
                else if (sh.x < 150)
                    sh.dir = 1;
            }
            if (sh.fleeing && (sh.x < -320 || sh.x > W + 320))
                sh.gone = true;
        }
        for (const s of sailors) {
            s.t += dt;
            if (s.state === 'deck') {
                const p = deckPos(s);
                s.x = p.x;
                s.y = p.y;
            }
            else if (s.state === 'flying') {
                s.vy += G * dt;
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                s.rot += s.vr * dt;
                if (!s.bonked)
                    bonk(s);
                if (s.vy > 0 && s.y >= SURF) {
                    s.state = 'swim';
                    s.y = SURF + 4;
                    s.rot = 0;
                    s.t = 0;
                    splash(s.x, s.super ? 2.4 : 1.7);
                    thrown++;
                    if (thrown <= 15)
                        say(`n${thrown}`);
                    addPower(1);
                    // two splashes close together: a double splash (counted for the starfish, shown now and then)
                    if (time - lastSplashAt < DOUBLE_GAP) {
                        doubles++;
                        if (time - dblShownAt > 1.2) {
                            dblShownAt = time;
                            word(s.x, SURF - 270, 'DOUBLE SPLASH!', '#8ff7ff', 62);
                            chime();
                        }
                        if (!saidDouble) {
                            saidDouble = true;
                            say('doubleSplash');
                        }
                    }
                    lastSplashAt = time;
                    if (s.golden) {
                        // a golden sailor's splash is treasure, kept in the book for the shop
                        golden++;
                        findGold(1);
                        coinsSound();
                        word(s.x, SURF - 200, 'GOLD!', '#ffd54a', 72);
                        for (let i = 0; i < 20; i++)
                            drops.push({ x: s.x + rnd(-20, 20), y: SURF - 10, vx: rnd(-180, 180), vy: -rnd(260, 520), r: rnd(4, 7), life: 1.6, t: 0, color: pick(['#ffd54a', '#ffe98a', '#fff6c8']) });
                        if (!saidGolden) {
                            saidGolden = true;
                            say('golden');
                        }
                    }
                    sticker('sailor');
                    if (s.captain)
                        sticker('pirate');
                    if (thrown >= 10)
                        sticker('splash');
                }
            }
            else if (s.state === 'swim') {
                s.x += (s.x < W / 2 ? -1 : 1) * 55 * dt;
                if (s.x < -60 || s.x > W + 60)
                    s.state = 'gone';
            }
        }
        for (const t of tents)
            stepArm(t, dt);
        for (const c of chests) {
            c.t += dt;
            if (c.state === 'sink' || c.state === 'targeted') {
                c.y = Math.min(FLOOR - 34, c.y + 42 * dt);
                c.x += Math.sin(c.t * 2 + c.wob) * 0.4;
                if (c.y >= FLOOR - 34 && c.state === 'sink')
                    c.state = 'floor';
            }
        }
        chests = chests.filter((c) => c.state !== 'gone');
        if (phase === 'ships') {
            const busyArms = tents.some((t) => t.sailor);
            const live = ships.some((s) => !s.gone && !s.fleeing) || sailors.some((s) => s.state === 'held' || s.state === 'flying') || busyArms;
            if (!live && ships.every((s) => s.fleeing || s.gone)) {
                setPhase('between');
                if (wave < waveList().length - 1) {
                    say('waveDone');
                    after(2.2, () => { say(mode === 'storm' ? 'stormWave2' : wave === 0 ? 'wave2' : 'pirate'); startWave(wave + 1); });
                }
                else if (mode === 'storm') {
                    say('waveDone');
                    after(2.6, startShark);
                }
                else {
                    say('waveDone');
                    after(2.6, () => {
                        setPhase('crabIn');
                        say('crabComing', true);
                        rumbleSound();
                        jolt(0.9);
                        buzz(0.6, 400);
                        // the boss walks on: black bars and its name card
                        deco(() => camera.intro('GIANT CRAB', 'the snappiest crab in the deep, dark sea', 3.2));
                        crab = { x: W + 330, y: 772, state: 'walk', inked: 0, splats: [], claws: [{ grab: false, pending: false }, { grab: false, pending: false }], t: 0, vx: 0, vy: 0, rot: 0, vr: 0, recoil: 0, liftFrom: 772,
                            guard: 0, open: true, cycleT: 0, pinchT: 2.5, warned: false, lastTaps: 0, lastDone: false };
                    });
                }
            }
        }
        if (crab) {
            crab.t += dt;
            crab.recoil = Math.max(0, crab.recoil - dt);
            crab.guard = lerp(crab.guard, crab.state === 'wait' && !crab.open ? 1 : 0, Math.min(1, dt * 8));
            if (crab.state === 'walk') {
                if (phaseT > 1.4)
                    crab.x -= 210 * dt;
                if (crab.x <= 1262) {
                    crab.x = 1262;
                    crab.state = 'wait';
                    setPhase('crabInk');
                    say('crabHere');
                    clackSound();
                }
            }
            else if (crab.state === 'wait') {
                // it scuttles side to side, and guards its eyes with its claws: open for a while, then shut for a while
                crab.x = 1262 + Math.sin(crab.t * 0.7) * 50;
                crab.cycleT += dt;
                if (crab.cycleT >= (crab.open ? 2.2 : 1.4)) {
                    crab.cycleT = 0;
                    crab.open = !crab.open;
                    if (!crab.open)
                        clackSound();
                }
                if (Math.floor(crab.t / 2.2) !== Math.floor((crab.t - dt) / 2.2))
                    clackSound();
            }
            else if (crab.state === 'rear') {
                // the last stand: up on its legs, both claws high and clacking, then a STOMP that sends a great wave
                const up = crab.t < 1.05 ? easeOut(crab.t / 0.6) : 1 - easeOut((crab.t - 1.05) / 0.2);
                crab.y = 772 - 90 * up;
                crab.rot = -0.1 * up;
                if (crab.t < 1 && Math.floor(crab.t / 0.25) !== Math.floor((crab.t - dt) / 0.25))
                    clackSound();
                if (crab.t >= 1.25 && crab.t - dt < 1.25) {
                    crab.y = 772;
                    crab.rot = 0;
                    surge = { x: crab.x - 170, t: 0, hitInky: false };
                    jolt(0.8);
                    buzz(0.7, 260);
                    rumbleSound();
                    splashSound(true);
                    word(crab.x - 120, 600, 'STOMP!', '#ffb3a8', 74);
                }
                if (crab.t >= 2.2) {
                    crab.state = 'frenzy';
                    crab.t = 0;
                    crab.y = 772;
                    crab.rot = 0;
                    lastTap = time;
                    hintAt = 0;
                    say('lastTap');
                }
            }
            else if (crab.state === 'frenzy') {
                // cross and clacking, stamping its legs: it waits for the tickles, as long as it takes
                if (Math.floor(crab.t / 0.4) !== Math.floor((crab.t - dt) / 0.4))
                    clackSound();
            }
            else if (crab.state === 'topple') {
                const k = clamp(crab.t / 1.3, 0, 1);
                crab.rot = Math.sin(k * Math.PI) * 0.4;
                crab.y = 772 - Math.sin(k * Math.PI) * 50;
                if (crab.t >= 1.3) {
                    crab.state = 'blind';
                    crab.lastDone = true;
                    crab.rot = 0;
                    crab.y = 772;
                    lastTap = time;
                    hintAt = 0;
                }
            }
            else if (crab.state === 'blind' && !crab.lastDone) {
                // blind and cross, it pinches at Inky's arms now and then: "Ouch!", and the arm jumps back. It never hurts.
                crab.pinchT -= dt;
                if (crab.pinchT <= 0) {
                    crab.pinchT = rnd(3, 4.5);
                    const c0 = clawPos(rnd(0, 1) < 0.5 ? 0 : 1);
                    const arm = tents.filter((t) => t.mode === 'idle').sort((a, b) => dist(a.tip, c0) - dist(b.tip, c0))[0];
                    if (arm && dist(arm.tip, c0) < 420) {
                        arm.tip = { x: arm.tip.x - 60, y: arm.tip.y + 40 };
                        squish(0.4);
                        clackSound();
                        ouch();
                        word(arm.tip.x, arm.tip.y - 50, 'PINCH!', '#ffb3a8', 44);
                    }
                }
            }
            else if (crab.state === 'lift') {
                const k = easeInOut(crab.t / 1.1);
                crab.y = lerp(crab.liftFrom, 300, k);
                crab.rot = Math.sin(crab.t * 9) * 0.08;
                if (crab.t >= 1.1) {
                    crab.state = 'thrown';
                    crab.vx = 115;
                    crab.vy = -1000;
                    crab.vr = 3.2;
                    crab.t = 0;
                    roarT = 0.6;
                    freeze = 0.1;
                    slow = 1.1;
                    stretchy(1);
                    deco(() => { camera.zoomPunch(1, crab.x, crab.y); camera.shake(0.5); camera.slowMo(0.5, 1); });
                    buzz(0.8, 300);
                    for (const t of tents)
                        if (t.mode === 'hold') {
                            t.mode = 'return';
                            t.t = 0;
                            t.from = { ...t.tip };
                        }
                }
            }
            else if (crab.state === 'thrown') {
                crab.vy += G * dt;
                crab.x += crab.vx * dt;
                crab.y += crab.vy * dt;
                crab.rot += crab.vr * dt;
                if (crab.vy > 0 && crab.y >= SURF - 40) {
                    crab.state = 'gone';
                    splash(clamp(crab.x, 200, W - 120), 3);
                    jolt(0.7);
                    freeze = 0.15;
                    say('crabThrown', true);
                    after(3.6, () => { setPhase('crown'); crowned = 0; crownY = -140; });
                }
            }
        }
        if (surge) {
            // the crab's great wave rolls along the floor and washes over Inky: he wobbles, and he is fine
            surge.t += dt;
            surge.x -= 640 * dt;
            if (!surge.hitInky && surge.x < HOME.x + 190) {
                surge.hitInky = true;
                squish(0.9);
                jolt(0.35);
                word(HOME.x, inkyY() - 320, 'WHOOSH!', '#bfe9ff', 72);
                deco(() => { for (const f of armFx)
                    f.x.kick(-520); });
            }
            if (surge.x < -420)
                surge = null;
        }
        if (shark)
            stepShark(dt);
        if (phase === 'sea') {
            seaT -= dt;
            const live = ships.filter((sh) => !sh.gone && !sh.fleeing).length;
            if (bay)
                bayT -= dt;
            if (seaT <= 0 && live < 3 && (!bay || bayT > 0)) {
                const [kind, size, n] = pick(SEA_SHIPS);
                addShip(kind, size, n, rnd(0, 1) < 0.5, 0);
                seaT = bay ? rnd(1.8, 3.2) : rnd(2.5, 5);
            }
            if (bay && bayT <= 0) {
                // the bay's time is up: the ships still full sail home, and when the sea is clear the crown comes down
                for (const sh of ships)
                    if (!sh.gone && !sh.fleeing && sh.delay <= 0) {
                        sh.fleeing = true;
                        sh.dir = sh.x < W / 2 ? -1 : 1;
                    }
                const busyNow = sailors.some((sl) => sl.state === 'held' || sl.state === 'flying') || tents.some((t) => t.sailor || t.chest);
                if (!busyNow && ships.every((sh) => sh.gone || sh.fleeing)) {
                    setPhase('crown');
                    crowned = 0;
                    crownY = -140;
                }
            }
            // for ever means tidying up behind: ships that have sailed off, sailors who have swum home
            ships = ships.filter((sh) => !sh.gone);
            sailors = sailors.filter((sl) => sl.state !== 'gone');
            whaleAt -= dt;
            if (!whale && whaleAt <= 0) {
                const left = rnd(0, 1) < 0.5;
                whale = { x: left ? -300 : W + 300, y: rnd(470, 560), dir: left ? 1 : -1, t: 0, spout: 0 };
                whaleAt = rnd(22, 34);
            }
        }
        if (whale) {
            whale.t += dt;
            whale.x += whale.dir * 55 * dt;
            whale.spout = Math.max(0, whale.spout - dt);
            if (whale.x < -360 || whale.x > W + 360)
                whale = null;
        }
        if (phase === 'crown') {
            const k = easeOut(phaseT / 1.6);
            // the first win brings the crown down; every win after brings a new jewel for it
            if (wore) {
                crownY = inkyY() - 262;
                jewelY = lerp(-80, inkyY() - 262 + (JEWEL_AT[Math.min(7, book.wins)][1]), k);
            }
            else
                crownY = lerp(-140, inkyY() - 262, k);
            if (phaseT >= 1.6 && !crowned) {
                crowned = 1;
                crownsHere++;
                fanfare();
                say(bay ? 'bayCrown' : mode === 'storm' ? 'stormCrown' : 'crown', true);
                roar();
                if (wore)
                    say('jewel');
                for (const id of addWin(book))
                    newStickers.push({ id, t: 0 });
                // starfish for style, never taken away: one for the crown, one for a flourish (a double splash, a super throw or
                // the super roar), one for a trick (a bonk, a golden sailor, or every chest caught). Each is treasure too.
                const flourish = doubles > 0 || superThrows > 0 || superRoars > 0;
                const trick = bonks > 0 || golden > 0 || (chestsDropped > 0 && chestsCaught >= chestsDropped);
                starfishWon = 1 + Number(flourish) + Number(trick);
                starfishT = 0;
                findGold(starfishWon);
                // their own HOORAY, if they recorded one
                after(1.2, () => playClip('hooray', 1));
                after(2.4, () => say('starfish'));
                // the very first crown opens the stormy sea: say so, after "tap to play again"
                if (book.wins === 1 && !vparts.includes('unlocked'))
                    after(4.5, () => say('stormOpen'));
                for (let i = 0; i < 80; i++)
                    drops.push({ x: rnd(100, W - 100), y: rnd(-200, 0), vx: rnd(-40, 40), vy: rnd(40, 160), r: rnd(4, 9), life: rnd(3, 5), t: 0, color: pick(['#ffd54a', '#fff3a6', '#ff8fb1', '#8fe3ff', '#b6ff7a']) });
                after(4.5, () => {
                    // on the voyage, the big button now sails on to the next sea (after Treasure Bay, the voyage starts again)
                    if (voyage) {
                        if (stop < 2)
                            stop++;
                        else {
                            stop = 0;
                            book.voyages++;
                        }
                        book.stop = stop;
                        saveBook(book);
                    }
                    setPhase('done');
                    const firstCrown = book.wins === 1 && !vparts.includes('unlocked');
                    say(voyage && stop === 1 && !firstCrown ? 'mapStorm' : voyage && stop === 2 ? 'mapBay' : 'again');
                });
            }
        }
        else if (crowned || book.wins > 0)
            crownY = inkyY() - 262;
        // the things that answer taps
        for (const j of jellies) {
            j.glow = Math.max(0, j.glow - dt * 1.2);
            j.zip = Math.max(0, j.zip - dt);
        }
        school.x += school.dir * (school.scatter > 0 ? 240 : 70) * dt;
        school.scatter = Math.max(0, school.scatter - dt);
        if (school.x > W + 260 || school.x < -260) {
            school.dir = -school.dir;
            school.y = rnd(420, 640);
        }
        for (const f of fish) {
            f.sx *= 0.97;
            f.sy *= 0.97;
        }
        moonWink = Math.max(0, moonWink - dt);
        if (shooting) {
            shooting.t += dt;
            if (shooting.t > 1)
                shooting = null;
        }
        // a night of shooting stars (decoration: Math.random, never the seed)
        else if (day === 'stars' && mode !== 'storm' && Math.random() < dt * 0.6)
            shooting = { x: vrnd(200, W - 200), y: vrnd(30, SURF - 80), t: 0 };
        babyCheer = Math.max(0, babyCheer - dt);
        babyGiggle = Math.max(0, babyGiggle - dt);
        if (phase !== 'title' && phase !== 'done') {
            gullAt -= dt;
            if (!gull && gullAt <= 0) {
                const left = rnd(0, 1) < 0.5;
                gull = { x: left ? -60 : W + 60, y: rnd(70, 150), dir: left ? 1 : -1, state: 'fly', t: 0, vy: 0 };
                gullAt = rnd(14, 22);
            }
        }
        if (gull) {
            gull.t += dt;
            if (gull.state === 'fly')
                gull.x += gull.dir * 110 * dt;
            else if (gull.state === 'flee') {
                gull.x += gull.dir * 420 * dt;
                gull.y -= 170 * dt;
            }
            else {
                gull.vy += 600 * dt;
                gull.y += gull.vy * dt;
                gull.x += gull.dir * 60 * dt;
                if (gull.t > 0.7)
                    gull.state = 'flee';
            }
            if (gull.x < -140 || gull.x > W + 140 || gull.y < -140)
                gull = null;
        }
        for (const sh of shots)
            sh.t += dt;
        for (let i = shots.length - 1; i >= 0; i--)
            if (shots[i].t >= 0.34) {
                const s = shots[i];
                shots.splice(i, 1);
                s.hit();
            }
        for (const c of clouds)
            c.t += dt;
        clouds = clouds.filter((c) => c.t < c.life);
        for (const d of drops) {
            d.t += dt;
            d.vy += (d.y < SURF ? G : 80) * dt * (d.life > 2 ? 0.08 : 1);
            d.x += d.vx * dt;
            d.y += d.vy * dt;
        }
        drops = drops.filter((d) => d.t < d.life && !(d.life <= 2 && d.vy > 0 && d.y > SURF + 6));
        for (const s of splashes)
            s.t += dt;
        splashes = splashes.filter((s) => s.t < 1.4);
        if (svc.rng.next() < dt * 3)
            bubbles.push({ x: HOME.x + rnd(-120, 120), y: inkyY() + rnd(-80, 60), r: rnd(3, 8), v: rnd(30, 70) });
        if (svc.rng.next() < dt * 2)
            bubbles.push({ x: rnd(0, W), y: FLOOR, r: rnd(2, 6), v: rnd(20, 50) });
        for (const b of bubbles) {
            b.y -= b.v * dt;
            b.x += Math.sin(time * 2 + b.y * 0.05) * 0.4;
        }
        for (let i = bubbles.length - 1; i >= 0; i--)
            if (bubbles[i].y < SURF + 8)
                bubbles.splice(i, 1);
        // the roar full and not used: say so again now and then (the hand points at Inky meanwhile)
        if (power >= POWER_FULL && time - roarSaidAt > 15 && !busy() && phase !== 'crown' && phase !== 'done' && phase !== 'map') {
            roarSaidAt = time;
            say('roarReady');
        }
        // the eyes follow the action; idle hints after a quiet spell
        const tgt = tents.find((t) => t.mode === 'reach' || t.mode === 'windup');
        const flying = sailors.find((s) => s.state === 'flying');
        if (flying)
            look = { x: flying.x, y: flying.y };
        else if (tgt)
            look = { ...tgt.tip };
        else if (crab && crab.state !== 'gone')
            look = eyesPos();
        hint = null;
        const quiet = time - lastTap;
        const asks = phase === 'ships' || phase === 'crabInk' || phase === 'crabClaws' || phase === 'sharkFight' || phase === 'sharkDizzy';
        if (asks)
            longestWait = Math.max(longestWait, quiet);
        const firstShip = phase === 'ships' && wave === 0 && thrown === 0 && phaseT > 2;
        // the last stand wants quick taps, so its hint comes sooner
        const patience = phase === 'crabClaws' && crab?.state === 'frenzy' ? 4 : 7;
        if (firstShip || (asks && quiet > patience)) {
            if (phase === 'ships') {
                const sh = ships.find((s) => !s.gone && !s.fleeing && s.delay <= 0 && s.x > 60 && s.x < W - 60 && s.sailors.some((x) => !x.targeted));
                if (sh) {
                    hint = { x: sh.x, y: SURF - 110 * sh.size };
                    hintR = 150 * sh.size;
                }
            }
            else if (phase === 'crabInk' && crab) {
                if (crab.guard < 0.5) {
                    hint = eyesPos();
                    hintR = 110;
                }
            }
            else if (phase === 'crabClaws' && crab && crab.state === 'frenzy') {
                hint = crabPt(0, -40);
                hintR = 170;
            }
            else if (phase === 'crabClaws' && crab && crab.state === 'blind') {
                const i = crab.claws.findIndex((c) => !c.grab && !c.pending);
                if (i >= 0) {
                    hint = clawPos(i);
                    hintR = 105;
                }
            }
            else if (phase === 'sharkFight' && shark) {
                if (shark.state === 'warn' || shark.state === 'charge') {
                    hint = sharkNose();
                    hintR = 110;
                }
                else if (shark.state === 'circle') {
                    hint = { x: shark.x, y: shark.y };
                    hintR = 200 * sharkScale();
                }
            }
            else if (phase === 'sharkDizzy' && shark && shark.grabs === 0) {
                hint = { x: shark.x, y: shark.y };
                hintR = 220;
            }
            if (hint && quiet > patience && time - hintAt > 9 && !busy()) {
                hintAt = time;
                hints++;
                say(phase === 'ships' ? 'hintShip' : phase === 'crabInk' ? 'hintCrab' : phase === 'crabClaws' ? (crab?.state === 'frenzy' ? 'hintLast' : 'hintClaw')
                    : phase === 'sharkFight' ? 'hintShark' : 'hintGrab');
            }
        }
    }
    /** Everything that runs through a hit-stop: words, stickers, the flash, the squash, the camera, the microphone. */
    function decorate(dt) {
        if (recording)
            recording.t += dt;
        voiceT += dt;
        // each starfish pops in with a twinkle
        for (let i = 0; i < starfishWon; i++) {
            const at = 1.2 + i * 0.45;
            if (starfishT < at && starfishT + dt >= at)
                deco(twinkle);
        }
        starfishT += dt;
        if (shopShake) {
            shopShake.t += dt;
            if (shopShake.t > 0.6)
                shopShake = null;
        }
        for (const w of words)
            w.t += dt;
        words = words.filter((w) => w.t < 1.1);
        // stickers wait while the crown comes down, so nothing covers Inky's big moment
        if (newStickers.length && phase !== 'crown') {
            newStickers[0].t += dt;
            if (newStickers[0].t >= 2.2)
                newStickers.shift();
        }
        flash = Math.max(0, flash - dt * 3);
        bookT += dt;
        // the storm's lightning, now and then (decoration: when and where come from Math.random, never the seed)
        if (mode === 'storm' && phase !== 'title') {
            boltAt -= dt;
            if (boltAt <= 0) {
                strikeAt(vrnd(150, W - 150));
                boltAt = vrnd(4, 8);
            }
        }
        if (bolt) {
            bolt.t += dt;
            if (bolt.t > 0.45)
                bolt = null;
        }
        // the camera pushes in on the crab's throw and on the crown, and eases back after
        let z = 1, fx = W / 2, fy = H / 2;
        if (phase === 'crabThrow' && crab && crab.state !== 'gone') {
            z = 1.2;
            fx = clamp(crab.x, 300, W - 300);
            fy = clamp(crab.y, 250, H - 250);
        }
        else if (phase === 'sharkToss' && shark && (shark.state === 'lift' || shark.state === 'thrown')) {
            z = 1.2;
            fx = clamp(shark.x, 300, W - 300);
            fy = clamp(shark.y, 250, H - 250);
        }
        else if (phase === 'crown') {
            z = 1.16;
            fx = HOME.x;
            fy = inkyY() - 140;
        }
        cam.z = lerp(cam.z, z, 0.06);
        cam.x = lerp(cam.x, fx, 0.06);
        cam.y = lerp(cam.y, fy, 0.06);
        // the microphone: wait for the narrator to finish asking, record, then play it back as a sea monster
        recT += dt;
        if (rec === 'ask' && recT > 0.4 && !busy()) {
            const gr = audio.graph();
            if (!gr) {
                rec = 'idle';
                return;
            }
            rec = 'recording';
            recT = 0;
            recLevel = 0;
            recordRoar(gr.ctx, 2500, (v) => { recLevel = recLevel * 0.6 + v * 0.4; })
                .then((b) => { if (b) {
                myRoar = b;
                roarLoaded = true;
            } rec = 'done'; recT = 0; lastRoar = -9; roar(); if (b)
                say('roarDone'); })
                .catch(() => { rec = 'idle'; });
        }
        else if (rec === 'done' && recT > 2.2)
            rec = 'idle';
    }
    // ---- drawing -----------------------------------------------------------------------------------------------
    function drawSky() {
        const g = ctx.createLinearGradient(0, 0, 0, SURF);
        g.addColorStop(0, '#050817');
        g.addColorStop(1, '#1b2b5c');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, SURF + 20);
        const painted = ready(art?.sky);
        if (painted)
            cover(ctx, art.sky, 0, 0, W, SURF + 24);
        if (mode === 'storm') {
            drawStormSky();
            if (gull)
                drawGull();
            return;
        }
        // a few stars twinkle over the painting (it has its own); all of them twinkle without it
        for (const s of painted ? stars.slice(0, 18) : stars) {
            ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + s.p);
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, 7);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        const MX = 150, MY = 92;
        const mg = ctx.createRadialGradient(MX, MY, 20, MX, MY, 160);
        mg.addColorStop(0, 'rgba(255,250,220,0.45)');
        mg.addColorStop(1, 'rgba(255,250,220,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(0, 0, MX + 220, SURF);
        ctx.fillStyle = '#fbf6dc';
        ctx.beginPath();
        ctx.arc(MX, MY, 44, 0, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(200,190,150,0.35)';
        for (const [dx, dy, r] of [[-12, -8, 9], [14, 10, 6], [6, -18, 5]]) {
            ctx.beginPath();
            ctx.arc(MX + dx, MY + dy, r, 0, 7);
            ctx.fill();
        }
        if (moonWink > 0) {
            // the moon winks back: one eye shut, one open, and a smile
            ctx.strokeStyle = '#6a5a3a';
            ctx.fillStyle = '#6a5a3a';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(MX - 13, MY - 6, 7, 0.2, Math.PI - 0.2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(MX + 13, MY - 6, 4, 0, 7);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(MX, MY + 8, 13, 0.25, Math.PI - 0.25);
            ctx.stroke();
        }
        if (shooting) {
            const k = shooting.t, x = shooting.x + k * 260, y = shooting.y + k * 110;
            const g2 = ctx.createLinearGradient(x - 160, y - 68, x, y);
            g2.addColorStop(0, 'rgba(255,255,255,0)');
            g2.addColorStop(1, `rgba(255,250,210,${1 - k})`);
            ctx.strokeStyle = g2;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x - 160, y - 68);
            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.fillStyle = `rgba(255,255,230,${1 - k})`;
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, 7);
            ctx.fill();
        }
        if (gull)
            drawGull();
    }
    /** The stormy night: the sky gone dark, heavy clouds rolling over, lit from inside when the lightning comes. */
    function drawStormSky() {
        const lit = bolt ? Math.max(0, 1 - bolt.t / 0.45) : 0;
        ctx.fillStyle = 'rgba(12,9,30,0.66)';
        ctx.fillRect(0, 0, W, SURF + 24);
        for (let i = 0; i < 10; i++) {
            const x = ((i * 233 + time * (16 + (i % 3) * 9)) % (W + 500)) - 250, y = 26 + (i % 3) * 40;
            const shade = 34 + (i % 2) * 12 + lit * 90;
            ctx.fillStyle = `rgba(${shade},${shade - 4},${shade + 30},0.94)`;
            ctx.beginPath();
            for (let k = 0; k < 5; k++)
                ctx.arc(x + k * 58 - 116, y + Math.sin(k * 1.3 + i) * 12, 46 + ((k + i) % 2) * 20, 0, 7);
            ctx.fill();
        }
        if (bolt) {
            const a = Math.max(0, 1 - bolt.t / 0.45);
            ctx.save();
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.shadowColor = '#d9d4ff';
            ctx.shadowBlur = glow(30);
            for (const [w, c] of [[14, `rgba(170,160,255,${0.45 * a})`], [5, `rgba(255,255,240,${a})`]]) {
                ctx.strokeStyle = c;
                ctx.lineWidth = w;
                ctx.beginPath();
                bolt.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
                ctx.stroke();
            }
            ctx.restore();
        }
    }
    /** Rain over everything in the storm: slanting streaks, drawn from the clock (nothing to keep). */
    function drawRain() {
        ctx.save();
        ctx.strokeStyle = 'rgba(190,205,255,0.32)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < 150; i++) {
            const sp = 820 + (i % 7) * 70;
            const y = ((i * 71.3 + time * sp) % (H + 120)) - 60;
            const x = ((i * 137.7 + time * 140) % (W + 240)) - 120 - y * 0.18;
            ctx.moveTo(x, y);
            ctx.lineTo(x - 9, y + 30);
        }
        ctx.stroke();
        ctx.restore();
    }
    function drawGull() {
        const gl = gull;
        ctx.save();
        ctx.translate(gl.x, gl.y);
        if (gl.state === 'hit')
            ctx.rotate(gl.t * 12);
        ctx.scale(gl.dir, 1);
        const flap = Math.sin(time * (gl.state === 'fly' ? 9 : 20)) * 14;
        ctx.strokeStyle = '#f4f4f4';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-34, -flap);
        ctx.quadraticCurveTo(-16, -6 - flap * 0.4, 0, 0);
        ctx.quadraticCurveTo(16, -6 - flap * 0.4, 34, -flap);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(2, 3, 16, 8, 0, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#ffa13a';
        ctx.beginPath();
        ctx.moveTo(17, 1);
        ctx.lineTo(27, 4);
        ctx.lineTo(17, 7);
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(12, 0, 2, 0, 7);
        ctx.fill();
        ctx.restore();
    }
    function drawJelly(j) {
        const p = jellyPos(j), a = 0.5 + j.glow * 0.5;
        // the jellyfish disco: every colour in turn
        if (day === 'disco')
            j = { ...j, hue: `hsl(${Math.floor((time * 90 + j.x) % 360)},100%,70%)`, glow: Math.max(j.glow, 0.35 + 0.35 * Math.sin(time * 6 + j.p)) };
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.shadowColor = j.hue;
        ctx.shadowBlur = glow(12 + j.glow * 36);
        ctx.globalAlpha = a;
        ctx.fillStyle = j.hue;
        ctx.beginPath();
        ctx.arc(0, 0, 26 + j.glow * 6, Math.PI, 0);
        ctx.quadraticCurveTo(0, 10, -26 - j.glow * 6, 0);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = j.hue;
        ctx.lineWidth = 3;
        ctx.globalAlpha = a * 0.8;
        for (let i = 0; i < 4; i++) {
            const x0 = -15 + i * 10;
            ctx.beginPath();
            ctx.moveTo(x0, 4);
            for (let k = 1; k <= 4; k++)
                ctx.lineTo(x0 + Math.sin(time * 4 + i + k) * 5, 4 + k * 11);
            ctx.stroke();
        }
        if (j.glow > 0.05) {
            ctx.globalAlpha = j.glow;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-6, -10, 5, 0, 7);
            ctx.arc(8, -10, 5, 0, 7);
            ctx.fill();
        }
        ctx.restore();
    }
    function drawFish() {
        for (const f of fish) {
            const spread = 1 + school.scatter * 1.5;
            const x = school.x + f.dx * spread + f.sx * school.scatter * 2, y = school.y + f.dy * spread + f.sy * school.scatter * 2 + Math.sin(time * 3 + f.dx) * 4;
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(school.dir, 1);
            ctx.fillStyle = '#ffb347';
            ctx.beginPath();
            ctx.ellipse(0, 0, 15, 7, 0, 0, 7);
            ctx.fill();
            const wag = Math.sin(time * 14 + f.dy) * 3;
            ctx.beginPath();
            ctx.moveTo(-12, 0);
            ctx.lineTo(-24, -8 + wag);
            ctx.lineTo(-24, 8 + wag);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#10131f';
            ctx.beginPath();
            ctx.arc(8, -2, 1.8, 0, 7);
            ctx.fill();
            ctx.restore();
        }
    }
    /** The ring round a sailor held up, running out until Inky throws him on his own; a tap anywhere throws him there. */
    function drawAim() {
        for (const t of tents) {
            if (t.mode !== 'aim' || !t.sailor)
                continue;
            if (t === grabbed && pointer) {
                // held by the finger: a glowing trail from where he was picked up to where he is, saying "swish!"
                const pull = Math.hypot(t.tip.x - t.grab.x, t.tip.y - t.grab.y), hot = Math.min(1, pull / 200);
                ctx.save();
                ctx.lineCap = 'round';
                ctx.strokeStyle = `rgba(255,${Math.round(240 - 100 * hot)},${Math.round(120 + 80 * hot)},0.85)`;
                ctx.lineWidth = 8 + 10 * hot;
                ctx.beginPath();
                ctx.moveTo(t.grab.x, t.grab.y);
                ctx.lineTo(t.sailor.x, t.sailor.y - 30);
                ctx.stroke();
                ctx.restore();
                continue;
            }
            const left = Math.max(0, 1 - t.t / AIM_WAIT), x = t.sailor.x, y = t.sailor.y - 30;
            ctx.strokeStyle = 'rgba(216,255,64,0.9)';
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(x, y, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
            ctx.stroke();
            ctx.setLineDash([10, 12]);
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(216,255,64,0.55)';
            const dir = t.dir || 1;
            ctx.beginPath();
            ctx.moveTo(x, y - 50);
            ctx.quadraticCurveTo(x + dir * 220, y - 200, x + dir * 420, SURF);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }
    function drawWater() {
        const g = ctx.createLinearGradient(0, SURF, 0, H);
        g.addColorStop(0, '#1a4f7f');
        g.addColorStop(0.25, '#0c2a4d');
        g.addColorStop(0.65, '#060f22');
        g.addColorStop(1, '#020309');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, H);
        const amp = mode === 'storm' ? 3.4 : 1;
        for (let x = 0; x <= W; x += 20)
            ctx.lineTo(x, surfY(x, time, amp));
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        const painted = ready(art?.deep);
        if (painted) {
            // the deep-sea plate, under a moving surface: clip to the water and lay a little of the surface colour over its top
            ctx.save();
            ctx.clip();
            cover(ctx, art.deep, 0, SURF - 6, W, H - SURF + 6);
            const tint = ctx.createLinearGradient(0, SURF, 0, SURF + 140);
            tint.addColorStop(0, 'rgba(26,79,127,0.75)');
            tint.addColorStop(1, 'rgba(26,79,127,0)');
            ctx.fillStyle = tint;
            ctx.fillRect(0, SURF - 10, W, 160);
            ctx.restore();
        }
        ctx.strokeStyle = 'rgba(190,230,255,0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 20) {
            const y = surfY(x, time, amp);
            if (x)
                ctx.lineTo(x, y);
            else
                ctx.moveTo(x, y);
        }
        ctx.stroke();
        if (mode === 'storm') {
            // the storm's sea is darker, with white caps on the big waves
            ctx.fillStyle = 'rgba(4,6,22,0.34)';
            ctx.fillRect(0, SURF + 10, W, H - SURF - 10);
            ctx.fillStyle = 'rgba(235,245,255,0.7)';
            for (let x = 30; x < W; x += 110) {
                const y = surfY(x, time, amp);
                if (y < SURF - 12) {
                    ctx.beginPath();
                    ctx.ellipse(x, y + 2, 26, 6, 0, 0, 7);
                    ctx.fill();
                }
            }
        }
        if (painted) {
            drawMotes();
            return;
        }
        // moonlight shafts
        ctx.save();
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = '#bfe3ff';
        for (let i = 0; i < 4; i++) {
            const x = 170 + i * 90 + Math.sin(time * 0.3 + i) * 30;
            ctx.beginPath();
            ctx.moveTo(x, SURF);
            ctx.lineTo(x + 50, SURF);
            ctx.lineTo(x + 350, H);
            ctx.lineTo(x + 230, H);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
        drawMotes();
        // the sea floor
        ctx.fillStyle = '#05070d';
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (const r of rocks) {
            ctx.lineTo(r.x - r.w / 2, FLOOR);
            ctx.quadraticCurveTo(r.x, FLOOR - r.h * 2, r.x + r.w / 2, FLOOR);
        }
        ctx.lineTo(W, FLOOR);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f3b2e';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        for (const w of weeds) {
            ctx.beginPath();
            ctx.moveTo(w.x, FLOOR + 6);
            for (let k = 1; k <= 6; k++)
                ctx.lineTo(w.x + Math.sin(time * 1.2 + w.p + k * 0.7) * 10 * (k / 6), FLOOR + 6 - (w.h * k) / 6);
            ctx.stroke();
        }
    }
    function drawMotes() {
        for (const m of motes) {
            const y = m.y + Math.sin(time * 0.5 + m.p) * 10, x = (m.x + time * m.v) % W;
            ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 1.7 + m.p);
            ctx.fillStyle = '#7ff7e6';
            ctx.beginPath();
            ctx.arc(x, y, m.r, 0, 7);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
    /** A party hat, for party-hat day: tipped jauntily on the side of Inky's head. */
    function drawPartyHat(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.35 + Math.sin(time * 2) * 0.05);
        ctx.fillStyle = '#ff5a9a';
        ctx.beginPath();
        ctx.moveTo(-40, 0);
        ctx.lineTo(0, -110);
        ctx.lineTo(40, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe14a';
        for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc(-18 + i * 11, -14 - i * 22, 6, 0, 7);
            ctx.fill();
        }
        ctx.fillStyle = '#7dffa8';
        ctx.beginPath();
        ctx.arc(0, -114, 13, 0, 7);
        ctx.fill();
        ctx.restore();
    }
    /** Is this ship drawn by them? Half the sloops, chosen by the ship's own seeded sway, once a drawing is kept. */
    const theirShip = (sh) => sh.kind === 'sloop' && drawings.has('ship') && Math.floor(sh.phase * 10) % 2 === 0;
    function drawShip(sh) {
        if (theirShip(sh)) {
            drawTheirShip(sh);
            return;
        }
        if (sh.kind === 'boat') {
            drawBoat(sh);
            return;
        }
        if (sh.kind === 'duck') {
            drawDuck(sh);
            return;
        }
        if (sh.kind === 'sub') {
            drawSub(sh);
            return;
        }
        if (sh.kind === 'galleon') {
            drawGalleon(sh);
            return;
        }
        const pirate = sh.kind === 'pirate';
        const rock = shipRock(sh), y = SURF + 8 + Math.sin(time * 2 + sh.phase) * 3 + heave(sh);
        ctx.save();
        ctx.translate(sh.x, y);
        ctx.rotate(rock);
        ctx.scale(sh.size * sh.dir, sh.size);
        ctx.fillStyle = '#5a3a1e';
        ctx.fillRect(-5, -215, 10, 185);
        ctx.fillRect(-60, -55, 3, 30);
        const sail = (top, bot, hw) => {
            ctx.beginPath();
            ctx.moveTo(-hw, top);
            ctx.lineTo(hw, top);
            ctx.quadraticCurveTo(hw + 24, (top + bot) / 2, hw, bot);
            ctx.lineTo(-hw, bot);
            ctx.quadraticCurveTo(-hw + 18, (top + bot) / 2, -hw, top);
            ctx.closePath();
            // black sails with a pale edge, so they show against the night sky
            // rainbow day: one ship in three flies rainbow sails
            if (!pirate && day === 'rainbow' && Math.floor(sh.phase * 7) % 3 === 0) {
                const g = ctx.createLinearGradient(-hw, top, hw, bot);
                ['#ff5a5a', '#ffb13b', '#ffe14a', '#5ad16a', '#4ab4ff', '#b36bff'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
                ctx.fillStyle = g;
            }
            else
                ctx.fillStyle = pirate ? '#3a3346' : '#efe4c8';
            ctx.fill();
            ctx.strokeStyle = pirate ? '#d9d2ea' : '#b8a67e';
            ctx.lineWidth = pirate ? 4 : 3;
            ctx.stroke();
        };
        sail(-200, -135, 48);
        sail(-125, -52, 66);
        if (pirate)
            skull(0, -92, 22);
        ctx.fillStyle = pirate ? '#111' : '#d23c2a';
        ctx.beginPath();
        ctx.moveTo(5, -215);
        ctx.lineTo(48 + Math.sin(time * 6) * 4, -205);
        ctx.lineTo(5, -194);
        ctx.fill();
        if (pirate)
            skull(24, -205, 5);
        ctx.beginPath();
        ctx.moveTo(-122, -36);
        ctx.lineTo(126, -44);
        ctx.quadraticCurveTo(104, 8, 62, 20);
        ctx.lineTo(-96, 20);
        ctx.quadraticCurveTo(-120, 2, -122, -36);
        ctx.closePath();
        ctx.fillStyle = pirate ? '#4a2420' : '#6d4123';
        ctx.fill();
        ctx.strokeStyle = '#3d2310';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = pirate ? '#2a1210' : '#4a2a14';
        ctx.fillRect(-114, -24, 222, 9);
        ctx.fillStyle = '#ffd86b';
        for (const px of [-70, -25, 20, 65]) {
            ctx.beginPath();
            ctx.arc(px, -2, 6, 0, 7);
            ctx.fill();
        }
        ctx.restore();
    }
    /** A skull and crossbones for the pirate's sail and flag. */
    function skull(x, y, r) {
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = '#f4f1e8';
        ctx.lineWidth = r * 0.35;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 1.3, r * 0.4);
        ctx.lineTo(r * 1.3, r * 1.6);
        ctx.moveTo(r * 1.3, r * 0.4);
        ctx.lineTo(-r * 1.3, r * 1.6);
        ctx.stroke();
        ctx.fillStyle = '#f4f1e8';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 7);
        ctx.fill();
        ctx.fillRect(-r * 0.55, r * 0.5, r * 1.1, r * 0.6);
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(-r * 0.38, -r * 0.05, r * 0.26, 0, 7);
        ctx.arc(r * 0.38, -r * 0.05, r * 0.26, 0, 7);
        ctx.fill();
        ctx.restore();
    }
    /** A giant rubber duck with a sailor riding on its back. */
    function drawDuck(sh) {
        const bob = Math.sin(time * 2.4 + sh.phase) * 5, y = SURF + 6 + bob + heave(sh);
        ctx.save();
        ctx.translate(sh.x, y);
        ctx.rotate(shipRock(sh) * 1.4);
        ctx.scale(sh.size * sh.dir, sh.size);
        ctx.fillStyle = '#ffd93b';
        ctx.strokeStyle = '#c99a00';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -6, 100, 44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-96, -20);
        ctx.quadraticCurveTo(-130, -56, -104, -60);
        ctx.quadraticCurveTo(-92, -40, -80, -30);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(70, -66, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff8a1c';
        ctx.beginPath();
        ctx.ellipse(110, -58, 22, 10, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(80, -76, 5, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(82, -78, 1.6, 0, 7);
        ctx.fill();
        ctx.strokeStyle = '#e6b800';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(-6, -10, 34, 0.2, Math.PI - 0.4);
        ctx.stroke();
        ctx.restore();
    }
    /** A little submarine, surfaced, two sailors standing on top. */
    function drawSub(sh) {
        const y = SURF + 14 + Math.sin(time * 1.8 + sh.phase) * 3 + heave(sh);
        ctx.save();
        ctx.translate(sh.x, y);
        ctx.rotate(shipRock(sh) * 0.6);
        ctx.scale(sh.size * sh.dir, sh.size);
        ctx.fillStyle = '#5c8a6e';
        ctx.strokeStyle = '#2f4a3a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 130, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-34, -62, 60, 40, 10);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(10, -62);
        ctx.lineTo(10, -96);
        ctx.lineTo(26, -96);
        ctx.stroke();
        ctx.fillStyle = '#ffd86b';
        for (const px of [-80, -45, 40, 75]) {
            ctx.beginPath();
            ctx.arc(px, -2, 7, 0, 7);
            ctx.fill();
        }
        ctx.fillStyle = '#d23c2a';
        ctx.beginPath();
        ctx.moveTo(-30, -62);
        ctx.lineTo(-30, -86);
        ctx.lineTo(-8, -80);
        ctx.lineTo(-30, -74);
        ctx.fill();
        ctx.restore();
    }
    /** The whale: a slow, friendly shape under the ships; tapped, it spouts. */
    function drawWhale() {
        const wh = whale;
        ctx.save();
        ctx.translate(wh.x, wh.y + Math.sin(wh.t * 0.8) * 10);
        ctx.scale(wh.dir, 1);
        ctx.fillStyle = '#2f5d8c';
        ctx.strokeStyle = 'rgba(160,210,255,0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(150, 0);
        ctx.bezierCurveTo(150, -70, -60, -80, -150, -14);
        ctx.lineTo(-210, -50);
        ctx.lineTo(-200, 0);
        ctx.lineTo(-215, 46);
        ctx.lineTo(-150, 14);
        ctx.bezierCurveTo(-60, 70, 150, 60, 150, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c8e2f5';
        ctx.beginPath();
        ctx.ellipse(40, 28, 90, 18, 0.05, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#0c1a2a';
        ctx.beginPath();
        ctx.arc(100, -10, 6, 0, 7);
        ctx.fill();
        ctx.strokeStyle = '#0c1a2a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(110, 8, 22, 0.2, 1.2);
        ctx.stroke();
        ctx.restore();
        if (wh.spout > 0) {
            const k = Math.sin((wh.spout / 1.6) * Math.PI), sx = wh.x + wh.dir * 90;
            ctx.fillStyle = 'rgba(220,240,255,0.85)';
            ctx.beginPath();
            ctx.moveTo(sx - 18, SURF);
            ctx.quadraticCurveTo(sx - 10, SURF - 120 * k, sx, SURF - 200 * k);
            ctx.quadraticCurveTo(sx + 10, SURF - 120 * k, sx + 18, SURF);
            ctx.fill();
        }
    }
    /** A rowing boat: one sailor, no mast, two oars going. */
    /** Their drawing as a ship: it rides the waves where a sloop would, its sailors on its deck. */
    function drawTheirShip(sh) {
        const im = drawings.get('ship');
        const rock = shipRock(sh), y = SURF + 8 + Math.sin(time * 2 + sh.phase) * 3 + heave(sh);
        const w = 280 * sh.size, h = Math.min(260 * sh.size, (w * im.height) / im.width);
        const dw = (h * im.width) / im.height;
        ctx.save();
        ctx.translate(sh.x, y);
        ctx.rotate(rock);
        ctx.scale(sh.dir, 1);
        ctx.drawImage(im, -dw / 2, 24 - h, dw, h);
        ctx.restore();
    }
    function drawBoat(sh) {
        const rock = shipRock(sh) * 1.6, y = SURF + 8 + Math.sin(time * 2.6 + sh.phase) * 4 + heave(sh);
        ctx.save();
        ctx.translate(sh.x, y);
        ctx.rotate(rock);
        ctx.scale(sh.size * sh.dir, sh.size);
        const oar = Math.sin(time * 5 + sh.phase) * 0.5;
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side * 10, -16);
            ctx.rotate(side * 0.6 + oar);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, 46);
            ctx.stroke();
            ctx.fillStyle = '#8b5a2b';
            ctx.beginPath();
            ctx.ellipse(0, 50, 6, 12, 0, 0, 7);
            ctx.fill();
            ctx.restore();
        }
        ctx.beginPath();
        ctx.moveTo(-70, -18);
        ctx.lineTo(74, -22);
        ctx.quadraticCurveTo(62, 12, 36, 16);
        ctx.lineTo(-46, 16);
        ctx.quadraticCurveTo(-68, 6, -70, -18);
        ctx.closePath();
        ctx.fillStyle = '#9a6a3a';
        ctx.fill();
        ctx.strokeStyle = '#4a2a14';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(-64, -12, 132, 6);
        ctx.restore();
    }
    /** The great galleon: two masts, three sails, a tall stern castle and gold trim. */
    function drawGalleon(sh) {
        const rock = shipRock(sh) * 0.7, y = SURF + 10 + Math.sin(time * 1.6 + sh.phase) * 3 + heave(sh);
        ctx.save();
        ctx.translate(sh.x, y);
        ctx.rotate(rock);
        ctx.scale(sh.size * sh.dir, sh.size);
        const sail = (cx, top, bot, hw) => {
            ctx.beginPath();
            ctx.moveTo(cx - hw, top);
            ctx.lineTo(cx + hw, top);
            ctx.quadraticCurveTo(cx + hw + 22, (top + bot) / 2, cx + hw, bot);
            ctx.lineTo(cx - hw, bot);
            ctx.quadraticCurveTo(cx - hw + 16, (top + bot) / 2, cx - hw, top);
            ctx.closePath();
            ctx.fillStyle = '#f3ead2';
            ctx.fill();
            ctx.strokeStyle = '#b8a67e';
            ctx.lineWidth = 3;
            ctx.stroke();
        };
        ctx.fillStyle = '#5a3a1e';
        for (const mx of [-50, 55])
            ctx.fillRect(mx - 5, -206, 10, 166);
        sail(-50, -196, -142, 44);
        sail(-50, -134, -62, 60);
        sail(55, -190, -110, 52);
        ctx.fillStyle = '#d23c2a';
        for (const mx of [-50, 55]) {
            ctx.beginPath();
            ctx.moveTo(mx + 5, -206);
            ctx.lineTo(mx + 46 + Math.sin(time * 6 + mx) * 4, -196);
            ctx.lineTo(mx + 5, -185);
            ctx.fill();
        }
        // hull with a raised stern castle
        ctx.beginPath();
        ctx.moveTo(-140, -80);
        ctx.lineTo(-80, -80);
        ctx.lineTo(-80, -48);
        ctx.lineTo(150, -52);
        ctx.quadraticCurveTo(124, 8, 76, 22);
        ctx.lineTo(-108, 22);
        ctx.quadraticCurveTo(-140, 0, -140, -80);
        ctx.closePath();
        ctx.fillStyle = '#5b3418';
        ctx.fill();
        ctx.strokeStyle = '#2e1808';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#d4a531';
        ctx.fillRect(-134, -30, 276, 7);
        ctx.fillRect(-134, -72, 52, 5);
        ctx.fillStyle = '#ffd86b';
        for (const px of [-110, -70, -30, 10, 50, 90]) {
            ctx.beginPath();
            ctx.arc(px, -8, 6, 0, 7);
            ctx.fill();
        }
        for (const px of [-124, -104]) {
            ctx.fillRect(px, -64, 10, 12);
        }
        ctx.restore();
    }
    function drawChest(c) {
        const tilt = c.state === 'floor' ? 0 : Math.sin(c.t * 2 + c.wob) * 0.25;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(tilt);
        if (c.state === 'floor' || c.state === 'sink') {
            const pulse = 0.5 + 0.5 * Math.sin(time * 5 + c.wob);
            ctx.fillStyle = `rgba(255,214,74,${0.18 + 0.2 * pulse})`;
            ctx.beginPath();
            ctx.arc(0, 0, 58 + pulse * 8, 0, 7);
            ctx.fill();
        }
        ctx.fillStyle = '#7a4a1e';
        ctx.strokeStyle = '#3d2310';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-34, -12, 68, 36, 6);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-34, -12);
        ctx.quadraticCurveTo(0, -42, 34, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d4a531';
        ctx.fillRect(-34, -2, 68, 6);
        ctx.fillRect(-4, -14, 8, 22);
        ctx.fillStyle = '#ffd54a';
        for (let i = 0; i < 4; i++) {
            const a = time * 3 + i * 1.6;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 40, -30 + Math.sin(a) * 14, 3, 0, 7);
            ctx.fill();
        }
        ctx.restore();
    }
    /**
     * The baby kraken (28 November): an egg on the sea floor once Inky has a crown, hatching with the treasure found
     * (5), growing (15) and grown (30). It bobs beside the pile, jumps and cheers at big splashes, and giggles when tapped.
     */
    function drawBaby() {
        if (book.wins === 0 && book.found === 0)
            return;
        const st = babyStage(), x = BABY.x, k = [0, 0.32, 0.44, 0.58][st];
        if (st === 0) {
            // the egg: speckled, wobbling now and then
            const wob = Math.sin(time * 9) * 0.08 * Math.max(0, Math.sin(time * 0.7));
            ctx.save();
            ctx.translate(x, FLOOR - 30);
            ctx.rotate(wob);
            ctx.fillStyle = '#e8e0ff';
            ctx.strokeStyle = '#8f86c4';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, 22, 30, 0, 0, 7);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#b4a8ff';
            for (const [dx, dy] of [[-8, -10], [7, -4], [-3, 9], [9, 12]]) {
                ctx.beginPath();
                ctx.arc(dx, dy, 3.5, 0, 7);
                ctx.fill();
            }
            ctx.restore();
            return;
        }
        const jump = babyCheer > 0 ? Math.abs(Math.sin(babyCheer * 9)) * 40 : 0;
        const y = BABY.y + Math.sin(time * 1.7) * 10 - jump;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k * (1 + babyGiggle * 0.1 * Math.sin(time * 30)), k);
        // little arms
        ctx.strokeStyle = '#141224';
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
            const bx = -100 + i * 40, wave = Math.sin(time * 5 + i) * 16;
            ctx.lineWidth = 22;
            ctx.beginPath();
            ctx.moveTo(bx, 50);
            ctx.quadraticCurveTo(bx + wave, 110, bx - wave * 0.6, 170);
            ctx.stroke();
        }
        ctx.fillStyle = '#141224';
        ctx.strokeStyle = 'rgba(160,150,255,0.8)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-130, 60);
        ctx.bezierCurveTo(-150, -80, -70, -170, 0, -170);
        ctx.bezierCurveTo(70, -170, 150, -80, 130, 60);
        ctx.quadraticCurveTo(0, 110, -130, 60);
        ctx.fill();
        ctx.stroke();
        // big friendly eyes in Inky's glow
        const eye = EYES[book.eyes] || EYES.green;
        for (const side of [-1, 1]) {
            ctx.fillStyle = eye.stops[1];
            ctx.shadowColor = eye.glow;
            ctx.shadowBlur = glow(20);
            ctx.beginPath();
            ctx.ellipse(side * 48, -40, 32, blink > 0 ? 4 : 36, 0, 0, 7);
            ctx.fill();
            ctx.shadowBlur = 0;
            if (blink <= 0) {
                ctx.fillStyle = '#050505';
                ctx.beginPath();
                ctx.arc(side * 48 + 4, -34, 13, 0, 7);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(side * 48 + 9, -42, 5, 0, 7);
                ctx.fill();
            }
        }
        // a smile (open with a giggle or a cheer)
        ctx.strokeStyle = '#ff9fc0';
        ctx.lineWidth = 8;
        ctx.beginPath();
        if (babyGiggle > 0 || babyCheer > 0)
            ctx.ellipse(0, 22, 26, 18, 0, 0, Math.PI);
        else
            ctx.arc(0, 12, 26, 0.3, Math.PI - 0.3);
        ctx.stroke();
        if (st === 3 && crownY > -130) {
            ctx.save();
            ctx.scale(0.55, 0.55);
            drawCrown(0, -320);
            ctx.restore();
        }
        ctx.restore();
    }
    /** Inky's treasure pile on the sea floor: a heap of gold that grows with every chest caught. */
    function drawPile() {
        // the heap lasts now: this game's chests, and a little more for the treasure kept from before
        const n = Math.min(5, pile + Math.min(3, Math.ceil(book.gold / 6)));
        if (!n)
            return;
        ctx.save();
        ctx.translate(PILE.x, PILE.y);
        ctx.scale(1.5, 1.5);
        ctx.fillStyle = '#d4a531';
        ctx.beginPath();
        ctx.ellipse(0, 0, 44 + n * 16, 12 + n * 7, 0, Math.PI, 0);
        ctx.fill();
        for (let i = 0; i < 8 + n * 6; i++) {
            const a = (i * 2.399) % Math.PI, r = (i % 5) * (8 + n * 3);
            const pulse = 0.6 + 0.4 * Math.sin(time * 4 + i);
            ctx.fillStyle = i % 3 ? '#ffd54a' : `rgba(255,248,200,${pulse})`;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * r * 1.2, -Math.sin(a) * r * 0.5 - 6, 5, 0, 7);
            ctx.fill();
        }
        ctx.restore();
    }
    function drawSailor(s, pose, scale = 1, at) {
        ctx.save();
        ctx.translate(at ? at.x : s.x, at ? at.y : s.y);
        ctx.rotate(s.rot);
        ctx.scale(scale, scale);
        if (s.golden) {
            // a golden sailor twinkles: worth catching
            ctx.save();
            ctx.fillStyle = '#fff6c8';
            ctx.shadowColor = '#ffd54a';
            ctx.shadowBlur = glow(18);
            for (let i = 0; i < 4; i++) {
                const a = time * 2.4 + i * 1.57, r = 30 + 6 * Math.sin(time * 5 + i);
                ctx.beginPath();
                ctx.arc(Math.cos(a) * r, -34 + Math.sin(a) * r, 3.5, 0, 7);
                ctx.fill();
            }
            ctx.restore();
        }
        const shirt = () => {
            ctx.fillStyle = s.shirt;
            ctx.fillRect(-11, -42, 22, 26);
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            for (const yy of [-36, -28, -20])
                ctx.fillRect(-11, yy, 22, 3);
        };
        const head = (y, scared) => {
            ctx.fillStyle = s.skin;
            ctx.beginPath();
            ctx.arc(0, y, 13, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#222';
            ctx.beginPath();
            ctx.arc(-5, y - 2, 2.2, 0, 7);
            ctx.arc(5, y - 2, 2.2, 0, 7);
            ctx.fill();
            if (scared) {
                ctx.beginPath();
                ctx.ellipse(0, y + 6, 4, 5, 0, 0, 7);
                ctx.fill();
            }
            else {
                ctx.strokeStyle = '#222';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, y + 3, 5, 0.2, Math.PI - 0.2);
                ctx.stroke();
            }
            if (s.hat === 0) {
                ctx.fillStyle = '#fff';
                ctx.fillRect(-12, y - 16, 24, 7);
                ctx.fillStyle = '#1f3a93';
                ctx.fillRect(-12, y - 11, 24, 3);
            }
            else if (s.hat === 1) {
                ctx.fillStyle = '#c0392b';
                ctx.beginPath();
                ctx.arc(0, y - 6, 13, Math.PI, 0);
                ctx.fill();
            }
            else if (s.hat === 3) {
                // the pirate captain: a black tricorn with a skull, and a big curly beard
                ctx.fillStyle = '#1b1b1b';
                ctx.beginPath();
                ctx.arc(0, y + 9, 12, 0.1, Math.PI - 0.1);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(-24, y - 6);
                ctx.quadraticCurveTo(0, y - 36, 24, y - 6);
                ctx.quadraticCurveTo(0, y - 14, -24, y - 6);
                ctx.fill();
                ctx.fillStyle = '#f4f1e8';
                ctx.beginPath();
                ctx.arc(0, y - 16, 3.5, 0, 7);
                ctx.fill();
            }
            else {
                ctx.fillStyle = '#2d2d2d';
                ctx.beginPath();
                ctx.moveTo(-17, y - 9);
                ctx.lineTo(17, y - 9);
                ctx.lineTo(0, y - 24);
                ctx.fill();
            }
        };
        ctx.strokeStyle = '#2b2b3a';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        if (pose === 'stand') {
            const sway = Math.sin(s.t * 3) * 3;
            ctx.beginPath();
            ctx.moveTo(-5, -16);
            ctx.lineTo(-7, 0);
            ctx.moveTo(5, -16);
            ctx.lineTo(7, 0);
            ctx.stroke();
            shirt();
            ctx.strokeStyle = s.skin;
            if (s.captain && !s.targeted) {
                // the captain shakes his fist at Inky
                const shakeA = Math.sin(s.t * 14) * 4;
                ctx.beginPath();
                ctx.moveTo(-11, -38);
                ctx.lineTo(-18, -22 + sway);
                ctx.moveTo(11, -38);
                ctx.lineTo(22 + shakeA, -62);
                ctx.stroke();
                ctx.fillStyle = s.skin;
                ctx.beginPath();
                ctx.arc(23 + shakeA, -66, 6, 0, 7);
                ctx.fill();
            }
            else {
                ctx.beginPath();
                ctx.moveTo(-11, -38);
                ctx.lineTo(-18, -22 + sway);
                ctx.moveTo(11, -38);
                ctx.lineTo(18, -22 - sway);
                ctx.stroke();
            }
            head(-55, s.targeted);
        }
        else if (pose === 'fly') {
            const f = Math.sin(s.t * 30) * 8;
            ctx.beginPath();
            ctx.moveTo(-5, -16);
            ctx.lineTo(-16, 2 + f);
            ctx.moveTo(5, -16);
            ctx.lineTo(16, 2 - f);
            ctx.stroke();
            shirt();
            ctx.strokeStyle = s.skin;
            ctx.beginPath();
            ctx.moveTo(-11, -38);
            ctx.lineTo(-24, -60 - f);
            ctx.moveTo(11, -38);
            ctx.lineTo(24, -60 + f);
            ctx.stroke();
            head(-55, true);
        }
        else {
            const wave = Math.sin(s.t * 8) * 10;
            ctx.strokeStyle = s.skin;
            ctx.beginPath();
            ctx.moveTo(-8, -6);
            ctx.lineTo(-20, -26 + wave);
            ctx.moveTo(8, -6);
            ctx.lineTo(18, -4);
            ctx.stroke();
            head(-14 + Math.sin(s.t * 4) * 2, true);
            if (s.t < 3.2) {
                ctx.rotate(-s.rot);
                ctx.fillStyle = '#fff';
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect(14, -70, 72, 32, 10);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(22, -39);
                ctx.lineTo(14, -28);
                ctx.lineTo(32, -39);
                ctx.fill();
                ctx.fillStyle = '#222';
                ctx.font = 'bold 20px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('Help!', 50, -54);
            }
        }
        ctx.restore();
    }
    /**
     * Where an arm's tip is drawn: the rules' tip, plus the wind-up and follow-through. While it throws, the drawn arm
     * pulls back further and snaps through past the release (tween strike); after, a spring carries it on and back.
     */
    function visTip(t) {
        const f = armFx[t.i];
        let p = t.tip;
        if ((t.mode === 'windup' || t.mode === 'fling') && t.sailor) {
            const u = (t.mode === 'windup' ? t.t : WINDUP + t.t) / (WINDUP + FLING);
            const k = strike(u, WINDUP / (WINDUP + FLING), 0.7, 0.2);
            p = { x: t.grab.x + t.dir * 140 * k, y: t.grab.y - 50 - 30 * Math.max(0, k) - 36 * Math.sin(clamp(u, 0, 1) * Math.PI) };
        }
        return { x: p.x + f.x.x, y: p.y + f.y.x };
    }
    function tentaclePath(t) {
        const B = t.base, T = visTip(t);
        const dx = T.x - B.x, dy = T.y - B.y, d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d, ny = dx / d, side = t.off < 0 ? -1 : 1;
        const c1 = { x: B.x + (dx / d) * d * 0.25 + side * 20, y: B.y + 70 };
        const c2 = { x: B.x + dx * 0.7 + nx * d * 0.22 * side, y: B.y + dy * 0.7 + ny * d * 0.22 * side };
        const amp = t.mode === 'idle' ? 16 : t.mode === 'hold' ? 8 : 4;
        const N = 26, pts = [];
        for (let i = 0; i <= N; i++) {
            const s = i / N, u = 1 - s;
            let x = u * u * u * B.x + 3 * u * u * s * c1.x + 3 * u * s * s * c2.x + s * s * s * T.x;
            let y = u * u * u * B.y + 3 * u * u * s * c1.y + 3 * u * s * s * c2.y + s * s * s * T.y;
            const w = Math.sin(time * 3 + s * 7 + t.phase) * amp * s * (1 - s * 0.5);
            x += nx * w;
            y += ny * w;
            pts.push({ x, y });
        }
        return pts;
    }
    function drawTentacle(t) {
        const pts = tentaclePath(t), L = [], R = [], widths = [];
        for (let i = 0; i < pts.length; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
            const w = lerp(34, 4, (i / (pts.length - 1)) ** 0.85);
            widths.push(w);
            L.push({ x: pts[i].x - (dy / d) * w, y: pts[i].y + (dx / d) * w });
            R.push({ x: pts[i].x + (dy / d) * w, y: pts[i].y - (dx / d) * w });
        }
        ctx.beginPath();
        ctx.moveTo(L[0].x, L[0].y);
        for (const p of L)
            ctx.lineTo(p.x, p.y);
        for (let i = R.length - 1; i >= 0; i--)
            ctx.lineTo(R[i].x, R[i].y);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(96,80,255,0.28)';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#0a0a12';
        ctx.fill();
        ctx.strokeStyle = 'rgba(140,130,255,0.6)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        for (let i = 3; i < pts.length - 2; i += 2) {
            const r = widths[i] * 0.3;
            ctx.fillStyle = '#2a2342';
            ctx.beginPath();
            ctx.arc((pts[i].x + L[i].x * 1.4) / 2.4, (pts[i].y + L[i].y * 1.4) / 2.4, r, 0, 7);
            ctx.fill();
            ctx.strokeStyle = 'rgba(160,150,255,0.35)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
    }
    function drawInky() {
        const x = HOME.x, y = inkyY();
        // full of roar: a gold glow pulses round him (tap him!); the super roar itself blasts out rings
        if (power >= POWER_FULL || superT > 0) {
            ctx.save();
            const pulse = 0.5 + 0.5 * Math.sin(time * 6);
            const rr = superT > 0 ? 320 + (1.6 - superT) * 900 : 270 + pulse * 30;
            const g = ctx.createRadialGradient(x, y - 90, 60, x, y - 90, rr);
            g.addColorStop(0, `rgba(255,213,74,${superT > 0 ? 0.0 : 0.25 + 0.2 * pulse})`);
            g.addColorStop(0.75, `rgba(255,213,74,${superT > 0 ? 0.4 * (superT / 1.6) : 0.18})`);
            g.addColorStop(1, 'rgba(255,213,74,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y - 90, rr, 0, 7);
            ctx.fill();
            ctx.restore();
        }
        // squash and stretch (tween Squash): wide and low on a grab or a roar, tall on a throw, springing back; and breathing
        const br = breathe(time, 0.32);
        ctx.save();
        ctx.translate(x, y + 60);
        ctx.scale(body.sx * (1 + 0.014 * br), body.sy * (1 - 0.012 * br));
        ctx.translate(-x, -(y + 60));
        drawInkyBody(x, y);
        ctx.restore();
    }
    function drawInkyBody(x, y) {
        ctx.save();
        ctx.shadowColor = '#4a3cff';
        ctx.shadowBlur = glow(30);
        ctx.beginPath();
        ctx.moveTo(x - 172, y + 46);
        ctx.bezierCurveTo(x - 205, y - 120, x - 95, y - 268, x, y - 268);
        ctx.bezierCurveTo(x + 95, y - 268, x + 205, y - 120, x + 172, y + 46);
        ctx.quadraticCurveTo(x, y + 132, x - 172, y + 46);
        const g = ctx.createRadialGradient(x - 60, y - 170, 10, x, y - 40, 260);
        g.addColorStop(0, '#24203d');
        g.addColorStop(1, '#06060b');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(130,120,255,0.65)';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
        // glowing spots
        for (const [dx, dy, r, p] of [[-90, -160, 7, 0], [70, -190, 6, 1], [-20, -225, 5, 2], [110, -110, 8, 3], [-130, -60, 6, 4], [30, -150, 4, 5]]) {
            ctx.globalAlpha = 0.45 + 0.4 * Math.sin(time * 2.2 + p);
            ctx.fillStyle = '#52f5ff';
            ctx.shadowColor = '#52f5ff';
            ctx.shadowBlur = glow(14);
            ctx.beginPath();
            ctx.arc(x + dx, y + dy, r, 0, 7);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        // the eyes: big, glowing, slit pupils that follow the action, angry brows
        const open = blink > 0 ? 0.12 : 1;
        // the glow bought in the treasure shop (green until then)
        const eye = EYES[book.eyes] || EYES.green;
        for (const side of [-1, 1]) {
            const ex = x + side * 64, ey = y - 30;
            const lx = clamp((look.x - ex) / 40, -11, 11), ly = clamp((look.y - ey) / 40, -8, 8);
            ctx.save();
            ctx.shadowColor = eye.glow;
            ctx.shadowBlur = glow(36);
            const eg = ctx.createRadialGradient(ex, ey, 4, ex, ey, 40);
            eg.addColorStop(0, eye.stops[0]);
            eg.addColorStop(0.5, eye.stops[1]);
            eg.addColorStop(1, eye.stops[2]);
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.ellipse(ex, ey, 40, 30 * open, side * 0.12, 0, 7);
            ctx.fill();
            ctx.restore();
            if (open > 0.5) {
                ctx.fillStyle = '#050505';
                ctx.beginPath();
                ctx.ellipse(ex + lx, ey + ly, 7, 22, 0, 0, 7);
                ctx.fill();
            }
            ctx.fillStyle = '#06060b';
            // low at the inside, high at the outside: a frown
            ctx.beginPath();
            ctx.moveTo(ex + side * 50, ey - 68);
            ctx.lineTo(ex + side * 52, ey - 46);
            ctx.lineTo(ex - side * 50, ey + 2);
            ctx.lineTo(ex - side * 54, ey - 22);
            ctx.closePath();
            ctx.fill();
        }
        // the mouth: a grim line, or wide open with teeth when he roars
        const my = y + 52;
        if (roarT > 0) {
            const o = Math.sin(Math.min(1, roarT / 0.95) * Math.PI) * 46 + 10;
            ctx.fillStyle = '#3a0712';
            ctx.beginPath();
            ctx.ellipse(x, my, 70, o, 0, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#f4f1e8';
            for (let i = -3; i <= 3; i++) {
                ctx.beginPath();
                ctx.moveTo(x + i * 18 - 8, my - o + 4);
                ctx.lineTo(x + i * 18 + 8, my - o + 4);
                ctx.lineTo(x + i * 18, my - o + 22);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(x + i * 18 - 8, my + o - 4);
                ctx.lineTo(x + i * 18 + 8, my + o - 4);
                ctx.lineTo(x + i * 18, my + o - 20);
                ctx.fill();
            }
        }
        else {
            ctx.strokeStyle = 'rgba(140,130,255,0.7)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(x - 60, my);
            for (let i = 1; i <= 6; i++)
                ctx.lineTo(x - 60 + i * 20, my + (i % 2 ? 8 : 0));
            ctx.stroke();
        }
        if (crownY > -130)
            drawCrown(x, crownY);
        if (day === 'hat')
            drawPartyHat(x + 120, y - 236);
        // the new jewel coming down to its place in the crown
        if (phase === 'crown' && wore && !crowned) {
            const i = Math.min(7, book.wins);
            ctx.save();
            ctx.scale(1.6, 1.6);
            jewel((x + JEWEL_AT[i][0]) / 1.6, jewelY / 1.6, JEWELS[i % JEWELS.length], i);
            ctx.restore();
        }
    }
    function drawCrown(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = '#ffd54a';
        ctx.shadowBlur = glow(24);
        ctx.fillStyle = '#ffc928';
        ctx.beginPath();
        ctx.moveTo(-80, 20);
        ctx.lineTo(-90, -50);
        ctx.lineTo(-45, -10);
        ctx.lineTo(0, -70);
        ctx.lineTo(45, -10);
        ctx.lineTo(90, -50);
        ctx.lineTo(80, 20);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#e33';
        ctx.beginPath();
        ctx.arc(0, -2, 11, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#39f';
        ctx.beginPath();
        ctx.arc(-48, 4, 8, 0, 7);
        ctx.arc(48, 4, 8, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#fff';
        for (const [px, py] of [[-90, -50], [0, -70], [90, -50]]) {
            ctx.beginPath();
            ctx.arc(px, py, 7, 0, 7);
            ctx.fill();
        }
        // a jewel for every win, sparkling
        for (let i = 0; i < Math.min(JEWELS.length, book.wins); i++)
            jewel(JEWEL_AT[i][0], JEWEL_AT[i][1], JEWELS[i], i);
        if (crowned) {
            ctx.fillStyle = '#fff8c0';
            for (let i = 0; i < 6; i++) {
                const a = time * 1.5 + i, r = 120 + Math.sin(time * 3 + i) * 12;
                star(Math.cos(a) * r, Math.sin(a) * r * 0.5 - 10, 8 + Math.sin(time * 5 + i) * 3);
            }
        }
        ctx.restore();
    }
    function jewel(x, y, color, i) {
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = color;
        ctx.shadowBlur = glow(14);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#7a5a10';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(13, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-13, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        const tw = 0.5 + 0.5 * Math.sin(time * 4 + i * 1.7);
        ctx.fillStyle = `rgba(255,255,255,${0.4 + tw * 0.6})`;
        ctx.beginPath();
        ctx.arc(-3, -4, 3, 0, 7);
        ctx.fill();
        ctx.restore();
    }
    function star(x, y, r) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
            ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
    }
    function drawCrab() {
        const c = crab;
        if (c.state === 'gone')
            return;
        const walk = c.state === 'walk' ? Math.sin(c.t * 10) : c.state === 'frenzy' || c.state === 'rear' ? Math.sin(c.t * 16) : Math.sin(c.t * 2) * 0.3;
        const rec = c.recoil > 0 ? Math.sin(c.recoil * 30) * 6 : 0;
        const o = crabPt(rec, 0);
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(c.rot);
        ctx.scale(CRAB, CRAB);
        // legs
        ctx.strokeStyle = '#b8321e';
        ctx.lineWidth = 16;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const side of [-1, 1])
            for (let k = 0; k < 3; k++) {
                const sx = side * (120 + k * 35), lift = (k % 2 ? walk : -walk) * 14;
                ctx.beginPath();
                ctx.moveTo(sx, 30);
                ctx.lineTo(sx + side * 70, -10 + lift);
                ctx.lineTo(sx + side * 95, 100 + lift * 0.5);
                ctx.stroke();
            }
        // claws: out wide, or over its eyes while it guards them (then drawn after the face, on top)
        const cx = lerp(285, 95, c.guard), cy = lerp(-175, -150, c.guard);
        const claws = () => {
            for (const side of [-1, 1]) {
                const i = side < 0 ? 0 : 1, flail = c.state === 'blind' ? Math.sin(time * 6 + i) * 0.4 : 0;
                ctx.strokeStyle = '#c93a22';
                ctx.lineWidth = 30;
                ctx.beginPath();
                ctx.moveTo(side * 160, -30);
                ctx.quadraticCurveTo(side * lerp(260, 170, c.guard), -40, side * cx, cy);
                ctx.stroke();
                const snapOpen = c.claws[i].grab ? 0.05 : c.guard > 0.5 ? 0.02 : 0.25 + 0.25 * Math.abs(Math.sin(time * (c.state === 'blind' ? 7 : 2.2) + i));
                ctx.save();
                ctx.translate(side * cx, cy);
                ctx.rotate(flail + side * lerp(0.25, -0.5, c.guard));
                ctx.fillStyle = '#e34b2d';
                ctx.strokeStyle = '#8f2312';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.ellipse(0, 0, 62, 46, 0, 0, 7);
                ctx.fill();
                ctx.stroke();
                ctx.save();
                ctx.rotate(-side * snapOpen);
                ctx.beginPath();
                ctx.moveTo(side * 10, -30);
                ctx.quadraticCurveTo(side * 70, -95, side * 18, -120);
                ctx.quadraticCurveTo(side * 30, -70, side * -8, -36);
                ctx.closePath();
                ctx.fillStyle = '#e34b2d';
                ctx.fill();
                ctx.stroke();
                ctx.restore();
                ctx.beginPath();
                ctx.moveTo(side * -20, -36);
                ctx.quadraticCurveTo(side * -60, -100, side * -12, -118);
                ctx.quadraticCurveTo(side * -18, -70, side * 14, -38);
                ctx.closePath();
                ctx.fillStyle = '#e34b2d';
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ffd9c8';
                ctx.beginPath();
                ctx.arc(side * 18, -118, 7, 0, 7);
                ctx.arc(side * -12, -116, 7, 0, 7);
                ctx.fill();
                ctx.restore();
            }
        };
        if (c.guard < 0.4)
            claws();
        // body
        const bg = ctx.createRadialGradient(-60, -60, 20, 0, 0, 240);
        bg.addColorStop(0, '#ff7a4d');
        bg.addColorStop(1, '#a8301a');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#6e1a0c';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 215, 112, 0, 0, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,220,180,0.25)';
        for (const [dx, dy, r] of [[-90, -40, 16], [60, -55, 12], [120, 10, 18], [-30, 30, 10], [10, -20, 9]]) {
            ctx.beginPath();
            ctx.arc(dx, dy, r, 0, 7);
            ctx.fill();
        }
        // grumpy mouth
        ctx.strokeStyle = '#4d1006';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 60, 40, Math.PI + 0.4, -0.4);
        ctx.stroke();
        // eye stalks and eyes
        for (const side of [-1, 1]) {
            const eye = side < 0 ? 0 : 1, ex = side * 55, ey = -150 + Math.sin(time * 3 + eye) * 4;
            ctx.strokeStyle = '#c93a22';
            ctx.lineWidth = 14;
            ctx.beginPath();
            ctx.moveTo(side * 40, -95);
            ctx.lineTo(ex, ey + 12);
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#6e1a0c';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(ex, ey, 26, 0, 7);
            ctx.fill();
            ctx.stroke();
            const lx = clamp((HOME.x - (c.x + ex)) / 60, -9, 9);
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(ex + lx, ey + 3, 11, 0, 7);
            ctx.fill();
            ctx.strokeStyle = '#4d1006';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(ex - side * 26, ey - 38);
            ctx.lineTo(ex + side * 22, ey - 22);
            ctx.stroke();
        }
        // the ink in its eyes
        for (const sp of c.splats) {
            const cx = sp.eye === 2 ? 0 : sp.eye === 0 ? -55 : 55;
            ctx.fillStyle = '#050508';
            ctx.beginPath();
            ctx.arc(cx + sp.dx, -150 + sp.dy, sp.r, 0, 7);
            ctx.fill();
            for (let k = 0; k < 6; k++) {
                const a = k + sp.r;
                ctx.beginPath();
                ctx.arc(cx + sp.dx + Math.cos(a) * sp.r, -150 + sp.dy + Math.sin(a) * sp.r * 0.8, sp.r * 0.3, 0, 7);
                ctx.fill();
            }
            ctx.fillRect(cx + sp.dx - 5, -150 + sp.dy, 10, sp.r + 18);
        }
        if (c.guard >= 0.4)
            claws();
        if (c.state === 'blind' || c.state === 'topple') {
            ctx.fillStyle = '#fff36b';
            const n = c.lastDone || c.state === 'topple' ? 6 : 4;
            for (let i = 0; i < n; i++) {
                const a = time * 3 + (i * Math.PI * 2) / n;
                star(Math.cos(a) * 90, -235 + Math.sin(a) * 20, 12);
            }
        }
        if (c.state === 'rear' || c.state === 'frenzy') {
            // cross: steam puffs from its head
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            for (let i = 0; i < 3; i++) {
                const k = (time * 1.6 + i / 3) % 1;
                ctx.beginPath();
                ctx.arc((i - 1) * 60, -200 - k * 90, 14 + k * 16, 0, 7);
                ctx.fill();
            }
        }
        ctx.restore();
        if (c.state === 'frenzy') {
            // five bubbles over the crab, one lit for each tickle: how many more to go, without a number to read
            for (let i = 0; i < LAST_NEED; i++) {
                const p = crabPt((i - (LAST_NEED - 1) / 2) * 62, -310), on = i < c.lastTaps;
                ctx.fillStyle = on ? '#fff36b' : 'rgba(255,255,255,0.18)';
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(p.x, p.y + (on ? 0 : Math.sin(time * 6 + i) * 4), on ? 20 : 16, 0, 7);
                ctx.fill();
                ctx.stroke();
            }
        }
    }
    /** The crab's great wave rolling along the floor: a tall curl of water and foam. */
    function drawSurge() {
        const sg = surge, x = sg.x, h = 300 * Math.min(1, sg.t / 0.3);
        ctx.save();
        const g = ctx.createLinearGradient(x, FLOOR - h, x + 260, FLOOR);
        g.addColorStop(0, 'rgba(200,235,255,0.75)');
        g.addColorStop(1, 'rgba(80,150,220,0.15)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 60, FLOOR);
        ctx.quadraticCurveTo(x - 40, FLOOR - h * 0.9, x + 40, FLOOR - h);
        ctx.quadraticCurveTo(x + 10, FLOOR - h * 0.7, x + 70, FLOOR - h * 0.55);
        ctx.quadraticCurveTo(x + 200, FLOOR - h * 0.3, x + 320, FLOOR);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.arc(x + 30 + i * 10, FLOOR - h + 10 + i * 12 + Math.sin(time * 9 + i) * 4, 10 - i, 0, 7);
            ctx.fill();
        }
        ctx.restore();
    }
    /** Whether the shark is round the far side of its loop (or just a fin up top): then it is drawn behind Inky. */
    const sharkBehind = () => !!shark && (shark.state === 'fin' || (shark.state === 'circle' && Math.sin(shark.a) < 0));
    /**
     * The giant shark: big, grey, a pale belly, a toothy cartoon grin. Angry brows while it hunts, spinning stars when it
     * is bonked or dizzy, a happy face as it swims away. Its nose glows while it charges, so a small finger knows where.
     */
    function drawShark() {
        const s = shark;
        if (s.state === 'gone')
            return;
        if (s.state === 'fin') {
            // only the fin above the surface, and a wake behind it
            const y = surfY(s.x, time, 3.4) + 6;
            ctx.save();
            ctx.translate(s.x, y);
            ctx.scale(s.dir, 1);
            ctx.fillStyle = 'rgba(235,245,255,0.6)';
            ctx.beginPath();
            ctx.ellipse(-70, 4, 90, 9, 0, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#6f8198';
            ctx.strokeStyle = '#3c4a5c';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-50, 0);
            ctx.quadraticCurveTo(-10, -60, -30, -130);
            ctx.quadraticCurveTo(40, -70, 60, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            return;
        }
        const sc = sharkScale(), wag = Math.sin(time * (s.state === 'charge' ? 16 : s.state === 'warn' ? 12 : 6)) * (s.state === 'dizzy' ? 0.05 : 0.16);
        const hunting = s.state === 'circle' || s.state === 'warn' || s.state === 'charge';
        const happy = s.state === 'swim' || s.state === 'thrown' || s.state === 'lift';
        const dizzy = s.state === 'dizzy' || s.state === 'bonked';
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.scale((Math.abs(s.face) < 0.15 ? 0.15 * Math.sign(s.face || 1) : s.face) * sc, sc);
        // tail, wagging
        ctx.save();
        ctx.translate(-240, 0);
        ctx.rotate(wag);
        ctx.fillStyle = '#6f8198';
        ctx.strokeStyle = '#3c4a5c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.quadraticCurveTo(-40, -40, -80, -120);
        ctx.quadraticCurveTo(-50, -30, -40, 0);
        ctx.quadraticCurveTo(-50, 40, -70, 90);
        ctx.quadraticCurveTo(-30, 30, 10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        // dorsal fin and the far pectoral fin
        ctx.fillStyle = '#617389';
        ctx.strokeStyle = '#3c4a5c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-40, -74);
        ctx.quadraticCurveTo(10, -120, -10, -180);
        ctx.quadraticCurveTo(70, -120, 90, -70);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // the body
        const bg = ctx.createLinearGradient(0, -90, 0, 80);
        bg.addColorStop(0, '#8fa2b8');
        bg.addColorStop(0.55, '#6f8198');
        bg.addColorStop(0.56, '#dfe8ef');
        bg.addColorStop(1, '#f4f8fb');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(275, 8);
        ctx.bezierCurveTo(230, -80, -60, -100, -245, -14);
        ctx.lineTo(-245, 12);
        ctx.bezierCurveTo(-80, 78, 200, 82, 275, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // the near pectoral fin, flapping (waving goodbye as it swims off)
        ctx.save();
        ctx.translate(70, 42);
        ctx.rotate(happy ? -0.6 + Math.sin(time * 8) * 0.6 : 0.2 + Math.sin(time * 3) * 0.1);
        ctx.fillStyle = '#6f8198';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-40, 50, -80, 80);
        ctx.quadraticCurveTo(-20, 60, 40, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        // gills
        ctx.strokeStyle = 'rgba(60,74,92,0.8)';
        ctx.lineWidth = 4;
        for (const gx of [100, 120, 140]) {
            ctx.beginPath();
            ctx.moveTo(gx, -28);
            ctx.quadraticCurveTo(gx - 10, -4, gx, 22);
            ctx.stroke();
        }
        // the mouth: a big toothy grin (a cartoon one), wobbly when dizzy, a smile as it goes
        ctx.strokeStyle = '#2b3442';
        ctx.lineWidth = 5;
        if (happy) {
            ctx.beginPath();
            ctx.moveTo(250, 26);
            ctx.quadraticCurveTo(205, 56, 160, 30);
            ctx.stroke();
        }
        else if (dizzy) {
            ctx.beginPath();
            ctx.moveTo(252, 28);
            for (let i = 1; i <= 6; i++)
                ctx.lineTo(252 - i * 16, 30 + (i % 2 ? 10 : -4));
            ctx.stroke();
        }
        else {
            const open = s.state === 'charge' ? 26 : s.state === 'warn' ? 18 : 10;
            ctx.fillStyle = '#5a1a26';
            ctx.beginPath();
            ctx.moveTo(258, 22);
            ctx.quadraticCurveTo(205, 34 + open * 1.6, 150, 26);
            ctx.quadraticCurveTo(205, 30, 258, 22);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            for (let i = 0; i < 6; i++) {
                const tx = 245 - i * 16;
                ctx.beginPath();
                ctx.moveTo(tx - 7, 25);
                ctx.lineTo(tx + 7, 25);
                ctx.lineTo(tx, 25 + open * 0.5 + 6);
                ctx.closePath();
                ctx.fill();
            }
        }
        // the eye, with ink in it if it has just been squirted
        const ex = 165, ey = -26;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2b3442';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ex, ey, 20, 0, 7);
        ctx.fill();
        ctx.stroke();
        if (dizzy) {
            ctx.strokeStyle = '#2b3442';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let k = 0; k < 24; k++) {
                const a = k * 0.55 + time * 8, r = k * 0.7;
                if (k)
                    ctx.lineTo(ex + Math.cos(a) * r, ey + Math.sin(a) * r);
                else
                    ctx.moveTo(ex, ey);
            }
            ctx.stroke();
        }
        else if (happy) {
            ctx.beginPath();
            ctx.arc(ex, ey + 4, 11, Math.PI + 0.3, -0.3);
            ctx.stroke();
        }
        else {
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.arc(ex + 5, ey + 2, 9, 0, 7);
            ctx.fill();
        }
        if (hunting) {
            ctx.strokeStyle = '#2b3442';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(ex - 30, ey - 34);
            ctx.lineTo(ex + 22, ey - 18);
            ctx.stroke();
        }
        if (s.state === 'shake' || (s.splats > 0 && s.state !== 'swim' && !happy)) {
            ctx.fillStyle = s.state === 'shake' ? '#050508' : 'rgba(5,5,8,0.45)';
            ctx.beginPath();
            ctx.arc(ex, ey, s.state === 'shake' ? 34 : 14, 0, 7);
            ctx.fill();
            if (s.state === 'shake')
                for (let k = 0; k < 6; k++) {
                    ctx.beginPath();
                    ctx.arc(ex + Math.cos(k) * 30, ey + Math.sin(k) * 26, 10, 0, 7);
                    ctx.fill();
                }
        }
        if (dizzy || s.state === 'shake') {
            ctx.fillStyle = '#fff36b';
            for (let i = 0; i < 5; i++) {
                const a = time * 3.4 + (i * Math.PI * 2) / 5;
                star(60 + Math.cos(a) * 110, -150 + Math.sin(a) * 24, 13);
            }
        }
        ctx.restore();
        // the nose glows while it warns and charges: the place to tap
        if (s.state === 'warn' || s.state === 'charge') {
            const n = sharkNose(), pulse = 0.5 + 0.5 * Math.sin(time * 10);
            ctx.strokeStyle = `rgba(255,236,120,${0.45 + 0.5 * pulse})`;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(n.x, n.y, 46 + pulse * 10, 0, 7);
            ctx.stroke();
        }
        // the dizzy points so far, as stars over it while it hunts: three and it is dizzy
        if (hunting || s.state === 'bonked' || s.state === 'bump' || s.state === 'shake') {
            for (let i = 0; i < SHARK_NEED; i++) {
                const on = i < s.dizzy, x = s.x + (i - 1) * 54, y = s.y - 190 * sc;
                ctx.fillStyle = on ? '#fff36b' : 'rgba(255,255,255,0.2)';
                star(x, y, on ? 20 : 15);
            }
        }
    }
    function drawInk() {
        for (const s of shots) {
            const k = s.t / 0.34;
            for (let i = 0; i < 7; i++) {
                const kk = clamp(k - i * 0.05, 0, 1);
                const x = lerp(s.from.x, s.to.x, kk), y = lerp(s.from.y, s.to.y, kk) - Math.sin(kk * Math.PI) * 40;
                ctx.fillStyle = 'rgba(4,4,8,0.95)';
                ctx.strokeStyle = 'rgba(150,110,255,0.5)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(x, y, 18 - i * 1.6, 0, 7);
                ctx.fill();
                ctx.stroke();
            }
        }
        for (const c of clouds) {
            const k = c.t / c.life, grow = easeOut(c.t / 0.5);
            ctx.globalAlpha = (1 - k) * 0.9;
            for (const b of c.blobs) {
                ctx.fillStyle = '#040408';
                ctx.beginPath();
                ctx.arc(c.x + b.dx * (1 + k), c.y + b.dy * (1 + k) - c.t * 8, b.r * grow * (1 + k * 0.6), 0, 7);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }
    }
    function drawSplashes() {
        for (const s of splashes) {
            const k = s.t / 1.4, up = Math.sin(Math.min(1, s.t / 0.8) * Math.PI);
            const h = 150 * s.s * up, w = 46 * s.s;
            if (h > 2) {
                ctx.fillStyle = 'rgba(225,244,255,0.9)';
                ctx.beginPath();
                ctx.moveTo(s.x - w, SURF + 4);
                ctx.quadraticCurveTo(s.x - w * 0.4, SURF - h * 0.6, s.x, SURF - h);
                ctx.quadraticCurveTo(s.x + w * 0.4, SURF - h * 0.6, s.x + w, SURF + 4);
                ctx.fill();
            }
            ctx.strokeStyle = `rgba(220,240,255,${0.8 * (1 - k)})`;
            ctx.lineWidth = 4;
            for (const r of [1, 1.6]) {
                ctx.beginPath();
                ctx.ellipse(s.x, SURF + 4, 40 * s.s * r * (0.4 + k * 1.6), 9 * s.s * r * (0.4 + k), 0, 0, 7);
                ctx.stroke();
            }
        }
        for (const d of drops) {
            ctx.globalAlpha = clamp(1 - d.t / d.life, 0, 1) * (d.life > 2 ? 1 : 0.9);
            ctx.fillStyle = d.color;
            if (d.life > 2) {
                ctx.save();
                ctx.translate(d.x, d.y);
                ctx.rotate(d.t * 3);
                star(0, 0, d.r);
                ctx.restore();
            }
            else {
                ctx.beginPath();
                ctx.arc(d.x, d.y, d.r, 0, 7);
                ctx.fill();
            }
        }
        ctx.globalAlpha = 1;
    }
    function drawHint() {
        if (!hint)
            return;
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        ctx.strokeStyle = `rgba(255,240,120,${0.5 + 0.5 * pulse})`;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(hint.x, hint.y, hintR + pulse * 12, 0, 7);
        ctx.stroke();
        // a pointing hand: a finger tapping down onto the thing
        drawHand(hint.x, hint.y - hintR - 40 - Math.abs(Math.sin(time * 4)) * 26);
    }
    /** The pointing hand: its fingertip at (x, y + 48), pointing down. */
    function drawHand(x, y, alpha = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffe3c4';
        ctx.strokeStyle = '#7a4e2d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-9, -10, 18, 58, 9);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-26, -48, 52, 50, 16);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    /**
     * Showing how, with no words (28 November): a hand that presses on the held sailor and swishes across the sea, until
     * the first fling of the game; and, with the roar full, a hand tapping on Inky.
     */
    function drawShowHow() {
        if (flings === 0 && !grabbed) {
            const t = tents.find((x) => x.mode === 'aim' && x.sailor);
            if (t && t.t > 0.25) {
                const k = ((time * 0.8) % 1), dir = t.dir || 1, sx = t.sailor.x, sy = t.sailor.y - 20;
                const push = Math.min(1, k / 0.2), move = clamp((k - 0.2) / 0.5, 0, 1), fade = 1 - clamp((k - 0.75) / 0.25, 0, 1);
                const hx = sx + dir * 340 * easeInOut(move), hy = sy + 120 * easeInOut(move) - (1 - push) * 30;
                ctx.save();
                ctx.lineCap = 'round';
                ctx.strokeStyle = `rgba(255,170,220,${0.7 * fade})`;
                ctx.lineWidth = 14;
                if (move > 0) {
                    ctx.beginPath();
                    ctx.moveTo(sx, sy);
                    ctx.lineTo(hx, hy);
                    ctx.stroke();
                }
                ctx.restore();
                drawHand(hx, hy - 48, fade);
            }
        }
        const fighting = phase === 'ships' || phase === 'between' || phase === 'sea' || phase === 'crabInk' || phase === 'crabClaws' || phase === 'sharkFight';
        if (power >= POWER_FULL && fighting && time - fullAt > 1.5)
            drawHand(HOME.x + 130, inkyY() - 200 - Math.abs(Math.sin(time * 4)) * 26);
    }
    function drawButton(icon) {
        const x = W / 2, y = 128, r = 74 + Math.sin(time * 4) * 5;
        ctx.save();
        ctx.shadowColor = '#d8ff40';
        ctx.shadowBlur = glow(40);
        ctx.fillStyle = '#d8ff40';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#10131f';
        ctx.strokeStyle = '#10131f';
        if (icon === 'play') {
            ctx.beginPath();
            ctx.moveTo(x - 22, y - 36);
            ctx.lineTo(x + 38, y);
            ctx.lineTo(x - 22, y + 36);
            ctx.closePath();
            ctx.fill();
        }
        else {
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(x, y, 36, -Math.PI * 0.35, Math.PI * 1.45);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 20, y - 52);
            ctx.lineTo(x + 44, y - 26);
            ctx.lineTo(x + 10, y - 18);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
    /** Inky's Sea's button: waves on a blue circle (shown once Inky has won his crown). */
    function drawSeaButton() {
        const r = 56 + Math.sin(time * 3) * 4;
        ctx.save();
        ctx.translate(SEA_BTN.x, SEA_BTN.y);
        ctx.shadowColor = '#5ad1ff';
        ctx.shadowBlur = glow(30);
        ctx.fillStyle = '#5ad1ff';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#0b1838';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        for (const dy of [-14, 8]) {
            ctx.beginPath();
            for (let x = -32; x <= 32; x += 4) {
                const yy = dy + Math.sin(x * 0.2 + time * 4) * 6;
                if (x === -32)
                    ctx.moveTo(x, yy);
                else
                    ctx.lineTo(x, yy);
            }
            ctx.stroke();
        }
        ctx.restore();
    }
    /** The stormy sea's button: a storm cloud, a lightning bolt and a shark's fin in a wave, on a dark purple circle. */
    function drawStormButton() {
        const r = 62 + Math.sin(time * 3 + 1) * 4, lit = (time % 3.2) < 0.12;
        ctx.save();
        ctx.translate(STORM_BTN.x, STORM_BTN.y);
        ctx.shadowColor = '#b48cff';
        ctx.shadowBlur = glow(lit ? 60 : 30);
        ctx.fillStyle = lit ? '#6a52b8' : '#3b2a78';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#d8ccff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#9aa0c4';
        ctx.beginPath();
        ctx.arc(-18, -26, 16, 0, 7);
        ctx.arc(2, -32, 20, 0, 7);
        ctx.arc(22, -24, 15, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#ffe14a';
        ctx.beginPath();
        ctx.moveTo(4, -20);
        ctx.lineTo(-12, 4);
        ctx.lineTo(0, 4);
        ctx.lineTo(-8, 24);
        ctx.lineTo(14, -4);
        ctx.lineTo(2, -4);
        ctx.lineTo(12, -20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c3ccd8';
        ctx.strokeStyle = '#3c4a5c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(16, 34);
        ctx.quadraticCurveTo(30, 6, 44, -2);
        ctx.quadraticCurveTo(40, 18, 48, 34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#7fd3ff';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = -44; x <= 52; x += 4) {
            const yy = 38 + Math.sin(x * 0.18 + time * 5) * 5;
            if (x === -44)
                ctx.moveTo(x, yy);
            else
                ctx.lineTo(x, yy);
        }
        ctx.stroke();
        ctx.restore();
    }
    function drawHomeButton() {
        ctx.save();
        ctx.translate(HOME_BTN.x, HOME_BTN.y);
        ctx.fillStyle = 'rgba(216,255,64,0.9)';
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#10131f';
        ctx.beginPath();
        ctx.moveTo(-18, 2);
        ctx.lineTo(0, -16);
        ctx.lineTo(18, 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-12, 2, 24, 16);
        ctx.restore();
    }
    function drawCounter() {
        if (phase === 'title' || thrown === 0)
            return;
        if (phase === 'sea') {
            // Inky's Sea counts on and on: a splash and a big number
            ctx.save();
            ctx.fillStyle = '#bfe9ff';
            ctx.beginPath();
            ctx.moveTo(30, 72);
            ctx.quadraticCurveTo(40, 40, 48, 20);
            ctx.quadraticCurveTo(56, 40, 66, 72);
            ctx.closePath();
            ctx.fill();
            ctx.font = '900 54px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 8;
            ctx.strokeStyle = '#0b1838';
            ctx.strokeText(String(thrown), 80, 50);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(String(thrown), 80, 50);
            ctx.restore();
            return;
        }
        // one little sailor-splash mark per sailor thrown, so the count can be seen as well as heard
        for (let i = 0; i < (mode === 'storm' ? STORM_SAILORS : 15); i++) {
            const x = 40 + i * 34, y = 34, on = i < thrown;
            ctx.fillStyle = on ? '#bfe9ff' : 'rgba(255,255,255,0.15)';
            ctx.beginPath();
            ctx.moveTo(x - 12, y + 12);
            ctx.quadraticCurveTo(x - 5, y - 4, x, y - 14);
            ctx.quadraticCurveTo(x + 5, y - 4, x + 12, y + 12);
            ctx.closePath();
            ctx.fill();
        }
    }
    function draw() {
        // the shared camera: shake, a zoom punch, its own little roll (engine/camera.ts); then the story's slow push-in
        camera.apply(ctx);
        ctx.save();
        if (cam.z > 1.001) {
            ctx.translate(cam.x, cam.y);
            ctx.scale(cam.z, cam.z);
            ctx.translate(-cam.x, -cam.y);
        }
        drawSky();
        for (const sh of ships)
            if (!sh.gone && sh.delay <= 0)
                drawShip(sh);
        for (const s of sailors)
            if (s.state === 'deck')
                drawSailor(s, 'stand', s.ship ? s.ship.size : 1);
        drawWater();
        // Inky's cave: the things bought in the treasure shop, on the sea floor
        for (const id of book.deco) {
            const at = DECO_AT[id];
            if (at)
                drawDeco(ctx, id, at[0], at[1], at[2], time);
        }
        drawPile();
        drawBaby();
        for (const b of bubbles) {
            ctx.strokeStyle = 'rgba(180,230,255,0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, 7);
            ctx.stroke();
        }
        for (const j of jellies)
            drawJelly(j);
        drawFish();
        if (whale)
            drawWhale();
        if (crab)
            drawCrab();
        if (shark && sharkBehind())
            drawShark();
        for (const t of tents)
            drawTentacle(t);
        drawInky();
        if (shark && !sharkBehind() && shark.state !== 'thrown')
            drawShark();
        if (surge)
            drawSurge();
        drawInk();
        // treasure in front of Inky, so a sinking chest is never hidden behind him
        for (const c of chests)
            drawChest(c);
        for (const s of sailors)
            if (s.state === 'swim')
                drawSailor(s, 'swim');
        for (const s of sailors) {
            if (s.state === 'flying')
                drawSailor(s, 'fly');
            else if (s.state === 'held') {
                const t = tents.find((x) => x.sailor === s);
                const v = t ? visTip(t) : null;
                drawSailor(s, 'fly', 1, v ? { x: v.x, y: v.y - 10 } : undefined);
            }
        }
        drawAim();
        if (crab && crab.state === 'thrown')
            drawCrab();
        if (shark && shark.state === 'thrown')
            drawShark();
        drawSplashes();
        drawWords();
        drawHint();
        drawShowHow();
        ctx.restore();
        ctx.restore();
        // the screen's own layer, never zoomed: the rain, the flash, the count, the buttons, the book
        if (mode === 'storm')
            drawRain();
        if (flash > 0) {
            ctx.fillStyle = `rgba(255,255,255,${Math.min(0.7, flash)})`;
            ctx.fillRect(-20, -20, W + 40, H + 40);
        }
        if (phase === 'map') {
            drawMap();
            camera.drawOverlay(ctx);
            return;
        }
        drawCounter();
        drawPower();
        if (bay && phase === 'sea')
            drawBayClock();
        if (starfishWon && (phase === 'crown' || phase === 'done') && crowned)
            drawStarfish();
        if ((phase === 'title' || (phase === 'done' && phaseT > 1.5)) && shopShown())
            drawShopButton(ctx, book, SHOP_BTN.x, SHOP_BTN.y, time);
        if (phase === 'title') {
            drawButton('play');
            ctx.fillStyle = 'rgba(216,255,64,0.9)';
            ctx.font = '800 64px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('INKY', W / 2 - 280, 128);
            ctx.fillText('THE KRAKEN', W / 2 + 330, 128);
            if (micOn())
                drawMic();
            drawCamButton();
            drawDayBadge();
        }
        if (phase === 'title' || (phase === 'done' && phaseT > 1.5))
            drawBookButton(ctx, book, BOOK.x, BOOK.y, time, newStickers.length > 0);
        else if (book.have.length || newStickers.length)
            drawBookButton(ctx, book, BOOK_SMALL.x, BOOK_SMALL.y, time, newStickers.length > 0);
        // on the voyage the big button sails on to the next sea; after the last, it starts the voyage again
        if (phase === 'done' && phaseT > 1.5)
            drawButton(voyage && stop !== 0 ? 'play' : 'again');
        if ((phase === 'title' || (phase === 'done' && phaseT > 1.5)) && unlocked()) {
            drawSeaButton();
            drawStormButton();
        }
        if (phase === 'sea')
            drawHomeButton();
        // the boss's entrance: black bars and its name card (the narrator says it too)
        camera.drawOverlay(ctx);
        const ns = newStickers[0];
        if (ns && phase !== 'crown') {
            const to = phase === 'title' || phase === 'done' ? BOOK : BOOK_SMALL;
            drawNewSticker(ctx, pics, ns.id, Math.min(1, ns.t / 2.2), { x: W / 2, y: H * 0.42 }, to);
        }
        if (bookOpen) {
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(0, 0, W, H);
            drawBook(ctx, pics, book, W / 2, H / 2, bookT);
        }
        if (shopOpen) {
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(0, 0, W, H);
            drawShop(ctx, book, W / 2, H / 2, time, shopShake);
        }
        if (rec !== 'idle')
            drawRecording();
        if (voicePanel || recording)
            drawVoicePanel();
    }
    /** The camera button: draw a ship on paper, take a photo, and it sails in the game. */
    function drawCamButton() {
        ctx.save();
        ctx.translate(CAM.x, CAM.y);
        ctx.fillStyle = drawings.has('ship') ? '#ffb13b' : '#d8ff40';
        ctx.beginPath();
        ctx.arc(0, 0, 40, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#10131f';
        ctx.beginPath();
        ctx.roundRect(-24, -12, 48, 32, 6);
        ctx.fill();
        ctx.fillRect(-10, -18, 20, 8);
        ctx.fillStyle = drawings.has('ship') ? '#ffb13b' : '#d8ff40';
        ctx.beginPath();
        ctx.arc(0, 4, 10, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#10131f';
        ctx.beginPath();
        ctx.arc(0, 4, 5, 0, 7);
        ctx.fill();
        ctx.restore();
    }
    /** Today's surprise on the title: a little badge with its picture. */
    function drawDayBadge() {
        if (!day)
            return;
        // top right, clear of Inky's crown and the title's words
        const x = W - 190, y = 128, r = 44 + Math.sin(time * 3) * 3;
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = 'rgba(10,14,30,0.75)';
        ctx.strokeStyle = '#ffd54a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 7);
        ctx.fill();
        ctx.stroke();
        if (day === 'golden') {
            ctx.fillStyle = '#ffd54a';
            ctx.beginPath();
            ctx.arc(0, 0, 24, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#fff6c8';
            ctx.beginPath();
            ctx.arc(-7, -7, 7, 0, 7);
            ctx.fill();
        }
        else if (day === 'rainbow') {
            ['#ff5a5a', '#ffb13b', '#ffe14a', '#5ad16a', '#4ab4ff'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 14, 30 - i * 6, Math.PI, 0); ctx.stroke(); });
        }
        else if (day === 'hat') {
            ctx.save();
            ctx.scale(0.4, 0.4);
            drawPartyHat(0, 50);
            ctx.restore();
        }
        else if (day === 'disco') {
            for (let i = 0; i < 6; i++) {
                ctx.fillStyle = `hsl(${(time * 120 + i * 60) % 360},100%,65%)`;
                ctx.beginPath();
                ctx.arc(Math.cos(i) * 20, Math.sin(i) * 20, 8, 0, 7);
                ctx.fill();
            }
        }
        else {
            ctx.fillStyle = '#fff6c8';
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? 10 : 24;
                ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
    /** The voices panel: three big pictures; a tap records that one. While recording, a red ring grows with the noise. */
    function drawVoicePanel() {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, H);
        for (const b of VOICE_BTNS) {
            const live = recording?.id === b.id, has = b.id === 'roar' ? !!myRoar : clips.has(b.id);
            const r = 118 + (live ? recording.r.level() * 120 : 0);
            ctx.save();
            ctx.translate(b.x, b.y);
            if (live) {
                ctx.fillStyle = 'rgba(255,60,90,0.35)';
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, 7);
                ctx.fill();
            }
            ctx.fillStyle = live ? '#ff3c5a' : has ? '#7dffa8' : '#d8ff40';
            ctx.beginPath();
            ctx.arc(0, 0, 110, 0, 7);
            ctx.fill();
            // Inky's face alone (his crown is drawn where it sits on the big Inky, so leave it off here)
            if (b.id === 'roar') {
                const cy = crownY;
                crownY = -999;
                ctx.save();
                ctx.scale(0.42, 0.42);
                drawInkyBody(0, 90);
                ctx.restore();
                crownY = cy;
            }
            else if (b.id === 'splash') {
                ctx.fillStyle = '#4ab4ff';
                for (let i = -2; i <= 2; i++) {
                    ctx.beginPath();
                    ctx.moveTo(i * 22 - 12, 50);
                    ctx.quadraticCurveTo(i * 26, -30 - (2 - Math.abs(i)) * 25, i * 22 + 12, 50);
                    ctx.fill();
                }
                for (let i = 0; i < 6; i++) {
                    ctx.beginPath();
                    ctx.arc(Math.cos(i) * 60, -40 + Math.sin(i * 2) * 20, 9, 0, 7);
                    ctx.fill();
                }
            }
            else {
                ctx.save();
                ctx.scale(0.9, 0.9);
                drawCrown(0, 10);
                ctx.restore();
            }
            if (live) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 10;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.arc(0, 0, 128, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, 1 - recording.t / 2.5));
                ctx.stroke();
            }
            ctx.restore();
        }
    }
    /** Inky's roar: eight bubbles under the count that fill with every splash, bonk, ink and treasure. */
    function drawPower() {
        const on = phase === 'ships' || phase === 'between' || phase === 'sea' || phase.startsWith('crab') || phase.startsWith('shark');
        if (!on || (power === 0 && superT <= 0))
            return;
        const full = power >= POWER_FULL, y = 86;
        ctx.save();
        for (let i = 0; i < POWER_FULL; i++) {
            const x = 44 + i * 40, lit = i < power;
            const r = 14 + (full ? Math.sin(time * 8 + i * 0.6) * 3 : 0);
            ctx.fillStyle = lit ? (full ? '#ffd54a' : '#ff9f3a') : 'rgba(255,255,255,0.14)';
            if (full) {
                ctx.shadowColor = '#ffd54a';
                ctx.shadowBlur = glow(18);
            }
            ctx.beginPath();
            ctx.arc(x, y, r, 0, 7);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        if (full) {
            // a little roaring mouth at the end of the row: tap Inky!
            const x = 44 + POWER_FULL * 40 + 10;
            ctx.fillStyle = '#3a0712';
            ctx.beginPath();
            ctx.ellipse(x, y, 20, 14 + Math.sin(time * 10) * 4, 0, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#f4f1e8';
            for (const dx of [-10, 0, 10]) {
                ctx.beginPath();
                ctx.moveTo(x + dx - 4, y - 12);
                ctx.lineTo(x + dx + 4, y - 12);
                ctx.lineTo(x + dx, y - 4);
                ctx.fill();
            }
        }
        ctx.restore();
    }
    /** Treasure Bay's clock: a gold ring round a chest that runs out. */
    function drawBayClock() {
        const x = W / 2, y = 64, left = clamp(bayT / BAY_TIME, 0, 1);
        ctx.save();
        ctx.fillStyle = 'rgba(6,10,24,0.7)';
        ctx.beginPath();
        ctx.arc(x, y, 46, 0, 7);
        ctx.fill();
        ctx.strokeStyle = left < 0.2 ? '#ff7a5a' : '#ffd54a';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        if (left > 0) {
            ctx.beginPath();
            ctx.arc(x, y, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
            ctx.stroke();
        }
        drawChestIcon(ctx, x, y + 6, 20);
        ctx.restore();
    }
    /** The starfish won at the crown: they pop in one by one (only those won: nothing is shown missing). */
    function drawStarfish() {
        for (let i = 0; i < starfishWon; i++) {
            const k = clamp((starfishT - 1.2 - i * 0.45) / 0.35, 0, 1);
            if (k <= 0)
                continue;
            // left of Inky, over the sea, clear of his crown and of the end screen's big button
            const x = 330 + (i - (starfishWon - 1) / 2) * 140 * (phase === 'done' ? 0.75 : 1), y = 380 - (i % 2) * 40;
            const sc = (k < 1 ? easeOut(k) * 1.25 : 1) * (phase === 'done' ? 0.75 : 1);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(sc, sc);
            ctx.rotate(Math.sin(time * 2 + i) * 0.12);
            ctx.fillStyle = '#ff8a3d';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 5;
            ctx.shadowColor = '#ffb35a';
            ctx.shadowBlur = glow(24);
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
            ctx.arc(-9, -4, 4.5, 0, 7);
            ctx.arc(9, -4, 4.5, 0, 7);
            ctx.fill();
            ctx.strokeStyle = '#222';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 4, 8, 0.2, Math.PI - 0.2);
            ctx.stroke();
            ctx.restore();
        }
    }
    /**
     * The voyage's map: three seas and the crown at the end, on a sea chart. Inky swims along the dotted path from the
     * sea he has been to the next; the seas already sailed carry a gold star.
     */
    function drawMap() {
        ctx.save();
        ctx.fillStyle = 'rgba(3,8,20,0.6)';
        ctx.fillRect(0, 0, W, H);
        // the chart
        ctx.fillStyle = '#123a5e';
        ctx.strokeStyle = '#d9c38a';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.roundRect(120, 150, W - 240, H - 260, 40);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(160,210,255,0.25)';
        ctx.lineWidth = 3;
        for (let r = 0; r < 6; r++) {
            ctx.beginPath();
            for (let x = 160; x <= W - 160; x += 10) {
                const y = 220 + r * 95 + Math.sin(x * 0.02 + time + r) * 6;
                if (x === 160)
                    ctx.moveTo(x, y);
                else
                    ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        // the path
        ctx.setLineDash([16, 18]);
        ctx.strokeStyle = 'rgba(255,240,200,0.8)';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        MAP_STOPS.forEach((s, i) => { if (i === 0)
            ctx.moveTo(s.x, s.y);
        else {
            const a = MAP_STOPS[i - 1];
            ctx.quadraticCurveTo((a.x + s.x) / 2, Math.min(a.y, s.y) - 120, s.x, s.y);
        } });
        ctx.stroke();
        ctx.setLineDash([]);
        // the seas: an island each, with what lives there
        MAP_STOPS.forEach((s, i) => {
            ctx.save();
            ctx.translate(s.x, s.y);
            const here = i === stop;
            ctx.fillStyle = i === 3 ? '#e7c46a' : '#2a6f4a';
            ctx.beginPath();
            ctx.ellipse(0, 30, here ? 120 : 100, here ? 44 : 36, 0, 0, 7);
            ctx.fill();
            if (i === 0) {
                // the deep dark sea: a little ship and the crab's claw
                ctx.fillStyle = '#8a5a2b';
                ctx.beginPath();
                ctx.moveTo(-60, -10);
                ctx.lineTo(-10, -10);
                ctx.lineTo(-20, 8);
                ctx.lineTo(-52, 8);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.moveTo(-36, -60);
                ctx.lineTo(-36, -12);
                ctx.lineTo(-12, -12);
                ctx.fill();
                ctx.fillStyle = '#ff5a4a';
                ctx.beginPath();
                ctx.arc(40, -10, 26, 0, 7);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(66, -40, 14, 0.6, 5.6);
                ctx.lineTo(66, -40);
                ctx.fill();
            }
            else if (i === 1) {
                // the stormy sea: a cloud, lightning and the shark's fin
                ctx.fillStyle = '#7d84a8';
                ctx.beginPath();
                ctx.arc(-34, -66, 24, 0, 7);
                ctx.arc(-4, -76, 30, 0, 7);
                ctx.arc(28, -64, 22, 0, 7);
                ctx.fill();
                ctx.fillStyle = '#ffe14a';
                ctx.beginPath();
                ctx.moveTo(0, -52);
                ctx.lineTo(-16, -20);
                ctx.lineTo(-2, -20);
                ctx.lineTo(-12, 6);
                ctx.lineTo(14, -28);
                ctx.lineTo(0, -28);
                ctx.lineTo(10, -52);
                ctx.fill();
                ctx.fillStyle = '#9fb3c8';
                ctx.beginPath();
                ctx.moveTo(30, 20);
                ctx.quadraticCurveTo(46, -20, 70, -26);
                ctx.quadraticCurveTo(62, 0, 74, 20);
                ctx.fill();
            }
            else if (i === 2) {
                // Treasure Bay: a heap of chests
                drawChestIcon(ctx, -30, 0, 28);
                drawChestIcon(ctx, 30, 4, 24);
                drawChestIcon(ctx, 0, -34, 26);
            }
            else {
                // the end of the voyage: the crown
                drawCrown(0, -40);
            }
            // a sea already sailed: a gold star
            if (i < stop) {
                ctx.fillStyle = '#ffd54a';
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 4;
                ctx.beginPath();
                for (let j = 0; j < 10; j++) {
                    const a = (j * Math.PI) / 5 - Math.PI / 2, rr = j % 2 ? 14 : 32;
                    ctx.lineTo(70 + Math.cos(a) * rr, -70 + Math.sin(a) * rr);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        });
        // Inky swims from the last sea to the next, then bobs there
        const k = easeInOut(mapT / 2.4), a = MAP_STOPS[mapFrom], b = MAP_STOPS[stop];
        const mx = lerp(a.x, b.x, k), my = lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 120 - 70 + Math.sin(time * 3) * 6;
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(0.36, 0.36);
        ctx.fillStyle = '#0a0a12';
        ctx.strokeStyle = 'rgba(140,130,255,0.8)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(-170, 40);
        ctx.bezierCurveTo(-200, -120, -95, -260, 0, -260);
        ctx.bezierCurveTo(95, -260, 200, -120, 170, 40);
        ctx.quadraticCurveTo(0, 130, -170, 40);
        ctx.fill();
        ctx.stroke();
        for (let j = 0; j < 6; j++) {
            ctx.beginPath();
            ctx.moveTo(-120 + j * 48, 60);
            ctx.quadraticCurveTo(-140 + j * 48 + Math.sin(time * 6 + j) * 20, 160, -110 + j * 48, 220);
            ctx.lineWidth = 26;
            ctx.strokeStyle = '#0a0a12';
            ctx.stroke();
        }
        const eye = EYES[book.eyes] || EYES.green;
        ctx.fillStyle = eye.stops[1];
        ctx.shadowColor = eye.glow;
        ctx.shadowBlur = glow(30);
        ctx.beginPath();
        ctx.ellipse(-62, -30, 38, 28, 0, 0, 7);
        ctx.ellipse(62, -30, 38, 28, 0, 0, 7);
        ctx.fill();
        ctx.restore();
        ctx.restore();
        // the big button: go now
        if (mapT > 1)
            drawButton('play');
    }
    /** "SPLASH!", "SPLAT!": comic words that pop up, wobble and float away (a picture even to a non-reader). */
    function drawWords() {
        for (const w of words) {
            const k = w.t / 1.1, pop = Math.min(1, w.t / 0.15);
            const sc = (0.4 + 0.6 * pop + Math.sin(Math.min(1, w.t / 0.25) * Math.PI) * 0.25) * (1 + k * 0.1);
            ctx.save();
            ctx.translate(w.x, w.y - k * 50);
            ctx.rotate(Math.sin(w.t * 9) * 0.06);
            ctx.scale(sc, sc);
            ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
            ctx.font = `900 ${w.size}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const text = w.n > 1 ? `${w.text} ×${w.n}` : w.text;
            ctx.lineJoin = 'round';
            ctx.lineWidth = w.size * 0.16;
            ctx.strokeStyle = '#0b1838';
            ctx.strokeText(text, 0, 0);
            ctx.fillStyle = w.color;
            ctx.fillText(text, 0, 0);
            ctx.restore();
        }
    }
    /** The microphone on the title: tap it, and roar. */
    function drawMic() {
        const has = !!myRoar;
        ctx.save();
        ctx.translate(MIC.x, MIC.y);
        ctx.fillStyle = has ? '#ff7a9a' : '#d8ff40';
        ctx.beginPath();
        ctx.arc(0, 0, 40, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#10131f';
        ctx.beginPath();
        ctx.roundRect(-10, -26, 20, 32, 10);
        ctx.fill();
        ctx.strokeStyle = '#10131f';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, -6, 17, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 11);
        ctx.lineTo(0, 22);
        ctx.moveTo(-9, 22);
        ctx.lineTo(9, 22);
        ctx.stroke();
        ctx.restore();
    }
    /** While a roar is being recorded: a big red microphone, a ring that grows with the noise, and the seconds left. */
    function drawRecording() {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, H);
        const cx = W / 2, cy = H / 2, live = rec === 'recording';
        const r = 110 + (live ? recLevel * 160 : 0) + (rec === 'ask' ? Math.sin(time * 6) * 8 : 0);
        ctx.fillStyle = live ? 'rgba(255,60,90,0.35)' : 'rgba(216,255,64,0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, 7);
        ctx.fill();
        ctx.fillStyle = live ? '#ff3c5a' : rec === 'done' ? '#7dffa8' : '#d8ff40';
        ctx.beginPath();
        ctx.arc(cx, cy, 100, 0, 7);
        ctx.fill();
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(2.4, 2.4);
        ctx.fillStyle = '#10131f';
        ctx.beginPath();
        ctx.roundRect(-10, -26, 20, 32, 10);
        ctx.fill();
        ctx.strokeStyle = '#10131f';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, -6, 17, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 11);
        ctx.lineTo(0, 22);
        ctx.moveTo(-9, 22);
        ctx.lineTo(9, 22);
        ctx.stroke();
        ctx.restore();
        if (live) {
            // the time left, as a ring running out
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx, cy, 124, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, 1 - recT / 2.5));
            ctx.stroke();
        }
    }
    /**
     * Taps that need the tap itself (the camera, the microphone) or that are only for fun outside the rules (the baby
     * kraken): handled here, inside the tap, and kept out of the game's input, so a replay never sees them.
     */
    function uiTap(x, y) {
        if (svc.headless || svc.replay)
            return false;
        const p = { x, y };
        if (recording)
            return true;
        if (voicePanel) {
            const b = VOICE_BTNS.find((v) => dist(p, v) < 120);
            if (!b) {
                voicePanel = false;
                return true;
            }
            audio.wake();
            if (b.id === 'roar') {
                voicePanel = false;
                startRecording();
                return true;
            }
            const gr = audio.graph();
            if (!gr)
                return true;
            svc.voice.cancel();
            const r = startClip(gr.ctx, 'kraken', b.id, 2500);
            recording = { id: b.id, r, t: 0 };
            void r.done.then((buf) => {
                if (buf) {
                    clips.set(b.id, buf);
                    say('voiceDone', true);
                    setTimeout(() => playClip(b.id, 1), 900);
                }
                recording = null;
            });
            return true;
        }
        const menu = phase === 'title' || (phase === 'done' && phaseT > 1.5);
        if (phase === 'title' && micOn() && dist(p, MIC) < 60) {
            audio.wake();
            voicePanel = true;
            say('voicePick', true);
            return true;
        }
        if (menu && dist(p, CAM) < 60) {
            audio.wake();
            say('camAsk', true);
            void pickDrawing('kraken', 'ship').then((c) => {
                if (!c)
                    return;
                void loadDrawings('kraken').then((m) => { drawings = m; say('camDone', true); });
            });
            return true;
        }
        // the baby kraken giggles when tapped (outside the fight phases, so it never steals a tap meant for the game)
        if (babyStage() > 0 && dist(toWorld(p), BABY) < 80 && (menu || phase === 'sea')) {
            babyGiggle = 1;
            audio.tone(880, 0.12, 'sine', 0.2, 1.6);
            audio.tone(1175, 0.14, 'sine', 0.18, 1.4, 0.1);
            return true;
        }
        return false;
    }
    /** A certificate to print: Inky's crown after a win, else the sticker sheet once there are stickers. */
    function certificate() {
        if (svc.headless)
            return null;
        if ((phase === 'done' || phase === 'crown') && crownsHere > 0) {
            return {
                label: "Print Inky's crown certificate",
                draw(c, w, h) {
                    certificateFrame(c, w, h, bay ? 'King of ALL the Seas' : mode === 'storm' ? 'King of the Stormy Sea' : 'King of the Deep, Dark Sea');
                    const inky = pics.inky, crown = pics.crown;
                    const pic = (im, x, y, r) => {
                        if (!im || !im.complete || !im.naturalWidth)
                            return;
                        c.save();
                        c.beginPath();
                        c.arc(x, y, r, 0, 7);
                        c.clip();
                        const s = r * 2.25;
                        c.drawImage(im, x - s / 2, y - s / 2, s, s);
                        c.restore();
                    };
                    pic(inky, w / 2, 560, 230);
                    pic(crown, w / 2 - 430, 560, 140);
                    if (pics.shark && book.have.includes('shark'))
                        pic(pics.shark, w / 2 + 430, 560, 140);
                    else
                        pic(pics.treasure, w / 2 + 430, 560, 140);
                    certificateLine(c, 'Inky the Kraken won the crown!', w / 2, 880, 64);
                    certificateLine(c, `${book.wins} crown${book.wins === 1 ? '' : 's'} won   ·   ${starfishWon} starfish today   ·   ${book.found} treasure found`, w / 2, 980, 42, '#6a4a10');
                    certificateLine(c, new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), w / 2, 1080, 36, '#8a6a30');
                },
            };
        }
        if (phase === 'title' && book.have.length) {
            return {
                label: 'Print the sticker sheet',
                draw(c, w, h) {
                    c.fillStyle = '#ffffff';
                    c.fillRect(0, 0, w, h);
                    certificateLine(c, "Inky's stickers", w / 2, 90, 64);
                    const have = book.have, cols = 5, r = 150, gx = (w - 160) / cols, rows = Math.ceil(have.length / cols), gy = Math.min(330, (h - 220) / Math.max(1, rows));
                    have.forEach((id, i) => {
                        const x = 80 + gx * (i % cols) + gx / 2, y = 220 + gy * Math.floor(i / cols) + gy / 2 - 20;
                        const im = pics[id];
                        c.save();
                        c.beginPath();
                        c.arc(x, y, r, 0, 7);
                        c.clip();
                        if (im && im.complete && im.naturalWidth) {
                            const s = r * 2.25;
                            c.drawImage(im, x - s / 2, y - s / 2, s, s);
                        }
                        else {
                            c.fillStyle = '#ffd54a';
                            c.fill();
                        }
                        c.restore();
                        // a dashed line to cut along
                        c.setLineDash([12, 10]);
                        c.strokeStyle = '#999';
                        c.lineWidth = 3;
                        c.beginPath();
                        c.arc(x, y, r + 10, 0, 7);
                        c.stroke();
                        c.setLineDash([]);
                    });
                },
            };
        }
        return null;
    }
    const inst = {
        uiTap, certificate,
        step(inp) {
            for (const p of inp.taps)
                tap(p);
            // drags: a fling throws the sailor the finger has hold of; with the finger up, nothing is held any more
            for (const f of inp.flings || [])
                fling(f);
            pointer = inp.point ? toWorld(inp.point) : null;
            if (!pointer && grabbed) {
                // let go without a swish: a tap on the held sailor throws him where it was, as a tap always did
                if (grabbedTap && grabbed.mode === 'aim' && grabbed.sailor)
                    throwAt(grabbed, grabbedTap);
                grabbed = null;
                grabbedTap = null;
            }
            decorate(STEP_DT);
            // a hit-stop holds the world still for a few frames; slow motion runs it at a third of the speed
            if (freeze > 0) {
                freeze -= STEP_DT;
                return;
            }
            step(slow > 0 ? STEP_DT * 0.35 : STEP_DT);
            slow = Math.max(0, slow - STEP_DT);
            keepMusic();
        },
        draw(c, clock) {
            ctx = c;
            // the camera and the springs run on wall time: they only decorate
            const dt = lastClock >= 0 ? clamp(clock - lastClock, 0, 0.05) : STEP_DT;
            camera.update(dt);
            const ds = dt * camera.timeScale;
            if (wantSquash)
                body.hit(wantSquash);
            if (wantStretch)
                body.stretch(wantStretch);
            wantSquash = 0;
            wantStretch = 0;
            body.step(ds);
            for (const f of armFx) {
                f.x.step(ds);
                f.y.step(ds);
            }
            // frame time: past 24 ms for a while on average, drop the glows
            if (lastClock >= 0)
                frameMs = frameMs * 0.95 + Math.min(100, (clock - lastClock) * 1000) * 0.05;
            lastClock = clock;
            if (!lowFx && frameMs > 24 && time > 4)
                lowFx = true;
            draw();
        },
        summary: () => ({
            sea: mode, reached: phase, wave: wave + 1, sailorsThrown: thrown, crabInked: crab?.inked ?? 0, crabLastStand: crab?.lastDone ?? false,
            sharkDizzy: shark?.dizzy ?? 0, crowned: Boolean(crowned),
            taps: tapCount, narratorHints: hints, longestWaitSeconds: Math.round(longestWait),
            voyageStop: voyage ? stop : -1, bay, flings, superThrows, superRoars, doubleSplashes: doubles, goldenSailors: golden,
            treasure: `${chestsCaught}/${chestsDropped}`, starfish: starfishWon,
        }),
        status() {
            return crowned ? { phase: 'won', time: time - startedAt, lines: ['Inky won the crown!'] } : { phase: 'play' };
        },
        // for tests and the browser console: where the ships, eyes and claws really are
        peek: () => ({
            tap, phase, thrown, wave,
            crab: crab && { state: crab.state, inked: crab.inked, x: crab.x, y: crab.y },
            ships: ships.filter((sh) => !sh.gone).map((sh) => ({ x: sh.x, size: sh.size, n: sh.sailors.length, fleeing: sh.fleeing, delay: sh.delay })),
            eyes: () => crab && eyesPos(), claw: (i) => crab && clawPos(i), surf: SURF,
            chests: chests.map((c) => ({ x: c.x, y: c.y, state: c.state })), pile, stickers: [...book.have],
            kinds: ships.filter((sh) => !sh.gone).map((sh) => sh.kind), wins: book.wins, whale: whale && { x: whale.x, y: whale.y, spout: whale.spout },
            aiming: tents.some((t) => t.mode === 'aim'), bonks, crabGuard: crab?.guard ?? 0,
            gull: gull && { x: gull.x, y: gull.y, state: gull.state }, inkyAt: { x: HOME.x, y: inkyY() - 90 },
            // the fourth round: the crab's last stand, the stormy sea and its shark
            mode, unlocked: unlocked(), stormBtn: { ...STORM_BTN }, seaBtn: { ...SEA_BTN },
            last: crab && { taps: crab.lastTaps, done: crab.lastDone, need: LAST_NEED }, surge: Boolean(surge),
            shark: shark && { state: shark.state, x: shark.x, y: shark.y, dizzy: shark.dizzy, need: SHARK_NEED, charges: shark.charges, bonks: shark.bonks, bumps: shark.bumps, splats: shark.splats },
            nose: () => shark && sharkNose(), sharkEye: () => shark && sharkEye(),
            // the fifth round: the roar, style, the treasure that lasts, the voyage
            power, powerFull: POWER_FULL, superRoars, superThrows, doubles, golden, starfish: starfishWon, gold: book.gold,
            owned: [...book.owned], eyeGlow: book.eyes, deco: [...book.deco], shopOpen, shopBtn: { ...SHOP_BTN },
            voyage, stop, bay, bayLeft: bayT, mapT, held: (() => { const t = tents.find((x) => x.mode === 'aim' && x.sailor); return t ? { ...t.tip } : null; })(),
            grabbed: Boolean(grabbed), flings, chestsCaught, chestsDropped,
        }),
        dispose() { try {
            sea?.stop();
        }
        catch { /* already stopped */ } sea = null; stopRain(); svc.voice.cancel(); audio.music.stop(); },
    };
    // the dev server only: a handle for checking the game from the browser console (taps where things really are)
    if (import.meta.env?.DEV && typeof window !== 'undefined' && !svc.replay) {
        window.__inky = {
            peek: inst.peek, tap: (x, y) => inst.step({ held: new Set(), pressed: new Set(), taps: [{ x, y }] }),
            advance: (sec) => { for (let i = 0; i < sec * 60; i++)
                inst.step({ held: new Set(), pressed: new Set(), taps: [] }); },
        };
    }
    return inst;
}
