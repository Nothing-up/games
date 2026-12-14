/**
 * Rock Giant needs his powers (28 November 2026, second pass). Walking right and punching used to win the town at full
 * strength and beat the Colossus in seconds, so grab, throw and invisible were never needed. Now a careless masher
 * must lose (and get knocked about in the town), while a skilled player who throws, sneaks and ground-pounds wins both
 * stages; and each new thing in the town does what its banner says.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playHeadless, replayed } from '../../src/engine/harness.ts';
import rockGiant from '../../src/rockgiant/cartridge.ts';
import {
  BELL_RANGE, BELL_TIME, BOSS_PLATES, DT, GATE_ALARM, GATE_HP, GATE_X, GROUND, NO_KEYS, SHIELD_TIRES, TOWN_PIECES,
  damageBoss, gate, newGame, step, type Foe, type Game, type Keys,
} from '../../src/rockgiant/sim.ts';
import { bothStages, masher } from './brains.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const run = (g: Game, keys: Partial<Keys>, steps: number) => { for (let i = 0; i < steps; i++) step(g, { ...NO_KEYS, ...keys }); };
const tap = (g: Game, k: keyof Keys) => { run(g, { [k]: true }, 1); run(g, {}, 1); };
const seen = (g: Game, keys: Partial<Keys>, steps: number) => { const out: string[] = []; for (let i = 0; i < steps; i++) { step(g, { ...NO_KEYS, ...keys }); out.push(...g.events.map((e) => e.type)); } return out; };
/** A quiet street: no soldiers, no houses, just the giant (and the gate at the end). */
function street(seed = 3): Game {
  const g = newGame(seed);
  g.foes = []; g.things = []; g.spawnT = 999;
  g.buildings = g.buildings.filter((b) => b.kind === 'gate');
  g.pieces = [];
  g.giant.x = 600; g.giant.face = 1;
  return g;
}
const pike = (g: Game, x: number, extra: Partial<Foe> = {}): Foe => {
  const f: Foe = { id: g.nextId++, kind: 'pike', x, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 9, face: -1, t: 0, dead: false, pokeT: 0, frozen: 0, ...extra };
  g.foes.push(f);
  return f;
};

// ---- the acceptance: the masher loses, the skilled player wins ---------------------------------------------------
for (const seed of SEEDS) {
  test(`the masher (right + punch + a hop) cannot beat the Colossus, and is knocked about in the town (seed ${seed})`, () => {
    // from the start: he still reaches the Colossus (a careless player is never stuck), but has taken a beating
    let townHurt = -1, reached = false;
    const watch: typeof masher = (inst, i) => {
      const g = inst.peek!() as Game;
      if (g.phase === 'boss' && g.level === 'town' && !reached) { reached = true; townHurt = g.townHurt; }
      return masher(inst, i);
    };
    const whole = playHeadless(rockGiant, { seed, brain: watch, seconds: 900 });
    assert.ok(reached, 'a careless player still gets through the town');
    assert.ok(townHurt >= 60, `the town only cost him ${townHurt} strength`);
    assert.equal(whole.status.phase, 'lost', 'the masher never gets past the Colossus');
    assert.equal((whole.inst.peek!() as Game).level, 'town');
    // and even starting the fight at full strength, he loses it
    const fight = playHeadless(rockGiant, { seed, brain: masher, seconds: 600, checkpoint: true, variant: 'stone|stone|resume=colossus' });
    const g = fight.inst.peek!() as Game;
    assert.equal(fight.status.phase, 'lost', `the Colossus fell to the masher with ${g.giant.hp} strength left`);
    assert.ok(g.boss!.hp > g.boss!.max * 0.25, `the masher got it down to ${g.boss!.hp}`);
    assert.equal(g.boss!.plates, BOSS_PLATES, 'punches never knock its armour off');
  });

  test(`a skilled player (throws, sneaks, ground-pounds) wins both stages, and the play replays the same (seed ${seed})`, () => {
    let townAlarms = -1;
    const watch: typeof bothStages = (inst, i) => { const g = inst.peek!() as Game; if (g.level === 'town' && g.phase === 'won') townAlarms = g.alarms; return bothStages(inst, i); };
    const played = playHeadless(rockGiant, { seed, brain: watch, seconds: 1000 });
    assert.equal(played.status.phase, 'won', `ended ${played.status.phase} after ${played.seconds.toFixed(0)} s: ${JSON.stringify(played.inst.summary!())}`);
    assert.equal(townAlarms, 0, 'it sneaked past the bell');
    const again = replayed(rockGiant, JSON.parse(JSON.stringify(played.log)));
    assert.equal(again.status.phase, 'won');
    assert.equal((again.inst.peek!() as Game).giant.hp, (played.inst.peek!() as Game).giant.hp);
  });
}

