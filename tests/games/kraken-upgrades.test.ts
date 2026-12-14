/**
 * Inky the Kraken's upgrades (27 November 2026), played through the engine with no screen: every wave brings its
 * ships, the big ships drop treasure that an arm carries to Inky's pile, the stickers are earned, and a play with
 * hit-stops and slow motion still replays to exactly the same end.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headlessServices, playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import type { Instance } from '../../src/engine/types.ts';
import kraken from '../../src/kraken/cartridge.ts';

interface Peek {
  phase: string; thrown: number; surf: number; pile: number; stickers: string[]; kinds: string[];
  ships: { x: number; size: number; n: number; fleeing: boolean; delay: number }[];
  chests: { x: number; y: number; state: string }[];
  eyes(): { x: number; y: number } | null; claw(i: number): { x: number; y: number } | null;
}

/** Taps ships, catches any treasure, then inks and grabs the crab; notes every kind of ship it sees. */
function greedy(seen: Set<string>): Brain {
  return (inst, i) => {
    const k = inst.peek!() as Peek;
    for (const kind of k.kinds) seen.add(kind);
    if (i % 15 !== 0) return {};
    if (k.phase === 'title') return { taps: [{ x: 800, y: 450 }] };
    const chest = k.chests.find((c) => c.state === 'sink' || c.state === 'floor');
    if (chest) return { taps: [{ x: chest.x, y: chest.y }] };
    if (k.phase === 'ships') {
      const sh = k.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480);
      return sh ? { taps: [{ x: sh.x, y: k.surf - 40 * sh.size }] } : {};
    }
    if (k.phase === 'crabInk') { const e = k.eyes(); return e ? { taps: [e] } : {}; }
    if (k.phase === 'crabClaws') { const c = k.claw((i / 15) % 2); return c ? { taps: [c] } : {}; }
    return {};
  };
}

test('Inky: every kind of ship comes, the big ships drop treasure for the pile, and the stickers are earned', () => {
  const seen = new Set<string>();
  const run = playHeadless(kraken, { seed: 11, brain: greedy(seen), seconds: 300 });
  const k = run.inst.peek!() as Peek;
  assert.equal(run.status.phase, 'won', `stuck in ${k.phase}`);
  assert.deepEqual([...seen].sort(), ['boat', 'galleon', 'pirate', 'sloop']);
  assert.equal(k.thrown, 15, 'three waves of 3, 5 and 7 sailors');
  assert.equal(k.pile, 2, 'the pirate ship and the galleon each dropped a chest, and both were caught');
  for (const s of ['sailor', 'ship', 'ink', 'splash', 'pirate', 'treasure', 'crab', 'crown']) assert.ok(k.stickers.includes(s), `no ${s} sticker`);
  assert.ok(run.svc.voice.log.includes('pirate') && run.svc.voice.log.includes('treasure'), 'the narrator calls the pirates and the treasure');
});

test('Inky: a play with hit-stops, slow motion and treasure replays to exactly the same end', () => {
  const run = playHeadless(kraken, { seed: 12, brain: greedy(new Set()), seconds: 300 });
  const k = run.inst.peek!() as Peek;
  const again = replayed(kraken, JSON.parse(JSON.stringify(run.log)));
  const a = again.inst.peek!() as Peek;
  assert.equal(again.status.phase, run.status.phase);
  assert.equal(a.thrown, k.thrown);
  assert.equal(a.pile, k.pile);
});

test('Inky: treasure nobody taps sinks to the floor and waits there', () => {
  const brain: Brain = (inst, i) => {
    const k = inst.peek!() as Peek;
    if (i % 15 !== 0) return {};
    if (k.phase === 'title') return { taps: [{ x: 800, y: 450 }] };
    if (k.phase !== 'ships') return {};
    const sh = k.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480);
    return sh ? { taps: [{ x: sh.x, y: k.surf - 40 * sh.size }] } : {};
  };
  const run = playHeadless(kraken, { seed: 13, brain, seconds: 120 });
  const k = run.inst.peek!() as Peek;
  assert.ok(k.chests.length >= 1, 'a big ship dropped treasure');
  assert.ok(k.chests.every((c) => c.state === 'floor'), 'it sank to the floor');
  assert.equal(k.pile, 0);
});

// ---- the second round: aimed throws, a crab that guards, things that answer taps -------------------------------------

