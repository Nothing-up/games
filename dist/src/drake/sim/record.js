/**
 * Drake's World: the order log (RTS review item 7, 26 November). Every order a player gives goes through `issue`,
 * which stamps it with the tick and runs it. The engine is deterministic, so a fresh world fed the same orders at
 * the same ticks plays the same game again: that is a replay, and it costs a few kilobytes.
 *
 * An order names units and buildings by id (ids are handed out in a fixed order, so they match on replay) and
 * places by world pixels. Orders run between steps: one stamped with tick T runs after step T, before step T+1.
 */
import { cmdAttack, cmdBroadside, cmdBuild, cmdCancelBuild, cmdCancelQueue, cmdHarvest, cmdHarvestNearest, cmdHold, cmdMove, cmdPatrol, cmdRally, cmdRallyCry, cmdRepair, cmdResearch, cmdSpyglass, cmdStance, cmdStop, cmdTrainAny, cmdUngarrison, cmdUnload, smartOrder, } from './orders.js';
import { step } from './step.js';
const units = (sim, ids) => ids.map((id) => sim.unit(id)).filter((u) => Boolean(u));
const blds = (sim, ids) => ids.map((id) => sim.building(id)).filter((b) => Boolean(b));
/** Run one order on the world. Returns what the order functions return (the right-click's verb, a new building). */
export function apply(sim, c) {
    const q = Boolean('q' in c && c.q);
    switch (c.c) {
        case 'smart': return smartOrder(sim, units(sim, c.u), c.x, c.y, q);
        case 'move': return cmdMove(sim, units(sim, c.u), c.x, c.y, q, Boolean(c.a));
        case 'attack': return cmdAttack(sim, units(sim, c.u), c.id, q);
        case 'patrol': return cmdPatrol(sim, units(sim, c.u), c.x, c.y, q);
        case 'unload': return cmdUnload(sim, units(sim, c.u), c.x, c.y, q);
        case 'repair': return cmdRepair(sim, units(sim, c.u), c.id, q);
        case 'harvest': return cmdHarvest(sim, units(sim, c.u), c.id, c.res, q);
        case 'harvestNearest': return cmdHarvestNearest(sim, units(sim, c.u));
        case 'stop': return cmdStop(sim, units(sim, c.u));
        case 'hold': return cmdHold(sim, units(sim, c.u));
        case 'stance': return cmdStance(sim, units(sim, c.u), c.s);
        case 'spyglass': return cmdSpyglass(sim, units(sim, c.u));
        case 'broadside': return cmdBroadside(sim, units(sim, c.u));
        case 'rallyCry': return cmdRallyCry(sim, units(sim, c.u));
        case 'build': return cmdBuild(sim, units(sim, c.u), c.type, c.x, c.y, q);
        case 'cancelBuild': {
            const b = sim.building(c.b);
            return b ? cmdCancelBuild(sim, b) : undefined;
        }
        case 'train': return cmdTrainAny(sim, blds(sim, c.b), c.type);
        case 'research': {
            const b = sim.building(c.b);
            return b ? cmdResearch(sim, b, c.id) : false;
        }
        case 'cancelQueue': {
            const b = sim.building(c.b);
            return b ? cmdCancelQueue(sim, b, c.i) : undefined;
        }
        case 'rally': return cmdRally(sim, blds(sim, c.b), c.x, c.y);
        case 'ungarrison': {
            const b = sim.building(c.b);
            return b ? cmdUngarrison(sim, b) : undefined;
        }
    }
}
/** Give an order: log it against this tick, then run it. */
export function issue(sim, c) {
    sim.log.push({ ...c, t: sim.s.tick });
    return apply(sim, c);
}
/**
 * Plays a log back on a fresh world, a tick at a time. `advance` runs one step (and the orders due before it);
 * the caller drains `sim.events` after each call as it would in a live game.
 */
export class Replayer {
    i = 0;
    sim;
    log;
    constructor(sim, log) { this.sim = sim; this.log = log; }
    /** Orders due now (given at this tick), run in the order they were given. */
    due() {
        let n = 0;
        while (this.i < this.log.length && this.log[this.i].t <= this.sim.s.tick) {
            apply(this.sim, this.log[this.i]);
            this.i++;
            n++;
        }
        return n;
    }
    advance() { this.due(); step(this.sim); }
    /** Orders still to come. */
    get left() { return this.log.length - this.i; }
}
/** Play a whole log on `sim` until the game ends or `maxTicks` pass; the world it ends in. */
export function replay(sim, log, maxTicks) {
    const r = new Replayer(sim, log);
    for (let n = 0; n < maxTicks && !sim.s.outcome; n++) {
        r.advance();
        sim.events.length = 0;
    }
    return sim;
}
