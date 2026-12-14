/**
 * The Colossus's swipe as the picture shows it (28 November 2026, third pass): view.ts draws the wind-up glow over
 * SWIPE_WINDUP and a red band on the ground SWIPE_REACH long, so the rules must strike at that moment and reach that far.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, NO_KEYS, SWIPE_REACH, SWIPE_WINDUP, newGame, step } from '../../src/rockgiant/sim.ts';

function swipeAt(gap: number) {
  const g = newGame(6, true);
  for (let i = 0; i < 3 / DT; i++) step(g, NO_KEYS);
  const b = g.boss!;
  b.action = 'swipe'; b.t = 0; b.struck = false; b.face = 1; b.angry = false; b.frantic = false;
  g.giant.x = b.x + gap; g.giant.invisible = false; g.giant.hurtT = 0;
  const hp = g.giant.hp;
  let at = -1;
  for (let i = 0; i < 2 / DT && at < 0; i++) { b.face = 1; g.giant.x = b.x + gap; step(g, NO_KEYS); if (b.struck) at = b.t; }
  return { at, hurt: g.giant.hp < hp };
}

test('the swipe falls when the wind-up glow is full, and hurts only inside the red band', () => {
  const near = swipeAt(SWIPE_REACH - 40);
  assert.ok(Math.abs(near.at - SWIPE_WINDUP) < 2 * DT, `struck at ${near.at}`);
  assert.equal(near.hurt, true, 'inside the band');
  assert.equal(swipeAt(SWIPE_REACH + 40).hurt, false, 'a step past the end of the band is a dodge');
  assert.ok(SWIPE_WINDUP >= 0.7, 'long enough to read and step back from');
});
