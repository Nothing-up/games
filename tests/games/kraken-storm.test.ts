/**
 * Inky the Kraken's fourth round (28 November 2026), played through the engine with no screen: the crab's last stand
 * (it rears up, sends a wave, and must be tickled quickly before it topples), and the stormy night sea with its giant
 * shark (the five-year-old's own picks). A scripted tapper wins the storm, the last stand is reached and won, a storm
 * play replays to exactly the same end, and nobody tapping never loses.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headlessServices, playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import type { Instance } from '../../src/engine/types.ts';
import kraken from '../../src/kraken/cartridge.ts';

type P = { x: number; y: number };
interface Peek {
  phase: string; mode: string; thrown: number; surf: number; wins: number; stickers: string[]; unlocked: boolean;
  ships: { x: number; size: number; n: number; fleeing: boolean; delay: number }[];
  chests: { x: number; y: number; state: string }[];
  crab: { state: string; inked: number; x: number; y: number } | null; crabGuard: number;
  last: { taps: number; done: boolean; need: number } | null; surge: boolean;
  shark: { state: string; x: number; y: number; dizzy: number; need: number; charges: number; bonks: number; bumps: number; splats: number } | null;
  eyes(): P | null; claw(i: number): P | null; nose(): P | null; sharkEye(): P | null;
  stormBtn: P; seaBtn: P;
}
const peek = (inst: Instance) => inst.peek!() as Peek;

/** The taps a quick player makes on ships and treasure: shared by every brain here. */
function shipTap(k: Peek): P | null {
  const c = k.chests.find((c) => c.state === 'sink' || c.state === 'floor');
  if (c) return c;
  if (k.phase !== 'ships') return null;
  const sh = k.ships.find((s) => !s.fleeing && s.n > 0 && s.delay <= 0 && s.x > 120 && s.x < 1480);
  return sh ? { x: sh.x, y: k.surf - 40 * sh.size } : null;
}

/** Picks the storm on the title, taps the storm's ships, then bonks the shark's nose as it charges (and inks it, if `ink`). */
function stormBrain(o: { ink?: boolean; nose?: boolean; seen?: Set<string> } = {}): Brain {
  const nose = o.nose !== false;
  return (inst, i) => {
    const k = peek(inst);
    if (k.shark) o.seen?.add(k.shark.state);
    if (i % 12 !== 0) return {};
    if (k.phase === 'title') return { taps: [k.stormBtn] };
    const t = shipTap(k);
    if (t) return { taps: [t] };
    if (k.phase === 'sharkFight' && k.shark) {
      // the nose counts while it wiggles to warn, too; this tapper waits for the charge itself
      if (nose && k.shark.state === 'charge') { const n = k.nose(); return n ? { taps: [n] } : {}; }
      if (o.ink && k.shark.state === 'circle') return { taps: [{ x: k.shark.x, y: k.shark.y }] };
    }
    if (k.phase === 'sharkDizzy' && k.shark) return { taps: [{ x: k.shark.x, y: k.shark.y }] };
    return {};
  };
}

test('the stormy sea: a scripted tapper bonks the giant shark dizzy, Inky tosses it, and the storm is won', () => {
  const seen = new Set<string>();
  const run = playHeadless(kraken, { seed: 41, variant: 'unlocked', brain: stormBrain({ seen }), seconds: 300 });
  const k = peek(run.inst), log = run.svc.voice.log;
  assert.equal(run.status.phase, 'won', `stuck in ${k.phase} (${k.shark?.state}) after ${run.seconds.toFixed(0)} s`);
  assert.equal(k.mode, 'storm');
  assert.equal(k.thrown, 11, 'two waves in the storm: 4 then 7 sailors');
  assert.ok(k.shark && k.shark.dizzy >= k.shark.need, 'the shark was made dizzy');
  assert.ok(k.shark!.bonks >= 1, 'by bonking its nose as it charged');
  for (const st of ['fin', 'circle', 'warn', 'charge', 'bonked', 'dizzy', 'lift', 'thrown', 'swim']) assert.ok(seen.has(st), `the shark never got to ${st}`);
  for (const id of ['stormHello', 'stormWave2', 'sharkComing', 'sharkHere', 'sharkCharge', 'sharkDizzy', 'sharkBye', 'stormCrown'])
    assert.ok(log.includes(id), `the narrator never said ${id}`);
  assert.ok(k.stickers.includes('shark'), 'the shark sticker');
  assert.equal(k.wins, 1, 'a win for the crown: a jewel');
  // short enough for a five-year-old: a quick tapper is done well inside three minutes
  assert.ok(run.seconds < 180, `the storm took ${run.seconds.toFixed(0)} s`);
});

