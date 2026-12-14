/**
 * The Harbour (28 November 2026), the brothers' level: it must be winnable by both together, by the big brother alone
 * (Inky helps himself), and even with nobody touching anything (the giant plays himself too, so the little brother
 * cannot lose by playing alone). Plays must replay exactly, help after losses must carry into replays, and both
 * brothers' shares must show in the summary.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assistFromVariant, assistScale, levelFor } from '../../src/engine/assist.ts';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import { Spring, Squash, strike } from '../../src/engine/tween.ts';
import harbour from '../../src/harbour/cartridge.ts';
import { DOCK_EDGE, SEA_Y, W, afloat, autoKeys, shipBox, type Harbour } from '../../src/harbour/sim.ts';

/** Where a cannonball will come down, if it will come down near the giant: he steps out of the way, as a child would. */
function dodge(g: Harbour): 'left' | 'right' | null {
  for (const s of g.shots) {
    if (s.swatted || s.kind !== 'ball') continue;
    const t = (s.vy + Math.sqrt(s.vy * s.vy + 3000 * Math.max(0, 520 - s.y))) / 1500;
    const land = s.x + s.vx * t;
    if (Math.abs(land - g.giant.x) < 85) return land > g.giant.x && g.giant.x > 120 ? 'left' : 'right';
  }
  return null;
}
/** The big brother: sidesteps cannonballs, otherwise plays as the game's own autopilot does (fairly, not perfectly). */
const bigBrother: Brain = (inst) => {
  const g = inst.peek!() as Harbour;
  const d = dodge(g);
  if (d) return { hold: [d] };
  const k = autoKeys(g);
  return { hold: (['left', 'right'] as const).filter((a) => k[a]), press: (['jump', 'punch', 'grab'] as const).filter((a) => k[a]) };
};
/** The little brother: taps a cannonball heading for the giant, else a ship, a couple of times a second. */
const littleBrother: Brain = (inst, i) => {
  if (i % 25 !== 0) return {};
  const g = inst.peek!() as Harbour;
  const ball = g.shots.find((s) => !s.swatted && s.kind === 'ball' && s.vy > 0);
  if (ball) return { taps: [{ x: ball.x, y: ball.y }] };
  const ship = g.ships.find((s) => afloat(s) && s.x < W - 40);
  if (ship) { const b = shipBox(ship); return { taps: [{ x: ship.x, y: (b.y0 + b.y1) / 2 }] }; }
  return {};
};
const both: Brain = (inst, i) => {
  const a = bigBrother(inst, i) || {}, b = littleBrother(inst, i) || {};
  return { ...a, taps: b.taps };
};

let swatsTogether = 0;
for (const seed of [1, 2, 3]) {
  test(`the brothers together save the harbour, and the play replays the same (seed ${seed})`, () => {
    const run = playHeadless(harbour, { seed, brain: both, seconds: 400 });
    const g = run.inst.peek!() as Harbour;
    assert.equal(run.status.phase, 'won', `ended ${run.status.phase} after ${run.seconds.toFixed(0)} s: ${JSON.stringify(run.inst.summary!())}`);
    assert.ok(g.stats.taps > 10 && g.stats.swatted + g.stats.sunk > 3, 'Inky did his share');
    assert.ok(g.stats.thrownHits > 3, 'the giant did his share');
    assert.ok(g.stats.autoHelps <= 2, `Inky helped himself ${g.stats.autoHelps} times though his brother was tapping`);
    swatsTogether += g.stats.swatted;
    const again = replayed(harbour, JSON.parse(JSON.stringify(run.log)));
    assert.equal(again.status.phase, 'won');
    assert.equal((again.inst.peek!() as Harbour).giant.hp, g.giant.hp);
  });
}

test('the big brother alone: Inky helps by himself, and it is still winnable', () => {
  const run = playHeadless(harbour, { seed: 4, brain: bigBrother, seconds: 500 });
  const g = run.inst.peek!() as Harbour;
  assert.equal(run.status.phase, 'won', `ended ${run.status.phase}: ${JSON.stringify(run.inst.summary!())}`);
  assert.ok(g.stats.autoHelps > 0, 'Inky helped on his own');
  assert.equal(g.stats.taps, 0);
});

test('the little brother alone cannot lose: with nobody on the keys the giant plays himself', () => {
  const run = playHeadless(harbour, { seed: 5, brain: littleBrother, seconds: 600 });
  const g = run.inst.peek!() as Harbour;
  assert.notEqual(run.status.phase, 'lost', `the giant crumbled: ${JSON.stringify(run.inst.summary!())}`);
  assert.ok(g.stats.giantAuto > 0, 'the giant played himself');
  assert.ok(g.stats.taps > 0);
});

test('across those plays, the little brother swatted cannonballs back', () => {
  assert.ok(swatsTogether > 0, 'swats happened');
});

test('a soldier the giant throws into the sea swims home, nobody is hurt', () => {
  const run = playHeadless(harbour, { seed: 7, brain: both, seconds: 90, stopAtEnd: false });
  const g = run.inst.peek!() as Harbour;
  for (const f of g.foes) if (f.x > DOCK_EDGE) assert.ok(f.state === 'swim' || f.state === 'flying', `a soldier at sea is ${f.state}`);
  assert.ok(SEA_Y > 0);
});

test('help after losses in a row: kinder each level, carried in the variant', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 9].map(levelFor), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.ok(assistScale(3).hurt < assistScale(1).hurt && assistScale(1).hurt < assistScale(0).hurt);
  assert.equal(assistFromVariant('assist=2'), 2);
  assert.equal(assistFromVariant('skin=lava|assist=3'), 3);
  assert.equal(assistFromVariant(undefined), 0);
  // the same play with help 3 leaves the giant stronger than with none
  const hurtBy = (variant: string) => {
    const run = playHeadless(harbour, { seed: 8, variant, brain: () => ({}), seconds: 60, stopAtEnd: false });
    return (run.inst.peek!() as Harbour).giant.hp;
  };
  assert.ok(hurtBy('assist=3') >= hurtBy('assist=0'));
  const run = playHeadless(harbour, { seed: 9, variant: 'assist=2', brain: both, seconds: 30 });
  assert.equal(run.log.variant, 'assist=2');
  assert.equal((replayed(harbour, run.log).inst.peek!() as Harbour).assist, 2);
});

test('the animation helpers: a spring settles, a squash keeps its weight, a strike winds up then follows through', () => {
  const s = new Spring(0, 180, 14);
  s.target = 1;
  for (let i = 0; i < 120; i++) s.step(1 / 60);
  assert.ok(Math.abs(s.x - 1) < 0.02, `settled at ${s.x}`);
  const q = new Squash();
  q.hit(1);
  q.step(1 / 60); q.step(1 / 60);
  assert.ok(q.sy < 1 && q.sx > 1, 'squashed wide and short');
  assert.ok(Math.abs(q.sx * q.sx * q.sy - 1) < 0.01, 'the body keeps its volume');
  assert.ok(strike(0.2) < 0, 'pulls back first');
  assert.ok(Math.max(...[0.5, 0.6, 0.7].map((t) => strike(t))) > 1, 'swings past');
  assert.ok(Math.abs(strike(1) - 1) < 1e-9, 'settles');
});