interface Peek2 extends Peek {
  wave: number; aiming: boolean; bonks: number; crabGuard: number; crab: { state: string; inked: number } | null;
  gull: { x: number; y: number; state: string } | null; inkyAt: { x: number; y: number };
}
function fresh(seed: number) {
  const svc = headlessServices(seed);
  const inst = kraken.create(svc, { seed });
  const tap = (x: number, y: number) => inst.step({ held: new Set(), pressed: new Set(), taps: [{ x, y }] });
  const wait = (sec: number) => { for (let i = 0; i < sec * 60; i++) inst.step({ held: new Set(), pressed: new Set(), taps: [] }); };
  const peek = () => inst.peek!() as Peek2;
  tap(800, 450);
  return { inst: inst as Instance, svc, tap, wait, peek };
}

test('Inky: a held sailor waits for a tap; thrown back onto his own ship, he bonks a shipmate off it', () => {
  const k = fresh(21);
  let p = k.peek();
  for (let i = 0; i < 600 && !(p.phase === 'ships' && p.ships[0] && p.ships[0].delay <= 0 && p.ships[0].x > 400); i++) { k.wait(0.1); p = k.peek(); }
  const sh = p.ships[0];
  k.tap(sh.x, p.surf - 40);
  for (let i = 0; i < 60 && !k.peek().aiming; i++) k.wait(0.05);
  assert.ok(k.peek().aiming, 'the sailor is held up, waiting');
  assert.ok(k.svc.voice.log.includes('aim'), 'the narrator says to tap where to throw');
  const before = k.peek().ships[0].n;
  k.tap(k.peek().ships[0].x + 30, p.surf - 60);
  k.wait(3);
  assert.equal(k.peek().bonks, 1, 'he came down on the ship: BONK');
  assert.ok(k.peek().ships[0].n <= before - 1, 'and knocked a shipmate off');
  assert.ok(k.peek().thrown >= 2, 'both are counted when they splash down');
});

test('Inky: with no second tap, Inky throws the sailor on his own', () => {
  const k = fresh(22);
  let p = k.peek();
  for (let i = 0; i < 600 && !(p.phase === 'ships' && p.ships[0] && p.ships[0].delay <= 0 && p.ships[0].x > 400); i++) { k.wait(0.1); p = k.peek(); }
  k.tap(p.ships[0].x, p.surf - 40);
  k.wait(4);
  assert.equal(k.peek().thrown, 1);
});

test('Inky: the crab blocks ink while its claws cover its eyes, and takes it when they open', () => {
  const k = fresh(23);
  // play through the ships quickly
  for (let i = 0; i < 3000 && k.peek().phase !== 'crabInk'; i++) {
    const p = k.peek();
    if (i % 10 === 0 && p.phase === 'ships') { const sh = p.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480); if (sh) k.tap(sh.x, p.surf - 40 * sh.size); }
    k.wait(1 / 30);
  }
  assert.equal(k.peek().phase, 'crabInk');
  for (let i = 0; i < 400 && k.peek().crabGuard < 0.95; i++) k.wait(1 / 30);
  let e = k.peek().eyes()!;
  k.tap(e.x, e.y); k.wait(0.4);
  assert.equal(k.peek().crab!.inked, 0, 'blocked by the claws');
  assert.ok(k.svc.voice.log.includes('wait'), 'the narrator says to wait for the eyes');
  for (let i = 0; i < 400 && k.peek().crabGuard > 0.05; i++) k.wait(1 / 30);
  e = k.peek().eyes()!;
  k.tap(e.x, e.y); k.wait(0.4);
  assert.equal(k.peek().crab!.inked, 1, 'the ink went in when the eyes peeked out');
});

test('Inky: the seagull answers a tap, and so does Inky himself', () => {
  const k = fresh(24);
  for (let i = 0; i < 1500 && !k.peek().gull; i++) k.wait(0.1);
  const gl = k.peek().gull;
  assert.ok(gl, 'a seagull came by');
  k.tap(gl!.x, gl!.y);
  assert.equal(k.peek().gull?.state, 'flee', 'it squawked off');
  const inky = k.peek().inkyAt;
  const thrown = k.peek().thrown;
  k.tap(inky.x, inky.y); k.wait(0.5);
  assert.equal(k.peek().thrown, thrown, 'tapping Inky is not a squirt or a throw: he roars');
});

// ---- the third round: the crown's jewels, and Inky's Sea -----------------------------------------------------------------
interface Peek3 extends Peek2 { wins: number; whale: { x: number; y: number; spout: number } | null }

