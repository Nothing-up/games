/**
 * The Harbour's second round (28 November 2026): Inky's super roar, swish to throw, golden sailors, Rumble's charged
 * punch and ground-pound, team-ups, the starfish and the certificate. The rules are tested straight on the sim (a
 * ship, a barrel or a cannonball put where it is needed), and a whole play with swishes in it must win and replay
 * exactly through the engine.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { CERT_H, CERT_W } from '../../src/engine/certificate.ts';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import { makeRng } from '../../src/engine/rng.ts';
import harbour from '../../src/harbour/cartridge.ts';
import { CERT_NAMES, CERT_TITLE } from '../../src/harbour/certificate.ts';
import { VOICE_IDS, lineText } from '../../src/harbour/lines.ts';
import {
  CELEBRATE, DOCK_EDGE, GROUND, HOLD_MAX, INKY, NO_KEYS, ROAR_FULL, SEA_Y, SUPER_FLING, TEAM_GAP, W,
  afloat, autoKeys, newHarbour, shipBox, starfishFor, stepHarbour,
  type Drag, type Harbour, type Keys, type Ship, type ShipKind, type Tap, type Thing,
} from '../../src/harbour/sim.ts';

const rng = makeRng(1);
function fresh(): Harbour { const g = newHarbour(makeRng(1)); g.banner = null; return g; }
function ship(g: Harbour, kind: ShipKind, x: number, o: Partial<Ship> = {}): Ship {
  const hp = kind === 'flagship' ? 300 : kind === 'gunboat' ? 3 : 1;
  const s: Ship = { id: g.nextId++, kind, x, stopX: x, hp, max: hp, cool: 99, launchT: 99, state: 'stop', sinkT: 0, landed: true, t: 0, hitT: 0, golden: false, giantAt: -99, inkyAt: -99, teamAt: -99, ...o };
  g.ships.push(s);
  return s;
}
function float(g: Harbour, x: number, o: Partial<Thing> = {}): Thing {
  const t: Thing = { id: g.nextId++, kind: 'barrel', x, y: SEA_Y - 4, vx: 0, vy: 0, r: 20, state: 'float', harmful: false, angle: 0, spin: 0, dead: false, by: null, passed: false, big: false, floatT: 0, ...o };
  g.things.push(t);
  return t;
}
const mid = (s: Ship): Tap => { const b = shipBox(s); return { x: s.x, y: (b.y0 + b.y1) / 2 }; };
/** Step the sim n times; returns every event type seen. */
function run(g: Harbour, n: number, o: { keys?: Keys; taps?: Tap[]; drag?: Drag } = {}): string[] {
  const seen: string[] = [];
  for (let i = 0; i < n; i++) {
    stepHarbour(g, rng, o.keys ?? NO_KEYS, i === 0 ? o.taps ?? [] : [], i === 0 ? o.drag : o.drag && { point: o.drag.point, flings: [] });
    seen.push(...g.events.map((e) => e.type));
  }
  return seen;
}

// ---- the super roar --------------------------------------------------------------------------------------------
test('the super roar: full, a tap on Inky swats every cannonball in flight, sinks the little ships and rocks the flagship', () => {
  const g = fresh();
  const gun = ship(g, 'gunboat', 900), row = ship(g, 'rowboat', DOCK_EDGE + 70), flag = ship(g, 'flagship', 1000);
  for (const [x, y] of [[300, 200], [450, 260], [600, 330]]) g.shots.push({ id: g.nextId++, kind: 'ball', x, y, vx: -300, vy: 120, dmg: 9, swatted: false, dead: false });
  g.shots.push({ id: g.nextId++, kind: 'bullet', x: 300, y: GROUND - 46, vx: 600, vy: 0, dmg: 3, swatted: false, dead: false });
  g.roar = ROAR_FULL; g.roarFullAt = 0;
  const seen = run(g, 1, { taps: [{ x: INKY.x, y: INKY.y - 60 }] });
  assert.ok(seen.includes('superRoar'));
  assert.equal(g.stats.superRoars, 1);
  assert.equal(g.roar, 0, 'the roar is spent');
  assert.equal(g.shots.filter((s) => s.kind === 'ball' && !s.swatted).length, 0, 'no cannonball still heading for the giant');
  assert.equal(g.shots.filter((s) => s.kind === 'bullet').length, 0, 'the musket ball is gone too');
  assert.ok(!afloat(gun) && !afloat(row), 'the little ships in sight go down');
  assert.ok(afloat(flag) && flag.hp < flag.max, 'the flagship reels but stays up');
});

