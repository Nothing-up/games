/**
 * Animation that feels alive (28 November 2026): the small set of motions that make a drawn character read as heavy,
 * springy and alive. Springs settle a value with overshoot; a Squash gives the stretch-and-squash of a landing or a
 * hit; anticipation and follow-through shape a wind-up and its swing; `breathe` keeps a standing body moving.
 * All of it is drawing only: none of it may change what the rules decide.
 */

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3;
export const easeIn = (t: number) => clamp01(t) ** 3;
export const easeInOut = (t: number) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
/** Overshoots and settles back, for a pop-in. */
export const easeOutBack = (t: number, s = 1.7) => { t = clamp01(t) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };

/**
 * A wind-up then a strike: for t in 0..1, pulls back to -`back` over the first `windup` share, then snaps through to
 * 1 and a little past it (follow-through), settling at 1.
 */
export function strike(t: number, windup = 0.35, back = 0.25, over = 0.12): number {
  t = clamp01(t);
  if (t < windup) return -back * easeOut(t / windup);
  const u = (t - windup) / (1 - windup);
  if (u < 0.45) return lerp(-back, 1 + over, easeIn(u / 0.45) ** 0.5);
  return lerp(1 + over, 1, easeOut((u - 0.45) / 0.55));
}

/** A slow rise and fall, 0..1, for a body at rest. */
export const breathe = (clock: number, rate = 0.8, phase = 0) => 0.5 + 0.5 * Math.sin((clock * rate + phase) * Math.PI * 2);

/** A damped spring that chases its target: stiff for snappy, low damping for bouncy. */
export class Spring {
  x: number;
  v = 0;
  target: number;
  stiffness: number;
  damping: number;
  constructor(x = 0, stiffness = 180, damping = 14) { this.x = x; this.target = x; this.stiffness = stiffness; this.damping = damping; }
  /** Kick it: add speed, for a hit or a jolt. */
  kick(speed: number) { this.v += speed; }
  step(dt: number) {
    // semi-implicit Euler, split into small steps so a long frame cannot blow it up
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-this.stiffness * (this.x - this.target) - this.damping * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/**
 * Squash and stretch: `hit(amount)` squashes (wide and short) and lets it spring back through a stretch. Read `sx`
 * and `sy` for the scale to draw with; their product stays near 1, so the body keeps its weight.
 */
export class Squash {
  private s = new Spring(0, 260, 11);
  hit(amount: number) { this.s.kick(-amount * 14); }
  stretch(amount: number) { this.s.kick(amount * 14); }
  step(dt: number) { this.s.step(dt); }
  get sy() { return Math.max(0.55, 1 + this.s.x * 0.3); }
  get sx() { return 1 / Math.sqrt(this.sy); }
}

/** Seconds since `at`, as a 0..1 progress over `dur` (1 once done, 0 before). */
export const progress = (now: number, at: number, dur: number) => (dur <= 0 ? 1 : clamp01((now - at) / dur));
