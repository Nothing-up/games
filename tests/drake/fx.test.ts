/**
 * Drake's World: the effects (look-and-feel plan, phase 2, 26 November). The screen's smoke, splashes and wakes come
 * from events the rules emit. Those events must say enough to draw a broadside, and reading them (or not) must
 * never change the world.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../../src/drake/sim/world.ts';
import { step } from '../../src/drake/sim/step.ts';
import { runBot } from '../../src/drake/sim/bot.ts';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { gunPorts, hullReach } from '../../src/drake/view/ships.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import type { MissionSpec, SimEvent } from '../../src/drake/sim/types.ts';

const mission = (id: string) => JSON.parse(JSON.stringify(MISSIONS.find((m) => m.id === id)!)) as MissionSpec;

/**
 * Mission 6 with three galleons beside the keep, played by the bot for four minutes: a real fight. 'read' drains
 * the events after every step as the screen does; 'left' never touches them; 'silent' throws every one away unmade.
 */
function battle(mode: 'read' | 'left' | 'silent'): { sim: Sim; seen: SimEvent[] } {
  const sim = createWorld(mission('sea-dogs/06'));
  if (mode === 'silent') sim.emit = () => {};
  const keep = sim.s.buildings.find((b) => b.team === 'player')!;
  for (let i = 0; i < 3; i++) sim.spawnUnit('galleon', keep.x + 60 + i * 30, keep.y + 40, 'player');
  const seen: SimEvent[] = [];
  for (let i = 0; i < 30 * 240 && !sim.s.outcome; i++) {
    runBot(sim);
    step(sim);
    if (mode === 'read') seen.push(...sim.events.splice(0));
  }
  return { sim, seen };
}

test('read, left or never made, the events leave the world the same', () => {
  const a = JSON.stringify(battle('read').sim.s);
  assert.equal(JSON.stringify(battle('left').sim.s), a);
  assert.equal(JSON.stringify(battle('silent').sim.s), a);
});

test('every shot says where it came from, where it went and which way the guns faced', () => {
  const { seen } = battle('read');
  const fx = seen.filter((e): e is Extract<SimEvent, { t: 'fx' }> => e.t === 'fx');
  const fires = fx.filter((e) => e.fx === 'fire'), hits = fx.filter((e) => e.fx === 'hit');
  assert.ok(fires.length > 20, 'only ' + fires.length + ' shots in four minutes');
  assert.ok(hits.length > 10, 'only ' + hits.length + ' hits');
  for (const e of fires) {
    assert.ok(['side', 'bow', 'fort'].includes(e.k || ''), 'fire kind ' + e.k);
    for (const v of [e.a, e.tx, e.ty, e.r]) assert.ok(Number.isFinite(v), 'a fire event lacks a number');
    assert.ok(e.text && (e.color === 'player' || e.color === 'enemy'));
  }
  assert.ok(fires.some((e) => e.k === 'side'), 'no broadside was fired');
  for (const e of hits) assert.ok(['hull', 'stone', 'troop', 'water'].includes(e.k || ''), 'hit kind ' + e.k);
  assert.ok(hits.some((e) => e.k === 'hull'), 'no shot struck a hull');
});

test('a ship\'s gun ports lie along her side, inside her length', () => {
  for (const [type, n] of [['galleon', 4], ['manowar', 12], ['frigate', 6], ['caravel', 2]] as const) {
    const r = 18, ps = gunPorts(type, r), reach = hullReach(type, r);
    assert.equal(ps.length, n, type);
    for (const p of ps) { assert.ok(p.y > 0, type + ' port off the starboard side'); assert.ok(Math.abs(p.x) <= reach, type + ' port past the hull'); }
  }
});
