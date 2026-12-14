/**
 * Inky the Kraken's fifth round (28 November 2026), played through the engine with no screen: the super roar, drag and
 * fling, the treasure that lasts and its shop, starfish for style, and the big voyage (the deep sea, the stormy sea,
 * Treasure Bay). Each is checked for doing what it says, and the drags for replaying exactly.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headlessServices, playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import type { Input, Instance } from '../../src/engine/types.ts';
import kraken from '../../src/kraken/cartridge.ts';

type P = { x: number; y: number };
interface Peek {
  phase: string; mode: string; thrown: number; surf: number; wins: number;
  ships: { x: number; size: number; n: number; fleeing: boolean; delay: number }[];
  chests: { x: number; y: number; state: string }[];
  crabGuard: number; eyes(): P | null; claw(i: number): P | null; nose(): P | null;
  shark: { state: string; x: number; y: number } | null;
  inkyAt: P; power: number; powerFull: number; superRoars: number; superThrows: number; doubles: number; golden: number;
  starfish: number; gold: number; owned: string[]; eyeGlow: string; shopOpen: boolean; shopBtn: P;
  voyage: boolean; stop: number; bay: boolean; bayLeft: number; held: P | null; grabbed: boolean; flings: number;
  chestsCaught: number; chestsDropped: number;
}
const NONE: Input = { held: new Set(), pressed: new Set(), taps: [] };

function fresh(seed: number, variant?: string) {
  const svc = headlessServices(seed);
  const inst = kraken.create(svc, { seed, variant });
  const step = (inp: Partial<Input> = {}) => inst.step({ ...NONE, ...inp });
  const tap = (x: number, y: number) => step({ taps: [{ x, y }] });
  const wait = (sec: number) => { for (let i = 0; i < sec * 60; i++) step(); };
  const peek = () => inst.peek!() as Peek;
  return { inst: inst as Instance, svc, step, tap, wait, peek };
}
type K = ReturnType<typeof fresh>;

/** A quick player's tap this step, for any sea: treasure, ships, the crab, the shark. */
function quickTap(p: Peek, i: number): P | null {
  const c = p.chests.find((c) => c.state === 'sink' || c.state === 'floor');
  if (c) return c;
  if (p.phase === 'ships' || p.phase === 'sea') {
    const sh = p.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480);
    return sh ? { x: sh.x, y: p.surf - 40 * sh.size } : null;
  }
  if (p.phase === 'crabInk' && p.crabGuard < 0.5) return p.eyes();
  if (p.phase === 'crabClaws') return p.claw((i / 12) % 2);
  if (p.phase === 'sharkFight' && p.shark?.state === 'charge') return p.nose();
  if (p.phase === 'sharkDizzy' && p.shark) return { x: p.shark.x, y: p.shark.y };
  return null;
}
/** Plays the current sea until the end screen. */
function playToDone(k: K, limit = 15000) {
  for (let i = 0; i < limit && k.peek().phase !== 'done'; i++) {
    if (i % 12 === 0) { const t = quickTap(k.peek(), i); if (t) k.tap(t.x, t.y); }
    k.wait(1 / 60);
  }
  k.wait(2);
}

test('the super roar: splashes fill it, a tap on Inky sends every sailor in sight overboard', () => {
  const k = fresh(61);
  k.tap(800, 450);
  // throw sailors until the roar is full (it fills with splashes, bonks, ink and treasure)
  for (let i = 0; i < 12000 && k.peek().power < k.peek().powerFull; i++) {
    if (i % 12 === 0) { const t = quickTap(k.peek(), i); if (t) k.tap(t.x, t.y); }
    k.wait(1 / 60);
  }
  assert.equal(k.peek().power, k.peek().powerFull, 'the roar filled up');
  assert.ok(k.svc.voice.log.includes('roarReady'), 'the narrator says to tap Inky');
  // wait for a ship full of sailors, then roar
  for (let i = 0; i < 3000 && !k.peek().ships.some((s) => !s.fleeing && s.n >= 2 && s.delay <= 0 && s.x > 100 && s.x < 1500); i++) k.wait(1 / 60);
  const onDeck = k.peek().ships.filter((s) => !s.fleeing && s.delay <= 0 && s.x > 0 && s.x < 1600).reduce((n, s) => n + s.n, 0);
  assert.ok(onDeck >= 2, `a ship with sailors came (${k.peek().phase})`);
  const before = k.peek().thrown;
  const inky = k.peek().inkyAt;
  k.tap(inky.x, inky.y);
  assert.equal(k.peek().superRoars, 1, 'the super roar');
  assert.equal(k.peek().power, 0, 'it empties the roar');
  assert.ok(k.svc.voice.log.includes('superRoar'));
  k.wait(3);
  assert.ok(k.peek().thrown >= before + onDeck, `everybody overboard: ${k.peek().thrown - before} of ${onDeck} splashed`);
});

