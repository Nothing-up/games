/**
 * Drake's World: fleets that sail as fleets (RTS review item 5, 25 November). A group ordered together keeps its
 * slowest ship's pace and arrives together, forms up across its heading, and a fleet at rest spreads out instead of
 * piling into one spot.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../../src/drake/sim/world.ts';
import { step } from '../../src/drake/sim/step.ts';
import { cmdMove } from '../../src/drake/sim/orders.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import type { MissionSpec, UnitPlacement } from '../../src/drake/sim/types.ts';

/** An empty chart of open sea: no land, no enemy, nothing to lose. */
function openSea(units: UnitPlacement[]): Sim {
  const m: MissionSpec = {
    id: 'test/open-sea', title: 'Open sea', briefing: [], faction: 'sea_dogs',
    map: { w: 80, h: 40, seed: 7, islands: [] }, start: { timber: 0, bullion: 0 },
    units, buildings: [], objectives: [{ type: 'survive', seconds: 99999 }], lose: [],
  };
  return createWorld(m);
}
const run = (sim: Sim, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 30; i++) { each?.(); step(sim); } };

test('a mixed fleet keeps the slowest ship\'s pace and arrives together', () => {
  const sim = openSea([{ type: 'caravel', x: 6, y: 16, count: 3 }, { type: 'galleon', x: 6, y: 20, count: 3 }]);
  const fleet = sim.s.units;
  cmdMove(sim, fleet, 70 * 32, 18 * 32);
  let first = -1, last = -1;
  run(sim, 60, () => {
    const done = fleet.filter((u) => !u.orders.length).length;
    if (done && first < 0) first = sim.s.time;
    if (done === fleet.length && last < 0) last = sim.s.time;
  });
  assert.ok(first > 0 && last > 0, 'the fleet arrived (' + first + ', ' + last + ')');
  // caravels sail at 132, galleons at 82: apart they would arrive some 9 s apart over this distance
  assert.ok(last - first < 3, 'arrived ' + (last - first).toFixed(1) + ' s apart');
});

test('a fleet forms up across its heading', () => {
  const sim = openSea([{ type: 'galleon', x: 6, y: 18, count: 9 }]);
  const fleet = sim.s.units;
  cmdMove(sim, fleet, 60 * 32, 18 * 32); // due east
  run(sim, 40);
  const xs = fleet.map((u) => u.x), ys = fleet.map((u) => u.y);
  const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
  assert.ok(spread(ys) > spread(xs) * 1.5, 'line abreast: across ' + spread(ys).toFixed(0) + ' px, along ' + spread(xs).toFixed(0) + ' px');
  for (const u of fleet) assert.ok(Math.abs(Math.cos(u.angle)) > 0.8 && Math.cos(u.angle) > 0, 'ship ' + u.id + ' faces east');
});

test('ships at rest spread out instead of piling up', () => {
  const sim = openSea([{ type: 'galleon', x: 30, y: 18 }, { type: 'galleon', x: 30, y: 18 }, { type: 'galleon', x: 30, y: 18 }, { type: 'galleon', x: 30, y: 18 }, { type: 'caravel', x: 30, y: 18 }]);
  const us = sim.s.units;
  run(sim, 15);
  let closest = Infinity;
  for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) closest = Math.min(closest, Math.hypot(us[i].x - us[j].x, us[i].y - us[j].y));
  assert.ok(closest > 28, 'closest pair ' + closest.toFixed(1) + ' px apart');
  for (const u of us) assert.equal(u.orders.length, 0, 'settling gives no orders');
});

test('a straggler far from the fleet sails at its own speed to catch up', () => {
  const sim = openSea([{ type: 'galleon', x: 10, y: 18, count: 3 }, { type: 'caravel', x: 40, y: 30 }]);
  const all = sim.s.units;
  cmdMove(sim, all, 60 * 32, 18 * 32);
  const caravel = all.find((u) => u.type === 'caravel')!;
  const galleon = all.find((u) => u.type === 'galleon')!;
  const o = caravel.orders[0], g = galleon.orders[0];
  assert.ok(o && o.k === 'move' && o.pace === undefined, 'the straggler has no pace');
  assert.ok(g && g.k === 'move' && g.pace === 82, 'the galleons keep their own pace');
});
