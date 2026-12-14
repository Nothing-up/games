/**
 * Drake's World: playtest numbers (RTS review item 7, 26 November). The scripted plays prove a mission can be won;
 * these say how a person actually played it: when the first shipyard went up, how long workers sat idle, how long
 * money lay unspent, the longest spell with no orders given, and where the game was lost.
 *
 * The tally is kept by the step once a second, so a replay of a play counts the same numbers as the play did.
 * A play record (`PlayRecord`) is what the host keeps: the stage settings, the order log and the tally.
 */
import { UNITS } from './defs.ts';
import type { Logged } from './record.ts';
import type { Sim } from './sim.ts';
import type { Difficulty } from './types.ts';
import { ENGINE_VERSION } from './types.ts';

/** A snapshot every `SAMPLE_EVERY` seconds. */
export interface Sample { t: number; timber: number; bullion: number; workers: number; idle: number; fleet: number; foes: number; buildings: number }

export interface Tally {
  /** Milestones in the order they happened: seconds and what. */
  marks: { t: number; what: string }[];
  samples: Sample[];
  /** Worker-seconds spent with no orders. */
  idleWorkerSec: number;
  /** Seconds with more than `BANKED` timber and bullion unspent. */
  bankedSec: number;
  /** Seconds the player had no warship. */
  unarmedSec: number;
  peakFleet: number;
  /** Flags for milestones already marked. */
  seen: Record<string, number>;
}

export const SAMPLE_EVERY = 15;
export const BANKED = 600;

export function newTally(): Tally {
  return { marks: [], samples: [], idleWorkerSec: 0, bankedSec: 0, unarmedSec: 0, peakFleet: 0, seen: {} };
}

const isWarship = (type: string) => { const d = UNITS[type]; return Boolean(d) && d.damage > 0 && !d.worker && d.move !== 'land'; };

/** Once a second, from the step. Reads the state; changes nothing in it. */
export function observe(sim: Sim) {
  const s = sim.s, k = sim.tally;
  const t = Math.round(s.time);
  const mark = (key: string, what: string) => { if (!(key in k.seen)) { k.seen[key] = t; k.marks.push({ t, what }); } };

  let workers = 0, idle = 0, fleet = 0, foes = 0;
  for (const u of s.units) {
    if (u.team === 'player') {
      if (UNITS[u.type]?.worker) { workers++; if (!u.orders.length) idle++; }
      else if (isWarship(u.type)) fleet++;
    } else if (UNITS[u.type] && !UNITS[u.type].worker && UNITS[u.type].damage > 0) foes++;
  }
  const ts = s.teams.player;
  k.idleWorkerSec += idle;
  if (ts.timber + ts.bullion > BANKED) k.bankedSec++;
  if (!fleet) k.unarmedSec++;
  k.peakFleet = Math.max(k.peakFleet, fleet);

  if (sim.has('player', 'shipyard')) mark('shipyard', 'First shipyard up');
  const trainedWar = Object.entries(ts.trained).some(([type, n]) => n > 0 && isWarship(type));
  if (trainedWar) mark('warship', 'First warship launched');
  if (s.lastAlert > 0) mark('attacked', 'First attacked');
  if (s.stats.shipsLost > 0) mark('lostShip', 'First ship lost');
  if (s.stats.shipsSunk > 0) mark('sunk', 'First enemy sunk');
  if (s.stats.buildingsLost > 0) mark('lostBuilding', 'First building lost');
  if (s.stats.buildingsRazed > 0) mark('razed', 'First enemy building razed');
  const waves = s.commander.waves;
  if (waves > 0) mark('wave' + waves, 'Enemy wave ' + waves + ' sails');
  for (const o of s.objectives) {
    if (o.state === 'done') mark('obj:' + o.id, 'Done: ' + (o.spec.label || o.id));
    else if (o.state === 'failed') mark('obj:' + o.id, 'Failed: ' + (o.spec.label || o.id));
  }
  if (t % SAMPLE_EVERY === 0) {
    const buildings = s.buildings.filter((b) => b.team === 'player').length;
    k.samples.push({ t, timber: ts.timber, bullion: ts.bullion, workers, idle, fleet, foes, buildings });
  }
}

/** The player's own word on a mission, asked when it ends (look-and-feel plan, phase 5): fun and hard, 1 to 5. */
export interface Answers { fun?: number; hard?: number; note?: string }

/**
 * What the screen saw, kept beside the tally and outside the rules (phase 5): the window, how the player pointed,
 * the frame rate, the water, and whether the classic controls were found at all.
 */
export interface ScreenNotes {
  w: number;
  h: number;
  touch: boolean;
  mouse: boolean;
  /** The host's view: the game filling the window, or the browser's full screen. */
  fill?: boolean;
  fullscreen?: boolean;
  /** Milliseconds between frames: the middle one and the slow end (95th). */
  frameP50: number;
  frameP95: number;
  sea: 'living' | 'plain';
  /** The water went plain by itself, because frames were slow. */
  seaFellBack: boolean;
  groupsSet: number;
  groupsUsed: number;
  attackMove: number;
  /** Command card orders given by key, and by clicking the card. */
  hotkeys: number;
  buttons: number;
}

/** What a play record keeps: enough to replay the game and to read the numbers without replaying it. */
export interface PlayRecord {
  answers?: Answers;
  screen?: ScreenNotes;
  v: 1;
  engine: number;
  /** The mission id (`sea-dogs/03`, `skirmish`, `stage`). */
  mission: string;
  title: string;
  /** The stage settings the game was launched with (a mission id, a skirmish seed and size). */
  config: Record<string, unknown>;
  difficulty: Difficulty;
  /** When it was played (ms since 1970). */
  at: number;
  result: 'win' | 'lose' | null;
  reason: string;
  /** Game seconds played. */
  time: number;
  ticks: number;
  /** False when the game was resumed from a save made before orders were logged: it cannot be replayed. */
  whole: boolean;
  log: Logged[];
  tally: Tally;
}

/** The longest stretch with no orders given, from the log: [seconds, starting at]. */
export function longestQuiet(log: Logged[], ticks: number): [number, number] {
  let best = 0, at = 0, prev = 0;
  for (const e of [...log.map((x) => x.t), ticks]) {
    if (e - prev > best) { best = e - prev; at = prev; }
    prev = e;
  }
  return [Math.round(best / 30), Math.round(at / 30)];
}

export function playRecord(sim: Sim, config: Record<string, unknown>, whole: boolean): PlayRecord {
  const s = sim.s;
  return {
    v: 1, engine: ENGINE_VERSION, mission: s.mission.id, title: s.mission.title, config, difficulty: s.difficulty, at: Date.now(),
    result: s.outcome?.result ?? null, reason: s.outcome?.reason ?? '', time: Math.round(s.time), ticks: s.tick, whole,
    log: sim.log.slice(), tally: JSON.parse(JSON.stringify(sim.tally)) as Tally,
  };
}

const mmss = (sec: number) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');

/** The few numbers worth showing a player at the end, in plain words. */
export function headline(r: Pick<PlayRecord, 'log' | 'ticks' | 'time' | 'tally'>): { label: string; value: string }[] {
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
  if ('shipyard' in k.seen) out.splice(2, 0, { label: 'First shipyard', value: mmss(k.seen.shipyard) });
  if ('attacked' in k.seen) out.push({ label: 'First attacked', value: mmss(k.seen.attacked) });
  return out;
}

export { mmss };
