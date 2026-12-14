/**
 * Drake's World: the drawn coast (look-and-feel plan, phase 4). Ships are stopped by tiles, not by the drawing, so
 * the drawing must never mislead: every land tile's centre lies inside the coast, every deep tile's centre outside
 * it, and the line keeps within a third of a tile of the true edge between land and water.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../../src/drake/sim/world.ts';
import { MISSIONS } from '../../src/drake/missions/seaDogs.ts';
import { makeSkirmish } from '../../src/drake/missions/skirmish.ts';
import { DEEP, isLandTile, type GameMap } from '../../src/drake/sim/map.ts';
import { TILE, type MissionSpec } from '../../src/drake/sim/types.ts';
import { field, inside, loops, shores } from '../../src/drake/view/coast.ts';

const charts: { id: string; map: GameMap }[] = [
  ...MISSIONS.map((m) => ({ id: m.id, map: createWorld(JSON.parse(JSON.stringify(m)) as MissionSpec).map })),
  { id: 'skirmish small 1588', map: createWorld(makeSkirmish(1588, 'small')).map },
];

/** Distance from (x, y) to the nearest stretch of tile edge with land on one side and not on the other. */
function toTrueEdge(m: GameMap, x: number, y: number): number {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const land = (a: number, b: number) => a >= 0 && b >= 0 && a < m.w && b < m.h && isLandTile(m.tiles[b * m.w + a]);
  let best = Infinity;
  for (let j = ty - 2; j <= ty + 2; j++) for (let i = tx - 2; i <= tx + 2; i++) {
    // the edge on the right of tile (i, j), and the one below it
    if (land(i, j) !== land(i + 1, j)) {
      const ex = (i + 1) * TILE, y0 = j * TILE, y1 = y0 + TILE;
      best = Math.min(best, Math.hypot(x - ex, y - Math.max(y0, Math.min(y1, y))));
    }
    if (land(i, j) !== land(i, j + 1)) {
      const ey = (j + 1) * TILE, x0 = i * TILE, x1 = x0 + TILE;
      best = Math.min(best, Math.hypot(x - Math.max(x0, Math.min(x1, x)), y - ey));
    }
  }
  return best;
}

test('every land tile is inside the drawn coast and every deep tile outside it', () => {
  for (const { id, map: m } of charts) {
    const ls = loops(field(m, isLandTile, 7));
    for (let i = 0; i < m.tiles.length; i++) {
      const x = (i % m.w) * TILE + TILE / 2, y = Math.floor(i / m.w) * TILE + TILE / 2;
      if (isLandTile(m.tiles[i])) assert.ok(inside(ls, x, y), id + ': land tile ' + (i % m.w) + ',' + Math.floor(i / m.w) + ' drawn as sea');
      else if (m.tiles[i] === DEEP) assert.ok(!inside(ls, x, y), id + ': deep tile ' + (i % m.w) + ',' + Math.floor(i / m.w) + ' drawn as land');
    }
  }
});

test('the drawn coast keeps within a third of a tile of the true one', () => {
  for (const { id, map: m } of charts) {
    let worst = 0;
    for (const p of loops(field(m, isLandTile, 7))) for (let k = 0; k < p.length; k += 2) {
      const x = p[k], y = p[k + 1];
      // where the chart ends, land runs off it: only the chart itself is held to the edge
      if (x < 0 || y < 0 || x > m.pw || y > m.ph) continue;
      worst = Math.max(worst, toTrueEdge(m, x, y));
    }
    assert.ok(worst <= TILE / 3, id + ': the coast strays ' + (worst / TILE).toFixed(2) + ' of a tile');
  }
});

test('the distance from shore is 0 on land and grows out to sea', () => {
  const m = charts[0].map, s = shores(m, 7);
  const { gw, step, ox, oy } = s.landField;
  const at = (x: number, y: number) => s.dist[Math.round((y - oy) / step) * gw + Math.round((x - ox) / step)];
  for (let i = 0; i < m.tiles.length; i++) {
    const x = (i % m.w) * TILE + TILE / 2, y = Math.floor(i / m.w) * TILE + TILE / 2;
    if (isLandTile(m.tiles[i])) assert.equal(at(x, y), 0);
  }
  const far = Math.max(...Array.from(s.dist));
  assert.ok(far >= 3.9, 'open sea should be four tiles or more from land, got ' + far);
});
