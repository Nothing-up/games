/** Drake's World: saves. A save is the plain-data state plus the engine version; the map is rebuilt from the mission. */
import { setBlock } from './map.js';
import { ENGINE_VERSION } from './types.js';
import { createWorld } from './world.js';
function packFog(f) {
    // run-length: explored (1) vs not (0), as "count,count,..." starting with unexplored
    const out = [];
    let cur = 0, n = 0;
    for (let i = 0; i < f.length; i++) {
        const v = f[i] ? 1 : 0;
        if (v === cur)
            n++;
        else {
            out.push(n);
            cur = v;
            n = 1;
        }
    }
    out.push(n);
    return out.join(',');
}
function unpackFog(sv, f) {
    if (!sv)
        return;
    let i = 0, v = 0;
    for (const part of sv.split(',')) {
        const n = Number(part) || 0;
        if (v)
            f.fill(1, i, Math.min(f.length, i + n));
        i += n;
        v = 1 - v;
    }
}
export function saveGame(sim, label = '', groups) {
    sim.s.explored = packFog(sim.fog);
    const state = JSON.parse(JSON.stringify(sim.s));
    const out = {
        engine: ENGINE_VERSION, missionId: sim.s.mission.id, savedAt: Date.now(), label, state,
        log: sim.log.slice(), tally: JSON.parse(JSON.stringify(sim.tally)),
    };
    if (groups && groups.size) {
        out.groups = {};
        for (const [n, ids] of groups) {
            const live = ids.filter((id) => sim.get(id));
            if (live.length)
                out.groups[String(n)] = live;
        }
    }
    return out;
}
/** The numbered groups a save carries, with any id no longer in the game dropped. */
export function savedGroups(save, sim) {
    const out = new Map();
    for (const [k, ids] of Object.entries(save?.groups || {})) {
        const n = Number(k);
        const live = (Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'number' && sim.get(id));
        if (n >= 1 && n <= 9 && live.length)
            out.set(n, live);
    }
    return out;
}
/** Rebuild a game from a save; null when the save came from another engine version or mission. */
export function loadGame(save, missionId) {
    if (!save || save.engine !== ENGINE_VERSION || !save.state || save.state.v !== ENGINE_VERSION)
        return null;
    if (missionId && save.missionId !== missionId)
        return null;
    const st = save.state;
    const sim = createWorld(st.mission, st.difficulty, st.mission.map.seed ?? 1588);
    // throw away the fresh entities, keep the rebuilt map with no buildings on it
    for (const b of sim.s.buildings)
        setBlock(sim.map, b, false);
    sim.s = st;
    for (const b of st.buildings)
        setBlock(sim.map, b, true);
    sim.treeById.clear();
    for (const t of st.trees)
        sim.treeById.set(t.id, t);
    sim.fog.fill(0);
    unpackFog(st.explored, sim.fog);
    sim.rebuildIndex();
    sim.updateFog();
    if (Array.isArray(save.log))
        sim.log = save.log.slice();
    if (save.tally && Array.isArray(save.tally.marks))
        sim.tally = JSON.parse(JSON.stringify(save.tally));
    return sim;
}
