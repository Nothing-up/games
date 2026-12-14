/** Drake's World: build a fresh game from a mission file. */
import { BUILDINGS, UNITS } from './defs.js';
import { FOREST, SAND, centreOf, footprint, isWaterTile, makeRng, tileIdx } from './map.js';
import { Sim } from './sim.js';
import { TILE } from './types.js';
export function objectiveId(o, i) { return o.id || 'obj' + (i + 1); }
/** Ground a start building can stand on: water by a shore (coast) or sand by the water (shore). */
function groundOk(sim, type, x, y) {
    const d = BUILDINGS[type];
    const m = sim.map;
    if (x - d.r < 4 || y - d.r < 4 || x + d.r > m.pw - 4 || y + d.r > m.ph - 4)
        return false;
    for (const i of footprint(m, x, y, d.r * 0.8)) {
        if (m.block[i])
            return false;
        const t = m.tiles[i];
        if (d.place === 'coast' ? !isWaterTile(t) : !(t === SAND || t === FOREST))
            return false;
    }
    for (const b of sim.s.buildings)
        if (Math.hypot(b.x - x, b.y - y) < b.r + d.r + 4)
            return false;
    return true;
}
/** Nearest spot to (x, y) where a start building fits; the mission's own spot when it already does. */
function settle(sim, type, x, y) {
    if (groundOk(sim, type, x, y))
        return { x, y };
    for (let r = 1; r <= 8; r++) {
        let best = null, bd = Infinity;
        for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== r)
                    continue;
                const nx = x + dx * TILE, ny = y + dy * TILE;
                if (groundOk(sim, type, nx, ny)) {
                    const d = dx * dx + dy * dy;
                    if (d < bd) {
                        bd = d;
                        best = { x: nx, y: ny };
                    }
                }
            }
        if (best)
            return best;
    }
    return { x, y };
}
export function createWorld(mission, difficulty = 'normal', seed = mission.map.seed ?? 1588) {
    const sim = new Sim(mission, difficulty, seed);
    const s = sim.s;
    const m = sim.map;
    const rand = makeRng(seed * 13 + 5);
    // Trees: one per forest spot, thinned by the island's tree count where the island set one
    const want = new Map();
    const islands = mission.map.islands || [];
    let totalWanted = 0;
    for (const isl of islands)
        if (!isl.bare)
            totalWanted += isl.trees ?? 12;
    for (const r of mission.map.rects || [])
        if (r.tile === 'forest')
            totalWanted += r.trees ?? r.w * r.h;
    const spots = m.forestSpots.slice();
    // shuffle deterministically
    for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const take = mission.map.rows ? spots.length : Math.min(spots.length, Math.max(totalWanted, 0));
    for (let i = 0; i < take; i++) {
        const sp = spots[i];
        want.set(sp.island, (want.get(sp.island) || 0) + 1);
        s.trees.push({
            id: s.nextId++, x: sp.x + (rand() - 0.5) * 14, y: sp.y + (rand() - 0.5) * 14,
            timber: 120, max: 120, r: 9 + rand() * 4, hue: 98 + Math.floor(rand() * 24),
        });
    }
    for (const t of s.trees)
        sim.treeById.set(t.id, t);
    for (const sh of mission.shoals || []) {
        const amt = Math.max(100, sh.bullion ?? 700);
        s.shoals.push({ id: s.nextId++, x: sh.x * TILE + 16, y: sh.y * TILE + 16, bullion: amt, max: amt, r: 23 });
    }
    for (const b of mission.buildings) {
        const team = b.team === 'enemy' ? 'enemy' : 'player';
        if (!BUILDINGS[b.type])
            continue;
        const p = settle(sim, b.type, b.x * TILE + 16, b.y * TILE + 16);
        sim.spawnBuilding(b.type, p.x, p.y, team, b.complete !== false, b.tag, b.name);
    }
    for (const sh of s.shoals) {
        if (!isWaterTile(m.tiles[tileIdx(m, sh.x, sh.y)])) {
            const c = centreOf(m, sim.router.nearestPassable('small', tileIdx(m, sh.x, sh.y), 8));
            sh.x = c.x;
            sh.y = c.y;
        }
    }
    for (const p of mission.units) {
        const team = p.team === 'enemy' ? 'enemy' : 'player';
        if (!UNITS[p.type])
            continue;
        const n = Math.max(1, Math.min(24, p.count ?? 1));
        for (let i = 0; i < n; i++) {
            const ox = (i % 3) * 0.9, oy = Math.floor(i / 3) * 0.9;
            const u = sim.spawnUnit(p.type, (p.x + ox) * TILE + 16, (p.y + oy) * TILE + 16, team, p.tag);
            if (p.stance)
                u.stance = p.stance;
            if (p.hull && p.hull > 0) {
                u.maxHp = Math.round(u.maxHp * p.hull);
                u.hp = u.maxHp;
            }
            const ord = p.order ?? (team === 'enemy' && UNITS[p.type].range > 0 ? 'guard' : 'idle');
            let o = null;
            if (ord === 'guard')
                o = { k: 'guard', x: u.x, y: u.y, r: 230 };
            else if (ord === 'hold')
                o = { k: 'hold' };
            else if (ord === 'raid')
                o = { k: 'raid' };
            else if (ord === 'patrol' && p.patrol) {
                const b = sim.pt(p.patrol);
                o = { k: 'patrol', ax: u.x, ay: u.y, bx: b.x, by: b.y, leg: 1 };
            }
            if (o)
                u.orders.push(o);
        }
    }
    s.objectives = mission.objectives.map((o, i) => ({ id: objectiveId(o, i), spec: o, state: 'active', hidden: Boolean(o.hidden), progress: 0 }));
    // Workers start harvesting? No: the player gives the first order. Enemy workers go to work.
    for (const u of s.units)
        if (u.team === 'enemy' && UNITS[u.type].worker) {
            const t = sim.nearestTree(u.x, u.y);
            if (t)
                u.orders.push({ k: 'harvest', id: t.id, res: 'timber' });
        }
    sim.rebuildIndex();
    sim.updateFog();
    return sim;
}
/** Problems in a mission file: names that do not exist, things placed on the wrong ground. Empty when sound. */
export function validateMission(m) {
    const out = [];
    const points = m.points || {}, areas = m.areas || {};
    const tags = new Set();
    for (const u of m.units) {
        if (!UNITS[u.type])
            out.push('unknown unit ' + u.type);
        if (u.tag)
            tags.add(u.tag);
    }
    for (const b of m.buildings) {
        if (!BUILDINGS[b.type])
            out.push('unknown building ' + b.type);
        if (b.tag)
            tags.add(b.tag);
    }
    const objIds = new Set(m.objectives.map(objectiveId));
    const spawnTags = new Set();
    for (const t of m.triggers || [])
        for (const d of t.do) {
            if ('spawn' in d && d.tag)
                spawnTags.add(d.tag);
            if ('objective_add' in d)
                objIds.add(objectiveId(d.objective_add, 999));
        }
    const ref = (r, what) => {
        if (typeof r === 'string' && !(r in points) && !(r in areas))
            out.push(what + ': no point or area "' + r + '"');
    };
    const tag = (t, what) => { if (!tags.has(t) && !spawnTags.has(t))
        out.push(what + ': no tag "' + t + '"'); };
    for (const o of m.objectives) {
        if ('area' in o)
            ref(o.area, 'objective');
        if ('tag' in o && o.tag)
            tag(o.tag, 'objective');
        if ((o.type === 'build' || o.type === 'train') && !BUILDINGS[o.target] && !UNITS[o.target])
            out.push('objective target ' + o.target);
    }
    for (const t of m.triggers || []) {
        const w = t.when;
        if ('enter' in w)
            ref(w.enter, 'trigger');
        if ('destroyed' in w)
            tag(String(w.destroyed), 'trigger');
        if ('hp_below' in w)
            tag(String(w.hp_below), 'trigger');
        if ('objective' in w && !objIds.has(String(w.objective)))
            out.push('trigger: no objective ' + w.objective);
        for (const d of t.do) {
            const dd = d;
            if ('spawn' in dd) {
                ref(dd.at, 'spawn');
                ref(dd.to, 'spawn');
                for (const sp of dd.spawn)
                    if (!UNITS[sp.type])
                        out.push('spawn: unknown unit ' + sp.type);
            }
            if ('order' in dd && !('spawn' in dd)) {
                tag(String(dd.order), 'order');
                ref(dd.move, 'order');
                ref(dd.attack_move, 'order');
            }
            if ('reveal' in dd)
                ref(dd.reveal, 'reveal');
            if ('camera' in dd)
                ref(dd.camera, 'camera');
            for (const k of ['objective_done', 'objective_fail', 'objective_reveal'])
                if (k in dd && !objIds.has(String(dd[k])))
                    out.push(k + ': no objective ' + dd[k]);
        }
    }
    for (const l of m.lose || [])
        if (l.type === 'lose_tag')
            tag(l.tag, 'lose');
    const c = m.commander;
    if (c) {
        ref(c.attack?.rally, 'commander');
        ref(c.attack?.target, 'commander');
        for (const t of c.build || [])
            if (!UNITS[t])
                out.push('commander builds unknown ' + t);
    }
    for (const id of m.allowed || [])
        if (!UNITS[id] && !BUILDINGS[id] && !['harbour', 'admiralty', 'bastion', 'guns1', 'guns2', 'hull1', 'hull2', 'sails1', 'cargo1', 'sight1'].includes(id))
            out.push('allowed: unknown ' + id);
    try {
        createWorld(m);
    }
    catch (e) {
        out.push('createWorld failed: ' + (e instanceof Error ? e.message : String(e)));
    }
    return out;
}
