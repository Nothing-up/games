/** Pure types, layout coordinates, wave tables, and voice line IDs for Inky the Kraken. */
import { gameImage } from '../engine/assets.ts';
import { ALTS, type LineId } from './lines.ts';

export const W = 1600, H = 900;
/**
 * A surprise each day (engine/daily.ts), carried in the play's variant: a golden-sailor day (one sailor in four is
 * golden: a rule), a rainbow ship, a party hat for Inky, a jellyfish disco, a sky full of shooting stars.
 */
export const DAYS = ['golden', 'rainbow', 'hat', 'disco', 'stars'] as const;
/** The baby kraken grows with all the treasure ever found: an egg, then hatched at 5, bigger at 15, grown at 30. */
export const BABY_AT = [5, 15, 30];
export const STEP_DT = 1 / 60;
export const SURF = 240, FLOOR = 862, G = 900;
export const CRAB = 0.8; // the crab's drawing scale: big, but with both claws clear of Inky
export const HOME = { x: 800, y: 610 };

export type Pt = { x: number; y: number };
export type Phase = 'title' | 'ships' | 'between' | 'crabIn' | 'crabInk' | 'crabClaws' | 'crabThrow' | 'crown' | 'done' | 'sea'
  | 'sharkIn' | 'sharkFight' | 'sharkDizzy' | 'sharkToss' | 'map';
/** Which sea this game is in: the deep dark sea's story (ships, then the crab), or the stormy night sea's (ships, then the shark). */
export type Mode = 'story' | 'storm';

export interface Sailor {
  x: number; y: number; vx: number; vy: number; rot: number; vr: number;
  state: 'deck' | 'held' | 'flying' | 'swim' | 'gone';
  ship: Ship | null; slot: number; skin: string; shirt: string; hat: number; t: number; dir: number; targeted: boolean;
  /** A pirate's crew wear bandanas; the captain has the tricorn, the beard and the shaking fist. */
  pirate: boolean; captain: boolean;
  /** Already bonked something (or was bonked off a ship): one bonk each, no endless chains. */
  bonked: boolean;
  /** A golden sailor (one in a dozen, more in Treasure Bay): his splash is treasure. A super throw's sailor splashes big. */
  golden: boolean; super: boolean;
}
export type ShipKind = 'sloop' | 'boat' | 'pirate' | 'galleon' | 'duck' | 'sub';
export interface Ship { kind: ShipKind; x: number; dir: number; speed: number; size: number; n0: number; sailors: Sailor[]; phase: number; fleeing: boolean; gone: boolean; entered: boolean; delay: number }
/** Treasure a big ship drops when Inky empties it: it sinks until an arm catches it for Inky's pile. */
export interface Chest { x: number; y: number; state: 'sink' | 'floor' | 'targeted' | 'held' | 'gone'; t: number; wob: number }
export interface Tent {
  i: number; ang: number; len: number; off: number; phase: number;
  base: Pt; tip: Pt; from: Pt; mode: 'idle' | 'reach' | 'aim' | 'windup' | 'fling' | 'hold' | 'carry' | 'poke' | 'return';
  t: number; sailor: Sailor | null; claw: number; chest: Chest | null; grab: Pt; dir: number;
  /** Where the player tapped to throw this sailor (an x on the sea), or null to let Inky choose. */
  aimX: number | null;
  /** How hard the finger flung him (the drag's length), 0 for a tap; a big fling is a super throw. */
  pow: number;
}
export interface InkShot { from: Pt; to: Pt; t: number; hit: () => void }
export interface InkCloud { x: number; y: number; t: number; life: number; blobs: { dx: number; dy: number; r: number }[] }
export interface Drop { x: number; y: number; vx: number; vy: number; r: number; life: number; t: number; color: string }
export interface Splash { x: number; t: number; s: number }
export interface Crab {
  /** 'rear', 'frenzy' and 'topple' are its last stand: up on its legs, then tickled quickly, then over it goes. */
  x: number; y: number; state: 'walk' | 'wait' | 'blind' | 'rear' | 'frenzy' | 'topple' | 'lift' | 'thrown' | 'gone';
  inked: number; splats: { eye: number; dx: number; dy: number; r: number }[];
  claws: { grab: boolean; pending: boolean }[]; t: number; vx: number; vy: number; rot: number; vr: number; recoil: number; liftFrom: number;
  /** How far the claws are over its eyes (0 open, 1 shut), whether they are opening, and the clock for that. */
  guard: number; open: boolean; cycleT: number;
  /** Seconds to the next pinch while blind; whether the narrator has said to wait for the eyes. */
  pinchT: number; warned: boolean;
  /** The last stand: tickles so far, and whether it is over (then the crab is dizzy and just waits for the other claw). */
  lastTaps: number; lastDone: boolean;
}
/** The crab's great wave: it rolls along the sea floor to Inky and washes past him (harmless, of course). */
export interface Surge { x: number; t: number; hitInky: boolean }
/**
 * The giant shark of the stormy sea. It shows its fin crossing the surface, then circles Inky (a loop round him, behind
 * on the far side and in front on the near side), stops at one side, wiggles, and charges. A tap on its nose while it
 * comes BONKs it; ink in its eyes makes it shake its head (and charge at once). Three of those and it is dizzy.
 */
