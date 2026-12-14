/**
 * The painted puppets (28 November 2026, third pass): every part view.ts asks for is on disk, and in node (no
 * pictures) the characters fall back to the code drawing.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { PUPPET_PARTS, puppetReady, type Who } from '../../src/rockgiant/puppets.ts';

test('every painted part is in public/art/rockgiant, and with no pictures the code drawing is used', () => {
  for (const who of Object.keys(PUPPET_PARTS) as Who[]) {
    for (const p of PUPPET_PARTS[who]) assert.ok(existsSync(new URL(`../../../site/public/art/rockgiant/${who}-${p}.webp`, import.meta.url)), `${who}-${p}`);
    assert.equal(puppetReady(who), false);
  }
});
