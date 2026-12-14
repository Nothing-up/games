/**
 * Seeded randomness and deterministic hashing shared across every game (never Math.random, so the same seed
 * and input reproduce identical replays and unit tests).
 */
export interface Rng {
  /** 0 <= n < 1 */
  next(): number;
  /** a <= n < b */
  range(a: number, b: number): number;
  pick<T>(xs: readonly T[]): T;
  int(n: number): number;
}

/** Advance a mulberry32 state and return `[nextSeed, valueIn0To1]`. */
export function mulberry32Value(seed: number): number {
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function makeRng(seed: number): Rng {
  let s = seed | 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    return mulberry32Value(s);
  };
  return {
    next,
    range: (a, b) => a + next() * (b - a),
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    int: (n) => Math.floor(next() * n),
  };
}

/** Deterministic 32-bit FNV-1a string hash. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic 2D integer + seed hash in `[0, 1)`. */
export function hash2d(a: number, b: number, s = 0): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(s, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}
