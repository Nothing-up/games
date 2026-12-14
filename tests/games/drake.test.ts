/**
 * Drake's World on the shared engine (28 November 2026, the frame port): its plays go into the shared store and
 * report and are checked by replaying their orders through the simulation, and a gamepad drives it through the
 * engine's input.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { missionFromConfig, type DrakeGameConfig } from '../../src/drake/config.ts';
import drakeReader, { ORDER_KINDS, isDrakePlay, replaysTheSame, toEnginePlay } from '../../src/drake/plays.ts';
import { playRecord, type PlayRecord as DrakePlay } from '../../src/drake/sim/playtest.ts';
import { issue } from '../../src/drake/sim/record.ts';
import { step } from '../../src/drake/sim/step.ts';
import { createWorld } from '../../src/drake/sim/world.ts';
import { BTN, PadState, tilt } from '../../src/drake/view/pad.ts';
import { isPlayRecord, playsInFile } from '../../src/engine/plays.ts';
import { reportGames, reportMarkdown, reportPlay } from '../../src/engine/report.ts';
import { GAMES, gameById } from '../../src/registry.ts';

/** A few minutes of a small skirmish: the workers sent to harvest, then a long wait, then left. */
function aPlay(seconds = 150): DrakePlay {
  const config: DrakeGameConfig = { mission: 'skirmish', skirmish: { seed: 4242, size: 'small' } } as DrakeGameConfig;
  const sim = createWorld(missionFromConfig(config), 'normal');
  step(sim);
  const workers = sim.s.units.filter((u) => u.team === 'player' && u.type === 'worker').map((u) => u.id);
  issue(sim, { c: 'harvestNearest', u: workers });
  for (let i = 0; i < seconds * 30; i++) {
    if (i === 30 * 20) issue(sim, { c: 'stop', u: workers.slice(0, 1) });
    step(sim);
  }
  return playRecord(sim, config as Record<string, unknown>, true);
}

test('a Drake play goes into the shared store as one of its own records', () => {
  const p = aPlay(30);
  assert.ok(isDrakePlay(p));
  const rec = toEnginePlay(p, 'touch');
  assert.equal(rec.game, 'drake');
  assert.equal(rec.outcome, 'quit', 'a game left part-way');
  assert.ok(isPlayRecord(rec), 'the store takes a play that keeps its own log');
  assert.equal(playsInFile({ kind: 'nothing-up-plays', v: 1, plays: [rec] }).length, 1);
  assert.equal(rec.summary?.difficulty, 'normal');
});

test('a Drake play replays the same through the simulation, and a changed one is caught', () => {
  const p = aPlay();
  assert.equal(replaysTheSame(p), true);
  const changed: DrakePlay = JSON.parse(JSON.stringify(p));
  changed.log = changed.log.filter((x) => x.c !== 'harvestNearest');
  assert.equal(replaysTheSame(changed), false, 'without the harvest order the tally differs');
  assert.equal(replaysTheSame({ ...p, whole: false }), null, 'a play resumed from an old save cannot be checked');
});

test('the shared report reads Drake plays: orders used, orders never given, the long waits', () => {
  const p = aPlay();
  const r = reportPlay(toEnginePlay(p, 'mouse'), drakeReader);
  assert.equal(r.replays, true);
  assert.deepEqual(r.actionsUsed, ['harvestNearest', 'stop']);
  assert.ok(r.longestWait >= 120, `the long wait after the last order: ${r.longestWait} s`);
  const [g] = reportGames([toEnginePlay(p, 'mouse')], { drake: drakeReader });
  assert.equal(g.title, 'Drake’s World');
  for (const never of ['build', 'train', 'attack']) assert.ok(g.neverUsed.includes(never), `${never} was never ordered`);
  assert.equal(g.neverUsed.length, ORDER_KINDS.length - 2);
  assert.match(reportMarkdown([g]), /## Drake’s World/);
});

test('Drake is in the registry as a frame game, with its plays reader', async () => {
  const g = gameById('drake')!;
  assert.equal(g.kind, 'frame');
  assert.equal(g.href, '/play/drake');
  const reader = (await g.reader!()).default;
  assert.equal(reader.title, g.title);
  for (const x of GAMES.filter((e) => e.kind === 'frame')) assert.ok(x.reader, `${x.id} needs a plays reader`);
});

test('a gamepad: dead zone, the cursor, the view, zoom and button edges', () => {
  assert.equal(tilt(0.1), 0);
  assert.equal(tilt(1), 1);
  assert.equal(tilt(-1), -1);
  assert.ok(tilt(0.5) > 0 && tilt(0.5) < 0.5, 'small tilts are slow');
  const pad = new PadState();
  const buttons = (on: number[]) => Array.from({ length: 17 }, (_, i) => on.includes(i));
  const values = (on: Record<number, number>) => Array.from({ length: 17 }, (_, i) => on[i] ?? 0);
  assert.equal(pad.read(null, 1 / 60), null, 'no pad, nothing');
  const still = pad.read({ axes: [0.05, -0.05, 0, 0], buttons: buttons([]), values: values({}) }, 1 / 60)!;
  assert.equal(still.busy, false, 'a resting stick inside the dead zone is not play');
  const a = pad.read({ axes: [1, 0, 0, 0], buttons: buttons([BTN.A, BTN.RIGHT]), values: values({ [BTN.RT]: 1 }) }, 0.5)!;
  assert.ok(a.busy);
  assert.ok(a.down.has(BTN.A) && a.held.has(BTN.A));
  assert.ok(a.cursor.dx > 400, 'full tilt for half a second moves the cursor far');
  assert.ok(a.pan.x > 0, 'the d-pad moves the view');
  assert.equal(a.zoom, 1, 'right trigger zooms in');
  const held = pad.read({ axes: [0, 0, 0, 0], buttons: buttons([BTN.A]), values: values({ [BTN.LT]: 1 }) }, 0.5)!;
  assert.ok(!held.down.has(BTN.A) && held.held.has(BTN.A), 'a held button is pressed once');
  assert.equal(held.zoom, -1, 'left trigger zooms out');
  const up = pad.read({ axes: [0, 0, 0, 0], buttons: buttons([]), values: values({}) }, 1 / 60)!;
  assert.ok(up.up.has(BTN.A));
});
