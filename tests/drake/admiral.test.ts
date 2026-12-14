/**
 * Drake's World: the thinking admiral (RTS review item 8, 26 November). Each thing he now does, shown on its own:
 * he knows only what he has seen, raids workers where your warships are not, mends hurt ships, calls off a beaten
 * wave, strikes where you are weakest, and builds to answer your fleet. `smart: false` keeps the old admiral.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSkirmish } from '../../src/drake/missions/skirmish.ts';
import { runCommander } from '../../src/drake/sim/commander.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import { step } from '../../src/drake/sim/step.ts';
import type { MissionSpec, Unit } from '../../src/drake/sim/types.ts';
import { createWorld } from '../../src/drake/sim/world.ts';

function world(edit?: (m: MissionSpec) => void, size: 'small' | 'medium' = 'medium'): Sim {
  const m = makeSkirmish(42, size);
  edit?.(m);
  const sim = createWorld(m, 'normal');
  step(sim); // the first step builds the index the commander reads
  return sim;
}
const run = (sim: Sim, seconds: number) => { for (let i = 0; i < seconds * 30 && !sim.s.outcome; i++) step(sim); };
const hisKeep = (sim: Sim) => sim.s.buildings.find((b) => b.team === 'enemy' && b.tags.includes('admiral'))!;
const myKeep = (sim: Sim) => sim.s.buildings.find((b) => b.team === 'player')!;
const army = (sim: Sim) => sim.s.units.filter((u) => u.team === 'enemy' && u.tags.includes('cmdr'));
/** A ship of his, already counted in his army. */
function his(sim: Sim, type: string, x: number, y: number): Unit {
  const u = sim.spawnUnit(type, x, y, 'enemy');
  u.tags.push('cmdr');
  sim.rebuildIndex();
  return u;
}

test('he knows your harbour from the start, and a building elsewhere only once his ships have seen it', () => {
  const sim = world();
  runCommander(sim);
  const cs = sim.s.commander;
  assert.ok(cs.known?.some((k) => k.id === myKeep(sim).id), 'your keep is known from the start');
  // a storehouse far down the chart, where none of his ships are
  const k = myKeep(sim);
  const far = sim.spawnBuilding('storehouse', k.x + 200, sim.map.ph - 60, 'player');
  sim.rebuildIndex();
  sim.s.tick = 30 * 10; sim.s.time = 10; runCommander(sim);
  assert.ok(!cs.known!.some((x) => x.id === far.id), 'not known while unseen');
  his(sim, 'caravel', far.x + 60, far.y - 40);
  sim.s.tick = 30 * 12; sim.s.time = 12; runCommander(sim);
  assert.ok(cs.known!.some((x) => x.id === far.id), 'known once a caravel sails by');
});

test('between waves he raids your workers where your warships are not', () => {
  const sim = world((m) => { m.commander!.raid = { first: 5, every: 60, size: 2 }; m.commander!.attack!.first = 9999; });
  const k = hisKeep(sim);
  his(sim, 'caravel', k.x - 150, k.y); his(sim, 'patrol', k.x - 150, k.y + 40);
  run(sim, 8);
  const raiders = sim.s.units.filter((u) => u.tags.includes('raider'));
  assert.equal(sim.s.commander.raids, 1, 'one raid sailed');
  assert.equal(raiders.length, 2);
  const workers = sim.s.units.filter((u) => u.team === 'player' && u.type === 'worker');
  const o = raiders[0].orders[0];
  assert.ok(o && o.k === 'attack_move' && workers.some((w) => Math.hypot(w.x - o.x, w.y - o.y) < 300), 'sent at a worker');
});

test('no raid where your warships guard the workers, and none on easy', () => {
  const guarded = world((m) => { m.commander!.raid = { first: 5, every: 60 }; m.commander!.attack!.first = 9999; });
  const k = hisKeep(guarded);
  his(guarded, 'caravel', k.x - 150, k.y);
  for (const w of guarded.s.units.filter((u) => u.team === 'player' && u.type === 'worker')) guarded.spawnUnit('galleon', w.x + 30, w.y, 'player');
  run(guarded, 8);
  assert.equal(guarded.s.commander.raids || 0, 0);

  const m = makeSkirmish(42, 'medium');
  const easy = createWorld(m, 'easy');
  step(easy);
  run(easy, 900);
  assert.equal(easy.s.commander.raids || 0, 0);
});

