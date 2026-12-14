/**
 * Rock Giant by touch (28 November 2026, third pass): a tap on the title picks a challenge or a giant, and the gem
 * shop between the stages is bought by tapping a box twice. The taps on the card are the play's recorded input, so a
 * replay buys the same; taps anywhere else in the play change nothing.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import rockGiant, { RUN_ROW, SHOP_BOX, SHOP_MIN, onTitleTap, openShop, shopBoxAt, shopBoxX, shopStep, titleHit } from '../../src/rockgiant/cartridge.ts';
import { RUNS, UPGRADES, type Game } from '../../src/rockgiant/sim.ts';
import { loadJar } from '../../src/rockgiant/skins.ts';
import { bothStages } from './brains.ts';

// a browser's localStorage, for node (the title's tap keeps the choice in the gem jar)
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window ??= {};
(globalThis as unknown as { window: { localStorage: unknown } }).window.localStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, String(v)); }, removeItem: (k: string) => { store.delete(k); },
};

const runCentre = (i: number) => {
  const x0 = RUN_ROW.cx - (RUNS.length * RUN_ROW.w + (RUNS.length - 1) * RUN_ROW.gap) / 2;
  return { x: x0 + i * (RUN_ROW.w + RUN_ROW.gap) + RUN_ROW.w / 2, y: RUN_ROW.y };
};
const boxCentre = (i: number) => ({ x: shopBoxX(i) + SHOP_BOX.w / 2, y: SHOP_BOX.y + SHOP_BOX.h / 2 });

test('a tap on the title picks a challenge (with room for a finger), a giant, or else starts the game', () => {
  RUNS.forEach((r, i) => {
    const c = runCentre(i);
    assert.deepEqual(titleHit(c.x, c.y), { run: r.id });
    // a finger a little off the button still counts: above, below, and in the gap to the next one
    assert.deepEqual(titleHit(c.x, c.y - 26), { run: r.id });
    assert.deepEqual(titleHit(c.x, c.y + 26), { run: r.id });
    assert.deepEqual(titleHit(c.x + RUN_ROW.w / 2 + 3, c.y), { run: r.id });
  });
  assert.equal(titleHit(640, 360), null, 'the middle of the title starts the play');
  assert.equal(titleHit(runCentre(0).x, RUN_ROW.y - 60), null);
  const skins = [{ id: 'stone', x: 400, y: 72, r: 40 }, { id: 'lava', x: 496, y: 72, r: 40 }];
  assert.deepEqual(titleHit(500, 80, skins), { skin: 'lava' });
  // through the hook the host calls: the challenge is kept in the jar, and the tap does not start the play
  assert.equal(onTitleTap(runCentre(2).x, runCentre(2).y), true);
  assert.equal(loadJar().run, RUNS[2].id);
  assert.equal(onTitleTap(640, 360), false);
  assert.equal(rockGiant.titleTap, onTitleTap);
});

test('the shop by tap: a tap lights a box, a second tap on it buys; too dear says so; the gaps between boxes count', () => {
  const sh = openShop(7);
  const tapOn = (i: number) => shopStep(sh, new Set(), [boxCentre(i)]);
  assert.equal(tapOn(0), false, 'not in the first moment');
  while (sh.t < SHOP_MIN) shopStep(sh, new Set());
  const dear = UPGRADES.findIndex((u) => u.cost > 7);
  assert.equal(tapOn(dear), false); assert.equal(sh.pick, dear); assert.equal(sh.armed, dear);
  assert.equal(tapOn(dear), false, 'too dear'); assert.match(sh.said, /needs/);
  assert.equal(tapOn(1), false, 'another box only lights'); assert.equal(sh.pick, 1);
  // a key moves the light and disarms the tap
  shopStep(sh, new Set(['left'])); assert.equal(sh.armed, -1);
  assert.equal(tapOn(1), false);
  assert.equal(tapOn(1), true); assert.equal(sh.bought, UPGRADES[1].id);
  // every point across the row is in some box (no dead gap for a finger), and the boxes reach a little above and below
  for (let x = shopBoxX(0); x < shopBoxX(UPGRADES.length) + SHOP_BOX.w; x += 4) assert.ok(shopBoxAt(x, SHOP_BOX.y + 20) >= 0, `x ${x}`);
  assert.equal(shopBoxAt(boxCentre(2).x, SHOP_BOX.y - 30), 2);
  assert.equal(shopBoxAt(boxCentre(2).x, SHOP_BOX.y + SHOP_BOX.h + 30), 2);
  assert.equal(shopBoxAt(640, 600), -1);
  // "Go on" by tap
  const poor = openShop(0);
  while (poor.t < SHOP_MIN) shopStep(poor, new Set());
  const go = boxCentre(UPGRADES.length);
  shopStep(poor, new Set(), [go]);
  assert.equal(shopStep(poor, new Set(), [go]), true); assert.equal(poor.bought, null);
});

test('through the engine: Long Sneak bought by two taps on the card, carried into the castle, and the replay buys it too', () => {
  const want = UPGRADES.findIndex((u) => u.id === 'sneak');
  let onCard = 0, stray = 0;
  const brain: Brain = (inst, i) => {
    const g = inst.peek!() as Game;
    if (g.level === 'town' && g.phase === 'won') { onCard++; return onCard === 100 || onCard === 130 ? { taps: [boxCentre(want)] } : {}; }
    // taps during the play itself (on the giant, on the sky) do nothing to the rules
    const mv = bothStages(inst, i) || {};
    if (i % 97 === 0) { stray++; return { ...mv, taps: [{ x: 640, y: 300 }] }; }
    return mv;
  };
  const played = playHeadless(rockGiant, { seed: 2, brain, seconds: 1000 });
  const g = played.inst.peek!() as Game;
  assert.ok(onCard > 0 && stray > 10);
  assert.equal(played.status.phase, 'won');
  assert.equal(g.upgrade, 'sneak');
  const again = replayed(rockGiant, JSON.parse(JSON.stringify(played.log)));
  assert.equal((again.inst.peek!() as Game).upgrade, 'sneak');
  assert.equal(again.status.time, played.status.time);
  // and the same game with no stray taps ends at the same moment: taps outside the card change nothing
  let card2 = 0;
  const clean: Brain = (inst, i) => {
    const gg = inst.peek!() as Game;
    if (gg.level === 'town' && gg.phase === 'won') { card2++; return card2 === 100 || card2 === 130 ? { taps: [boxCentre(want)] } : {}; }
    return bothStages(inst, i);
  };
  const plain = playHeadless(rockGiant, { seed: 2, brain: clean, seconds: 1000 });
  assert.equal(plain.status.time, played.status.time);
});
