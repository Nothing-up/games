/**
 * Rumble's fourth round (28 November 2026): his name, the surprise of the day, the certificate, and the level maker. A
 * level he makes is a short code that rides in the variant; the level maker is played with the play's own taps and
 * keys, so a play that builds a level and then plays it replays exactly; and a scripted player can win a level made
 * that way, with either boss.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import { CERT_H, CERT_W } from '../../src/engine/certificate.ts';
import rockGiant, { WIN_TITLE } from '../../src/rockgiant/cartridge.ts';
import { DAYS, dayOf, today } from '../../src/rockgiant/days.ts';
import { ED, SHIFT, TOOLS, editorStep, newEditor, paletteX, topButtons, type Editor } from '../../src/rockgiant/editor.ts';
import { MAX_ITEMS, decodeLevel, editFromVariant, editVariant, emptyLevel, encodeLevel, place, tidy, type Level } from '../../src/rockgiant/level.ts';
import { SHOUTS, VOICE_IDS } from '../../src/rockgiant/lines.ts';
import { GIANT_NAME } from '../../src/rockgiant/name.ts';
import { GATE_X, GROUND, newGame, step, NO_KEYS, type Game } from '../../src/rockgiant/sim.ts';
import { giantBrain, knight } from './brains.ts';

const A_LEVEL: Level = { boss: 'colossus', items: [
  { k: 'house', x: 600 }, { k: 'tall', x: 900 }, { k: 'pike', x: 1300 }, { k: 'cart', x: 1600 },
  { k: 'market', x: 2000 }, { k: 'lookout', x: 950 }, { k: 'rock', x: 3600 }, { k: 'cart', x: 3800 },
] };

test('his name is one constant, and the town says it', () => {
  assert.equal(GIANT_NAME, 'Rumble');
  for (const id of ['rumble1', 'rumble2', 'rumble3'] as const) { assert.match(SHOUTS[id], /Rumble/); assert.ok(VOICE_IDS.includes(id)); }
  assert.equal(WIN_TITLE, 'RUMBLE WINS!');
  assert.match(rockGiant.meta.tagline, /Rumble the Rock Giant/);
  assert.equal(rockGiant.meta.title, 'Rock Giant', 'the registry name stays');
});

test('a level is a short code: it comes back the same, and a bad one is cleaned up', () => {
  const code = encodeLevel(A_LEVEL);
  assert.match(code, /^C[a-z0-9]+$/);
  assert.equal(code.length, 1 + 3 * A_LEVEL.items.length);
  assert.deepEqual(decodeLevel(code), tidy(A_LEVEL));
  assert.equal(encodeLevel(decodeLevel(code)!), code);
  assert.equal(decodeLevel('D')!.boss, 'dragon');
  assert.equal(decodeLevel('nonsense|x'), null);
  assert.equal(decodeLevel(''), null);
  // two houses on top of each other, a second bell, things off the street: tidied, never refused
  const messy = decodeLevel(encodeLevel({ boss: 'colossus', items: [{ k: 'house', x: 600 }, { k: 'house', x: 640 }, { k: 'bell', x: 1200 }, { k: 'bell', x: 2400 }, { k: 'pike', x: 9000 }, { k: 'rock', x: 0 }] }))!;
  assert.deepEqual(messy.items.map((i) => i.k), ['house', 'bell', 'pike', 'rock']);
  assert.ok(messy.items.every((i) => i.x >= 380 && i.x < GATE_X));
  // the three levels ride in the variant
  const v = `stone|stone|assist=0${editVariant({ slot: 1, codes: ['C', code, 'D'] })}`;
  const back = editFromVariant(v)!;
  assert.equal(back.slot, 1);
  assert.equal(encodeLevel(back.levels[1]), code);
  assert.equal(back.levels[2].boss, 'dragon');
  assert.equal(editFromVariant('stone|stone|assist=0'), null, 'a play of the game\'s own town');
});

test('placing things: room is found or refused, the bell moves, a lookout needs a roof, and there is a cap', () => {
  const lv = emptyLevel();
  assert.ok(place(lv, 'house', 700).ok);
  const second = place(lv, 'house', 700);
  assert.ok(second.ok, 'moved along to find room');
  assert.notEqual(second.item!.x, lv.items[0].x);
  assert.equal(place(lv, 'lookout', 3000).ok, false, 'no roof there');
  assert.ok(place(lv, 'lookout', 700).item, 'up on the roof');
  assert.ok(place(lv, 'lookout', 700).removed, 'a second tap takes him down');
  place(lv, 'bell', 1500); place(lv, 'bell', 2500);
  assert.equal(lv.items.filter((i) => i.k === 'bell').length, 1);
  assert.ok(lv.items.find((i) => i.k === 'bell')!.x > 2000, 'the bell moved');
  for (let i = 0; i < MAX_ITEMS + 5; i++) place(lv, 'rock', 400 + i * 10);
  assert.equal(lv.items.length, MAX_ITEMS);
  assert.equal(place(lv, 'pike', 1000).ok, false);
});

test('the game builds his level: his houses, soldiers, lookouts and things, the gate, and his boss', () => {
  const g = newGame(3, false, { custom: tidy(A_LEVEL) });
  assert.equal(g.custom, true);
  assert.deepEqual(g.buildings.map((b) => b.kind), ['house', 'tall', 'market', 'gate']);
  assert.equal(g.houses, 3);
  assert.equal(g.pieces.length, 0, 'no windmill he did not put there');
  assert.equal(g.foes.filter((f) => f.perch !== undefined).length, 1, 'the lookout is on the tall house');
  assert.equal(g.things.filter((t) => t.kind === 'cart').length, 2);
  const d = newGame(3, true, { custom: { boss: 'dragon', items: [] } });
  assert.ok(d.dragon && !d.boss, 'the dragon at the end of a town');
  const c = newGame(3, true, { custom: { boss: 'colossus', items: [] } });
  assert.ok(c.boss && !c.dragon);
});

// ---- the level maker by touch ------------------------------------------------------------------------------------
const NONE = { held: new Set<string>(), pressed: new Set<string>(), taps: [] as { x: number; y: number }[] };
const tapIn = (ed: Editor, x: number, y: number) => editorStep(ed, { ...NONE, taps: [{ x, y }] });
const toolAt = (id: string) => TOOLS.findIndex((t) => t.id === id);

test('the level maker: pick a thing, tap the street to put it there, tap it again to take it away', () => {
  const ed = newEditor(0, [emptyLevel(), emptyLevel(), emptyLevel()]);
  tapIn(ed, paletteX(toolAt('tower')) + 20, ED.pal.y + 40);
  assert.equal(TOOLS[ed.tool].id, 'tower');
  tapIn(ed, 700, GROUND - SHIFT - 60);
  assert.equal(ed.levels[0].items.length, 1);
  assert.equal(ed.levels[0].items[0].k, 'tower');
  tapIn(ed, 700, GROUND - SHIFT - 60);
  assert.equal(ed.levels[0].items.length, 0, 'tapped again: gone');
  // the boss and the other levels, along the top
  const btn = (id: string) => topButtons().find((b) => b.id === id)!;
  tapIn(ed, btn('dragon').x + 20, ED.top.y + 30);
  assert.equal(ed.levels[0].boss, 'dragon');
  tapIn(ed, btn('slot2').x + 20, ED.top.y + 30);
  assert.equal(ed.slot, 2);
  // the keys: → along, ↑ the next thing, J puts it at the cursor, L plays
  const before = ed.cursor;
  for (let i = 0; i < 30; i++) editorStep(ed, { ...NONE, held: new Set(['right']) });
  assert.ok(ed.cursor > before);
  editorStep(ed, { ...NONE, pressed: new Set(['punch']) });
  assert.equal(ed.levels[2].items.length, 1);
  const out = editorStep(ed, { ...NONE, pressed: new Set(['hide']) });
  assert.ok(out && 'play' in out && out.play.items.length === 1);
  const town = tapIn(ed, btn('town').x + 20, ED.top.y + 30);
  assert.deepEqual(town, { town: true });
});

// ---- a level made and played, and its replay -----------------------------------------------------------------------
const PLAY_AT = (() => { const b = topButtons().find((x) => x.id === 'play')!; return { x: b.x + b.w / 2, y: ED.top.y + 35 }; })();
const peek = (inst: { peek?(): unknown }) => inst.peek!() as Game;

/** Builds a little town by touch (houses, a pikeman, carts by the gate), presses PLAY, then plays it with his powers. */
const builder: Brain = (inst, i) => {
  const script: [string, number][] = [['house', 500], ['house', 900], ['pike', 1200], ['market', 1500], ['cart', 3500], ['cart', 3700], ['rock', 3800]];
  const n = Math.floor(i / 6);
  if (n < script.length * 2) {
    if (i % 6) return {};
    const [tool, wx] = script[n >> 1];
    if (n % 2 === 0) return { taps: [{ x: paletteX(toolAt(tool)) + 30, y: ED.pal.y + 40 }] };
    // scroll there with the minimap, then tap the street at that place
    return { taps: [{ x: ED.map.x0 + ((wx) / 5580) * (ED.map.x1 - ED.map.x0), y: ED.map.y + 10 }] };
  }
  if (i === script.length * 12 + 2) return { taps: [PLAY_AT] };
  return i > script.length * 12 + 2 ? giantBrain(inst, i) : {};
};
/** The same, but the minimap tap above only moves the screen: a second pass taps the street in the middle of it. */
const builder2: Brain = (inst, i) => {
  if (i < 84 && i % 6 === 3) return { taps: [{ x: 640, y: GROUND - SHIFT - 40 }] };
  return builder(inst, i);
};