// ---- the shield wall -------------------------------------------------------------------------------------------
test('the shield wall: a punch from the front clangs off and it blocks a giant it can see; invisible he slips through', () => {
  const g = street();
  const f = pike(g, 800, { shield: true, turnT: 0 });
  const ev = seen(g, { right: true }, 90);
  assert.ok(g.giant.x < f.x - 40, `the wall stopped him at ${g.giant.x.toFixed(0)} (wall at ${f.x.toFixed(0)})`);
  g.giant.face = 1;
  const hits = seen(g, { punch: true }, 1).concat(seen(g, {}, 30));
  assert.ok(hits.includes('shieldClang'), 'clang');
  assert.equal(f.state, 'march', 'a punch from the front does not knock him over');
  assert.ok(!ev.includes('knock'));
  // invisible, the wall cannot see him to brace: he walks through
  tap(g, 'hide');
  assert.ok(g.giant.invisible);
  run(g, { right: true }, 60);
  assert.ok(g.giant.x > f.x + 20, 'through the wall');
});

test('the shield wall scatters from a thrown thing, a ground-pound, or a punch from behind', () => {
  // a thrown rock
  const a = street(); const fa = [pike(a, 900, { shield: true }), pike(a, 934, { shield: true })];
  a.things.push({ id: 999, kind: 'rock', x: a.giant.x + 30, y: GROUND - 30, vx: 0, vy: 0, r: 26, state: 'ground', harmful: false, angle: 0, spin: 0, dead: false });
  tap(a, 'grab'); tap(a, 'grab');
  run(a, {}, 40);
  assert.ok(fa.every((f) => f.state !== 'march'), 'a throw scatters the wall');
  // a ground-pound beside it
  const b = street(); const fb = pike(b, 820, { shield: true });
  b.giant.x = 700; tap(b, 'jump'); run(b, {}, 12); tap(b, 'punch'); run(b, {}, 40);
  assert.notEqual(fb.state, 'march', 'a ground-pound scatters it');
  // from behind: he is slow to turn round
  const c = street(); const fc = pike(c, 700, { shield: true, face: -1 });
  c.giant.x = 800; c.giant.face = -1;
  tap(c, 'punch'); run(c, {}, 20);
  assert.notEqual(fc.state, 'march', 'a punch from behind knocks him over');
});

test('nobody is stuck for ever: after enough punches the shield wall\'s arms tire and it breaks up', () => {
  const g = street(); const f = pike(g, 760, { shield: true }); f.cool = 999;
  g.giant.x = 690;
  for (let i = 0; i < SHIELD_TIRES + 2 && f.state === 'march'; i++) { tap(g, 'punch'); run(g, {}, 40); g.giant.x = f.x - 70; }
  assert.notEqual(f.state, 'march');
});

// ---- the lookouts --------------------------------------------------------------------------------------------------
test('a lookout up a church tower: a punch cannot reach him, a thrown thing brings him down, so does toppling his tower', () => {
  const g = newGame(3); g.spawnT = 999;
  const look = g.foes.find((f) => f.perch !== undefined && g.buildings.find((b) => b.id === f.perch)?.kind === 'tower')!;
  const tower = g.buildings.find((b) => b.id === look.perch)!;
  g.foes = [look];
  g.giant.x = tower.x - 60; g.giant.face = 1;
  run(g, { punch: true }, 1); run(g, {}, 30);
  assert.equal(look.state, 'march', 'out of reach of a fist');
  assert.equal(look.perch, tower.id);
  // a rock thrown at his tower shakes him off
  g.giant.x = tower.x - 300;
  g.things.push({ id: 999, kind: 'rock', x: g.giant.x, y: GROUND - 30, vx: 0, vy: 0, r: 26, state: 'ground', harmful: false, angle: 0, spin: 0, dead: false });
  tap(g, 'grab'); tap(g, 'grab'); run(g, {}, 60);
  assert.notEqual(look.state, 'march', 'knocked off by the throw');
  assert.equal(look.perch, undefined);
  // and a lookout on a tower that falls comes down with it, and runs home
  const h = newGame(3); h.spawnT = 999;
  const look2 = h.foes.find((f) => f.perch !== undefined && h.buildings.find((b) => b.id === f.perch)?.kind === 'tower')!;
  const t2 = h.buildings.find((b) => b.id === look2.perch)!;
  h.foes = [look2]; t2.hp = 1; h.giant.x = t2.x - 60; h.giant.face = 1;
  run(h, { punch: true }, 1); run(h, {}, 120);
  assert.ok(t2.downT >= 0);
  assert.equal(look2.state, 'flee', 'down safe and running home');
});