/** Plays the story to the crown with the same greedy taps as above; returns when the end screen's buttons are up. */
function winStory(k: ReturnType<typeof fresh>) {
  for (let i = 0; i < 9000 && k.peek().phase !== 'done'; i++) {
    const p = k.peek() as Peek3;
    if (i % 12 === 0) {
      const c = p.chests.find((c) => c.state === 'sink' || c.state === 'floor');
      if (c) k.tap(c.x, c.y);
      else if (p.phase === 'ships') { const sh = p.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480); if (sh) k.tap(sh.x, p.surf - 40 * sh.size); }
      else if (p.phase === 'crabInk' && p.crabGuard < 0.5) { const e = p.eyes(); if (e) k.tap(e.x, e.y); }
      else if (p.phase === 'crabClaws') { const c0 = p.claw((i / 12) % 2); if (c0) k.tap(c0.x, c0.y); }
    }
    k.wait(1 / 60);
  }
  k.wait(2);
}

test('Inky: each win adds a jewel to the crown; the second win (the voyage\'s stormy sea) says so', () => {
  const k = fresh(31);
  winStory(k);
  assert.equal((k.peek() as Peek3).wins, 1, 'the first crown');
  assert.ok(!k.svc.voice.log.includes('jewel'));
  k.tap(800, 128); // the big button: on with the voyage
  assert.equal(k.peek().phase, 'map', 'the map: Inky swims on to the next sea');
  k.wait(5.5);
  assert.equal((k.peek() as unknown as { mode: string }).mode, 'storm', 'the voyage sails on to the stormy sea by itself');
  winStorm(k);
  assert.equal((k.peek() as Peek3).wins, 2);
  assert.ok(k.svc.voice.log.includes('jewel'), 'a new jewel for the crown');
});

/** Plays the stormy sea to its crown: the ships, then the shark's nose as it charges, then grab it. */
function winStorm(k: ReturnType<typeof fresh>) {
  type S = { state: string; x: number; y: number };
  for (let i = 0; i < 12000 && k.peek().phase !== 'done'; i++) {
    const p = k.peek() as Peek3 & { shark: S | null; nose(): { x: number; y: number } | null };
    if (i % 12 === 0) {
      const c = p.chests.find((c) => c.state === 'sink' || c.state === 'floor');
      if (c) k.tap(c.x, c.y);
      else if (p.phase === 'ships') { const sh = p.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480); if (sh) k.tap(sh.x, p.surf - 40 * sh.size); }
      else if (p.phase === 'sharkFight' && p.shark?.state === 'charge') { const n = p.nose(); if (n) k.tap(n.x, n.y); }
      else if (p.phase === 'sharkDizzy' && p.shark) k.tap(p.shark.x, p.shark.y);
    }
    k.wait(1 / 60);
  }
  k.wait(2);
}

test("Inky's Sea: opens after the first crown, ships keep coming, the count goes past fifteen, the whale spouts", () => {
  const k = fresh(32);
  k.tap(800, 808); // the sea button
  assert.notEqual(k.peek().phase, 'sea', 'not before a win: the tap starts the story');
  winStory(k);
  k.tap(800, 808); // the sea button
  assert.equal(k.peek().phase, 'sea');
  assert.ok(k.svc.voice.log.includes('seaHello'));
  const kinds = new Set<string>();
  let spouted = false;
  for (let i = 0; i < 120 * 60; i++) {
    const p = k.peek() as Peek3;
    for (const kd of p.kinds) kinds.add(kd);
    if (i % 12 === 0) {
      if (p.whale && !spouted && p.whale.x > 200 && p.whale.x < 1400) { k.tap(p.whale.x, p.whale.y); spouted = (k.peek() as Peek3).whale!.spout > 0; }
      else { const sh = p.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480); if (sh) k.tap(sh.x, p.surf - 40 * sh.size); }
    }
    k.wait(1 / 60);
  }
  const p = k.peek() as Peek3;
  assert.equal(p.phase, 'sea', 'it never ends');
  assert.ok(p.thrown > 15, `only ${p.thrown} thrown in two minutes`);
  assert.ok(kinds.has('duck') || kinds.has('sub'), `the new visitors came by (${[...kinds].join(', ')})`);
  assert.ok(spouted, 'the whale spouted');
  assert.ok(p.ships.length <= 6, 'old ships are tidied away');
});
