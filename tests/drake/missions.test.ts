/**
 * Drake's World: every campaign mission can be won on normal by a scripted play (tests/drake/plays.ts) using only
 * the commands a player has. A mission nobody can win fails here; whether one is fun is for people to judge.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { createWorld } from '../../src/drake/sim/world.ts';
import { PLAYS, playMission } from './plays.ts';

for (const m of MISSIONS) {
  test(m.id + ' ' + m.title + ' can be won', () => {
    assert.ok(PLAYS[m.id], 'no scripted play for ' + m.id);
    const sim = playMission(createWorld(JSON.parse(JSON.stringify(m)), 'normal'), PLAYS[m.id], 3000);
    assert.equal(sim.s.outcome?.result, 'win', m.id + ' ended ' + JSON.stringify(sim.s.outcome) + ' at ' + sim.s.time.toFixed(0) + ' s; ' +
      JSON.stringify(sim.s.objectives.map((o) => [o.id, o.state])));
  });
}

test('no scripted play is left without a mission', () => {
  for (const id of Object.keys(PLAYS)) assert.ok(MISSIONS.some((m) => m.id === id), id);
});
