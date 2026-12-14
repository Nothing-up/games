/**
 * Rock Giant's set pieces, gem shop and challenge runs (28 November 2026, second pass). The toys along the street do
 * what they look like they do; the card between the stages sells one upgrade for the play's gems, chosen with keys
 * that are recorded, so a replay buys the same; and a challenge run rides in the variant and earns a badge.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import rockGiant, { fromVariant, judgeRun, openShop, shopStep, variantFor } from '../../src/rockgiant/cartridge.ts';
import { DT, GATE_X, GROUND, NO_KEYS, PULLS, SPEED_PAR, UPGRADES, gate, newGame, step, type Foe, type Game, type Keys } from '../../src/rockgiant/sim.ts';
import { addBadge, loadJar } from '../../src/rockgiant/skins.ts';
import { bothStages, knight } from './brains.ts';

const run = (g: Game, keys: Partial<Keys>, steps: number) => { for (let i = 0; i < steps; i++) step(g, { ...NO_KEYS, ...keys }); };
const tap = (g: Game, k: keyof Keys) => { run(g, { [k]: true }, 1); run(g, {}, 1); };
const piece = (g: Game, kind: string) => g.pieces.find((p) => p.kind === kind)!;
const soldier = (g: Game, x: number): Foe => {
  const f: Foe = { id: g.nextId++, kind: 'pike', x, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 9, face: -1, t: 0, dead: false, pokeT: 0, frozen: 0 };
  g.foes.push(f);
  return f;
};
const quiet = (g: Game) => { g.foes = []; g.spawnT = 999; return g; };

// ---- the town's set pieces -----------------------------------------------------------------------------------------
test('the town has its set pieces along the street, spaced out: windmill, bridge, square with fountain and bell, hay wagon', () => {
  const g = newGame(2);
  const xs = ['windmill', 'bridge', 'fountain'].map((k) => piece(g, k).x);
  const bell = g.buildings.find((b) => b.bell)!;
  const hay = g.things.find((t) => t.kind === 'hay')!;
  const all = [...xs, bell.x, hay.x].sort((a, b) => a - b);
  assert.equal(all.length, 5);
  // a new toy every 20-30 s of walking and smashing: no gap between the town's toys is more than ~900 px
  for (let i = 1; i < all.length; i++) assert.ok(all[i] - all[i - 1] < 1000, `gap ${all[i - 1]} -> ${all[i]}`);
  for (const p of g.pieces) for (const b of g.buildings) if (!b.bell && b.kind !== 'gate') assert.ok(b.x + b.w <= p.x - p.w / 2 || b.x >= p.x + p.w / 2, `a ${b.kind} stands on the ${p.kind}`);
  const castle = newGame(2, false, { level: 'castle' });
  assert.ok(piece(castle, 'catapult'), 'the castle has its catapult');
  assert.equal(castle.pieces.length, 1);
});

test('the windmill: punch its sails and they spin, and the spinning sails fling the soldiers by it', () => {
  const g = quiet(newGame(2));
  const mill = piece(g, 'windmill');
  const f = soldier(g, mill.x + 120);
  g.giant.x = mill.x - 120; g.giant.face = 1;
  tap(g, 'punch'); run(g, {}, 20);
  assert.ok(mill.spin >= 2, `spin ${mill.spin}`);
  run(g, {}, 10);
  assert.notEqual(f.state, 'march', 'flung');
  run(g, {}, 8 / DT);
  assert.ok(mill.spin < 1, 'the sails slow down again');
});

test('the stone bridge: smash it and the soldiers on it drop in the stream and swim off', () => {
  const g = quiet(newGame(2));
  const br = piece(g, 'bridge');
  const on = [soldier(g, br.x + 30), soldier(g, br.x + 70)];
  on.forEach((f) => { f.cool = 99; f.frozen = 99; }); // (standing guard: frozen to the spot)
  g.giant.x = br.x - br.w / 2 - 80; g.giant.face = 1;
  for (let i = 0; i < 5 && br.downT < 0; i++) { tap(g, 'punch'); run(g, {}, 30); }
  assert.ok(br.downT >= 0, 'the bridge is down');
  assert.ok(on.every((f) => f.dead || f.state === 'flee'), 'everyone on it is swimming home');
  assert.ok(on.some((f) => f.swim || f.dead));
  // a soldier who marches into the broken bridge's stream falls in too
  const late = soldier(g, br.x + br.w / 2 + 40); late.face = -1;
  for (let i = 0; i < 120 && late.state === 'march'; i++) step(g, NO_KEYS);
  assert.equal(late.state, 'flee');
});

test('the market fountain: smash it and gems come out of the wishing water', () => {
  const g = quiet(newGame(2));
  const ft = piece(g, 'fountain');
  g.buildings = g.buildings.filter((b) => b.kind === 'gate');
  g.giant.x = ft.x - 110; g.giant.face = 1;
  const gems = g.gems.length;
  for (let i = 0; i < 4 && ft.downT < 0; i++) { tap(g, 'punch'); run(g, {}, 30); }
  assert.ok(ft.downT >= 0);
  assert.ok(g.gems.length + g.gemsEaten >= gems + 3);
});

test('the bell tower topples across the square: the soldiers where it lands are knocked flying', () => {
  const g = quiet(newGame(2));
  const bell = g.buildings.find((b) => b.bell)!;
  bell.bell!.rung = true; // (rung already: this is about the fall)
  const under = soldier(g, bell.x + bell.w + 80);
  under.cool = 99;
  bell.hp = 1; g.giant.x = bell.x - 60; g.giant.face = 1;
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) { step(g, { ...NO_KEYS, punch: i === 0 }); seen.push(...g.events.map((e) => e.type)); }
  assert.ok(bell.downT >= 0);
  assert.ok(seen.includes('timber') && seen.includes('bellFall'));
  assert.notEqual(under.state, 'march');
});

test('the hay wagon: heavy to carry, and thrown at the gate it does more than anything else', () => {
  const g = quiet(newGame(2));
  g.buildings = g.buildings.filter((b) => b.kind === 'gate');
  const hay = g.things.find((t) => t.kind === 'hay')!;
  g.things = [hay];
  hay.x = GATE_X - 380; g.giant.x = hay.x - 30;
  tap(g, 'grab');
  assert.equal(g.giant.holding?.kind, 'hay');
  const x0 = g.giant.x; run(g, { right: true }, 30);
  assert.ok(g.giant.x - x0 < 230 * 0.5 * 0.75, 'slow with a wagon');
  const gt = gate(g), hp = gt.hp;
  tap(g, 'grab'); run(g, {}, 80);
  assert.ok(hp - gt.hp >= 9, `the hay did ${hp - gt.hp}`);
});

test('the castle: grab the catapult to turn it on the castle; three pulls on the chains bring the drawbridge down', () => {
  const g = quiet(newGame(2, false, { level: 'castle' }));
  const cat = piece(g, 'catapult');
  const smashed = g.smashed;
  g.giant.x = cat.x - 100;
  tap(g, 'grab');
  assert.equal(cat.face, 1, 'turned round');
  g.giant.x = 200; // out of the way: let it shoot at the castle for a while
  run(g, {}, 12 / DT);
  assert.ok(g.smashed > smashed || g.buildings.some((b) => b.x > cat.x && b.hp < b.max), 'its stones hit the castle');
  const gt = gate(g);
  g.giant.x = GATE_X - 40; g.giant.face = 1;
  for (let i = 0; i < PULLS; i++) { tap(g, 'grab'); run(g, {}, 10); }
  assert.ok(gt.downT >= 0, 'the drawbridge is down');
  assert.equal(g.pulls, PULLS);
});

// ---- the gem shop between the stages ----------------------------------------------------------------------------
test('the shop: arrows move, punch buys what the gems can pay for, and too dear says so', () => {
  const none = new Set<string>();
  const press = (k: string) => new Set([k]);
  const sh = openShop(7);
  assert.equal(UPGRADES[sh.pick].cost <= 7, true, 'it lights the first one he can buy');
  assert.equal(shopStep(sh, press('punch')), false, 'not in the first moment (a punch held from the fight)');
  for (let i = 0; i < 80; i++) shopStep(sh, none);
  const dear = UPGRADES.findIndex((u) => u.cost > 7);
  while (sh.pick !== dear) shopStep(sh, press('right'));
  assert.equal(shopStep(sh, press('punch')), false, 'too dear');
  assert.match(sh.said, /needs/);
  shopStep(sh, press('left'));
  assert.equal(shopStep(sh, press('grab')), true);
  assert.equal(sh.bought, UPGRADES[dear - 1].id);
  // with no gems he just goes on
  const poor = openShop(0);
  for (let i = 0; i < 80; i++) shopStep(poor, none);
  assert.equal(shopStep(poor, press('jump')), true);
  assert.equal(poor.bought, null);
});

test('upgrades change the castle: more strength, a longer sneak, a bigger stomp, a harder throw', () => {
  assert.equal(newGame(1, false, { level: 'castle', upgrade: 'strength' }).giant.max, 140);
  const hide = (up?: string) => { const g = quiet(newGame(1, false, { level: 'castle', upgrade: up })); tap(g, 'hide'); let n = 0; while (g.giant.invisible && n < 3000) { step(g, NO_KEYS); n++; } return n; };
  assert.ok(hide('sneak') > hide() * 1.6, 'Long Sneak');
  const stompAt = (up: string | undefined, d: number) => { const g = quiet(newGame(1, false, { level: 'castle', upgrade: up })); const f = soldier(g, g.giant.x + d); tap(g, 'jump'); run(g, {}, 70); return f.state !== 'march'; };
  assert.equal(stompAt(undefined, 230), false); assert.equal(stompAt('stomp', 230), true);
  const throwHit = (up?: string) => {
    const g = newGame(5, true, { level: 'town', upgrade: up }); run(g, {}, 3 / DT);
    const b = g.boss!; b.action = 'rest'; b.dur = 99; b.open = 0; b.x = g.giant.x + 400; const hp = b.hp;
    g.things.push({ id: 999, kind: 'rock', x: g.giant.x, y: GROUND - 26, vx: 0, vy: 0, r: 26, state: 'ground', harmful: false, angle: 0, spin: 0, dead: false });
    tap(g, 'grab'); tap(g, 'grab'); run(g, {}, 40); return hp - b.hp;
  };
  assert.ok(throwHit('throw') > throwHit(), 'Mighty Throw');
});

test('through the engine: the upgrade is bought on the card with recorded keys, carried into the castle, and replays the same', () => {
  let shopped = false;
  // on the card: step right once, then punch to buy
  const brain: Brain = (inst, i) => {
    const g = inst.peek!() as Game;
    if (g.level === 'town' && g.phase === 'won') { shopped = true; return i % 90 === 10 ? { press: ['right'] } : i % 90 === 50 ? { press: ['punch'] } : {}; }
    return bothStages(inst, i);
  };
  const played = playHeadless(rockGiant, { seed: 2, brain, seconds: 1000 });
  const g = played.inst.peek!() as Game;
  assert.ok(shopped);
  assert.equal(played.status.phase, 'won');
  assert.ok(g.upgrade, `bought nothing (gems this play: ${(played.inst.summary!() as Record<string, unknown>).gemsEaten})`);
  const again = replayed(rockGiant, JSON.parse(JSON.stringify(played.log)));
  assert.equal((again.inst.peek!() as Game).upgrade, g.upgrade);
  assert.equal(again.status.time, played.status.time);
});

// ---- challenge runs ------------------------------------------------------------------------------------------------
test('a challenge run rides in the variant; throws only means a punch breaks nothing', () => {
  const jar = loadJar(); jar.run = 'throws'; jar.upgrade = 'sneak';
  const v = variantFor(jar, 0);
  assert.equal(fromVariant(v, 'run'), 'throws');
  assert.equal(fromVariant(v, 'up'), 'sneak');
  assert.equal(fromVariant('stone|stone|assist=0', 'run'), undefined, 'an old variant is a normal game');
  const g = quiet(newGame(3, false, { run: 'throws' }));
  const house = g.buildings[0];
  g.giant.x = house.x - 60; g.giant.face = 1;
  for (let i = 0; i < 4; i++) { tap(g, 'punch'); run(g, {}, 30); }
  assert.equal(house.hp, house.max, 'no damage from fists');
  const k = soldier(g, g.giant.x + 80);
  tap(g, 'punch'); run(g, {}, 20);
  assert.notEqual(k.state, 'march', 'but soldiers still get knocked about');
});

test('throws only can be won: the Colossus with rocks alone, and the castle', () => {
  const colossus = playHeadless(rockGiant, { seed: 3, brain: bothStages, seconds: 400, checkpoint: true, variant: 'stone|stone|resume=colossus|run=throws', stopAtEnd: true });
  const g = colossus.inst.peek!() as Game;
  assert.ok(g.level === 'castle' || colossus.status.phase === 'won', `the Colossus was not beaten: ${JSON.stringify(colossus.inst.summary!())}`);
  const castle = playHeadless(rockGiant, { seed: 3, brain: knight, seconds: 900, checkpoint: true, variant: 'stone|stone|resume=castle|run=throws' });
  assert.equal(castle.status.phase, 'won');
});

test('a whole game won on a challenge earns its badge; a missed one says why', () => {
  const won = playHeadless(rockGiant, { seed: 4, brain: bothStages, seconds: 1000, variant: 'stone|stone|run=unseen' });
  assert.equal(won.status.phase, 'won');
  assert.ok(won.status.lines!.some((l) => /CHALLENGE DONE: Never seen/.test(l)), won.status.lines!.join(' / '));
  const first = newGame(1); first.phase = 'won'; first.endT = 200; first.alarms = 1;
  const last = newGame(1, false, { level: 'castle' }); last.phase = 'won'; last.endT = 100;
  assert.equal(judgeRun('unseen', first, last, true)!.done, false);
  assert.equal(judgeRun('speed', first, last, true)!.done, first.endT + last.endT <= SPEED_PAR);
  last.endT = SPEED_PAR; assert.equal(judgeRun('speed', first, last, true)!.done, false);
  assert.equal(judgeRun('throws', first, last, false)!.done, false, 'only a whole game counts');
  assert.equal(judgeRun('normal', first, last, true), null);
  const jar = loadJar();
  assert.equal(addBadge(jar, 'speed'), true);
  assert.equal(addBadge(jar, 'speed'), false, 'once');
  assert.deepEqual(jar.badges, ['speed']);
});