test('a badly hurt ship goes home to mend, is patched up there, and rejoins', () => {
  const sim = world((m) => { m.commander!.attack!.first = 9999; });
  const k = hisKeep(sim);
  const hurt = his(sim, 'galleon', sim.map.pw / 2, sim.map.ph / 2);
  hurt.hp = Math.round(hurt.maxHp * 0.2);
  run(sim, 2);
  assert.ok(hurt.tags.includes('mend'), 'tagged to mend');
  assert.equal(hurt.orders[0]?.k, 'move');
  // put it at home: it mends there
  hurt.x = hurt.px = k.x - 110; hurt.y = hurt.py = k.y; hurt.orders = [];
  run(sim, 40);
  assert.ok(hurt.hp >= hurt.maxHp * 0.9, 'patched up: ' + hurt.hp + '/' + hurt.maxHp);
  assert.ok(!hurt.tags.includes('mend'), 'back in the line');
});

test('a wave that has lost a third and is outgunned is called home', () => {
  const sim = world((m) => { m.commander!.attack!.first = 9999; });
  const cx = sim.map.pw * 0.4, cy = sim.map.ph / 2;
  const wave = [0, 1, 2].map((i) => his(sim, 'galleon', cx, cy + i * 40));
  sim.s.commander.wave = wave.map((u) => u.id);
  sim.s.commander.waveFrom = 3;
  for (let i = 0; i < 8; i++) sim.spawnUnit('galleon', cx - 120, cy - 100 + i * 30, 'player');
  wave[0].hp = 0; sim.s.units = sim.s.units.filter((u) => u !== wave[0]); // one sunk
  sim.rebuildIndex();
  sim.s.tick = 30 * 20; sim.s.time = 20;
  runCommander(sim);
  assert.equal(sim.s.commander.retreats, 1);
  const home = hisKeep(sim);
  for (const u of wave.slice(1)) {
    const o = u.orders[0];
    assert.ok(o && o.k === 'move' && Math.hypot(o.x - home.x, o.y - home.y) < 400, 'sails home');
  }
});

test('a wave strikes the weaker of two places he knows', () => {
  const sim = world((m) => { m.commander!.attack!.first = 30; m.commander!.attack!.size = 2; m.commander!.raid = false; });
  const k = myKeep(sim);
  // a well-guarded keep, and an unguarded storehouse he has seen
  for (let i = 0; i < 10; i++) sim.spawnUnit('galleon', k.x + 90, k.y - 120 + i * 26, 'player');
  const store = sim.spawnBuilding('storehouse', k.x + 60, sim.map.ph - 70, 'player');
  sim.rebuildIndex();
  const hk = hisKeep(sim);
  const ws = [his(sim, 'galleon', hk.x - 160, hk.y), his(sim, 'galleon', hk.x - 160, hk.y + 40)];
  runCommander(sim); // seed what he knows
  sim.s.commander.known!.push({ id: store.id, x: store.x, y: store.y });
  sim.s.tick = 30 * 31; sim.s.time = 31;
  runCommander(sim);
  assert.equal(sim.s.commander.waves, 1, 'a wave sailed');
  const o = ws[0].orders[0];
  assert.ok(o && 'x' in o && Math.hypot(o.x - store.x, o.y - store.y) < 200, 'it went for the storehouse, not the guarded keep');
});

test('he builds fireships to answer a fleet of great ships', () => {
  const sim = world((m) => { m.commander!.attack!.first = 9999; m.commander!.raid = false; m.commander!.answers = ['hellburner']; m.commander!.maxArmy = 40; m.enemyStart = { timber: 5000, bullion: 5000 }; });
  const hk = hisKeep(sim);
  // six galleons of yours parked in sight of his harbour
  for (let i = 0; i < 6; i++) { const u = sim.spawnUnit('galleon', hk.x - 220, hk.y - 80 + i * 30, 'player'); u.orders = [{ k: 'hold' }]; u.stance = 'hold'; }
  sim.rebuildIndex();
  run(sim, 30);
  assert.equal(sim.s.commander.answer, 'hellburner');
  assert.ok((sim.s.commander.told || []).includes('hellburner'), 'the lookout reports it');
  // fireships go straight at what they were built for, so count those trained, not those still afloat
  assert.ok((sim.s.teams.enemy.trained.hellburner || 0) > 0, 'fireships built');
  assert.ok(sim.s.units.filter((u) => u.team === 'player' && u.type === 'galleon').length < 6, 'and they burned some of your galleons');
});

test('smart: false keeps the old admiral (no knowledge, no raids, no answers)', () => {
  const sim = world((m) => { m.commander!.smart = false; });
  run(sim, 600);
  const cs = sim.s.commander;
  assert.equal(cs.known, undefined);
  assert.equal(cs.raids, undefined);
  assert.equal(cs.answer, undefined);
  assert.ok(!army(sim).some((u) => u.tags.includes('mend') || u.tags.includes('raider') || u.tags.includes('scout')));
});
