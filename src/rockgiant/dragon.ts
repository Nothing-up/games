/**
 * The dragon (28 November 2026): the castle's boss, the eight-year-old's pick: "flies, breathes fire, and has to be
 * pulled out of the sky". It stays out of reach and breathes a strip of fire along the ground (step out of it, or go
 * invisible so it aims where it last saw you); when it swoops low across the field, GRAB it to pull it down; three
 * thrown rocks in the air knock it down too. Down on the ground it is dazed and every punch counts extra, until it
 * takes off again.
 *
 * Rules only, and repeatable: it draws its chances from the game's seeded number through `ops`.
 */
import type { Game } from './sim.ts';

// sim.ts imports this file, so its numbers are copied here rather than imported (an import cycle would leave them
// undefined while this file loads); tests/rockgiant/castle.test.ts checks they still match.
export const GROUND = 610, ARENA_L = 4300, ARENA_R = ARENA_L + 1280, DT = 1 / 60, GIANT_H = 180;

export const DRAGON = { w: 240, h: 130, hp: 340, skyY: 270, swoopY: GROUND - 130, groundY: GROUND - 70 };
export type DragonAction = 'enter' | 'fly' | 'breathe' | 'swoop' | 'grounded' | 'rise' | 'fall';
export interface Dragon {
  x: number; y: number; face: 1 | -1; hp: number; max: number;
  action: DragonAction; t: number; dur: number; hurtT: number;
  /** where its fire lands, chosen as it draws breath (so the warning on the ground is true) */
  fireX: number;
  /** thrown things that hit it in the air: three knock it down */
  airHits: number;
  /** a swoop's direction, and whether it has clipped the giant this time */
  swoopDir: 1 | -1; struck: boolean;
  /** pulled down by the giant (longer on the ground) or knocked down by rocks */
  pulled: boolean;
  angry: boolean; lastSeen: number; fireTick: number;
  /** seconds to its next fireball (once it is cross) */
  spitT: number;
}

/** What the dragon needs from the game's rules (kept apart so this file stays small). */
export interface DragonOps {
  rand(): number;
  emit(type: string, x: number, y: number, big?: number): void;
  hurt(dmg: number, x: number): void;
  banner(text: string, t?: number): void;
  rocks(): void;
  /** a fireball arcing down at the ground near x */
  spit(sx: number, sy: number, tx: number, dmg: number): void;
}

const FIRE_W = 260;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function newDragon(gx: number): Dragon {
  return {
    x: ARENA_R + 200, y: DRAGON.skyY - 120, face: -1, hp: DRAGON.hp, max: DRAGON.hp, action: 'enter', t: 0, dur: 2.2, hurtT: 0,
    fireX: gx, airHits: 0, swoopDir: -1, struck: false, pulled: false, angry: false, lastSeen: gx, fireTick: 0, spitT: 2,
  };
}

/** Where its fire is burning right now, if it is: [left, right] on the ground. */
export function fireSpan(d: Dragon): [number, number] | null {
  return d.action === 'breathe' && d.t > 0.9 ? [d.fireX - FIRE_W / 2, d.fireX + FIRE_W / 2] : null;
}
export const isLow = (d: Dragon) => d.action === 'swoop' && d.t > 0.55;
export const isDown = (d: Dragon) => d.action === 'grounded';

function choose(d: Dragon, ops: DragonOps) {
  d.t = 0; d.struck = false;
  const r = ops.rand();
  if (r < 0.5) { d.action = 'breathe'; d.dur = 2.6; d.fireX = clamp(d.lastSeen + (ops.rand() - 0.5) * 80, ARENA_L + 140, ARENA_R - 140); }
  else { d.action = 'swoop'; d.swoopDir = d.x > (ARENA_L + ARENA_R) / 2 ? -1 : 1; d.dur = 0; }
}

function knockDown(g: Game, d: Dragon, ops: DragonOps, pulled: boolean) {
  d.action = 'grounded'; d.t = 0; d.pulled = pulled; d.airHits = 0;
  d.dur = pulled ? 3.4 : 2.6;
  d.y = DRAGON.groundY;
  g.shake = Math.max(g.shake, 18);
  ops.emit(pulled ? 'pullDown' : 'knockDown', d.x, GROUND);
  ops.banner(pulled ? 'You pulled it out of the sky!' : 'Knocked out of the sky!', 2);
}

/** Damage: punches count only when it is down; thrown things count anywhere (and add up to knock it down). */
export function hitDragon(g: Game, d: Dragon, dmg: number, ops: DragonOps, thrown: boolean) {
  if (d.action === 'enter' || d.action === 'fall') return;
  const down = d.action === 'grounded';
  const n = Math.round(dmg * (down ? 1.25 : 1));
  d.hp = Math.max(0, d.hp - n);
  d.hurtT = 0.2;
  g.shake = Math.max(g.shake, 4 + n * 0.3);
  ops.emit('dragonHit', d.x, d.y, n);
  if (d.hp <= 0) {
    d.action = 'fall'; d.t = 0;
    for (const s of g.shots) s.dead = true;
    ops.emit('dragonDown', d.x, d.y);
    ops.banner('The dragon is beaten!', 3);
    return;
  }
  if (!d.angry && d.hp <= d.max / 2) { d.angry = true; ops.banner('The dragon is cross now!', 2.2); ops.emit('dragonAngry', d.x, d.y); }
  if (thrown && !down && (d.action === 'fly' || d.action === 'breathe' || d.action === 'swoop')) {
    d.airHits++;
    if (d.airHits >= 3) knockDown(g, d, ops, false);
  }
}

