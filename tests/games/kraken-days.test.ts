/**
 * Inky's seventh round (28 November 2026): today's surprise rides in the play's variant (a golden-sailor day is a rule,
 * so a replay must have the same day), the voyage's next sea is in the variant too, and the daily pick is steady for a
 * day and new the next.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyPick, dayFromVariant, todayKey } from '../../src/engine/daily.ts';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import kraken from '../../src/kraken/cartridge.ts';
import { DAYS } from '../../src/kraken/game.ts';

interface Peek { phase: string; surf: number; golden: number; ships: { x: number; size: number; n: number; fleeing: boolean; delay: number }[]; chests: { x: number; y: number; state: string }[] }
const brain: Brain = (inst, i) => {
  if (i % 12 !== 0) return {};
  const k = inst.peek!() as Peek;
  if (k.phase === 'title') return { taps: [{ x: 800, y: 450 }] };
  const c = k.chests.find((c) => c.state === 'sink' || c.state === 'floor');
  if (c) return { taps: [c] };
  const sh = k.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480);
  return sh && (k.phase === 'ships' || k.phase === 'sea') ? { taps: [{ x: sh.x, y: k.surf - 40 * sh.size }] } : {};
};

test('the daily pick is the same all day, a real surprise, and never the same two days running', () => {
  assert.equal(dailyPick('kraken', DAYS, '2026-11-28'), dailyPick('kraken', DAYS, '2026-11-28'));
  for (let d = 1; d < 28; d++) {
    const a = dailyPick('kraken', DAYS, `2026-12-${String(d).padStart(2, '0')}`), b = dailyPick('kraken', DAYS, `2026-12-${String(d + 1).padStart(2, '0')}`);
    assert.notEqual(a, b, `the same surprise on 12-${d} and the next day`);
  }
  assert.match(todayKey(new Date(2026, 10, 28, 23, 30)), /^2026-11-28$/);
  assert.equal(dayFromVariant('unlocked|stop=1|day=golden'), 'golden');
  assert.equal(dayFromVariant('unlocked'), null);
});

test('the variant carries the voyage\'s next sea and today\'s surprise', () => {
  const v = kraken.variant!()!;
  assert.match(v, /(^|\|)stop=\d/);
  assert.match(v, /(^|\|)day=\w+/);
});

test('golden-sailor day has more golden sailors, and a golden-day play replays the same', () => {
  const seeds = [71, 72, 73];
  let normal = 0, gold = 0;
  for (const seed of seeds) {
    normal += (playHeadless(kraken, { seed, brain, seconds: 150, variant: 'day=hat' }).inst.peek!() as Peek).golden;
    const run = playHeadless(kraken, { seed, brain, seconds: 150, variant: 'day=golden' });
    gold += (run.inst.peek!() as Peek).golden;
    const again = replayed(kraken, JSON.parse(JSON.stringify(run.log)));
    assert.equal((again.inst.peek!() as Peek).golden, (run.inst.peek!() as Peek).golden);
  }
  assert.ok(gold > normal, `golden day ${gold} vs ${normal}`);
});
