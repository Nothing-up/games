/**
 * Drake's World: skirmish (RTS review item 6, 25 November). A random chart from a seed, your harbour on the west
 * against a Spanish admiral's on the east, played to the end: raze every building of his, or lose your own.
 *
 * The chart is point-symmetric (every island on your side has its twin on his), so neither side starts with the
 * better ground. The admiral is the campaign's commander: an income scaled by difficulty, a build list, waves that
 * grow, defence, rebuilding, and real harvesters you can raid. The same seed and size always give the same chart,
 * and a chart is only offered when a galleon can sail from your harbour to his.
 */
import { createWorld } from '../sim/world.ts';
import { makeRng, tileIdx } from '../sim/map.ts';
import type { CommanderSpec, IslandSpec, MissionSpec } from '../sim/types.ts';
import { ALL_SEA } from './seaDogs.ts';
import { SKIRMISH_SIZES, isSkirmishSize, type SkirmishSize } from './skirmishSizes.ts';

export { SKIRMISH_SIZES, isSkirmishSize, type SkirmishSize };

const COMMANDERS: Record<SkirmishSize, CommanderSpec> = {
  small: {
    income: { timber: 20, bullion: 10, every: 10 }, build: ['patrol', 'galleon', 'patrol', 'caravel'],
    // the size people learn on: since the thinking admiral and the wind (26 Nov) his first wave waits a minute longer
    // and he keeps one ship fewer (a careful scripted play then wins 7 or 8 charts in 8, as it did before both)
    attack: { first: 420, every: 160, size: 2, grow: 1, max: 7 }, defend: 450, rebuild: true, maxArmy: 7, harvesters: 2,
  },
  medium: {
    income: { timber: 22, bullion: 12, every: 10 }, build: ['patrol', 'galleon', 'patrol', 'caravel', 'frigate'],
    attack: { first: 420, every: 170, size: 2, grow: 1, max: 8 }, defend: 500, rebuild: true, maxArmy: 9, harvesters: 3,
  },
  large: {
    income: { timber: 24, bullion: 13, every: 10 }, build: ['galleon', 'patrol', 'caravel', 'frigate', 'patrol', 'ketch'],
    attack: { first: 480, every: 180, size: 2, grow: 1, max: 9 }, defend: 550, rebuild: true, maxArmy: 10, harvesters: 3,
  },
};


