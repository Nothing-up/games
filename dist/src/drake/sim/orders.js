/**
 * Drake's World: commands. Everything the player (or the test bot) can do goes through here, so the screen, the
 * keys and the tests share one set of rules.
 */
import { BUILDINGS, UNITS, UPGRADES } from './defs.js';
import { footprint, isLandTile, isWaterTile, nearKind, tileIdx } from './map.js';
import { TILE } from './types.js';
const live = (sim, us) => us.filter((u) => u.hp > 0 && sim.byId.has(u.id));
function give(u, o, queue) {
    if (queue && u.orders.length && !(u.orders.length === 1 && u.orders[0].k === 'attack' && u.orders[0].auto))
        u.orders.push(o);
    else {
        u.orders = [o];
        u.crew = null;
    }
}
/** Spread a group round a point so they do not all fight for one spot. */
function slots(n, x, y, gap = 30) {
    if (n <= 1)
        return [{ x, y }];
    const out = [];
    const cols = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        out.push({ x: x + (c - (cols - 1) / 2) * gap, y: y + (r - (Math.ceil(n / cols) - 1) / 2) * gap });
    }
    return out;
}
/** Where a unit will be when its queued orders are done: the start of a queued order. */
function lastPoint(u, queue) {
    if (queue)
        for (let i = u.orders.length - 1; i >= 0; i--) {
            const o = u.orders[i];
            if ('x' in o && 'y' in o)
                return { x: o.x, y: o.y };
        }
    return { x: u.x, y: u.y };
}
/**
 * A group's formation at (x, y), facing the way it sails: ranks across the heading, the line wider than it is deep,
 * spaced by the largest hull. Ships keep their place in the group (front stays front, left stays left), so the
 * fleet does not cross over itself on the way. Returns one slot per unit, in the units' order.
 */
export function formation(sim, g, x, y, queue = false) {
    const n = g.length;
    if (n === 1)
        return [{ x, y }];
    const from = g.map((u) => lastPoint(u, queue));
    const cx = from.reduce((a, p) => a + p.x, 0) / n, cy = from.reduce((a, p) => a + p.y, 0) / n;
    const h = Math.hypot(x - cx, y - cy) > 1 ? Math.atan2(y - cy, x - cx) : 0;
    const fx = Math.cos(h), fy = Math.sin(h), rx = -fy, ry = fx;
    const land = UNITS[g[0].type].move === 'land';
    const maxR = Math.max(...g.map((u) => u.r));
    const across = land ? maxR * 2 + 8 : maxR * 2 + 14; // between ships in a rank
    const deep = land ? maxR * 2 + 8 : maxR * 2.6 + 12; // between ranks
    const cols = Math.min(n, Math.ceil(Math.sqrt(n * 2.5)));
    // ranks: frontmost ships first; within a rank, left to right
    const idx = g.map((_, i) => i).sort((a, b) => ((from[b].x - cx) * fx + (from[b].y - cy) * fy) - ((from[a].x - cx) * fx + (from[a].y - cy) * fy) || g[a].id - g[b].id);
    const out = new Array(n);
    const ranks = Math.ceil(n / cols);
    for (let r = 0; r < ranks; r++) {
        const rank = idx.slice(r * cols, r * cols + cols).sort((a, b) => ((from[a].x - cx) * rx + (from[a].y - cy) * ry) - ((from[b].x - cx) * rx + (from[b].y - cy) * ry) || g[a].id - g[b].id);
        const back = (r - (ranks - 1) / 2) * deep;
        rank.forEach((i, c) => {
            const side = (c - (rank.length - 1) / 2) * across;
            // a wide formation by the edge of the chart folds in rather than sending a ship off it
            const m = sim.map, pad = 28;
            out[i] = {
                x: Math.max(pad, Math.min(m.pw - pad, x + rx * side - fx * back)),
                y: Math.max(pad, Math.min(m.ph - pad, y + ry * side - fy * back)),
            };
        });
    }
    return out;
}
/** The pace a group sails at: its slowest member's own speed (buffs aside). */
function groupPace(sim, g) {
    return Math.min(...g.map((u) => sim.speedOf(u) / (u.buffUntil > sim.s.time ? 1.35 : 1)));
}
export function cmdMove(sim, us, x, y, queue = false, attack = false) {
    const all = live(sim, us);
    // ships and troops cannot share a formation: each forms up on its own
    for (const g of [all.filter((u) => UNITS[u.type].move !== 'land'), all.filter((u) => UNITS[u.type].move === 'land')]) {
        if (!g.length)
            continue;
        const sp = formation(sim, g, x, y, queue);
        // the pace holds the group together; a ship far from the rest sails at its own speed to catch up
        let pace;
        let near = new Set();
        if (g.length > 1) {
            const cx = g.reduce((a, u) => a + u.x, 0) / g.length, cy = g.reduce((a, u) => a + u.y, 0) / g.length;
            near = new Set(g.filter((u) => Math.hypot(u.x - cx, u.y - cy) < 520));
            if (near.size > 1)
                pace = groupPace(sim, [...near]);
        }
        g.forEach((u, i) => {
            const p = pace !== undefined && near.has(u) ? pace : undefined;
            give(u, attack ? { k: 'attack_move', x: sp[i].x, y: sp[i].y, pace: p } : { k: 'move', x: sp[i].x, y: sp[i].y, pace: p }, queue);
        });
    }
}
export function cmdAttack(sim, us, targetId, queue = false) {
    const t = sim.get(targetId);
    if (!t)
        return;
    for (const u of live(sim, us))
        if (UNITS[u.type].damage > 0)
            give(u, { k: 'attack', id: targetId }, queue);
}
export function cmdStop(sim, us) { for (const u of live(sim, us)) {
    u.orders = [];
    u.crew = null;
} }
export function cmdHold(sim, us) { for (const u of live(sim, us)) {
    u.orders = [{ k: 'hold' }];
    u.crew = null;
} }
export function cmdStance(sim, us, st) { for (const u of live(sim, us))
    u.stance = st; }
