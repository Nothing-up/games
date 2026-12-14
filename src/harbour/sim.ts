/**
 * The Harbour: the brothers' level (28 November 2026). The eight-year-old picked a harbour for the Rock Giant's next
 * place; here both brothers play at once on one screen. The big one is Rumble the Rock Giant on the docks (keys,
 * gamepad or the touch buttons): punch the soldiers, smash the warehouse, the crane and the lighthouse, and throw crates
 * and rocks out to sea at the ships. The little one is Inky in the water (taps): tap a ship to sink it, tap a
 * cannonball flying at the giant to swat it back at the ships. Together they beat the Admiral's flagship.
 *
 * The second round (28 November, Justin: "all that you can"), so the brothers' level has what the solo games have:
 * - Inky's SUPER ROAR: swats, slaps, plucks, golden sailors and team-ups fill eight bubbles; full, a tap on Inky sinks
 *   the little ships, swats every cannonball in flight back out to sea and rocks the flagship;
 * - SWISH TO THROW: crates and barrels that land in the sea float. A tap on one and Inky's arm holds it up; a swish (the
 *   engine's drag) throws it that way, a long swish is a SUPER THROW, and a plain tap throws it at the nearest ship. A
 *   swish back towards the dock passes it to the giant. A swish straight after a swat aims that cannonball.
 * - GOLDEN SAILORS on some ships: knocked into the sea (a tap on his ship, or the ship sinking), he swims home and his
 *   gold gem goes up to the giant;
 * - the giant's CHARGED PUNCH (hold punch, let go: punts a crate off the dock all the way to the ships) and the
 *   GROUND-POUND (punch in the air: a wide stomp, cracks what is near, and a wave that rocks the boats by the quay);
 * - TEAM-UPS: the giant and Inky hitting the same ship within TEAM_GAP seconds of each other, or a thing the giant threw
 *   that Inky catches from the sea and throws: a bigger crash (a little ship sinks at once), counted for the end;
 * - starfish at the end, for a win only and only those won: one for saving the harbour, one for teamwork, one for style.
 *
 * The house rules for children's games hold: nobody is hurt for real (soldiers run home, sailors swim off), and only the
 * giant can lose (Inky cannot). Playing alone works too: if nobody taps for a while, Inky helps on his own.
 *
 * Pure and repeatable: chance only from the seeded rng, time only from fixed steps, input only from what is recorded
 * (keys, taps, the finger's place and the flings).
 */
import type { Rng } from '../engine/rng.ts';
import { assistScale, type AssistLevel } from '../engine/assist.ts';

export const W = 1280, H = 720;
export const GROUND = 560;
export const DOCK_EDGE = 690;
export const SEA_Y = 586;
export const GIANT_W = 100, GIANT_H = 180;
export const INKY = { x: 1190, y: 676 };
const GRAV = 1500;
export const DT = 1 / 60;

export interface Keys { left: boolean; right: boolean; jump: boolean; punch: boolean; grab: boolean }
export const NO_KEYS: Keys = { left: false, right: false, jump: false, punch: false, grab: false };
export interface Tap { x: number; y: number }
/** A drag let go of: up at (x, y), having moved (dx, dy) (the engine's Fling). */
export interface Swish { x: number; y: number; dx: number; dy: number }
/** The finger: where it is held now (null when up), and the swishes let go of this step. */
export interface Drag { point: Tap | null; flings: readonly Swish[] }
const NO_DRAG: Drag = { point: null, flings: [] };

export type ThingKind = 'crate' | 'barrel' | 'rock' | 'soldier';
export interface Thing {
  id: number; kind: ThingKind; x: number; y: number; vx: number; vy: number; r: number;
  /** 'float': bobbing in the sea for Inky to catch; 'inky': held up in one of Inky's arms. */
  state: 'ground' | 'held' | 'flying' | 'float' | 'inky';
  harmful: boolean; angle: number; spin: number; dead: boolean;
  /** Who threw it last. */
  by: 'giant' | 'inky' | null;
  /** A thing the giant threw that Inky caught from the sea: its hit is a team-up. */
  passed: boolean;
  /** A super throw: hits twice as hard. */
  big: boolean;
  floatT: number;
  /** An aimed throw (Inky's, or the charged punch's punt): the ship it is aimed at, which it alone can hit while afloat. */
  aimAt?: number;
}
export type BuildingKind = 'warehouse' | 'crane' | 'lighthouse';
export interface Building { id: number; kind: BuildingKind; x: number; w: number; h: number; hp: number; max: number; hitT: number; downT: number }
export interface Foe { id: number; kind: 'pike' | 'musket'; x: number; y: number; vx: number; vy: number; state: 'march' | 'flying' | 'flee' | 'swim'; cool: number; face: 1 | -1; t: number; pokeT: number; dead: boolean; golden?: boolean }
export type ShipKind = 'rowboat' | 'gunboat' | 'flagship';
export interface Ship {
  id: number; kind: ShipKind; x: number; stopX: number; hp: number; max: number; cool: number; launchT: number;
  state: 'sail' | 'stop' | 'leave' | 'sinking' | 'gone'; sinkT: number; landed: boolean; t: number; hitT: number;
  /** A golden sailor on deck: his gem is treasure for the giant. */
  golden: boolean;
  /** When each brother last hit it, and when its last team-up was. */
  giantAt: number; inkyAt: number; teamAt: number;
}
export interface Shot { id: number; kind: 'ball' | 'bullet'; x: number; y: number; vx: number; vy: number; dmg: number; swatted: boolean; dead: boolean; big?: boolean }
export interface Arm { busy: number; tx: number; ty: number; kind: 'idle' | 'slap' | 'swat' | 'grab' | 'gem' | 'hold'; t: number }
export interface Gem { id: number; x: number; y: number; vx: number; vy: number; t: number; dead: boolean; gold?: boolean }
export interface Splash { x: number; s: number }
export interface HarbourEvent { type: string; x: number; y: number; big?: number }

export interface Harbour {
  t: number; phase: 'waves' | 'boss' | 'won' | 'lost'; wave: number; nextId: number; endT: number;
  giant: {
    x: number; y: number; vx: number; vy: number; face: 1 | -1; onGround: boolean; hp: number; max: number; punchT: number; punchHit: boolean;
    throwT: number; hurtT: number; walk: number; holding: Thing | null; landT: number;
    /** How long punch has been held (a charged punch at CHARGE_TIME), whether this punch is the charged one, and diving down. */
    chargeT: number; charged: boolean; pound: boolean;
  };
  things: Thing[]; buildings: Building[]; foes: Foe[]; ships: Ship[]; shots: Shot[]; gems: Gem[];
  arms: Arm[]; lastTap: number; autoT: number; lastKey: number;
  spawnT: number; crateT: number; waveT: number; reachedBoss: boolean; assist: AssistLevel;
  shake: number; banner: { text: string; t: number } | null; events: HarbourEvent[]; prev: Keys;
  /** Inky's roar, 0 to ROAR_FULL; when it filled; the super roar's blast still going. */
  roar: number; roarFullAt: number; superT: number;
  /** A floating thing held up in one of Inky's arms: which, which arm, for how long, and whether the finger is up yet. */
  hold: { id: number; arm: number; t: number; up: boolean } | null;
  /** The last cannonball a tap swatted, so a swish straight after can aim it. */
  lastSwat: { id: number; t: number; x: number; y: number } | null;
  /** Seconds since the win, while the starfish pop in (the end card waits for CELEBRATE). */
  celebT: number;
  /** Starfish won (only at a win): one for the harbour, one for teamwork, one for style. */
  starfish: number;
  /** for the playtest report */
  stats: {
    sunk: number; swatted: number; taps: number; autoHelps: number; giantAuto: number; smashed: number; thrownHits: number;
    teamUps: number; superRoars: number; flings: number; superThrows: number; inkyThrowHits: number; golden: number; charged: number; pounds: number; passes: number;
  };
}

