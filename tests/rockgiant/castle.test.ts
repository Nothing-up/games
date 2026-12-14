/**
 * Rock Giant: The Castle (28 November 2026): the eight-year-old's castle on the hill and his dragon, which "flies,
 * breathes fire, and has to be pulled out of the sky". A fair scripted player must win it through the engine, a play
 * must replay exactly, and each way of bringing the dragon down must work.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import rockGiant from '../../src/rockgiant/cartridge.ts';
import { knight } from './brains.ts';
import * as dragonFile from '../../src/rockgiant/dragon.ts';
import { DRAGON, fireSpan, isDown, isLow } from '../../src/rockgiant/dragon.ts';
/** Stage 2 on its own: the retry that starts at the castle gate. */
const atCastle = { checkpoint: true, variant: 'stone|stone|resume=castle' };
import * as sim from '../../src/rockgiant/sim.ts';
import { ARENA_L, DT, GATE_X, NO_KEYS, gate, newGame, step, type Game } from '../../src/rockgiant/sim.ts';

test("the dragon's copied numbers still match the rules'", () => {
  for (const k of ['GROUND', 'ARENA_L', 'ARENA_R', 'DT', 'GIANT_H'] as const) assert.equal(dragonFile[k], sim[k], k);
});

for (const seed of [1, 2, 3]) {
  test(`a fair player takes the castle and beats the dragon, and the play replays the same (seed ${seed})`, () => {
    const run = playHeadless(rockGiant, { seed, brain: knight, seconds: 600, ...atCastle });
    const g = run.inst.peek!() as Game;
    assert.equal(run.status.phase, 'won', `ended ${run.status.phase} after ${run.seconds.toFixed(0)} s: ${JSON.stringify(run.inst.summary!())}`);
    assert.equal(g.level, 'castle');
    assert.ok(g.buildings.some((b) => b.kind === 'keep') && g.buildings.some((b) => b.kind === 'wall'), 'the castle has walls and keeps');
    assert.ok(g.giant.hp < 100 || g.townHurt > 0, 'the fight cost something');
    const again = replayed(rockGiant, JSON.parse(JSON.stringify(run.log)));
    assert.equal(again.status.phase, 'won');
    assert.equal((again.inst.peek!() as Game).giant.hp, g.giant.hp);
  });
}

/** A castle game started at the dragon, with the dragon set up as asked. */
function atDragon(setup: (g: Game) => void): Game {
  const g = newGame(5, true, { level: 'castle' });
  for (let i = 0; i < 3 / DT; i++) step(g, NO_KEYS); // it flies in
  setup(g);
  return g;
}

test('grab the dragon as it swoops low: it is pulled out of the sky', () => {
  const g = atDragon((g) => { const d = g.dragon!; d.action = 'swoop'; d.t = 0.6; d.swoopDir = -1; d.y = DRAGON.swoopY; d.x = g.giant.x + 100; });
  step(g, { ...NO_KEYS, grab: true });
  assert.ok(isDown(g.dragon!), `it is ${g.dragon!.action}`);
  assert.ok(g.dragon!.pulled);
});

test('three rocks thrown up at the flying dragon knock it down, and punches count extra while it is down', () => {
  const g = atDragon(() => {});
  const d = g.dragon!;
  d.action = 'fly'; d.dur = 99;
  for (let n = 0; n < 3; n++) {
    const before = d.airHits;
    const rock = sim.newGame(1).things[0];
    rock.state = 'flying'; rock.harmful = true; rock.x = d.x; rock.y = d.y; rock.vx = 0; rock.vy = 0;
    g.things.push(rock);
    step(g, NO_KEYS);
    assert.ok(d.airHits > before || isDown(d), 'the rock hit it');
  }
  assert.ok(isDown(d), 'knocked down');
  const hp = d.hp;
  g.giant.x = d.x - 120; g.giant.face = 1;
  step(g, { ...NO_KEYS, punch: true });
  for (let i = 0; i < 20; i++) step(g, NO_KEYS);
  assert.ok(hp - d.hp >= 4, `a jab on the ground did ${hp - d.hp}`);
});

test("standing in the dragon's fire hurts; stepping out of it does not", () => {
  const burn = (away: boolean) => {
    const g = atDragon((g) => { const d = g.dragon!; d.action = 'breathe'; d.t = 0; d.dur = 2.6; d.fireX = g.giant.x + (away ? 600 : 0); });
    const hp = g.giant.hp;
    for (let i = 0; i < 2.4 / DT; i++) step(g, NO_KEYS);
    return hp - g.giant.hp;
  };
  assert.ok(burn(false) > 0, 'the fire hurt');
  assert.equal(burn(true), 0);
});
