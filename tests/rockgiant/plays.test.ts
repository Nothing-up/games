/**
 * Rock Giant must stay winnable (27 November): a scripted player stomps through the town, breaks the gate and beats
 * the Clockwork Colossus, on several seeds. A careless player who only walks right and punches must still reach the
 * gate, and the soldiers must actually hurt, or there is no game.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_L, DT, GATE_X, GROUND, NO_KEYS, gate, newGame, step, type Game, type Keys } from '../../src/rockgiant/sim.ts';

/** A fair player: walks right punching what is in front, throws rocks at the boss, hides when weak, hops waves. */
function brain(g: Game, tick: number): Keys {
  const k: Keys = { ...NO_KEYS };
  const gi = g.giant;
  const pulse = tick % 12 === 0; // presses are edges: tap, don't hold
  if (g.phase === 'town') {
    const front = g.foes.some((f) => f.state === 'march' && f.x > gi.x - 30 && f.x - gi.x < 140);
    const gt = gate(g);
    const atGate = gt.downT < 0 && gi.x > GATE_X - 120;
    if (front || atGate) k.punch = pulse;
    else k.right = true;
    if (gi.hp < 35 && gi.energy > 60 && !gi.invisible) k.hide = pulse;
    return k;
  }
  const b = g.boss!;
  if (b.action === 'enter' || b.action === 'fall') return k;
  // hop the shock waves
  if (g.waves.some((w) => Math.abs(w.x - gi.x) < 120 && Math.sign(gi.x - w.x) === w.dir) && gi.onGround) { k.jump = true; return k; }
  const dx = b.x - gi.x;
  // sidestep a cannonball that will land on you
  for (const s of g.shots) {
    if (s.kind === 'bullet') continue;
    const t = (s.vy + Math.sqrt(s.vy * s.vy + 2 * 1500 * Math.max(0, GROUND - s.y))) / 1500;
    const land = s.x + s.vx * t;
    if (Math.abs(land - gi.x) < 90) { if (land > gi.x && gi.x > ARENA_L + 150) k.left = true; else k.right = true; return k; }
  }
  if (gi.hp < 45 && gi.energy > 50 && !gi.invisible && !gi.holding) { k.hide = pulse; return k; }
  if (gi.holding) {
    if (dx < 0) k.left = !pulse && gi.face > 0; else k.right = !pulse && gi.face < 0;
    if (Math.abs(dx) < 700 && Math.sign(dx) === gi.face) k.grab = pulse;
    else if (Math.abs(dx) >= 700) { if (dx > 0) k.right = true; else k.left = true; }
    return k;
  }
  const rock = g.things.filter((t) => t.state === 'ground' && t.x > ARENA_L).sort((a, c) => Math.abs(a.x - gi.x) - Math.abs(c.x - gi.x))[0];
  if (rock && Math.abs(rock.x - b.x) > 160) {
    if (Math.abs(rock.x - gi.x) < 100) k.grab = pulse;
    else if (rock.x > gi.x) k.right = true; else k.left = true;
    return k;
  }
  // no rock to hand: punch, but step back out of reach while it winds up a swipe
  if (b.action === 'swipe' && !b.struck && Math.abs(dx) < 230) { if (dx > 0) k.left = true; else k.right = true; return k; }
  if (Math.abs(dx) > 170) { if (dx > 0) k.right = true; else k.left = true; }
  else k.punch = pulse;
  return k;
}

function play(seed: number, think: (g: Game, tick: number) => Keys, seconds = 600) {
  const g = newGame(seed);
  let low = g.giant.hp;
  let bossAt = 0;
  for (let i = 0; i < seconds / DT && (g.phase === 'town' || g.phase === 'boss'); i++) {
    step(g, think(g, i));
    low = Math.min(low, g.giant.hp);
    if (!bossAt && g.phase === 'boss') bossAt = g.t;
  }
  return { g, low, bossAt };
}

for (const seed of [1, 2, 3, 7, 11, 21, 22, 23]) {
  test(`a fair player beats the Colossus (seed ${seed})`, () => {
    const { g, low, bossAt } = play(seed, brain);
    if (process.env.RG_LOG) console.log(`seed ${seed}: ${g.phase} at ${g.t.toFixed(0)} s, boss from ${bossAt.toFixed(0)} s, lowest hp ${low.toFixed(0)}, smashed ${g.smashed}`);
    assert.equal(g.phase, 'won', `ended ${g.phase} at ${g.t.toFixed(0)} s, giant hp ${g.giant.hp.toFixed(0)}, boss hp ${g.boss?.hp ?? '-'}`);
    assert.ok(g.t < 420, `took ${g.t.toFixed(0)} s`);
    assert.ok(low < 95, `lowest hp ${low}: never really hurt, too easy`);
  });
}

test('walking right and punching reaches the boss', () => {
  const g = newGame(5);
  for (let i = 0; i < 300 / DT && g.phase === 'town'; i++) {
    const near = g.foes.some((f) => f.state === 'march' && f.x > g.giant.x - 30 && f.x - g.giant.x < 140);
    step(g, { ...NO_KEYS, right: !near, punch: (near || g.giant.x > GATE_X - 120) && i % 12 === 0 });
  }
  assert.equal(g.phase, 'boss');
  assert.ok(g.giant.x > ARENA_L);
});

test('standing still in front of the guns loses', () => {
  const g = newGame(3);
  g.giant.x = 1300;
  for (let i = 0; i < 300 / DT && g.phase === 'town'; i++) step(g, NO_KEYS);
  assert.equal(g.phase, 'lost');
});

test('invisible, nobody shoots', () => {
  const g = newGame(3);
  g.giant.x = 1350;
  step(g, { ...NO_KEYS, hide: true });
  assert.ok(g.giant.invisible);
  let shots = 0;
  for (let i = 0; i < 4 / DT; i++) { step(g, NO_KEYS); shots += g.events.filter((e) => e.type === 'bang' || e.type === 'boom').length; }
  assert.equal(shots, 0);
  assert.equal(g.giant.hp, 100);
});

test('grab a rock and throw it; punching a house three times knocks it down', () => {
  const g = newGame(1);
  g.giant.x = 420;
  step(g, { ...NO_KEYS, grab: true });
  assert.ok(g.giant.holding, 'holding the rock');
  step(g, NO_KEYS);
  step(g, { ...NO_KEYS, grab: true });
  assert.equal(g.giant.holding, null);
  assert.ok(g.things.some((t) => t.state === 'flying'));
  const house = g.buildings[0];
  g.giant.x = house.x - 40; g.giant.face = 1;
  for (let n = 0; n < 3; n++) {
    step(g, { ...NO_KEYS, punch: true });
    for (let i = 0; i < 30; i++) step(g, NO_KEYS);
  }
  assert.ok(house.downT >= 0, `house hp ${house.hp}`);
  assert.ok(g.gems.length > 0, 'a smashed house drops gems');
  assert.ok(g.giant.y === GROUND);
});

test('retry from the boss starts at the fight', () => {
  const g = newGame(4, true);
  assert.equal(g.phase, 'boss');
  assert.ok(g.boss);
  assert.ok(g.giant.x > ARENA_L);
});