const THING_R: Record<ThingKind, number> = { crate: 24, barrel: 20, rock: 26, soldier: 18 };
/** How hard a thrown thing hits a ship. */
const THING_DMG: Record<ThingKind, number> = { crate: 10, barrel: 9, rock: 13, soldier: 8 };
const SHIP: Record<ShipKind, { hp: number; w: number; h: number; speed: number }> = {
  rowboat: { hp: 1, w: 110, h: 40, speed: 120 },
  gunboat: { hp: 3, w: 170, h: 120, speed: 80 },
  flagship: { hp: 300, w: 300, h: 230, speed: 115 },
};
/** The waves before the flagship: [gunboats, rowboats]. */
export const WAVES: [number, number][] = [[2, 1], [3, 2], [4, 2], [4, 3]];
/** Seconds with no tap before Inky helps on his own. */
export const AUTO_AFTER = 6;
/** Seconds with no key before the giant plays himself (so the little brother can play alone, and cannot lose). */
export const GIANT_AUTO_AFTER = 8;
/** Bubbles in Inky's roar; full, a tap on Inky is the super roar. */
export const ROAR_FULL = 8;
/** Both brothers hitting the same ship within this many seconds is a team-up. */
export const TEAM_GAP = 1.5;
/** A swish this long (game units) is a super throw. */
export const SUPER_FLING = 260;
/** Hold punch this long, then let go, for the charged punch. */
export const CHARGE_TIME = 0.6;
/** A tap on a floating thing: Inky holds it up this long, then throws it at the nearest ship (unless swished first). */
export const HOLD_TAP = 0.35;
/** The finger held down on a held thing this long with no swish: Inky throws it anyway. */
export const HOLD_MAX = 2.5;
/** How long a crate or barrel floats before it sinks. */
export const FLOAT_LIFE = 9;
/** Seconds of starfish and cheering after the flagship has gone, before the end card. */
export const CELEBRATE = 4;
/** Team-ups for the teamwork starfish. */
export const TEAM_STAR = 3;
/** One ship in this many has a golden sailor. */
const GOLDEN_ONE_IN = 5;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sign = (v: number): 1 | -1 => (v < 0 ? -1 : 1);
const emit = (g: Harbour, type: string, x: number, y: number, big?: number) => { g.events.push({ type, x, y, big }); };
const say = (g: Harbour, text: string, t = 2.6) => { g.banner = { text, t }; };

export function shipBox(s: Ship) {
  const d = SHIP[s.kind];
  const sink = s.state === 'sinking' ? Math.min(1, s.sinkT / 1.6) * d.h : 0;
  return { x0: s.x - d.w / 2, x1: s.x + d.w / 2, y0: SEA_Y - d.h + 14 + sink, y1: SEA_Y + 16 };
}
const afloat = (s: Ship) => s.state !== 'sinking' && s.state !== 'gone';
/** A ship in sight, that a throw can reach. */
const inSight = (s: Ship) => afloat(s) && s.x < W - 20;

function addThing(g: Harbour, kind: ThingKind, x: number, y = GROUND - THING_R[kind], state: Thing['state'] = 'ground'): Thing {
  const t: Thing = { id: g.nextId++, kind, x, y, vx: 0, vy: 0, r: THING_R[kind], state, harmful: false, angle: 0, spin: 0, dead: false, by: null, passed: false, big: false, floatT: 0 };
  g.things.push(t);
  return t;
}
function addFoe(g: Harbour, rng: Rng, kind: Foe['kind'], x: number, face: 1 | -1) {
  g.foes.push({ id: g.nextId++, kind, x, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 1 + rng.next() * 2, face, t: rng.next() * 5, pokeT: 0, dead: false });
}
function addShip(g: Harbour, rng: Rng, kind: ShipKind) {
  const d = SHIP[kind];
  // ships stop short of Inky in the corner, so the little brother can always see him
  const stopX = kind === 'rowboat' ? DOCK_EDGE + 70 : kind === 'flagship' ? 950 : 800 + rng.next() * 220;
  const golden = kind !== 'flagship' && rng.next() < 1 / GOLDEN_ONE_IN;
  g.ships.push({ id: g.nextId++, kind, x: W + d.w, stopX, hp: d.hp, max: d.hp, cool: 2.5 + rng.next() * 2, launchT: 9, state: 'sail', sinkT: 0, landed: false, t: 0, hitT: 0, golden, giantAt: -99, inkyAt: -99, teamAt: -99 });
}

export function newHarbour(rng: Rng, opts: { checkpoint?: boolean; assist?: AssistLevel } = {}): Harbour {
  const g: Harbour = {
    t: 0, phase: 'waves', wave: 0, nextId: 1, endT: 0,
    giant: { x: 200, y: GROUND, vx: 0, vy: 0, face: 1, onGround: true, hp: 100, max: 100, punchT: 0, punchHit: true, throwT: 0, hurtT: 0, walk: 0, holding: null, landT: -9, chargeT: 0, charged: false, pound: false },
    things: [], buildings: [], foes: [], ships: [], shots: [], gems: [],
    arms: [0, 1, 2].map(() => ({ busy: 0, tx: INKY.x, ty: INKY.y, kind: 'idle' as const, t: 0 })),
    lastTap: 0, autoT: 0, lastKey: 0, spawnT: 5, crateT: 6, waveT: 2.5, reachedBoss: false, assist: opts.assist ?? 0,
    shake: 0, banner: null, events: [], prev: { ...NO_KEYS },
    roar: 0, roarFullAt: -99, superT: 0, hold: null, lastSwat: null, celebT: 0, starfish: 0,
    stats: { sunk: 0, swatted: 0, taps: 0, autoHelps: 0, giantAuto: 0, smashed: 0, thrownHits: 0, teamUps: 0, superRoars: 0, flings: 0, superThrows: 0, inkyThrowHits: 0, golden: 0, charged: 0, pounds: 0, passes: 0 },
  };
  g.buildings.push(
    { id: g.nextId++, kind: 'warehouse', x: 300, w: 170, h: 150, hp: 4, max: 4, hitT: 0, downT: -1 },
    { id: g.nextId++, kind: 'crane', x: 500, w: 90, h: 260, hp: 4, max: 4, hitT: 0, downT: -1 },
    { id: g.nextId++, kind: 'lighthouse', x: 612, w: 64, h: 300, hp: 6, max: 6, hitT: 0, downT: -1 },
  );
  for (const [k, x] of [['crate', 110], ['crate', 250], ['barrel', 420], ['rock', 470], ['crate', 590]] as [ThingKind, number][]) addThing(g, k, x);
  if (opts.checkpoint) {
    g.wave = WAVES.length;
    for (const b of g.buildings) { b.hp = 0; b.downT = 99; }
    for (const [k, x] of [['rock', 360], ['crate', 540], ['rock', 620]] as [ThingKind, number][]) addThing(g, k, x);
    startBoss(g, rng);
  } else say(g, 'Save the harbour together!', 3.5);
  return g;
}

function startBoss(g: Harbour, rng: Rng) {
  g.phase = 'boss';
  g.reachedBoss = true;
  g.giant.hp = g.giant.max;
  addShip(g, rng, 'flagship');
  say(g, "The Admiral's flagship!", 3);
  emit(g, 'bossIntro', W - 200, SEA_Y);
}