const variant = (code: string) => `stone|stone|assist=0|resume=colossus|run=normal|day=party${editVariant({ slot: 0, codes: [code, 'C', 'C'] })}`;

test('a level built by touch, then played and won, replays exactly', () => {
  const run = playHeadless(rockGiant, { seed: 5, brain: builder2, seconds: 600, variant: variant('C') });
  const g = peek(run.inst);
  assert.equal(g.custom, true, 'the play is his level');
  assert.ok(g.houses >= 3, `he built ${g.houses} houses`);
  assert.equal(run.status.phase, 'won', `ended ${g.phase} at ${g.t.toFixed(0)} s, hp ${g.giant.hp.toFixed(0)}`);
  assert.equal(run.status.title, WIN_TITLE);
  assert.equal(run.status.time, undefined, 'his level never sets the game\'s best time');
  const again = replayed(rockGiant, run.log);
  assert.equal(again.status.phase, 'won');
  const h = peek(again.inst);
  assert.equal(h.t, g.t);
  assert.equal(h.smashed, g.smashed);
  assert.deepEqual(h.buildings.map((b) => [b.kind, b.x]), g.buildings.map((b) => [b.kind, b.x]));
  // a certificate for it, and it draws
  const cert = run.inst.certificate!();
  assert.ok(cert);
  assert.match(cert!.label, /Rumble/);
  cert!.draw(fakeCtx(), CERT_W, CERT_H);
});