export interface Shark {
  x: number; y: number; dir: number; face: number;
  state: 'fin' | 'circle' | 'warn' | 'charge' | 'bonked' | 'bump' | 'shake' | 'dizzy' | 'lift' | 'thrown' | 'swim' | 'gone';
  t: number; a: number; vx: number; vy: number; rot: number; vr: number;
  /** Seconds of circling before the next charge; dizzy points (bonks and inks); whether this lap has had its ink. */
  next: number; dizzy: number; inkedLap: boolean; splats: number;
  charges: number; bonks: number; bumps: number;
  /** Arms sent to grab it while dizzy, and how many hold it. */
  grabs: number; holds: number; liftFrom: Pt;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
export const easeInOut = (t: number) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
/** Decoration only (screen shake, a sound's pitch): game state draws from the seeded svc.rng. */
export const vrnd = (a: number, b: number) => a + Math.random() * (b - a);
export const vpick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
/** The sea's surface; `amp` above 1 is the storm's big waves. */
export const surfY = (x: number, time: number, amp = 1) => SURF + (Math.sin(x * 0.012 + time * 1.5) * 6 + Math.sin(x * 0.031 - time * 2.1) * 3) * amp;

export const SKINS = ['#f2c9a0', '#d9a066', '#8d5524', '#c68642', '#ffdbac'];
export const SHIRTS = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad'];
// three waves of ships, then the crab: 3 + 5 + 7 = 15 sailors, and Inky counts every one out loud. Each wave brings
// something new: a sloop; two rowing boats either side of a sloop; a pirate ship and a great galleon.
export const WAVES: { kind: ShipKind; size: number; n: number; left: boolean; delay: number }[][] = [
  [{ kind: 'sloop', size: 1, n: 3, left: true, delay: 0 }],
  [{ kind: 'boat', size: 1, n: 1, left: false, delay: 0 }, { kind: 'sloop', size: 1, n: 3, left: true, delay: 1.5 }, { kind: 'boat', size: 1, n: 1, left: false, delay: 5 }],
  [{ kind: 'pirate', size: 1.05, n: 3, left: true, delay: 0 }, { kind: 'galleon', size: 1.12, n: 4, left: false, delay: 2.5 }],
];
// the stormy sea: two waves (4 then 7 sailors), then the shark. Short on purpose: about three minutes for a five-year-old
export const STORM_WAVES: typeof WAVES = [
  [{ kind: 'sloop', size: 1, n: 3, left: true, delay: 0 }, { kind: 'boat', size: 1, n: 1, left: false, delay: 2 }],
  [{ kind: 'pirate', size: 1.05, n: 3, left: false, delay: 0 }, { kind: 'galleon', size: 1.12, n: 4, left: true, delay: 2.5 }],
];
export const STORM_SAILORS = 11;
/** Tickles to topple the crab in its last stand; bonks and inks to make the shark dizzy. */
export const LAST_NEED = 5, SHARK_NEED = 3;
/** The shark's loop round Inky: centre, half-width, half-height. */
export const LOOP = { x: 800, y: 470, rx: 610, ry: 140 };
export const DECK: Record<ShipKind, number> = { sloop: 34, boat: 12, pirate: 34, galleon: 46, duck: 34, sub: 30 };
/** Inky's Sea: what comes by, as [kind, size, sailors], picked at random (the sloop and the duck most often). */
export const SEA_SHIPS: [ShipKind, number, number][] = [
  ['sloop', 1, 3], ['sloop', 0.95, 2], ['boat', 1, 1], ['duck', 1, 1], ['duck', 1, 1], ['sub', 1, 2], ['pirate', 1.05, 3], ['galleon', 1.12, 4],
];
/** The jewels Inky's crown gains, one a win, in this order. */
export const JEWELS = ['#ff3b6b', '#3bb4ff', '#36e07a', '#b36bff', '#ff9f1c', '#ffffff', '#ff6bd5', '#2ef2e0'];
export const JEWEL_AT: [number, number][] = [[0, -70], [-90, -50], [90, -50], [-64, 10], [64, 10], [-26, 12], [26, 12], [0, -38]];
export const SEA_BTN = { x: W / 2, y: H - 92 }, HOME_BTN = { x: W - 64, y: 168 };
/** The stormy sea's button: a lightning bolt and a shark fin, big, beside Inky's Sea's (shown once Inky has a crown). */
export const STORM_BTN = { x: W / 2 + 250, y: H - 92 }; // the sea button sits in the bottom row, between the microphone and the book
export const MIC = { x: 92, y: H - 92 }, BOOK = { x: W - 92, y: H - 92 }, BOOK_SMALL = { x: W - 64, y: 64 };
export const PILE = { x: 230, y: FLOOR - 52 }; // left, clear of Inky's resting arms
/** The treasure shop's button, on the title and the end, left of Inky's Sea's. */
export const SHOP_BTN = { x: W / 2 - 250, y: H - 92 };
/** The camera (draw a ship, take its photo), right of the microphone. */
export const CAM = { x: 230, y: H - 92 };
/** The voices panel: Inky's roar, a SPLASH shout and a HOORAY, as three big pictures. */
export const VOICE_BTNS = [{ id: 'roar', x: W / 2 - 300, y: H / 2 }, { id: 'splash', x: W / 2, y: H / 2 }, { id: 'hooray', x: W / 2 + 300, y: H / 2 }] as const;
/** Where the baby kraken lives: left of Inky, over the treasure. */
export const BABY = { x: 360, y: 650 };
/** Splashes, bonks, ink and treasure fill Inky's roar; this full, a tap on Inky is the super roar. */
export const POWER_FULL = 8;
/** A fling this long (game units) is a super throw. */
export const SUPER_POW = 380;
/** Two splashes this close together are a double splash. */
export const DOUBLE_GAP = 0.9;
/** Treasure Bay: how long the ships keep coming, in seconds. */
export const BAY_TIME = 45;
/** The cave's things on the sea floor (bought in the shop): where each sits, and its size. */
export const DECO_AT: Record<string, [number, number, number]> = {
  starfish: [420, FLOOR - 2, 0.9], shell: [1060, FLOOR - 4, 0.9], castle: [1460, FLOOR - 2, 0.85], coral: [560, FLOOR, 1.1], wreck: [1210, FLOOR + 6, 0.8],
};
/** The voyage's map: where each sea sits on it (deep sea, stormy sea, Treasure Bay, then the crown at the end). */
export const MAP_STOPS = [{ x: 300, y: 560 }, { x: 640, y: 380 }, { x: 980, y: 560 }, { x: 1300, y: 360 }];

export const img = gameImage;
export const ready = (im: HTMLImageElement | null | undefined): im is HTMLImageElement => !!im && im.complete && im.naturalWidth > 0;
/** Draw a picture to fill a box, cropping what does not fit (like CSS object-fit: cover). */
export function cover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / s, sh = h / s;
  ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
// the eight arms: where each leaves the body, which way it rests, how long it is
export const ARM_OFF = [-150, -112, -68, -24, 24, 68, 112, 150];
export const ARM_ANG = [168, 142, 116, 98, 82, 64, 38, 12];
export const ARM_LEN = [330, 300, 230, 165, 165, 230, 300, 330];
export const REACH = 0.42, WINDUP = 0.26, FLING = 0.16, RETURN = 0.5;
/** How long a sailor is held up waiting for a tap that says where to throw him, before Inky throws him anyway. */
export const AIM_WAIT = 1.2;
export const MOON = { x: 150, y: 92 };
/** The anchor painted on the sea floor (deep.webp), to clang. */
export const ANCHOR = { x: 1300, y: 740 };

/** The narrator's line ids: recorded files are public/games/kraken/voice/<id>.mp3 (backend/scripts/game_voices.py kraken). */
export const VOICE_IDS: LineId[] = ['intro', 'intro2', 'hintShip', 'wave2', 'wave3', 'waveDone', 'crabComing', 'crabHere', 'hintCrab', 'crabBlind', 'hintClaw', 'oneClaw', 'crabThrown', 'crown', 'again',
  'pirate', 'treasure', 'sticker', 'roarAsk', 'roarDone', 'aim', 'wait', 'seaHello', 'jewel', 'whale',
  'lastStand', 'lastTap', 'hintLast', 'lastWin', 'stormOpen', 'stormHello', 'stormWave2', 'sharkComing', 'sharkHere', 'sharkCharge',
  'sharkBump', 'sharkInk', 'hintShark', 'sharkDizzy', 'hintGrab', 'sharkBye', 'stormCrown',
  'roarReady', 'superRoar', 'superThrow', 'doubleSplash', 'golden', 'starfish', 'shop', 'buy', 'needMore',
  'mapStorm', 'mapBay', 'mapDeep', 'bayHello', 'bayCrown',
  'day_golden', 'day_rainbow', 'day_hat', 'day_disco', 'day_stars', 'babyHatch', 'babyGrow', 'babyBig',
  'voicePick', 'askSplash', 'askHooray', 'voiceDone', 'camAsk', 'camDone'];
for (let i = 1; i <= 15; i++) VOICE_IDS.push(`n${i}` as LineId);
for (const alts of Object.values(ALTS)) VOICE_IDS.push(...(alts as LineId[]));

/** One game of Inky, run by the shared host (engine/host.ts): taps in, pictures out. */