/** Inky's roar fills; the moment it is full he glows and the narrator says so. */
function addRoar(g: Harbour, n: number) {
  if (g.roar >= ROAR_FULL || (g.phase !== 'waves' && g.phase !== 'boss')) return;
  g.roar = Math.min(ROAR_FULL, g.roar + n);
  if (g.roar >= ROAR_FULL) { g.roarFullAt = g.t; emit(g, 'roarReady', INKY.x, INKY.y - 200); }
}

// ---- the giant -----------------------------------------------------------------------------------------------------
function hurt(g: Harbour, dmg: number, x: number) {
  const gi = g.giant;
  if (gi.hurtT > 0 || (g.phase !== 'waves' && g.phase !== 'boss')) return;
  if (g.phase === 'boss' && g.ships.some((s) => s.kind === 'flagship' && !afloat(s))) return;
  // on his own autopilot (nobody on the keys) the giant is gentle with himself: half the hurt, never below 10
  const auto = g.t - g.lastKey > GIANT_AUTO_AFTER;
  const d = Math.max(1, Math.round(dmg * assistScale(g.assist).hurt * (auto ? 0.5 : 1)));
  gi.hp = Math.max(auto ? Math.min(gi.hp, 10) : 0, gi.hp - d);
  gi.hurtT = 0.6;
  g.shake = Math.max(g.shake, 4 + d * 0.6);
  emit(g, 'hurt', x, gi.y - GIANT_H / 2, d);
}

function knock(g: Harbour, rng: Rng, f: Foe, dir: 1 | -1, far = 1) {
  f.state = 'flying';
  f.vx = dir * (420 + rng.next() * 220) * far;
  f.vy = -430 - rng.next() * 180;
  emit(g, 'knock', f.x, f.y - 30);
}

function damageBuilding(g: Harbour, rng: Rng, b: Building, d: number) {
  if (b.downT >= 0) return;
  b.hp -= d; b.hitT = 0.25;
  g.shake = Math.max(g.shake, 3);
  emit(g, 'crack', b.x + b.w / 2, GROUND - b.h / 2);
  if (b.hp > 0) return;
  b.hp = 0; b.downT = 0; g.stats.smashed++;
  g.shake = Math.max(g.shake, 11);
  emit(g, 'collapse', b.x + b.w / 2, GROUND - b.h / 2, b.w);
  for (let i = 0; i < 2; i++) addGem(g, rng, b.x + b.w * (0.3 + 0.4 * rng.next()), GROUND - b.h * 0.6, (rng.next() - 0.5) * 200);
  // rubble to throw: the lighthouse leaves its lamp-stone, the others a rock
  const t = addThing(g, 'rock', b.x + b.w / 2, GROUND - b.h, 'flying');
  t.vx = (rng.next() - 0.5) * 200;
  if (b.kind === 'lighthouse') say(g, 'The lighthouse is down!', 2);
}

function addGem(g: Harbour, rng: Rng, x: number, y: number, vx: number, gold = false) { g.gems.push({ id: g.nextId++, x, y, vx, vy: -320 - rng.next() * 200, t: 0, dead: false, gold }); }

/** A punch lands: the charged one reaches further, hits buildings harder and punts a crate off the dock to the ships. */
function doPunch(g: Harbour, rng: Rng) {
  const gi = g.giant;
  const big = gi.charged;
  const reach = big ? 200 : 140;
  const x0 = gi.face > 0 ? gi.x + 10 : gi.x - 10 - reach;
  const x1 = x0 + reach;
  let hit = false;
  for (const f of g.foes) {
    if (f.dead || f.state !== 'march') continue;
    if (f.x >= x0 && f.x <= x1) { knock(g, rng, f, gi.face, big ? 1.5 : 1); hit = true; }
  }
  for (const t of g.things) {
    if (t.dead || t.state !== 'ground' || t.x < x0 - t.r || t.x > x1 + t.r) continue;
    t.state = 'flying'; t.harmful = true; t.by = 'giant'; t.passed = false;
    t.vx = gi.face * (big ? 1050 : 760); t.vy = big ? -470 : -300; t.spin = gi.face * (big ? 14 : 9); t.big = big;
    // the charged punch is a punt: facing the sea, it is aimed at the nearest ship, all the way from the dock
    const target = big && gi.face > 0 ? g.ships.filter(inSight).sort((a, b) => a.x - b.x)[0] : undefined;
    if (target) {
      const b = shipBox(target);
      const v = aim(t.x, t.y, target.x, (b.y0 + b.y1) / 2, 0.55 + Math.abs(target.x - t.x) / 1500);
      t.vx = v.vx; t.vy = v.vy; t.aimAt = target.id;
    }
    hit = true;
  }
  let best: Building | null = null;
  for (const b of g.buildings) {
    if (b.downT >= 0 || b.x >= x1 || b.x + b.w <= x0) continue;
    if (!best || Math.abs(b.x + b.w / 2 - gi.x) < Math.abs(best.x + best.w / 2 - gi.x)) best = b;
  }
  if (best) { damageBuilding(g, rng, best, big ? 3 : 1); hit = true; }
  if (big && hit) g.shake = Math.max(g.shake, 12);
  emit(g, hit ? (big ? 'bigPunch' : 'punch') : 'whoosh', gi.x + gi.face * (big ? 150 : 110), gi.y - 100);
}

/** A ground-pound lands: a wide stomp that cracks what is near, and by the quay a wave that rocks the little boats. */
function poundLand(g: Harbour, rng: Rng) {
  const gi = g.giant;
  g.stats.pounds++;
  g.shake = Math.max(g.shake, 14); gi.landT = g.t;
  emit(g, 'pound', gi.x, GROUND);
  for (const f of g.foes) if (!f.dead && f.state === 'march' && Math.abs(f.x - gi.x) < 280) knock(g, rng, f, sign(f.x - gi.x));
  for (const b of g.buildings) if (b.downT < 0 && b.x < gi.x + 150 && b.x + b.w > gi.x - 150) damageBuilding(g, rng, b, 1);
  // crates and barrels near him hop up off the boards, ready to punch
  for (const t of g.things) if (t.state === 'ground' && Math.abs(t.x - gi.x) < 220 && t.kind !== 'soldier') { t.state = 'flying'; t.vy = -380; t.vx = sign(t.x - gi.x) * 40; t.harmful = false; }
  if (gi.x > DOCK_EDGE - 230) {
    emit(g, 'poundWave', DOCK_EDGE + 60, SEA_Y);
    for (const s of g.ships) if (afloat(s) && s.x - DOCK_EDGE < 300) hitShip(g, rng, s, 6, 'giant');
  }
}

function tryGrab(g: Harbour) {
  const gi = g.giant;
  let best: Thing | null = null;
  for (const t of g.things) {
    if (t.dead || t.state !== 'ground' || Math.abs(t.x - gi.x) > 140) continue;
    if (!best || Math.abs(t.x - gi.x) < Math.abs(best.x - gi.x)) best = t;
  }
  // a marching soldier can be picked up too (he lands on his feet and runs home)
  let soldier: Foe | null = null;
  const near = best ? Math.abs(best.x - gi.x) : Infinity;
  for (const f of g.foes) if (!f.dead && f.state === 'march' && Math.abs(f.x - gi.x) < Math.min(near, 130)) soldier = f;
  if (soldier) { soldier.dead = true; best = addThing(g, 'soldier', soldier.x); }
  if (!best) { emit(g, 'whoosh', gi.x, gi.y - 60); return; }
  best.state = 'held'; best.harmful = false;
  gi.holding = best;
  emit(g, 'grab', best.x, best.y);
}