test('the roar fills from swats, and is only used by a tap on Inky himself', () => {
  const g = fresh();
  const gun = ship(g, 'gunboat', 900);
  g.shots.push({ id: g.nextId++, kind: 'ball', x: 500, y: 300, vx: -300, vy: 100, dmg: 9, swatted: false, dead: false });
  run(g, 1, { taps: [{ x: 500, y: 300 }] });
  assert.equal(g.stats.swatted, 1);
  assert.equal(g.roar, 1, 'a swat is one bubble');
  // not full: a tap on Inky is only a wiggle, as before
  run(g, 1, { taps: [{ x: INKY.x, y: INKY.y - 60 }] });
  assert.equal(g.stats.superRoars, 0);
  // full: a tap on a ship still slaps the ship, and keeps the roar
  g.roar = ROAR_FULL;
  run(g, 1, { taps: [mid(gun)] });
  assert.equal(g.stats.superRoars, 0);
  assert.equal(g.roar, ROAR_FULL);
  assert.equal(gun.hp, 2, 'the slap landed');
});

// ---- swish to throw --------------------------------------------------------------------------------------------
test('a swish throws: a tap catches the floating barrel, a swish throws it at the ship it points to', () => {
  const g = fresh();
  const near = ship(g, 'gunboat', 820), far = ship(g, 'gunboat', 1040);
  const b = float(g, 760);
  // the finger goes down on the barrel and stays down: Inky holds it up and waits
  run(g, 1, { taps: [{ x: b.x, y: b.y }], drag: { point: { x: b.x, y: b.y }, flings: [] } });
  assert.equal(b.state, 'inky');
  assert.ok(g.hold);
  run(g, 30, { drag: { point: { x: b.x, y: b.y }, flings: [] } });
  assert.equal(b.state, 'inky', 'still held while the finger is down');
  // a swish to the right, past the near ship: thrown at the far one
  const swish = { x: b.x + 180, y: b.y - 80, dx: 180, dy: -80 };
  run(g, 1, { drag: { point: null, flings: [swish] } });
  assert.equal(b.state, 'flying');
  assert.equal(b.by, 'inky');
  assert.equal(g.stats.flings, 1);
  assert.equal(g.stats.superThrows, 0, 'a short swish is a plain throw');
  run(g, 120);
  assert.equal(far.hp, 2, 'it hit the ship the swish pointed to');
  assert.equal(near.hp, 3);
  assert.equal(g.stats.inkyThrowHits, 1);
});

test('a long swish is a super throw, a plain tap still throws at the nearest ship, a swish back passes to Rumble', () => {
  let g = fresh();
  let s = ship(g, 'gunboat', 900);
  let b = float(g, 760);
  run(g, 1, { taps: [{ x: b.x, y: b.y }], drag: { point: { x: b.x, y: b.y }, flings: [] } });
  run(g, 1, { drag: { point: null, flings: [{ x: b.x + 300, y: b.y - 40, dx: 300, dy: -40 }] } });
  assert.ok(300 >= SUPER_FLING);
  assert.equal(g.stats.superThrows, 1);
  assert.ok(b.big);
  run(g, 120);
  assert.equal(s.hp, 1, 'a super throw hits a little ship twice');

  // a plain tap (no drag): held up a moment, then thrown at the nearest ship
  g = fresh(); s = ship(g, 'gunboat', 900); b = float(g, 760);
  run(g, 1, { taps: [{ x: b.x, y: b.y }] });
  assert.equal(b.state, 'inky');
  run(g, 150);
  assert.equal(g.stats.flings, 0);
  assert.equal(g.stats.inkyThrowHits, 1);
  assert.equal(s.hp, 2);

  // a swish to the left, at the dock: the barrel lands on the boards for the giant
  g = fresh(); ship(g, 'gunboat', 900); b = float(g, 760);
  run(g, 1, { taps: [{ x: b.x, y: b.y }], drag: { point: { x: b.x, y: b.y }, flings: [] } });
  const seen = run(g, 1, { drag: { point: null, flings: [{ x: b.x - 300, y: b.y - 60, dx: -300, dy: -60 }] } });
  assert.ok(seen.includes('passBack'));
  run(g, 150);
  assert.equal(b.state, 'ground');
  assert.ok(b.x < DOCK_EDGE);

  // held too long with the finger down: Inky throws it anyway
  g = fresh(); s = ship(g, 'gunboat', 900); b = float(g, 760);
  run(g, Math.ceil(HOLD_MAX * 60) + 2, { taps: [{ x: b.x, y: b.y }], drag: { point: { x: b.x, y: b.y }, flings: [] } });
  assert.equal(b.state, 'flying');
});