test('the stormy sea: ink in the shark\'s eyes makes it dizzy too', () => {
  const run = playHeadless(kraken, { seed: 42, variant: 'unlocked', brain: stormBrain({ ink: true, nose: false }), seconds: 300 });
  const k = peek(run.inst);
  assert.equal(run.status.phase, 'won', `stuck in ${k.phase} (${k.shark?.state})`);
  assert.ok(k.shark!.splats >= 2, `only ${k.shark!.splats} inks counted`);
  assert.equal(k.shark!.bonks, 0, 'no nose was tapped');
  assert.ok(run.svc.voice.log.includes('sharkInk'));
});

test('the stormy sea: a recorded play replays to exactly the same end', () => {
  const run = playHeadless(kraken, { seed: 43, variant: 'unlocked', brain: stormBrain({ ink: true }), seconds: 300 });
  const k = peek(run.inst);
  assert.equal(run.log.variant, 'unlocked', 'the open storm goes into the play');
  const again = replayed(kraken, JSON.parse(JSON.stringify(run.log)));
  const a = peek(again.inst);
  assert.equal(again.status.phase, run.status.phase);
  assert.equal(again.status.time, run.status.time);
  assert.equal(a.mode, 'storm');
  assert.equal(a.thrown, k.thrown);
  assert.deepEqual(a.shark, k.shark);
  assert.deepEqual(again.inst.summary!(), run.inst.summary!());
});

test('the stormy sea: nobody tapping never loses; the shark just bounces off Inky, and the narrator helps', () => {
  const run = playHeadless(kraken, { seed: 44, variant: 'unlocked', brain: (inst, i) => (i === 30 ? { taps: [peek(inst).stormBtn] } : {}), seconds: 240 });
  const k = peek(run.inst);
  assert.equal(run.status.phase, 'play');
  assert.equal(k.mode, 'storm');
  assert.ok(run.svc.voice.log.includes('hintShip'), 'the narrator says what to tap');
  // the ships wait, so a play with no taps never even reaches the shark: nothing is lost either way
  assert.equal(k.phase, 'ships');
  assert.equal(k.shark, null);
});

test('the stormy sea: the shark, left alone, charges and bounces off for ever', () => {
  // tap the ships, but never the shark
  const run = playHeadless(kraken, { seed: 45, variant: 'unlocked', brain: stormBrain({ nose: false }), seconds: 240 });
  const k = peek(run.inst);
  assert.equal(run.status.phase, 'play');
  assert.equal(k.phase, 'sharkFight');
  assert.ok(k.shark!.bumps >= 3, `only ${k.shark!.bumps} bumps`);
  assert.equal(k.shark!.dizzy, 0);
  for (const id of ['sharkBump', 'hintShark']) assert.ok(run.svc.voice.log.includes(id), `no ${id}`);
});

// ---- the crab's last stand ---------------------------------------------------------------------------------------
function fresh(seed: number, variant?: string) {
  const svc = headlessServices(seed);
  const inst = kraken.create(svc, { seed, variant });
  const tap = (p: P) => inst.step({ held: new Set(), pressed: new Set(), taps: [p] });
  const wait = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) inst.step({ held: new Set(), pressed: new Set(), taps: [] }); };
  return { inst, svc, tap, wait, peek: () => peek(inst) };
}
/** Through the ships and the ink to the claws, tapping like the other tests. */
function toClaws(k: ReturnType<typeof fresh>) {
  for (let i = 0; i < 9000 && k.peek().phase !== 'crabClaws'; i++) {
    const p = k.peek();
    if (i % 12 === 0) {
      const t = shipTap(p);
      if (t) k.tap(t);
      else if (p.phase === 'crabInk' && p.crabGuard < 0.5) { const e = p.eyes(); if (e) k.tap(e); }
    }
    k.wait(1 / 60);
  }
  assert.equal(k.peek().phase, 'crabClaws');
}

