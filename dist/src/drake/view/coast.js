/**
 * Drake's World: coasts (look-and-feel plan, phase 4, 26 November). The tiles say where land is; this traces one
 * smooth, slightly ragged line round it instead of a circle per tile, and measures how far every bit of sea is
 * from shore, for the water to foam by.
 *
 * How: blur the land tiles with a small gaussian (so corners round off and straight shores stay on the tile edge),
 * add a little seeded noise (so a shore is not a ruler line), and trace where the blur crosses one half with
 * marching squares. With the blur's width a third of a tile, every land tile's centre stays inside the line and
 * every sea tile's centre outside it, and the line keeps within a third of a tile of the true edge; ships are
 * stopped by the tiles, not by this drawing (tests/drake/coast.test.ts).
 *
 * Pure arithmetic: no canvas, so the tests run it in node.
 */
import { DEEP, FOREST, REEF, ROCK, SAND, SHALLOW } from '../sim/map.js';
import { TILE } from '../sim/types.js';
/** Grid points per tile. */
export const SUB = 4;
const SIGMA = 0.34; // blur width, in tiles
const NOISE = 0.05; // the shore's raggedness, in field units
const isLand = (t) => t === SAND || t === FOREST || t === ROCK;
/** The standard normal's cumulative distribution (Abramowitz and Stegun 7.1.26 through erf). */
function phi(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return 0.5 * (1 + (z < 0 ? -e : e));
}
/** A number in [0, 1) from two integers and a seed, the same every time. */
function hash(a, b, s) {
    let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(s, 0x27d4eb2f);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
    return (h >>> 0) / 4294967296;
}
/** Smooth value noise, about one bump a tile. */
function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
/**
 * The blurred field of the tiles `pick` chooses, on a grid SUB points a tile, padded a tile and a half all round
 * with nothing (so every line closes inside the grid). Values 0 to 1; the line is where it crosses `iso`.
 */