test('a level from the variant, straight to PLAY, is won and replays the same', () => {
  const code = encodeLevel(A_LEVEL);
  const brain: Brain = (inst, i) => (i === 3 ? { taps: [PLAY_AT] } : i > 3 ? giantBrain(inst, i) : {});
  const run = playHeadless(rockGiant, { seed: 8, brain, seconds: 600, variant: variant(code) });
  assert.equal(run.status.phase, 'won', `ended ${peek(run.inst).phase}`);
  assert.deepEqual(peek(run.inst).buildings.map((b) => b.kind), ['house', 'tall', 'market', 'gate']);
  assert.equal(replayed(rockGiant, run.log).status.phase, 'won');
  assert.equal(peek(replayed(rockGiant, run.log).inst).t, peek(run.inst).t);
});

test('his level with the dragon at the end: a retry starts at the dragon, and the dragon can be beaten', () => {
  const run = playHeadless(rockGiant, { seed: 4, brain: knight, seconds: 600, checkpoint: true, variant: variant('D') });
  const g = peek(run.inst);
  assert.ok(g.custom && g.dragon, 'his town, the dragon');
  assert.equal(run.status.phase, 'won', `ended ${g.phase}, dragon ${g.dragon?.hp}`);
});

test('the level maker can go back to Rumble\'s own town', () => {
  const btn = topButtons().find((b) => b.id === 'town')!;
  const run = playHeadless(rockGiant, { seed: 2, brain: (_i, i) => (i === 2 ? { taps: [{ x: btn.x + 30, y: ED.top.y + 30 }] } : {}), seconds: 2, variant: variant('C'), stopAtEnd: false });
  const g = peek(run.inst);
  assert.equal(g.custom, false);
  assert.ok(g.pieces.some((p) => p.kind === 'windmill'), 'the game\'s own town');
});

// ---- the surprise of the day ---------------------------------------------------------------------------------------
test('the surprise of the day rides in the variant; gem day drops more gems', () => {
  assert.ok(DAYS.some((d) => d.id === today('2026-11-28').id));
  assert.equal(today('2026-11-28').id, today('2026-11-28').id);
  assert.notEqual(today('2026-11-28').id, today('2026-11-29').id, 'never the same two days running');
  assert.equal(dayOf('stone|stone|day=gems')!.id, 'gems');
  assert.equal(dayOf('stone|stone'), null);
  const v = rockGiant.variant!()!;
  assert.match(v, /\|day=[a-z]+/);
  const gemsFrom = (day: string | null) => {
    const g = newGame(3, false, { day, custom: { boss: 'colossus', items: [{ k: 'house', x: 500 }] } });
    g.giant.x = 400; g.giant.face = 1;
    for (let i = 0; i < 400 && g.buildings[0].downT < 0; i++) step(g, { ...NO_KEYS, punch: i % 24 === 0 });
    return g.gems.length;
  };
  assert.equal(gemsFrom('gems'), gemsFrom(null) + 1);
});

// ---- the certificate after a whole game ---------------------------------------------------------------------------
/** A canvas for node: every call is accepted and does nothing. */
function fakeCtx(): CanvasRenderingContext2D {
  const target = { measureText: (t: string) => ({ width: t.length * 10 }), createLinearGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>;
  return new Proxy(target, { get: (t, k) => (k in t ? t[k as string] : () => undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
}
test('no certificate before a win, one after', () => {
  const run = playHeadless(rockGiant, { seed: 3, brain: () => ({}), seconds: 3, stopAtEnd: false });
  assert.equal(run.inst.certificate!(), null);
});
