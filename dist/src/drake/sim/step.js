/** Drake's World: one fixed step of the simulation (1/30 s). */
import { BUILDINGS, UNITS, UPGRADES } from './defs.js';
import { canStandAt, centreOf, lineClear, setBlock, tileIdx } from './map.js';
import { N8 } from './path.js';
import { STEP_DT, TILE } from './types.js';
import { runCommander, commanderSpawned } from './commander.js';
import { observe } from './playtest.js';
import { updateWind, windFactor } from './wind.js';
import { runScript } from './script.js';
const DT = STEP_DT;
const reach = new WeakMap();
// ---- movement ------------------------------------------------------------------------------------------------
/** Steer u toward (gx, gy). True when within `stop`, or when it cannot get any closer. `pace` caps the speed. */
export function moveToward(sim, u, gx, gy, stop, pace) {
    const dist = Math.hypot(gx - u.x, gy - u.y);
    if (dist <= stop)
        return true;
    const cls = sim.moveClass(u);
    const m = sim.map;
    let tx = gx, ty = gy;
    if (!lineClear(m, cls, u.x, u.y, gx, gy)) {
        const router = sim.router;
        const ui = tileIdx(m, u.x, u.y);
        let gi = router.nearestPassable(cls, tileIdx(m, gx, gy), 10, ui);
        if (gi === ui && gi !== tileIdx(m, gx, gy))
            return true; // as near as this class can get
        let f = router.field(cls, gi);
        if (!f)
            return false; // search ration spent this step; wait
        let start = ui;
        if (!Number.isFinite(f.dist[ui])) {
            start = -1;
            let bd = Infinity;
            const ux = ui % m.w, uy = (ui / m.w) | 0;
            for (const [dx, dy] of N8) {
                const nx = ux + dx, ny = uy + dy;
                if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h)
                    continue;
                const n = ny * m.w + nx;
                if (f.dist[n] < bd) {
                    bd = f.dist[n];
                    start = n;
                }
            }
            if (start < 0) {
                // the goal is on another sea (or island): head for the nearest reachable tile
                let cache = reach.get(sim);
                if (!cache) {
                    cache = new Map();
                    reach.set(sim, cache);
                }
                let c = cache.get(u.id);
                if (!c || c.g !== gi || c.v !== m.version) {
                    const from = router.nearestPassable(cls, ui, 3);
                    c = { g: gi, r: router.nearestReachable(cls, from, gi), v: m.version };
                    cache.set(u.id, c);
                }
                const rc = centreOf(m, c.r);
                if (Math.hypot(rc.x - u.x, rc.y - u.y) < TILE * 0.7)
                    return true;
                gi = c.r;
                f = router.field(cls, gi);
                if (!f)
                    return false;
                start = Number.isFinite(f.dist[ui]) ? ui : start;
                if (start < 0) {
                    // stand on an impassable tile with no way out: step straight at it
                    tx = rc.x;
                    ty = rc.y;
                }
            }
        }
        if (start >= 0) {
            // walk downhill a few tiles and aim at the furthest one in clear sight
            let cur = start;
            let aim = centreOf(m, start);
            for (let k = 0; k < 6; k++) {
                if (f.dist[cur] === 0)
                    break;
                const cx = cur % m.w, cy = (cur / m.w) | 0;
                let next = -1, nd = f.dist[cur];
                for (const [dx, dy] of N8) {
                    const nx = cx + dx, ny = cy + dy;
                    if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h)
                        continue;
                    const n = ny * m.w + nx;
                    if (f.dist[n] < nd) {
                        nd = f.dist[n];
                        next = n;
                    }
                }
                if (next < 0)
                    break;
                cur = next;
                const c = centreOf(m, cur);
                if (k === 0 || lineClear(m, cls, u.x, u.y, c.x, c.y))
                    aim = c;
                else
                    break;
            }
            tx = aim.x;
            ty = aim.y;
            if (f.dist[cur] === 0 && cur === gi && lineClear(m, cls, u.x, u.y, gx, gy)) {
                tx = gx;
                ty = gy;
            }
        }
    }
    let speed = sim.speedOf(u);
    if (pace)
        speed = Math.min(speed, pace * (u.buffUntil > sim.s.time ? 1.35 : 1));
    const ddx = tx - u.x, ddy = ty - u.y, dd = Math.hypot(ddx, ddy) || 1;
    // the wind, after the fleet's pace: ships sailing together on one heading feel it alike and stay together
    speed *= windFactor(sim, u, ddx, ddy);
    let vx = (ddx / dd) * speed, vy = (ddy / dd) * speed;
    const isLand = cls === 'land';
    sim.near(u.x, u.y, 56, (o) => {
        if (o === u || (UNITS[o.type].move === 'land') !== isLand)
            return;
        const sx = u.x - o.x, sy = u.y - o.y, sd = Math.hypot(sx, sy), minD = spacing(u, o);
        if (sd < minD && sd > 0.01) {
            const push = ((minD - sd) / minD) * speed * 1.5;
            vx += (sx / sd) * push;
            vy += (sy / sd) * push;
        }
    });
    for (const b of sim.s.buildings) {
        const sx = u.x - b.x, sy = u.y - b.y, sd = Math.hypot(sx, sy), minD = b.r + u.r + 2;
        if (sd < minD && sd > 0.01) {
            vx += (sx / sd) * speed * 1.5;
            vy += (sy / sd) * speed * 1.5;
        }
    }
    const sp = Math.hypot(vx, vy);
    if (sp > speed) {
        vx = (vx / sp) * speed;
        vy = (vy / sp) * speed;
    }
    const ok = (x, y) => {
        if (x < 10 || y < 10 || x > m.pw - 10 || y > m.ph - 10)
            return false;
        const i = tileIdx(m, x, y);
        if (m.block[i] && !m.block[tileIdx(m, u.x, u.y)])
            return false;
        const t = m.tiles[i];
        if (cls === 'land')
            return t === 3 || t === 4;
        if (cls === 'large')
            return t === 0 || t === 1;
        return t === 0 || t === 1;
    };
    const nx = u.x + vx * DT, ny = u.y + vy * DT;
    if (ok(nx, ny)) {
        u.x = nx;
        u.y = ny;
    }
    else if (ok(nx, u.y))
        u.x = nx;
    else if (ok(u.x, ny))
        u.y = ny;
    if (sp > 5)
        turnTo(u, Math.atan2(vy, vx), 8);
    return false;
}
/** How close two units of one domain may sit: ships are drawn longer than their radius, so they keep more room. */
function spacing(u, o) {
    return UNITS[u.type].move === 'land' ? u.r + o.r + 4 : (u.r + o.r) * 1.1 + 6;
}
/**
 * A unit with no orders eases away from friends it overlaps, so a fleet at rest spreads out instead of piling into
 * one blob. Every third step per unit, a few pixels at a time, and never onto ground it cannot stand on.
 */
