/**
 * Drake's World: playtest numbers (RTS review item 7, 26 November). The scripted plays prove a mission can be won;
 * these say how a person actually played it: when the first shipyard went up, how long workers sat idle, how long
 * money lay unspent, the longest spell with no orders given, and where the game was lost.
 *
 * The tally is kept by the step once a second, so a replay of a play counts the same numbers as the play did.
 * A play record (`PlayRecord`) is what the host keeps: the stage settings, the order log and the tally.
 */
import { UNITS } from './defs.js';
import { ENGINE_VERSION } from './types.js';
export const SAMPLE_EVERY = 15;
export const BANKED = 600;
export function newTally() {
    return { marks: [], samples: [], idleWorkerSec: 0, bankedSec: 0, unarmedSec: 0, peakFleet: 0, seen: {} };
}
const isWarship = (type) => { const d = UNITS[type]; return Boolean(d) && d.damage > 0 && !d.worker && d.move !== 'land'; };
/** Once a second, from the step. Reads the state; changes nothing in it. */
export function observe(sim) {
    const s = sim.s, k = sim.tally;
    const t = Math.round(s.time);
    const mark = (key, what) => { if (!(key in k.seen)) {
        k.seen[key] = t;
        k.marks.push({ t, what });
    } };
    let workers = 0, idle = 0, fleet = 0, foes = 0;
    for (const u of s.units) {
        if (u.team === 'player') {
            if (UNITS[u.type]?.worker) {
                workers++;
                if (!u.orders.length)
                    idle++;
            }
            else if (isWarship(u.type))
                fleet++;
        }
        else if (UNITS[u.type] && !UNITS[u.type].worker && UNITS[u.type].damage > 0)
            foes++;
    }
    const ts = s.teams.player;
    k.idleWorkerSec += idle;
    if (ts.timber + ts.bullion > BANKED)
        k.bankedSec++;
    if (!fleet)
        k.unarmedSec++;
    k.peakFleet = Math.max(k.peakFleet, fleet);
    if (sim.has('player', 'shipyard'))
        mark('shipyard', 'First shipyard up');
    const trainedWar = Object.entries(ts.trained).some(([type, n]) => n > 0 && isWarship(type));
    if (trainedWar)
        mark('warship', 'First warship launched');
    if (s.lastAlert > 0)
        mark('attacked', 'First attacked');
    if (s.stats.shipsLost > 0)
        mark('lostShip', 'First ship lost');
    if (s.stats.shipsSunk > 0)
        mark('sunk', 'First enemy sunk');
    if (s.stats.buildingsLost > 0)
        mark('lostBuilding', 'First building lost');
    if (s.stats.buildingsRazed > 0)
        mark('razed', 'First enemy building razed');
    const waves = s.commander.waves;
    if (waves > 0)
        mark('wave' + waves, 'Enemy wave ' + waves + ' sails');
    for (const o of s.objectives) {
        if (o.state === 'done')
            mark('obj:' + o.id, 'Done: ' + (o.spec.label || o.id));
        else if (o.state === 'failed')
            mark('obj:' + o.id, 'Failed: ' + (o.spec.label || o.id));
    }
    if (t % SAMPLE_EVERY === 0) {
        const buildings = s.buildings.filter((b) => b.team === 'player').length;
        k.samples.push({ t, timber: ts.timber, bullion: ts.bullion, workers, idle, fleet, foes, buildings });
    }
}
/** The longest stretch with no orders given, from the log: [seconds, starting at]. */
export function longestQuiet(log, ticks) {
    let best = 0, at = 0, prev = 0;
    for (const e of [...log.map((x) => x.t), ticks]) {
        if (e - prev > best) {
            best = e - prev;
            at = prev;
        }
        prev = e;
    }
    return [Math.round(best / 30), Math.round(at / 30)];
}
export function playRecord(sim, config, whole) {
    const s = sim.s;
    return {
        v: 1, engine: ENGINE_VERSION, mission: s.mission.id, title: s.mission.title, config, difficulty: s.difficulty, at: Date.now(),
        result: s.outcome?.result ?? null, reason: s.outcome?.reason ?? '', time: Math.round(s.time), ticks: s.tick, whole,
        log: sim.log.slice(), tally: JSON.parse(JSON.stringify(sim.tally)),
    };
}
const mmss = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
/** The few numbers worth showing a player at the end, in plain words. */
export function headline(r) {
    const k = r.tally;
    const [quiet, quietAt] = longestQuiet(r.log, r.ticks);
    const minutes = Math.max(1, r.time / 60);
    const out = [
        { label: 'Orders a minute', value: (r.log.length / minutes).toFixed(1) },
        { label: 'Longest with no orders', value: mmss(quiet) + ' from ' + mmss(quietAt) },
        { label: 'Idle worker time', value: mmss(k.idleWorkerSec) },
        { label: 'Money lying idle', value: mmss(k.bankedSec) },
        { label: 'Biggest fleet', value: String(k.peakFleet) },
    ];
    if ('shipyard' in k.seen)
        out.splice(2, 0, { label: 'First shipyard', value: mmss(k.seen.shipyard) });
    if ('attacked' in k.seen)
        out.push({ label: 'First attacked', value: mmss(k.seen.attacked) });
    return out;
}
export { mmss };
