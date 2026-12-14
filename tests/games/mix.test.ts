/**
 * The sound mix (28 November 2026): effects, music and the narrator on channels of their own, and the music and
 * effects ducking under the narrator so a child who cannot read always hears what to do.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio, MIX, Voice, duckLevels } from '../../src/engine/audio.ts';

test('while the narrator speaks, music drops the most and effects drop a little; then both come back', () => {
  const down = duckLevels(true), up = duckLevels(false);
  assert.ok(down.music < up.music * 0.5, 'music well under the voice');
  assert.ok(down.effects < up.effects && down.effects > up.effects * 0.5, 'effects a little under');
  assert.equal(up.music, MIX.music);
  assert.equal(up.effects, MIX.effects);
  assert.ok(MIX.voice >= MIX.effects && MIX.voice > MIX.music, 'the voice sits on top');
});

test('headless, the mix is quiet and nothing throws (tests and sandboxes)', () => {
  const a = new GameAudio({ headless: true });
  a.wake();
  a.duck(2);
  const v = new Voice(a, () => 'Tap the ship!');
  v.say('hint');
  assert.deepEqual(v.log, ['hint']);
  assert.equal(a.graph(), null);
});
