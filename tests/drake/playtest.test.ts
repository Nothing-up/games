/**
 * Drake's World: the playtest loop (look-and-feel plan, phase 5). A tester's "Save all my plays" file goes through
 * `pnpm run drake:plays`, which must read it, replay it, and say what the tuning rule needs: who finished, the
 * time against the scripted play's, and the three answers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorld } from '../../src/drake/sim/world.ts';
import { playRecord, type PlayRecord } from '../../src/drake/sim/playtest.ts';
import { issue } from '../../src/drake/sim/record.ts';
import { step } from '../../src/drake/sim/step.ts';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import type { MissionSpec } from '../../src/drake/sim/types.ts';
import { PLAYS } from './plays.ts';

const mission = (id: string) => JSON.parse(JSON.stringify(MISSIONS.find((m) => m.id === id)!)) as MissionSpec;
const screen = { w: 1440, h: 900, touch: false, mouse: true, frameP50: 16, frameP95: 18, sea: 'living' as const, seaFellBack: false, groupsSet: 0, groupsUsed: 0, attackMove: 1, hotkeys: 3, buttons: 5 };

/**
 * A win of mission 1 by the scripted play. Its orders go straight to the rules, not through the log, so the record
 * is marked as not replayable, as a game resumed from an old save would be.
 */
function scriptedWin(): PlayRecord {
  const sim = createWorld(mission('sea-dogs/01'));
  const play = PLAYS['sea-dogs/01'];
  for (let i = 0; i < 30 * 900 && !sim.s.outcome; i++) { play(sim); step(sim); }
  assert.equal(sim.s.outcome?.result, 'win');
  return { ...playRecord(sim, { mission: 'sea-dogs/01' }, false), screen, answers: { fun: 4, hard: 2, note: 'Wanted to know where the timber goes.' } };
}

function leftEarly(): PlayRecord {
  const sim = createWorld(mission('sea-dogs/01'));
  const ship = sim.s.units.find((u) => u.team === 'player')!;
  for (let i = 0; i < 30 * 40; i++) {
    if (i === 30 * 5) issue(sim, { c: 'move', u: [ship.id], x: ship.x + 64, y: ship.y });
    step(sim);
  }
  return { ...playRecord(sim, { mission: 'sea-dogs/01' }, true), screen: { ...screen, touch: true, w: 390, h: 844 } };
}

test('a tester\'s file of plays reads, replays and reports', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drake-plays-'));
  try {
    const file = join(dir, 'tester-a.json');
    writeFileSync(file, JSON.stringify({ kind: 'drake-plays', v: 1, saved: Date.now(), plays: [scriptedWin(), leftEarly()] }));
    const md = join(dir, 'report.md');
    const text = execFileSync('node', ['scripts/drake-plays.ts', '--replay', '--md', md, file], { encoding: 'utf8' });
    assert.match(text, /2 plays from 1 file/);
    assert.match(text, /1 won, 0 lost, 1 left part-way\. Finished by 1 of 1/);
    assert.match(text, /the scripted play: \d+:\d\d/);
    assert.match(text, /First order, middle: 0:0\d after the start/);
    assert.match(text, /Fun, middle: 4 of 5 \(1 answers\); hard, middle: 2 of 5/);
    assert.match(text, /"Wanted to know where the timber goes\."/);
    assert.match(text, /390×844 touch/);
    assert.match(text, /Replay skipped: resumed from an old save/); // the win above has no full log
    assert.doesNotMatch(text, /Replay DIFFERS/);
    assert.match(text, /No mission falls under the rule/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
