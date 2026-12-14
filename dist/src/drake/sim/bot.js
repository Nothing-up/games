/**
 * Drake's World: a scripted player for tests. It plays through the same commands as a person: harvest, build a
 * storehouse and shipyard, raise the keep, train an army, and attack the nearest enemy it knows of (it sees all).
 * It proves a mission can be won; it cannot say whether one is fun.
 */
import { BUILDINGS, KEEP_LINE, UNITS } from './defs.js';
import { canPlace, cmdBuild, cmdHarvest, cmdMove, cmdResearch, cmdTrain } from './orders.js';
import { TILE } from './types.js';
function findSpot(sim, type, near) {
    for (let r = 2; r < 18; r++) {
        for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2 + r;
            const x = near.x + Math.cos(a) * r * TILE, y = near.y + Math.sin(a) * r * TILE;
            if (canPlace(sim, 'player', type, x, y).ok)
                return { x, y };
        }
    }
    return null;
}
export function runBot(sim, opt = {}) {
    const s = sim.s;
    if (s.tick % 30 !== 0 || s.outcome)
        return;
    const mine = s.units.filter((u) => u.team === 'player');
    const workers = mine.filter((u) => UNITS[u.type].worker);
    const blds = s.buildings.filter((b) => b.team === 'player');
    const keep = blds.find((b) => KEEP_LINE.includes(b.type) && b.complete);
    const home = keep || blds[0] || mine[0];
    if (!home)
        return;
    const ts = s.teams.player;
    // idle workers: two thirds timber, one third bullion
    workers.forEach((w, i) => {
        if (w.orders.length)
            return;
        const unfinished = blds.find((b) => !b.complete);
        if (unfinished && i % 3 === 0) {
            w.orders = [{ k: 'build', id: unfinished.id }];
            return;
        }
        const shoal = s.shoals.filter((x) => x.bullion > 0).sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y))[0];
        const wantBullion = ts.bullion < ts.timber * 0.6 + 60;
        if (shoal && wantBullion && i % 3 === 2)
            cmdHarvest(sim, [w], shoal.id, 'bullion');
        else {
            const t = sim.nearestTree(w.x, w.y);
            if (t)
                cmdHarvest(sim, [w], t.id, 'timber');
        }
    });
    if (keep && workers.length < 9 && keep.queue.length < 1)
        cmdTrain(sim, keep, 'worker');
    // rebalance: too much bullion, send its workers back to the woods
    if (ts.bullion > ts.timber * 2 + 300)
        for (const w of workers)
            if (w.orders[0]?.k === 'harvest' && w.orders[0].res === 'bullion' && !w.cargo)
                w.orders = [];
    const have = (t) => blds.some((b) => b.type === t);
    const builder = () => workers.find((w) => !w.orders.length || w.orders[0].k === 'harvest');
    const tryBuild = (t) => {
        if (have(t) || sim.whyNot('player', t))
            return false;
        const [ct, cb] = sim.costOf(t);
        if (!sim.afford('player', ct, cb))
            return true; // saving for it
        const w = builder();
        if (!w)
            return true;
        const spot = findSpot(sim, t, home);
        if (spot)
            cmdBuild(sim, [w], t, spot.x, spot.y);
        return true;
    };
    if (sim.used('player') >= sim.cap('player') - 1 && ts.timber >= 100 && !blds.some((b) => b.type === 'storehouse' && !b.complete)) {
        const w = builder();
        const spot = w && findSpot(sim, 'storehouse', home);
        if (w && spot && !sim.whyNot('player', 'storehouse'))
            cmdBuild(sim, [w], 'storehouse', spot.x, spot.y);
    }
    const army0 = mine.filter((u) => UNITS[u.type].damage > 0 && !UNITS[u.type].worker).length;
    let saving = false;
    if (!tryBuild('shipyard') && keep && keep.type === 'keep' && !sim.whyNot('player', 'harbour') && army0 >= 3) {
        // raise the keep: stop training workers there and save up for it
        saving = true;
        if (!keep.queue.length)
            cmdResearch(sim, keep, 'harbour');
    }
    if (sim.tier('player') >= 2 && tryBuild('foundry'))
        saving = true;
    // army
    const order = opt.build || ['galleon', 'caravel', 'frigate', 'galleon'];
    for (const b of blds) {
        if (saving && ts.timber < 500)
            break;
        if (!b.complete || b.queue.length >= 2)
            continue;
        for (const t of order)
            if (BUILDINGS[b.type].trains.includes(t) && !sim.whyNot('player', t)) {
                if (cmdTrain(sim, b, t))
                    break;
            }
    }
    const army = mine.filter((u) => UNITS[u.type].damage > 0 && !UNITS[u.type].worker);
    const idleArmy = army.filter((u) => !u.orders.length || (u.orders[0].k === 'attack' && u.orders[0].auto));
    if (idleArmy.length >= (opt.armyFirst ?? 6)) {
        const target = nearestEnemy(sim, idleArmy[0]);
        if (target)
            cmdMove(sim, idleArmy, target.x, target.y, false, true);
    }
}
function nearestEnemy(sim, from) {
    let best = null, bd = Infinity;
    for (const e of [...sim.s.units, ...sim.s.buildings]) {
        if (e.team === 'player')
            continue;
        if ('orders' in e && UNITS[e.type].move === 'land' && UNITS[from.type].move !== 'land')
            continue;
        const d = Math.hypot(e.x - from.x, e.y - from.y);
        if (d < bd) {
            bd = d;
            best = e;
        }
    }
    return best ? { x: best.x, y: best.y } : null;
}