test("the crab's last stand: one claw caught, it rears up and sends a wave, waits for tickles, then topples and is thrown", () => {
  const k = fresh(51);
  k.tap({ x: 800, y: 450 });
  toClaws(k);
  k.wait(0.5);
  k.tap(k.peek().claw(0)!);
  for (let i = 0; i < 120 && k.peek().crab!.state === 'blind'; i++) k.wait(1 / 30);
  assert.equal(k.peek().crab!.state, 'rear', 'one claw caught: the crab rears up');
  assert.ok(k.svc.voice.log.includes('lastStand'));
  // a tap on the free claw while it rears does not grab it
  k.tap(k.peek().claw(1)!);
  let sawSurge = false;
  for (let i = 0; i < 200 && k.peek().crab!.state === 'rear'; i++) { k.wait(1 / 30); sawSurge ||= k.peek().surge; }
  assert.ok(sawSurge, 'the stomp sent a great wave');
  assert.equal(k.peek().crab!.state, 'frenzy');
  assert.ok(k.svc.voice.log.includes('lastTap'), 'the narrator says to tap tap tap');
  // it waits as long as it takes, and the narrator helps
  k.wait(10);
  assert.equal(k.peek().crab!.state, 'frenzy');
  assert.equal(k.peek().last!.taps, 0);
  assert.ok(k.svc.voice.log.includes('hintLast'));
  // five quick tickles: over it goes
  for (let n = 0; n < 5; n++) { const c = k.peek().crab!; k.tap({ x: c.x, y: c.y - 60 }); k.wait(0.15); }
  assert.equal(k.peek().last!.taps, 5);
  assert.equal(k.peek().crab!.state, 'topple');
  assert.ok(k.svc.voice.log.includes('lastWin'));
  k.wait(2);
  assert.equal(k.peek().crab!.state, 'blind');
  assert.equal(k.peek().last!.done, true);
  // the other claw, and the throw
  k.tap(k.peek().claw(1)!);
  for (let i = 0; i < 900 && k.inst.status().phase !== 'won'; i++) k.wait(1 / 30);
  assert.equal(k.inst.status().phase, 'won');
  assert.ok(k.svc.voice.log.includes('crabThrown') && k.svc.voice.log.includes('crown'));
});

test("the crab's last stand is reached by the other tests' tappers too, and a play through it replays the same", () => {
  const brain: Brain = (inst, i) => {
    if (i % 15 !== 0) return {};
    const k = peek(inst);
    if (k.phase === 'title') return { taps: [{ x: 800, y: 450 }] };
    const t = shipTap(k);
    if (t) return { taps: [t] };
    if (k.phase === 'crabInk') { const e = k.eyes(); return e ? { taps: [e] } : {}; }
    if (k.phase === 'crabClaws') { const c = k.claw((i / 15) % 2); return c ? { taps: [c] } : {}; }
    return {};
  };
  const run = playHeadless(kraken, { seed: 52, brain, seconds: 300 });
  assert.equal(run.status.phase, 'won');
  assert.equal(peek(run.inst).last!.done, true, 'the last stand happened, and was won');
  assert.equal(run.inst.summary!().crabLastStand, true);
  const again = replayed(kraken, JSON.parse(JSON.stringify(run.log)));
  assert.equal(again.status.phase, 'won');
  assert.equal(again.status.time, run.status.time);
});

test('the stormy sea opens only after the first crown, and the narrator says so', () => {
  const k = fresh(53);
  assert.equal(k.peek().unlocked, false);
  k.tap(k.peek().stormBtn);
  assert.equal(k.peek().mode, 'story', 'before a crown the lightning is not there: the tap starts the story');
  // win the story, last stand and all
  for (let i = 0; i < 12000 && k.peek().phase !== 'done'; i++) {
    const p = k.peek();
    if (i % 12 === 0) {
      const t = shipTap(p);
      if (t) k.tap(t);
      else if (p.phase === 'crabInk' && p.crabGuard < 0.5) { const e = p.eyes(); if (e) k.tap(e); }
      else if (p.phase === 'crabClaws') { const c = p.claw((i / 12) % 2); if (c) k.tap(c); }
    }
    k.wait(1 / 60);
  }
  k.wait(2);
  assert.equal(k.peek().phase, 'done');
  assert.equal(k.peek().unlocked, true);
  assert.ok(k.svc.voice.log.includes('stormOpen'), 'the narrator says the stormy sea is waiting');
  k.tap(k.peek().stormBtn);
  assert.equal(k.peek().mode, 'storm');
  assert.ok(k.svc.voice.log.includes('stormHello'));
});
