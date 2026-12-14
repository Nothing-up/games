/**
 * Rock Giant: the rules (27 November 2026). Designed by an eight-year-old in five answers: a rock giant, you ARE the
 * monster, in a town, it grabs and throws and turns invisible, and you win by beating the big boss.
 *
 * A side-on stomp through a Tudor town: smash houses, knock soldiers flying, throw rocks and carts, sneak past the
 * guns while invisible, break the town gate, then beat the Clockwork Colossus. Nobody is ever hurt for real: soldiers
 * who are knocked over get up and run away.
 *
 * Pure and deterministic (a seeded random number), so tests/rockgiant can play it with a script. Drawing and sound
 * live in view.ts, which reads `events` after each step.
 *
 * Added 27 November: grab a soldier and throw him (he skittles the others, lands and runs off home); each giant the
 * gem jar unlocks has a power (lava's stomp leaves fire that scares soldiers off, ice's stomp freezes the guns,
 * crystal stays invisible twice as long, gold pulls gems in), chosen before the play and switched with the skin key;
 * houses smashed close together make a combo; and the numbers the end's three stars are judged on.
 *
 * A smarter Colossus (28 November): after a swipe or a leap its clock-face chest swings open for a couple of seconds,
 * and any hit then does double damage; a leap's landing spot is chosen as it crouches (so the warning on the ground
 * is true); and at a quarter of its strength it winds itself up: faster, with more shots, and the chest stays open
 * a little longer to keep it fair.
 *
 * His powers, needed (28 November, second pass): walking right and punching used to win, so grab, throw and
 * invisible were never needed. Now the town has a shield wall of pikemen whose shields stop punches (a thrown thing, a
 * ground-pound or a hit from behind scatters them), lookouts up on the tall houses and church towers that a punch
 * cannot reach (throw something at them, grab one off a roof, or knock the house down), an alarm bell in the market
 * square that rings if he is SEEN near it (more soldiers come and the gate is barred harder; sneak past invisible and
 * it stays quiet), and an iron-bound gate that thrown carts and the hay wagon break far faster than fists. The
 * Colossus wears armour plates: punches only clang off them, unless its clock face is open or the plates have been
 * knocked off by thrown things, which always count.
 *
 * Set pieces along the street (same pass), all things a Tudor town or a castle would have: a windmill whose sails a
 * punch sets spinning (they fling the soldiers round it), a stone bridge over a stream (smash it and the soldiers on
 * it drop in the water and swim off), the market square with a fountain (gems in the wishing water) and the bell
 * tower (topple it and it falls across the square), and a hay wagon by the gate; in the castle, the drawbridge (grab
 * its chains and pull it down) and a catapult on the walls (grab it to turn it round on the castle).
 *
 * Between the stages he may spend the play's gems on one upgrade (UPGRADES), and a play can be a challenge run
 * (RUNS); both come in through the play's options, so a recorded play replays exactly.
 */
