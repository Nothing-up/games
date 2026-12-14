/** Drake's World: saves. A save is the plain-data state plus the engine version; the map is rebuilt from the mission. */
import { setBlock } from './map.ts';
import type { Tally } from './playtest.ts';
import type { Logged } from './record.ts';
import type { Sim } from './sim.ts';
import type { State } from './types.ts';
import { ENGINE_VERSION } from './types.ts';
import { createWorld } from './world.ts';

function packFog(f: Uint8Array): string {
  // run-length: explored (1) vs not (0), as "count,count,..." starting with unexplored
  const out: number[] = [];
  let cur = 0, n = 0;
  for (let i = 0; i < f.length; i++) {
    const v = f[i] ? 1 : 0;
    if (v === cur) n++;
    else { out.push(n); cur = v; n = 1; }
  }
  out.push(n);
  return out.join(',');
}
function unpackFog(sv: string, f: Uint8Array) {
  if (!sv) return;
  let i = 0, v = 0;
  for (const part of sv.split(',')) {
    const n = Number(part) || 0;
    if (v) f.fill(1, i, Math.min(f.length, i + n));
    i += n; v = 1 - v;
  }
}

export interface SaveFile {
  engine: number;
  missionId: string;
  savedAt: number;
  label: string;
  state: State;
  /** The player's numbered groups (Ctrl+1–9): group number to unit ids. A view setting, kept so a reload keeps them. */
  groups?: Record<string, number[]>;
  /** The orders given so far and the playtest tally, so a resumed game can still be replayed from the start. */
  log?: Logged[];
  tally?: Tally;
}

export function saveGame(sim: Sim, label = '', groups?: Map<number, number[]>): SaveFile {
  sim.s.explored = packFog(sim.fog);
  const state = JSON.parse(JSON.stringify(sim.s)) as State;
  const out: SaveFile = {
    engine: ENGINE_VERSION, missionId: sim.s.mission.id, savedAt: Date.now(), label, state,
    log: sim.log.slice(), tally: JSON.parse(JSON.stringify(sim.tally)) as Tally,
  };
  if (groups && groups.size) {
    out.groups = {};
    for (const [n, ids] of groups) { const live = ids.filter((id) => sim.get(id)); if (live.length) out.groups[String(n)] = live; }
  }
  return out;
}

/** The numbered groups a save carries, with any id no longer in the game dropped. */
export function savedGroups(save: SaveFile | null | undefined, sim: Sim): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [k, ids] of Object.entries(save?.groups || {})) {
    const n = Number(k);
    const live = (Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'number' && sim.get(id));
    if (n >= 1 && n <= 9 && live.length) out.set(n, live);
  }
  return out;
}

/** Rebuild a game from a save; null when the save came from another engine version or mission. */
export function loadGame(save: SaveFile, missionId?: string): Sim | null {
  if (!save || save.engine !== ENGINE_VERSION || !save.state || save.state.v !== ENGINE_VERSION) return null;
  if (missionId && save.missionId !== missionId) return null;
  const st = save.state;
  const sim = createWorld(st.mission, st.difficulty, st.mission.map.seed ?? 1588);
  // throw away the fresh entities, keep the rebuilt map with no buildings on it
  for (const b of sim.s.buildings) setBlock(sim.map, b, false);
  sim.s = st;
  for (const b of st.buildings) setBlock(sim.map, b, true);
  sim.treeById.clear();
  for (const t of st.trees) sim.treeById.set(t.id, t);
  sim.fog.fill(0);
  unpackFog(st.explored, sim.fog);
  sim.rebuildIndex();
  sim.updateFog();
  if (Array.isArray(save.log)) sim.log = save.log.slice();
  if (save.tally && Array.isArray(save.tally.marks)) sim.tally = JSON.parse(JSON.stringify(save.tally)) as Tally;
  return sim;
}