test('drag and fling: tap a sailor, drag, let go, and he is thrown that way; a long fling is a super throw', () => {
  const k = fresh(62);
  k.tap(800, 450);
  let p = k.peek();
  for (let i = 0; i < 600 && !(p.phase === 'ships' && p.ships[0] && p.ships[0].delay <= 0 && p.ships[0].x > 400 && p.ships[0].x < 1200); i++) { k.wait(0.1); p = k.peek(); }
  const sh = p.ships[0];
  const at = { x: sh.x, y: p.surf - 40 };
  // the finger goes down on the sailor and stays down while the arm brings him up
  k.step({ taps: [at], point: at });
  for (let i = 0; i < 60 && !k.peek().held; i++) k.step({ point: at });
  assert.ok(k.peek().held, 'he is held up');
  assert.ok(k.peek().grabbed, 'the finger has hold of him');
  // drag far across the sea (towards the middle), a long swish, and let go
  const to = { x: at.x < 800 ? at.x + 520 : at.x - 520, y: at.y + 120 };
  for (let s = 1; s <= 10; s++) k.step({ point: { x: at.x + ((to.x - at.x) * s) / 10, y: at.y + ((to.y - at.y) * s) / 10 } });
  const before = k.peek().thrown;
  k.step({ point: null, flings: [{ x: to.x, y: to.y, dx: to.x - at.x, dy: to.y - at.y }] });
  assert.equal(k.peek().flings, 1, 'the fling was taken');
  k.wait(3);
  assert.equal(k.peek().superThrows, 1, 'a long swish is a super throw');
  assert.ok(k.peek().thrown >= before + 1, 'and he splashed down');
  assert.ok(k.svc.voice.log.includes('superThrow'));
});

test('drag and fling through the engine replays exactly (the finger\'s path is in the log)', () => {
  let downAt = -1, target: P | null = null;
  const brain: Brain = (inst, i) => {
    const p = inst.peek!() as Peek;
    if (p.phase === 'title') return i % 20 === 0 ? { taps: [{ x: 800, y: 450 }] } : {};
    if (downAt < 0) {
      if (i % 12 !== 0) return {};
      const t = quickTap(p, i);
      if (!t || p.phase !== 'ships') return t ? { taps: [t] } : {};
      downAt = i; target = t;
      return { down: t };
    }
    const k = i - downAt, t = target!;
    if (k < 40) return { move: { x: t.x - k * 6, y: t.y + k * 2 } };
    downAt = -1;
    return { up: { x: t.x - 300, y: t.y + 100 } };
  };
  const run = playHeadless(kraken, { seed: 63, brain, seconds: 200 });
  const k = run.inst.peek!() as Peek;
  assert.ok(k.flings >= 3, `only ${k.flings} flings`);
  assert.ok(run.log.ev.some(([, e]) => e.startsWith('p:')) && run.log.ev.some(([, e]) => e.startsWith('f:')), 'drags and flings are in the log');
  const again = replayed(kraken, JSON.parse(JSON.stringify(run.log)));
  const a = again.inst.peek!() as Peek;
  assert.equal(again.status.phase, run.status.phase);
  assert.equal(a.thrown, k.thrown);
  assert.equal(a.flings, k.flings);
  assert.equal(a.superThrows, k.superThrows);
});