function throwThing(g: Harbour) {
  const gi = g.giant;
  const t = gi.holding;
  if (!t) return;
  t.state = 'flying'; t.harmful = true; t.by = 'giant'; t.passed = false; t.big = false;
  t.x = gi.x + gi.face * 40; t.y = gi.y - GIANT_H - 5;
  // a high, long throw: from the dock's middle a rock reaches the ships
  t.vx = gi.face * 820 + gi.vx * 0.3; t.vy = -560; t.spin = gi.face * 10;
  gi.holding = null; gi.throwT = 0.3;
  emit(g, 'throw', t.x, t.y);
}

function updateGiant(g: Harbour, rng: Rng, keys: Keys) {
  const gi = g.giant;
  const press = (k: keyof Keys) => keys[k] && !g.prev[k];
  const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  gi.vx = move * 240 * (gi.holding ? 0.85 : 1) * (gi.punchT > 0 ? 0.35 : 1);
  if (move) gi.face = move > 0 ? 1 : -1;
  if (press('jump') && gi.onGround) { gi.vy = -560; gi.onGround = false; emit(g, 'jump', gi.x, gi.y); }
  gi.vy += GRAV * DT; gi.x += gi.vx * DT; gi.y += gi.vy * DT;
  if (gi.y >= GROUND) {
    if (!gi.onGround && gi.pound) poundLand(g, rng);
    else if (!gi.onGround && gi.vy > 350) {
      g.shake = Math.max(g.shake, 8); gi.landT = g.t;
      emit(g, 'stomp', gi.x, gi.y);
      for (const f of g.foes) if (!f.dead && f.state === 'march' && Math.abs(f.x - gi.x) < 170) knock(g, rng, f, sign(f.x - gi.x));
    }
    gi.y = GROUND; gi.vy = 0; gi.onGround = true; gi.pound = false;
  }
  gi.x = clamp(gi.x, 60, DOCK_EDGE - 40);
  gi.walk += Math.abs(gi.vx) * DT * 0.045;
  const startPunch = (charged: boolean) => { gi.punchT = charged ? 0.45 : 0.4; gi.punchHit = false; gi.charged = charged; emit(g, 'swing', gi.x, gi.y, charged ? 2 : 1); };
  if (press('punch') || press('grab')) {
    if (gi.holding) throwThing(g);
    // punch in the air: dive down in a ground-pound
    else if (press('punch') && !gi.onGround && !gi.pound) { gi.pound = true; gi.vy = 1050; emit(g, 'dive', gi.x, gi.y); }
    else if (press('punch') && gi.punchT <= 0) startPunch(false);
    else if (press('grab')) tryGrab(g);
  }
  // hold punch to charge, let go for the big one (counted from the press, so the first punch is part of the wind-up)
  if (keys.punch && gi.onGround && !gi.holding) {
    gi.chargeT += DT;
    if (gi.chargeT >= CHARGE_TIME && gi.chargeT - DT < CHARGE_TIME) emit(g, 'charged', gi.x, gi.y - GIANT_H);
  } else if (!keys.punch) {
    if (gi.chargeT >= CHARGE_TIME && gi.onGround && !gi.holding) { startPunch(true); g.stats.charged++; }
    gi.chargeT = 0;
  }
  if (gi.punchT > 0) {
    gi.punchT -= DT;
    const hitAt = gi.charged ? 0.27 : 0.25;
    if (!gi.punchHit && gi.punchT <= hitAt) { gi.punchHit = true; doPunch(g, rng); }
  }
  gi.throwT = Math.max(0, gi.throwT - DT);
  gi.hurtT = Math.max(0, gi.hurtT - DT);
}

// ---- ships, team-ups, golden sailors -------------------------------------------------------------------------------
/**
 * A ship is hit. `how` is whose hit it was; the other brother's hit on the same ship within TEAM_GAP (or a `pass`, a
 * thing the giant threw that Inky caught and threw) makes it a TEAM-UP: a bigger crash, and a little ship sinks at once.
 */
function hitShip(g: Harbour, rng: Rng, s: Ship, dmg: number, how: 'giant' | 'inky', o: { pass?: boolean; big?: boolean; noTeam?: boolean } = {}) {
  if (!afloat(s)) return;
  const other = how === 'giant' ? s.inkyAt : s.giantAt;
  if (how === 'giant') s.giantAt = g.t; else s.inkyAt = g.t;
  const team = !o.noTeam && (o.pass || g.t - other < TEAM_GAP) && g.t - s.teamAt > TEAM_GAP;
  const flag = s.kind === 'flagship';
  let d = dmg * (o.big ? 2 : 1);
  if (team) {
    s.teamAt = g.t; g.stats.teamUps++;
    if (o.pass) g.stats.passes++;
    d += flag ? 15 : 0;
    g.shake = Math.max(g.shake, 14);
    emit(g, 'teamUp', s.x, SEA_Y - 150, g.stats.teamUps);
    addRoar(g, 2);
  }
  s.hp -= flag ? d : team ? s.hp : o.big ? 2 : 1;
  s.hitT = 0.25;
  g.shake = Math.max(g.shake, flag ? 6 : 4);
  emit(g, 'shipHit', s.x, SEA_Y - 60, d);
  if (s.hp > 0) return;
  s.hp = 0; s.state = 'sinking'; s.sinkT = 0; g.stats.sunk++;
  emit(g, flag ? 'flagshipDown' : 'sink', s.x, SEA_Y, how === 'inky' ? 1 : 0);
  if (how === 'inky') addRoar(g, 1);
  if (s.golden) goldenOff(g, rng, s);
  // a sunk gunboat's treasure: Inky tosses a gem up onto the dock for his brother, and a barrel bobs up to throw
  if (s.kind === 'gunboat') {
    addGem(g, rng, DOCK_EDGE - 30, SEA_Y - 40, -260 - rng.next() * 200); emit(g, 'gemToss', DOCK_EDGE, SEA_Y);
    if (g.phase === 'boss' || rng.next() < 0.5) addFloat(g, 'barrel', clamp(s.x - 30, DOCK_EDGE + 40, W - 60));
  }
  if (flag) {
    // won the moment it goes down: what is still flying splashes harmlessly, the soldiers run home
    g.shake = 22; say(g, 'GLUG GLUG! The flagship sinks!', 3);
    for (const sh of g.shots) sh.dead = true;
    for (const f of g.foes) if (f.state === 'march') { f.state = 'flee'; f.face = -1; f.vx = -170; }
    for (const o2 of g.ships) if (o2 !== s && afloat(o2)) o2.state = 'leave';
    if (g.hold) dropHold(g);
  }
}

/** The golden sailor goes into the sea and swims home; his gold gem goes up to the giant, and Inky's roar fills. */
function goldenOff(g: Harbour, rng: Rng, s: Ship) {
  s.golden = false;
  g.stats.golden++;
  g.foes.push({ id: g.nextId++, kind: 'pike', x: s.x + 30, y: SEA_Y + 6, vx: 70, vy: 0, state: 'swim', cool: 0, face: 1, t: 0, pokeT: 0, dead: false, golden: true });
  addGem(g, rng, DOCK_EDGE - 40, SEA_Y - 60, -300 - rng.next() * 200, true);
  emit(g, 'golden', s.x, SEA_Y - 90);
  addRoar(g, 2);
}

function addFloat(g: Harbour, kind: 'crate' | 'barrel', x: number) {
  const t = addThing(g, kind, x, SEA_Y - 4, 'float');
  emit(g, 'floatUp', t.x, t.y);
  return t;
}

