/**
 * Drake's World: skirmish (RTS review item 6, 25 November). Random charts from a seed: sound, repeatable, fair, and
 * winnable by a scripted player who masses a fleet; lost by one who does nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSkirmish, SKIRMISH_SIZES, type SkirmishSize } from '../../src/drake/missions/skirmish.ts';
import { missionFromConfig } from '../../src/drake/config.ts';
import { createWorld, validateMission } from '../../src/drake/sim/world.ts';
import { tileIdx } from '../../src/drake/sim/map.ts';
import { step } from '../../src/drake/sim/step.ts';
import { skirmishPlay } from './plays.ts';

const SIZES = Object.keys(SKIRMISH_SIZES) as SkirmishSize[];

test('every skirmish chart is sound, and a galleon can sail from your harbour to his', () => {
  for (const size of SIZES) for (let seed = 1; seed <= 12; seed++) {
    const m = makeSkirmish(seed * 7919, size);
    assert.deepEqual(validateMission(m), [], size + ' ' + seed);
    const sim = createWorld(m);
    const mine = sim.s.buildings.find((b) => b.team === 'player')!;
    const his = sim.s.buildings.find((b) => b.team === 'enemy' && b.tags.includes('admiral'))!;
    assert.ok(mine && his, size + ' ' + seed + ': both keeps placed');
    const a = sim.router.nearestPassable('large', tileIdx(sim.map, mine.x + mine.r + 20, mine.y), 6);
    const b = sim.router.nearestPassable('large', tileIdx(sim.map, his.x - his.r - 20, his.y), 6);
    assert.ok(Number.isFinite(sim.router.build('large', b).dist[a]), size + ' ' + seed + ': no sea route between the harbours');
  }
});

test('a seed always gives the same chart, and another seed another', () => {
  assert.deepEqual(makeSkirmish(4242, 'medium'), makeSkirmish(4242, 'medium'));
  assert.notDeepEqual(makeSkirmish(4242, 'medium').map.islands, makeSkirmish(4243, 'medium').map.islands);
});

test('the chart is fair: every island has its twin across the centre', () => {
  const m = makeSkirmish(77, 'large');
  const { w, h } = m.map;
  const isl = m.map.islands!;
  for (const a of isl) assert.ok(isl.some((b) => Math.abs(b.x - (w - a.x)) < 1e-9 && Math.abs(b.y - (h - a.y)) < 1e-9 && b.rx === a.rx && b.ry === a.ry), 'no twin for ' + a.x.toFixed(1) + ',' + a.y.toFixed(1));
});

test('the stage settings launch a skirmish', () => {
  const m = missionFromConfig({ skirmish: { seed: 5, size: 'small' } });
  assert.equal(m.id, 'skirmish');
  assert.equal(m.map.w, SKIRMISH_SIZES.small.w);
  assert.equal(missionFromConfig({ skirmish: { seed: 5, size: 'nonsense' as SkirmishSize } }).map.w, SKIRMISH_SIZES.medium.w);
});

test('doing nothing loses a small skirmish', () => {
  const sim = createWorld(makeSkirmish(42, 'small'), 'normal');
  for (let i = 0; i < 30 * 900 && !sim.s.outcome; i++) step(sim);
  assert.equal(sim.s.outcome?.result, 'lose');
});

// Since the thinking admiral and the wind (26 Nov) the play is a careful one: it meets his first wave under its own
// guns and then strikes with 14. Over eight charts of each size it won 7 small and 7 medium (it won 7 and 6 before).
for (const [size, seed] of [['small', 7], ['medium', 42]] as const) {
  test('a massed fleet wins a ' + size + ' skirmish on normal', () => {
    const sim = createWorld(makeSkirmish(seed, size), 'normal');
    const play = skirmishPlay(14, 0.5, true);
    for (let i = 0; i < 30 * 2400 && !sim.s.outcome; i++) { play(sim); step(sim); }
    assert.equal(sim.s.outcome?.result, 'win', size + ' ended ' + JSON.stringify(sim.s.outcome) + ' at ' + Math.round(sim.s.time) + ' s');
  });
}
