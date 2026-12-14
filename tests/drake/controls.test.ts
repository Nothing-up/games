/**
 * Drake's World: the controls and the panels (RTS review items 3 and 4, 25 November). Numbered groups survive a
 * reload; every order a selection can give has a key of its own; no two kinds of ship share a panel picture.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../../src/drake/sim/world.ts';
import { loadGame, saveGame, savedGroups } from '../../src/drake/sim/save.ts';
import { BUILDINGS, UNITS, UPGRADES } from '../../src/drake/sim/defs.ts';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { commandsFor } from '../../src/drake/view/hud.ts';
import { PAINTED, unitArtKey } from '../../src/drake/view/ships.ts';
import type { MissionSpec } from '../../src/drake/sim/types.ts';

const mission = (id: string) => JSON.parse(JSON.stringify(MISSIONS.find((m) => m.id === id)!)) as MissionSpec;
const noop = () => {};
const act = {
  build: noop, mode: noop, stop: noop, hold: noop, stance: noop, harvest: noop, spyglass: noop, broadside: noop,
  rally: noop, menu: noop, train: noop, research: noop, ungarrison: noop, cancelBuild: noop, modeName: '',
};

test('numbered groups ride along in a save, and the sunk are dropped', () => {
  const sim = createWorld(mission('sea-dogs/06'));
  const mine = sim.s.units.filter((u) => u.team === 'player');
  const groups = new Map([[1, [mine[0].id, mine[1].id]], [3, [mine[2].id, 999999]]]);
  const file = JSON.parse(JSON.stringify(saveGame(sim, 'test', groups)));
  const back = loadGame(file, 'sea-dogs/06');
  assert.ok(back);
  const g = savedGroups(file, back!);
  assert.deepEqual(g.get(1), [mine[0].id, mine[1].id]);
  assert.deepEqual(g.get(3), [mine[2].id]);
  assert.equal(savedGroups(saveGame(sim), sim).size, 0);
});

test('a mixed selection of workers and warships has a key for every order', () => {
  // mission 9 gives Drake, ketches, hellburners and galleons; add a worker and a caravel beside them
  const sim = createWorld(mission('sea-dogs/09'));
  const d = sim.s.units.find((u) => u.team === 'player')!;
  sim.spawnUnit('worker', d.x + 30, d.y, 'player');
  sim.spawnUnit('caravel', d.x - 30, d.y, 'player');
  const sel = sim.s.units.filter((u) => u.team === 'player');
  const types = new Set(sel.map((u) => u.type));
  assert.ok(types.has('worker') && types.has('galleon') && types.has('hero') && types.has('caravel'), [...types].join(','));
  const cmds = commandsFor(sim, sel, [], '', act);
  const byKey = new Map<string, string[]>();
  for (const c of cmds) byKey.set(c.key, [...(byKey.get(c.key) || []), c.label]);
  for (const [k, labels] of byKey) {
    // Q is shared on purpose: the spyglass and the broadside both fire from it
    if (k === 'Q') continue;
    assert.equal(labels.length, 1, 'key ' + k + ' is on ' + labels.join(' and '));
  }
  assert.ok(byKey.get('H')?.includes('Hold'), 'Hold keeps H');
  assert.ok(byKey.get('G')?.includes('Harvest'), 'Harvest moves to G');
});

test('V is on no command card, so it stays the full-screen key', () => {
  for (const table of [UNITS, BUILDINGS, UPGRADES] as Record<string, { id: string; key?: string }>[]) {
    for (const d of Object.values(table)) assert.notEqual(d.key?.toUpperCase(), 'V', d.id + ' has V');
  }
  // every card the player can see in the campaign: each mission's whole fleet, each building, and the build menu
  for (const m of MISSIONS) {
    const sim = createWorld(mission(m.id));
    const us = sim.s.units.filter((u) => u.team === 'player');
    const cards = [commandsFor(sim, us, [], '', act), commandsFor(sim, us, [], 'build', act)];
    for (const b of sim.s.buildings.filter((x) => x.team === 'player')) cards.push(commandsFor(sim, [], [b], '', act));
    for (const c of cards.flat()) assert.notEqual(c.key, 'V', m.id + ': ' + c.label + ' has V');
  }
});

test('no two kinds of ship or troop share a panel picture', () => {
  for (const fi of [0, 1]) {
    const seen = new Map<string, string>();
    for (const d of Object.values(UNITS)) {
      const k = unitArtKey(d.id, fi);
      assert.ok(!seen.has(k), d.id + ' and ' + seen.get(k) + ' share ' + k);
      seen.set(k, d.id);
      if (d.move === 'land') assert.ok(!k.startsWith('hero-'), d.id + ' still wears the hero plate');
    }
  }
  for (const t of PAINTED) assert.ok(UNITS[t], t);
});