function settle(sim, u) {
    if ((sim.s.tick + u.id) % 3)
        return;
    const cls = sim.moveClass(u);
    const isLand = cls === 'land';
    let px = 0, py = 0;
    sim.near(u.x, u.y, 56, (o) => {
        if (o === u || o.team !== u.team || (UNITS[o.type].move === 'land') !== isLand)
            return;
        const minD = spacing(u, o) * 0.95;
        let sx = u.x - o.x, sy = u.y - o.y, sd = Math.hypot(sx, sy);
        if (sd >= minD)
            return;
        if (sd < 0.01) {
            const a = (u.id * 2.399) % (Math.PI * 2);
            sx = Math.cos(a);
            sy = Math.sin(a);
            sd = 1;
        } // exactly stacked
        const f = (minD - sd) / minD;
        px += (sx / sd) * f;
        py += (sy / sd) * f;
    });
    const len = Math.hypot(px, py);
    if (len < 0.05)
        return;
    const stepLen = Math.min(3, len * 3);
    const nx = u.x + (px / len) * stepLen, ny = u.y + (py / len) * stepLen;
    const m = sim.map;
    if (canStandAt(m, cls, nx, ny) && !m.block[tileIdx(m, nx, ny)]) {
        u.x = nx;
        u.y = ny;
    }
}
/**
 * How much of u's gunfire bears on t from where u points (RTS review item 10): a broadside ship gives full weight
 * with t within 40 degrees of either beam and 40% from its chasers with t within 25 degrees of bow or stern, and
 * nothing in between; a bow-gun ship only ahead; anything else any way.
 */
function arcFactor(u, t) {
    const guns = UNITS[u.type].guns ?? 'all';
    if (guns === 'all')
        return 1;
    let rel = Math.atan2(t.y - u.y, t.x - u.x) - u.angle;
    while (rel > Math.PI)
        rel -= Math.PI * 2;
    while (rel < -Math.PI)
        rel += Math.PI * 2;
    const off = Math.abs(rel); // 0 dead ahead, PI dead astern
    if (guns === 'bow')
        return off <= 0.52 ? 1 : 0;
    if (Math.abs(off - Math.PI / 2) <= 0.7)
        return 1;
    if (off <= 0.44 || off >= Math.PI - 0.44)
        return 0.4;
    return 0;
}
/** Turn u to bring its guns to bear on t: a broadside ship lays its nearer side to t; others point at it. */
function aim(u, t) {
    const b = Math.atan2(t.y - u.y, t.x - u.x);
    if ((UNITS[u.type].guns ?? 'all') !== 'broadside') {
        turnTo(u, b, 6);
        return;
    }
    const near = (x) => { let d = x - u.angle; while (d > Math.PI)
        d -= Math.PI * 2; while (d < -Math.PI)
        d += Math.PI * 2; return Math.abs(d); };
    const port = b + Math.PI / 2, starboard = b - Math.PI / 2;
    turnTo(u, near(port) < near(starboard) ? port : starboard, 3.5);
}
function turnTo(u, ta, rate) {
    let diff = ta - u.angle;
    while (diff > Math.PI)
        diff -= Math.PI * 2;
    while (diff < -Math.PI)
        diff += Math.PI * 2;
    u.angle += diff * Math.min(1, DT * rate);
}
// ---- helpers -------------------------------------------------------------------------------------------------
function inRange(u, t, extra = 0) {
    const d = UNITS[u.type];
    const dist = Math.hypot(t.x - u.x, t.y - u.y);
    // a building's blocked tiles keep units a tile off its walls: give them that tile of reach
    const slack = 'queue' in t ? 20 : 0;
    if (d.suicide)
        return dist <= u.r + t.r + 16 + slack;
    return dist <= d.range + t.r + extra + slack && (!d.minRange || dist >= d.minRange);
}
function armed(u) { const d = UNITS[u.type]; return d.damage > 0 && (d.range > 0 || d.suicide); }
/** Targets a unit found it could not get in range of: left alone for 20 s so it does not sit there forever. */
const outOfReach = new WeakMap();
function giveUp(sim, u, id) {
    let m = outOfReach.get(u);
    if (!m) {
        m = new Map();
        outOfReach.set(u, m);
    }
    m.set(id, sim.s.time + 20);
}
function ignored(sim, u, id) {
    const t = outOfReach.get(u)?.get(id);
    return t !== undefined && t > sim.s.time;
}
function pickTarget(sim, u, radius) {
    // at night a ship can only fire on what it can see
    if (sim.s.mission.night)
        radius = Math.min(radius, sim.visionOf(u.team, UNITS[u.type].vision));
    // Prefer whoever is shooting at us, then the nearest foe, then the nearest foe building
    const last = u.lastHitBy ? sim.get(u.lastHitBy) : undefined;
    if (last && last.hp > 0 && last.team !== u.team && sim.s.time - u.lastHitAt < 4 && Math.hypot(last.x - u.x, last.y - u.y) <= radius + last.r && !ignored(sim, u, last.id))
        return last;
    const canHitLand = UNITS[u.type].range > 20 || UNITS[u.type].move === 'land';
    const f = sim.nearestFoe(u.team, u.x, u.y, radius, (o) => (canHitLand || UNITS[o.type].move !== 'land') && !ignored(sim, u, o.id));
    if (f)
        return f;
    const b = sim.nearestFoeBuilding(u.team, u.x, u.y, radius);
    return b && !ignored(sim, u, b.id) ? b : null;
}
/** Close on t; if u cannot get any nearer and t is still out of range, give up on it for a while. */
function closeOn(sim, u, t) {
    const d = UNITS[u.type];
    const stuck = moveToward(sim, u, t.x, t.y, Math.max(8, (d.suicide ? 0 : d.range) + t.r - 12));
    if (stuck && !inRange(u, t))
        giveUp(sim, u, t.id);
}
function fire(sim, u, t, weight = 1) {
    const d = UNITS[u.type];
    if (d.suicide) {
        sim.emit({ t: 'sfx', s: 'boom', x: u.x, y: u.y });
        sim.emit({ t: 'fx', fx: 'blast', x: u.x, y: u.y, r: d.splash });
        const dmg = d.damage * sim.gunsMult(u.team);
        sim.near(u.x, u.y, d.splash || 100, (o) => { if (o.team !== u.team && Math.hypot(o.x - u.x, o.y - u.y) <= (d.splash || 100))
            sim.damage(o, dmg, d.kind, u.id, u.team); });
        for (const b of sim.s.buildings)
            if (b.team !== u.team && Math.hypot(b.x - u.x, b.y - u.y) <= (d.splash || 100) + 10)
                sim.damage(b, dmg, d.kind, u.id, u.team);
        u.hp = 0;
        return;
    }
    u.cooldown = d.cd;
    let dmg = d.damage * sim.gunsMult(u.team) * weight;
    if (u.broadside > 0) {
        dmg *= 2;
        u.broadside--;
    }
    if (d.move === 'land') {
        // troops: musket ball or pike, no flight time worth drawing
        sim.emit({ t: 'sfx', s: d.range > 30 ? 'musket' : 'clash', x: u.x, y: u.y });
    }
    else
        sim.emit({ t: 'sfx', s: 'cannon', x: u.x, y: u.y, size: u.r });
    // the flash where the guns are: the side facing t for a broadside, else the bow
    const side = weight === 1 && UNITS[u.type].guns === 'broadside';
    const fa = side ? Math.atan2(t.y - u.y, t.x - u.x) : u.angle;
    if (d.move === 'land')
        sim.emit({ t: 'fx', fx: 'spark', x: u.x + Math.cos(fa) * u.r * 0.7, y: u.y + Math.sin(fa) * u.r * 0.7 });
    else
        sim.emit({ t: 'fx', fx: 'fire', x: u.x, y: u.y, tx: t.x, ty: t.y, a: u.angle, k: side ? 'side' : 'bow', text: u.type, r: u.r, color: u.team });
    sim.s.projectiles.push({
        x: u.x, y: u.y, tx: t.x, ty: t.y, targetId: t.id, dmg, kind: d.kind, splash: d.splash || 0,
        speed: d.kind === 'siege' ? 260 : d.move === 'land' ? 600 : 320, team: u.team, from: u.id, arc: d.kind === 'siege' ? 1 : 0,
    });
}
function shift(u) { u.orders.shift(); u.crew = null; }
/**
 * The tile u should head for to get within `reach` of (x, y): of the tiles in reach that u can stand on, the one
 * cheapest to sail to from where u is (weighted toward the target by `pull`). undefined = try next step (search
 * ration spent); null = nothing in reach can be reached.
 */