test('the big voyage: the deep sea, then the map to the stormy sea, then Treasure Bay, a crown at each', () => {
  const k = fresh(64);
  k.tap(800, 450);
  assert.equal(k.peek().voyage, true, 'the big button is the voyage');
  playToDone(k);
  assert.equal(k.peek().wins, 1);
  assert.equal(k.peek().stop, 1, 'next: the stormy sea');
  k.tap(800, 128);
  assert.equal(k.peek().phase, 'map');
  k.wait(5.5);
  assert.equal(k.peek().mode, 'storm');
  playToDone(k);
  assert.equal(k.peek().wins, 2);
  assert.equal(k.peek().stop, 2, 'next: Treasure Bay');
  assert.ok(k.svc.voice.log.includes('mapBay'));
  k.tap(800, 128);
  k.tap(800, 450); // a tap on the map sails at once (after its first second)
  k.wait(1.2); k.tap(800, 450);
  assert.equal(k.peek().bay, true, 'Treasure Bay');
  assert.ok(k.svc.voice.log.includes('bayHello'));
  playToDone(k);
  assert.equal(k.peek().wins, 3, 'the bay has its own crown');
  assert.ok(k.svc.voice.log.includes('bayCrown'), 'King of ALL the seas');
  assert.equal(k.peek().stop, 0, 'the voyage starts again');
  assert.ok(k.peek().chestsDropped >= 3, `every ship in the bay drops treasure (${k.peek().chestsDropped})`);
});

test('the voyage picks up where it got to: a play that begins at stop 2 sails to Treasure Bay', () => {
  const k = fresh(65, 'unlocked|stop=2');
  k.tap(800, 450);
  assert.equal(k.peek().phase, 'map');
  k.wait(5.5);
  assert.equal(k.peek().bay, true);
  k.wait(46);
  assert.ok(k.peek().bayLeft <= 0, 'the bay\'s clock ran out');
  k.wait(30);
  assert.notEqual(k.peek().phase, 'sea', 'with nobody tapping, the ships sail home and the crown still comes: nothing is lost');
});

test('starfish for style, never for failure: at least one at every crown, more for a flourish and a trick; they are treasure', () => {
  const k = fresh(66);
  k.tap(800, 450);
  playToDone(k);
  const p = k.peek();
  assert.ok(p.starfish >= 1 && p.starfish <= 3);
  // the quick player catches every chest: that is a trick
  assert.ok(p.chestsDropped >= 2 && p.chestsCaught >= p.chestsDropped);
  assert.ok(p.starfish >= 2, `caught all the treasure: ${p.starfish} starfish`);
  assert.ok(k.svc.voice.log.includes('starfish'));
  assert.ok(p.gold >= p.chestsCaught + p.starfish, 'chests and starfish both go in the treasure');
});

test('the treasure lasts and buys things in the shop: not enough says so, enough buys and wears it', () => {
  const k = fresh(67);
  k.tap(800, 450);
  playToDone(k);
  const gold = k.peek().gold;
  assert.ok(gold >= 3, `treasure from the game: ${gold}`);
  k.tap(k.peek().shopBtn.x, k.peek().shopBtn.y);
  assert.equal(k.peek().shopOpen, true);
  assert.ok(k.svc.voice.log.includes('shop'));
  // the wreck costs 8: tile 8 is bottom right (4 across, centred on the screen)
  if (gold < 8) {
    k.tap(800 + 1.5 * 276, 450 + 40 + 0.5 * 256);
    assert.ok(k.svc.voice.log.includes('needMore'));
    assert.ok(!k.peek().owned.includes('wreck'));
  }
  // red eyes cost 3: tile 1, top left
  k.tap(800 - 1.5 * 276, 450 + 40 - 0.5 * 256);
  assert.ok(k.peek().owned.includes('red'), 'bought');
  assert.equal(k.peek().eyeGlow, 'red', 'and wearing them');
  assert.equal(k.peek().gold, gold - 3);
  assert.ok(k.svc.voice.log.includes('buy'));
  k.tap(20, 20); // anywhere off the tiles closes the shop
  assert.equal(k.peek().shopOpen, false);
});
