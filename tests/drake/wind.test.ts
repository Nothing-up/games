/**
 * Drake's World: wind and broadsides (RTS review item 10, 26 November). Ships are fastest with the wind on the beam
 * and slowest into it; troops do not care; the wind shifts unless held. A ship's great guns bear from its sides:
 * in range it turns to lay a broadside, and its bow chasers alone throw less.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cmdAttack, cmdMove } from '../../src/drake/sim/orders.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import { step } from '../../src/drake/sim/step.ts';
import type { MissionSpec } from '../../src/drake/sim/types.ts';
import { windFactor, windFrom } from '../../src/drake/sim/wind.ts';
import { createWorld } from '../../src/drake/sim/world.ts';

const T = (n: number) => n * 32 + 16;
function sea(wind: MissionSpec['wind']): Sim {
  const m: MissionSpec = {
    id: 't', title: 't', briefing: [''], faction: 'sea_dogs', map: { w: 70, h: 40, seed: 9 }, start: { timber: 0, bullion: 0 },
    units: [], objectives: [{ type: 'destroy_enemies' }], wind,
    // a keep of each side in far corners, so the game neither ends at once nor has guns near the tests
    buildings: [{ type: 'keep', x: 2, y: 2 }, { type: 'outpost', team: 'enemy', x: 67, y: 37 }],
  };
  const sim = createWorld(m, 'normal');
  step(sim);
  return sim;
}
const run = (sim: Sim, s: number) => { for (let i = 0; i < s * 30; i++) step(sim); };

test('the wind from the west: fastest on the beam, slower before it, slowest into it; troops do not care', () => {
  const sim = sea({ from: 270, strength: 1, shifts: false });
  assert.equal(windFrom(sim.s.wind!.a), 'west');
  const g = sim.spawnUnit('galleon', T(30), T(20), 'player');
  const east = windFactor(sim, g, 1, 0), west = windFactor(sim, g, -1, 0), north = windFactor(sim, g, 0, -1);
  const closeHauled = windFactor(sim, g, -0.6, -0.8);
  assert.ok(north > east && east > 1, 'beam reach ' + north.toFixed(2) + ' beats running ' + east.toFixed(2));
  assert.ok(closeHauled < 1 && west < closeHauled, 'close-hauled ' + closeHauled.toFixed(2) + ', into it ' + west.toFixed(2));
  assert.ok(west < 0.7);
  const pike = sim.spawnUnit('pikemen', T(3), T(3), 'player');
  assert.equal(windFactor(sim, pike, -1, 0), 1);
  // a pinnace can row: it feels half as much
  const p = sim.spawnUnit('worker', T(30), T(24), 'player');
  assert.ok(windFactor(sim, p, -1, 0) > west);
});

test('a galleon sails the same water faster downwind than up it', () => {
  const timeTo = (fromX: number, toX: number) => {
    const sim = sea({ from: 270, strength: 0.8, shifts: false });
    const g = sim.spawnUnit('galleon', T(fromX), T(20), 'player');
    sim.rebuildIndex();
    cmdMove(sim, [g], T(toX), T(20));
    let t = 0;
    while (g.orders.length && t < 30 * 120) { step(sim); t++; }
    return t / 30;
  };
  const down = timeTo(10, 50), up = timeTo(50, 10);
  assert.ok(up > down * 1.4, 'upwind ' + up.toFixed(1) + ' s against downwind ' + down.toFixed(1) + ' s');
});

test('a flat calm changes nothing, and a held wind does not shift', () => {
  const calm = sea(false);
  const g = calm.spawnUnit('galleon', T(30), T(20), 'player');
  assert.equal(windFactor(calm, g, -1, 0), 1);
  const held = sea({ from: 90, strength: 0.6, shifts: false });
  const a = held.s.wind!.a;
  run(held, 400);
  assert.equal(held.s.wind!.a, a);
});

test('the wind shifts as the game goes on, and says so', () => {
  const sim = sea(undefined);
  const a = sim.s.wind!.a;
  let said = 0;
  for (let i = 0; i < 30 * 600; i++) { step(sim); said += sim.events.filter((e) => e.t === 'toast' && e.text.startsWith('The wind')).length; }
  assert.notEqual(sim.s.wind!.a, a);
  assert.ok(said > 0, 'a toast when it veers or backs');
});

test('in range, a galleon turns its side to the enemy to fire a broadside', () => {
  const sim = sea(false);
  const g = sim.spawnUnit('galleon', T(30), T(20), 'player');
  const foe = sim.spawnUnit('galleon', T(34), T(20), 'enemy');
  foe.stance = 'hold'; foe.orders = [{ k: 'hold' }];
  g.angle = 0; // bow on, pointing straight at it
  sim.rebuildIndex();
  cmdAttack(sim, [g], foe.id);
  run(sim, 3);
  const bearing = Math.atan2(foe.y - g.y, foe.x - g.x);
  let rel = Math.abs(bearing - g.angle) % (Math.PI * 2);
  if (rel > Math.PI) rel = Math.PI * 2 - rel;
  assert.ok(Math.abs(rel - Math.PI / 2) < 0.5, 'beam on: ' + (rel * 180 / Math.PI).toFixed(0) + ' degrees off the bow');
  assert.ok(foe.hp < foe.maxHp, 'and it fired');
});

test('bow chasers throw less than a broadside', () => {
  const damageIn = (turn: boolean) => {
    const sim = sea(false);
    const g = sim.spawnUnit('galleon', T(30), T(20), 'player');
    const foe = sim.spawnUnit('manowar', T(34), T(20), 'enemy');
    foe.stance = 'hold'; foe.orders = [{ k: 'hold' }];
    g.stance = 'hold'; g.orders = [{ k: 'hold' }];
    g.angle = turn ? Math.PI / 2 : 0;
    sim.rebuildIndex();
    // hold the angle: a held ship would turn to bear, so put it back each step
    const start = foe.hp;
    for (let i = 0; i < 30 * 10; i++) { step(sim); g.angle = turn ? Math.PI / 2 : 0; }
    return start - foe.hp;
  };
  const chase = damageIn(false), broadside = damageIn(true);
  assert.ok(chase > 0, 'the chasers fire');
  assert.ok(broadside > chase * 2, 'broadside ' + broadside + ' against chasers ' + chase);
});
