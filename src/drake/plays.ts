/**
 * Drake's World's plays in the shared playtest kit (28 November 2026, the frame port). Drake keeps its own plays (each
 * one its order log, sim/playtest.ts); the host page also hands every one to the engine's store (engine/plays.ts),
 * so "Save my plays" and `pnpm games:plays` cover Drake beside the kids' games. The reader replays a play's orders
 * through the simulation to check it still ends the same way, as the engine does for cartridges.
 */
import type { PlayRecord as EnginePlay } from '../engine/plays.ts';
import type { PlayReader } from '../engine/report.ts';
import { missionFromConfig, type DrakeGameConfig } from './config.ts';
import { longestQuiet, type PlayRecord as DrakePlay } from './sim/playtest.ts';
import { replay, type Cmd } from './sim/record.ts';
import { ENGINE_VERSION, STEP_DT } from './sim/types.ts';
import { createWorld } from './sim/world.ts';

/** Every kind of order a player can give: what "never used" is counted against. */
export const ORDER_KINDS: Cmd['c'][] = [
  'smart', 'move', 'attack', 'patrol', 'unload', 'repair', 'harvest', 'harvestNearest', 'stop', 'hold', 'stance',
  'spyglass', 'broadside', 'rallyCry', 'build', 'cancelBuild', 'train', 'research', 'cancelQueue', 'rally', 'ungarrison',
];

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function drakeSummary(p: DrakePlay): Record<string, string | number | boolean> {
  const [quiet] = longestQuiet(p.log, p.ticks);
  const out: Record<string, string | number | boolean> = {
    // "how far plays got" for Drake is which mission, and how it ended
    reached: `${p.title}: ${p.result === 'win' ? 'won' : p.result === 'lose' ? 'lost' : 'left'}`,
    mission: p.title, difficulty: p.difficulty, ended: p.result ? `${p.result}${p.reason ? ` (${p.reason})` : ''}` : 'left',
    ordersPerMinute: Number((p.log.length / Math.max(1, p.time / 60)).toFixed(1)), longestWithNoOrders: mmss(quiet),
    peakFleet: p.tally.peakFleet, idleWorkers: mmss(p.tally.idleWorkerSec),
  };
  if ('shipyard' in p.tally.seen) out.firstShipyard = mmss(p.tally.seen.shipyard);
  return out;
}

/** A Drake play as the engine keeps it. */
export function toEnginePlay(p: DrakePlay, device: EnginePlay['device']): EnginePlay {
  return {
    v: 1, game: 'drake', at: new Date(p.at).toISOString(), saved: new Date().toISOString(),
    outcome: p.result === 'win' ? 'won' : p.result === 'lose' ? 'lost' : 'quit',
    seconds: p.time, time: p.time, device, summary: drakeSummary(p), native: p,
  };
}

export function isDrakePlay(x: unknown): x is DrakePlay {
  const p = x as DrakePlay;
  return Boolean(p && p.v === 1 && typeof p.mission === 'string' && Array.isArray(p.log) && typeof p.ticks === 'number' && p.tally);
}

/** Replay a Drake play's orders on a fresh world: does it still end where it ended? null when it cannot be replayed. */
export function replaysTheSame(p: DrakePlay): boolean | null {
  if (!p.whole || p.engine !== ENGINE_VERSION) return null;
  try {
    const sim = createWorld(missionFromConfig(p.config as DrakeGameConfig), p.difficulty);
    replay(sim, p.log, p.ticks);
    const result = sim.s.outcome?.result ?? null;
    // the same end, and the same tally on the way (the fleet, the idle workers, the milestones): the strong check,
    // since a play left part-way has no result to compare
    return result === p.result && JSON.stringify(sim.tally) === JSON.stringify(p.tally);
  } catch { return false; }
}

const reader: PlayReader = {
  title: 'Drake’s World',
  actions: ORDER_KINDS,
  read(rec) {
    const p = rec.native;
    if (!isDrakePlay(p)) return { replays: null, summary: rec.summary || {}, presses: 0, taps: 0, waits: [], used: [] };
    // the waits: the stretches between orders (and before the first and after the last), in seconds
    const waits: number[] = [];
    let prev = 0;
    for (const t of [...p.log.map((x) => x.t), p.ticks]) { waits.push((t - prev) * STEP_DT); prev = t; }
    return {
      replays: replaysTheSame(p), summary: drakeSummary(p), presses: p.log.length, taps: 0, waits,
      used: [...new Set(p.log.map((x) => x.c))].sort(),
    };
  },
};
export default reader;