export function cmdPatrol(sim, us, x, y, queue = false) {
    for (const u of live(sim, us)) {
        const last = queue ? [...u.orders].reverse().find((o) => o.k === 'move' || o.k === 'attack_move') : undefined;
        const ax = last ? last.x : u.x, ay = last ? last.y : u.y;
        give(u, { k: 'patrol', ax, ay, bx: x, by: y, leg: 1 }, queue);
    }
}
export function cmdHarvest(sim, us, targetId, res, queue = false) {
    for (const u of live(sim, us))
        if (UNITS[u.type].worker)
            give(u, { k: 'harvest', id: targetId, res }, queue);
}
export function cmdHarvestNearest(sim, us) {
    for (const u of live(sim, us)) {
        if (!UNITS[u.type].worker)
            continue;
        const t = sim.nearestTree(u.x, u.y);
        if (t)
            give(u, { k: 'harvest', id: t.id, res: 'timber' }, false);
    }
}
export function cmdRepair(sim, us, targetId, queue = false) {
    for (const u of live(sim, us))
        if (UNITS[u.type].worker)
            give(u, { k: 'repair', id: targetId }, queue);
}
// ---- building ------------------------------------------------------------------------------------------------
export function snap(x, y) { return { x: Math.floor(x / TILE) * TILE + TILE / 2, y: Math.floor(y / TILE) * TILE + TILE / 2 }; }
export function canPlace(sim, team, type, x0, y0) {
    const d = BUILDINGS[type];
    const { x, y } = snap(x0, y0);
    if (!d)
        return { ok: false, why: 'Unknown building', x, y };
    const m = sim.map;
    if (x - d.r < 8 || y - d.r < 8 || x + d.r > m.pw - 8 || y + d.r > m.ph - 8)
        return { ok: false, why: 'Too near the edge of the chart', x, y };
    const fp = footprint(m, x, y, d.r);
    for (const i of fp) {
        if (m.block[i])
            return { ok: false, why: 'Something is already built there', x, y };
        const t = m.tiles[i];
        if (d.place === 'coast' && !isWaterTile(t))
            return { ok: false, why: d.name[0] + ' must stand in the water by a shore', x, y };
        if (d.place === 'shore' && t !== 3)
            return { ok: false, why: d.name[0] + ' must stand on open sand', x, y };
        if (team === 'player' && sim.fog[i] === 0)
            return { ok: false, why: 'Uncharted water', x, y };
    }
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    const reach = Math.ceil(d.r / TILE) + 1;
    if (d.place === 'coast' && !nearKind(m, tx, ty, reach, true))
        return { ok: false, why: 'Must be beside an island', x, y };
    if (d.place === 'shore' && !nearKind(m, tx, ty, reach, false))
        return { ok: false, why: 'Must be by the water', x, y };
    for (const b of sim.s.buildings)
        if (Math.hypot(b.x - x, b.y - y) < b.r + d.r + 8)
            return { ok: false, why: 'Too close to ' + b.name, x, y };
    if (d.place === 'coast' && sealsWater(sim, fp))
        return { ok: false, why: 'That would trap a ship in the cove', x, y };
    for (const t of sim.s.trees)
        if (t.timber > 0 && d.place === 'shore' && Math.hypot(t.x - x, t.y - y) < d.r)
            return { ok: false, why: 'Trees in the way', x, y };
    return { ok: true, why: '', x, y };
}
/** Would blocking these tiles shut a ship into a pocket of water with no way out? */
function sealsWater(sim, fp) {
    const m = sim.map;
    const inFp = new Set(fp);
    const open = (i) => !inFp.has(i) && !m.block[i] && isWaterTile(m.tiles[i]);
    const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const f of fp) {
        const fx = f % m.w, fy = (f / m.w) | 0;
        for (const [dx, dy] of N4) {
            const nx = fx + dx, ny = fy + dy;
            if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h)
                continue;
            const n = ny * m.w + nx;
            if (!open(n))
                continue;
            // flood a little way: a pocket of under 6 tiles counts as sealed
            const seen = new Set([n]);
            const q = [n];
            let qi = 0;
            while (qi < q.length && seen.size < 6) {
                const c = q[qi++];
                const cx = c % m.w, cy = (c / m.w) | 0;
                for (const [ex, ey] of N4) {
                    const ax = cx + ex, ay = cy + ey;
                    if (ax < 0 || ay < 0 || ax >= m.w || ay >= m.h)
                        continue;
                    const a = ay * m.w + ax;
                    if (!seen.has(a) && open(a)) {
                        seen.add(a);
                        q.push(a);
                    }
                }
            }
            if (seen.size < 6) {
                // a small pocket only matters if a ship would be shut inside it
                for (const u of sim.s.units)
                    if (UNITS[u.type].move !== 'land' && seen.has(tileIdx(m, u.x, u.y)))
                        return true;
            }
        }
    }
    return false;
}
export function cmdBuild(sim, workers, type, x, y, queue = false) {
    const ws = live(sim, workers).filter((u) => UNITS[u.type].worker);
    const team = ws[0]?.team ?? 'player';
    if (!ws.length) {
        sim.toast('Select a worker first.');
        return null;
    }
    const why = sim.whyNot(team, type);
    if (why) {
        sim.toast(why);
        return null;
    }
    const [ct, cb] = sim.costOf(type);
    if (!sim.afford(team, ct, cb)) {
        sim.toast('Need ' + ct + ' Timber' + (cb ? ' & ' + cb + ' Bullion' : '') + '.');
        return null;
    }
    const p = canPlace(sim, team, type, x, y);
    if (!p.ok) {
        sim.toast(p.why);
        return null;
    }
    sim.pay(team, ct, cb);
    const b = sim.spawnBuilding(type, p.x, p.y, team, false);
    for (const u of ws)
        give(u, { k: 'build', id: b.id }, queue);
    sim.emit({ t: 'sfx', s: 'order' });
    sim.emit({ t: 'fx', fx: 'ring', x: p.x, y: p.y });
    if (team === 'player')
        sim.toast(b.name + ': keel laid.');
    return b;
}
/** Cancel a building still under construction: most of the cost comes back. */
export function cmdCancelBuild(sim, b) {
    if (b.complete)
        return;
    const [ct, cb] = sim.costOf(b.type);
    sim.refund(b.team, Math.round(ct * 0.75), Math.round(cb * 0.75));
    b.hp = 0;
}
// ---- training and research -----------------------------------------------------------------------------------
export function trainBlock(sim, b, type) {
    if (!b.complete)
        return 'Still being built';
    if (!BUILDINGS[b.type].trains.includes(type))
        return 'Cannot be built here';
    const why = sim.whyNot(b.team, type);
    if (why)
        return why;
    if (b.queue.length >= 5)
        return 'Queue full';
    if (sim.used(b.team) >= sim.cap(b.team))
        return 'Fleet cap ' + sim.cap(b.team) + ': build a Storehouse';
    const [ct, cb] = sim.costOf(type);
    if (!sim.afford(b.team, ct, cb))
        return 'Need ' + ct + 'T' + (cb ? ' · ' + cb + 'B' : '');
    return '';
}
export function cmdTrain(sim, b, type) {
    const why = trainBlock(sim, b, type);
    if (why) {
        if (b.team === 'player')
            sim.toast(why);
        return false;
    }
    const d = UNITS[type];
    sim.pay(b.team, d.costT, d.costB);
    b.queue.push({ kind: 'unit', type, time: d.time, costT: d.costT, costB: d.costB });
    sim.emit({ t: 'sfx', s: 'select' });
    return true;
}
/** Shared training across several selected buildings: the shortest queue that can make it. */
export function cmdTrainAny(sim, bs, type) {
    const ok = bs.filter((b) => b.complete && BUILDINGS[b.type].trains.includes(type)).sort((a, b) => a.queue.length - b.queue.length);
    if (!ok.length)
        return false;
    return cmdTrain(sim, ok[0], type);
}
export function researchBlock(sim, b, id) {
    const up = UPGRADES[id];
    if (!up)
        return 'Unknown';
    if (!b.complete)
        return 'Still being built';
    if (!up.at.includes(b.type))
        return 'Not here';
    const why = sim.whyNot(b.team, id);
    if (why)
        return why;
    if (b.queue.length >= 5)
        return 'Queue full';
    if (up.turnsInto && b.queue.length)
        return 'Finish the queue first';
    if (!sim.afford(b.team, up.costT, up.costB))
        return 'Need ' + up.costT + 'T · ' + up.costB + 'B';
    return '';
}
export function cmdResearch(sim, b, id) {
    const why = researchBlock(sim, b, id);
    if (why) {
        if (b.team === 'player')
            sim.toast(why);
        return false;
    }
    const up = UPGRADES[id];
    sim.pay(b.team, up.costT, up.costB);
    b.queue.push({ kind: 'research', id, time: up.time, costT: up.costT, costB: up.costB });
    sim.emit({ t: 'sfx', s: 'select' });
    return true;
}
export function cmdCancelQueue(sim, b, idx) {
    if (idx < 0 || idx >= b.queue.length)
        return;
    const [q] = b.queue.splice(idx, 1);
    if (idx === 0)
        b.timer = 0;
    sim.refund(b.team, q.costT, q.costB);
    sim.emit({ t: 'sfx', s: 'order' });
}
export function cmdRally(sim, bs, x, y) {
    const sh = sim.s.shoals.find((s) => s.bullion > 0 && Math.hypot(s.x - x, s.y - y) <= s.r + 14);
    const tree = sim.s.trees.find((t) => t.timber > 0 && Math.hypot(t.x - x, t.y - y) <= 22);
    for (const b of bs) {
        if (sh)
            b.rally = { x: sh.x, y: sh.y, mode: 'bullion', targetId: sh.id };
        else if (tree || sim.isLandAt(x, y))
            b.rally = { x, y, mode: 'timber', targetId: 0 };
        else
            b.rally = { x, y, mode: 'move', targetId: 0 };
    }
    sim.emit({ t: 'sfx', s: 'order' });
    sim.emit({ t: 'fx', fx: 'ring', x, y });
}
// ---- abilities -----------------------------------------------------------------------------------------------
export function cmdSpyglass(sim, us) {
    const u = live(sim, us).find((x) => UNITS[x.type].ability === 'spyglass' && x.abilityCd <= 0);
    if (!u) {
        sim.toast('Spyglass is recharging.');
        return false;
    }
    u.abilityCd = sim.up(u.team, 'sight1') ? 7 : 14;
    const fx = Math.max(40, Math.min(sim.map.pw - 40, u.x + Math.cos(u.angle) * 150));
    const fy = Math.max(40, Math.min(sim.map.ph - 40, u.y + Math.sin(u.angle) * 150));
    sim.s.flares.push({ x: fx, y: fy, r: 330, until: sim.s.time + 10 });
    sim.emit({ t: 'fx', fx: 'ring', x: fx, y: fy });
    sim.emit({ t: 'sfx', s: 'spyglass' });
    sim.updateFog();
    return true;
}
export function cmdBroadside(sim, us) {
    const u = live(sim, us).find((x) => UNITS[x.type].ability === 'hero' && x.abilityCd <= 0);
    if (!u) {
        sim.toast('Broadside not ready.');
        return false;
    }
    u.abilityCd = 20;
    u.broadside = 2;
    u.cooldown = 0;
    sim.emit({ t: 'sfx', s: 'drum' });
    sim.emit({ t: 'fx', fx: 'ring', x: u.x, y: u.y });
    return true;
}
export function cmdRallyCry(sim, us) {
    const u = live(sim, us).find((x) => UNITS[x.type].ability === 'hero' && x.ability2Cd <= 0);
    if (!u) {
        sim.toast('Rally not ready.');
        return false;
    }
    u.ability2Cd = 30;
    let n = 0;
    sim.near(u.x, u.y, 230, (o) => { if (o.team === u.team && Math.hypot(o.x - u.x, o.y - u.y) <= 230) {
        o.buffUntil = sim.s.time + 8;
        n++;
    } });
    sim.emit({ t: 'sfx', s: 'whistle' });
    sim.emit({ t: 'fx', fx: 'ring', x: u.x, y: u.y, r: 230 });
    if (u.team === 'player')
        sim.toast('Rally! ' + n + ' ships crowd on sail.');
    return true;
}
// ---- troops --------------------------------------------------------------------------------------------------
export function cmdBoard(sim, troops, transport) {
    const ts = live(sim, troops).filter((u) => UNITS[u.type].move === 'land');
    if (!ts.length)
        return;
    const room = (UNITS[transport.type].carry || 0) - transport.passengers.length;
    if (room <= 0) {
        sim.toast('The transport is full.');
        return;
    }
    for (const u of ts.slice(0, room))
        give(u, { k: 'board', id: transport.id }, false);
    // bring the transport in to the nearest water by the troops
    const cx = ts.reduce((a, u) => a + u.x, 0) / ts.length, cy = ts.reduce((a, u) => a + u.y, 0) / ts.length;
    const wi = sim.router.nearestPassable('small', tileIdx(sim.map, cx, cy), 8);
    const w = { x: (wi % sim.map.w) * TILE + 16, y: Math.floor(wi / sim.map.w) * TILE + 16 };
    if (!transport.orders.length || transport.orders[0].k === 'move')
        transport.orders = [{ k: 'move', x: w.x, y: w.y }];
    sim.emit({ t: 'sfx', s: 'order' });
}
export function cmdUnload(sim, transports, x, y, queue = false) {
    for (const t of live(sim, transports))
        if (t.passengers.length)
            give(t, { k: 'unload', x, y }, queue);
}
export function cmdGarrison(sim, troops, fort) {
    for (const u of live(sim, troops))
        if (UNITS[u.type].move === 'land')
            give(u, { k: 'garrison', id: fort.id }, false);
}
export function cmdUngarrison(sim, fort) {
    const out = fort.garrison.splice(0);
    for (const g of out) {
        const p = sim.spawnPointNear(fort, 'land');
        g.x = g.px = p.x + (sim.rand() - 0.5) * 10;
        g.y = g.py = p.y + (sim.rand() - 0.5) * 10;
        g.orders = [];
        sim.s.units.push(g);
        sim.byId.set(g.id, g);
    }
}
// ---- right-click ---------------------------------------------------------------------------------------------
/** What a right-click on (x, y) means for this selection, as the classic games do it. */
export function smartOrder(sim, us, x, y, queue = false) {
    const g = live(sim, us);
    if (!g.length)
        return '';
    const team = g[0].team;
    const foe = sim.s.units.find((o) => o.team !== team && Math.hypot(o.x - x, o.y - y) <= o.r + 10 && (team !== 'player' || sim.visible(o.x, o.y)))
        || sim.s.buildings.find((b) => b.team !== team && Math.hypot(b.x - x, b.y - y) <= b.r + 8 && (team !== 'player' || sim.explored(b.x, b.y)));
    const fighters = g.filter((u) => UNITS[u.type].damage > 0);
    const workers = g.filter((u) => UNITS[u.type].worker);
    const troops = g.filter((u) => UNITS[u.type].move === 'land');
    const transports = g.filter((u) => UNITS[u.type].carry);
    if (foe && fighters.length) {
        cmdAttack(sim, fighters, foe.id, queue);
        return 'attack';
    }
    const own = sim.s.buildings.find((b) => b.team === team && Math.hypot(b.x - x, b.y - y) <= b.r + 8);
    if (own && workers.length) {
        if (!own.complete) {
            for (const u of workers)
                give(u, { k: 'build', id: own.id }, queue);
            return 'build';
        }
        if (own.hp < own.maxHp) {
            cmdRepair(sim, workers, own.id, queue);
            return 'repair';
        }
        if (BUILDINGS[own.type].dropoff) {
            for (const u of workers)
                if (u.cargo > 0)
                    give(u, { k: 'return', res: u.cargoType }, queue);
        }
    }
    if (own && troops.length && BUILDINGS[own.type].garrison) {
        cmdGarrison(sim, troops, own);
        return 'garrison';
    }
    const ownShip = sim.s.units.find((o) => o.team === team && !g.includes(o) && Math.hypot(o.x - x, o.y - y) <= o.r + 8);
    if (ownShip && troops.length && UNITS[ownShip.type].carry) {
        cmdBoard(sim, troops, ownShip);
        return 'board';
    }
    if (ownShip && workers.length && ownShip.hp < ownShip.maxHp) {
        cmdRepair(sim, workers, ownShip.id, queue);
        return 'repair';
    }
    const shoal = sim.s.shoals.find((s) => s.bullion > 0 && Math.hypot(s.x - x, s.y - y) <= s.r + 12);
    if (shoal && workers.length) {
        cmdHarvest(sim, workers, shoal.id, 'bullion', queue);
        const rest = g.filter((u) => !workers.includes(u));
        if (rest.length)
            cmdMove(sim, rest, x, y, queue);
        return 'harvest';
    }
    const onLand = isLandTile(sim.map.tiles[tileIdx(sim.map, x, y)]);
    if (onLand && transports.some((t) => t.passengers.length)) {
        cmdUnload(sim, transports, x, y, queue);
        const rest = g.filter((u) => !transports.includes(u));
        if (rest.length)
            cmdMove(sim, rest, x, y, queue);
        return 'unload';
    }
    if (onLand && workers.length) {
        const tree = sim.s.trees.find((t) => t.timber > 0 && Math.hypot(t.x - x, t.y - y) <= 24) || sim.nearestTree(x, y);
        if (tree) {
            cmdHarvest(sim, workers, tree.id, 'timber', queue);
            const rest = g.filter((u) => !workers.includes(u));
            if (rest.length)
                cmdMove(sim, rest, x, y, queue);
            return 'harvest';
        }
    }
    cmdMove(sim, g, x, y, queue);
    return 'move';
}
export { slots };
