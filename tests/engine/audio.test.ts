import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteFreq } from '../../src/engine/audio.ts';

test('noteFreq parses natural, sharp, and flat notes accurately', () => {
  assert.ok(Math.abs(noteFreq('A4') - 440) < 1e-6);
  assert.ok(Math.abs(noteFreq('C#4') - noteFreq('Db4')) < 1e-6);
  assert.ok(Math.abs(noteFreq('A#4') - noteFreq('Bb4')) < 1e-6);
  assert.ok(Math.abs(noteFreq('Bb4') - 466.16376) < 1e-3);
  assert.ok(Math.abs(noteFreq('Bb2') - 116.54094) < 1e-3);
  assert.equal(noteFreq('.'), 0);
  assert.equal(noteFreq('-'), 0);
  assert.equal(noteFreq('invalid'), 0);
});
