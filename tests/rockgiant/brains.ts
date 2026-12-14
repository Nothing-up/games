/**
 * Scripted players for Rock Giant, shared by the tests (28 November: the town and the castle are one game in two
 * stages, so a whole game needs both). Each reads the running game through the cartridge's peek().
 *
 * Second pass (28 November): walking right and punching no longer wins, so the skilled players use his powers: they
 * sneak past the alarm bell invisible, ground-pound the shield wall, throw what they carry at the lookouts and the
 * town gate, knock the Colossus's armour off with rocks and punch only when its clock is open; in the castle they turn
 * the catapult and pull the drawbridge down. `masher` is the careless player who must NOT win.
 */
import type { Brain, Move } from '../../src/engine/harness.ts';
import { fireSpan, isDown, isLow } from '../../src/rockgiant/dragon.ts';
import { ARENA_L, BELL_RANGE, GATE_X, GROUND, gate, type Game } from '../../src/rockgiant/sim.ts';

/** The careless player: holds right, taps punch every 14 steps, and jumps now and then. */
export const masher: Brain = (_inst, i) => ({ hold: ['right'], press: i % 240 === 120 ? ['jump'] : i % 14 === 0 ? ['punch'] : [] });

/** Where a cannonball will come down. */
const landing = (s: { x: number; y: number; vx: number; vy: number }) => s.x + s.vx * ((s.vy + Math.sqrt(s.vy * s.vy + 3000 * Math.max(0, GROUND - s.y))) / 1500);

/** The town, played with his powers. */
function town(g: Game, i: number): Move {
  const gi = g.giant;
  const pulse = i % 12 === 0;
  const ahead = (x: number, a: number, b: number) => x - gi.x > a && x - gi.x < b;
  const gt = gate(g);
  // the alarm bell: hide before it can see him, walk past quietly, never punch near it
  const bell = g.buildings.find((b) => b.bell && !b.bell.rung && b.downT < 0);
  if (bell) {
    const d = bell.x + bell.w / 2 - gi.x;
    if (d > -BELL_RANGE - 30 && d < BELL_RANGE + 140) {
      if (gi.invisible || d < 0) return { hold: ['right'] };
      if (d > BELL_RANGE + 15) return gi.energy >= 96 ? (pulse ? { press: ['hide'] } : {}) : {};
      return gi.energy >= 25 && pulse ? { press: ['hide'] } : { hold: ['right'] };
    }
  }
  // carrying something: throw it at the shield wall, a lookout, or the gate
  if (gi.holding) {
    const target = g.foes.some((f) => f.shield && f.state === 'march' && ahead(f.x, 40, 480))
      || g.foes.some((f) => f.perch !== undefined && ahead(f.x, 140, 520))
      || (gt.downT < 0 && ahead(gt.x, -60, 560));
    if (target) return gi.face < 0 ? { hold: ['right'] } : pulse ? { press: ['grab'] } : {};
  }
  // the shield wall right ahead, with nothing to throw: jump and ground-pound it
  if (!gi.holding && g.foes.some((f) => f.shield && f.state === 'march' && ahead(f.x, -10, 200))) {
    if (gi.onGround) return { press: ['jump'] };
    return gi.vy > -150 ? { press: ['punch'] } : {};
  }
  // at the gate: fetch something to throw, else punch it
  if (gt.downT < 0 && gi.x > GATE_X - 650 && !gi.holding) {
    const ammo = g.things.filter((t) => t.state === 'ground' && t.x > GATE_X - 900 && t.x < GATE_X).sort((p, q) => Math.abs(p.x - gi.x) - Math.abs(q.x - gi.x))[0];
    if (ammo) return Math.abs(ammo.x - gi.x) < 90 ? (pulse ? { press: ['grab'] } : {}) : { hold: [ammo.x > gi.x ? 'right' : 'left'] };
    return gi.x > GATE_X - 120 ? (pulse ? { press: ['punch'] } : {}) : { hold: ['right'] };
  }
  // pick up anything lying at his feet: ammunition for later
  if (!gi.holding && g.things.some((t) => t.state === 'ground' && t.kind !== 'soldier' && Math.abs(t.x - gi.x) < 80)) return pulse ? { press: ['grab'] } : { hold: ['right'] };
  // a soldier in front: punch him (a punch while holding something throws it)
  const foe = g.foes.find((f) => f.state === 'march' && f.perch === undefined && Math.abs(f.x - gi.x) < 140);
  if (foe) {
    const side = foe.x < gi.x - 20 ? -1 : 1;
    if (side !== gi.face) return { hold: [side > 0 ? 'right' : 'left'] };
    return pulse ? { press: ['punch'] } : {};
  }
  if (gi.hp < 35 && gi.energy > 60 && !gi.invisible) return { press: ['hide'] };
  return { hold: ['right'] };
}

