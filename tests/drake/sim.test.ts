/**
 * Drake's World: simulation tests, run with Node's own test runner (`pnpm run test:drake`). No screen: the sim
 * runs headless on its fixed 30 Hz step.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, validateMission } from '../../src/drake/sim/world.ts';
import { step } from '../../src/drake/sim/step.ts';
import { runBot } from '../../src/drake/sim/bot.ts';
import { saveGame, loadGame } from '../../src/drake/sim/save.ts';
import { cmdMove, cmdBuild, cmdHarvest, cmdResearch, smartOrder } from '../../src/drake/sim/orders.ts';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { missionFromConfig } from '../../src/drake/config.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import type { MissionSpec } from '../../src/drake/sim/types.ts';

const mission = (id: string) => JSON.parse(JSON.stringify(MISSIONS.find((m) => m.id === id)!)) as MissionSpec;

function run(sim: Sim, seconds: number, each?: (sim: Sim) => void) {
  const n = Math.round(seconds * 30);
  for (let i = 0; i < n && !sim.s.outcome; i++) { each?.(sim); step(sim); }
  return sim;
}

test('every mission file is sound', () => {
  for (const m of MISSIONS) assert.deepEqual(validateMission(m), [], m.id);
});

test('every mission runs five minutes without error, and the commander never goes into debt', () => {
  for (const m of MISSIONS) {
    const sim = createWorld(mission(m.id));
    run(sim, 300, (s) => {
      runBot(s);
      assert.ok(s.s.teams.enemy.timber >= 0 && s.s.teams.enemy.bullion >= 0, m.id + ' enemy in debt');
      assert.ok(s.s.teams.player.timber >= 0 && s.s.teams.player.bullion >= 0, m.id + ' player in debt');
    });
    for (const u of sim.s.units) assert.ok(Number.isFinite(u.x) && Number.isFinite(u.y), m.id + ' unit off the chart');
  }
});

test('golden run: the bot builds the shipyard in mission 1', () => {
  const sim = run(createWorld(mission('sea-dogs/01')), 600, runBot);
  assert.equal(sim.s.outcome?.result, 'win');
  assert.ok(sim.s.time < 400, 'took ' + sim.s.time.toFixed(0) + ' s');
});

test('same seed and same orders give the same game', () => {
  const a = run(createWorld(mission('sea-dogs/03')), 240, runBot);
  const b = run(createWorld(mission('sea-dogs/03')), 240, runBot);
  assert.equal(JSON.stringify(a.s), JSON.stringify(b.s));
});

test('a save resumes exactly', () => {
  const a = run(createWorld(mission('sea-dogs/06')), 120, runBot);
  const file = JSON.parse(JSON.stringify(saveGame(a)));
  const b = loadGame(file, 'sea-dogs/06');
  assert.ok(b);
  run(a, 60, runBot);
  run(b!, 60, runBot);
  assert.equal(JSON.stringify(a.s.units.map((u) => [u.id, Math.round(u.x), Math.round(u.y), u.hp])), JSON.stringify(b!.s.units.map((u) => [u.id, Math.round(u.x), Math.round(u.y), u.hp])));
});

test('a save from another engine version is refused', () => {
  const a = createWorld(mission('sea-dogs/01'));
  const file = saveGame(a);
  file.engine = 1;
  assert.equal(loadGame(file), null);
});

test('doing nothing loses the raid mission', () => {
  const sim = run(createWorld(mission('sea-dogs/04')), 700);
  assert.equal(sim.s.outcome?.result, 'lose');
});

test('doing nothing loses to the commander in mission 6', () => {
  const sim = run(createWorld(mission('sea-dogs/06'), 'hard'), 1500);
  assert.equal(sim.s.outcome?.result, 'lose');
});

test('the bot wins Shoals of Gold and Red Reef', () => {
  for (const id of ['sea-dogs/02', 'sea-dogs/03']) {
    const sim = run(createWorld(mission(id)), 1500, (s) => runBot(s, { armyFirst: 5, build: ['galleon', 'caravel'] }));
    assert.equal(sim.s.outcome?.result, 'win', id + ' at ' + sim.s.time.toFixed(0) + ' s: ' + JSON.stringify(sim.s.objectives.map((o) => [o.id, o.state])));
  }
});

test('the old stage settings still build a game, and you can lose it', () => {
  const m = missionFromConfig({ stage_type: 'skirmish', title: 'Test' });
  assert.deepEqual(validateMission(m), []);
  const sim = createWorld(m);
  assert.ok(sim.s.buildings.some((b) => b.team === 'player' && b.type === 'keep'));
  assert.ok(sim.s.buildings.filter((b) => b.type === 'outpost').length === 3);
  // knock the keep down by hand: the stage must be lost
  for (const b of sim.s.buildings) if (b.team === 'player') b.hp = 0;
  run(sim, 1);
  assert.equal(sim.s.outcome?.result, 'lose');
});

test('"sink all enemies" waits for enemy buildings too (bug fix)', () => {
  const m = missionFromConfig({ stage_type: 'skirmish' });
  const sim = createWorld(m);
  for (const u of sim.s.units) if (u.team === 'enemy') u.hp = 0;
  run(sim, 1);
  const o = sim.s.objectives.find((x) => x.spec.type === 'destroy_enemies')!;
  assert.equal(o.state, 'active', 'outposts still stand');
});

test('several ships sunk in one step each pay their bounty (bug fix)', () => {
  const sim = createWorld(missionFromConfig({ stage_type: 'skirmish' }));
  run(sim, 0.2);
  const before = sim.s.teams.player.bullion;
  const skiffs = sim.s.units.filter((u) => u.type === 'skiff');
  assert.ok(skiffs.length >= 3);
  for (const u of skiffs) u.hp = 0;
  run(sim, 0.1);
  assert.equal(sim.s.teams.player.bullion - before, 35 * skiffs.length);
});

test('ships route round islands to the far side of the chart', () => {
  const m = mission('sea-dogs/06');
  m.units = m.units.filter((u) => u.team !== 'enemy');
  m.buildings = m.buildings.filter((b) => b.team !== 'enemy');
  m.commander = undefined;
  m.objectives = [{ type: 'survive', seconds: 9999 }];
  const sim = createWorld(m);
  const g = sim.s.units.find((u) => u.team === 'player' && u.type === 'galleon')!;
  // the far side of the enemy island
  cmdMove(sim, [g], 70 * 32, 4 * 32);
  run(sim, 90);
  assert.ok(Math.hypot(g.x - 70 * 32, g.y - 4 * 32) < 160, 'galleon got to ' + g.x.toFixed(0) + ',' + g.y.toFixed(0));
});

test('fifty ships cross the strait and none is stuck', () => {
  const m = mission('sea-dogs/07');
  m.buildings = m.buildings.filter((b) => b.team !== 'enemy');
  m.units = [{ type: 'caravel', x: 30, y: 40, count: 24 }, { type: 'caravel', x: 40, y: 44, count: 24 }, { type: 'galleon', x: 20, y: 34, count: 2 }];
  m.commander = undefined;
  m.objectives = [{ type: 'survive', seconds: 9999 }];
  const sim = createWorld(m);
  const ships = sim.s.units.filter((u) => u.team === 'player');
  assert.equal(ships.length, 50);
  cmdMove(sim, ships, 48 * 32, 6 * 32);
  const still = new Map<number, number>();
  let last = new Map(ships.map((u) => [u.id, [u.x, u.y]]));
  run(sim, 150, (s) => {
    if (s.s.tick % 30) return;
    for (const u of ships) {
      const [px, py] = last.get(u.id)!;
      // in formation a fleet of fifty spreads wide: a ship with its order done is at its slot, not stuck
      const arrived = !u.orders.length || Math.hypot(u.x - 48 * 32, u.y - 6 * 32) < 260;
      still.set(u.id, !arrived && Math.hypot(u.x - px, u.y - py) < 4 ? (still.get(u.id) || 0) + 1 : 0);
      assert.ok((still.get(u.id) || 0) <= 5, 'ship ' + u.id + ' stuck at ' + u.x.toFixed(0) + ',' + u.y.toFixed(0));
    }
    last = new Map(ships.map((u) => [u.id, [u.x, u.y]]));
  });
  const arrived = ships.filter((u) => u.y < 14 * 32).length;
  assert.ok(arrived >= 45, arrived + ' of 50 through');
});

test('200 ships: one step under 4 ms', () => {
  const m = mission('sea-dogs/12');
  m.units = [{ type: 'galleon', x: 30, y: 20, count: 24 }, { type: 'caravel', x: 30, y: 30, count: 24 }, { type: 'galleon', x: 30, y: 40, count: 24 }, { type: 'caravel', x: 30, y: 50, count: 24 },
    { type: 'galleon', team: 'enemy', x: 70, y: 20, count: 24, order: 'idle' }, { type: 'caravel', team: 'enemy', x: 70, y: 30, count: 24, order: 'idle' }, { type: 'galleon', team: 'enemy', x: 70, y: 40, count: 24, order: 'idle' }, { type: 'caravel', team: 'enemy', x: 70, y: 50, count: 24, order: 'idle' },
    { type: 'frigate', x: 20, y: 36, count: 8 }];
  const sim = createWorld(m);
  assert.ok(sim.s.units.length >= 200);
  const mine = sim.s.units.filter((u) => u.team === 'player');
  cmdMove(sim, mine, 70 * 32, 36 * 32, false, true);
  run(sim, 3);
  const t0 = performance.now();
  run(sim, 10);
  const per = (performance.now() - t0) / 300;
  assert.ok(per < 4, per.toFixed(2) + ' ms a step');
});

test('workers build where they are told, and pay for it', () => {
  const sim = createWorld(mission('sea-dogs/01'));
  const ws = sim.s.units.filter((u) => u.type === 'worker');
  sim.s.teams.player.timber = 400;
  const keep = sim.s.buildings[0];
  let placed = null;
  for (let r = 3; r < 10 && !placed; r++) for (let a = 0; a < 12 && !placed; a++) placed = cmdBuild(sim, [ws[0]], 'shipyard', keep.x + Math.cos(a) * r * 32, keep.y + Math.sin(a) * r * 32);
  assert.ok(placed);
  assert.equal(sim.s.teams.player.timber, 100);
  run(sim, 40);
  assert.ok(placed!.complete);
});

test('right-click on a wooded island sets workers to chop, and timber comes home', () => {
  const sim = createWorld(mission('sea-dogs/01'));
  const ws = sim.s.units.filter((u) => u.type === 'worker');
  const tree = sim.s.trees[0];
  assert.equal(smartOrder(sim, ws, tree.x, tree.y), 'harvest');
  run(sim, 60);
  assert.ok(sim.s.teams.player.totalTimber >= 50, 'timber ' + sim.s.teams.player.totalTimber);
  cmdHarvest(sim, ws, sim.s.shoals[0].id, 'bullion');
  run(sim, 40);
  assert.ok(sim.s.teams.player.totalBullion > 0);
});

test('the keep can be raised to a Harbour Town once there is a shipyard', () => {
  const sim = createWorld(mission('sea-dogs/06'));
  const keep = sim.s.buildings.find((b) => b.team === 'player' && b.type === 'keep')!;
  assert.equal(sim.whyNot('player', 'harbour'), '');
  assert.ok(cmdResearch(sim, keep, 'harbour'));
  run(sim, 45);
  assert.equal(keep.type, 'harbour');
  assert.equal(sim.tier('player'), 2);
  assert.equal(sim.whyNot('player', 'foundry'), '');
});