/** One attempt at a chart. The caller checks it can be sailed and tries another variation if not. */
function compose(seed: number, size: SkirmishSize, variation: number): MissionSpec {
  const S = SKIRMISH_SIZES[size];
  const { w, h } = S;
  const rand = makeRng(seed * 31 + variation * 977 + 7);
  const between = (a: number, b: number) => a + rand() * (b - a);
  // an island centre on your side and its twin on his; a tile (a keep, a shoal) and its twin
  const twin = (x: number, y: number): [number, number] => [w - x, h - y];
  const twinTile = (x: number, y: number): [number, number] => [w - 1 - x, h - 1 - y];

  const hy = Math.round(between(h * 0.32, h * 0.68));
  const home: IslandSpec = { x: 5, y: hy, rx: 3.6, ry: Math.min(6.5, h * 0.14), trees: 26 };
  const islands: IslandSpec[] = [home];
  const placed: { x: number; y: number; r: number }[] = [{ x: home.x, y: home.y, r: 9 }];
  for (let tries = 0; islands.length < S.islands + 1 && tries < 400; tries++) {
    const rx = between(2, 4.6), ry = between(1.8, 4);
    const x = between(14, w / 2 - rx - 3), y = between(ry + 3, h - ry - 3);
    const r = Math.max(rx, ry);
    // room round each island for a galleon to pass, and none on your own doorstep
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 5)) continue;
    if (Math.hypot(x - 12, y - hy) < 10) continue;
    const kind = rand();
    islands.push({ x, y, rx, ry, trees: kind < 0.2 ? 0 : Math.round(between(6, 18)), bare: kind < 0.2, rock: kind > 0.85 });
    placed.push({ x, y, r });
  }
  // every island gets its twin
  for (const isl of islands.slice()) { const [x, y] = twin(isl.x, isl.y); islands.push({ ...isl, x, y }); }

  const shoals: { x: number; y: number; bullion: number }[] = [
    { x: 14, y: hy - 4, bullion: 1000 }, { x: 14, y: hy + 5, bullion: 800 },
  ];
  const mid = size === 'large' ? 3 : 2;
  for (let i = 0; i < mid; i++) shoals.push({ x: Math.round(between(w * 0.3, w * 0.45)), y: Math.round(between(4, h - 5)), bullion: 900 });
  for (const sh of shoals.slice()) { const [x, y] = twinTile(sh.x, sh.y); shoals.push({ x, y, bullion: sh.bullion }); }

  const [ex, ey] = twinTile(11, hy);
  const enemyB: MissionSpec['buildings'] = [
    { type: 'keep', team: 'enemy', x: ex, y: ey, tag: 'admiral', name: 'Casa del Almirante' },
    { type: 'shipyard', team: 'enemy', x: ex, y: ey - 4 },
    { type: 'battery', team: 'enemy', x: ex - 3, y: ey + 4 },
  ];
  if (size !== 'small') enemyB.push({ type: 'foundry', team: 'enemy', x: ex, y: ey + 8 });
  if (size === 'large') enemyB.push({ type: 'battery', team: 'enemy', x: ex - 3, y: ey - 8 });

  const label = S.label.toLowerCase();
  return {
    id: 'skirmish',
    title: 'Skirmish · ' + S.label + ' chart',
    place: 'Chart No. ' + seed,
    plate: 'hero-drake',
    speaker: 'Drake',
    briefing: [
      'An open sea and a Spanish admiral on the far side of it. No story, no script: he builds, he raids, he rebuilds what you burn.',
      'Every island on your side has its twin on his. Cut timber, fish the gold shoals, raise your harbour and build a fleet, then raze every building he has before he razes yours.',
    ],
    debrief: ['The admiral\'s house burns and the chart is yours.'],
    faction: 'sea_dogs',
    map: { w, h, seed: seed % 100000 + 1, islands },
    shoals,
    start: { timber: 500, bullion: 150 },
    enemyStart: { timber: 100, bullion: 50 },
    units: [
      { type: 'worker', x: 13, y: hy - 2, count: 5 },
      { type: 'caravel', x: 15, y: hy + 2 },
      { type: 'galleon', team: 'enemy', x: ex - 5, y: ey, count: 2, order: 'guard' },
    ],
    buildings: [{ type: 'keep', x: 11, y: hy }, ...enemyB],
    allowed: [...ALL_SEA],
    objectives: [{ id: 'raze', type: 'destroy_buildings', label: 'Raze every building of the Spanish admiral' }],
    lose: [{ type: 'no_buildings' }],
    commander: { ...COMMANDERS[size], attack: { ...COMMANDERS[size].attack!, rally: [ex - 9, ey] } },
    triggers: [
      { when: { start: true }, do: [{ say: 'A ' + label + ' chart, and a Spanish admiral at the far end of it. His first fleet will not be long.', who: 'Drake' }] },
      { when: { built: 'shipyard' }, do: [{ say: 'Galleons for the line, caravels to find him. His keep is due east.', who: 'Drake' }] },
    ],
    tips: [
      'Your harbour is in the west, his in the east. A caravel\'s spyglass [Q] finds him.',
      'His supply barges harvest like yours: sink them and his fleet grows slower.',
    ],
  };
}

/** Can a galleon sail from your keep to his on this chart? */
function sailable(m: MissionSpec): boolean {
  const sim = createWorld(m);
  const mine = sim.s.buildings.find((b) => b.team === 'player');
  const his = sim.s.buildings.find((b) => b.team === 'enemy' && b.tags.includes('admiral'));
  if (!mine || !his) return false;
  const r = sim.router, map = sim.map;
  const a = r.nearestPassable('large', tileIdx(map, mine.x + mine.r + 20, mine.y), 6);
  const b = r.nearestPassable('large', tileIdx(map, his.x - his.r - 20, his.y), 6);
  const f = r.build('large', b);
  return Number.isFinite(f.dist[a]);
}

/** The skirmish for this seed and size: the same chart every time. */
export function makeSkirmish(seed: number, size: SkirmishSize = 'medium'): MissionSpec {
  const sd = Math.max(1, Math.floor(Math.abs(seed)) % 1000000);
  const sz = isSkirmishSize(size) ? size : 'medium';
  let last: MissionSpec | null = null;
  for (let v = 0; v < 12; v++) {
    const m = compose(sd, sz, v);
    if (sailable(m)) return m;
    last = m;
  }
  // every variation walled off (never seen): drop the middle islands and keep the homes
  const m = last!;
  m.map.islands = (m.map.islands || []).filter((isl) => isl.x < 10 || isl.x > m.map.w - 10);
  return m;
}