// ---- things, soldiers, shots ---------------------------------------------------------------------------------------
function updateThings(g: Harbour, rng: Rng) {
  const gi = g.giant;
  for (const t of g.things) {
    if (t.dead) continue;
    if (t.state === 'held') { t.x = gi.x; t.y = gi.y - GIANT_H - t.r + 12; t.angle = 0; continue; }
    if (t.state === 'inky') continue; // updateInky moves it
    if (t.state === 'float') {
      // bobbing out to sea, slowly; after a while it sinks
      t.floatT += DT; t.x = Math.min(W - 40, t.x + 10 * DT); t.y = SEA_Y - 4; t.angle = Math.sin(t.floatT * 2 + t.id) * 0.15;
      if (t.floatT > FLOAT_LIFE) { t.dead = true; emit(g, 'bubble', t.x, SEA_Y); }
      continue;
    }
    if (t.state === 'ground') { t.x += t.vx * DT; t.vx *= 0.9; if (t.x > DOCK_EDGE - t.r) { t.state = 'flying'; t.vy = 0; } continue; }
    t.vy += GRAV * DT; t.x += t.vx * DT; t.y += t.vy * DT; t.angle += t.spin * DT;
    if (t.harmful) {
      for (const f of g.foes) {
        if (f.dead || f.state !== 'march' || t.kind === 'soldier') continue;
        if (Math.abs(f.x - t.x) < t.r + 22 && t.y > f.y - 70) knock(g, rng, f, sign(t.vx));
      }
      for (const s of g.ships) {
        if (!afloat(s)) continue;
        const b = shipBox(s);
        if (t.aimAt !== undefined && t.aimAt !== s.id && g.ships.some((x) => x.id === t.aimAt && afloat(x))) continue;
        if (t.x > b.x0 && t.x < b.x1 && t.y > b.y0 && t.y < b.y1) {
          const inky = t.by === 'inky';
          t.aimAt = undefined;
          hitShip(g, rng, s, THING_DMG[t.kind], inky ? 'inky' : 'giant', { pass: inky && t.passed, big: t.big });
          if (inky) g.stats.inkyThrowHits++; else g.stats.thrownHits++;
          emit(g, 'clang', t.x, t.y, THING_DMG[t.kind] * (t.big ? 2 : 1));
          t.harmful = false; t.vx *= -0.25; t.vy = -200; t.passed = false; t.big = false;
        }
      }
      for (const b of g.buildings) {
        // an aimed throw sails over the buildings to its ship
        if (b.downT >= 0 || !t.harmful || t.aimAt !== undefined || t.x < b.x || t.x > b.x + b.w || t.y < GROUND - b.h) continue;
        damageBuilding(g, rng, b, 2);
        t.harmful = false; t.vx *= -0.2;
      }
    }
    // over the water: a splash; a rock sinks, a crate or barrel floats for Inky (a thrown soldier swims home)
    if (t.x > DOCK_EDGE && t.y > SEA_Y && t.vy > 0) {
      emit(g, 'splash', t.x, SEA_Y, t.kind === 'rock' ? 2 : 1);
      if (t.kind === 'soldier') { t.dead = true; g.foes.push({ id: g.nextId++, kind: 'pike', x: t.x, y: SEA_Y + 6, vx: 70, vy: 0, state: 'swim', cool: 0, face: 1, t: 0, pokeT: 0, dead: false }); }
      else if (t.kind === 'rock' || t.x > W - 30) t.dead = true;
      else {
        // the giant's throw that missed: if Inky catches it and throws it, that is a pass, and its hit a team-up
        t.state = 'float'; t.floatT = 0; t.y = SEA_Y - 4; t.vx = 0; t.vy = 0; t.spin = 0; t.harmful = false; t.aimAt = undefined;
        t.passed = t.by === 'giant'; t.big = false;
        emit(g, 'floatUp', t.x, t.y);
      }
      continue;
    }
    if (t.x <= DOCK_EDGE && t.y >= GROUND - t.r) {
      t.y = GROUND - t.r;
      if (t.kind === 'soldier') {
        t.dead = true;
        g.foes.push({ id: g.nextId++, kind: 'pike', x: t.x, y: GROUND, vx: -170, vy: 0, state: 'flee', cool: 0, face: -1, t: 0, pokeT: 0, dead: false });
        emit(g, 'land', t.x, GROUND);
        continue;
      }
      if (t.vy > 250) { t.vy *= -0.3; t.vx *= 0.6; emit(g, 'thud', t.x, t.y); }
      else { t.vy = 0; t.state = 'ground'; t.harmful = false; t.angle = 0; t.spin = 0; t.by = null; t.big = false; t.aimAt = undefined; }
    }
    if (t.x < -80 || t.x > W + 80) t.dead = true;
  }
  g.things = g.things.filter((t) => !t.dead);
  // cargo keeps coming: a net of crates drops from the sky when the dock runs short
  g.crateT -= DT;
  const throwables = g.things.filter((t) => t.state === 'ground' || t.state === 'held').length;
  if (throwables < 3 && g.crateT <= 0) {
    addThing(g, rng.next() < 0.4 ? 'rock' : 'crate', 100 + rng.next() * (DOCK_EDGE - 220), -40, 'flying');
    emit(g, 'cargo', 0, 0);
    g.crateT = 4;
  }
}

function lob(g: Harbour, sx: number, sy: number, tx: number, dmg: number) {
  const T = 1.05 + Math.abs(tx - sx) / 1400;
  const vx = (tx - sx) / T;
  const vy = (GROUND - 40 - sy - 0.5 * GRAV * T * T) / T;
  g.shots.push({ id: g.nextId++, kind: 'ball', x: sx, y: sy, vx, vy, dmg, swatted: false, dead: false });
  emit(g, 'boom', sx, sy);
}

function updateFoes(g: Harbour, rng: Rng) {
  const gi = g.giant;
  for (const f of g.foes) {
    if (f.dead) continue;
    f.t += DT; f.cool -= DT; f.pokeT = Math.max(0, f.pokeT - DT);
    if (f.state === 'swim') { f.x += f.vx * DT; if (f.x > W + 40) f.dead = true; continue; }
    if (f.state === 'flying') {
      f.vy += GRAV * DT; f.x += f.vx * DT; f.y += f.vy * DT;
      if (f.x > DOCK_EDGE && f.y > SEA_Y) { f.state = 'swim'; f.y = SEA_Y + 6; f.vx = 70; emit(g, 'splash', f.x, SEA_Y, 1); continue; }
      if (f.y >= GROUND && f.x <= DOCK_EDGE) { f.y = GROUND; f.state = 'flee'; f.face = -1; f.vx = -170; emit(g, 'land', f.x, f.y); }
      continue;
    }
    if (f.state === 'flee') { f.x += f.vx * DT; if (f.x < -60) f.dead = true; continue; }
    const dx = gi.x - f.x, dist = Math.abs(dx);
    f.face = sign(dx);
    if (f.kind === 'pike') {
      if (dist > 75) f.x += f.face * 75 * DT;
      else if (f.cool <= 0) { f.cool = 1.3; f.pokeT = 0.3; hurt(g, 3, f.x); emit(g, 'poke', f.x, f.y - 40); }
    } else {
      if (dist < 260) f.x -= f.face * 60 * DT; else if (dist > 460) f.x += f.face * 70 * DT;
      f.x = clamp(f.x, -40, DOCK_EDGE - 20);
      if (f.cool <= 0 && dist < 650) {
        f.cool = 3.8;
        g.shots.push({ id: g.nextId++, kind: 'bullet', x: f.x + f.face * 24, y: GROUND - 46, vx: f.face * 600, vy: 0, dmg: 3, swatted: false, dead: false });
        emit(g, 'bang', f.x, GROUND - 46);
      }
    }
  }
  g.foes = g.foes.filter((f) => !f.dead);
  // soldiers march in from the town while the waves last
  if (g.phase === 'waves') {
    g.spawnT -= DT;
    if (g.spawnT <= 0) {
      g.spawnT = 7;
      if (g.foes.filter((f) => f.state === 'march').length < 3) addFoe(g, rng, rng.next() < 0.7 ? 'pike' : 'musket', -30, 1);
    }
  }
}