export function field(m, pick, seed = 1) {
    const pad = Math.ceil(SUB * 1.5), step = TILE / SUB;
    const gw = m.w * SUB + pad * 2 + 1, gh = m.h * SUB + pad * 2 + 1;
    const ox = -pad * step, oy = -pad * step;
    // the share of a gaussian at grid line g that falls on tile t, along one axis
    const share = (g, n) => {
        const out = [];
        for (let i = 0; i < g; i++) {
            const p = (i * step + (n === 0 ? ox : oy)) / TILE; // position in tiles
            const t0 = Math.floor(p) - 2, w = [];
            for (let k = 0; k < 5; k++)
                w.push(phi((t0 + k + 1 - p) / SIGMA) - phi((t0 + k - p) / SIGMA));
            out.push({ t0, w });
        }
        return out;
    };
    const ax = share(gw, 0), ay = share(gh, 1);
    const L = (tx, ty) => (tx >= 0 && ty >= 0 && tx < m.w && ty < m.h && pick(m.tiles[ty * m.w + tx]) ? 1 : 0);
    const f = new Float32Array(gw * gh);
    // first along x for every tile row, then down y
    const rows = new Float32Array(gw * (m.h + 4));
    for (let ty = -2; ty < m.h + 2; ty++) {
        for (let gx = 0; gx < gw; gx++) {
            const { t0, w } = ax[gx];
            let s = 0;
            for (let k = 0; k < 5; k++)
                if (w[k] > 1e-5)
                    s += w[k] * L(t0 + k, ty);
            rows[(ty + 2) * gw + gx] = s;
        }
    }
    for (let gy = 0; gy < gh; gy++) {
        const { t0, w } = ay[gy];
        for (let gx = 0; gx < gw; gx++) {
            let s = 0;
            for (let k = 0; k < 5; k++) {
                const ty = t0 + k;
                if (w[k] > 1e-5 && ty >= -2 && ty < m.h + 2)
                    s += w[k] * rows[(ty + 2) * gw + gx];
            }
            // raggedness only where there is shore to wobble
            if (s > 0.02 && s < 0.98)
                s += (noise((gx * step + ox) / TILE * 1.3, (gy * step + oy) / TILE * 1.3, seed) - 0.5) * 2 * NOISE;
            f[gy * gw + gx] = s;
        }
    }
    return { f, gw, gh, step, ox, oy };
}
/** Marching squares at `iso`: closed loops in world pixels, smoothed once. Holes are loops too: fill even-odd. */
export function loops(fd, iso = 0.5) {
    const { f, gw, gh, step, ox, oy } = fd;
    const at = (x, y) => f[y * gw + x];
    // a crossing on a grid edge: horizontal edges keyed 2i, vertical 2i+1, i the edge's first point
    const pts = new Map();
    const point = (key) => {
        let p = pts.get(key);
        if (p)
            return p;
        const i = key >> 1, x = i % gw, y = (i / gw) | 0;
        const x2 = key & 1 ? x : x + 1, y2 = key & 1 ? y + 1 : y;
        const a = at(x, y), b = at(x2, y2), t = Math.abs(b - a) < 1e-9 ? 0.5 : (iso - a) / (b - a);
        p = [ox + (x + (x2 - x) * t) * step, oy + (y + (y2 - y) * t) * step];
        pts.set(key, p);
        return p;
    };
    const links = new Map();
    const link = (a, b) => {
        (links.get(a) || links.set(a, []).get(a)).push(b);
        (links.get(b) || links.set(b, []).get(b)).push(a);
    };
    for (let y = 0; y < gh - 1; y++) {
        for (let x = 0; x < gw - 1; x++) {
            const a = at(x, y) >= iso, b = at(x + 1, y) >= iso, c = at(x + 1, y + 1) >= iso, d = at(x, y + 1) >= iso;
            const cs = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
            if (cs === 0 || cs === 15)
                continue;
            const e = [2 * (y * gw + x), 2 * (y * gw + x + 1) + 1, 2 * ((y + 1) * gw + x), 2 * (y * gw + x) + 1]; // top right bottom left
            const centre = (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) / 4 >= iso;
            switch (cs) {
                case 8:
                case 7:
                    link(e[0], e[3]);
                    break;
                case 4:
                case 11:
                    link(e[0], e[1]);
                    break;
                case 2:
                case 13:
                    link(e[1], e[2]);
                    break;
                case 1:
                case 14:
                    link(e[2], e[3]);
                    break;
                case 12:
                case 3:
                    link(e[1], e[3]);
                    break;
                case 6:
                case 9:
                    link(e[0], e[2]);
                    break;
                case 10:
                    if (centre) {
                        link(e[0], e[1]);
                        link(e[2], e[3]);
                    }
                    else {
                        link(e[0], e[3]);
                        link(e[1], e[2]);
                    }
                    break;
                case 5:
                    if (centre) {
                        link(e[0], e[3]);
                        link(e[1], e[2]);
                    }
                    else {
                        link(e[0], e[1]);
                        link(e[2], e[3]);
                    }
                    break;
            }
        }
    }
    const out = [];
    const seen = new Set();
    for (const start of links.keys()) {
        if (seen.has(start))
            continue;
        const loop = [];
        let prev = -1, cur = start;
        while (!seen.has(cur)) {
            seen.add(cur);
            const p = point(cur);
            loop.push(p[0], p[1]);
            const next = (links.get(cur) || []).find((k) => k !== prev && !seen.has(k));
            if (next === undefined)
                break;
            prev = cur;
            cur = next;
        }
        if (loop.length >= 6)
            out.push(chaikin(loop));
    }
    return out;
}
/** One pass of corner cutting: each corner becomes two points a quarter of the way along its sides. */
function chaikin(p) {
    const n = p.length / 2, out = [];
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[j * 2], y1 = p[j * 2 + 1];
        out.push(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25, x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75);
    }
    return out;
}
/** Even-odd: is (x, y) inside these loops? */
export function inside(ls, x, y) {
    let c = false;
    for (const p of ls) {
        const n = p.length / 2;
        for (let i = 0, j = n - 1; i < n; j = i++) {
            const xi = p[i * 2], yi = p[i * 2 + 1], xj = p[j * 2], yj = p[j * 2 + 1];
            if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
                c = !c;
        }
    }
    return c;
}
export function shores(m, seed = 1) {
    const landField = field(m, isLand, seed);
    const forestField = field(m, (t) => t === FOREST, seed + 1);
    const rockField = field(m, (t) => t === ROCK, seed + 2);
    const shallowField = field(m, (t) => t !== DEEP, seed + 3);
    return {
        land: loops(landField),
        // highland and rock sit a little inside their tiles, so a beach shows round them
        forest: loops(forestField, 0.62),
        rock: loops(rockField, 0.6),
        shallow: loops(shallowField),
        landField,
        dist: distance(landField),
    };
}
/** Distance to land on the field's grid, in tiles (a 3-4 chamfer, good to a few per cent). */
function distance(fd) {
    const { f, gw, gh } = fd, INF = 1e9;
    const d = new Float32Array(gw * gh);
    for (let i = 0; i < d.length; i++)
        d[i] = f[i] >= 0.5 ? 0 : INF;
    const relax = (i, j, c) => { if (d[j] + c < d[i])
        d[i] = d[j] + c; };
    for (let y = 0; y < gh; y++)
        for (let x = 0; x < gw; x++) {
            const i = y * gw + x;
            if (x > 0)
                relax(i, i - 1, 3);
            if (y > 0) {
                relax(i, i - gw, 3);
                if (x > 0)
                    relax(i, i - gw - 1, 4);
                if (x < gw - 1)
                    relax(i, i - gw + 1, 4);
            }
        }
    for (let y = gh - 1; y >= 0; y--)
        for (let x = gw - 1; x >= 0; x--) {
            const i = y * gw + x;
            if (x < gw - 1)
                relax(i, i + 1, 3);
            if (y < gh - 1) {
                relax(i, i + gw, 3);
                if (x < gw - 1)
                    relax(i, i + gw + 1, 4);
                if (x > 0)
                    relax(i, i + gw - 1, 4);
            }
        }
    for (let i = 0; i < d.length; i++)
        d[i] = Math.min(4, d[i] / 3 / SUB);
    return d;
}
/** The depth of a tile for the water: 0 deep, 0.45 shallow, 0.7 reef, 1 land. */
export function depthOf(t) {
    return t === DEEP ? 0 : t === SHALLOW ? 0.45 : t === REEF ? 0.7 : 1;
}
/** Fill a canvas path with loops (even-odd). */
export function trace(g, ls) {
    for (const p of ls) {
        g.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2)
            g.lineTo(p[i], p[i + 1]);
        g.closePath();
    }
}
