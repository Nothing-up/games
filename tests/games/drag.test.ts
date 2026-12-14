/**
 * The engine's drags (28 November 2026): a finger held on the picture is `point`, a drag let go of is a fling, a short
 * one is only the tap it began with, and the log keeps both so a replay sees exactly the same numbers.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputState } from '../../src/engine/input.ts';
import { Player, Recorder, asRecorded } from '../../src/engine/record.ts';
import { FLING_MIN } from '../../src/engine/types.ts';

test('a drag: the press is a tap, the finger is followed, and letting go far enough is a fling', () => {
  const s = new InputState();
  s.pointerDown(100, 200);
  let i = s.take();
  assert.deepEqual(i.taps, [{ x: 100, y: 200 }]);
  assert.deepEqual(i.point, { x: 100, y: 200 });
  s.pointerMove(180, 230);
  i = s.take();
  assert.deepEqual(i.point, { x: 180, y: 230 });
  assert.equal(i.taps.length, 0);
  s.pointerUp(260, 240);
  i = s.take();
  assert.equal(i.point, null);
  assert.deepEqual(i.flings, [{ x: 260, y: 240, dx: 160, dy: 40 }]);
});

test('a short drag is only a tap: no fling', () => {
  const s = new InputState();
  s.pointerDown(100, 200); s.take();
  s.pointerUp(100 + FLING_MIN - 5, 200);
  assert.deepEqual(s.take().flings, []);
});

test('the log keeps the finger and the flings: a replay gets the same input the game got', () => {
  const s = new InputState(), rec = new Recorder('t', 1);
  const live: ReturnType<typeof asRecorded>[] = [];
  const steps: (() => void)[] = [
    () => s.pointerDown(100.04, 200.06),
    () => s.pointerMove(150.4, 220.6),
    () => {},
    () => s.pointerMove(250.2, 240.9),
    () => s.pointerUp(300.33, 260.77),
    () => {},
  ];
  for (const f of steps) { f(); const inp = asRecorded(s.take()); rec.add(inp); live.push(inp); }
  const p = new Player(JSON.parse(JSON.stringify(rec.log)));
  for (const want of live) {
    const got = p.next();
    assert.deepEqual(got.taps, want.taps);
    assert.deepEqual(got.point ?? null, want.point ?? null);
    assert.deepEqual(got.flings, want.flings);
  }
  // a still finger adds nothing to the log
  assert.equal(rec.log.ev.filter(([, e]) => e.startsWith('p:')).length, 4, 'down, moved, moved, up');
});