function updateShots(g: Harbour, rng: Rng) {
  const gi = g.giant;
  for (const s of g.shots) {
    if (s.dead) continue;
    const ball = s.kind === 'ball';
    if (ball) s.vy += GRAV * DT;
    s.x += s.vx * DT; s.y += s.vy * DT;
    if (s.swatted) {
      // a swatted ball flies back out to sea and may hit a ship
      for (const sh of g.ships) {
        if (!afloat(sh)) continue;
        const b = shipBox(sh);
        if (s.x > b.x0 && s.x < b.x1 && s.y > b.y0 && s.y < b.y1) { s.dead = true; hitShip(g, rng, sh, 12, 'inky', { big: s.big }); emit(g, 'blast', s.x, s.y); break; }
      }
      if (!s.dead && (s.y > SEA_Y + 20 || s.x > W + 60)) { s.dead = true; emit(g, 'splash', s.x, SEA_Y, 1); }
      continue;
    }
    if (Math.abs(s.x - gi.x) < GIANT_W / 2 + 8 && s.y > gi.y - GIANT_H && s.y < gi.y) {
      s.dead = true; hurt(g, s.dmg, s.x); emit(g, ball ? 'blast' : 'ping', s.x, s.y);
      continue;
    }
    if (!ball) { if (s.x < -40 || s.x > DOCK_EDGE + 60) s.dead = true; continue; }
    if (s.y >= GROUND - 4 && s.x <= DOCK_EDGE) {
      s.dead = true;
      if (gi.y > GROUND - 40 && Math.abs(gi.x - s.x) < 60) hurt(g, Math.round(s.dmg * 0.4), s.x);
      emit(g, 'blast', s.x, GROUND);
    } else if (s.y > SEA_Y + 20) { s.dead = true; emit(g, 'splash', s.x, SEA_Y, 1); }
  }
  g.shots = g.shots.filter((s) => !s.dead);
}

function updateShips(g: Harbour, rng: Rng) {
  const gi = g.giant;
  for (const s of g.ships) {
    s.t += DT; s.hitT = Math.max(0, s.hitT - DT);
    if (s.state === 'gone') continue;
    if (s.state === 'sinking') { s.sinkT += DT; if (s.sinkT > (s.kind === 'flagship' ? 3 : 1.8)) s.state = 'gone'; continue; }
    const d = SHIP[s.kind];
    if (s.state === 'sail') {
      s.x -= d.speed * DT;
      if (s.x <= s.stopX) { s.x = s.stopX; s.state = 'stop'; }
      continue;
    }
    if (s.state === 'leave') { s.x += d.speed * DT; if (s.x > W + d.w) s.state = 'gone'; continue; }
    s.cool -= DT;
    if (s.kind === 'rowboat') {
      if (!s.landed) {
        s.landed = true;
        addFoe(g, rng, 'pike', DOCK_EDGE - 20, -1);
        addFoe(g, rng, rng.next() < 0.7 ? 'pike' : 'musket', DOCK_EDGE - 50, -1);
        emit(g, 'landing', DOCK_EDGE, GROUND);
        s.cool = 1.5;
      } else if (s.cool <= 0) s.state = 'leave';
    } else if (s.kind === 'gunboat') {
      if (s.cool <= 0) { s.cool = 4.2 + rng.next() * 1.5; lob(g, s.x - 40, SEA_Y - 70, gi.x, 9); }
    } else {
      // the flagship: a broadside of three at the giant, and every so often a rowboat of soldiers
      if (s.cool <= 0) {
        // spread wide, so there is always a gap to step into
        s.cool = s.hp < s.max / 2 ? 5 : 6;
        for (const off of [-170, 0, 170]) lob(g, s.x - 120 + off * 0.3, SEA_Y - 120, clamp(gi.x + off, 60, DOCK_EDGE - 40), 7);
      }
      s.launchT -= DT;
      if (s.launchT <= 0) { s.launchT = 11; addShip(g, rng, 'rowboat'); }
    }
  }
  g.ships = g.ships.filter((s) => s.state !== 'gone' || s.kind === 'flagship');
}

// ---- Inky ----------------------------------------------------------------------------------------------------------
function freeArm(g: Harbour): Arm | null { return g.arms.find((a) => a.busy <= 0) || null; }
/** Is this point on Inky himself (his head out of the water)? */
export const onInky = (p: Tap) => ((p.x - INKY.x) / 120) ** 2 + ((p.y - (INKY.y - 40)) / 110) ** 2 < 1;
export const roarFull = (g: Harbour) => g.roar >= ROAR_FULL;

/**
 * Inky full of roar, tapped: he roars so hard that every cannonball in flight is swatted back out to sea, the little
 * ships in sight go down, the soldiers by the quay hop into the water (and swim home), and the flagship reels.
 */
function superRoar(g: Harbour, rng: Rng) {
  g.roar = 0; g.superT = 1.6; g.stats.superRoars++;
  g.shake = Math.max(g.shake, 20);
  emit(g, 'superRoar', INKY.x, INKY.y - 120);
  for (const s of g.shots) {
    if (s.dead || s.swatted) continue;
    if (s.kind === 'bullet') { s.dead = true; continue; }
    s.swatted = true; s.vx = 650 + rng.next() * 250; s.vy = -420 - rng.next() * 120;
    g.stats.swatted++;
    emit(g, 'swat', s.x, s.y);
  }
  for (const s of g.ships) {
    if (!inSight(s)) continue;
    if (s.kind === 'flagship') { hitShip(g, rng, s, 25, 'inky', { noTeam: true }); emit(g, 'reel', s.x, SEA_Y - 120); }
    else { s.hp = 1; hitShip(g, rng, s, 12, 'inky', { noTeam: true }); }
  }
  for (const f of g.foes) {
    if (f.state !== 'march' || f.x < DOCK_EDGE - 220) continue;
    f.state = 'flying'; f.vx = 260 + rng.next() * 80; f.vy = -460;
  }
  // the ships it sank do not fill the next roar
  g.roar = 0;
}

