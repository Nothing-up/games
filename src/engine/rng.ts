/**
 * A seeded random number (mulberry32). Every game draws from this, never Math.random, so the same seed and the same
 * input give the same game: plays can be recorded, watched again and tested.
 */
export interface Rng {
  /** 0 <= n < 1 */
  next(): number;
  /** a <= n < b */
  range(a: number, b: number): number;
  pick<T>(xs: readonly T[]): T;
  int(n: number): number;
}

export function makeRng(seed: number): Rng {
  let s = seed | 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + next() * (b - a),
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    int: (n) => Math.floor(next() * n),
  };
}
