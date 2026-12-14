/**
 * Drake's World: the simulation object. Holds the plain-data `State` plus the caches built from it (tile map,
 * routes, id lookup, neighbour grid, fog). No screen, no sound: it reports what happened as `events`.
 */
import { BUILDINGS, DAMAGE_TABLE, KEEP_LINE, MAX_CAP, UNITS, UPGRADES, WORKER_CARGO, buildingName, satisfies, unitName } from './defs.js';
import { buildMap, centreOf, isLandTile, isWaterTile, setBlock, tileIdx } from './map.js';
import { Router } from './path.js';
import { newTally } from './playtest.js';
import { ENGINE_VERSION, TILE } from './types.js';
export const DIFF_MULT = { easy: 0.7, normal: 1, hard: 1.3 };
function newTeam(timber, bullion) {
    return { timber, bullion, upgrades: {}, unlocked: [], totalTimber: 0, totalBullion: 0, trained: {}, built: {}, lost: 0, sunk: 0 };
}
const CELL = 64;
export class Sim {
    s;
    map;
    router;
    events = [];
    byId = new Map();
    treeById = new Map();
    landing = new Map();
    grid = new Map();
    fog; // player's view: 0 unseen, 1 explored, 2 in sight
    hooks = {};
    /** Every order the player gave, with its tick (sim/record.ts): the game's replay. Not part of the state. */
    log = [];
    /** The playtest numbers (sim/playtest.ts), kept once a second by the step. */
    tally = newTally();
    constructor(mission, difficulty = 'normal', seed = 1588) {
        this.s = {
            v: ENGINE_VERSION, tick: 0, time: 0, rng: (seed >>> 0) || 1588, nextId: 1, mission, difficulty,
            units: [], buildings: [], trees: [], shoals: [], projectiles: [], flares: [],
            teams: {
                player: newTeam(mission.start.timber, mission.start.bullion),
                enemy: newTeam(mission.enemyStart?.timber ?? 400, mission.enemyStart?.bullion ?? 200),
            },
            objectives: [], fired: {}, lastEvery: {}, countdowns: [],
            commander: { nextIncome: 0, nextAttack: mission.commander?.attack?.first ?? 1e9, waveSize: mission.commander?.attack?.size ?? 0, buildIdx: 0, paused: false, lost: [], waves: 0 },
            explored: '', outcome: null,
            stats: { shipsLost: 0, shipsSunk: 0, buildingsLost: 0, buildingsRazed: 0 },
            lastAlert: -99, shipyardCost: mission.shipyardCost ?? BUILDINGS.shipyard.costT,
        };
        this.map = buildMap(mission.map, seed);
        this.router = new Router(this.map);
        this.fog = new Uint8Array(this.map.w * this.map.h);
    }
    // ---- basics ----------------------------------------------------------------------------------------------
    rand() {
        this.s.rng = (this.s.rng + 0x6d2b79f5) >>> 0;
        let t = this.s.rng;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    emit(e) { this.events.push(e); }
    toast(text) { this.emit({ t: 'toast', text }); }
    get(id) { return this.byId.get(id); }
    unit(id) { const e = this.byId.get(id); return e && 'orders' in e ? e : undefined; }
    building(id) { const e = this.byId.get(id); return e && 'queue' in e ? e : undefined; }
    other(t) { return t === 'player' ? 'enemy' : 'player'; }
    facIdx(team) {
        const p = this.s.mission.faction === 'golden_armada' ? 1 : 0;
        return team === 'player' ? p : 1 - p;
    }
    unitName(type, team) {
        if (type === 'patrol' || type === 'skiff')
            return UNITS[type].name[0];
        return unitName(type, this.facIdx(team));
    }
    buildingName(type, team) { return buildingName(type, this.facIdx(team)); }
    artOf(u) { const d = UNITS[u.type]; return d ? d.art[this.facIdx(u.team)] : 'unit-pinnace'; }
    moveClass(u) { return UNITS[u.type]?.move ?? 'small'; }
    isBuilding(e) { return 'queue' in e; }
    /** Mission tile point (or named point) to world pixels. */
    pt(ref, fallback = [10, 10]) {
        let p = fallback;
        if (typeof ref === 'string')
            p = this.s.mission.points?.[ref] ?? (this.s.mission.areas?.[ref] ? [this.s.mission.areas[ref].x + this.s.mission.areas[ref].w / 2, this.s.mission.areas[ref].y + this.s.mission.areas[ref].h / 2] : fallback);
        else if (Array.isArray(ref))
            p = ref;
        return { x: p[0] * TILE + TILE / 2, y: p[1] * TILE + TILE / 2 };
    }
    inArea(name, x, y) {
        const a = this.s.mission.areas?.[name];
        if (a)
            return x >= a.x * TILE && x <= (a.x + a.w) * TILE && y >= a.y * TILE && y <= (a.y + a.h) * TILE;
        const p = this.s.mission.points?.[name];
        if (p)
            return Math.hypot(x - (p[0] * TILE + 16), y - (p[1] * TILE + 16)) <= 3 * TILE;
        return false;
    }
    // ---- tech and team numbers -------------------------------------------------------------------------------
    team(t) { return this.s.teams[t]; }
    has(team, type) {
        return this.s.buildings.some((b) => b.team === team && b.complete && satisfies(b.type, type));
    }
    tier(team) {
        let t = 0;
        for (const b of this.s.buildings)
            if (b.team === team && b.complete && KEEP_LINE.includes(b.type))
                t = Math.max(t, BUILDINGS[b.type].keepTier || 1);
        return t;
    }
    allowed(team, id) {
        if (team !== 'player')
            return true;
        const list = this.s.mission.allowed;
        if (!list)
            return true;
        return list.includes(id) || this.team(team).unlocked.includes(id);
    }
    /** Why `team` cannot train / build / research `id` right now (tech only, not cost), or '' if it can. */
    whyNot(team, id) {
        if (!this.allowed(team, id))
            return 'Not available in this mission';
        // an upgrade can share its id with the building it makes (harbour, admiralty, bastion): the upgrade is meant
        const def = UPGRADES[id] || UNITS[id] || BUILDINGS[id];
        if (!def)
            return 'Unknown';
        if (UNITS[id]?.enemyOnly && team === 'player')
            return 'Not yours to build';
        const tierNeed = def.tier;
        if (tierNeed > 1 && tierNeed < 9 && this.tier(team) < tierNeed)
            return 'Needs ' + (tierNeed === 2 ? this.buildingName('harbour', team) : this.buildingName('admiralty', team));
        for (const r of def.requires)
            if (!this.has(team, r))
                return 'Needs ' + this.buildingName(r, team);
        const up = UPGRADES[id];
        if (up) {
            if (this.team(team).upgrades[id])
                return 'Done';
            if (up.after && !this.team(team).upgrades[up.after])
                return 'Needs ' + UPGRADES[up.after].name;
            if (this.s.buildings.some((b) => b.team === team && b.queue.some((q) => q.kind === 'research' && q.id === id)))
                return 'In progress';
        }
        return '';
    }
    afford(team, t, b) { const s = this.team(team); return s.timber >= t && s.bullion >= b; }
    pay(team, t, b) { const s = this.team(team); s.timber -= t; s.bullion -= b; }
    refund(team, t, b) { const s = this.team(team); s.timber += t; s.bullion += b; }
    cap(team) {
        if (team !== 'player')
            return 999;
        let c = 0;
        for (const b of this.s.buildings)
            if (b.team === team && b.complete)
                c += BUILDINGS[b.type]?.cap || 0;
        return Math.min(MAX_CAP, Math.max(c, 4));
    }
    used(team) {
        let n = 0;
        for (const u of this.s.units)
            if (u.team === team)
                n += 1 + u.passengers.length;
        for (const b of this.s.buildings)
            if (b.team === team) {
                n += b.garrison.length;
                for (const q of b.queue)
                    if (q.kind === 'unit')
                        n++;
            }
        return n;
    }
    up(team, id) { return this.team(team).upgrades[id] || 0; }
    gunsMult(team) { return 1 + 0.15 * ((this.up(team, 'guns1') ? 1 : 0) + (this.up(team, 'guns2') ? 1 : 0)); }
    hullLevel(team) { return (this.up(team, 'hull1') ? 1 : 0) + (this.up(team, 'hull2') ? 1 : 0); }
    speedOf(u) {
        const d = UNITS[u.type];
        let sp = d.speed;
        if (d.move !== 'land' && this.up(u.team, 'sails1'))
            sp *= 1.15;
        if (u.buffUntil > this.s.time)
            sp *= 1.35;
        if (d.move === 'land' && this.map.tiles[tileIdx(this.map, u.x, u.y)] === 4)
            sp *= 0.7;
        return sp;
    }
    visionOf(team, base) {
        let v = base;
        if (this.up(team, 'sight1'))
            v *= 1.25;
        if (this.s.mission.night)
            v *= 0.6;
        return v;
    }
    cargoMax(u) { return this.up(u.team, 'cargo1') ? 35 : WORKER_CARGO; }
    maxHpOf(type, team) {
        const d = UNITS[type];
        return Math.round(d.hp * (d.move === 'land' ? 1 : 1 + 0.1 * this.hullLevel(team)));
    }
    costOf(id) {
        if (id === 'shipyard')
            return [this.s.shipyardCost, 0];
        const d = UNITS[id] || BUILDINGS[id] || UPGRADES[id];
        return d ? [d.costT, d.costB] : [0, 0];
    }
    // ---- spawning --------------------------------------------------------------------------------------------
    spawnUnit(type, x, y, team, tag) {
        const t = UNITS[type] ? type : 'worker';
        const d = UNITS[t];
        // find a tile this class can stand on
        const ti = this.router.nearestPassable(d.move, tileIdx(this.map, x, y), 14);
        if (!this.standOk(d.move, x, y)) {
            const c = centreOf(this.map, ti);
            x = c.x;
            y = c.y;
        }
        const hp = this.maxHpOf(t, team);
        const u = {
            id: this.s.nextId++, type: t, team, x, y, px: x, py: y, r: d.r, angle: team === 'enemy' ? Math.PI : 0,
            hp, maxHp: hp, cooldown: 0, abilityCd: 0, ability2Cd: 0, stance: 'aggressive', orders: [], cargo: 0, cargoType: 'timber',
            crew: null, tags: tag ? [tag] : [], lastHitBy: 0, lastHitAt: -99, homeX: x, homeY: y, workTimer: 0, buffUntil: 0, broadside: 0,
            passengers: [], fleeAt: -99,
        };
        this.s.units.push(u);
        this.byId.set(u.id, u);
        return u;
    }
    standOk(cls, x, y) {
        const i = tileIdx(this.map, x, y);
        const t = this.map.tiles[i];
        if (this.map.block[i])
            return false;
        if (cls === 'land')
            return t === 3 || t === 4;
        if (cls === 'large')
            return t === 0;
        return isWaterTile(t);
    }
    spawnBuilding(type, x, y, team, complete = true, tag, name) {
        const t = BUILDINGS[type] ? type : 'keep';
        const d = BUILDINGS[t];
        const b = {
            id: this.s.nextId++, type: t, team, name: name || this.buildingName(t, team), x, y, r: d.r,
            hp: complete ? d.hp : Math.max(10, d.hp * 0.08), maxHp: d.hp, progress: complete ? 1 : 0, complete, selfBuild: false,
            queue: [], timer: 0, rally: null, cooldown: 0, tags: tag ? [tag] : [], garrison: [], lastHitAt: -99, lastHitBy: 0,
        };
        this.s.buildings.push(b);
        this.byId.set(b.id, b);
        setBlock(this.map, b, true);
        // nudge units out of the new footprint
        for (const u of this.s.units) {
            const dd = Math.hypot(u.x - x, u.y - y);
            if (dd < b.r + u.r) {
                const ti = this.router.nearestPassable(this.moveClass(u), tileIdx(this.map, u.x, u.y), 6);
                const c = centreOf(this.map, ti);
                u.x = u.px = c.x;
                u.y = u.py = c.y;
            }
        }
        return b;
    }
    /** A free tile next to building b where a unit of class `cls` can appear. */
    spawnPointNear(b, cls) {
        const m = this.map;
        const bx = Math.floor(b.x / TILE), by = Math.floor(b.y / TILE);
        const ring = Math.ceil(b.r / TILE) + 1;
        let best = -1, bestD = Infinity;
        for (let r = ring; r <= ring + 4 && best < 0; r++) {
            for (let dy = -r; dy <= r; dy++)
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r)
                        continue;
                    const x = bx + dx, y = by + dy;
                    if (x < 0 || y < 0 || x >= m.w || y >= m.h)
                        continue;
                    const i = y * m.w + x;
                    if (!this.router.map.block[i] && this.standOk(cls, x * TILE + 16, y * TILE + 16)) {
                        const occupied = this.s.units.some((u) => Math.abs(u.x - (x * TILE + 16)) < 14 && Math.abs(u.y - (y * TILE + 16)) < 14);
                        const d = (dx + 0.3) ** 2 + (dy - 0.2) ** 2 + (occupied ? 40 : 0);
                        if (d < bestD) {
                            bestD = d;
                            best = i;
                        }
                    }
                }
        }
        if (best < 0)
            best = this.router.nearestPassable(cls, tileIdx(m, b.x, b.y), 16);
        return centreOf(m, best);
    }
    // ---- damage ----------------------------------------------------------------------------------------------
    damage(target, raw, kind, fromId, fromTeam) {
        let armour = 'stone';
        let av;
        if (this.isBuilding(target)) {
            av = BUILDINGS[target.type]?.armourVal ?? 2;
        }
        else {
            const d = UNITS[target.type];
            armour = d.armour;
            av = d.armourVal + (d.move === 'land' ? 0 : this.hullLevel(target.team));
        }
        const dmg = Math.max(1, Math.round(raw * DAMAGE_TABLE[kind][armour] - av));
        target.hp -= dmg;
        const fresh = this.s.time - target.lastHitAt > 1;
        target.lastHitBy = fromId;
        target.lastHitAt = this.s.time;
        if (fresh)
            this.callForHelp(target, fromId);
        this.emit({ t: 'fx', fx: 'float', x: target.x, y: target.y - 12, text: '-' + dmg });
        if (target.team === 'player' && fromTeam !== 'player' && this.s.time - this.s.lastAlert > 12) {
            this.s.lastAlert = this.s.time;
            this.emit({ t: 'alert', x: target.x, y: target.y });
        }
    }
    /** Idle armed ships near something under fire turn on the attacker, as they do in the classic games. */
    callForHelp(target, fromId) {
        const atk = this.get(fromId);
        if (!atk || atk.hp <= 0)
            return;
        this.near(target.x, target.y, 380, (o) => {
            if (o.team !== target.team || o === target || o.stance === 'hold')
                return;
            const d = UNITS[o.type];
            if (d.damage <= 0 || d.worker || o.orders.length)
                return;
            if (d.move === 'land' && !this.isLandAt(atk.x, atk.y) && d.range < 60)
                return;
            o.orders.push({ k: 'attack', id: atk.id, auto: true, lx: o.x, ly: o.y });
        });
    }
    // ---- neighbour grid --------------------------------------------------------------------------------------
    rebuildIndex() {
        this.byId.clear();
        this.grid.clear();
        for (const u of this.s.units) {
            this.byId.set(u.id, u);
            const k = Math.floor(u.x / CELL) + Math.floor(u.y / CELL) * 1024;
            let a = this.grid.get(k);
            if (!a) {
                a = [];
                this.grid.set(k, a);
            }
            a.push(u);
        }
        for (const b of this.s.buildings)
            this.byId.set(b.id, b);
    }
    near(x, y, r, fn) {
        const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
        const y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
        for (let cy = y0; cy <= y1; cy++)
            for (let cx = x0; cx <= x1; cx++) {
                const a = this.grid.get(cx + cy * 1024);
                if (a)
                    for (const u of a)
                        fn(u);
            }
    }
    /** Nearest living foe unit of `team` within r of (x, y), preferring `prefer`. */
    nearestFoe(team, x, y, r, filter) {
        let best = null, bestD = Infinity;
        this.near(x, y, r + 24, (o) => {
            if (o.team === team || o.hp <= 0)
                return;
            if (filter && !filter(o))
                return;
            const d = Math.hypot(o.x - x, o.y - y) - o.r;
            if (d <= r && d < bestD) {
                bestD = d;
                best = o;
            }
        });
        return best;
    }
    nearestFoeBuilding(team, x, y, r) {
        let best = null, bestD = Infinity;
        for (const b of this.s.buildings) {
            if (b.team === team || b.hp <= 0)
                continue;
            const d = Math.hypot(b.x - x, b.y - y) - b.r;
            if (d <= r && d < bestD) {
                bestD = d;
                best = b;
            }
        }
        return best;
    }
    // ---- trees and landings ----------------------------------------------------------------------------------
    /** The water tile a worker anchors at to send a crewman to this tree. */
    landingOf(t) {
        let l = this.landing.get(t.id);
        if (l === undefined) {
            const m = this.map;
            const tx = Math.floor(t.x / TILE), ty = Math.floor(t.y / TILE);
            let best = -1, bestD = Infinity;
            for (let dy = -7; dy <= 7; dy++)
                for (let dx = -7; dx <= 7; dx++) {
                    const x = tx + dx, y = ty + dy;
                    if (x < 0 || y < 0 || x >= m.w || y >= m.h)
                        continue;
                    const i = y * m.w + x;
                    if (!isWaterTile(m.tiles[i]) || m.block[i])
                        continue;
                    const d = dx * dx + dy * dy;
                    if (d < bestD) {
                        bestD = d;
                        best = i;
                    }
                }
            l = best < 0 ? tileIdx(m, t.x, t.y) : best;
            this.landing.set(t.id, l);
        }
        return l;
    }
    nearestTree(x, y) {
        let best = null, bestD = Infinity;
        for (const t of this.s.trees) {
            if (t.timber <= 0)
                continue;
            const d = Math.hypot(t.x - x, t.y - y);
            if (d < bestD) {
                bestD = d;
                best = t;
            }
        }
        return best;
    }
    nearestDropoff(team, x, y) {
        let best = null, bestD = Infinity;
        for (const b of this.s.buildings) {
            if (b.team !== team || !b.complete || !BUILDINGS[b.type]?.dropoff)
                continue;
            const d = Math.hypot(b.x - x, b.y - y);
            if (d < bestD) {
                bestD = d;
                best = b;
            }
        }
        return best;
    }
    // ---- fog -------------------------------------------------------------------------------------------------
    updateFog() {
        const f = this.fog, m = this.map;
        for (let i = 0; i < f.length; i++)
            if (f[i] === 2)
                f[i] = 1;
        const reveal = (cx, cy, rad) => {
            const rc = Math.ceil(rad / TILE), gx = Math.floor(cx / TILE), gy = Math.floor(cy / TILE);
            const r2 = rad * rad;
            for (let dy = -rc; dy <= rc; dy++) {
                const y = gy + dy;
                if (y < 0 || y >= m.h)
                    continue;
                for (let dx = -rc; dx <= rc; dx++) {
                    const x = gx + dx;
                    if (x < 0 || x >= m.w)
                        continue;
                    const ddx = (x + 0.5) * TILE - cx, ddy = (y + 0.5) * TILE - cy;
                    if (ddx * ddx + ddy * ddy <= r2)
                        f[y * m.w + x] = 2;
                }
            }
        };
        for (const b of this.s.buildings)
            if (b.team === 'player')
                reveal(b.x, b.y, this.visionOf('player', BUILDINGS[b.type]?.vision ?? 200));
        for (const u of this.s.units)
            if (u.team === 'player')
                reveal(u.x, u.y, this.visionOf('player', UNITS[u.type]?.vision ?? 180));
        for (const fl of this.s.flares)
            reveal(fl.x, fl.y, fl.r);
    }
    visible(x, y) { return this.fog[tileIdx(this.map, x, y)] === 2; }
    explored(x, y) { return this.fog[tileIdx(this.map, x, y)] > 0; }
    onHook(name, fn) { (this.hooks[name] ||= []).push(fn); }
    hook(name, data) {
        this.emit({ t: 'hook', name, data });
        for (const fn of this.hooks[name] || []) {
            try {
                fn(data);
            }
            catch { /* user script */ }
        }
    }
    isLandAt(x, y) { return isLandTile(this.map.tiles[tileIdx(this.map, x, y)]); }
}
