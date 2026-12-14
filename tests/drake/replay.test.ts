/**
 * Drake's World: replays (RTS review item 7, 26 November). A game's order log, played on a fresh world, gives the
 * same game to the last hit point, including one resumed from a save. The playtest tally comes out the same too.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { makeSkirmish } from '../../src/drake/missions/skirmish.ts';
import { BUILDINGS, UNITS } from '../../src/drake/sim/defs.ts';
import { headline, longestQuiet, playRecord } from '../../src/drake/sim/playtest.ts';
import { issue, replay, type Cmd } from '../../src/drake/sim/record.ts';
import { loadGame, saveGame } from '../../src/drake/sim/save.ts';
import type { Sim } from '../../src/drake/sim/sim.ts';
import { step } from '../../src/drake/sim/step.ts';
import type { MissionSpec } from '../../src/drake/sim/types.ts';
import { createWorld } from '../../src/drake/sim/world.ts';

/** A restless player: every few seconds a random order of a random kind, through the log. Its dice are its own. */
function restless(seed: number) {
  let r = seed >>> 0;
  const dice = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  const pick = <T>(xs: T[]) => xs[Math.floor(dice() * xs.length)];
  return (sim: Sim) => {
    if (sim.s.tick % 45) return;
    const mine = sim.s.units.filter((u) => u.team === 'player');
    const blds = sim.s.buildings.filter((b) => b.team === 'player' && b.complete);
    if (!mine.length) return;
    const some = mine.filter(() => dice() < 0.5).map((u) => u.id);
    const x = dice() * sim.map.pw, y = dice() * sim.map.ph;
    const workers = mine.filter((u) => UNITS[u.type].worker).map((u) => u.id);
    const options: Cmd[] = [
      { c: 'smart', u: some, x, y },
      { c: 'move', u: some, x, y, a: 1 },
      { c: 'harvestNearest', u: workers },
      { c: 'stance', u: some, s: pick(['aggressive', 'defensive', 'hold'] as const) },
      { c: 'stop', u: some.slice(0, 1) },
    ];
    for (const b of blds) for (const t of BUILDINGS[b.type].trains) options.push({ c: 'train', b: [b.id], type: t });
    if (workers.length) options.push({ c: 'build', u: workers.slice(0, 2), type: pick(['shipyard', 'storehouse', 'battery']), x, y });
    const foe = sim.s.units.find((u) => u.team === 'enemy');
    if (foe) options.push({ c: 'attack', u: some, id: foe.id });
    issue(sim, pick(options));
    if (dice() < 0.3) issue(sim, pick(options)); // two orders on one tick, now and then
  };
}

function play(m: MissionSpec, seconds: number, seed: number, from?: Sim): Sim {
  const sim = from || createWorld(JSON.parse(JSON.stringify(m)), 'normal');
  const p = restless(seed + (from ? from.s.tick : 0));
  for (let i = 0; i < seconds * 30 && !sim.s.outcome; i++) { p(sim); step(sim); }
  return sim;
}

const fresh = (m: MissionSpec) => createWorld(JSON.parse(JSON.stringify(m)), 'normal');
const sameGame = (a: Sim, b: Sim) => assert.equal(JSON.stringify({ ...b.s, explored: '' }), JSON.stringify({ ...a.s, explored: '' }));

const CASES: [string, MissionSpec][] = [
  ['mission 3 (an admiral who attacks)', MISSIONS.find((m) => m.id === 'sea-dogs/03')!],
  ['mission 6', MISSIONS.find((m) => m.id === 'sea-dogs/06')!],
  ['a medium skirmish', makeSkirmish(31337, 'medium')],
];

for (const [name, m] of CASES) {
  test('a replay of ' + name + ' is the same game, to the last hit point', () => {
    const live = play(m, 420, 7);
    assert.ok(live.log.length > 50, 'the restless player gave ' + live.log.length + ' orders');
    const again = replay(fresh(m), live.log, live.s.tick);
    // a game that ended early ends on the same tick
    assert.equal(again.s.tick, live.s.tick);
    sameGame(live, again);
    assert.deepEqual(again.tally, live.tally);
  });
}

test('a game saved, loaded and played on still replays from the start', () => {
  const m = MISSIONS.find((x) => x.id === 'sea-dogs/03')!;
  const first = play(m, 150, 3);
  const save = JSON.parse(JSON.stringify(saveGame(first, 'test')));
  const loaded = loadGame(save, m.id)!;
  assert.ok(loaded, 'the save loads');
  assert.equal(loaded.log.length, first.log.length, 'the save carries the log');
  const done = play(m, 150, 99, loaded);
  const again = replay(fresh(m), done.log, done.s.tick);
  sameGame(done, again);
});

test('the playtest tally marks the milestones and the numbers read plainly', () => {
  const m = MISSIONS.find((x) => x.id === 'sea-dogs/03')!;
  const live = play(m, 300, 5);
  const rec = playRecord(live, { mission: m.id }, true);
  assert.equal(rec.ticks, live.s.tick);
  assert.ok(rec.tally.samples.length >= 19, 'a sample every 15 s');
  assert.ok(rec.tally.idleWorkerSec >= 0);
  const h = headline(rec);
  assert.ok(h.some((x) => x.label === 'Orders a minute'));
  assert.ok(JSON.stringify(rec).length < 200_000, 'a five-minute play is small: ' + JSON.stringify(rec).length + ' bytes');
});

test('the longest quiet spell is read from the log, the end of the game included', () => {
  const log = [{ t: 30, c: 'stop', u: [] }, { t: 300, c: 'stop', u: [] }] as unknown as Parameters<typeof longestQuiet>[0];
  assert.deepEqual(longestQuiet(log, 3000), [90, 10]);
  assert.deepEqual(longestQuiet(log, 400), [9, 1]);
});