test('a lookout on a low roof can be grabbed off it', () => {
  const g = newGame(3); g.spawnT = 999;
  const look = g.foes.find((f) => f.perch !== undefined && g.buildings.find((b) => b.id === f.perch)?.kind === 'tall')!;
  g.foes = [look]; g.things = [];
  g.giant.x = look.x - 60;
  tap(g, 'grab');
  assert.equal(g.giant.holding?.kind, 'soldier');
});

// ---- the alarm bell and the gate ---------------------------------------------------------------------------------
test('the alarm bell: seen near it, it rings (more soldiers, a stronger gate); invisible, it stays quiet', () => {
  const near = (g: Game) => { g.foes = []; g.spawnT = 999; g.giant.x = TOWN_PIECES.bell - BELL_RANGE + 60; };
  const loud = newGame(4); near(loud);
  const before = loud.foes.length;
  run(loud, {}, Math.ceil(BELL_TIME / DT) + 5);
  assert.equal(loud.alarms, 1, 'rang');
  assert.ok(loud.foes.length > before, 'more soldiers came');
  assert.equal(gate(loud).max, GATE_HP + GATE_ALARM, 'and the gate is barred harder');
  const quiet = newGame(4); near(quiet); quiet.giant.x -= 400;
  tap(quiet, 'hide');
  for (let i = 0; i < 600 && quiet.giant.x < TOWN_PIECES.bell + 40; i++) step(quiet, { ...NO_KEYS, right: true });
  assert.ok(quiet.giant.x > TOWN_PIECES.bell, 'walked past it');
  assert.equal(quiet.alarms, 0, 'invisible: the bell never rang');
});

test('the town gate is iron-bound: a thrown cart does far more than a punch', () => {
  const punchHit = (() => { const g = street(); const gt = gate(g); g.giant.x = GATE_X - 60; const hp = gt.hp; tap(g, 'punch'); run(g, {}, 30); return hp - gt.hp; })();
  const cartHit = (() => {
    const g = street(); const gt = gate(g); g.giant.x = GATE_X - 400;
    g.things.push({ id: 999, kind: 'cart', x: g.giant.x, y: GROUND - 28, vx: 0, vy: 0, r: 28, state: 'ground', harmful: false, angle: 0, spin: 0, dead: false });
    const hp = gt.hp; tap(g, 'grab'); tap(g, 'grab'); run(g, {}, 60); return hp - gt.hp;
  })();
  assert.ok(punchHit > 0 && cartHit >= punchHit * 8, `punch ${punchHit}, cart ${cartHit}`);
});

// ---- the Colossus's armour -----------------------------------------------------------------------------------------
test('the Colossus: punches clang off its armour; thrown things knock the plates off, and then punches hurt', () => {
  const g = newGame(5, true);
  run(g, {}, 3 / DT);
  const b = g.boss!;
  b.action = 'rest'; b.t = 0; b.dur = 99; b.open = 0;
  const hp0 = b.hp;
  damageBoss(g, 5, 'punch');
  assert.equal(b.hp, hp0, 'a punch on the armour does nothing');
  assert.ok(g.events.some((e) => e.type === 'armour'));
  // a punch while the clock is open still counts (plainly)
  b.open = 1; damageBoss(g, 5, 'punch'); b.open = 0;
  assert.equal(b.hp, hp0 - 5);
  for (let i = 0; i < BOSS_PLATES; i++) damageBoss(g, 1, 'thrown');
  assert.equal(b.plates, 0, 'six throws, six plates off');
  const hp1 = b.hp;
  damageBoss(g, 5, 'punch');
  assert.equal(b.hp, hp1 - 5, 'no armour: punches hurt');
  b.open = 1; const hp2 = b.hp; damageBoss(g, 5, 'punch');
  assert.equal(b.hp, hp2 - 10, 'and count double when the clock is open');
});