test('a swish straight after a swat aims that cannonball', () => {
  const g = fresh();
  ship(g, 'gunboat', 820); const far = ship(g, 'gunboat', 1060);
  g.shots.push({ id: g.nextId++, kind: 'ball', x: 600, y: 320, vx: -300, vy: 60, dmg: 9, swatted: false, dead: false });
  run(g, 1, { taps: [{ x: 600, y: 320 }], drag: { point: { x: 600, y: 320 }, flings: [] } });
  assert.equal(g.stats.swatted, 1);
  const seen = run(g, 1, { drag: { point: null, flings: [{ x: 800, y: 280, dx: 200, dy: -40 }] } });
  assert.ok(seen.includes('aimSwat'));
  run(g, 120);
  assert.equal(far.hp, 2, 'the aimed ball hit the far ship');
});

test('a giant throw that misses floats; a crate thrown into the sea is not lost', () => {
  const g = fresh();
  const t: Thing = { id: g.nextId++, kind: 'crate', x: 900, y: SEA_Y - 30, vx: 0, vy: 200, r: 24, state: 'flying', harmful: true, angle: 0, spin: 0, dead: false, by: 'giant', passed: false, big: false, floatT: 0 };
  g.things.push(t);
  run(g, 10);
  assert.equal(t.state, 'float');
  assert.ok(t.passed, 'if Inky throws it now, it is a pass');
});

// ---- team-ups --------------------------------------------------------------------------------------------------
test('a team-up is counted: the giant hits a ship and Inky slaps it within TEAM_GAP, and the little ship sinks at once', () => {
  const g = fresh();
  const s = ship(g, 'gunboat', 900);
  g.things.push({ id: g.nextId++, kind: 'crate', x: 900, y: SEA_Y - 40, vx: -10, vy: 0, r: 24, state: 'flying', harmful: true, angle: 0, spin: 0, dead: false, by: 'giant', passed: false, big: false, floatT: 0 });
  run(g, 1);
  assert.equal(s.hp, 2);
  assert.equal(g.stats.teamUps, 0);
  const seen = run(g, 20, { taps: [mid(s)] });
  assert.ok(seen.includes('teamUp'));
  assert.equal(g.stats.teamUps, 1);
  assert.ok(!afloat(s), 'a team-up sinks a little ship at once');
  assert.equal(starfishFor(g), 1 + 0 + 0, 'one team-up is not yet the teamwork starfish');
});

test('no team-up when the hits are far apart; a pass (the giant’s miss, thrown by Inky) is a team-up on its own', () => {
  let g = fresh();
  let s = ship(g, 'gunboat', 900);
  g.things.push({ id: g.nextId++, kind: 'crate', x: 900, y: SEA_Y - 40, vx: -10, vy: 0, r: 24, state: 'flying', harmful: true, angle: 0, spin: 0, dead: false, by: 'giant', passed: false, big: false, floatT: 0 });
  run(g, 1);
  g.things = g.things.filter((t) => t.kind !== 'crate' || t.x < DOCK_EDGE); // the crate that bounced off, so the tap slaps
  run(g, Math.ceil((TEAM_GAP + 0.5) * 60));
  g.things = g.things.filter((t) => t.state !== 'float');
  run(g, 1, { taps: [mid(s)] });
  assert.equal(g.stats.teamUps, 0);
  assert.equal(s.hp, 1);

  g = fresh(); s = ship(g, 'gunboat', 900);
  const b = float(g, 760, { passed: true });
  run(g, 150, { taps: [{ x: b.x, y: b.y }] });
  assert.equal(g.stats.teamUps, 1);
  assert.equal(g.stats.passes, 1);
  assert.ok(!afloat(s));
});

// ---- golden sailors --------------------------------------------------------------------------------------------
test('a golden sailor: a tap on his ship knocks him into the sea, he swims home, and his gold gem goes to Rumble', () => {
  const g = fresh();
  const s = ship(g, 'gunboat', 900, { golden: true });
  const seen = run(g, 1, { taps: [mid(s)] });
  assert.ok(seen.includes('golden'));
  assert.equal(g.stats.golden, 1);
  assert.equal(s.golden, false);
  assert.ok(g.foes.some((f) => f.golden && f.state === 'swim'), 'he swims');
  assert.ok(g.gems.some((m) => m.gold), 'his gem is on its way to the dock');
  assert.equal(g.roar, 2);
  // the gem lands on the dock and the giant picks it up for 12
  g.giant.hp = 50;
  g.giant.x = DOCK_EDGE - 200;
  for (let i = 0; i < 240 && g.gems.some((m) => m.gold); i++) { const m = g.gems.find((x) => x.gold)!; g.giant.x = Math.max(60, Math.min(DOCK_EDGE - 40, m.x)); run(g, 1); }
  assert.ok(g.giant.hp >= 62, `healed to ${g.giant.hp}`);
});

