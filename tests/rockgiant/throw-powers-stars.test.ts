/**
 * Rock Giant's second round (27 November 2026): grab and throw a soldier (he skittles another and runs off home),
 * the giants' powers, combos, and the end's three stars. These drive the rules directly, step by step.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, GROUND, NO_KEYS, newGame, stars, step, type Game, type Keys } from '../../src/rockgiant/sim.ts';

const run = (g: Game, keys: Partial<Keys>, steps: number) => { for (let i = 0; i < steps; i++) step(g, { ...NO_KEYS, ...keys }); };
const tapKey = (g: Game, k: keyof Keys) => { run(g, { [k]: true }, 1); run(g, {}, 1); };
const events = (g: Game, keys: Partial<Keys>, steps: number) => {
  const seen: string[] = [];
  for (let i = 0; i < steps; i++) { step(g, { ...NO_KEYS, ...keys }); seen.push(...g.events.map((e) => e.type)); }
  return seen;
};

test('grab a marching soldier, throw him into another: both go flying, and both run off home unhurt', () => {
  const g = newGame(7);
  g.foes = [];
  g.things = [];
  g.buildings = g.buildings.filter((b) => b.kind === 'gate'); // an open street: a house would stop the throw
  // a pikeman beside the giant, and another where the thrown one comes down
  const near = { id: 900, kind: 'pike' as const, x: g.giant.x + 90, y: GROUND, vx: 0, vy: 0, state: 'march' as const, cool: 9, face: -1 as const, t: 0, dead: false, pokeT: 0, frozen: 0 };
  const far = { ...near, id: 901, x: g.giant.x + 740 };
  g.foes.push(near, far);
  tapKey(g, 'grab');
  assert.equal(g.giant.holding?.kind, 'soldier', 'the giant is holding the soldier');
  assert.ok(!g.foes.some((f) => f.id === 900), 'he is no longer marching');
  const seen = events(g, { grab: true }, 1).concat(events(g, {}, 240));
  assert.ok(seen.includes('throw'));
  assert.ok(seen.includes('knock'), 'the thrown soldier skittles the other');
  assert.equal(g.things.filter((t) => t.kind === 'soldier').length, 0, 'the thrown soldier has landed');
  assert.ok(g.foes.every((f) => f.state === 'flee' || f.dead), 'everyone is running home');
});

test('a soldier already running home cannot be grabbed', () => {
  const g = newGame(7);
  g.foes = []; g.things = [];
  g.foes.push({ id: 900, kind: 'musket', x: g.giant.x + 60, y: GROUND, vx: -170, vy: 0, state: 'flee', cool: 9, face: -1, t: 0, dead: false, pokeT: 0, frozen: 0 });
  tapKey(g, 'grab');
  assert.equal(g.giant.holding, null);
});

test('powers: lava leaves fire that sends soldiers home, ice freezes the guns, crystal hides longer, gold pulls gems', () => {
  // lava: stomp, and a pikeman walking into the fire turns and runs
  const lava = newGame(7, false, { skin: 'lava', skins: ['lava'] });
  lava.foes = [{ id: 900, kind: 'pike', x: lava.giant.x + 160, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 9, face: -1, t: 0, dead: false, pokeT: 0, frozen: 0 }];
  run(lava, { jump: true }, 1); run(lava, {}, 70);
  assert.ok(lava.fires.length === 1 || lava.foes[0].state === 'flee', 'the stomp left a fire');
  run(lava, {}, 120);
  assert.equal(lava.foes[0]?.state ?? 'flee', 'flee', 'the pikeman ran from the fire');

  // ice: a stomp freezes the musketeer, who then cannot fire
  const ice = newGame(7, false, { skin: 'ice', skins: ['ice'] });
  ice.foes = [{ id: 900, kind: 'musket', x: ice.giant.x + 400, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 0, face: -1, t: 0, dead: false, pokeT: 0, frozen: 0 }];
  run(ice, { jump: true }, 1);
  let shots = 0;
  for (let i = 0; i < 4 / DT; i++) { step(ice, NO_KEYS); shots += ice.events.filter((e) => e.type === 'bang').length; if (i === 60) assert.ok(ice.foes[0].frozen > 0, 'frozen after the stomp'); }
  assert.equal(shots, 0, 'a frozen gun does not fire');

  // crystal: invisibility lasts twice as long as stone's
  const last = (skin: string) => {
    const g = newGame(7, false, { skin, skins: [skin] });
    g.foes = [];
    tapKey(g, 'hide');
    let n = 0;
    while (g.giant.invisible && n < 2000) { step(g, NO_KEYS); n++; }
    return n;
  };
  assert.ok(last('crystal') > last('stone') * 1.8, 'crystal hides about twice as long');

  // gold: a gem 300 pixels away comes to the giant
  const gold = newGame(7, false, { skin: 'gold', skins: ['gold'] });
  gold.foes = [];
  gold.gems = [{ id: 900, x: gold.giant.x + 300, y: GROUND - 14, vy: 0, t: 1, dead: false }];
  run(gold, {}, 90);
  assert.equal(gold.gemsEaten, 1, 'gold pulled the gem in');
});

test('the skin key cycles only through the skins open to this play, and stone is always one', () => {
  const g = newGame(7, false, { skin: 'ice', skins: ['ice', 'gold', 'nonsense'] });
  assert.deepEqual(g.skins, ['stone', 'ice', 'gold']);
  assert.equal(g.skin, 'ice');
  tapKey(g, 'skin'); assert.equal(g.skin, 'gold');
  tapKey(g, 'skin'); assert.equal(g.skin, 'stone');
  const plain = newGame(7);
  tapKey(plain, 'skin');
  assert.equal(plain.skin, 'stone', 'with only stone open, the key does nothing');
});

test('houses falling close together make a combo; the stars are judged at the end', () => {
  const g = newGame(7);
  g.foes = [];
  const houses = g.buildings.filter((b) => b.kind !== 'gate').slice(0, 3);
  const seen: number[] = [];
  for (const b of houses) {
    b.hp = 1;
    g.giant.x = b.x - 60; g.giant.face = 1;
    run(g, { punch: true }, 1); run(g, {}, 30); // a punch takes 0.4 s before the next
    for (const e of g.events) if (e.type === 'combo') seen.push(e.big ?? 0);
    seen.push(g.combo.n);
  }
  assert.equal(g.combo.best, 3, 'three houses in quick succession');
  // the stars: a win with most houses down, inside par, with little damage
  g.phase = 'won'; g.endT = 120; g.smashed = Math.ceil(g.houses * 0.75); g.townHurt = 10;
  assert.deepEqual(stars(g), { smash: true, speed: true, sneak: true, count: 3 });
  g.endT = 400; g.townHurt = 80;
  assert.equal(stars(g).count, 1);
  g.phase = 'lost';
  assert.equal(stars(g).count, 0, 'no stars without the win');
});

test('through the engine: a play as the lava giant replays exactly, powers and all, from its log', async () => {
  const { playHeadless, replayed } = await import('@nothingup/games/engine/harness');
  const rockGiant = (await import('@nothingup/games/rockgiant/cartridge')).default;
  // walk right, stomping and punching, grabbing whatever is to hand
  const brain = (_: unknown, i: number) => ({ hold: ['right'], press: i % 50 === 0 ? ['jump'] : i % 17 === 0 ? ['punch'] : i % 41 === 0 ? ['grab'] : [] });
  const run = playHeadless(rockGiant, { seed: 9, brain, seconds: 40, variant: 'lava|stone,lava' });
  const g = run.inst.peek!() as Game;
  assert.equal(g.skin, 'lava');
  assert.equal(run.log.variant, 'lava|stone,lava', 'the log keeps the giants');
  const again = replayed(rockGiant, JSON.parse(JSON.stringify(run.log))).inst.peek!() as Game;
  assert.equal(again.skin, 'lava');
  assert.equal(again.giant.x, g.giant.x);
  assert.equal(again.smashed, g.smashed);
  assert.equal(again.foes.length, g.foes.length);
});

// ---- the smarter Colossus (28 November) --------------------------------------------------------------------------
import { damageBoss } from '../../src/rockgiant/sim.ts';

const fight = (seed: number) => {
  const g = newGame(seed, true);
  run(g, {}, 3 / DT); // let it land and roar
  return g;
};

test('the Colossus: a hit while its clock face is open counts double', () => {
  const g = fight(5);
  const b = g.boss!;
  b.action = 'rest'; b.t = 0; b.dur = 9;
  const hp0 = b.hp;
  damageBoss(g, 10);
  assert.equal(hp0 - b.hp, 10, 'shut: a plain hit');
  b.open = 2;
  const hp1 = b.hp;
  damageBoss(g, 10);
  assert.equal(hp1 - b.hp, 20, 'open: double');
  assert.ok(g.events.some((e) => e.type === 'bullseye'));
});

test('the Colossus: its chest swings open after a swipe and after a leap lands', () => {
  const g = fight(6);
  const b = g.boss!;
  // a swipe, start to finish
  b.action = 'swipe'; b.t = 0; b.struck = false; g.giant.x = b.x - 400;
  let opened = false;
  for (let i = 0; i < 120 && !opened; i++) { step(g, NO_KEYS); opened = g.events.some((e) => e.type === 'chestOpen'); }
  assert.ok(opened && b.open > 0, 'open after the swipe');
  // a leap: it lands where the warning said
  b.open = 0; b.action = 'crouch'; b.t = 0; b.leapX = b.x - 300;
  const target = b.leapX;
  let landed = false;
  for (let i = 0; i < 200 && !landed; i++) { step(g, NO_KEYS); landed = g.events.some((e) => e.type === 'bossLand'); }
  assert.ok(landed);
  assert.ok(Math.abs(b.x - target) < 40, `landed at ${b.x.toFixed(0)}, the warning said ${target.toFixed(0)}`);
  assert.ok(b.open > 0, 'open after the landing');
});

test('the Colossus winds itself up at a quarter of its strength', () => {
  const g = fight(7);
  const b = g.boss!;
  b.action = 'rest'; b.t = 0; b.dur = 9;
  damageBoss(g, b.hp - b.max / 4 - 1); // one short of a quarter left
  assert.equal(b.frantic, false);
  damageBoss(g, 2);
  assert.equal(b.frantic, true);
  assert.ok(g.events.some((e) => e.type === 'frantic'));
});