/** What a tap (or Inky's own help) does, in order: the super roar, swat a ball, catch a floating thing, hit a ship, pull a soldier off the edge, wiggle. */
function inkyAct(g: Harbour, rng: Rng, p: Tap, auto: boolean): boolean {
  // full of roar, a tap on Inky himself (not on a ship sailing past him) is the super roar
  if (!auto && roarFull(g) && onInky(p) && !g.ships.some((s) => { const b = shipBox(s); return afloat(s) && p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1; })) { superRoar(g, rng); return true; }
  const arm = freeArm(g);
  if (!arm) { emit(g, 'wiggle', INKY.x, INKY.y); return false; }
  const use = (kind: Arm['kind'], x: number, y: number, busy = 0.55) => { arm.busy = busy; arm.kind = kind; arm.tx = x; arm.ty = y; arm.t = 0; };
  let ball: Shot | null = null, bd = auto ? Infinity : 95;
  for (const s of g.shots) {
    if (s.swatted || s.dead || s.kind !== 'ball') continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bd) { bd = d; ball = s; }
  }
  if (ball) {
    ball.swatted = true; ball.vx = 700 + rng.next() * 200; ball.vy = -380;
    g.stats.swatted++;
    if (!auto) g.lastSwat = { id: ball.id, t: g.t, x: p.x, y: p.y };
    use('swat', ball.x, ball.y, 0.4);
    emit(g, 'swat', ball.x, ball.y);
    addRoar(g, 1);
    return true;
  }
  // a crate or barrel bobbing in the sea: the arm takes hold of it (a swish throws it, a tap throws it at a ship)
  if (!g.hold && g.ships.some(inSight)) {
    let fl: Thing | null = null, fd = auto ? Infinity : 70;
    for (const t of g.things) {
      if (t.state !== 'float') continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y) - t.r;
      if (d < fd) { fd = d; fl = t; }
    }
    if (fl) {
      fl.state = 'inky'; fl.harmful = false;
      use('hold', fl.x, fl.y, 99);
      g.hold = { id: fl.id, arm: g.arms.indexOf(arm), t: 0, up: auto };
      emit(g, 'catch', fl.x, fl.y);
      return true;
    }
  }
  let ship: Ship | null = null;
  for (const s of g.ships) {
    if (!afloat(s) || s.x > W - 20) continue;
    const b = shipBox(s);
    const pad = auto ? 9999 : 50;
    if (p.x > b.x0 - pad && p.x < b.x1 + pad && p.y > b.y0 - pad && p.y < b.y1 + pad) { if (!ship || Math.abs(s.x - p.x) < Math.abs(ship.x - p.x)) ship = s; }
  }
  if (ship) {
    use(ship.kind === 'flagship' ? 'slap' : 'grab', ship.x, SEA_Y - 40, ship.kind === 'flagship' ? 0.7 : 0.6);
    // a golden sailor on deck: the slap knocks him into the sea first
    if (ship.golden) goldenOff(g, rng, ship);
    hitShip(g, rng, ship, 4, 'inky');
    emit(g, 'slap', ship.x, SEA_Y - 40);
    return true;
  }
  if (!auto) {
    const f = g.foes.find((x) => x.state === 'march' && x.x > DOCK_EDGE - 260 && Math.abs(x.x - p.x) < 80 && p.y > GROUND - 120);
    if (f) { use('grab', f.x, f.y - 30); f.state = 'flying'; f.vx = 260; f.vy = -420; emit(g, 'pluck', f.x, f.y); addRoar(g, 1); return true; }
    use('idle', p.x, p.y, 0.25);
    emit(g, 'wiggle', p.x, p.y);
  }
  return false;
}

/** The thing in Inky's arm drops back into the sea (the fight ended while he held it). */
function dropHold(g: Harbour) {
  const h = g.hold;
  g.hold = null;
  if (!h) return;
  const t = g.things.find((x) => x.id === h.id);
  if (t && t.state === 'inky') { t.state = 'float'; t.floatT = 0; }
  const a = g.arms[h.arm]; a.busy = 0.2; a.kind = 'idle';
}

/** Where a throw from (sx, sy) lands at (tx, ty) after T seconds, as a velocity. */
function aim(sx: number, sy: number, tx: number, ty: number, T: number) {
  return { vx: (tx - sx) / T, vy: (ty - sy - 0.5 * GRAV * T * T) / T };
}

/**
 * Inky throws the thing he holds. A swish aims it: towards the ship nearest where it points (a long swish is a super
 * throw), or back towards the dock, a pass to the giant. No swish (a plain tap): at the nearest ship.
 */
function inkyThrow(g: Harbour, t: Thing, f: Swish | null) {
  const h = g.hold!;
  g.hold = null;
  const arm = g.arms[h.arm];
  arm.busy = 0.35; arm.kind = 'swat'; arm.t = 0;
  const pow = f ? Math.hypot(f.dx, f.dy) : 0;
  const sup = pow >= SUPER_FLING;
  const aimX = f ? f.x + f.dx * 0.8 : t.x;
  const ships = g.ships.filter(inSight);
  let tx: number, ty: number, at: number | undefined;
  const toDock = f && f.dx < -FLING_LEFT && aimX < DOCK_EDGE + 40;
  if (!toDock && ships.length) {
    const s = ships.reduce((a, b) => (Math.abs(b.x - aimX) < Math.abs(a.x - aimX) ? b : a));
    const b = shipBox(s);
    tx = s.x; ty = (b.y0 + b.y1) / 2; at = s.id;
  } else {
    // back to the dock, for the giant to pick up and throw again
    tx = clamp(aimX, 140, DOCK_EDGE - 80); ty = GROUND - t.r;
  }
  t.x = clamp(t.x, DOCK_EDGE + 30, W - 40); t.y = SEA_Y - 90;
  const T = (0.75 + Math.abs(tx - t.x) / 1600) * (sup ? 0.8 : 1);
  const v = aim(t.x, t.y, tx, ty, T);
  t.vx = v.vx; t.vy = v.vy; t.spin = sign(t.vx) * (sup ? 16 : 10);
  t.state = 'flying'; t.harmful = true; t.by = 'inky'; t.big = sup && !toDock; t.floatT = 0; t.aimAt = at;
  if (toDock) { t.passed = false; t.harmful = false; }
  if (f) g.stats.flings++;
  if (t.big) g.stats.superThrows++;
  emit(g, toDock ? 'passBack' : t.big ? 'superThrow' : 'inkyThrow', t.x, t.y);
}
/** A swish further left than this, pointing at the dock, passes the thing to the giant. */
const FLING_LEFT = 60;

/** A swish straight after a swat: that cannonball goes where the swish points (a long one twice as hard). */
function aimSwat(g: Harbour, f: Swish): boolean {
  const ls = g.lastSwat;
  if (!ls || g.t - ls.t > 0.8 || Math.hypot(f.x - f.dx - ls.x, f.y - f.dy - ls.y) > 60) return false;
  const s = g.shots.find((x) => x.id === ls.id && x.swatted && !x.dead);
  g.lastSwat = null;
  if (!s) return false;
  const aimX = f.x + f.dx * 0.8;
  const ships = g.ships.filter(inSight);
  if (!ships.length) return false;
  const sh = ships.reduce((a, b) => (Math.abs(b.x - aimX) < Math.abs(a.x - aimX) ? b : a));
  const b = shipBox(sh);
  const sup = Math.hypot(f.dx, f.dy) >= SUPER_FLING;
  const v = aim(s.x, s.y, sh.x, (b.y0 + b.y1) / 2, Math.max(0.35, (0.6 + Math.abs(sh.x - s.x) / 1800) * (sup ? 0.8 : 1)));
  s.vx = v.vx; s.vy = v.vy; s.big = sup;
  g.stats.flings++;
  if (sup) g.stats.superThrows++;
  emit(g, sup ? 'superThrow' : 'aimSwat', s.x, s.y);
  return true;
}