/** The Clockwork Colossus: throw rocks to knock its armour off; punch only when the clock is open or the armour is gone. */
function colossus(g: Game, i: number): Move {
  const gi = g.giant;
  const tap = i % 12 === 0;
  const b = g.boss;
  if (!b || b.action === 'enter' || b.action === 'fall') return {};
  if (gi.onGround && g.waves.some((w) => Math.abs(w.x - gi.x) < 120 && Math.sign(gi.x - w.x) === w.dir)) return { press: ['jump'] };
  for (const s of g.shots) {
    if (s.kind === 'bullet') continue;
    const land = landing(s);
    if (Math.abs(land - gi.x) < 90) return { hold: [land > gi.x && gi.x > ARENA_L + 150 ? 'left' : 'right'] };
  }
  const dx = b.x - gi.x;
  if (gi.holding) {
    if (Math.sign(dx) !== gi.face) return { hold: [dx > 0 ? 'right' : 'left'] };
    if (Math.abs(dx) < 700) return tap ? { press: ['grab'] } : {};
    return { hold: [dx > 0 ? 'right' : 'left'] };
  }
  const punchable = (b.open > 0 || b.plates === 0) && g.run !== 'throws';
  if (punchable && Math.abs(dx) < 260 && !(b.action === 'swipe' && !b.struck)) return Math.abs(dx) > 170 ? { hold: [dx > 0 ? 'right' : 'left'] } : tap ? { press: ['punch'] } : {};
  // a rock he can reach: not under the Colossus, and not on its far side while it stands close
  const rock = g.things.filter((t) => t.state === 'ground' && t.x > ARENA_L && Math.abs(t.x - b.x) > 160 && (Math.abs(dx) > 320 || Math.sign(t.x - b.x) === Math.sign(gi.x - b.x)))
    .sort((p, q) => Math.abs(p.x - gi.x) - Math.abs(q.x - gi.x))[0];
  if (rock) {
    if (Math.abs(rock.x - gi.x) < 100) return tap ? { press: ['grab'] } : {};
    return { hold: [rock.x > gi.x ? 'right' : 'left'] };
  }
  if (b.action === 'swipe' && !b.struck && Math.abs(dx) < 230) return { hold: [dx > 0 ? 'left' : 'right'] };
  // pinned against the wall by it, nothing to throw: ground-pound it, or slip away invisible
  const pinned = Math.abs(dx) < 260 && (gi.x < ARENA_L + 200 || gi.x > ARENA_L + 1080);
  if (pinned) {
    if (gi.energy > 60 && !gi.invisible) return { press: ['hide'] };
    if (gi.onGround) return { press: ['jump'] };
    return gi.vy > -150 ? { press: ['punch'] } : {};
  }
  // nothing to throw and the armour on: keep a step away and wait for a rock or the clock
  if (Math.abs(dx) < 300) return { hold: [dx > 0 ? (gi.x > ARENA_L + 120 ? 'left' : 'right') : (gi.x < ARENA_L + 1160 ? 'right' : 'left')] };
  return {};
}

/** The town and the Colossus. */
export const giantBrain: Brain = (inst, i) => {
  const g = inst.peek!() as Game;
  return g.phase === 'town' ? town(g, i) : colossus(g, i);
};

/** Walks the castle punching what is in front, turns the catapult, pulls the drawbridge down; at the dragon: dodges fire, pulls it down when it swoops, throws rocks up at it, punches it when it is down. */
export const knight: Brain = (inst, i) => {
  const g = inst.peek!() as Game;
  const gi = g.giant;
  const pulse = i % 12 === 0;
  if (g.phase === 'town') {
    const cat = g.pieces.find((p) => p.kind === 'catapult' && p.face < 0 && Math.abs(p.x - gi.x) < 150);
    if (cat) return pulse ? { press: ['grab'] } : {};
    if (gate(g).downT < 0 && gi.x > GATE_X - 120) return pulse ? { press: ['grab'] } : {};
    const front = g.foes.some((f) => f.state === 'march' && f.x > gi.x - 30 && f.x - gi.x < 140);
    if (front) return pulse ? { press: ['punch'] } : {};
    return { hold: ['right'] };
  }
  const d = g.dragon;
  if (!d || d.action === 'enter' || d.action === 'fall') return {};
  const fire = fireSpan(d) || (d.action === 'breathe' ? [d.fireX - 160, d.fireX + 160] as [number, number] : null);
  if (fire && gi.x > fire[0] - 40 && gi.x < fire[1] + 40) return { hold: [gi.x < (fire[0] + fire[1]) / 2 && gi.x > ARENA_L + 200 ? 'left' : 'right'] };
  const dx = d.x - gi.x;
  if (isLow(d) && Math.abs(dx) < 170) return { press: ['grab'] };
  if (isDown(d)) {
    if (Math.abs(dx) > 150) return { hold: [dx > 0 ? 'right' : 'left'] };
    return pulse ? { press: ['punch'], hold: [dx > 0 ? 'right' : 'left'] } : {};
  }
  if (gi.holding) {
    if (Math.sign(dx) !== gi.face) return { hold: [dx > 0 ? 'right' : 'left'] };
    return pulse ? { press: ['punch'] } : {};
  }
  const rock = g.things.filter((t) => t.state === 'ground' && t.x > ARENA_L).sort((p, q) => Math.abs(p.x - gi.x) - Math.abs(q.x - gi.x))[0];
  if (rock) {
    if (Math.abs(rock.x - gi.x) < 90) return pulse ? { press: ['grab'] } : {};
    return { hold: [rock.x > gi.x ? 'right' : 'left'] };
  }
  return {};
};

/** The card between the stages: take the upgrade it offers first (or carry on), by pressing punch. */
const atCard = (g: Game) => g.level === 'town' && g.phase === 'won';

/** A whole game: the town brain until the castle, then the knight; it picks an upgrade on the card. */
export const bothStages: Brain = (inst, i) => {
  const g = inst.peek!() as Game;
  if (atCard(g)) return i % 30 === 0 ? { press: ['punch'] } : {};
  return (g.level === 'castle' ? knight : giantBrain)(inst, i);
};
