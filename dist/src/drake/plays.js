import { missionFromConfig } from './config.js';
import { longestQuiet } from './sim/playtest.js';
import { replay } from './sim/record.js';
import { ENGINE_VERSION, STEP_DT } from './sim/types.js';
import { createWorld } from './sim/world.js';
/** Every kind of order a player can give: what "never used" is counted against. */
export const ORDER_KINDS = [
    'smart', 'move', 'attack', 'patrol', 'unload', 'repair', 'harvest', 'harvestNearest', 'stop', 'hold', 'stance',
    'spyglass', 'broadside', 'rallyCry', 'build', 'cancelBuild', 'train', 'research', 'cancelQueue', 'rally', 'ungarrison',
];
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function drakeSummary(p) {
    const [quiet] = longestQuiet(p.log, p.ticks);
    const out = {
        // "how far plays got" for Drake is which mission, and how it ended
        reached: `${p.title}: ${p.result === 'win' ? 'won' : p.result === 'lose' ? 'lost' : 'left'}`,
        mission: p.title, difficulty: p.difficulty, ended: p.result ? `${p.result}${p.reason ? ` (${p.reason})` : ''}` : 'left',
        ordersPerMinute: Number((p.log.length / Math.max(1, p.time / 60)).toFixed(1)), longestWithNoOrders: mmss(quiet),
        peakFleet: p.tally.peakFleet, idleWorkers: mmss(p.tally.idleWorkerSec),
    };
    if ('shipyard' in p.tally.seen)
        out.firstShipyard = mmss(p.tally.seen.shipyard);
    return out;
}
/** A Drake play as the engine keeps it. */
export function toEnginePlay(p, device) {
    return {
        v: 1, game: 'drake', at: new Date(p.at).toISOString(), saved: new Date().toISOString(),
        outcome: p.result === 'win' ? 'won' : p.result === 'lose' ? 'lost' : 'quit',
        seconds: p.time, time: p.time, device, summary: drakeSummary(p), native: p,
    };
}
export function isDrakePlay(x) {
    const p = x;
    return Boolean(p && p.v === 1 && typeof p.mission === 'string' && Array.isArray(p.log) && typeof p.ticks === 'number' && p.tally);
}
/** Replay a Drake play's orders on a fresh world: does it still end where it ended? null when it cannot be replayed. */
export function replaysTheSame(p) {
    if (!p.whole || p.engine !== ENGINE_VERSION)
        return null;
    try {
        const sim = createWorld(missionFromConfig(p.config), p.difficulty);
        replay(sim, p.log, p.ticks);
        const result = sim.s.outcome?.result ?? null;
        // the same end, and the same tally on the way (the fleet, the idle workers, the milestones): the strong check,
        // since a play left part-way has no result to compare
        return result === p.result && JSON.stringify(sim.tally) === JSON.stringify(p.tally);
    }
    catch {
        return false;
    }
}
const reader = {
    title: 'Drake’s World',
    actions: ORDER_KINDS,
    read(rec) {
        const p = rec.native;
        if (!isDrakePlay(p))
            return { replays: null, summary: rec.summary || {}, presses: 0, taps: 0, waits: [], used: [] };
        // the waits: the stretches between orders (and before the first and after the last), in seconds
        const waits = [];
        let prev = 0;
        for (const t of [...p.log.map((x) => x.t), p.ticks]) {
            waits.push((t - prev) * STEP_DT);
            prev = t;
        }
        return {
            replays: replaysTheSame(p), summary: drakeSummary(p), presses: p.log.length, taps: 0, waits,
            used: [...new Set(p.log.map((x) => x.c))].sort(),
        };
    },
};
export default reader;