function updateInky(g: Harbour, rng: Rng, taps: readonly Tap[], drag: Drag) {
  for (const a of g.arms) { a.busy = Math.max(0, a.busy - DT); a.t += DT; if (a.busy <= 0) a.kind = 'idle'; }
  g.superT = Math.max(0, g.superT - DT);
  for (const p of taps) { g.lastTap = g.t; g.stats.taps++; inkyAct(g, rng, p, false); }
  // the thing in his arm: held up out of the water until a swish throws it, or the finger lets go (a tap: thrown at a ship)
  if (g.hold) {
    const h = g.hold, t = g.things.find((x) => x.id === h.id);
    if (!t || t.state !== 'inky') g.hold = null;
    else {
      h.t += DT;
      if (!drag.point) h.up = true;
      const k = Math.min(1, h.t / 0.25);
      t.y = SEA_Y - 4 - 86 * k; t.angle = Math.sin(h.t * 9) * 0.2;
      const a = g.arms[h.arm]; a.tx = t.x; a.ty = t.y + t.r * 0.6; a.busy = Math.max(a.busy, 0.2);
    }
  }
  for (const f of drag.flings) {
    g.lastTap = g.t;
    const t = g.hold && g.things.find((x) => x.id === g.hold!.id);
    if (t && t.state === 'inky') inkyThrow(g, t, f);
    else aimSwat(g, f);
  }
  if (g.hold) {
    const h = g.hold, t = g.things.find((x) => x.id === h.id)!;
    if ((h.up && h.t >= HOLD_TAP) || h.t >= HOLD_MAX) inkyThrow(g, t, null);
  }
  // nobody tapping: Inky helps on his own, slowly (so one brother can play alone)
  if (g.t - g.lastTap > AUTO_AFTER && (g.phase === 'waves' || g.phase === 'boss')) {
    g.autoT -= DT;
    if (g.autoT <= 0) {
      g.autoT = 1.0;
      // full of roar a little while: he roars; else a ball heading for the giant, else the nearest ship
      if (roarFull(g) && g.t - g.roarFullAt > 4 && g.ships.some(inSight)) { superRoar(g, rng); g.stats.autoHelps++; return; }
      const danger = g.shots.find((s) => !s.swatted && s.kind === 'ball' && s.vy > 0 && Math.abs(s.x - g.giant.x) < 220);
      const target = danger ? { x: danger.x, y: danger.y } : (() => { const s = g.ships.find(inSight); return s ? { x: s.x, y: SEA_Y - 40 } : null; })();
      if (target && inkyAct(g, rng, target, true)) g.stats.autoHelps++;
    }
  }
}

function updateGems(g: Harbour) {
  const gi = g.giant;
  for (const m of g.gems) {
    m.t += DT;
    if (m.y < GROUND - 14 || m.vy < 0) { m.vy += GRAV * DT; m.y += m.vy * DT; m.x += m.vx * DT; if (m.y > GROUND - 14) { m.y = GROUND - 14; m.vy = 0; m.vx = 0; } }
    m.x = clamp(m.x, 30, DOCK_EDGE - 20);
    if (m.t > 0.4 && Math.abs(m.x - gi.x) < 65 && gi.y > GROUND - 120) {
      m.dead = true;
      gi.hp = Math.min(gi.max, gi.hp + Math.round((m.gold ? 12 : 6) * assistScale(g.assist).heal));
      emit(g, m.gold ? 'goldGem' : 'gem', m.x, m.y);
    }
  }
  g.gems = g.gems.filter((m) => !m.dead);
}

/**
 * The giant playing himself, gently: punch a soldier in front, else fetch the nearest crate or rock, face the sea and
 * throw it at a ship. Presses are pulsed (down every other fifth of a second) so they count as fresh presses.
 */
export function autoKeys(g: Harbour): Keys {
  const k: Keys = { ...NO_KEYS };
  const gi = g.giant;
  const pulse = Math.floor(g.t * 5) % 2 === 0;
  const front = g.foes.some((f) => f.state === 'march' && Math.abs(f.x - gi.x) < 140 && Math.sign(f.x - gi.x) === gi.face);
  const nearFoe = g.foes.find((f) => f.state === 'march' && Math.abs(f.x - gi.x) < 320);
  if (!gi.holding && front) { k.punch = pulse; return k; }
  if (!gi.holding && nearFoe) { if (nearFoe.x > gi.x) k.right = true; else k.left = true; return k; }
  const target = g.ships.find((s) => afloat(s) && s.x < W - 20);
  if (gi.holding) {
    if (gi.face < 0) { k.right = true; return k; }
    if (target) { if (gi.x < DOCK_EDGE - 200) k.right = true; else k.grab = pulse; }
    return k;
  }
  const t = g.things.filter((x) => x.state === 'ground' && x.kind !== 'soldier').sort((a, b) => Math.abs(a.x - gi.x) - Math.abs(b.x - gi.x))[0];
  if (t && target) {
    if (Math.abs(t.x - gi.x) < 90) k.grab = pulse; else if (t.x > gi.x) k.right = true; else k.left = true;
  }
  return k;
}

/** The starfish for a win: one for saving the harbour, one for teamwork (TEAM_STAR team-ups), one for style. */
export function starfishFor(g: Harbour): number {
  const s = g.stats;
  const style = s.superRoars > 0 || s.superThrows > 0 || s.golden > 0 || s.charged > 0 || s.pounds > 0;
  return 1 + Number(s.teamUps >= TEAM_STAR) + Number(style);
}

// ---- one step ------------------------------------------------------------------------------------------------------
export function stepHarbour(g: Harbour, rng: Rng, keys: Keys, taps: readonly Tap[], drag: Drag = NO_DRAG) {
  g.events.length = 0;
  if (g.phase === 'won' || g.phase === 'lost') {
    // after a win, the starfish pop in one by one before the end card
    if (g.phase === 'won') {
      const was = g.celebT;
      g.celebT += DT;
      for (let i = 0; i < g.starfish; i++) { const at = 0.8 + i * 0.6; if (was < at && g.celebT >= at) emit(g, 'starfish', W / 2 + (i - (g.starfish - 1) / 2) * 170, 330, i + 1); }
    }
    g.prev = { ...keys }; return;
  }
  g.t += DT;
  if (keys.left || keys.right || keys.jump || keys.punch || keys.grab) g.lastKey = g.t;
  if (g.t - g.lastKey > GIANT_AUTO_AFTER) { keys = autoKeys(g); g.stats.giantAuto++; }
  updateGiant(g, rng, keys);
  updateInky(g, rng, taps, drag);
  updateThings(g, rng);
  updateFoes(g, rng);
  updateShots(g, rng);
  updateShips(g, rng);
  updateGems(g);
  for (const b of g.buildings) { b.hitT = Math.max(0, b.hitT - DT); if (b.downT >= 0) b.downT += DT; }

  if (g.phase === 'waves') {
    const afloatShips = g.ships.filter(afloat).length;
    g.waveT -= DT;
    if (afloatShips === 0 && g.waveT <= 0) {
      if (g.wave < WAVES.length) {
        const [guns, rows] = WAVES[g.wave];
        for (let i = 0; i < guns; i++) addShip(g, rng, 'gunboat');
        for (let i = 0; i < rows; i++) addShip(g, rng, 'rowboat');
        // spread them out as they sail in
        g.ships.filter((s) => s.state === 'sail').forEach((s, i) => { s.x += i * 330; });
        g.wave++;
        say(g, g.wave === 1 ? 'Ships! Tap them, Inky!' : g.wave === WAVES.length ? 'The last wave!' : 'More ships coming!', 2.4);
        emit(g, 'wave', W, SEA_Y, g.wave);
        g.waveT = 3;
      } else startBoss(g, rng);
    }
  } else if (g.phase === 'boss') {
    const flag = g.ships.find((s) => s.kind === 'flagship');
    if (flag && flag.state === 'gone') {
      g.phase = 'won'; g.endT = g.t; g.starfish = starfishFor(g); g.celebT = 0;
      if (g.hold) dropHold(g);
      emit(g, 'win', flag.x, SEA_Y, g.starfish);
    }
  }
  g.shake = Math.max(0, g.shake - DT * 30);
  if (g.banner) { g.banner.t -= DT; if (g.banner.t <= 0) g.banner = null; }
  if (g.giant.hp <= 0 && (g.phase === 'waves' || g.phase === 'boss')) { g.phase = 'lost'; g.endT = g.t; if (g.hold) dropHold(g); emit(g, 'lose', g.giant.x, g.giant.y); }
  g.prev = { ...keys };
}

export const flagship = (g: Harbour) => g.ships.find((s) => s.kind === 'flagship') || null;
export { afloat, inSight };
