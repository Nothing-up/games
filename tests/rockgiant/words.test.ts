/**
 * Rock Giant's comic words stay readable in fast play (28 November 2026, third pass): capped, merged with a count, the
 * big moments first, and small ones kept off the giant's face. Decoration, so it is tested on its own.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ComicWords, MAX, SMALL_MAX, box, label, overlaps } from '../../src/rockgiant/words.ts';

test('a flurry of the same word near each other is one word with a count', () => {
  const w = new ComicWords();
  for (let i = 0; i < 5; i++) { w.add(1000 + i * 30, 500, i % 2 ? 'YIKES!' : 'WHEE!', '#fff', 30, 0, 'knock'); w.update(0.1); }
  assert.equal(w.list.length, 1);
  assert.equal(label(w.list[0]), 'WHEE! ×5');
  // far away it is a word of its own
  w.add(2000, 500, 'WHEE!', '#fff', 30, 0, 'knock');
  assert.equal(w.list.length, 2);
  // and a merged word lasts while the flurry goes on, then fades
  for (let i = 0; i < 30; i++) w.update(0.1);
  assert.equal(w.list.length, 0);
});

test('never more than MAX on screen, small chatter capped lower, and the big moments push the small ones out', () => {
  const w = new ComicWords();
  for (let i = 0; i < 20; i++) w.add(i * 400, 400, `poke${i}`, '#fff', 26, 0);
  assert.equal(w.list.length, SMALL_MAX);
  for (let i = 0; i < 20; i++) w.add(i * 400, 300, `CLANG${i}`, '#fff', 34, 1);
  assert.equal(w.list.length, MAX);
  for (let i = 0; i < 3; i++) assert.ok(w.add(i * 500, 200, `CRASH${i}`, '#fff', 40, 2));
  assert.equal(w.list.length, MAX);
  assert.equal(w.list.filter((x) => x.prio === 2).length, 3);
  // when it is all big moments, a small word waits its turn
  for (let i = 0; i < 6; i++) w.add(i * 500, 100, `BOOM${i}`, '#fff', 44, 2);
  assert.equal(w.add(5000, 100, 'poke!', '#fff', 26, 0), null);
  assert.ok(w.list.every((x) => x.prio === 2));
});

test('a new word climbs above one it would sit on, and small ones slide off the giant face', () => {
  const w = new ComicWords();
  const a = w.add(600, 400, 'SMASH!', '#fff', 34, 1)!;
  const b = w.add(610, 405, 'STOMP!', '#fff', 34, 1)!;
  assert.ok(!overlaps(box(a), box(b)), 'stacked, not on top of each other');
  const face = { x0: 560, y0: 300, x1: 660, y1: 380 };
  const small = w.add(610, 350, '+6', '#fff', 30, 0)!;
  for (let i = 0; i < 20; i++) w.update(1 / 60, face);
  assert.ok(!overlaps(box(small), face), 'the face is clear');
  const big = new ComicWords().add(610, 350, 'KA-POW!', '#fff', 46, 2)!;
  assert.equal(big.prio, 2);
});
