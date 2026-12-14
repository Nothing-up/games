/**
 * Drake's World: spoken lines (look-and-feel plan, phase 3). A line's recording is found by an id made from who
 * says it and the words, so the id must not change between runs, and two different lines must never share one.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { ACKS, ackIds, lineId } from '../../src/drake/view/voices.ts';

const listed = JSON.parse(execFileSync('node', ['scripts/drake-lines.ts'], { encoding: 'utf8' })) as { id: string; who: string; text: string; kind: string }[];

test('a line\'s id is fixed by its speaker and words', () => {
  assert.equal(lineId('Drake', 'Onward.'), lineId('Drake', 'Onward.'));
  assert.notEqual(lineId('Drake', 'Onward.'), lineId('Gunner', 'Onward.'));
  assert.match(lineId('Lookout', 'Sails!'), /^[0-9a-f]{8}$/);
});

test('every story line in the campaign is on the voice list, and no two lines share an id', () => {
  const ids = new Set(listed.map((l) => l.id));
  assert.equal(ids.size, listed.length);
  for (const m of MISSIONS) for (const tr of m.triggers || []) for (const d of tr.do || []) {
    if ('say' in d && typeof d.say === 'string') assert.ok(ids.has(lineId(d.who || m.speaker || 'Drake', d.say)), m.id + ': ' + d.say);
  }
  for (const cls of Object.keys(ACKS) as (keyof typeof ACKS)[]) for (const kind of ['select', 'move', 'attack'] as const) {
    for (const id of ackIds(cls, kind)) assert.ok(ids.has(id), cls + ' ' + kind);
  }
});
