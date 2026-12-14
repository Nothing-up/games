/**
 * Drake's World: the order log (RTS review item 7, 26 November). Every order a player gives goes through `issue`,
 * which stamps it with the tick and runs it. The engine is deterministic, so a fresh world fed the same orders at
 * the same ticks plays the same game again: that is a replay, and it costs a few kilobytes.
 *
 * An order names units and buildings by id (ids are handed out in a fixed order, so they match on replay) and
 * places by world pixels. Orders run between steps: one stamped with tick T runs after step T, before step T+1.
 */
import {
  cmdAttack, cmdBroadside, cmdBuild, cmdCancelBuild, cmdCancelQueue, cmdHarvest, cmdHarvestNearest, cmdHold, cmdMove,
  cmdPatrol, cmdRally, cmdRallyCry, cmdRepair, cmdResearch, cmdSpyglass, cmdStance, cmdStop, cmdTrainAny, cmdUngarrison,
  cmdUnload, smartOrder,
} from './orders.ts';
import type { Sim } from './sim.ts';
import type { Building, Stance, Unit } from './types.ts';
import { step } from './step.ts';

/** One order, as plain data. `u` lists unit ids, `b` building ids; `q` queues it after the orders already given. */
export type Cmd =
  | { c: 'smart'; u: number[]; x: number; y: number; q?: 1 }
  | { c: 'move'; u: number[]; x: number; y: number; q?: 1; a?: 1 }
  | { c: 'attack'; u: number[]; id: number; q?: 1 }
  | { c: 'patrol'; u: number[]; x: number; y: number; q?: 1 }
  | { c: 'unload'; u: number[]; x: number; y: number; q?: 1 }
  | { c: 'repair'; u: number[]; id: number; q?: 1 }
  | { c: 'harvest'; u: number[]; id: number; res: 'timber' | 'bullion'; q?: 1 }
  | { c: 'harvestNearest'; u: number[] }
  | { c: 'stop'; u: number[] }
  | { c: 'hold'; u: number[] }
  | { c: 'stance'; u: number[]; s: Stance }
  | { c: 'spyglass'; u: number[] }
  | { c: 'broadside'; u: number[] }
  | { c: 'rallyCry'; u: number[] }
  | { c: 'build'; u: number[]; type: string; x: number; y: number; q?: 1 }
  | { c: 'cancelBuild'; b: number }
  | { c: 'train'; b: number[]; type: string }
  | { c: 'research'; b: number; id: string }
  | { c: 'cancelQueue'; b: number; i: number }
  | { c: 'rally'; b: number[]; x: number; y: number }
  | { c: 'ungarrison'; b: number };

/** An order with the tick it was given on. */
export type Logged = Cmd & { t: number };

const units = (sim: Sim, ids: number[]): Unit[] => ids.map((id) => sim.unit(id)).filter((u): u is Unit => Boolean(u));
const blds = (sim: Sim, ids: number[]): Building[] => ids.map((id) => sim.building(id)).filter((b): b is Building => Boolean(b));

/** Run one order on the world. Returns what the order functions return (the right-click's verb, a new building). */
export function apply(sim: Sim, c: Cmd): unknown {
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
    case 'cancelBuild': { const b = sim.building(c.b); return b ? cmdCancelBuild(sim, b) : undefined; }
    case 'train': return cmdTrainAny(sim, blds(sim, c.b), c.type);
    case 'research': { const b = sim.building(c.b); return b ? cmdResearch(sim, b, c.id) : false; }
    case 'cancelQueue': { const b = sim.building(c.b); return b ? cmdCancelQueue(sim, b, c.i) : undefined; }
    case 'rally': return cmdRally(sim, blds(sim, c.b), c.x, c.y);
    case 'ungarrison': { const b = sim.building(c.b); return b ? cmdUngarrison(sim, b) : undefined; }
  }
}

/** Give an order: log it against this tick, then run it. */
export function issue(sim: Sim, c: Cmd): unknown {
  sim.log.push({ ...c, t: sim.s.tick } as Logged);
  return apply(sim, c);
}

/**
 * Plays a log back on a fresh world, a tick at a time. `advance` runs one step (and the orders due before it);
 * the caller drains `sim.events` after each call as it would in a live game.
 */
export class Replayer {
  i = 0;
  sim: Sim;
  log: Logged[];
  constructor(sim: Sim, log: Logged[]) { this.sim = sim; this.log = log; }
  /** Orders due now (given at this tick), run in the order they were given. */
  due(): number {
    let n = 0;
    while (this.i < this.log.length && this.log[this.i].t <= this.sim.s.tick) { apply(this.sim, this.log[this.i]); this.i++; n++; }
    return n;
  }
  advance() { this.due(); step(this.sim); }
  /** Orders still to come. */
  get left() { return this.log.length - this.i; }
}

/** Play a whole log on `sim` until the game ends or `maxTicks` pass; the world it ends in. */
export function replay(sim: Sim, log: Logged[], maxTicks: number): Sim {
  const r = new Replayer(sim, log);
  for (let n = 0; n < maxTicks && !sim.s.outcome; n++) { r.advance(); sim.events.length = 0; }
  return sim;
}