// ---- Rumble's charged punch and ground-pound -------------------------------------------------------------------
test('the charged punch: hold punch, let go, and a crate is punted off the dock to the ships', () => {
  const g = fresh();
  const s = ship(g, 'rowboat', DOCK_EDGE + 220);
  g.giant.x = 540; g.giant.face = 1;
  const crate = g.things.find((t) => t.kind === 'crate' && t.x === 590)!;
  const held = { ...NO_KEYS, punch: true };
  let seen: string[] = [];
  for (let i = 0; i < 45; i++) { g.lastKey = g.t; stepHarbour(g, rng, held, []); seen.push(...g.events.map((e) => e.type)); }
  assert.ok(seen.includes('charged'), 'it says when it is ready');
  seen = run(g, 30);
  assert.equal(g.stats.charged, 1);
  assert.ok(seen.includes('bigPunch'));
  assert.ok(crate.big && crate.aimAt === s.id, 'the crate went flying as a super punch, aimed at the ship');
  run(g, 90);
  assert.ok(!afloat(s), 'and sank the rowboat by the quay');
});

test('a quick tap of punch is still a plain punch (no charge)', () => {
  const g = fresh();
  run(g, 1, { keys: { ...NO_KEYS, punch: true } });
  run(g, 40);
  assert.equal(g.stats.charged, 0);
});

test('the ground-pound: punch in the air dives down, cracks what is near and knocks the soldiers away', () => {
  const g = fresh();
  g.giant.x = 385;
  g.foes.push({ id: g.nextId++, kind: 'pike', x: 470, y: GROUND, vx: 0, vy: 0, state: 'march', cool: 9, face: -1, t: 0, pokeT: 0, dead: false });
  const ware = g.buildings.find((b) => b.kind === 'warehouse')!;
  const before = ware.hp;
  run(g, 1, { keys: { ...NO_KEYS, jump: true } });
  run(g, 12);
  const seen = run(g, 40, { keys: { ...NO_KEYS, punch: true } });
  assert.ok(seen.includes('dive') && seen.includes('pound'));
  assert.equal(g.stats.pounds, 1);
  assert.ok(ware.hp < before, 'the warehouse cracked');
  assert.ok(g.foes.every((f) => f.state !== 'march'), 'the soldier went flying (and runs home)');
});

// ---- a whole play with swishes: wins, and replays exactly ------------------------------------------------------
/** The big brother: the game's own autopilot, played through the keys. */
const bigBrother: Brain = (inst) => {
  const g = inst.peek!() as Harbour;
  const k = autoKeys(g);
  return { hold: (['left', 'right'] as const).filter((a) => k[a]), press: (['jump', 'punch', 'grab'] as const).filter((a) => k[a]) };
};
/** The little brother with a finger: swishes barrels at ships, taps cannonballs and ships, taps Inky when he glows. */
function swisher(): Brain {
  let drag: { from: Tap; to: Tap; at: number } | null = null;
  return (inst, i) => {
    const g = inst.peek!() as Harbour;
    if (drag) {
      if (i - drag.at === 5) return { move: { x: (drag.from.x + drag.to.x) / 2, y: (drag.from.y + drag.to.y) / 2 } };
      if (i - drag.at >= 9) { const up = drag.to; drag = null; return { up }; }
      return {};
    }
    if (i % 20 !== 0) return {};
    if (g.roar >= ROAR_FULL) return { taps: [{ x: INKY.x, y: INKY.y - 60 }] };
    const ball = g.shots.find((s) => !s.swatted && s.kind === 'ball' && s.vy > 0);
    if (ball) return { taps: [{ x: ball.x, y: ball.y }] };
    const fl = g.things.find((t) => t.state === 'float');
    const sh = g.ships.find((s) => afloat(s) && s.x < W - 40);
    if (fl && sh && !g.hold) {
      const from = { x: fl.x, y: fl.y }, long = i % 40 === 0;
      drag = { from, to: { x: fl.x + (long ? 320 : 160), y: fl.y - 60 }, at: i };
      return { down: from };
    }
    if (sh) return { taps: [mid(sh)] };
    return {};
  };
}

