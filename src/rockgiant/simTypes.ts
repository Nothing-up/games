/**
 * Pure simulation types, geometry/balance constants, upgrades, challenge runs, and star scoring for Rock Giant.
 * Extracted from rockgiant/sim.ts so types & data tables stay cleanly separated from step physics/AI.
 */
import type { AssistLevel } from '../engine/assist.ts';
import type { Dragon } from './dragon.ts';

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

export interface Keys { left: boolean; right: boolean; jump: boolean; punch: boolean; grab: boolean; hide: boolean; skin: boolean }
export const NO_KEYS: Keys = { left: false, right: false, jump: false, punch: false, grab: false, hide: false, skin: false };

export type Phase = 'town' | 'boss' | 'won' | 'lost';

export interface Giant {
  x: number; y: number; vx: number; vy: number; face: 1 | -1; onGround: boolean;
  hp: number; max: number; energy: number; invisible: boolean;
  holding: Thing | null; punchT: number; punchHit: boolean; throwT: number; hurtT: number; walk: number;
  /** The punch under way: jab, cross and slam chain when pressed quickly; a held-and-released punch is charged. */
  move: Move; chain: number; chainT: number; chargeT: number;
  /** Diving down in a ground-pound (punch in the air). */
  pound: boolean;
}
export type Move = 'jab' | 'cross' | 'slam' | 'charge';
/** Each punch: how far it reaches, how hard it hits a building and the Colossus, how long it takes, and when it lands. */
export const MOVES: Record<Move, { reach: number; building: number; boss: number; dur: number; at: number }> = {
  jab: { reach: 140, building: 1, boss: 3, dur: 0.34, at: 0.13 },
  cross: { reach: 150, building: 1, boss: 3, dur: 0.34, at: 0.13 },
  slam: { reach: 170, building: 2, boss: 5, dur: 0.48, at: 0.2 },
  charge: { reach: 210, building: 3, boss: 9, dur: 0.45, at: 0.18 },
};
/** Press again within this many seconds of a punch landing to chain the next. */
export const CHAIN_GAP = 0.55;
/** Hold punch this long, then let go, for a charged punch. */
export const CHARGE_TIME = 0.6;
export type BuildingKind = 'house' | 'tall' | 'tower' | 'market' | 'gate' | 'wall' | 'keep';
/** The town (the Clockwork Colossus) or the castle on the hill (the dragon). */
export type Level = 'town' | 'castle';
export interface Building {
  id: number; kind: BuildingKind; x: number; w: number; h: number; hp: number; max: number; hitT: number; downT: number;
  /** The market square's bell tower: seconds the giant has been seen near it, and whether the alarm has rung. */
  bell?: { seen: number; rung: boolean };
  /** Which way it fell (a tall house or tower topples away from the giant), for the drawing. */
  fell?: 1 | -1;
}
export type ThingKind = 'rock' | 'barrel' | 'cart' | 'cannon' | 'soldier' | 'hay';
/** The set pieces along the street: toys of the town and the castle. `x` is the middle. */
export type PieceKind = 'windmill' | 'bridge' | 'fountain' | 'catapult';
export interface Piece {
  id: number; kind: PieceKind; x: number; w: number; hp: number; max: number; hitT: number; downT: number;
  /** The windmill's sails: how fast they turn, and where they are. */
  spin: number; angle: number;
  /** The catapult: which way it shoots (-1 at the giant; 1 once he has turned it on the castle), and its reload. */
  face: 1 | -1; cool: number;
  /** The catapult sits on a wall: the wall's id, and its height off the ground (0 once the wall has fallen). */
  on: number; y: number;
}
/** The drawbridge: pulls on its chains so far (three bring it down). */
export const PULLS = 3;

