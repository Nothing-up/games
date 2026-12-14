/**
 * Drake's World: the enemy commander. A scripted admiral, not a general AI. Each mission gives it an income, a
 * build list it works through and repeats, an attack rule (gather N at a rally point, send them, grow N), a defence
 * rule, and whether it rebuilds. Runs once a second.
 *
 * Since 26 November (RTS review item 8) he also thinks a little, unless the mission sets `smart: false`:
 * - He knows only what his ships and forts have seen: your harbour from the start, and anything else once sighted.
 *   A scout goes looking now and then.
 * - Between waves he raids your workers with his fastest ships, where your warships are not.
 * - A hurt ship goes home to mend; a wave that is losing is called off rather than fed to your guns.
 * - A wave goes for the weakest place he knows, not merely the nearest.
 * - He builds to answer the fleet his lookouts have counted: fireships against great ships, galleons against a
 *   swarm of light ones, fast ships against bomb ketches, ketches against a coast of guns.
 * Everything here is deterministic: the only dice are the world's own (`sim.rand`).
 */
import { BUILDINGS, KEEP_LINE, UNITS } from './defs.js';
import { cmdMove } from './orders.js';
import { DIFF_MULT } from './sim.js';
const ARMY_TAG = 'cmdr';
const MEND = 'mend', RAID = 'raider', SCOUT = 'scout';
export function commanderSpawned(sim, u, b) {
    const c = sim.s.mission.commander;
    if (UNITS[u.type].worker) {
        const t = sim.nearestTree(u.x, u.y);
        if (t)
            u.orders.push({ k: 'harvest', id: t.id, res: 'timber' });
        return;
    }
    u.tags.push(ARMY_TAG);
    const rally = c?.attack?.rally ? sim.pt(c.attack.rally) : { x: b.x + Math.cos(u.angle) * 90, y: b.y + Math.sin(u.angle) * 90 };
    u.orders.push({ k: 'move', x: rally.x + (sim.rand() - 0.5) * 70, y: rally.y + (sim.rand() - 0.5) * 70 });
}
// ---- reckoning strength -----------------------------------------------------------------------------------------
/** How much fight a unit has in it: its hull times its guns' rate of fire. */
function punch(u) {
    const d = UNITS[u.type];
    if (!d || d.damage <= 0 || d.worker)
        return 0;
    return (u.hp * d.damage) / Math.max(0.4, d.cd) / 100;
}
function gunPunch(b) {
    const d = BUILDINGS[b.type];
    if (!d || d.range <= 0 || !b.complete)
        return 0;
    return (b.hp * d.damage) / Math.max(0.4, d.cd) / 100;
}
/** Your fighting strength within r of (x, y): warships, troops and the guns of your forts. */
function yourPunchNear(sim, x, y, r) {
    let p = 0;
    sim.near(x, y, r, (u) => { if (u.team === 'player' && Math.hypot(u.x - x, u.y - y) <= r)
        p += punch(u); });
    for (const b of sim.s.buildings)
        if (b.team === 'player' && Math.hypot(b.x - x, b.y - y) <= r + BUILDINGS[b.type].range)
            p += gunPunch(b);
    return p;
}
/** Where his hurt ships go to mend and his new ships gather. */
function muster(sim) {
    const c = sim.s.mission.commander;
    if (c?.attack?.rally)
        return sim.pt(c.attack.rally);
    const home = sim.s.buildings.find((b) => b.team === 'enemy' && b.complete && (KEEP_LINE.includes(b.type) || BUILDINGS[b.type].trains.some((t) => UNITS[t]?.move !== 'land' && !UNITS[t]?.worker)));
    if (!home)
        return null;
    const cx = sim.map.pw / 2, cy = sim.map.ph / 2;
    const a = Math.atan2(cy - home.y, cx - home.x);
    return { x: home.x + Math.cos(a) * 110, y: home.y + Math.sin(a) * 110 };
}
const nearHome = (sim, u, m) => (m && Math.hypot(u.x - m.x, u.y - m.y) < 220) ||
    sim.s.buildings.some((b) => b.team === 'enemy' && b.complete && (KEEP_LINE.includes(b.type) || BUILDINGS[b.type].trains.length > 0) && Math.hypot(u.x - b.x, u.y - b.y) < b.r + 160);