for (const seed of [11, 12]) {
  test(`a play with swishes in it saves the harbour and replays exactly (seed ${seed})`, () => {
    const little = swisher();
    const brain: Brain = (inst, i) => { const a = bigBrother(inst, i) || {}, b = little(inst, i) || {}; return { ...a, ...b, hold: a.hold, press: a.press }; };
    const played = playHeadless(harbour, { seed, brain, seconds: 400 });
    const g = played.inst.peek!() as Harbour;
    assert.equal(played.status.phase, 'won', JSON.stringify(played.inst.summary!()));
    assert.ok(g.stats.flings > 0, 'there were swishes');
    assert.ok(played.log.ev.some(([, e]) => e.startsWith('f:')) && played.log.ev.some(([, e]) => e.startsWith('p:')), 'the drags are in the log');
    const again = replayed(harbour, JSON.parse(JSON.stringify(played.log)));
    const h = again.inst.peek!() as Harbour;
    assert.equal(again.status.phase, 'won');
    assert.equal(h.t, g.t);
    assert.equal(h.giant.hp, g.giant.hp);
    assert.deepEqual(h.stats, g.stats);
    assert.deepEqual(again.inst.summary!(), played.inst.summary!());
  });
}

// ---- the end: starfish, the end card, the certificate ----------------------------------------------------------
/** A canvas that draws nothing but notes every word written on it. */
function stubCtx(texts: string[]): CanvasRenderingContext2D {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get: (_o, k) => k === 'fillText' ? (t: string) => { texts.push(t); } : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : () => {},
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
}

test('a win: the starfish pop in first, then the end card counts the team-ups and the starfish, and a certificate prints', () => {
  const both: Brain = (inst, i) => { const a = bigBrother(inst, i) || {}; const b = swisher()(inst, i) || {}; return { ...a, taps: b.taps }; };
  const short = playHeadless(harbour, { seed: 3, brain: both, seconds: 20, stopAtEnd: false });
  assert.equal(short.inst.certificate!(), null, 'no certificate before the win');
  const played = playHeadless(harbour, { seed: 3, brain: both, seconds: 400 });
  const g = played.inst.peek!() as Harbour;
  assert.equal(played.status.phase, 'won');
  assert.ok(g.celebT >= CELEBRATE, 'the end card waited for the starfish');
  assert.ok(g.starfish >= 1 && g.starfish <= 3);
  assert.equal(g.starfish, starfishFor(g));
  const lines = played.status.lines!.join(' | ');
  assert.match(lines, /Rumble/);
  assert.match(lines, /starfish/);
  if (g.stats.teamUps) assert.match(lines, new RegExp(`Team-ups: ${g.stats.teamUps}`));
  const cert = played.inst.certificate!();
  assert.ok(cert);
  assert.match(cert.label, /certificate/i);
  const texts: string[] = [];
  cert.draw(stubCtx(texts), CERT_W, CERT_H);
  assert.ok(texts.includes(CERT_TITLE));
  assert.ok(texts.includes(CERT_NAMES));
  assert.equal(CERT_TITLE, 'The Harbour is saved!');
  assert.equal(CERT_NAMES, 'Rumble the Rock Giant and Inky the Kraken');
  assert.equal(played.inst.summary!().starfish, g.starfish);
});

test('never a starfish for failure: a lost play has none, and no certificate', () => {
  // standing still at the flagship with a key held (so the giant does not play himself)
  const played = playHeadless(harbour, { seed: 6, checkpoint: true, brain: () => ({ hold: ['left'] }), seconds: 300 });
  const g = played.inst.peek!() as Harbour;
  assert.equal(played.status.phase, 'lost');
  assert.equal(g.starfish, 0);
  assert.equal(played.inst.summary!().starfish, 0);
  assert.equal(played.inst.certificate!(), null);
  assert.doesNotMatch((played.status.lines || []).join(' '), /starfish/);
});

// ---- voices ----------------------------------------------------------------------------------------------------
test('every Harbour line is recorded, and the new moments have lines', () => {
  for (const id of ['teamUp', 'teamUpFirst', 'superRoar', 'roarReady', 'golden', 'floatHint', 'superThrow', 'passBack', 'superPunch', 'pound', 'starfish'] as const) assert.ok(lineText(id), id);
  assert.match(lineText('intro'), /Rumble/);
  for (const id of VOICE_IDS) assert.ok(existsSync(new URL(`../../../site/public/games/harbour/voice/${id}.mp3`, import.meta.url)), `${id}: ${lineText(id)}`);
});
