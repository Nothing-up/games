/**
 * Drake's World: the wind (RTS review item 10, 26 November). One wind over the whole chart. A ship under sail is
 * fastest with the wind on its beam, a little slower running before it, slow close-hauled and slowest of all
 * heading straight into it. Boats that can row feel it less, and troops not at all.
 *
 * The wind shifts now and then (veers or backs up to about 50 degrees) unless the mission holds it steady. Its dice
 * are its own, drawn from the chart's seed and the time, so it never moves the world's other random numbers.
 */
import { UNITS } from './defs.ts';
import type { Sim } from './sim.ts';
import type { Unit } from './types.ts';

const SHIFT_EVERY = 90; // seconds, give or take a third

/** A number in [0, 1) from two integers, the same every time. */
function hash(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Compass bearing the wind blows FROM (0 north, 90 east) to the screen angle it blows TOWARD. */
const fromBearing = (deg: number) => ((deg + 90) * Math.PI) / 180;

/** Set the wind up on the first step, from the mission or the chart's seed. */
export function initWind(sim: Sim) {
  const s = sim.s;
  const w = s.mission.wind;
  if (w === false) { s.wind = { a: 0, k: 0, next: 1e9 }; return; }
  const seed = s.mission.map.seed ?? 1588;
  const a = w?.from !== undefined ? fromBearing(w.from) : hash(seed, 1) * Math.PI * 2;
  const k = w?.strength !== undefined ? Math.max(0, Math.min(1, w.strength)) : 0.5 + hash(seed, 2) * 0.35;
  const shifts = w?.shifts ?? true;
  s.wind = { a, k, next: shifts ? SHIFT_EVERY * (0.7 + hash(seed, 3) * 0.6) : 1e9 };
}

const NAMES = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
/** Where the wind comes from, in words ("north-west"). */
export function windFrom(a: number): string {
  const from = a + Math.PI; // the way it blows from, as a screen angle (y down)
  const i = Math.round((((from % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return NAMES[i];
}
export function windWord(k: number): string { return k < 0.15 ? 'a calm' : k < 0.45 ? 'a light breeze' : k < 0.75 ? 'a fresh breeze' : 'a strong wind'; }

/** Once a second: shift the wind when its time comes, and say so. */
export function updateWind(sim: Sim) {
  const s = sim.s;
  if (!s.wind) initWind(sim);
  const w = s.wind!;
  if (s.time < w.next) return;
  const seed = s.mission.map.seed ?? 1588;
  const n = Math.round(s.time);
  const turn = (hash(seed, n * 7 + 11) - 0.5) * 1.75; // up to about 50 degrees either way
  w.a += turn;
  w.k = Math.max(0.25, Math.min(0.95, w.k + (hash(seed, n * 7 + 13) - 0.5) * 0.3));
  w.next = s.time + SHIFT_EVERY * (0.7 + hash(seed, n * 7 + 17) * 0.6);
  if (Math.abs(turn) > 0.25) sim.toast('The wind ' + (turn > 0 ? 'veers' : 'backs') + ': now ' + windWord(w.k) + ' from the ' + windFrom(w.a) + '.');
}

/**
 * How the wind changes u's speed sailing toward (dx, dy): about 1.12 with the wind on the beam, 1.05 running before
 * it, 0.8 close-hauled, 0.6 straight into it, scaled by the wind's strength and by how much u's hull cares.
 */
export function windFactor(sim: Sim, u: Unit, dx: number, dy: number): number {
  const w = sim.s.wind;
  const care = UNITS[u.type]?.wind ?? 0;
  if (!w || !care || !w.k) return 1;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return 1;
  const x = (dx * Math.cos(w.a) + dy * Math.sin(w.a)) / d; // 1 running before it, -1 straight into it
  const f = x >= 0 ? 1.12 - 0.07 * x * x : 1.12 + 0.52 * x;
  return 1 + (f - 1) * w.k * care;
}