const approachCache = new WeakMap();
export function approach(sim, u, x, y, reach, pull = 0.5) {
    const m = sim.map;
    const cls = sim.moveClass(u);
    const ui = tileIdx(m, u.x, u.y);
    const key = Math.round(x) + ',' + Math.round(y) + ',' + reach + ',' + m.version;
    const c = approachCache.get(u);
    if (c && c.key === key)
        return 'none' in c ? null : c;
    const from = sim.router.nearestPassable(cls, ui, 3);
    const f = sim.router.field(cls, from);
    if (!f)
        return undefined;
    const R = Math.ceil(reach / TILE) + 1, cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
    let best = -1, bd = Infinity;
    for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
            const tx = cx + dx, ty = cy + dy;
            if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h)
                continue;
            const i = ty * m.w + tx;
            const d = f.dist[i];
            if (!Number.isFinite(d))
                continue;
            const ex = tx * TILE + TILE / 2 - x, ey = ty * TILE + TILE / 2 - y, e = Math.hypot(ex, ey);
            if (e > reach)
                continue;
            const score = d + pull * e / TILE;
            if (score < bd) {
                bd = score;
                best = i;
            }
        }
    if (best < 0) {
        approachCache.set(u, { key, none: true });
        return null;
    }
    const out = { key, ...centreOf(m, best) };
    approachCache.set(u, out);
    return out;
}
/** Go to within `reach` of (x, y). 'there' when in reach, 'going', or 'stuck' when it cannot be reached. */
function goNear(sim, u, x, y, reach, pull = 0.5) {
    if (Math.hypot(x - u.x, y - u.y) <= reach)
        return 'there';
    const a = approach(sim, u, x, y, reach, pull);
    if (a === undefined)
        return 'going';
    if (a === null)
        return 'stuck';
    if (moveToward(sim, u, a.x, a.y, 6))
        return Math.hypot(x - u.x, y - u.y) <= reach + TILE ? 'there' : 'stuck';
    return 'going';
}
// ---- workers -------------------------------------------------------------------------------------------------
function doHarvest(sim, u, o) {
    const s = sim.s;
    if (u.cargo >= sim.cargoMax(u) || (u.cargo > 0 && u.cargoType !== o.res)) {
        u.crew = null;
        u.orders.unshift({ k: 'return', res: u.cargoType });
        return;
    }
    u.cargoType = o.res;
    if (o.res === 'bullion') {
        u.crew = null;
        let sh = s.shoals.find((x) => x.id === o.id && x.bullion > 0);
        if (!sh) {
            let best = null, bd = Infinity;
            for (const x of s.shoals)
                if (x.bullion > 0) {
                    const d = Math.hypot(x.x - u.x, x.y - u.y);
                    if (d < bd && d < 600) {
                        bd = d;
                        best = x;
                    }
                }
            if (!best) {
                if (u.cargo > 0)
                    u.orders[0] = { k: 'return', res: 'bullion' };
                else
                    shift(u);
                return;
            }
            sh = best;
            o.id = best.id;
        }
        const g = goNear(sim, u, sh.x, sh.y, sh.r + u.r + 16);
        if (g === 'stuck') {
            shift(u);
            return;
        }
        if (g === 'there') {
            u.workTimer += DT;
            if (u.workTimer >= 0.45) {
                u.workTimer = 0;
                const take = Math.min(5, sh.bullion, sim.cargoMax(u) - u.cargo);
                sh.bullion -= take;
                u.cargo += take;
                sim.emit({ t: 'sfx', s: 'chink', x: u.x, y: u.y });
                sim.emit({ t: 'fx', fx: 'bundle', x: sh.x, y: sh.y, tx: u.x, ty: u.y, color: '#f3d485' });
                if (u.cargo >= sim.cargoMax(u) || sh.bullion <= 0)
                    u.orders.unshift({ k: 'return', res: 'bullion' });
            }
        }
        return;
    }
    let tr = sim.treeById.get(o.id);
    if (!tr || tr.timber <= 0) {
        const n = sim.nearestTree(u.x, u.y);
        if (!n || Math.hypot(n.x - u.x, n.y - u.y) > 900) {
            u.crew = null;
            if (u.cargo > 0)
                u.orders[0] = { k: 'return', res: 'timber' };
            else
                shift(u);
            return;
        }
        tr = n;
        o.id = n.id;
    }
    let atLanding = Boolean(u.crew);
    if (!atLanding) {
        const a = approach(sim, u, tr.x, tr.y, 6 * TILE, 3);
        if (a === null) {
            skipTree(sim, u, tr.id);
            return;
        }
        if (a)
            atLanding = moveToward(sim, u, a.x, a.y, 8) || Math.hypot(u.x - a.x, u.y - a.y) < 12;
    }
    if (atLanding) {
        if (!u.crew) {
            u.crew = { phase: 'to_tree', x: u.x, y: u.y, carrying: 0, chops: 0, swing: 0 };
            sim.emit({ t: 'fx', fx: 'ring', x: u.x, y: u.y });
        }
        const c = u.crew;
        const cs = 62;
        if (c.phase === 'to_tree') {
            const dx = tr.x - c.x, dy = tr.y - c.y, d = Math.hypot(dx, dy);
            if (d <= tr.r + 7) {
                c.phase = 'chop';
                c.chops = 0;
                c.swing = 0;
            }
            else {
                c.x += (dx / d) * cs * DT;
                c.y += (dy / d) * cs * DT;
            }
        }
        else if (c.phase === 'chop') {
            const prev = c.swing;
            c.swing += DT * 7.5;
            if (Math.floor(c.swing / Math.PI) > Math.floor(prev / Math.PI)) {
                c.chops++;
                sim.emit({ t: 'sfx', s: 'chop', x: tr.x, y: tr.y });
                sim.emit({ t: 'fx', fx: 'chop', x: tr.x, y: tr.y, r: tr.id });
                if (c.chops >= 3) {
                    const take = Math.min(5, tr.timber, sim.cargoMax(u) - u.cargo);
                    tr.timber -= take;
                    c.carrying = take;
                    c.phase = 'to_ship';
                }
            }
        }
        else {
            const dx = u.x - c.x, dy = u.y - c.y, d = Math.hypot(dx, dy);
            if (d <= u.r + 5) {
                if (c.carrying > 0) {
                    u.cargo += c.carrying;
                    sim.emit({ t: 'fx', fx: 'float', x: u.x, y: u.y - 14, text: '+' + c.carrying + ' 🪵' });
                    c.carrying = 0;
                }
                if (u.cargo >= sim.cargoMax(u) || tr.timber <= 0) {
                    u.crew = null;
                    if (u.cargo >= sim.cargoMax(u))
                        u.orders.unshift({ k: 'return', res: 'timber' });
                }
                else
                    c.phase = 'to_tree';
            }
            else {
                c.x += (dx / d) * cs * 0.88 * DT;
                c.y += (dy / d) * cs * 0.88 * DT;
            }
        }
    }
}
/** A tree this worker cannot reach: try the next nearest one it can. */
const unreachableTrees = new WeakMap();
function skipTree(sim, u, id) {
    let set = unreachableTrees.get(u);
    if (!set) {
        set = new Set();
        unreachableTrees.set(u, set);
    }
    set.add(id);
    let best = null, bd = Infinity;
    for (const t of sim.s.trees) {
        if (t.timber <= 0 || set.has(t.id))
            continue;
        const d = Math.hypot(t.x - u.x, t.y - u.y);
        if (d < bd) {
            bd = d;
            best = t;
        }
    }
    const o = u.orders[0];
    if (best && o && o.k === 'harvest')
        o.id = best.id;
    else
        shift(u);
}
function doReturn(sim, u) {
    const drops = sim.s.buildings.filter((b) => b.team === u.team && b.complete && BUILDINGS[b.type]?.dropoff)
        .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
    let b = null, g = 'stuck';
    for (const d of drops) {
        g = goNear(sim, u, d.x, d.y, d.r + u.r + 22);
        if (g !== 'stuck') {
            b = d;
            break;
        }
    }
    if (!b) {
        shift(u);
        return;
    }
    if (g === 'there') {
        if (u.cargo > 0) {
            const ts = sim.team(u.team);
            if (u.cargoType === 'bullion') {
                ts.bullion += u.cargo;
                ts.totalBullion += u.cargo;
            }
            else {
                ts.timber += u.cargo;
                ts.totalTimber += u.cargo;
            }
            if (u.team === 'player') {
                sim.emit({ t: 'fx', fx: 'deposit', x: u.x, y: u.y, tx: b.x, ty: b.y, color: u.cargoType === 'bullion' ? '#f3d485' : '#b87d3e' });
                sim.emit({ t: 'fx', fx: 'float', x: b.x, y: b.y - 26, text: '+' + u.cargo + (u.cargoType === 'bullion' ? ' 🪙' : ' 🪵') });
                sim.emit({ t: 'sfx', s: 'deposit' });
            }
            u.cargo = 0;
        }
        shift(u);
    }
}
function doBuild(sim, u, id) {
    const b = sim.building(id);
    if (!b || b.complete || b.hp <= 0) {
        shift(u);
        return;
    }
    const g = goNear(sim, u, b.x, b.y, b.r + u.r + 26);
    if (g === 'stuck') {
        shift(u);
        if (u.team === 'player')
            sim.toast('Cannot reach ' + b.name + '.');
        return;
    }
    if (g === 'there') {
        const d = BUILDINGS[b.type];
        const before = b.progress;
        b.progress = Math.min(1, b.progress + DT / Math.max(4, d.time));
        b.hp = Math.min(b.maxHp, b.hp + (b.progress - before) * b.maxHp);
        u.workTimer += DT;
        if (u.workTimer >= 0.45) {
            u.workTimer = 0;
            sim.emit({ t: 'sfx', s: 'build', x: b.x, y: b.y });
            sim.emit({ t: 'fx', fx: 'spark', x: b.x + (sim.rand() - 0.5) * 28, y: b.y + (sim.rand() - 0.5) * 24 });
        }
        turnTo(u, Math.atan2(b.y - u.y, b.x - u.x), 4);
        if (b.progress >= 1)
            completeBuilding(sim, b);
    }
}
export function completeBuilding(sim, b) {
    if (b.complete)
        return;
    b.complete = true;
    b.progress = 1;
    b.hp = Math.max(b.hp, b.maxHp * 0.98);
    const ts = sim.team(b.team);
    ts.built[b.type] = (ts.built[b.type] || 0) + 1;
    if (b.team === 'player') {
        sim.toast(b.name + ' completed!');
        sim.emit({ t: 'sfx', s: 'fanfare' });
    }
    sim.hook('buildingComplete', b);
}
function doRepair(sim, u, id) {
    const t = sim.get(id);
    if (!t || t.hp <= 0 || t.hp >= t.maxHp || t.team !== u.team || ('complete' in t && !t.complete)) {
        shift(u);
        return;
    }
    const g = goNear(sim, u, t.x, t.y, t.r + u.r + 26);
    if (g === 'stuck') {
        shift(u);
        return;
    }
    if (g === 'there') {
        const ts = sim.team(u.team);
        const hp = 15 * DT;
        u.workTimer += hp / 4; // one timber per four hull
        if (u.workTimer >= 1) {
            if (ts.timber < 1) {
                shift(u);
                if (u.team === 'player')
                    sim.toast('Repairs stopped: no timber.');
                return;
            }
            ts.timber -= 1;
            u.workTimer -= 1;
        }
        t.hp = Math.min(t.maxHp, t.hp + hp);
        if (sim.s.tick % 12 === 0) {
            sim.emit({ t: 'fx', fx: 'spark', x: t.x + (sim.rand() - 0.5) * 20, y: t.y + (sim.rand() - 0.5) * 20 });
            sim.emit({ t: 'sfx', s: 'build', x: t.x, y: t.y });
        }
    }
}
// ---- troops and transports -----------------------------------------------------------------------------------
function doBoard(sim, u, id) {
    const tr = sim.unit(id);
    if (!tr || tr.hp <= 0 || tr.team !== u.team || tr.passengers.length >= (UNITS[tr.type].carry || 0)) {
        shift(u);
        return;
    }
    if (Math.hypot(tr.x - u.x, tr.y - u.y) <= tr.r + u.r + 44) {
        u.orders = [];
        u.crew = null;
        tr.passengers.push(u);
        u.hp = Math.max(1, u.hp);
        sim.s.units = sim.s.units.filter((x) => x !== u);
        sim.byId.delete(u.id);
        sim.emit({ t: 'fx', fx: 'ring', x: tr.x, y: tr.y });
        sim.emit({ t: 'sfx', s: 'board' });
    }
    else
        moveToward(sim, u, tr.x, tr.y, tr.r + u.r + 30);
}
function doUnload(sim, u, o) {
    if (!u.passengers.length) {
        shift(u);
        return;
    }
    // Find the water tile nearest the target that touches land; sail there, then put everyone ashore.
    const m = sim.map;
    const goalLand = sim.router.nearestPassable('land', tileIdx(m, o.x, o.y), 10);
    const g = centreOf(m, goalLand);
    const near = sim.router.nearestPassable('small', goalLand, 6);
    const nc = centreOf(m, near);
    const arrived = moveToward(sim, u, nc.x, nc.y, 26) || Math.hypot(u.x - g.x, u.y - g.y) < 70;
    if (!arrived)
        return;
    // land each passenger on a free land tile near the ship
    const out = u.passengers.splice(0);
    let k = 0;
    for (const p of out) {
        const li = sim.router.nearestPassable('land', tileIdx(m, u.x + Math.cos(k * 1.3) * 30, u.y + Math.sin(k * 1.3) * 30), 6);
        const c = centreOf(m, li);
        p.x = p.px = c.x + ((k % 3) - 1) * 9;
        p.y = p.py = c.y + (Math.floor(k / 3) - 0.5) * 9;
        if (!sim.standOk('land', p.x, p.y)) {
            p.x = p.px = c.x;
            p.y = p.py = c.y;
        }
        p.orders = [{ k: 'move', x: g.x + ((k % 3) - 1) * 20, y: g.y + (Math.floor(k / 3) - 0.5) * 20 }];
        sim.s.units.push(p);
        sim.byId.set(p.id, p);
        k++;
    }
    sim.emit({ t: 'sfx', s: 'land' });
    if (u.team === 'player')
        sim.toast(out.length + ' troops landed.');
    shift(u);
}
function doGarrison(sim, u, id) {
    const f = sim.building(id);
    const cap = f ? BUILDINGS[f.type].garrison || 0 : 0;
    if (!f || !f.complete || f.team !== u.team || f.garrison.length >= cap) {
        shift(u);
        return;
    }
    if (Math.hypot(f.x - u.x, f.y - u.y) <= f.r + u.r + 24) {
        u.orders = [];
        f.garrison.push(u);
        sim.s.units = sim.s.units.filter((x) => x !== u);
        sim.byId.delete(u.id);
        sim.emit({ t: 'sfx', s: 'board' });
    }
    else
        moveToward(sim, u, f.x, f.y, f.r + u.r + 16);
}
// ---- one unit ------------------------------------------------------------------------------------------------
function updateUnit(sim, u) {
    const s = sim.s;
    const d = UNITS[u.type];
    u.px = u.x;
    u.py = u.y;
    if (u.cooldown > 0)
        u.cooldown -= DT;
    if (u.abilityCd > 0)
        u.abilityCd = Math.max(0, u.abilityCd - DT);
    if (u.ability2Cd > 0)
        u.ability2Cd = Math.max(0, u.ability2Cd - DT);
    // Workers under fire run for home, then carry on
    if (d.worker && s.time - u.lastHitAt < 0.2 && s.time - u.fleeAt > 6) {
        const home = sim.nearestDropoff(u.team, u.x, u.y);
        if (home) {
            u.fleeAt = s.time;
            u.crew = null;
            u.orders.unshift({ k: 'move', x: home.x + (sim.rand() - 0.5) * 40, y: home.y + (sim.rand() - 0.5) * 40 });
        }
    }
    let o = u.orders[0];
    // Idle armed units react: aggressive ones engage what they see, defensive ones answer fire
    if (!o && armed(u) && u.stance !== 'hold') {
        const radius = u.stance === 'aggressive' ? Math.max(d.range + 40, sim.visionOf(u.team, d.vision) * 0.85) : d.range + 140;
        const t = u.stance === 'aggressive' ? pickTarget(sim, u, radius)
            : (u.lastHitBy && s.time - u.lastHitAt < 3 ? (sim.get(u.lastHitBy) ?? null) : null);
        if (t && t.hp > 0 && t.team !== u.team) {
            o = { k: 'attack', id: t.id, auto: true, lx: u.x, ly: u.y };
            u.orders.push(o);
        }
    }
    if (o)
        switch (o.k) {
            case 'move':
                if (moveToward(sim, u, o.x, o.y, 10, o.pace))
                    shift(u);
                break;
            case 'attack_move': {
                const t = armed(u) ? pickTarget(sim, u, Math.max(d.range + 90, 180)) : null;
                if (t) {
                    if (!inRange(u, t))
                        closeOn(sim, u, t);
                    else
                        aim(u, t);
                }
                else if (moveToward(sim, u, o.x, o.y, 14, o.pace))
                    shift(u);
                break;
            }
            case 'attack': {
                const t = sim.get(o.id);
                if (!t || t.hp <= 0 || t.team === u.team || (u.team === 'player' && !sim.visible(t.x, t.y) && !o.auto && Math.hypot(t.x - u.x, t.y - u.y) > 400)) {
                    shift(u);
                    break;
                }
                if (o.auto && o.lx !== undefined && o.ly !== undefined) {
                    const leash = u.stance === 'aggressive' ? 360 : 180;
                    if (Math.hypot(u.x - o.lx, u.y - o.ly) > leash) {
                        const lx = o.lx, ly = o.ly;
                        shift(u);
                        if (u.stance === 'defensive')
                            u.orders.unshift({ k: 'move', x: lx, y: ly });
                        break;
                    }
                }
                if (d.minRange && Math.hypot(t.x - u.x, t.y - u.y) < d.minRange + t.r) {
                    const a = Math.atan2(u.y - t.y, u.x - t.x);
                    moveToward(sim, u, u.x + Math.cos(a) * 80, u.y + Math.sin(a) * 80, 4);
                }
                else if (!inRange(u, t)) {
                    if (u.stance === 'hold') {
                        shift(u);
                        break;
                    }
                    const stuck = moveToward(sim, u, t.x, t.y, Math.max(8, (d.suicide ? 0 : d.range) + t.r - 12));
                    if (stuck && !inRange(u, t)) {
                        giveUp(sim, u, t.id);
                        shift(u);
                    } // cannot get closer (inland target, other sea)
                }
                else
                    aim(u, t);
                break;
            }
            case 'patrol': {
                const t = armed(u) ? pickTarget(sim, u, Math.max(d.range + 60, 170)) : null;
                if (t) {
                    if (!inRange(u, t))
                        closeOn(sim, u, t);
                    else
                        aim(u, t);
                }
                else {
                    const gx = o.leg ? o.bx : o.ax, gy = o.leg ? o.by : o.ay;
                    if (moveToward(sim, u, gx, gy, 18))
                        o.leg = o.leg ? 0 : 1;
                }
                break;
            }
            case 'hold': {
                // holding its place, a ship may still turn to bring its guns to bear
                const t = armed(u) ? pickTarget(sim, u, d.range + 20) : null;
                if (t && inRange(u, t))
                    aim(u, t);
                break;
            }
            case 'guard': {
                let intr = null;
                sim.near(o.x, o.y, o.r, (x) => { if (!intr && x.team !== u.team && x.hp > 0 && Math.hypot(x.x - o.x, x.y - o.y) <= o.r)
                    intr = x; });
                const ti = intr;
                if (ti && !ignored(sim, u, ti.id)) {
                    if (!inRange(u, ti))
                        closeOn(sim, u, ti);
                    else
                        aim(u, ti);
                }
                else if (Math.hypot(o.x - u.x, o.y - u.y) > 14)
                    moveToward(sim, u, o.x, o.y, 10);
                break;
            }
            case 'raid': {
                let best = null, bd = Infinity;
                for (const b of s.buildings)
                    if (b.team !== u.team) {
                        const dd = Math.hypot(b.x - u.x, b.y - u.y);
                        if (dd < bd) {
                            bd = dd;
                            best = b;
                        }
                    }
                if (!best) {
                    shift(u);
                    break;
                }
                u.orders[0] = { k: 'attack_move', x: best.x, y: best.y };
                break;
            }
            case 'harvest':
                doHarvest(sim, u, o);
                break;
            case 'return':
                doReturn(sim, u);
                break;
            case 'build':
                doBuild(sim, u, o.id);
                break;
            case 'repair':
                doRepair(sim, u, o.id);
                break;
            case 'board':
                doBoard(sim, u, o.id);
                break;
            case 'unload':
                doUnload(sim, u, o);
                break;
            case 'garrison':
                doGarrison(sim, u, o.id);
                break;
        }
    if (u.orders[0]?.k !== 'harvest')
        u.crew = null;
    if (!u.orders.length)
        settle(sim, u);
    // Fire at whatever is in range (the explicit target first)
    if (armed(u) && u.cooldown <= 0 && u.hp > 0) {
        const cur = u.orders[0];
        let t = null;
        if (cur && cur.k === 'attack') {
            const x = sim.get(cur.id);
            if (x && x.hp > 0 && x.team !== u.team && inRange(u, x))
                t = x;
        }
        if (!t) {
            const r = d.suicide ? u.r + 30 : d.range + 24; // the same reach inRange allows at walls
            const c = pickTarget(sim, u, r);
            if (c && inRange(u, c))
                t = c;
        }
        // the guns fire only where they bear; a fireship rams whatever way it points
        const weight = t && !d.suicide ? arcFactor(u, t) : 1;
        if (t && weight > 0)
            fire(sim, u, t, weight);
    }
}
// ---- buildings -------------------------------------------------------------------------------------------------
function finishQueueItem(sim, b) {
    const job = b.queue.shift();
    b.timer = 0;
    const ts = sim.team(b.team);
    if (job.kind === 'research') {
        const up = UPGRADES[job.id];
        ts.upgrades[job.id] = 1;
        if (up.turnsInto) {
            const nd = BUILDINGS[up.turnsInto];
            const frac = b.hp / b.maxHp;
            setBlock(sim.map, b, false);
            b.type = up.turnsInto;
            b.maxHp = nd.hp;
            b.hp = Math.round(nd.hp * frac);
            b.r = nd.r;
            b.name = sim.buildingName(b.type, b.team);
            setBlock(sim.map, b, true);
        }
        if (job.id === 'hull1' || job.id === 'hull2') {
            for (const u of sim.s.units)
                if (u.team === b.team && UNITS[u.type].move !== 'land') {
                    const nm = sim.maxHpOf(u.type, b.team);
                    u.hp += nm - u.maxHp;
                    u.maxHp = nm;
                }
        }
        if (b.team === 'player') {
            sim.toast(up.name + ' complete.');
            sim.emit({ t: 'sfx', s: 'fanfare' });
        }
        sim.hook('researchComplete', job.id);
        return;
    }
    const cls = UNITS[job.type].move;
    const p = sim.spawnPointNear(b, cls);
    const u = sim.spawnUnit(job.type, p.x, p.y, b.team);
    u.angle = Math.atan2(u.y - b.y, u.x - b.x);
    ts.trained[job.type] = (ts.trained[job.type] || 0) + 1;
    if (b.team === 'player') {
        sim.emit({ t: 'sfx', s: 'launch' });
        sim.toast(sim.unitName(job.type, 'player') + ' ready.');
        if (b.rally) {
            if (UNITS[job.type].worker && b.rally.mode === 'timber') {
                const t = sim.nearestTree(b.rally.x, b.rally.y);
                if (t)
                    u.orders.push({ k: 'harvest', id: t.id, res: 'timber' });
            }
            else if (UNITS[job.type].worker && b.rally.mode === 'bullion') {
                u.orders.push({ k: 'harvest', id: b.rally.targetId, res: 'bullion' });
            }
            else
                u.orders.push({ k: 'move', x: b.rally.x, y: b.rally.y });
        }
        else if (UNITS[job.type].worker) {
            const t = sim.nearestTree(u.x, u.y);
            if (t)
                u.orders.push({ k: 'harvest', id: t.id, res: 'timber' });
        }
    }
    else
        commanderSpawned(sim, u, b);
    sim.hook('unitTrained', u);
}
function updateBuilding(sim, b) {
    const d = BUILDINGS[b.type];
    if (!b.complete) {
        if (b.selfBuild) {
            b.progress = Math.min(1, b.progress + DT / Math.max(8, d.time * 1.4));
            b.hp = Math.min(b.maxHp, Math.max(b.hp, b.progress * b.maxHp));
            if (b.progress >= 1)
                completeBuilding(sim, b);
        }
        return;
    }
    if (b.queue.length) {
        b.timer += DT;
        if (b.timer >= b.queue[0].time)
            finishQueueItem(sim, b);
    }
    if (d.heal) {
        if (sim.s.tick % 15 === 0)
            sim.near(b.x, b.y, b.r + 70, (u) => { if (u.team === b.team && u.hp < u.maxHp && UNITS[u.type].move !== 'land')
                u.hp = Math.min(u.maxHp, u.hp + (d.heal || 0) * 0.5); });
    }
    if (d.range > 0) {
        if (b.cooldown > 0)
            b.cooldown -= DT;
        else {
            const foe = sim.nearestFoe(b.team, b.x, b.y, d.range);
            if (foe) {
                let dmg = d.damage * sim.gunsMult(b.team);
                for (const g of b.garrison)
                    dmg += UNITS[g.type].damage * 0.8;
                b.cooldown = d.cd;
                sim.emit({ t: 'sfx', s: 'cannon', x: b.x, y: b.y, size: 18 });
                sim.emit({ t: 'fx', fx: 'fire', x: b.x, y: b.y, tx: foe.x, ty: foe.y, a: Math.atan2(foe.y - b.y, foe.x - b.x), k: 'fort', text: b.type, r: b.r, color: b.team });
                sim.s.projectiles.push({ x: b.x, y: b.y, tx: foe.x, ty: foe.y, targetId: foe.id, dmg, kind: d.kind, splash: d.splash || 0, speed: 330, team: b.team, from: b.id, arc: 0 });
            }
        }
    }
}
// ---- projectiles, deaths -------------------------------------------------------------------------------------
function updateProjectiles(sim) {
    const ps = sim.s.projectiles;
    for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        const t = sim.get(p.targetId);
        if (t && t.hp > 0) {
            p.tx = t.x;
            p.ty = t.y;
        }
        const dx = p.tx - p.x, dy = p.ty - p.y, dd = Math.hypot(dx, dy);
        const stepLen = p.speed * DT;
        if (dd <= Math.max(14, stepLen)) {
            // what the shot struck, for the screen: a ship, stone, troops, or the open sea when its mark went down first
            const struck = !t || t.hp <= 0 ? 'water' : !('orders' in t) ? 'stone' : UNITS[t.type].move === 'land' ? 'troop' : 'hull';
            if (t && t.hp > 0)
                sim.damage(t, p.dmg, p.kind, p.from, p.team);
            if (p.splash > 0) {
                sim.near(p.tx, p.ty, p.splash, (o) => { if (o !== t && o.team !== p.team && Math.hypot(o.x - p.tx, o.y - p.ty) <= p.splash)
                    sim.damage(o, p.dmg * 0.5, p.kind, p.from, p.team); });
                for (const b of sim.s.buildings)
                    if (b !== t && b.team !== p.team && Math.hypot(b.x - p.tx, b.y - p.ty) <= p.splash + b.r)
                        sim.damage(b, p.dmg * 0.5, p.kind, p.from, p.team);
            }
            if (p.splash)
                sim.emit({ t: 'fx', fx: 'blast', x: p.tx, y: p.ty, r: p.splash });
            else
                sim.emit({ t: 'fx', fx: 'hit', x: p.tx, y: p.ty, k: struck, a: Math.atan2(dy, dx), color: p.team });
            ps.splice(i, 1);
        }
        else {
            p.x += (dx / dd) * stepLen;
            p.y += (dy / dd) * stepLen;
        }
    }
}
function bounty(sim, type, building) {
    if (building) {
        if (type === 'outpost')
            return [60, 80];
        const d = BUILDINGS[type];
        return d ? [Math.round(d.costT * 0.2), Math.round(d.costB * 0.3 + 20)] : [0, 20];
    }
    const d = UNITS[type];
    if (type === 'patrol' || type === 'skiff')
        return [0, 35];
    return d ? [0, Math.max(10, Math.round((d.costT + d.costB) * 0.15))] : [0, 10];
}
function cleanup(sim) {
    const s = sim.s;
    const pTeam = s.teams.player;
    let sunk = 0, gain = 0;
    const dead = s.units.filter((u) => u.hp <= 0);
    if (dead.length) {
        for (const u of dead) {
            sim.emit({ t: 'fx', fx: UNITS[u.type].move === 'land' ? 'fall' : 'sink', x: u.x, y: u.y, r: u.r, art: sim.artOf(u), color: u.team, text: u.type, tx: u.angle });
            if (!UNITS[u.type].suicide)
                sim.emit({ t: 'sfx', s: 'boom', x: u.x, y: u.y });
            if (u.team === 'enemy') {
                sunk++;
                s.stats.shipsSunk++;
                pTeam.sunk++;
                const [bt, bb] = bounty(sim, u.type, false);
                pTeam.bullion += bb;
                pTeam.totalBullion += bb;
                pTeam.timber += bt;
                gain += bb;
            }
            else {
                s.stats.shipsLost++;
                pTeam.lost++;
                s.teams.enemy.sunk++;
            }
            sim.hook('unitKilled', u);
        }
        s.units = s.units.filter((u) => u.hp > 0);
        if (sunk)
            sim.toast(sunk === 1 ? 'Enemy sunk! +' + gain + ' Bullion plundered.' : sunk + ' enemies sunk! +' + gain + ' Bullion plundered.');
    }
    const deadB = s.buildings.filter((b) => b.hp <= 0);
    for (const b of deadB) {
        sim.emit({ t: 'fx', fx: 'collapse', x: b.x, y: b.y, r: b.r });
        sim.emit({ t: 'sfx', s: 'boom', x: b.x, y: b.y });
        s.buildings = s.buildings.filter((x) => x !== b);
        sim.byId.delete(b.id);
        // refund nothing; garrison spills out
        for (const g of b.garrison) {
            const li = sim.router.nearestPassable('land', tileIdx(sim.map, b.x, b.y), 6);
            const c = centreOf(sim.map, li);
            g.x = g.px = c.x;
            g.y = g.py = c.y;
            g.orders = [];
            s.units.push(g);
        }
        b.garrison = [];
        // unblock
        setBlock(sim.map, b, false);
        if (b.team === 'enemy') {
            s.stats.buildingsRazed++;
            const [bt, bb] = bounty(sim, b.type, true);
            pTeam.timber += bt;
            pTeam.bullion += bb;
            pTeam.totalTimber += bt;
            pTeam.totalBullion += bb;
            sim.toast(b.name + ' razed! +' + bb + ' Bullion' + (bt ? ' & +' + bt + ' Timber' : '') + ' plundered.');
            s.commander.lost.push({ type: b.type, x: b.x, y: b.y, at: s.time });
        }
        else {
            s.stats.buildingsLost++;
            sim.toast(b.name + ' destroyed!');
            // refund what was still queued
            for (const q of b.queue)
                sim.refund('player', q.costT, q.costB);
        }
        sim.hook('buildingDestroyed', b);
    }
}
// ---- the step ----------------------------------------------------------------------------------------------------
export function step(sim) {
    const s = sim.s;
    sim.events.length = 0;
    if (s.outcome)
        return;
    s.tick++;
    s.time = s.tick / 30;
    sim.router.newStep();
    sim.rebuildIndex();
    runScript(sim);
    if (!s.wind || s.tick % 30 === 0)
        updateWind(sim);
    if (s.tick % 30 === 0)
        runCommander(sim);
    for (const b of s.buildings.slice())
        updateBuilding(sim, b);
    for (const u of s.units.slice())
        if (u.hp > 0 && sim.byId.has(u.id))
            updateUnit(sim, u);
    updateProjectiles(sim);
    for (let i = s.flares.length - 1; i >= 0; i--)
        if (s.flares[i].until <= s.time)
            s.flares.splice(i, 1);
    cleanup(sim);
    if (s.tick % 3 === 0)
        sim.updateFog();
    if (s.tick % 30 === 0)
        observe(sim);
}
export { inRange };
