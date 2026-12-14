import { passable } from './map.js';
const SQRT2 = Math.SQRT2;
const N8 = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQRT2], [1, -1, SQRT2], [-1, 1, SQRT2], [-1, -1, SQRT2],
];
class Heap {
    idx = [];
    pri = [];
    push(i, p) {
        const a = this.idx, b = this.pri;
        let n = a.length;
        a.push(i);
        b.push(p);
        while (n > 0) {
            const par = (n - 1) >> 1;
            if (b[par] <= p)
                break;
            a[n] = a[par];
            b[n] = b[par];
            n = par;
        }
        a[n] = i;
        b[n] = p;
    }
    pop() {
        const a = this.idx, b = this.pri;
        const top = a[0];
        const li = a.pop(), lp = b.pop();
        const len = a.length;
        if (len) {
            let n = 0;
            for (;;) {
                let c = 2 * n + 1;
                if (c >= len)
                    break;
                if (c + 1 < len && b[c + 1] < b[c])
                    c++;
                if (b[c] >= lp)
                    break;
                a[n] = a[c];
                b[n] = b[c];
                n = c;
            }
            a[n] = li;
            b[n] = lp;
        }
        return top;
    }
    get size() { return this.idx.length; }
}
export class Router {
    map;
    cache = new Map();
    builtThisStep = 0;
    maxPerStep = 12;
    constructor(map) { this.map = map; }
    newStep() {
        this.builtThisStep = 0;
        if (this.cache.size > 64) {
            const keys = [...this.cache.keys()].slice(0, this.cache.size - 48);
            for (const k of keys)
                this.cache.delete(k);
        }
    }
    /** The field toward `goal`, or null when this step's search ration is spent (try again next step). */
    field(cls, goal) {
        const key = cls + ':' + goal;
        const f = this.cache.get(key);
        if (f && f.version === this.map.version) {
            this.cache.delete(key);
            this.cache.set(key, f); // keep recent
            return f;
        }
        if (this.builtThisStep >= this.maxPerStep)
            return null;
        this.builtThisStep++;
        const nf = this.build(cls, goal);
        this.cache.set(key, nf);
        return nf;
    }
    build(cls, goal) {
        const m = this.map, w = m.w, h = m.h;
        const dist = new Float32Array(w * h).fill(Infinity);
        const heap = new Heap();
        dist[goal] = 0;
        heap.push(goal, 0);
        while (heap.size) {
            const c = heap.pop();
            const dc = dist[c];
            const cx = c % w, cy = (c / w) | 0;
            for (const [dx, dy, cost] of N8) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= w || ny >= h)
                    continue;
                const n = ny * w + nx;
                if (!passable(m, cls, n))
                    continue;
                if (dx && dy && (!passable(m, cls, cy * w + nx) || !passable(m, cls, ny * w + cx)))
                    continue;
                const nd = dc + cost;
                if (nd < dist[n]) {
                    dist[n] = nd;
                    heap.push(n, nd);
                }
            }
        }
        return { dist, goal, version: m.version };
    }
    /** Nearest tile to `goal` (by straight distance) that a unit of this class standing at `from` can reach. */
    nearestReachable(cls, from, goal, limit = 6000) {
        const m = this.map, w = m.w, h = m.h;
        const gx = goal % w, gy = (goal / w) | 0;
        const seen = new Uint8Array(w * h);
        const q = [from];
        seen[from] = 1;
        let best = from, bestD = Infinity, n = 0, qi = 0;
        while (qi < q.length && n < limit) {
            const c = q[qi++];
            n++;
            const cx = c % w, cy = (c / w) | 0;
            const d = (cx - gx) ** 2 + (cy - gy) ** 2;
            if (d < bestD) {
                bestD = d;
                best = c;
            }
            for (const [dx, dy] of N8) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= w || ny >= h)
                    continue;
                const ni = ny * w + nx;
                if (seen[ni] || !passable(m, cls, ni))
                    continue;
                seen[ni] = 1;
                q.push(ni);
            }
        }
        return best;
    }
    /** Nearest tile this class can stand on, searching outward from i (used for spawn points and goals on land). */
    nearestPassable(cls, i, maxR = 12, toward = -1) {
        const m = this.map;
        if (passable(m, cls, i))
            return i;
        const x = i % m.w, y = (i / m.w) | 0;
        const fx = toward >= 0 ? toward % m.w : x, fy = toward >= 0 ? (toward / m.w) | 0 : y;
        for (let r = 1; r <= maxR; r++) {
            let best = -1, bestD = Infinity;
            for (let dy = -r; dy <= r; dy++)
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r)
                        continue;
                    const nx = x + dx, ny = y + dy;
                    if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h)
                        continue;
                    const n = ny * m.w + nx;
                    if (passable(m, cls, n)) {
                        const d = dx * dx + dy * dy + (toward >= 0 ? ((nx - fx) ** 2 + (ny - fy) ** 2) * 0.01 : 0);
                        if (d < bestD) {
                            bestD = d;
                            best = n;
                        }
                    }
                }
            if (best >= 0)
                return best;
        }
        return i;
    }
    /** Is `to` reachable from `from` (same water body, or same land mass)? Uses the field toward `to`. */
    reachable(cls, from, to) {
        const f = this.field(cls, to);
        return !f || Number.isFinite(f.dist[from]);
    }
}
export { N8 };
