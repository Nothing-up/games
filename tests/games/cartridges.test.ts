/**
 * Every cartridge must be winnable by a scripted player through the engine (the same input path as the page), and a
 * recorded play must replay to the same end (27 November 2026). Rock Giant's finer balance tests are in
 * tests/rockgiant; these check the games as the engine runs them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import kraken from '../../src/kraken/cartridge.ts';
import rockGiant from '../../src/rockgiant/cartridge.ts';
import { type Game } from '../../src/rockgiant/sim.ts';
import { bothStages } from '../rockgiant/brains.ts';

for (const seed of [1, 2, 3]) {
  test(`Rock Giant through the engine: a scripted player wins both stages, and the play replays the same (seed ${seed})`, () => {
    const run = playHeadless(rockGiant, { seed, brain: bothStages, seconds: 1000 });
    assert.equal(run.status.phase, 'won', `ended ${run.status.phase} after ${run.seconds.toFixed(0)} s`);
    assert.equal((run.inst.peek!() as Game).level, 'castle', 'the win is the dragon, in stage 2');
    assert.ok(typeof run.status.time === 'number' && run.status.time > 20);
    const again = replayed(rockGiant, JSON.parse(JSON.stringify(run.log)));
    const a = run.inst.peek!() as Game, b = again.inst.peek!() as Game;
    assert.equal(again.status.phase, 'won');
    assert.equal(b.giant.hp, a.giant.hp);
    assert.equal(b.smashed, a.smashed);
    assert.equal(b.t, a.t);
  });
}

test('Rock Giant: losing at the boss offers the checkpoint, and the checkpoint starts at the fight', () => {
  const run = playHeadless(rockGiant, { seed: 4, checkpoint: true, brain: () => ({}), seconds: 200 });
  assert.equal(run.status.phase, 'lost');
  assert.equal(run.status.checkpoint, true);
  assert.equal(run.status.title, 'CRUMBLED!');
});

// ---- Inky the Kraken: tap the ships, then the crab's eyes, then its claws -----------------------------------------
interface KrakenPeek {
  phase: string; thrown: number;
  ships: { x: number; size: number; n: number; fleeing: boolean; delay: number }[];
  crab: { state: string } | null;
  eyes(): { x: number; y: number } | null; claw(i: number): { x: number; y: number } | null; surf: number;
}
const inkyBrain: Brain = (inst, i) => {
  if (i % 20 !== 0) return {};
  const k = inst.peek!() as KrakenPeek;
  if (k.phase === 'title' || k.phase === 'done') return { taps: [{ x: 800, y: 450 }] };
  if (k.phase === 'ships') {
    const sh = k.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480);
    return sh ? { taps: [{ x: sh.x, y: k.surf - 40 * sh.size }] } : {};
  }
  if (k.phase === 'crabInk') { const e = k.eyes(); return e ? { taps: [e] } : {}; }
  if (k.phase === 'crabClaws') { const c = k.claw((i / 20) % 2); return c ? { taps: [c] } : {}; }
  return {};
};

test('Inky the Kraken through the engine: a five-year-old\'s taps win the crown, and the play replays the same', () => {
  const run = playHeadless(kraken, { seed: 5, brain: inkyBrain, seconds: 300 });
  const k = run.inst.peek!() as KrakenPeek;
  assert.equal(run.status.phase, 'won', `stuck in ${k.phase} after ${run.seconds.toFixed(0)} s, ${k.thrown} sailors thrown`);
  assert.ok(k.thrown >= 10, `only ${k.thrown} sailors thrown`);
  assert.ok(run.svc.voice.log.includes('crown'), 'the narrator says the crown line');
  const again = replayed(kraken, JSON.parse(JSON.stringify(run.log)));
  assert.equal(again.status.phase, 'won');
  assert.equal((again.inst.peek!() as KrakenPeek).thrown, k.thrown);
});

test('Inky the Kraken: nothing can be lost, even with no taps at all', () => {
  const run = playHeadless(kraken, { seed: 6, brain: (_, i) => (i === 30 ? { taps: [{ x: 800, y: 450 }] } : {}), seconds: 120 });
  assert.equal(run.status.phase, 'play');
  const k = run.inst.peek!() as KrakenPeek;
  assert.notEqual(k.phase, 'title', 'one tap starts the game');
  assert.ok(run.svc.voice.log.includes('hintShip'), 'the narrator says what to tap when nothing happens');
});