const isArmy = (u) => u.team === 'enemy' && u.tags.includes(ARMY_TAG) && !UNITS[u.type].worker;
const busyTag = (u) => u.tags.includes(MEND) || u.tags.includes(RAID) || u.tags.includes(SCOUT);
const untag = (u, t) => { u.tags = u.tags.filter((x) => x !== t); };
// ---- what he knows ------------------------------------------------------------------------------------------------
/** Your buildings and warships his lookouts can see now (his ships' and forts' own sight, no fog of yours). */
function look(sim, cs) {
    const s = sim.s;
    const eyes = [];
    for (const u of s.units)
        if (u.team === 'enemy' && u.hp > 0)
            eyes.push({ x: u.x, y: u.y, r: UNITS[u.type]?.vision ?? 180 });
    for (const b of s.buildings)
        if (b.team === 'enemy' && b.complete)
            eyes.push({ x: b.x, y: b.y, r: BUILDINGS[b.type]?.vision ?? 200 });
    const sees = (x, y) => eyes.some((e) => Math.hypot(e.x - x, e.y - y) <= e.r);
    const known = cs.known || [];
    const alive = known.filter((k) => { const b = sim.building(k.id); return b && b.hp > 0 && b.team === 'player'; });
    for (const b of s.buildings)
        if (b.team === 'player' && !alive.some((k) => k.id === b.id) && sees(b.x, b.y))
            alive.push({ id: b.id, x: b.x, y: b.y });
    cs.known = alive;
    // the count of your warships fades as the sighting ages (about half in 45 s) unless seen again
    const now = {};
    for (const u of s.units) {
        if (u.team !== 'player' || UNITS[u.type].worker || UNITS[u.type].damage <= 0)
            continue;
        if (sees(u.x, u.y))
            now[u.type] = (now[u.type] || 0) + 1;
    }
    const seen = cs.seen || {};
    for (const k of Object.keys(seen))
        seen[k] *= 0.97;
    for (const [k, n] of Object.entries(now))
        seen[k] = Math.max(seen[k] || 0, n);
    for (const k of Object.keys(seen))
        if (seen[k] < 0.3)
            delete seen[k];
    cs.seen = seen;
}
const HEAVY = ['galleon', 'frigate', 'manowar', 'hero'];
const LIGHT = ['caravel', 'hellburner', 'ketch', 'skiff', 'patrol'];
/** What he would build to answer what he has seen of you, from what he is allowed to build. */
function chooseAnswer(sim, cs, can) {
    const seen = cs.seen || {};
    const sum = (ts) => ts.reduce((a, t) => a + (seen[t] || 0), 0);
    const heavy = sum(HEAVY), light = sum(LIGHT), ketches = seen.ketch || 0;
    const guns = (cs.known || []).filter((k) => { const b = sim.building(k.id); return b && BUILDINGS[b.type].range > 0; }).length;
    const first = (...ts) => ts.find((t) => can.includes(t));
    if (ketches >= 2)
        return first('caravel', 'patrol', 'hellburner');
    if (heavy >= 3 && heavy >= light)
        return first('hellburner', 'manowar', 'frigate');
    if (light >= 4 && light > heavy)
        return first('galleon', 'manowar', 'frigate');
    if (guns >= 2)
        return first('ketch', 'frigate');
    return undefined;
}
/** What the lookout calls when the admiral builds an answer to your fleet (exported for the voice script). */
export const ANSWER_SAID = {
    hellburner: 'Our lookouts report the Spaniards fitting out fireships against our great ships.',
    manowar: 'Word from the Spanish coast: a great ship is building, to match ours.',
    frigate: 'Our lookouts report long-gunned frigates on the Spanish slips.',
    galleon: 'The Spaniards are building galleons to sweep away our light ships.',
    caravel: 'The Spaniards are building fast ships to run down our bomb ketches.',
    patrol: 'The Spaniards are building fast ships to run down our bomb ketches.',
    ketch: 'Our lookouts report bomb galliots building: they mean to batter our forts.',
};
/** What the lookout calls when a beaten wave turns for home. */
export const BREAK_OFF_SAID = 'The Spanish fleet is breaking off! They are running for home.';
// ---- the commander ------------------------------------------------------------------------------------------------
export function runCommander(sim) {
    const s = sim.s;
    const c = s.mission.commander;
    if (!c)
        return;
    const cs = s.commander;
    const ts = s.teams.enemy;
    const mult = DIFF_MULT[s.difficulty];
    if (cs.paused)
        return;
    const smart = c.smart !== false;
    if (smart && !cs.known) {
        // he knows where your harbour is from the start (that is why he came)
        cs.known = s.buildings.filter((b) => b.team === 'player').map((b) => ({ id: b.id, x: b.x, y: b.y }));
        cs.seen = {};
        cs.told = [];
        cs.raids = 0;
        cs.retreats = 0;
        const raid = raidRule(sim);
        cs.nextRaid = raid ? raid.first : 1e9;
        cs.nextScout = c.attack ? Math.max(90, c.attack.first * 0.5) : 1e9;
    }
    if (smart && Math.round(s.time) % 2 === 0)
        look(sim, cs);
    // Income
    if (c.income && s.time >= cs.nextIncome) {
        cs.nextIncome = s.time + Math.max(1, c.income.every);
        ts.timber += Math.round(c.income.timber * mult);
        ts.bullion += Math.round(c.income.bullion * mult);
    }
    const mine = s.buildings.filter((b) => b.team === 'enemy' && b.complete);
    // Harvesters (optional, raidable)
    const wantWorkers = c.harvesters ?? 0;
    if (wantWorkers > 0) {
        const have = s.units.filter((u) => u.team === 'enemy' && UNITS[u.type].worker).length +
            mine.reduce((n, b) => n + b.queue.filter((q) => q.kind === 'unit' && q.type === 'worker').length, 0);
        if (have < wantWorkers) {
            const keep = mine.find((b) => BUILDINGS[b.type].trains.includes('worker') && b.queue.length < 2);
            if (keep && ts.timber >= UNITS.worker.costT) {
                ts.timber -= UNITS.worker.costT;
                keep.queue.push({ kind: 'unit', type: 'worker', time: UNITS.worker.time, costT: UNITS.worker.costT, costB: 0 });
            }
        }
    }
    // Training from the build list, or an answer to your fleet
    const list = c.build || [];
    if (list.length) {
        const army = s.units.filter((u) => u.team === 'enemy' && !UNITS[u.type].worker).length;
        const armyCap = Math.round((c.maxArmy ?? 12) * mult);
        const can = [...new Set([...list, ...(c.answers || [])])].filter((t) => mine.some((b) => BUILDINGS[b.type].trains.includes(t)));
        if (smart && Math.round(s.time) % 2 === 0) {
            cs.answer = chooseAnswer(sim, cs, can);
            if (cs.answer && !(cs.told || []).includes(cs.answer)) {
                (cs.told ||= []).push(cs.answer);
                if (ANSWER_SAID[cs.answer])
                    sim.emit({ t: 'say', who: 'Lookout', text: ANSWER_SAID[cs.answer] });
            }
        }
        for (const b of mine) {
            if (b.queue.length >= 2 || army >= armyCap)
                continue;
            const trains = BUILDINGS[b.type].trains;
            // a building that can make the answer keeps one in its queue; the build list has the other place
            const ans = smart && cs.answer && trains.includes(cs.answer) && !b.queue.some((q) => q.kind === 'unit' && q.type === cs.answer) ? cs.answer : null;
            if (ans) {
                const d = UNITS[ans];
                if (ts.timber >= d.costT && ts.bullion >= d.costB) {
                    ts.timber -= d.costT;
                    ts.bullion -= d.costB;
                    b.queue.push({ kind: 'unit', type: ans, time: d.time, costT: d.costT, costB: d.costB });
                }
                continue;
            }
            // next item on the list this building can make
            for (let k = 0; k < list.length; k++) {
                const type = list[(cs.buildIdx + k) % list.length];
                if (!trains.includes(type))
                    continue;
                const d = UNITS[type];
                if (ts.timber < d.costT || ts.bullion < d.costB)
                    break; // save up for it
                ts.timber -= d.costT;
                ts.bullion -= d.costB;
                b.queue.push({ kind: 'unit', type, time: d.time, costT: d.costT, costB: d.costB });
                cs.buildIdx = (cs.buildIdx + k + 1) % list.length;
                break;
            }
        }
    }
    const home = smart ? muster(sim) : null;
    if (smart) {
        mend(sim, cs, home);
        scout(sim, cs, home);
        raid(sim, cs, home);
        recall(sim, cs, home);
    }
    // Attack waves
    if (c.attack && s.time >= cs.nextAttack) {
        const rally = c.attack.rally ? sim.pt(c.attack.rally) : null;
        const idle = s.units.filter((u) => isArmy(u) && !(smart && busyTag(u)) &&
            (!u.orders.length || u.orders[0].k === 'move' || u.orders[0].k === 'hold'));
        const need = Math.max(1, Math.round(cs.waveSize * mult));
        const late = s.time >= cs.nextAttack + 45; // do not wait forever for a full group
        if (idle.length >= need || (late && idle.length >= Math.ceil(need / 2))) {
            const from = rally || { x: idle[0]?.x ?? 0, y: idle[0]?.y ?? 0 };
            let target = c.attack.target ? sim.pt(c.attack.target) : null;
            if (!target && smart)
                target = weakest(sim, cs, from);
            if (!target) {
                let best = null, bd = Infinity;
                for (const b of s.buildings)
                    if (b.team === 'player') {
                        const d = Math.hypot(b.x - from.x, b.y - from.y);
                        if (d < bd) {
                            bd = d;
                            best = b;
                        }
                    }
                if (best)
                    target = { x: best.x, y: best.y };
                else {
                    const pu = s.units.find((u) => u.team === 'player');
                    if (pu)
                        target = { x: pu.x, y: pu.y };
                }
            }
            if (target) {
                // the wave sails as a fleet: in formation, at its slowest ship's pace
                const wave = idle.slice(0, need + 2);
                cmdMove(sim, wave, target.x, target.y, false, true);
                cs.waves++;
                cs.wave = wave.map((u) => u.id);
                cs.waveFrom = wave.length;
                sim.emit({ t: 'sfx', s: 'warhorn' });
                sim.toast('Enemy fleet sighted: ' + wave.length + ' sail bearing down!');
                cs.nextAttack = s.time + c.attack.every;
                cs.waveSize = Math.min(c.attack.max ?? 30, cs.waveSize + (c.attack.grow ?? 1));
            }
        }
    }
    // Defence: ships near a building under attack come to help
    if (c.defend) {
        for (const b of mine) {
            if (s.time - b.lastHitAt > 3)
                continue;
            for (const u of s.units) {
                if (u.team !== 'enemy' || UNITS[u.type].worker || UNITS[u.type].damage <= 0)
                    continue;
                if (u.tags.includes(MEND) && u.hp < u.maxHp * 0.5)
                    continue; // too hurt to help
                if (u.orders.length && u.orders[0].k !== 'move' && u.orders[0].k !== 'guard' && u.orders[0].k !== 'hold')
                    continue;
                if (Math.hypot(u.x - b.x, u.y - b.y) > c.defend)
                    continue;
                const atk = sim.get(b.lastHitBy);
                const ax = atk ? atk.x : b.x, ay = atk ? atk.y : b.y;
                const back = u.orders[0]?.k === 'guard' ? u.orders[0] : null;
                u.orders = [{ k: 'attack_move', x: ax, y: ay }];
                if (back)
                    u.orders.push(back);
            }
        }
    }
    // Rebuild what was lost
    if (c.rebuild && cs.lost.length) {
        const job = cs.lost[0];
        if (s.time - job.at > 30) {
            const d = BUILDINGS[job.type];
            if (!d || job.type === 'outpost')
                cs.lost.shift();
            else if (ts.timber >= d.costT && ts.bullion >= d.costB) {
                const near = s.units.some((u) => u.team === 'player' && Math.hypot(u.x - job.x, u.y - job.y) < 220);
                if (!near) {
                    ts.timber -= d.costT;
                    ts.bullion -= d.costB;
                    const nb = sim.spawnBuilding(job.type, job.x, job.y, 'enemy', false);
                    nb.selfBuild = true;
                    cs.lost.shift();
                }
            }
        }
    }
}
/** The raid rule: the mission's, or one made from its attack rule (none on easy, none without waves). */
function raidRule(sim) {
    const c = sim.s.mission.commander;
    if (!c || c.raid === false || sim.s.difficulty === 'easy')
        return null;
    if (c.raid)
        return { first: c.raid.first, every: c.raid.every, size: c.raid.size ?? 2 };
    if (!c.attack)
        return null;
    return { first: c.attack.first + c.attack.every / 2, every: c.attack.every, size: 2 };
}
/** The place he knows of where you are weakest, near enough to reach: a building, as world pixels. */
function weakest(sim, cs, from) {
    let best = null, bs = Infinity;
    for (const k of cs.known || []) {
        const b = sim.building(k.id);
        if (!b || b.team !== 'player')
            continue;
        const guard = yourPunchNear(sim, b.x, b.y, 420);
        const econ = KEEP_LINE.includes(b.type) || BUILDINGS[b.type].dropoff || BUILDINGS[b.type].trains.length ? 0.5 : 0;
        const score = Math.hypot(b.x - from.x, b.y - from.y) / 700 + guard / 12 - econ;
        if (score < bs) {
            bs = score;
            best = { x: b.x, y: b.y };
        }
    }
    return best;
}
/** Hurt ships go home; at home they are patched up (a little each second), then rejoin the pool. */
function mend(sim, cs, home) {
    if (!home)
        return;
    for (const u of sim.s.units) {
        if (!isArmy(u) || UNITS[u.type].move === 'land' || UNITS[u.type].suicide)
            continue;
        if (u.tags.includes(MEND)) {
            if (nearHome(sim, u, home))
                u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.03);
            if (u.hp >= u.maxHp * 0.9) {
                untag(u, MEND);
                if (!u.orders.length)
                    u.orders = [{ k: 'move', x: home.x + (sim.rand() - 0.5) * 80, y: home.y + (sim.rand() - 0.5) * 80 }];
            }
            else if (!u.orders.length && !nearHome(sim, u, home))
                u.orders = [{ k: 'move', x: home.x, y: home.y }];
        }
        else if (u.hp < u.maxHp * 0.3 && !nearHome(sim, u, home)) {
            u.tags.push(MEND);
            untag(u, RAID);
            u.orders = [{ k: 'move', x: home.x + (sim.rand() - 0.5) * 60, y: home.y + (sim.rand() - 0.5) * 60 }];
        }
    }
}
/** Now and then the fastest idle ship goes looking across your side of the chart, and comes home. */
function scout(sim, cs, home) {
    const s = sim.s;
    for (const u of s.units)
        if (u.tags.includes(SCOUT) && !u.orders.length)
            untag(u, SCOUT);
    if (!home || s.time < (cs.nextScout ?? 1e9))
        return;
    cs.nextScout = s.time + 150;
    const fast = s.units.filter((u) => isArmy(u) && !busyTag(u) && UNITS[u.type].move !== 'land' && !UNITS[u.type].suicide &&
        (!u.orders.length || u.orders[0].k === 'move')).sort((a, b) => UNITS[b.type].speed - UNITS[a.type].speed)[0];
    if (!fast)
        return;
    // your side of the chart is the far side from his home: three looks there, then back
    const m = sim.map;
    const far = (v, size) => (v > size / 2 ? size * 0.25 : size * 0.75);
    const pts = [0, 1, 2].map(() => ({ x: far(home.x, m.pw) + (sim.rand() - 0.5) * m.pw * 0.45, y: m.ph * (0.15 + sim.rand() * 0.7) }));
    fast.tags.push(SCOUT);
    fast.orders = [...pts.map((p) => ({ k: 'move', x: Math.max(40, Math.min(m.pw - 40, p.x)), y: p.y })), { k: 'move', x: home.x, y: home.y }];
}
/** Between waves, a couple of fast ships go for your workers where your warships are not. */
function raid(sim, cs, home) {
    const s = sim.s;
    for (const u of s.units)
        if (u.tags.includes(RAID) && !u.orders.length)
            untag(u, RAID);
    const rule = raidRule(sim);
    if (!rule || !home || s.time < (cs.nextRaid ?? 1e9))
        return;
    cs.nextRaid = s.time + rule.every;
    const fast = s.units.filter((u) => isArmy(u) && !busyTag(u) && UNITS[u.type].move !== 'land' && !UNITS[u.type].suicide &&
        UNITS[u.type].speed >= 80 && (!u.orders.length || u.orders[0].k === 'move'))
        .sort((a, b) => UNITS[b.type].speed - UNITS[a.type].speed).slice(0, rule.size);
    if (!fast.length)
        return;
    const known = cs.known || [];
    const strength = fast.reduce((a, u) => a + punch(u), 0);
    // workers he can find (near a building of yours he knows of) and can outgun the guard of
    const prey = s.units.filter((u) => u.team === 'player' && UNITS[u.type].worker && known.some((k) => Math.hypot(k.x - u.x, k.y - u.y) < 700))
        .map((u) => ({ u, guard: yourPunchNear(sim, u.x, u.y, 320) }))
        .filter((p) => p.guard < strength * 0.8)
        .sort((a, b) => a.guard - b.guard || Math.hypot(a.u.x - home.x, a.u.y - home.y) - Math.hypot(b.u.x - home.x, b.u.y - home.y))[0];
    if (!prey)
        return;
    for (const u of fast) {
        u.tags.push(RAID);
        u.orders = [{ k: 'attack_move', x: prey.u.x, y: prey.u.y }, { k: 'move', x: home.x, y: home.y }];
    }
    cs.raids = (cs.raids || 0) + 1;
}
/** A wave that has lost a third of its ships and is outgunned where it is fighting is called home. */
function recall(sim, cs, home) {
    if (!cs.wave?.length || !home)
        return;
    const ships = cs.wave.map((id) => sim.unit(id)).filter((u) => Boolean(u) && u.hp > 0 && u.team === 'enemy' && !u.tags.includes(MEND));
    if (!ships.length) {
        cs.wave = [];
        return;
    }
    const cx = ships.reduce((a, u) => a + u.x, 0) / ships.length, cy = ships.reduce((a, u) => a + u.y, 0) / ships.length;
    if (Math.hypot(cx - home.x, cy - home.y) < 300) {
        cs.wave = [];
        return;
    } // home again
    const theirs = ships.reduce((a, u) => a + punch(u), 0);
    const yours = yourPunchNear(sim, cx, cy, 380);
    if (ships.length <= (cs.waveFrom || 0) * 0.67 && yours > theirs * 1.6) {
        cmdMove(sim, ships, home.x, home.y);
        cs.wave = [];
        cs.retreats = (cs.retreats || 0) + 1;
        sim.emit({ t: 'say', who: 'Lookout', text: BREAK_OFF_SAID });
    }
}
export function commanderAttackNow(sim) { sim.s.commander.nextAttack = sim.s.time; }
