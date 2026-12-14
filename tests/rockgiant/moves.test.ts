/**
 * Rock Giant's moves (28 November 2026): punches pressed quickly chain jab, cross, slam; a held punch let go is a
 * charged punch; a punch in the air is a ground-pound; a falling tall house knocks into its neighbour (dominoes); and
 * help after losses softens the hits.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARGE_TIME, DT, GROUND, MOVES, NO_KEYS, hurt, newGame, step, type Game, type Keys } from '../../src/rockgiant/sim.ts';

const run = (g: Game, seconds: number, keys: Partial<Keys> = {}) => { for (let i = 0; i < seconds / DT; i++) step(g, { ...NO_KEYS, ...keys }); };
const tap = (g: Game, k: keyof Keys) => { step(g, { ...NO_KEYS, [k]: true }); step(g, NO_KEYS); };
/** A quiet town: no soldiers, the giant standing just before the first house. */
function town(): Game {
  const g = newGame(3);
  g.foes = [];
  g.spawnT = 999;
  const house = g.buildings[0];
  g.giant.x = house.x - 60; g.giant.face = 1;
  return g;
}

test('punches pressed quickly chain jab, cross, slam, and the slam hits twice as hard', () => {
  const g = town();
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) {
    tap(g, 'punch');
    seen.push(g.giant.move);
    run(g, MOVES[g.giant.move].dur + 0.02);
  }
  assert.deepEqual(seen, ['jab', 'cross', 'slam']);
  assert.equal(MOVES.slam.building, 2 * MOVES.jab.building);
});

test('a pause breaks the chain back to a jab', () => {
  const g = town();
  tap(g, 'punch'); run(g, MOVES.jab.dur + 0.02);
  run(g, 1);
  tap(g, 'punch');
  assert.equal(g.giant.move, 'jab');
});

test('hold punch, let go: a charged punch knocks a house down in one go', () => {
  const g = town();
  const house = g.buildings[0];
  run(g, CHARGE_TIME + 0.2, { punch: true });
  const hpBefore = house.hp;
  step(g, NO_KEYS);
  assert.equal(g.giant.move, 'charge');
  run(g, MOVES.charge.dur + 0.05);
  assert.ok(hpBefore - house.hp >= MOVES.charge.building - 1 || house.downT >= 0, `house hp ${hpBefore} -> ${house.hp}`);
});

test('a punch in the air is a ground-pound: it cracks the buildings beside the giant', () => {
  const g = town();
  const house = g.buildings[0];
  g.giant.x = house.x + house.w / 2;
  tap(g, 'jump');
  run(g, 0.2);
  tap(g, 'punch');
  assert.ok(g.giant.pound);
  let pounded = false;
  for (let i = 0; i < 60 && !pounded; i++) { step(g, NO_KEYS); pounded = g.events.some((e) => e.type === 'pound'); }
  assert.ok(pounded, 'it landed as a pound');
  assert.equal(g.giant.y, GROUND);
  assert.ok(house.hp < house.max);
});

test('dominoes: a tall house that falls knocks into its neighbour', () => {
  const g = town();
  // (a tall house with a neighbour close enough to fall on: the town leaves gaps for its set pieces)
  const i = g.buildings.findIndex((b, k) => (b.kind === 'tall' || b.kind === 'tower') && g.buildings[k + 1] && g.buildings[k + 1].kind !== 'gate' && g.buildings[k + 1].x - (b.x + b.w) < b.h * 0.6);
  const tall = g.buildings[i], next = g.buildings[i + 1];
  g.giant.x = tall.x - 60; g.giant.face = 1;
  tall.hp = 1;
  const before = next.hp;
  tap(g, 'punch');
  run(g, 0.5);
  assert.ok(tall.downT >= 0, 'the tall house fell');
  assert.ok(next.hp < before || next.downT >= 0, 'and knocked its neighbour');
});

test('help after losses: the same hit hurts less', () => {
  const a = newGame(4), b = newGame(4, false, { assist: 3 });
  hurt(a, 10, 0); hurt(b, 10, 0);
  assert.ok(b.giant.hp > a.giant.hp);
});