/** The giant presses grab: if the dragon is swooping low within reach, he pulls it down. */
export function tryPull(g: Game, d: Dragon, ops: DragonOps): boolean {
  if (!isLow(d) || Math.abs(d.x - g.giant.x) > 140) return false;
  knockDown(g, d, ops, true);
  return true;
}

/** A punch while it is down: `dmg` is the move's damage (hitDragon adds half again on the ground). */
export function punchDragon(g: Game, d: Dragon, dmg: number, x0: number, x1: number, ops: DragonOps): boolean {
  if (!isDown(d) || d.x + DRAGON.w / 2 < x0 || d.x - DRAGON.w / 2 > x1) return false;
  hitDragon(g, d, dmg, ops, false);
  return true;
}

export function updateDragon(g: Game, d: Dragon, ops: DragonOps) {
  const gi = g.giant;
  d.t += DT;
  d.hurtT = Math.max(0, d.hurtT - DT);
  if (!gi.invisible) d.lastSeen = gi.x;
  const fast = d.angry ? 1.35 : 1;
  const bob = Math.sin(g.t * 2.4) * 14;

  switch (d.action) {
    case 'enter':
      d.x += (ARENA_L + 900 - d.x) * Math.min(1, DT * 1.6);
      d.y += (DRAGON.skyY - d.y) * Math.min(1, DT * 1.6);
      if (d.t > d.dur) { d.action = 'fly'; d.t = 0; d.dur = 1.6; ops.emit('dragonRoar', d.x, d.y); }
      break;
    case 'fly': {
      // drift above the giant, out of reach, then breathe or swoop
      const tx = clamp(d.lastSeen + (d.x > d.lastSeen ? 220 : -220), ARENA_L + 160, ARENA_R - 160);
      d.x += (tx - d.x) * Math.min(1, DT * 1.4 * fast);
      d.y = DRAGON.skyY + bob;
      d.face = d.lastSeen < d.x ? -1 : 1;
      // once it is cross it spits fireballs from up there: keep moving
      if (d.angry) { d.spitT -= DT; if (d.spitT <= 0) { d.spitT = 1.5; ops.spit(d.x + d.face * 90, d.y + 20, d.lastSeen, 7); ops.emit('spit', d.x, d.y); } }
      if (d.t > d.dur / fast) choose(d, ops);
      break;
    }
    case 'breathe': {
      d.y = DRAGON.skyY - 20 + bob * 0.5;
      d.face = d.fireX < d.x ? -1 : 1;
      if (d.t > 0.9 && d.t - DT <= 0.9) ops.emit('fire', d.fireX, GROUND, FIRE_W);
      const span = fireSpan(d);
      if (span) {
        d.fireTick -= DT;
        if (d.fireTick <= 0 && gi.x > span[0] - 30 && gi.x < span[1] + 30 && gi.y > GROUND - 200) { d.fireTick = 0.5; ops.hurt(6, gi.x); }
      }
      if (d.t > d.dur) { d.action = 'fly'; d.t = 0; d.dur = 1.4 + ops.rand(); }
      break;
    }
    case 'swoop': {
      // a short climb to warn, then a dive across the field, low enough to grab
      if (d.t < 0.55) { d.y = DRAGON.skyY - 60 * (d.t / 0.55); d.face = d.swoopDir; d.x -= d.swoopDir * 40 * DT; break; }
      d.y += (DRAGON.swoopY - d.y) * Math.min(1, DT * 6);
      d.x += d.swoopDir * 560 * fast * DT;
      d.face = d.swoopDir;
      if (!d.struck && Math.abs(d.x - gi.x) < 105 && gi.y > DRAGON.swoopY - 110) { d.struck = true; ops.hurt(10, gi.x); ops.emit('swoopHit', gi.x, gi.y - GIANT_H / 2); }
      if ((d.swoopDir > 0 && d.x > ARENA_R - 120) || (d.swoopDir < 0 && d.x < ARENA_L + 120)) { d.action = 'rise'; d.t = 0; d.dur = 0.9; }
      break;
    }
    case 'grounded':
      d.y = DRAGON.groundY;
      if (d.t > d.dur) { d.action = 'rise'; d.t = 0; d.dur = 1.1; ops.emit('dragonRise', d.x, d.y); }
      break;
    case 'rise':
      d.y += (DRAGON.skyY - d.y) * Math.min(1, DT * 3);
      if (d.t > d.dur) { d.action = 'fly'; d.t = 0; d.dur = 1.2 + ops.rand(); d.airHits = 0; }
      break;
    case 'fall':
      d.y += (DRAGON.groundY - d.y) * Math.min(1, DT * 4);
      if (Math.floor(d.t * 5) !== Math.floor((d.t - DT) * 5)) ops.emit('pop', d.x + (ops.rand() - 0.5) * DRAGON.w, d.y - ops.rand() * DRAGON.h);
      if (d.t > 3) { g.phase = 'won'; g.endT = g.t; ops.emit('win', d.x, d.y); }
      break;
  }
  d.x = clamp(d.x, ARENA_L + 60, ARENA_R - 60);
  if (d.action !== 'fall') ops.rocks();
}