/** What the gems eaten this play can buy on the card between the stages (one each game). */
export type UpgradeId = 'stomp' | 'sneak' | 'throw' | 'strength';
export const UPGRADES: { id: UpgradeId; name: string; say: string; cost: number }[] = [
  { id: 'stomp', name: 'Big Stomp', say: 'Stomps and ground-pounds reach much further', cost: 6 },
  { id: 'sneak', name: 'Long Sneak', say: 'Stay invisible nearly twice as long', cost: 6 },
  { id: 'throw', name: 'Mighty Throw', say: 'Thrown things hit half as hard again', cost: 10 },
  { id: 'strength', name: 'Rock Heart', say: 'More strength: 140 instead of 100', cost: 10 },
];
/** Challenge runs, picked on the title (each has its own badge in the gem jar). */
export type RunId = 'normal' | 'throws' | 'unseen' | 'speed';
export const RUNS: { id: RunId; name: string; say: string }[] = [
  { id: 'normal', name: 'Normal', say: 'The whole game, your way' },
  { id: 'throws', name: 'Throws only', say: 'Punches break nothing: throw everything!' },
  { id: 'unseen', name: 'Never seen', say: 'Sneak past the bell: never ring the alarm' },
  { id: 'speed', name: 'Speed run', say: 'Win the whole game in under 6:00' },
];
/** The speed run's target for the whole game, in seconds. */
export const SPEED_PAR = 360;
export interface Thing {
  id: number; kind: ThingKind; x: number; y: number; vx: number; vy: number; r: number;
  state: 'ground' | 'held' | 'flying'; harmful: boolean; angle: number; spin: number; dead: boolean;
  /** A soldier being carried or thrown: which kind of soldier he is, so he runs off as himself when he lands. */
  from?: FoeKind;
  /** Sent flying by a punch rather than thrown: it skittles soldiers, but hits armour, shields and the gate like a fist. */
  punched?: boolean;
}
export type FoeKind = 'pike' | 'musket' | 'cannon';
export interface Foe {
  id: number; kind: FoeKind; x: number; y: number; vx: number; vy: number; state: 'march' | 'flying' | 'flee'; cool: number; face: 1 | -1; t: number; dead: boolean; pokeT: number; frozen: number;
  /** A lookout up on a roof or a church tower: the building's id. Punches cannot reach him. */
  perch?: number;
  /** A pikeman of the shield wall: punches from the front clang off; he is slow to turn round. */
  shield?: boolean; turnT?: number;
  /** Punches the shield has stopped: after enough their arms tire and the wall breaks up (nobody is stuck for ever). */
  clangs?: number;
  /** Fell in the stream: swimming for the bank. */
  swim?: boolean;
}
export interface Shot { id: number; kind: 'bullet' | 'ball' | 'bossball'; x: number; y: number; vx: number; vy: number; dmg: number; dead: boolean }
export interface Gem { id: number; x: number; y: number; vy: number; t: number; dead: boolean }
export interface Wave { x: number; dir: 1 | -1; t: number; hit: boolean; dead: boolean }
export type BossAction = 'enter' | 'roar' | 'walk' | 'aim' | 'rest' | 'crouch' | 'leap' | 'swipe' | 'stun' | 'fall';
export interface Boss {
  x: number; y: number; vx: number; vy: number; face: 1 | -1; hp: number; max: number;
  action: BossAction; t: number; dur: number; shots: number; lastSeen: number; aimX: number;
  hurtT: number; stagger: number; angry: boolean; struck: boolean;
  /** Seconds the clock-face chest stays open: hits do double damage while it is. */
  open: number;
  /** Wound up: the last quarter of the fight, faster. */
  frantic: boolean;
  /** Armour plates left: punches clang off them (unless the clock is open); each thrown thing knocks one off. */
  plates: number;
  /** The swipe under way hit the giant: a swing that lands does not leave it off balance (only a dodged one does). */
  connected?: boolean;
  /** Where a leap will come down, chosen as it crouches. */
  leapX: number;
}
export interface GameEvent { type: string; x: number; y: number; big?: number }

export type SkinId = 'stone' | 'lava' | 'ice' | 'crystal' | 'gold';
export const SKIN_IDS: SkinId[] = ['stone', 'lava', 'ice', 'crystal', 'gold'];
/** What each giant can do that stone cannot. */
export const POWERS: Record<SkinId, string> = {
  stone: 'Tough as rock',
  lava: 'Stomp to leave fire: soldiers run from it',
  ice: 'Stomp to freeze the guns',
  crystal: 'Stays invisible twice as long',
  gold: 'Pulls gems in from far away',
};

export const SIZES: Record<Exclude<BuildingKind, 'gate'>, { w: number; h: number; hp: number }> = {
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
export const THING_GATE: Record<ThingKind, number> = { rock: 3, barrel: 3, cart: 6, cannon: 6, soldier: 2, hay: 9 };
export const GATE_HP = 18, GATE_ALARM = 6;
export const BELL_RANGE = 420, BELL_TIME = 0.7;
export const SHIELD_TIRES = 12;
export const TOWN_PIECES = { windmill: 1080, bridge: 1900, fountain: 2600, bell: 2790, hay: 3560 };
export const PAR_TIME = 150;

export interface Game {
  t: number; phase: Phase; seed: number; nextId: number;
  giant: Giant; buildings: Building[]; things: Thing[]; foes: Foe[]; shots: Shot[]; gems: Gem[]; waves: Wave[];
  boss: Boss | null; cam: number; spawnT: number; rockT: number; prev: Keys; events: GameEvent[];
  smashed: number; gemsEaten: number; shake: number; banner: { text: string; t: number } | null;
  skin: SkinId; skins: SkinId[];
  fires: { x: number; t: number }[];
  combo: { n: number; t: number; best: number };
  townHurt: number; houses: number;
  reachedBoss: boolean; endT: number;
  assist: AssistLevel;
  level: Level;
  dragon: Dragon | null;
  pieces: Piece[];
  alarms: number; pulls: number;
  run: RunId; upgrade: UpgradeId | null;
  taught: string[];
  custom: boolean; bossKind: 'colossus' | 'dragon';
  day: string | null;
}

export interface Stars { smash: boolean; speed: boolean; sneak: boolean; count: number }
/** The end's three stars: three quarters of the houses smashed, a win under par, and little damage in the town. */
export function stars(g: Game): Stars {
  const won = g.phase === 'won';
  const smash = won && g.smashed >= Math.ceil(g.houses * 0.75);
  const speed = won && g.endT <= PAR_TIME;
  const sneak = won && g.townHurt <= 25;
  return { smash, speed, sneak, count: Number(smash) + Number(speed) + Number(sneak) };
}
