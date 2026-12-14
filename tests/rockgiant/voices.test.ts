/**
 * Rock Giant's voices (28 November 2026, third pass): every line has its recording, and the new lines are the town
 * and the Colossus reacting, never an instruction to the player.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { COLOSSUS, SHOUTS, VOICE_IDS, lineText } from '../../src/rockgiant/lines.ts';

test('every Rock Giant line is recorded', () => {
  if (!existsSync(new URL("../../../site/public", import.meta.url))) return;
  for (const id of VOICE_IDS) assert.ok(existsSync(new URL(`../../../site/public/games/rock-giant/voice/${id}.mp3`, import.meta.url)), `${id}: ${lineText(id)}`);
});

test('the lines for the new defences, toys and armour are there, and none tells the player what to press', () => {
  for (const id of ['shields', 'tower', 'bell', 'drawbridge', 'windmill', 'hay'] as const) assert.ok(SHOUTS[id]);
  for (const id of ['armour', 'plateOff', 'plates', 'clockOpen', 'bullseye'] as const) assert.ok(COLOSSUS[id]);
  for (const id of VOICE_IDS) assert.doesNotMatch(lineText(id), /\b(press|tap|punch it|throw|jump|grab|key)\b/i, id);
});