import { assistScale } from '../engine/assist.js';
import { DRAGON, hitDragon, isDown, newDragon, punchDragon, tryPull, updateDragon } from './dragon.js';
import { GIANT_NAME } from './name.js';
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND = 610;
export const ARENA_L = 4300;
export const ARENA_R = ARENA_L + VIEW_W;
export const LEVEL_W = ARENA_R;
export const GIANT_W = 100;
export const GIANT_H = 180;
export const BOSS_W = 190;
export const BOSS_H = 290;
export const DT = 1 / 60;
const GRAV = 1500;
export const NO_KEYS = { left: false, right: false, jump: false, punch: false, grab: false, hide: false, skin: false };
/** Each punch: how far it reaches, how hard it hits a building and the Colossus, how long it takes, and when it lands. */
export const MOVES = {
    jab: { reach: 140, building: 1, boss: 3, dur: 0.34, at: 0.13 },
    cross: { reach: 150, building: 1, boss: 3, dur: 0.34, at: 0.13 },
    slam: { reach: 170, building: 2, boss: 5, dur: 0.48, at: 0.2 },
    charge: { reach: 210, building: 3, boss: 9, dur: 0.45, at: 0.18 },
};
/** Press again within this many seconds of a punch landing to chain the next. */
export const CHAIN_GAP = 0.55;
/** Hold punch this long, then let go, for a charged punch. */
export const CHARGE_TIME = 0.6;
/** The drawbridge: pulls on its chains so far (three bring it down). */
export const PULLS = 3;
export const UPGRADES = [
    { id: 'stomp', name: 'Big Stomp', say: 'Stomps and ground-pounds reach much further', cost: 6 },
    { id: 'sneak', name: 'Long Sneak', say: 'Stay invisible nearly twice as long', cost: 6 },
    { id: 'throw', name: 'Mighty Throw', say: 'Thrown things hit half as hard again', cost: 10 },
    { id: 'strength', name: 'Rock Heart', say: 'More strength: 140 instead of 100', cost: 10 },
];
export const RUNS = [
    { id: 'normal', name: 'Normal', say: 'The whole game, your way' },
    { id: 'throws', name: 'Throws only', say: 'Punches break nothing: throw everything!' },
    { id: 'unseen', name: 'Never seen', say: 'Sneak past the bell: never ring the alarm' },
    { id: 'speed', name: 'Speed run', say: 'Win the whole game in under 6:00' },
];
/** The speed run's target for the whole game, in seconds. */
export const SPEED_PAR = 360;
// ---- small helpers -----------------------------------------------------------------------------------------------
function rand(g) {
    // mulberry32
    g.seed = (g.seed + 0x6d2b79f5) | 0;
    let t = g.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sign = (v) => (v < 0 ? -1 : 1);
const emit = (g, type, x, y, big) => { g.events.push({ type, x, y, big }); };
function banner(g, text, t = 3) { g.banner = { text, t }; }
/** A new thing, taught once a play with a banner (and an event the view and the coach can see). */
function teach(g, id, text, x) {
    if (g.taught.includes(id))
        return;
    g.taught.push(id);
    banner(g, text, 3.6);
    emit(g, 'teach', x, 0);
}
export const SIZES = {
    // smaller than the giant (180 tall), so he towers over the town; only the church towers reach past his head
    house: { w: 130, h: 110, hp: 3 },
    tall: { w: 105, h: 165, hp: 5 },
    tower: { w: 88, h: 235, hp: 6 },
    market: { w: 165, h: 80, hp: 2 },
    // the castle on the hill: stone walls and square keeps
    wall: { w: 160, h: 150, hp: 4 },
    keep: { w: 115, h: 210, hp: 6 },
};
export const GATE_X = ARENA_L - 200;
const THING_R = { rock: 26, barrel: 20, cart: 28, cannon: 24, soldier: 22, hay: 34 };
/** How hard each thing hits the Colossus. */
const THING_DMG = { rock: 12, barrel: 8, cart: 10, cannon: 16, soldier: 6, hay: 14 };
/** How hard each thing hits the town's iron-bound gate: far harder than a fist (a punch does half its usual). */
export const THING_GATE = { rock: 3, barrel: 3, cart: 6, cannon: 6, soldier: 2, hay: 9 };
/** The town gate's strength, and how much stronger the alarm bars it. */
export const GATE_HP = 18, GATE_ALARM = 6;
/** A fist on the town gate does this much of its usual. */
const GATE_PUNCH = 0.5;
/** The alarm bell: seen within this far of it for this long, and it rings. */
export const BELL_RANGE = 420, BELL_TIME = 0.7;
/** Punches a shield stops before the wall's arms tire and it breaks up. */
export const SHIELD_TIRES = 12;
/** The stomp's reach and the ground-pound's (the Big Stomp upgrade reaches further). */
const stompR = (g) => (g.upgrade === 'stomp' ? 270 : 170);
const poundR = (g) => (g.upgrade === 'stomp' ? 400 : 280);
const throwK = (g) => (g.upgrade === 'throw' ? 1.5 : 1);
/** Where the set pieces stand in the town (their middles), kept clear of houses. */
export const TOWN_PIECES = { windmill: 1080, bridge: 1900, fountain: 2600, bell: 2790, hay: 3560 };
/** The street the set pieces need clear of houses: [left, right]. */
const CLEAR = [[990, 1180], [1780, 2020], [2520, 2860], [3500, 3640]];
export const SKIN_IDS = ['stone', 'lava', 'ice', 'crystal', 'gold'];
/** What each giant can do that stone cannot. */
export const POWERS = {
    stone: 'Tough as rock',
    lava: 'Stomp to leave fire: soldiers run from it',
    ice: 'Stomp to freeze the guns',
    crystal: 'Stays invisible twice as long',
    gold: 'Pulls gems in from far away',
};
/** Houses within this many seconds of each other make a combo. */
const COMBO_GAP = 2.5;
/** A thorough smasher wins in 2-3 minutes; a win under two and a half is the speed star. */
export const PAR_TIME = 150;
/** The end's three stars: three quarters of the houses smashed, a win under par, and little damage in the town. */
export function stars(g) {
    const won = g.phase === 'won';
    const smash = won && g.smashed >= Math.ceil(g.houses * 0.75);
    const speed = won && g.endT <= PAR_TIME;
    const sneak = won && g.townHurt <= 25;
    return { smash, speed, sneak, count: Number(smash) + Number(speed) + Number(sneak) };
}
function addThing(g, kind, x, y = GROUND - THING_R[kind], state = 'ground') {
    const t = { id: g.nextId++, kind, x, y, vx: 0, vy: 0, r: THING_R[kind], state, harmful: false, angle: 0, spin: 0, dead: false };
    g.things.push(t);
    return t;
}
function addFoe(g, kind, x, face = -1) {
    const f = { id: g.nextId++, kind, x, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 1 + rand(g) * 2, face, t: rand(g) * 5, dead: false, pokeT: 0, frozen: 0 };
    g.foes.push(f);
    return f;
}
function addGem(g, x, y) { g.gems.push({ id: g.nextId++, x, y, vy: -300 - rand(g) * 250, t: 0, dead: false }); }
export const upgradeOf = (id) => (UPGRADES.find((u) => u.id === id)?.id ?? null);
export const runOf = (id) => (RUNS.find((r) => r.id === id)?.id ?? 'normal');
function addPiece(g, kind, x, w, hp = 1, on = 0, y = 0) {
    const p = { id: g.nextId++, kind, x, w, hp, max: hp, hitT: 0, downT: -1, spin: 0, angle: 0, face: -1, cool: 3, on, y };
    g.pieces.push(p);
    return p;
}
function addBuilding(g, kind, x) {
    const s = SIZES[kind];
    const b = { id: g.nextId++, kind, x, w: s.w, h: s.h, hp: s.hp, max: s.hp, hitT: 0, downT: -1 };
    g.buildings.push(b);
    return b;
}
/** A lookout up on a building: he stands on its roof. */
function perch(g, b, x = b.x + b.w / 2) {
    const f = addFoe(g, 'musket', x);
    f.perch = b.id;
    f.y = GROUND - b.h;
    f.cool = 2 + rand(g) * 2;
    return f;
}
export function newGame(seed = 7, atBoss = false, opts = {}) {
    const skins = SKIN_IDS.filter((k) => k === 'stone' || (opts.skins || []).includes(k));
    const skin = skins.includes(opts.skin) ? opts.skin : 'stone';
    const upgrade = upgradeOf(opts.upgrade);
    const max = upgrade === 'strength' ? 140 : 100;
    const g = {
        t: 0, phase: 'town', seed, nextId: 1,
        giant: { x: 200, y: GROUND, vx: 0, vy: 0, face: 1, onGround: true, hp: max, max, energy: 100, invisible: false, holding: null, punchT: 0, punchHit: true, throwT: 0, hurtT: 0, walk: 0, move: 'jab', chain: 0, chainT: -9, chargeT: 0, pound: false },
        buildings: [], things: [], foes: [], shots: [], gems: [], waves: [], boss: null,
        cam: 0, spawnT: 8, rockT: 0, prev: { ...NO_KEYS }, events: [], smashed: 0, gemsEaten: 0, shake: 0, banner: null,
        reachedBoss: atBoss, endT: 0,
        skin, skins, fires: [], combo: { n: 0, t: -99, best: 0 }, townHurt: 0, houses: 0, assist: opts.assist ?? 0,
        level: opts.level === 'castle' ? 'castle' : 'town', dragon: null,
        pieces: [], alarms: 0, pulls: 0, run: runOf(opts.run), upgrade, taught: [],
        custom: Boolean(opts.custom), bossKind: opts.level === 'castle' || opts.custom?.boss === 'dragon' ? 'dragon' : 'colossus', day: opts.day ?? null,
    };
    if (opts.custom)
        buildCustom(g, opts.custom);
    else
        buildOwn(g);
    if (atBoss) {
        const gate = g.buildings[g.buildings.length - 1];
        gate.hp = 0;
        gate.downT = 99;
        g.foes = [];
        g.giant.x = ARENA_L + 220;
        g.cam = ARENA_L;
        startBoss(g);
    }
    else {
        const run = RUNS.find((r) => r.id === g.run);
        banner(g, run && run.id !== 'normal' ? `${run.name}! ${run.say}` : g.custom ? `${GIANT_NAME} in YOUR town! Smash the gate, then beat the ${g.bossKind === 'dragon' ? 'dragon' : 'Colossus'}!`
            : g.level === 'castle' ? `${GIANT_NAME}, smash the castle and pull down the drawbridge!` : `Go, ${GIANT_NAME}! Stomp through the town and smash the big gate!`, 4);
    }
    return g;
}
/** The game's own town (with its set pieces) or the castle on the hill. */
function buildOwn(g) {
    const town = g.level === 'town';
    // the town: a row of timber houses, tall houses, church towers and market stalls, then the gate
    const seq = !town
        // the village at the foot of the hill, then the castle's walls, towers and keeps
        ? ['house', 'market', 'house', 'tall', 'wall', 'tower', 'keep', 'wall', 'tower', 'wall', 'keep', 'tower', 'wall', 'keep', 'wall', 'tower', 'keep', 'wall']
        : ['house', 'tall', 'market', 'house', 'tower', 'house', 'tall', 'market', 'house', 'tall', 'tower', 'house', 'market', 'tall', 'house', 'tower', 'house', 'tall', 'market', 'house'];
    let x = 520;
    for (let i = 0; x < GATE_X - 260;) {
        const k = seq[i % seq.length];
        const s = SIZES[k];
        // the town keeps its set pieces' ground clear: the windmill, the stream, the square, the hay wagon
        const clash = town ? CLEAR.find(([a, b]) => x < b && x + s.w > a) : undefined;
        if (clash) {
            x = clash[1] + 20 + rand(g) * 30;
            continue;
        }
        if (town && x + s.w > GATE_X - 120)
            break;
        addBuilding(g, k, x);
        x += s.w + 30 + rand(g) * 50;
        i++;
    }
    if (town) {
        // the market square's church: its bell rings the alarm if the giant is seen near it
        const bell = addBuilding(g, 'tower', TOWN_PIECES.bell - SIZES.tower.w / 2);
        bell.bell = { seen: 0, rung: false };
        g.buildings.sort((a, b) => a.x - b.x);
        addPiece(g, 'windmill', TOWN_PIECES.windmill, 120);
        addPiece(g, 'bridge', TOWN_PIECES.bridge, 200, 3);
        addPiece(g, 'fountain', TOWN_PIECES.fountain, 100, 2);
    }
    g.houses = g.buildings.length;
    const gateHp = town ? GATE_HP : 8;
    const gt = { id: g.nextId++, kind: 'gate', x: GATE_X, w: 150, h: 270, hp: gateHp, max: gateHp, hitT: 0, downT: -1 };
    g.buildings.push(gt);
    if (town) {
        // the soldiers: two on the bridge, a shield wall in the street and another before the gate
        for (const p of [1050, 1880, 1940, 2450, 3000, 3420])
            addFoe(g, 'pike', p);
        for (const p of [1440, 2200, 3300, 3990])
            addFoe(g, 'musket', p);
        for (const p of [1700, 2950, 3700])
            addFoe(g, 'cannon', p);
        for (const wall of [1520, 3800])
            for (let i = 0; i < 3; i++) {
                const f = addFoe(g, 'pike', wall + i * 34);
                f.shield = true;
                f.turnT = 0;
            }
        // lookouts: on every church tower but the bell's, and on every other tall house; two up on the gate
        let tall = 0;
        for (const b of g.buildings) {
            if (b.kind === 'tower' && !b.bell)
                perch(g, b);
            else if (b.kind === 'tall' && tall++ % 2 === 1)
                perch(g, b);
        }
        perch(g, gt, gt.x + 2);
        perch(g, gt, gt.x + gt.w - 2);
        for (const p of [420, 950, 2100, 3150, 3700, 3950])
            addThing(g, 'rock', p);
        for (const p of [1300, 2700])
            addThing(g, 'barrel', p);
        for (const p of [2350, 3450, 3880])
            addThing(g, 'cart', p);
        addThing(g, 'hay', TOWN_PIECES.hay);
    }
    else {
        for (const p of [1050, 1800, 2450, 3000, 3550])
            addFoe(g, 'pike', p);
        for (const p of [1400, 2200, 3300, 3850])
            addFoe(g, 'musket', p);
        for (const p of [1700, 2900, 3700])
            addFoe(g, 'cannon', p);
        for (const p of [420, 950, 2050, 3150, 3950])
            addThing(g, 'rock', p);
        for (const p of [1300, 2700])
            addThing(g, 'barrel', p);
        for (const p of [2350, 3450])
            addThing(g, 'cart', p);
        // a catapult up on the first of the castle's walls: grab it to turn it round on the castle
        const wall = g.buildings.find((b) => b.kind === 'wall');
        if (wall)
            addPiece(g, 'catapult', wall.x + wall.w / 2, 90, 1, wall.id, wall.h);
    }
}
/** Gems a building drops when it falls (gem day: one more each). */
const gemsFrom = (g, b) => (b.kind === 'gate' ? 4 : b.kind === 'market' ? 1 : 2) + (g.day === 'gems' ? 1 : 0);
/**
 * A town from the level maker: his houses, towers, stalls and the bell where he put them, his soldiers, shield walls
 * and lookouts, his rocks, barrels and carts; then the town's iron-bound gate and the boss he picked. Nothing else.
 */
function buildCustom(g, lv) {
    const items = [...lv.items].sort((a, b) => a.x - b.x || a.k.localeCompare(b.k));
    let bell = false;
    for (const it of items) {
        if (it.k === 'house' || it.k === 'tall' || it.k === 'tower' || it.k === 'market')
            addBuilding(g, it.k, it.x);
        else if (it.k === 'bell' && !bell) {
            bell = true;
            addBuilding(g, 'tower', it.x).bell = { seen: 0, rung: false };
        }
    }
    g.buildings.sort((a, b) => a.x - b.x);
    g.houses = g.buildings.length;
    g.buildings.push({ id: g.nextId++, kind: 'gate', x: GATE_X, w: 150, h: 270, hp: GATE_HP, max: GATE_HP, hitT: 0, downT: -1 });
    for (const it of items) {
        if (it.k === 'pike' || it.k === 'musket' || it.k === 'cannon')
            addFoe(g, it.k, it.x);
        else if (it.k === 'wall')
            for (let i = 0; i < 3; i++) {
                const f = addFoe(g, 'pike', it.x + i * 34);
                f.shield = true;
                f.turnT = 0;
            }
        else if (it.k === 'lookout') {
            // up on the roof of the house or tower he put it on; with no roof there, a musketeer in the street
            const b = g.buildings.find((o) => o.kind !== 'gate' && it.x >= o.x - 10 && it.x <= o.x + o.w + 10);
            if (b)
                perch(g, b, Math.min(b.x + b.w - 10, Math.max(b.x + 10, it.x)));
            else
                addFoe(g, 'musket', it.x);
        }
        else if (it.k === 'rock' || it.k === 'barrel' || it.k === 'cart')
            addThing(g, it.k, it.x);
    }
}
export const gate = (g) => g.buildings[g.buildings.length - 1];
/** The Colossus's armour plates. */
export const BOSS_PLATES = 6;
/**
 * The swipe: how long the Colossus winds up before the arm comes down, and when the swing is over (seconds, before the
 * angry and frantic speed-ups). Only a dodged swipe opens the clock, so the wind-up is long enough to read and step
 * back from (28 November, third pass: 0.65 s to 0.75 s, telegraphed by a glowing arm and a red reach on the ground; 0.8 s let
 * the punch-masher bring the Colossus down to a third on seed 2, 0.75 s keeps it above 60% on seeds 1-6).
 */
export const SWIPE_WINDUP = 0.75, SWIPE_END = 1.45;
/** How far in front of the Colossus the swipe reaches (and how far behind its middle it still catches him). */
export const SWIPE_REACH = 215, SWIPE_BACK = 20;
/** The Colossus's strength. */
export const BOSS_HP = 220;
/** The level maker's picture of the end (decoration only): the picked boss standing in its arena, waiting. */
export function poseBoss(g) {
    if (g.bossKind === 'dragon') {
        g.dragon = { ...newDragon(ARENA_L + 640), x: ARENA_L + 820, y: DRAGON.skyY, action: 'fly' };
        return;
    }
    g.boss = {
        x: ARENA_L + 900, y: GROUND, vx: 0, vy: 0, face: -1, hp: BOSS_HP, max: BOSS_HP, action: 'rest', t: 0, dur: 9, shots: 0,
        lastSeen: ARENA_L, aimX: ARENA_L, hurtT: 0, stagger: 0, angry: false, struck: false, open: 0, frantic: false, leapX: ARENA_L, plates: BOSS_PLATES,
    };
}
function startBoss(g) {
    g.phase = 'boss';
    g.reachedBoss = true;
    g.giant.hp = g.giant.max; // the big fight starts at full strength
    g.giant.energy = 100;
    for (const f of g.foes)
        if (f.state === 'march') {
            f.state = 'flee';
            f.face = -1;
            f.vx = -170;
        }
    for (const s of g.shots)
        s.dead = true;
    if (g.bossKind === 'dragon') {
        g.dragon = newDragon(g.giant.x);
        addThing(g, 'rock', ARENA_L + 330);
        addThing(g, 'rock', ARENA_L + 640);
        g.rockT = 3;
        banner(g, 'THE DRAGON! Pull it out of the sky!', 3);
        emit(g, 'bossIntro', g.dragon.x, 0);
        return;
    }
    g.boss = {
        x: ARENA_R - 280, y: -520, vx: 0, vy: 0, face: -1, hp: BOSS_HP, max: BOSS_HP, action: 'enter', t: 0, dur: 0, shots: 0,
        lastSeen: g.giant.x, aimX: g.giant.x, hurtT: 0, stagger: 0, angry: false, struck: false, open: 0, frantic: false, leapX: g.giant.x, plates: BOSS_PLATES,
    };
    addThing(g, 'rock', ARENA_L + 330);
    addThing(g, 'rock', ARENA_L + 640);
    g.rockT = 3;
    banner(g, 'The Clockwork Colossus!', 3);
    emit(g, 'bossIntro', g.boss.x, 0);
}
// ---- the giant ---------------------------------------------------------------------------------------------------
function reveal(g) {
    if (g.giant.invisible) {
        g.giant.invisible = false;
        emit(g, 'unhide', g.giant.x, g.giant.y);
    }
}
export function hurt(g, dmg, x) {
    const gi = g.giant;
    if (gi.hurtT > 0 || (g.phase !== 'town' && g.phase !== 'boss'))
        return;
    dmg = Math.max(1, Math.round(dmg * assistScale(g.assist).hurt));
    gi.hp = Math.max(0, gi.hp - dmg);
    gi.hurtT = 0.6;
    if (g.phase === 'town')
        g.townHurt += dmg;
    g.shake = Math.max(g.shake, 4 + dmg * 0.6);
    emit(g, 'hurt', x, gi.y - GIANT_H / 2, dmg);
}
function knock(g, f, dir, punched = false) {
    if (f.kind === 'cannon') {
        f.dead = true;
        const t = addThing(g, 'cannon', f.x, GROUND - 40, 'flying');
        t.vx = dir * 600;
        t.vy = -320;
        t.spin = dir * 8;
        t.harmful = true;
        t.punched = punched;
    }
    else {
        // a lookout knocked off his roof tumbles down; a shield-wall pikeman drops his shield
        const high = f.perch !== undefined;
        f.perch = undefined;
        f.shield = false;
        f.swim = false;
        f.state = 'flying';
        f.frozen = 0;
        f.vx = dir * (high ? 220 + rand(g) * 120 : 430 + rand(g) * 220);
        f.vy = high ? -320 - rand(g) * 100 : -430 - rand(g) * 180;
    }
    emit(g, 'knock', f.x, f.y - 30);
}
/** The lookouts on a building that has been hit hard (by a thrown thing) or has fallen: down they come. */
function dropLookouts(g, b, dir) {
    for (const f of g.foes)
        if (!f.dead && f.perch === b.id)
            knock(g, f, dir);
}
/** The whole shield wall near a pikeman scatters (a thrown thing, a ground-pound, a hit from behind). */
function scatterWall(g, x, dir, reach = 150) {
    let n = 0;
    for (const f of g.foes)
        if (!f.dead && f.shield && f.state === 'march' && Math.abs(f.x - x) < reach) {
            knock(g, f, dir);
            n++;
        }
    if (n)
        emit(g, 'scatter', x, GROUND - 60, n);
}
function damageBuilding(g, b, d) {
    if (b.downT >= 0)
        return;
    b.hp -= d;
    b.hitT = 0.25;
    g.shake = Math.max(g.shake, 3);
    emit(g, 'crack', b.x + b.w / 2, GROUND - b.h / 2);
    if (b.hp <= 0) {
        b.hp = 0;
        b.downT = 0;
        g.smashed++;
        // a combo: houses falling close together
        if (b.kind !== 'gate') {
            g.combo.n = g.t - g.combo.t < COMBO_GAP ? g.combo.n + 1 : 1;
            g.combo.t = g.t;
            g.combo.best = Math.max(g.combo.best, g.combo.n);
            if (g.combo.n >= 2)
                emit(g, 'combo', b.x + b.w / 2, GROUND - b.h - 40, g.combo.n);
        }
        g.shake = Math.max(g.shake, b.kind === 'gate' ? 16 : 9);
        const away = sign(b.x + b.w / 2 - g.giant.x);
        b.fell = away;
        dropLookouts(g, b, away);
        emit(g, 'collapse', b.x + b.w / 2, GROUND - b.h / 2, b.w);
        if (b.kind === 'gate')
            emit(g, 'gateDown', b.x + b.w / 2, GROUND - b.h / 2, b.w);
        if (b.bell)
            emit(g, 'bellFall', b.x + b.w / 2, GROUND - b.h, b.bell.rung ? 1 : 0);
        // a tall house or tower topples across the street: the soldiers where it lands are knocked flying
        if (b.kind === 'tall' || b.kind === 'tower' || b.kind === 'keep') {
            const from = away > 0 ? b.x + b.w : b.x - b.h * 0.9, to = away > 0 ? b.x + b.w + b.h * 0.9 : b.x;
            let n = 0;
            for (const f of g.foes)
                if (!f.dead && f.state === 'march' && f.perch === undefined && f.kind !== 'cannon' && f.x > from && f.x < to) {
                    knock(g, f, away);
                    n++;
                }
            if (n)
                emit(g, 'timber', (from + to) / 2, GROUND - 80, n);
        }
        const gems = gemsFrom(g, b);
        for (let i = 0; i < gems; i++)
            addGem(g, b.x + b.w * (0.2 + 0.6 * rand(g)), GROUND - b.h * 0.6);
        // rubble to pick up and throw: big buildings leave more of it
        const chunks = b.kind === 'tall' || b.kind === 'tower' || b.kind === 'keep' || b.kind === 'wall' ? 2 : rand(g) < 0.5 ? 1 : 0;
        for (let i = 0; i < chunks; i++) {
            const t = addThing(g, 'rock', b.x + b.w * (0.3 + 0.4 * rand(g)), GROUND - b.h * (0.5 + 0.4 * rand(g)), 'flying');
            t.vx = (rand(g) - 0.5) * 320;
            t.vy = -200 - rand(g) * 200;
        }
        // dominoes: a tall house or tower topples away from the giant into its neighbour
        if (b.kind === 'tall' || b.kind === 'tower' || b.kind === 'keep') {
            const dir = sign(b.x + b.w / 2 - g.giant.x);
            const next = g.buildings.filter((o) => o.downT < 0 && o.kind !== 'gate' && (dir > 0 ? o.x > b.x + b.w && o.x - (b.x + b.w) < b.h * 0.6 : o.x + o.w < b.x && b.x - (o.x + o.w) < b.h * 0.6))
                .sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
            if (next) {
                emit(g, 'domino', next.x + next.w / 2, GROUND - next.h / 2, dir);
                damageBuilding(g, next, 2);
            }
        }
        if (b.kind === 'gate')
            banner(g, 'The gate is down! Keep going →', 3);
    }
}
export function damageBoss(g, d, how = 'thrown') {
    const b = g.boss;
    if (!b || b.action === 'enter' || b.action === 'fall')
        return;
    // armour: a punch only clangs off it, unless the clock is open or the plates are gone
    if (how === 'punch' && b.open <= 0 && b.plates > 0) {
        emit(g, 'armour', b.x + (g.giant.x < b.x ? -BOSS_W / 2 : BOSS_W / 2), b.y - BOSS_H * 0.45, b.plates);
        teach(g, 'armour', 'CLANG! Too tough to punch. THROW rocks to knock its armour off!', b.x);
        return;
    }
    const plated = b.plates > 0;
    if (how === 'thrown' && plated) {
        b.plates--;
        emit(g, 'plateOff', b.x, b.y - BOSS_H * 0.55, b.plates);
        if (b.plates === 0)
            banner(g, 'Its armour is off! Now your punches hurt it!', 2.6);
    }
    // a ground-pound only shakes it through the armour
    if (how === 'pound' && plated && b.open <= 0)
        d = Math.round(d / 2);
    // the open clock face: a thrown thing counts double (and a fist too, once the armour is off)
    if (b.open > 0 && (how === 'thrown' || !plated)) {
        d *= 2;
        emit(g, 'bullseye', b.x, b.y - BOSS_H * 0.62, d);
    }
    b.hp = Math.max(0, b.hp - d);
    b.hurtT = 0.2;
    b.stagger += d;
    g.shake = Math.max(g.shake, 4 + d * 0.4);
    emit(g, 'bossHit', b.x, b.y - BOSS_H * 0.5, d);
    if (b.hp <= 0) {
        b.action = 'fall';
        b.t = 0;
        b.vx = 0;
        for (const s of g.shots)
            s.dead = true;
        for (const w of g.waves)
            w.dead = true;
        g.shake = 25;
        emit(g, 'bossDown', b.x, b.y - BOSS_H / 2);
        banner(g, 'CRASH! The Colossus is falling apart!', 3);
        return;
    }
    if (!b.angry && b.hp <= b.max / 2) {
        b.angry = true;
        banner(g, 'Uh oh. It is getting ANGRY!', 2.5);
        emit(g, 'angry', b.x, b.y - BOSS_H);
    }
    if (!b.frantic && b.hp <= b.max / 4) {
        b.frantic = true;
        banner(g, 'It is winding itself up! Watch out!', 2.5);
        emit(g, 'frantic', b.x, b.y - BOSS_H);
    }
    if (b.stagger >= 45 && b.y >= GROUND - 1 && b.action !== 'stun') {
        b.stagger = 0;
        b.action = 'stun';
        b.t = 0;
        b.vx = 0;
        // a stunned Colossus rattles loose a couple of gems: the way back to strength in the fight
        for (let i = 0; i < 2; i++)
            addGem(g, b.x + (rand(g) - 0.5) * 120, b.y - BOSS_H * 0.6);
        emit(g, 'stun', b.x, b.y - BOSS_H);
    }
}
const throwsOnly = (g) => g.run === 'throws';
/** A punch (or a thrown thing) on the windmill's sails sets them spinning; spinning sails fling the soldiers by it. */
function spinMill(g, p, n) {
    const was = p.spin;
    p.spin = Math.min(10, p.spin + n);
    p.hitT = 0.2;
    emit(g, 'sails', p.x, GROUND - 200, p.spin);
    if (was < 2 && p.spin >= 2)
        teach(g, 'windmill', 'WHOOSH! The sails fling soldiers away!', p.x);
}
/** The stone bridge and the fountain: a few hits and they break. */
function damagePiece(g, p, d) {
    if (p.downT >= 0 || (p.kind !== 'bridge' && p.kind !== 'fountain'))
        return;
    p.hp -= d;
    p.hitT = 0.25;
    emit(g, 'crack', p.x, GROUND - 30);
    if (p.hp > 0)
        return;
    p.hp = 0;
    p.downT = 0;
    g.shake = Math.max(g.shake, 10);
    if (p.kind === 'bridge') {
        // everyone on the bridge drops into the stream and swims for the bank
        let n = 0;
        for (const f of g.foes)
            if (!f.dead && f.perch === undefined && Math.abs(f.x - p.x) < p.w / 2 && f.state !== 'flying') {
                fallIn(g, f, p);
                n++;
            }
        emit(g, 'bridgeDown', p.x, GROUND, n);
        banner(g, n ? 'SPLASH! Into the stream they go!' : 'The bridge is down!', 2.4);
        for (let i = 0; i < 2; i++) {
            const t = addThing(g, 'rock', p.x + (rand(g) - 0.5) * p.w, GROUND - 60, 'flying');
            t.vx = (rand(g) - 0.5) * 300;
            t.vy = -300;
        }
    }
    else {
        // the fountain: the wishing water was full of coins, and they are gems now; soldiers near it get soaked
        for (const f of g.foes)
            if (!f.dead && f.state === 'march' && f.perch === undefined && f.kind !== 'cannon' && Math.abs(f.x - p.x) < 170) {
                f.state = 'flee';
                f.face = sign(f.x - p.x);
                f.vx = f.face * 200;
                f.shield = false;
            }
        for (let i = 0; i < 3; i++)
            addGem(g, p.x + (rand(g) - 0.5) * 80, GROUND - 80);
        emit(g, 'fountainDown', p.x, GROUND - 40);
    }
}
/** A soldier falls in the stream: no harm done, he swims to the bank and runs home. */
function fallIn(g, f, p) {
    f.state = 'flee';
    f.swim = true;
    f.shield = false;
    f.frozen = 0;
    f.face = f.x < p.x ? -1 : 1;
    f.vx = f.face * 90;
    emit(g, 'splash', f.x, GROUND);
}
function doPunch(g) {
    const gi = g.giant;
    const mv = MOVES[gi.move];
    const x0 = gi.face > 0 ? gi.x + 10 : gi.x - 10 - mv.reach;
    const x1 = x0 + mv.reach;
    const top = gi.y - GIANT_H;
    let hit = false;
    for (const f of g.foes) {
        // a lookout up on a roof is out of a fist's reach
        if (f.dead || f.state === 'flying' || f.perch !== undefined)
            continue;
        if (f.x >= x0 && f.x <= x1 && f.y > top) {
            hit = true;
            if (f.shield && f.state === 'march') {
                // the shield wall: from the front a punch clangs off and shoves them back; from behind they scatter
                if (sign(gi.x - f.x) === f.face) {
                    f.x -= f.face * (gi.move === 'charge' ? 70 : 22);
                    f.clangs = (f.clangs ?? 0) + 1;
                    emit(g, 'shieldClang', f.x + f.face * 20, f.y - 50);
                    teach(g, 'shield', 'CLANG! Shields! THROW something, GROUND POUND (jump + punch), or sneak behind!', f.x);
                    if (f.clangs >= SHIELD_TIRES) {
                        banner(g, 'Their arms are tired! The shield wall breaks up!', 2.2);
                        scatterWall(g, f.x, gi.face);
                    }
                    continue;
                }
                scatterWall(g, f.x, gi.face);
                continue;
            }
            knock(g, f, gi.face, true);
            // the slam is an uppercut: soldiers go up high; a charged punch sends them far
            // (a knocked soldier is flying; a knocked cannon has become a thrown thing)
            if (f.kind !== 'cannon' && gi.move === 'slam') {
                f.vy = -780;
                f.vx *= 0.5;
            }
            if (f.kind !== 'cannon' && gi.move === 'charge') {
                f.vx *= 1.6;
                f.vy = -560;
            }
        }
    }
    // the nearest thing on the ground in reach goes flying (one a punch)
    let kick = null;
    for (const t of g.things) {
        if (t.dead || t.state !== 'ground' || t.x < x0 - t.r || t.x > x1 + t.r)
            continue;
        if (!kick || Math.abs(t.x - gi.x) < Math.abs(kick.x - gi.x))
            kick = t;
    }
    if (kick) {
        kick.state = 'flying';
        kick.harmful = true;
        kick.vx = gi.face * 750;
        kick.vy = -260;
        kick.spin = gi.face * 9;
        kick.punched = true;
        hit = true;
    }
    // the set pieces: the windmill's sails spin, the bridge and the fountain crack
    for (const p of g.pieces) {
        if (p.downT >= 0 || p.x + p.w / 2 < x0 || p.x - p.w / 2 > x1)
            continue;
        if (p.kind === 'windmill') {
            spinMill(g, p, gi.move === 'charge' ? 6 : gi.move === 'slam' ? 4 : 3);
            hit = true;
        }
        else if ((p.kind === 'bridge' || p.kind === 'fountain') && !throwsOnly(g)) {
            damagePiece(g, p, mv.building);
            hit = true;
        }
    }
    // throws only (a challenge run): a fist knocks soldiers about but breaks nothing
    if (throwsOnly(g)) {
        if (g.boss || g.buildings.some((bd) => bd.downT < 0 && bd.x < x1 && bd.x + bd.w > x0))
            teach(g, 'tied', 'Throws only! Grab things (K) and THROW them!', gi.x);
    }
    else {
        const b = g.boss;
        if (b && b.action !== 'enter' && b.action !== 'fall' && b.x + BOSS_W / 2 > x0 && b.x - BOSS_W / 2 < x1 && b.y - BOSS_H < gi.y) {
            damageBoss(g, mv.boss, 'punch');
            hit = true;
        }
        if (g.dragon && punchDragon(g, g.dragon, mv.boss, x0, x1, dragonOps(g)))
            hit = true;
        // one building per punch: the nearest one in reach
        let best = null;
        for (const bd of g.buildings) {
            if (bd.downT >= 0 || bd.x >= x1 || bd.x + bd.w <= x0)
                continue;
            if (!best || Math.abs(bd.x + bd.w / 2 - gi.x) < Math.abs(best.x + best.w / 2 - gi.x))
                best = bd;
        }
        if (best) {
            // the town's gate is iron-bound: a fist only dents it
            const ironGate = best.kind === 'gate' && g.level === 'town';
            damageBuilding(g, best, ironGate ? mv.building * GATE_PUNCH : mv.building);
            if (ironGate)
                teach(g, 'gate', 'The gate is iron-bound! THROW carts and the hay wagon at it!', best.x);
            hit = true;
        }
    }
    if (hit)
        gi.chainT = g.t;
    const big = gi.move === 'slam' || gi.move === 'charge';
    if (hit && big)
        g.shake = Math.max(g.shake, gi.move === 'charge' ? 12 : 8);
    emit(g, hit ? (big ? gi.move : 'punch') : 'whoosh', gi.x + gi.face * (40 + mv.reach * 0.6), gi.y - 100);
}
/** A ground-pound lands: a stomp, wider, that also cracks the buildings and the Colossus beside it. */
function poundLand(g) {
    const gi = g.giant;
    stomp(g);
    g.shake = Math.max(g.shake, 14);
    emit(g, 'pound', gi.x, GROUND);
    const r = poundR(g), near = r * 0.55;
    for (const f of g.foes)
        if (!f.dead && f.state === 'march' && f.perch === undefined && f.kind !== 'cannon' && Math.abs(f.x - gi.x) < r)
            knock(g, f, sign(f.x - gi.x));
    for (const b of g.buildings)
        if (b.downT < 0 && b.kind !== 'gate' && b.x < gi.x + near && b.x + b.w > gi.x - near)
            damageBuilding(g, b, 1);
    for (const p of g.pieces) {
        if (p.downT >= 0 || Math.abs(p.x - gi.x) > near + p.w / 2)
            continue;
        if (p.kind === 'windmill')
            spinMill(g, p, 3);
        else
            damagePiece(g, p, 2);
    }
    const boss = g.boss;
    if (boss && boss.action !== 'enter' && boss.action !== 'fall' && Math.abs(boss.x - gi.x) < 220)
        damageBoss(g, 6, 'pound');
    if (g.dragon && isDown(g.dragon) && Math.abs(g.dragon.x - gi.x) < 220)
        hitDragon(g, g.dragon, 6, dragonOps(g), false);
}
function tryGrab(g) {
    const gi = g.giant;
    // the dragon swooping low within reach: grab it and pull it out of the sky
    if (g.dragon && tryPull(g, g.dragon, dragonOps(g))) {
        emit(g, 'grab', g.dragon.x, g.dragon.y);
        return;
    }
    // the castle's drawbridge: grab its chains and pull; three pulls bring it crashing down
    const gt = gate(g);
    if (g.level === 'castle' && gt.downT < 0 && gi.x > gt.x - 130 && gi.face > 0) {
        g.pulls++;
        gt.hitT = 0.3;
        g.shake = Math.max(g.shake, 6);
        emit(g, 'pull', gt.x + gt.w / 2, GROUND - gt.h * 0.6, g.pulls);
        if (g.pulls >= PULLS) {
            damageBuilding(g, gt, gt.hp);
            banner(g, 'CRASH! The drawbridge is down!', 2.6);
        }
        else
            banner(g, `PULL! ${'●'.repeat(g.pulls)}${'○'.repeat(PULLS - g.pulls)}`, 1.4);
        return;
    }
    // the catapult on the castle wall: grab it and turn it round to fire on the castle
    for (const p of g.pieces) {
        if (p.kind !== 'catapult' || p.face > 0 || Math.abs(p.x - gi.x) > 170)
            continue;
        p.face = 1;
        p.cool = 1.2;
        p.hitT = 0.3;
        emit(g, 'turn', p.x, GROUND - p.y - 40);
        banner(g, 'You turned the catapult round! Now it fires at the castle!', 2.8);
        return;
    }
    let best = null;
    for (const t of g.things) {
        if (t.dead || t.state !== 'ground' || Math.abs(t.x - gi.x) > 140)
            continue;
        if (!best || Math.abs(t.x - gi.x) < Math.abs(best.x - gi.x))
            best = t;
    }
    let cannon = null;
    let near = best ? Math.abs(best.x - gi.x) : Infinity;
    for (const f of g.foes) {
        if (f.dead || f.kind !== 'cannon' || Math.abs(f.x - gi.x) >= near)
            continue;
        cannon = f;
        near = Math.abs(f.x - gi.x);
    }
    // a soldier within arm's reach is the nearest thing of all: up he goes, kicking
    let soldier = null;
    for (const f of g.foes) {
        // only a soldier still marching: one already running home is let go
        if (f.dead || f.kind === 'cannon' || f.state !== 'march' || Math.abs(f.x - gi.x) >= Math.min(near, 130))
            continue;
        // a lookout on a low roof can be plucked off it; one up a church tower is out of reach
        if (f.perch !== undefined && f.y < GROUND - 200)
            continue;
        soldier = f;
        near = Math.abs(f.x - gi.x);
    }
    if (soldier) {
        soldier.dead = true;
        best = addThing(g, 'soldier', soldier.x);
        best.from = soldier.kind;
        emit(g, 'grabSoldier', soldier.x, soldier.y - 40);
    }
    else if (cannon) {
        cannon.dead = true;
        best = addThing(g, 'cannon', cannon.x);
    }
    if (!best) {
        emit(g, 'whoosh', gi.x, gi.y - 60);
        return;
    }
    best.state = 'held';
    best.harmful = false;
    best.vx = 0;
    best.vy = 0;
    gi.holding = best;
    emit(g, 'grab', best.x, best.y);
}
function throwThing(g) {
    const gi = g.giant;
    const t = gi.holding;
    if (!t)
        return;
    t.state = 'flying';
    t.harmful = true;
    t.punched = false;
    t.x = gi.x + gi.face * 40;
    t.y = gi.y - GIANT_H - 5;
    const speed = g.upgrade === 'throw' ? 1100 : 950;
    t.vx = gi.face * speed + gi.vx * 0.3;
    t.vy = -360;
    // the dragon up in the sky: a high throw that finds it, if it is in front of him (a kind aim, for an eight-year-old)
    const d = g.dragon;
    if (d && !isDown(d) && d.action !== 'fall' && d.action !== 'enter' && Math.sign(d.x - gi.x) === gi.face && Math.abs(d.x - gi.x) < 900) {
        const rise = Math.max(60, t.y - d.y + 30);
        t.vy = -Math.sqrt(2 * GRAV * rise);
        t.vx = Math.max(-speed, Math.min(speed, (d.x - t.x) / (-t.vy / GRAV)));
    }
    else if (d && isDown(d) && Math.sign(d.x - gi.x) === gi.face && Math.abs(d.x - gi.x) < 800) {
        // down on the ground: a throw that comes down on it
        aimAt(t, d.x, d.y, speed);
    }
    else {
        // a kind aim at what the banners say to throw at: the nearest shield wall or lookout in front of him
        const mark = g.foes.filter((f) => !f.dead && f.state === 'march' && (f.shield || f.perch !== undefined) && Math.sign(f.x - gi.x) === gi.face && Math.abs(f.x - gi.x) > 60 && Math.abs(f.x - gi.x) < 650)
            .sort((p, q) => Math.abs(p.x - gi.x) - Math.abs(q.x - gi.x))[0];
        if (mark)
            aimAt(t, mark.x, mark.y - 35, speed);
    }
    t.spin = gi.face * 10;
    gi.holding = null;
    gi.throwT = 0.3;
    reveal(g);
    emit(g, 'throw', t.x, t.y);
}
/** Send a thrown thing so it comes down on (tx, ty). */
function aimAt(t, tx, ty, speed) {
    const T = Math.max(0.12, Math.abs(tx - t.x) / speed);
    t.vx = (tx - t.x) / T;
    t.vy = (ty - t.y - 0.5 * GRAV * T * T) / T;
}
function stomp(g) {
    const gi = g.giant;
    g.shake = Math.max(g.shake, 8);
    emit(g, 'stomp', gi.x, gi.y);
    if (g.skin === 'lava') {
        g.fires.push({ x: gi.x, t: 3.5 });
        emit(g, 'fire', gi.x, GROUND);
    }
    if (g.skin === 'ice') {
        let n = 0;
        for (const f of g.foes)
            if (!f.dead && f.state === 'march' && f.kind !== 'pike' && Math.abs(f.x - gi.x) < 560) {
                f.frozen = 5;
                n++;
            }
        emit(g, 'freeze', gi.x, GROUND, n);
    }
    // a plain stomp knocks over the soldiers round his feet (the shield wall braces against it; the lookouts are up high)
    const r = stompR(g);
    for (const f of g.foes) {
        if (f.dead || f.state !== 'march' || f.kind === 'cannon' || f.shield || f.perch !== undefined)
            continue;
        if (Math.abs(f.x - gi.x) < r)
            knock(g, f, sign(f.x - gi.x));
    }
    // stomping on the bridge cracks it
    for (const p of g.pieces)
        if (p.kind === 'bridge' && p.downT < 0 && Math.abs(p.x - gi.x) < p.w / 2)
            damagePiece(g, p, 1);
}
function updateGiant(g, keys) {
    const gi = g.giant;
    const press = (k) => keys[k] && !g.prev[k];
    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const speed = 230 * (gi.holding ? (gi.holding.kind === 'hay' ? 0.7 : 0.85) : 1) * (gi.punchT > 0 ? 0.35 : 1);
    const wasX = gi.x;
    gi.vx = move * speed;
    if (move)
        gi.face = move > 0 ? 1 : -1;
    if (press('jump') && gi.onGround) {
        gi.vy = -560;
        gi.onGround = false;
        emit(g, 'jump', gi.x, gi.y);
    }
    if (press('skin') && g.skins.length > 1) {
        g.skin = g.skins[(g.skins.indexOf(g.skin) + 1) % g.skins.length];
        emit(g, 'skin', gi.x, gi.y - GIANT_H);
    }
    gi.vy += GRAV * DT;
    gi.x += gi.vx * DT;
    gi.y += gi.vy * DT;
    if (gi.y >= GROUND) {
        if (!gi.onGround && gi.pound)
            poundLand(g);
        else if (!gi.onGround && gi.vy > 350)
            stomp(g);
        gi.y = GROUND;
        gi.vy = 0;
        gi.onGround = true;
        gi.pound = false;
    }
    let lo = 60, hi = LEVEL_W - 60;
    if (g.phase === 'boss') {
        lo = ARENA_L + 60;
        hi = ARENA_R - 60;
    }
    const gt = gate(g);
    if (gt.downT < 0)
        hi = Math.min(hi, gt.x - GIANT_W / 2 + 15);
    // push out of the Colossus; if that side is the wall, out the other side, so you are never pinned
    const b = g.boss;
    if (b && b.action !== 'enter' && b.action !== 'fall') {
        const gap = (GIANT_W + BOSS_W) / 2 - 30;
        const dx = gi.x - b.x;
        if (Math.abs(dx) < gap && gi.y > b.y - BOSS_H + 40) {
            let side = sign(dx);
            const out = b.x + side * gap;
            if (out < lo || out > hi)
                side = side > 0 ? -1 : 1;
            gi.x = b.x + side * gap;
        }
    }
    // the shield wall: braced shields stop a giant they can see (he can jump it, or sneak through invisible)
    if (!gi.invisible && gi.y > GROUND - 70) {
        for (const f of g.foes) {
            if (f.dead || !f.shield || f.state !== 'march' || f.frozen > 0)
                continue;
            const front = f.x + f.face * 58;
            if (f.face < 0 && wasX <= front + 1 && gi.x > front)
                gi.x = front;
            else if (f.face > 0 && wasX >= front - 1 && gi.x < front)
                gi.x = front;
        }
    }
    gi.x = clamp(gi.x, lo, hi);
    gi.walk += Math.abs(gi.vx) * DT * 0.045;
    const startPunch = (m) => { gi.move = m; gi.punchT = MOVES[m].dur; gi.punchHit = false; reveal(g); emit(g, 'swing', gi.x, gi.y, m === 'charge' ? 2 : 1); };
    if (press('punch') || press('grab')) {
        if (gi.holding)
            throwThing(g);
        else if (press('punch') && !gi.onGround && !gi.pound) {
            gi.pound = true;
            gi.vy = 1050;
            reveal(g);
            emit(g, 'dive', gi.x, gi.y);
        }
        else if (press('punch') && gi.punchT <= 0) {
            // pressed again soon after a punch landed: the next in the chain (jab, cross, slam)
            gi.chain = g.t - gi.chainT < CHAIN_GAP && gi.chain < 2 ? gi.chain + 1 : 0;
            startPunch(['jab', 'cross', 'slam'][gi.chain]);
        }
        else if (press('grab'))
            tryGrab(g);
    }
    // hold punch to charge; let go for the big one
    // (counted from the press, so the first jab is part of the wind-up)
    if (keys.punch && gi.onGround && !gi.holding) {
        gi.chargeT += DT;
        if (gi.chargeT >= CHARGE_TIME && gi.chargeT - DT < CHARGE_TIME)
            emit(g, 'charged', gi.x, gi.y - GIANT_H);
    }
    else if (!keys.punch) {
        if (gi.chargeT >= CHARGE_TIME && gi.onGround && !gi.holding) {
            gi.chain = 0;
            startPunch('charge');
        }
        gi.chargeT = 0;
    }
    if (gi.punchT > 0) {
        gi.punchT -= DT;
        if (!gi.punchHit && MOVES[gi.move].dur - gi.punchT >= MOVES[gi.move].at) {
            gi.punchHit = true;
            doPunch(g);
        }
    }
    gi.throwT = Math.max(0, gi.throwT - DT);
    if (press('hide')) {
        if (gi.invisible)
            reveal(g);
        else if (gi.energy >= 25) {
            gi.invisible = true;
            emit(g, 'hide', gi.x, gi.y);
        }
        else
            emit(g, 'noHide', gi.x, gi.y);
    }
    if (gi.invisible) {
        gi.energy -= (g.skin === 'crystal' ? 10 : 20) * (g.upgrade === 'sneak' ? 0.55 : 1) * DT;
        if (gi.energy <= 0) {
            gi.energy = 0;
            reveal(g);
        }
    }
    else
        gi.energy = Math.min(100, gi.energy + 12 * DT);
    gi.hurtT = Math.max(0, gi.hurtT - DT);
}
// ---- things, soldiers, shots ---------------------------------------------------------------------------------------
function updateThings(g) {
    const gi = g.giant;
    for (const t of g.things) {
        if (t.dead)
            continue;
        if (t.state === 'held') {
            t.x = gi.x;
            t.y = gi.y - GIANT_H - t.r + 12;
            t.angle = 0;
            continue;
        }
        if (t.state === 'ground') {
            t.x += t.vx * DT;
            t.vx *= 0.9;
            if (Math.abs(t.vx) < 1)
                t.vx = 0;
            continue;
        }
        t.vy += GRAV * DT;
        t.x += t.vx * DT;
        t.y += t.vy * DT;
        t.angle += t.spin * DT;
        if (t.harmful) {
            const punched = !!t.punched;
            const dmg = punched ? Math.round(THING_DMG[t.kind] * 0.5) : Math.round(THING_DMG[t.kind] * throwK(g));
            for (const f of g.foes) {
                if (f.dead || f.state === 'flying')
                    continue;
                // a soldier in the street, or a lookout up on a roof the thing flies past
                if (Math.abs(f.x - t.x) < t.r + 22 && t.y + t.r > f.y - 70 && t.y - t.r < f.y + 4) {
                    if (f.shield && f.state === 'march') {
                        // a thrown thing scatters the whole shield wall; a punched one clangs off the shields
                        if (punched) {
                            emit(g, 'shieldClang', f.x + f.face * 20, f.y - 50);
                            t.harmful = false;
                            t.vx *= -0.3;
                            break;
                        }
                        scatterWall(g, f.x, sign(t.vx));
                        continue;
                    }
                    knock(g, f, sign(t.vx));
                }
            }
            for (const p of g.pieces) {
                if (p.downT >= 0 || Math.abs(t.x - p.x) > p.w / 2 + t.r)
                    continue;
                if (p.kind === 'windmill' && t.y < GROUND - 90) {
                    spinMill(g, p, punched ? 2 : 4);
                    t.harmful = false;
                    t.vx *= -0.2;
                }
                else if ((p.kind === 'bridge' || p.kind === 'fountain') && t.y > GROUND - 70) {
                    damagePiece(g, p, punched ? 1 : 2);
                    t.harmful = false;
                    t.vx *= -0.2;
                }
            }
            const d = g.dragon;
            if (d && t.harmful && d.action !== 'enter' && d.action !== 'fall' && Math.abs(t.x - d.x) < DRAGON.w / 2 + t.r && Math.abs(t.y - d.y) < DRAGON.h / 2 + t.r) {
                hitDragon(g, d, dmg, dragonOps(g), true);
                t.harmful = false;
                t.vx *= -0.3;
                t.vy = -220;
                emit(g, 'clang', t.x, t.y);
            }
            const b = g.boss;
            if (b && t.harmful && b.action !== 'enter' && b.action !== 'fall' && Math.abs(t.x - b.x) < BOSS_W / 2 + t.r && t.y > b.y - BOSS_H && t.y < b.y) {
                damageBoss(g, dmg, punched ? 'punch' : 'thrown');
                t.harmful = false;
                t.vx *= -0.3;
                t.vy = -220;
                emit(g, 'clang', t.x, t.y, dmg);
            }
            for (const bd of g.buildings) {
                if (bd.downT >= 0 || !t.harmful)
                    continue;
                if (t.x > bd.x && t.x < bd.x + bd.w && t.y > GROUND - bd.h) {
                    // the throw shakes the lookouts off the roof; the town's gate takes a hard thing hard
                    const gateHit = bd.kind === 'gate' && g.level === 'town';
                    if (punched)
                        damageBuilding(g, bd, gateHit ? GATE_PUNCH : 1);
                    else {
                        dropLookouts(g, bd, sign(t.vx));
                        damageBuilding(g, bd, gateHit ? THING_GATE[t.kind] * throwK(g) : 2);
                        if (gateHit)
                            emit(g, 'ram', t.x, t.y, THING_GATE[t.kind]);
                    }
                    t.harmful = false;
                    t.vx *= -0.2;
                }
            }
        }
        if (g.phase === 'boss') {
            if (t.x < ARENA_L + t.r) {
                t.x = ARENA_L + t.r;
                t.vx = Math.abs(t.vx) * 0.4;
            }
            if (t.x > ARENA_R - t.r) {
                t.x = ARENA_R - t.r;
                t.vx = -Math.abs(t.vx) * 0.4;
            }
        }
        if (t.y >= GROUND - t.r) {
            t.y = GROUND - t.r;
            if (t.kind === 'soldier') {
                // a thrown soldier lands on his feet, dizzy but fine, and runs off home
                t.dead = true;
                const f = addFoe(g, t.from ?? 'pike', t.x);
                f.state = 'flee';
                f.face = t.x < gi.x ? -1 : 1;
                f.vx = f.face * 190;
                emit(g, 'land', t.x, GROUND);
                continue;
            }
            if ((t.kind === 'barrel' || t.kind === 'cart' || t.kind === 'hay') && (t.harmful || (t.kind === 'hay' && t.vy > 250))) {
                t.dead = true;
                emit(g, t.kind === 'hay' ? 'hayBurst' : 'break', t.x, t.y, t.kind === 'cart' ? 2 : 1);
                if (t.kind === 'barrel' && rand(g) < 0.5)
                    addGem(g, t.x, t.y);
                continue;
            }
            if (t.vy > 250) {
                t.vy *= -0.3;
                t.vx *= 0.6;
                emit(g, 'thud', t.x, t.y);
            }
            else {
                t.vy = 0;
                t.state = 'ground';
                t.harmful = false;
                t.angle = 0;
                t.spin = 0;
                t.punched = false;
            }
        }
        if (t.x < -100 || t.x > LEVEL_W + 100)
            t.dead = true;
    }
    g.things = g.things.filter((t) => !t.dead);
}
function lob(g, kind, sx, sy, tx, dmg) {
    const T = 1.0 + Math.abs(tx - sx) / 1500;
    const vx = (tx - sx) / T;
    const vy = (GROUND - sy - 0.5 * GRAV * T * T) / T;
    g.shots.push({ id: g.nextId++, kind, x: sx, y: sy, vx, vy, dmg, dead: false });
    emit(g, 'boom', sx, sy, kind === 'bossball' ? 2 : 1);
}
function updateFoes(g) {
    const gi = g.giant;
    for (const f of g.foes) {
        if (f.dead)
            continue;
        f.t += DT;
        f.cool -= DT;
        f.pokeT = Math.max(0, f.pokeT - DT);
        if (f.state === 'flying') {
            f.vy += GRAV * DT;
            f.x += f.vx * DT;
            f.y += f.vy * DT;
            if (f.y >= GROUND) {
                f.y = GROUND;
                f.state = 'flee';
                f.face = f.x < gi.x ? -1 : 1;
                f.vx = f.face * 170;
                emit(g, 'land', f.x, f.y);
            }
            continue;
        }
        if (f.state === 'flee') {
            f.x += f.vx * DT;
            // out of the stream onto the bank, dripping
            if (f.swim && !g.pieces.some((p) => p.kind === 'bridge' && Math.abs(f.x - p.x) < p.w / 2)) {
                f.swim = false;
                f.vx = f.face * 190;
            }
            if (f.x < g.cam - 200 || f.x > g.cam + VIEW_W + 200)
                f.dead = true;
            continue;
        }
        // the broken bridge: a soldier who marches into the stream falls in
        const brook = g.pieces.find((p) => p.kind === 'bridge' && p.downT >= 0 && Math.abs(f.x - p.x) < p.w / 2 - 10);
        if (brook && f.perch === undefined && f.kind !== 'cannon') {
            fallIn(g, f, brook);
            continue;
        }
        // the windmill's spinning sails fling anyone standing by it
        const mill = g.pieces.find((p) => p.kind === 'windmill' && p.spin >= 2 && Math.abs(f.x - p.x) < 230);
        if (mill && f.perch === undefined) {
            knock(g, f, sign(f.x - mill.x));
            emit(g, 'fling', f.x, f.y - 60);
            continue;
        }
        // lava's fire: a marching soldier who walks into it runs for home
        if (f.kind !== 'cannon' && f.perch === undefined && g.fires.some((fi) => Math.abs(fi.x - f.x) < 80)) {
            f.state = 'flee';
            f.face = f.x < gi.x ? -1 : 1;
            f.vx = f.face * 200;
            f.frozen = 0;
            emit(g, 'scare', f.x, f.y - 60);
            continue;
        }
        // ice: a frozen gun cannot fire or move until it thaws
        if (f.frozen > 0) {
            f.frozen -= DT;
            continue;
        }
        const dx = gi.x - f.x;
        const dist = Math.abs(dx);
        const seen = !gi.invisible;
        if (!seen)
            continue; // they stand and scratch their heads
        if (f.perch !== undefined) {
            // a lookout up high fires down at the giant; teach the first time one is in sight
            if (dist < 620 && dx < 0)
                teach(g, 'lookout', 'Lookouts up high! THROW things at them, or knock their house down!', f.x);
            f.face = sign(dx);
            if (f.cool <= 0 && dist < 720) {
                f.cool = 3.4;
                const sx = f.x + f.face * 20, sy = f.y - 46, tx = gi.x, ty = gi.y - GIANT_H * 0.55;
                const k = 600 / Math.max(1, Math.hypot(tx - sx, ty - sy));
                g.shots.push({ id: g.nextId++, kind: 'bullet', x: sx, y: sy, vx: (tx - sx) * k, vy: (ty - sy) * k, dmg: 4, dead: false });
                emit(g, 'bang', f.x, sy);
            }
            continue;
        }
        if (f.shield) {
            // the shield wall: slow to turn round, so a giant who gets behind it has a moment
            if (dist < 520 && dx < 0)
                teach(g, 'shield', 'A shield wall! THROW something at it, or GROUND POUND it (jump, then punch)!', f.x);
            if (sign(dx) !== f.face) {
                f.turnT = (f.turnT ?? 0) + DT;
                if (f.turnT > 0.8) {
                    f.face = sign(dx);
                    f.turnT = 0;
                }
            }
            else
                f.turnT = 0;
            if (dist > 700 || sign(dx) !== f.face)
                continue;
            if (dist > 78)
                f.x += f.face * 38 * DT;
            else if (f.cool <= 0) {
                f.cool = 1.2;
                f.pokeT = 0.3;
                hurt(g, 3, f.x);
                emit(g, 'poke', f.x, f.y - 40);
            }
            const gt = gate(g);
            if (gt.downT < 0)
                f.x = Math.min(f.x, gt.x - 20);
            continue;
        }
        if (f.kind === 'pike') {
            if (dist > 700)
                continue;
            f.face = sign(dx);
            if (dist > 75)
                f.x += f.face * 75 * DT;
            else if (f.cool <= 0) {
                f.cool = 1.3;
                f.pokeT = 0.3;
                hurt(g, 3, f.x);
                emit(g, 'poke', f.x, f.y - 40);
            }
        }
        else if (f.kind === 'musket') {
            if (dist > 760)
                continue;
            f.face = sign(dx);
            if (dist < 280)
                f.x -= f.face * 60 * DT;
            else if (dist > 520)
                f.x += f.face * 70 * DT;
            if (f.cool <= 0 && dist < 720) {
                f.cool = 2.8;
                g.shots.push({ id: g.nextId++, kind: 'bullet', x: f.x + f.face * 24, y: GROUND - 46, vx: f.face * 620, vy: 0, dmg: 4, dead: false });
                emit(g, 'bang', f.x, GROUND - 46);
            }
        }
        else {
            f.face = sign(dx);
            if (dist < 950 && f.cool <= 0) {
                f.cool = 4.5 + rand(g);
                lob(g, 'ball', f.x + f.face * 30, GROUND - 30, gi.x, 9);
            }
        }
        // soldiers keep out of the gate
        const gt = gate(g);
        if (gt.downT < 0)
            f.x = Math.min(f.x, gt.x - 20);
    }
    g.foes = g.foes.filter((f) => !f.dead);
}
function updateShots(g) {
    const gi = g.giant;
    for (const s of g.shots) {
        if (s.dead)
            continue;
        if (s.kind !== 'bullet')
            s.vy += GRAV * DT;
        s.x += s.vx * DT;
        s.y += s.vy * DT;
        const inGiant = Math.abs(s.x - gi.x) < GIANT_W / 2 + 6 && s.y > gi.y - GIANT_H && s.y < gi.y;
        if (inGiant) {
            s.dead = true;
            hurt(g, s.dmg, s.x);
            emit(g, s.kind === 'bullet' ? 'ping' : 'blast', s.x, s.y);
            continue;
        }
        if (s.kind === 'bullet') {
            if (Math.abs(s.x - g.cam - VIEW_W / 2) > VIEW_W || s.y > GROUND)
                s.dead = true;
        }
        else if (s.y >= GROUND) {
            s.dead = true;
            if (gi.y > GROUND - 40 && Math.abs(gi.x - s.x) < 75)
                hurt(g, Math.round(s.dmg * 0.6), s.x);
            emit(g, 'blast', s.x, GROUND);
        }
    }
    g.shots = g.shots.filter((s) => !s.dead);
    for (const w of g.waves) {
        if (w.dead)
            continue;
        w.x += w.dir * 520 * DT;
        w.t += DT;
        if (!w.hit && gi.y > GROUND - 25 && Math.abs(gi.x - w.x) < 40) {
            w.hit = true;
            hurt(g, 8, w.x);
        }
        if (w.t > 1.6 || w.x < ARENA_L || w.x > ARENA_R)
            w.dead = true;
    }
    g.waves = g.waves.filter((w) => !w.dead);
}
function updateGems(g) {
    const gi = g.giant;
    for (const m of g.gems) {
        m.t += DT;
        if (m.y < GROUND - 14 || m.vy < 0) {
            m.vy += GRAV * DT;
            m.y += m.vy * DT;
            if (m.y > GROUND - 14) {
                m.y = GROUND - 14;
                m.vy = 0;
            }
        }
        // gold pulls gems in from far away
        if (g.skin === 'gold' && m.t > 0.4 && Math.abs(m.x - gi.x) < 360)
            m.x += Math.sign(gi.x - m.x) * Math.min(Math.abs(gi.x - m.x), 480 * DT);
        if (m.t > 0.4 && Math.abs(m.x - gi.x) < 65 && gi.y > GROUND - 120) {
            m.dead = true;
            gi.hp = Math.min(gi.max, gi.hp + 6);
            g.gemsEaten++;
            emit(g, 'gem', m.x, m.y);
        }
    }
    g.gems = g.gems.filter((m) => !m.dead);
}
// ---- the Clockwork Colossus ----------------------------------------------------------------------------------------
function chooseBoss(g, b) {
    const target = b.lastSeen;
    const seen = !g.giant.invisible;
    const dist = Math.abs(target - b.x);
    const r = rand(g);
    const swiped = b.action === 'swipe';
    b.t = 0;
    b.struck = false;
    // it only swipes at a giant it can see: going invisible is the answer to being up close
    if (seen && dist < 240 && r < (swiped ? 0.25 : 0.6)) {
        b.action = 'swipe';
        return;
    }
    if (r < 0.45) {
        b.action = 'aim';
        b.shots = (b.angry ? 5 : 3) + (b.frantic ? 1 : 0);
        return;
    }
    if (r < 0.75) {
        b.action = 'crouch';
        b.leapX = clamp(target, ARENA_L + 120, ARENA_R - 120);
        return;
    }
    b.action = 'walk';
    b.dur = 1.2 + rand(g);
}
/** What the dragon's rules need from these. */
function dragonOps(g) {
    return {
        rand: () => rand(g),
        emit: (type, x, y, big) => emit(g, type, x, y, big),
        hurt: (dmg, x) => hurt(g, dmg, x),
        banner: (text, t) => banner(g, text, t),
        rocks: () => fallRocks(g, g.dragon ? g.dragon.x : ARENA_L),
        spit: (sx, sy, tx, dmg) => lob(g, 'ball', sx, sy, tx, dmg),
    };
}
/** Rocks fall from the cliff so there is always something to throw (away from the boss). */
function fallRocks(g, avoidX) {
    g.rockT -= DT;
    // (only rocks he can get at count: not under the boss, and not behind it while it stands close to him)
    const gx = g.giant.x, close = Math.abs(gx - avoidX) < 420, side = sign(gx - avoidX);
    const reachable = (x) => Math.abs(x - avoidX) > 180 && (!close || sign(x - avoidX) === side);
    const rocks = g.things.filter((t) => t.kind === 'rock' && !t.dead && t.x > ARENA_L && reachable(t.x)).length;
    if (rocks < 2 && g.rockT <= 0) {
        let x = ARENA_L + 80 + rand(g) * (VIEW_W - 160);
        if (Math.abs(x - avoidX) < 220)
            x = avoidX + (x < avoidX ? -1 : 1) * 260;
        // on his side of the boss when it has him cornered
        if (close && sign(x - avoidX) !== side)
            x = avoidX + side * (220 + rand(g) * 160);
        addThing(g, 'rock', clamp(x, ARENA_L + 60, ARENA_R - 60), -60, 'flying');
        emit(g, 'rockfall', x, 0);
        g.rockT = 4;
    }
}
function updateBoss(g) {
    if (g.dragon) {
        updateDragon(g, g.dragon, dragonOps(g));
        return;
    }
    const b = g.boss;
    if (!b)
        return;
    const gi = g.giant;
    b.t += DT;
    b.hurtT = Math.max(0, b.hurtT - DT);
    const seen = !gi.invisible;
    if (seen)
        b.lastSeen = gi.x;
    const target = b.lastSeen;
    const busy = b.action === 'swipe' || b.action === 'leap' || b.action === 'stun' || b.action === 'fall' || b.action === 'enter';
    if (!busy)
        b.face = sign(target - b.x);
    const fast = b.frantic ? 1.7 : b.angry ? 1.4 : 1;
    b.open = Math.max(0, b.open - DT);
    const openFor = b.frantic ? 2.6 : 2.2;
    switch (b.action) {
        case 'enter':
            b.vy += GRAV * DT;
            b.y += b.vy * DT;
            if (b.y >= GROUND) {
                b.y = GROUND;
                b.vy = 0;
                b.action = 'roar';
                b.t = 0;
                g.shake = 20;
                emit(g, 'bossLand', b.x, b.y);
            }
            break;
        case 'roar':
            if (b.t > 1.4)
                chooseBoss(g, b);
            break;
        case 'walk':
            b.x += b.face * 95 * fast * DT;
            if (b.t > b.dur || Math.abs(target - b.x) < 200)
                chooseBoss(g, b);
            break;
        case 'aim':
            // a wind-up, then a shot every 0.45 s at where it thinks you are
            if (b.t > 0.7) {
                b.t = 0.7 - 0.45 / fast;
                const guess = seen ? gi.x : b.lastSeen + (rand(g) - 0.5) * 420;
                b.aimX = guess;
                lob(g, 'bossball', b.x + b.face * 110, b.y - 200, guess, 10);
                if (--b.shots <= 0) {
                    b.action = 'rest';
                    b.t = 0;
                    b.dur = 1.1 / fast;
                }
            }
            break;
        case 'rest':
            if (b.t > b.dur)
                chooseBoss(g, b);
            break;
        case 'crouch':
            if (b.t > 0.55 / fast) {
                b.action = 'leap';
                b.t = 0;
                b.vy = -800;
                b.vx = clamp((b.leapX - b.x) / 1.07, -600, 600);
                emit(g, 'bossJump', b.x, b.y);
            }
            break;
        case 'leap':
            b.vy += GRAV * DT;
            b.x += b.vx * DT;
            b.y += b.vy * DT;
            if (b.y >= GROUND) {
                b.y = GROUND;
                b.vy = 0;
                b.vx = 0;
                g.shake = 18;
                emit(g, 'bossLand', b.x, b.y);
                g.waves.push({ x: b.x - 60, dir: -1, t: 0, hit: false, dead: false }, { x: b.x + 60, dir: 1, t: 0, hit: false, dead: false });
                if (gi.y > GROUND - 40 && Math.abs(gi.x - b.x) < 130)
                    hurt(g, 12, b.x);
                b.action = 'rest';
                b.t = 0;
                b.dur = Math.max(1.0 / fast, openFor * 0.8);
                // the landing rattles its chest open
                b.open = openFor;
                emit(g, 'chestOpen', b.x, b.y - BOSS_H * 0.62);
            }
            break;
        case 'swipe':
            if (!b.struck && b.t > SWIPE_WINDUP / fast) {
                b.struck = true;
                const near = b.face > 0 ? gi.x - b.x : b.x - gi.x;
                b.connected = near > -SWIPE_BACK && near < SWIPE_REACH && gi.y > GROUND - 60;
                if (b.connected)
                    hurt(g, 12, gi.x);
                emit(g, 'swipe', b.x + b.face * 150, b.y - 120);
            }
            if (b.t > SWIPE_END / fast) {
                // a big swing that misses leaves it off balance, its chest swung open (dodge it, and the clock is yours)
                if (!b.connected) {
                    b.open = openFor;
                    emit(g, 'chestOpen', b.x, b.y - BOSS_H * 0.62);
                }
                else
                    teach(g, 'dodge', 'Step back from its swing: when it misses, the clock swings open!', b.x);
                b.action = 'rest';
                b.t = 0;
                b.dur = b.connected ? 0.8 / fast : openFor * 0.8;
                b.connected = false;
            }
            break;
        case 'stun':
            if (b.t > 2.4)
                chooseBoss(g, b);
            break;
        case 'fall':
            if (Math.floor(b.t * 5) !== Math.floor((b.t - DT) * 5))
                emit(g, 'pop', b.x + (rand(g) - 0.5) * BOSS_W, b.y - rand(g) * BOSS_H);
            if (b.t > 3) {
                g.phase = 'won';
                g.endT = g.t;
                emit(g, 'win', b.x, b.y);
            }
            break;
    }
    b.x = clamp(b.x, ARENA_L + BOSS_W / 2, ARENA_R - BOSS_W / 2);
    // rocks fall from the cliff so there is always something to throw
    if (b.action !== 'fall')
        fallRocks(g, b.x);
}
// ---- the set pieces and the alarm ----------------------------------------------------------------------------------
function updatePieces(g) {
    const gi = g.giant;
    for (const p of g.pieces) {
        p.hitT = Math.max(0, p.hitT - DT);
        if (p.downT >= 0)
            p.downT += DT;
        if (p.kind === 'windmill') {
            p.spin = Math.max(0, p.spin - 1.1 * DT);
            p.angle += (0.35 + p.spin * 0.9) * DT;
            continue;
        }
        if (p.kind !== 'catapult')
            continue;
        // its wall fell: the catapult tumbles down with it, and carries on from the ground
        const wall = g.buildings.find((b) => b.id === p.on);
        if (p.y > 0 && (!wall || wall.downT >= 0)) {
            p.y = 0;
            emit(g, 'thud', p.x, GROUND);
        }
        if (Math.abs(gi.x - p.x) < 700 && gi.x < p.x)
            teach(g, 'catapult', 'A catapult on the wall! GRAB it (K) to turn it round!', p.x);
        p.cool -= DT;
        if (p.cool > 0 || g.phase !== 'town')
            continue;
        const sy = GROUND - p.y - 40;
        if (p.face < 0) {
            // it lobs stones at a giant it can see coming
            const dx = gi.x - p.x;
            if (!gi.invisible && dx < -170 && dx > -1000) {
                p.cool = 3.8;
                lob(g, 'ball', p.x - 30, sy, gi.x, 8);
                emit(g, 'catapult', p.x, sy);
            }
            else
                p.cool = 0.4;
        }
        else {
            // turned round: it lobs its stones at the castle ahead
            const tg = g.buildings.find((b) => b.downT < 0 && b.x > p.x + 80 && b.x < p.x + 1200);
            if (!tg) {
                p.cool = 1;
                continue;
            }
            p.cool = 2.3;
            const r = addThing(g, 'rock', p.x + 30, sy, 'flying');
            const tx = tg.x + tg.w / 2, ty = GROUND - tg.h * 0.6, T = 1.1;
            r.vx = (tx - r.x) / T;
            r.vy = (ty - r.y - 0.5 * GRAV * T * T) / T;
            r.harmful = true;
            r.spin = 6;
            emit(g, 'catapult', p.x, sy);
        }
    }
}
/** Seen near the bell tower: the ringer rings the alarm. More soldiers come, and the town gate is barred harder. */
function ringAlarm(g, b) {
    b.bell.rung = true;
    g.alarms++;
    const gt = gate(g);
    if (gt.downT < 0 && g.level === 'town') {
        gt.hp += GATE_ALARM;
        gt.max += GATE_ALARM;
    }
    const x = Math.min(g.cam + VIEW_W + 60, GATE_X - 60);
    ['pike', 'musket', 'pike'].forEach((k, i) => addFoe(g, k, x - i * 45, -1));
    emit(g, 'alarm', b.x + b.w / 2, GROUND - b.h);
    banner(g, g.run === 'unseen' ? 'DING DONG! You were seen: the Never seen challenge is lost!' : 'DING DONG! The alarm! More soldiers, and the gate is barred!', 3.2);
}
function updateAlarm(g) {
    const gi = g.giant;
    for (const b of g.buildings) {
        if (!b.bell || b.bell.rung || b.downT >= 0)
            continue;
        const bx = b.x + b.w / 2, d = Math.abs(gi.x - bx);
        if (gi.x < bx && d < BELL_RANGE + 360)
            teach(g, 'bell', 'The alarm bell! Go INVISIBLE (L) to sneak past it!', bx);
        if (d < BELL_RANGE && !gi.invisible) {
            if (b.bell.seen === 0)
                emit(g, 'bellWarn', bx, GROUND - b.h);
            b.bell.seen += DT;
            if (b.bell.seen >= BELL_TIME)
                ringAlarm(g, b);
        }
        else
            b.bell.seen = Math.max(0, b.bell.seen - DT * 0.5);
    }
    // the things to know as they come into view
    const hay = g.things.find((t) => t.kind === 'hay' && t.state === 'ground');
    if (hay && hay.x - gi.x < 380 && hay.x > gi.x)
        teach(g, 'hay', 'A hay wagon! GRAB it (K) and throw it at the gate!', hay.x);
    if (gate(g).downT < 0 && gi.x > GATE_X - 420)
        teach(g, 'gate', 'The gate is iron-bound! THROW carts and rocks at it!', GATE_X);
}
// ---- one step ------------------------------------------------------------------------------------------------------
export function step(g, keys) {
    g.events.length = 0;
    if (g.phase === 'won' || g.phase === 'lost') {
        g.prev = { ...keys };
        return;
    }
    g.t += DT;
    updateGiant(g, keys);
    updateThings(g);
    updateFoes(g);
    updateShots(g);
    updateGems(g);
    updateBoss(g);
    updatePieces(g);
    if (g.phase === 'town' && g.level === 'town')
        updateAlarm(g);
    if (g.phase === 'town' && g.level === 'castle' && gate(g).downT < 0 && g.giant.x > GATE_X - 600)
        teach(g, 'drawbridge', 'The drawbridge! GRAB (K) its chains and PULL it down!', GATE_X);
    for (const b of g.buildings) {
        b.hitT = Math.max(0, b.hitT - DT);
        if (b.downT >= 0)
            b.downT += DT;
    }
    for (const fi of g.fires)
        fi.t -= DT;
    g.fires = g.fires.filter((fi) => fi.t > 0);
    if (g.phase === 'town') {
        g.spawnT -= DT;
        if (g.spawnT <= 0) {
            g.spawnT = 7;
            const near = g.foes.filter((f) => f.state === 'march' && Math.abs(f.x - g.giant.x) < 1600).length;
            if (near < 5) {
                let x = g.cam + VIEW_W + 60;
                if (gate(g).downT < 0 && x > GATE_X - 40)
                    x = g.cam - 60;
                addFoe(g, rand(g) < 0.5 ? 'pike' : 'musket', x, x > g.giant.x ? -1 : 1);
            }
        }
        if (gate(g).downT >= 0 && g.giant.x > ARENA_L + 380)
            startBoss(g);
    }
    const camTarget = g.phase === 'boss' ? ARENA_L : clamp(g.giant.x - VIEW_W * 0.35, 0, ARENA_L);
    g.cam += (camTarget - g.cam) * Math.min(1, DT * 5);
    g.shake = Math.max(0, g.shake - DT * 30);
    if (g.banner) {
        g.banner.t -= DT;
        if (g.banner.t <= 0)
            g.banner = null;
    }
    if (g.giant.hp <= 0 && (g.phase === 'town' || g.phase === 'boss')) {
        g.phase = 'lost';
        g.endT = g.t;
        emit(g, 'lose', g.giant.x, g.giant.y);
    }
    g.prev = { ...keys };
}
