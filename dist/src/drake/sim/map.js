import { TILE } from './types.js';
export const DEEP = 0, SHALLOW = 1, REEF = 2, SAND = 3, FOREST = 4, ROCK = 5;
const TILE_OF = { deep: DEEP, shallow: SHALLOW, reef: REEF, sand: SAND, forest: FOREST, rock: ROCK };
const ROW_CHAR = { '~': DEEP, '-': SHALLOW, '#': REEF, '.': SAND, T: FOREST, '^': ROCK };
/** Small seeded generator (mulberry32) used for map building; the sim keeps its own seed in state. */
export function makeRng(seed) {
    let s = seed >>> 0 || 1588;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export const isWaterTile = (t) => t === DEEP || t === SHALLOW;
export const isLandTile = (t) => t === SAND || t === FOREST || t === ROCK;
export function buildMap(spec, seed) {
    const w = Math.max(20, Math.min(160, Math.floor(spec.w)));
    const h = Math.max(14, Math.min(120, Math.floor(spec.h)));
    const tiles = new Uint8Array(w * h);
    const rand = makeRng((spec.seed ?? seed) * 7 + 11);
    const forestSpots = [];
    const fillEllipse = (cx, cy, rx, ry, fn, wobble) => {
        const x0 = Math.max(0, Math.floor(cx - rx - 2)), x1 = Math.min(w - 1, Math.ceil(cx + rx + 2));
        const y0 = Math.max(0, Math.floor(cy - ry - 2)), y1 = Math.min(h - 1, Math.ceil(cy + ry + 2));
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = (x + 0.5 - cx) / Math.max(0.5, rx), dy = (y + 0.5 - cy) / Math.max(0.5, ry);
                let d = Math.hypot(dx, dy);
                if (wobble) {
                    const a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1 * wobble.length;
                    const i0 = Math.floor(a) % wobble.length, i1 = (i0 + 1) % wobble.length, f = a - Math.floor(a);
                    d /= wobble[i0] * (1 - f) + wobble[i1] * f;
                }
                fn(y * w + x, d);
            }
        }
    };
    for (const r of spec.rects || []) {
        const t = TILE_OF[r.tile] ?? SAND;
        for (let y = Math.max(0, r.y); y < Math.min(h, r.y + r.h); y++)
            for (let x = Math.max(0, r.x); x < Math.min(w, r.x + r.w); x++)
                tiles[y * w + x] = t;
    }
    let islandNo = 0;
    for (const isl of spec.islands || []) {
        islandNo++;
        const wob = Array.from({ length: 16 }, () => 0.84 + rand() * 0.3);
        const trees = isl.bare ? 0 : isl.trees ?? 12;
        fillEllipse(isl.x, isl.y, isl.rx, isl.ry, (i, d) => {
            if (d >= 1)
                return;
            if (isl.rock && d < 0.28)
                tiles[i] = ROCK;
            else if (trees > 0 && d < 0.66)
                tiles[i] = FOREST;
            else
                tiles[i] = SAND;
        }, wob);
    }
    for (const rf of spec.reefs || [])
        fillEllipse(rf.x, rf.y, rf.rx, rf.ry, (i, d) => { if (d < 1 && isWaterTile(tiles[i]))
            tiles[i] = REEF; });
    if (spec.rows && spec.rows.length) {
        for (let y = 0; y < Math.min(h, spec.rows.length); y++) {
            const row = spec.rows[y];
            for (let x = 0; x < Math.min(w, row.length); x++) {
                const t = ROW_CHAR[row[x]];
                if (t !== undefined)
                    tiles[y * w + x] = t;
            }
        }
    }
    // Shallow ring round all land
    const ring = spec.ring ?? 1;
    if (ring > 0) {
        const src = tiles.slice();
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = y * w + x;
                if (src[i] !== DEEP)
                    continue;
                let near = false;
                for (let dy = -ring; dy <= ring && !near; dy++)
                    for (let dx = -ring; dx <= ring && !near; dx++) {
                        const nx = x + dx, ny = y + dy;
                        if (nx >= 0 && ny >= 0 && nx < w && ny < h && isLandTile(src[ny * w + nx]))
                            near = true;
                    }
                if (near)
                    tiles[i] = SHALLOW;
            }
        }
    }
    for (const s of spec.shallows || [])
        fillEllipse(s.x, s.y, s.rx, s.ry, (i, d) => { if (d < 1 && tiles[i] === DEEP)
            tiles[i] = SHALLOW; });
    // Forest spots for trees: each forest tile, tagged by connected land mass
    const mass = new Int32Array(w * h).fill(-1);
    let massNo = 0;
    for (let i = 0; i < w * h; i++) {
        if (!isLandTile(tiles[i]) || mass[i] >= 0)
            continue;
        const stack = [i];
        mass[i] = massNo;
        while (stack.length) {
            const c = stack.pop();
            const cx = c % w, cy = (c / w) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= w || ny >= h)
                    continue;
                const n = ny * w + nx;
                if (mass[n] < 0 && isLandTile(tiles[n])) {
                    mass[n] = massNo;
                    stack.push(n);
                }
            }
        }
        massNo++;
    }
    for (let i = 0; i < w * h; i++) {
        if (tiles[i] === FOREST)
            forestSpots.push({ x: (i % w) * TILE + TILE / 2, y: ((i / w) | 0) * TILE + TILE / 2, island: mass[i] });
    }
    return { w, h, pw: w * TILE, ph: h * TILE, tiles, block: new Uint8Array(w * h), forestSpots, version: 1 };
}
export const tileIdx = (m, x, y) => {
    const tx = Math.max(0, Math.min(m.w - 1, Math.floor(x / TILE)));
    const ty = Math.max(0, Math.min(m.h - 1, Math.floor(y / TILE)));
    return ty * m.w + tx;
};
export const tileAt = (m, x, y) => m.tiles[tileIdx(m, x, y)];
export const centreOf = (m, i) => ({ x: (i % m.w) * TILE + TILE / 2, y: ((i / m.w) | 0) * TILE + TILE / 2 });
/** Can a unit of this class stand on tile i (ignores buildings)? */
export function standable(m, cls, i) {
    const t = m.tiles[i];
    if (cls === 'land')
        return t === SAND || t === FOREST;
    if (cls === 'small')
        return t === DEEP || t === SHALLOW;
    return t === DEEP;
}
/** Can a route for this class pass tile i? Large ships also need water on all four sides. */
export function passable(m, cls, i) {
    if (m.block[i])
        return false;
    if (!standable(m, cls, i))
        return false;
    if (cls !== 'large')
        return true;
    const x = i % m.w, y = (i / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h)
            continue;
        if (!isWaterTile(m.tiles[ny * m.w + nx]))
            return false;
    }
    return true;
}
/** Is a world point fine for a unit of this class to be at (terrain only; buildings push units out)? */
export function canStandAt(m, cls, x, y) {
    if (x < 8 || y < 8 || x > m.pw - 8 || y > m.ph - 8)
        return false;
    const t = m.tiles[tileIdx(m, x, y)];
    if (cls === 'land')
        return t === SAND || t === FOREST;
    if (cls === 'small')
        return t === DEEP || t === SHALLOW;
    return t === DEEP || t === SHALLOW; // large ships route in deep water but may brush the shallows
}
export function footprint(m, x, y, r) {
    const out = [];
    const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r - 1) / TILE);
    const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++)
        for (let tx = x0; tx <= x1; tx++) {
            if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h)
                continue;
            const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
            if (Math.hypot(cx - x, cy - y) <= r + 4)
                out.push(ty * m.w + tx);
        }
    if (!out.length)
        out.push(tileIdx(m, x, y));
    return out;
}
export function setBlock(m, b, on) {
    for (const i of footprint(m, b.x, b.y, b.r))
        m.block[i] = Math.max(0, m.block[i] + (on ? 1 : -1));
    m.version++;
}
/** Is there land (or water, for shore buildings) within `n` tiles of tile (tx, ty)? */
export function nearKind(m, tx, ty, n, land) {
    for (let dy = -n; dy <= n; dy++)
        for (let dx = -n; dx <= n; dx++) {
            const x = tx + dx, y = ty + dy;
            if (x < 0 || y < 0 || x >= m.w || y >= m.h)
                continue;
            const t = m.tiles[y * m.w + x];
            if (land ? isLandTile(t) : isWaterTile(t))
                return true;
        }
    return false;
}
/** Straight line clear for this class (sampled every third of a tile, terrain and buildings)? */
export function lineClear(m, cls, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / (TILE / 3));
    for (let k = 1; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n;
        const i = tileIdx(m, x, y);
        if (m.block[i] || !canStandAt(m, cls, x, y))
            return false;
        if (cls === 'large' && m.tiles[i] !== 0 && k < n - 1)
            return false;
    }
    return true;
}
