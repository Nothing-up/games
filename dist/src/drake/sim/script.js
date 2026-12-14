/**
 * Drake's World: mission scripting. Triggers ("when this happens, do that"), objectives, losing and winning.
 * Runs every step; the slower checks run every sixth step.
 */
import { BUILDINGS, KEEP_LINE, UNITS } from './defs.js';
import { commanderAttackNow } from './commander.js';
import { objectiveId } from './world.js';
function tagged(sim, tag) {
    const us = sim.s.units.filter((u) => u.tags.includes(tag));
    const bs = sim.s.buildings.filter((b) => b.tags.includes(tag));
    // passengers and garrisons still count as alive
    for (const u of sim.s.units)
        for (const p of u.passengers)
            if (p.tags.includes(tag))
                us.push(p);
    for (const b of sim.s.buildings)
        for (const g of b.garrison)
            if (g.tags.includes(tag))
                us.push(g);
    return { us, bs, n: us.length + bs.length };
}
/** Who is in a 'hold' area: an armed ship of ours, and any enemy ship. The hold's clock runs only on mine && !theirs. */
function holding(sim, area) {
    const s = sim.s;
    const mine = s.units.some((u) => u.team === 'player' && UNITS[u.type].damage > 0 && sim.inArea(area, u.x, u.y));
    const theirs = s.units.some((u) => u.team === 'enemy' && sim.inArea(area, u.x, u.y));
    return { mine, theirs };
}
function enemiesLeft(sim) {
    return sim.s.units.filter((u) => u.team === 'enemy').length + sim.s.buildings.filter((b) => b.team === 'enemy').length;
}
/** Spawns of enemies still to come from triggers that have not fired. */
function pendingEnemySpawns(sim) {
    let n = 0;
    (sim.s.mission.triggers || []).forEach((t, i) => {
        const id = t.id || 't' + i;
        if (sim.s.fired[id] || !('time' in t.when))
            return;
        for (const d of t.do)
            if ('spawn' in d && (d.team ?? 'enemy') === 'enemy')
                n++;
    });
    return n;
}
function whenTrue(sim, w, id) {
    const s = sim.s;
    if ('start' in w)
        return s.tick === 1;
    if ('time' in w)
        return s.time >= w.time;
    if ('every' in w) {
        const from = w.from ?? w.every;
        if (s.time < from || (w.until !== undefined && s.time > w.until))
            return false;
        const last = s.lastEvery[id] ?? from - w.every;
        if (s.time - last >= w.every - 1e-6) {
            s.lastEvery[id] = s.time;
            return true;
        }
        return false;
    }
    if ('destroyed' in w)
        return s.tick > 1 && tagged(sim, w.destroyed).n === 0;
    if ('built' in w)
        return s.buildings.some((b) => b.team === (w.team ?? 'player') && b.complete && b.type === w.built);
    if ('trained' in w)
        return (s.teams.player.trained[w.trained] || 0) >= (w.count ?? 1);
    if ('enter' in w) {
        const team = w.team ?? 'player';
        return s.units.some((u) => u.team === team && (!w.tag || u.tags.includes(w.tag)) && sim.inArea(w.enter, u.x, u.y));
    }
    if ('resource' in w)
        return s.teams.player[w.resource] >= w.atLeast;
    if ('objective' in w)
        return s.objectives.some((o) => o.id === w.objective && o.state === w.state);
    if ('countdown' in w) {
        const c = s.countdowns.find((x) => x.id === w.countdown);
        if (c && s.time >= c.endsAt) {
            s.countdowns = s.countdowns.filter((x) => x !== c);
            return true;
        }
        return false;
    }
    if ('hp_below' in w) {
        const { us, bs } = tagged(sim, w.hp_below);
        return [...us, ...bs].some((e) => e.hp / e.maxHp * 100 < w.pct);
    }
    if ('enemies_left' in w)
        return s.tick > 1 && enemiesLeft(sim) <= w.enemies_left;
    return false;
}
function orderFor(sim, kind, to, from) {
    if (kind === 'guard')
        return { k: 'guard', x: from.x, y: from.y, r: 230 };
    if (kind === 'raid')
        return { k: 'raid' };
    if (!to)
        return null;
    if (kind === 'move')
        return { k: 'move', x: to.x, y: to.y };
    if (kind === 'patrol')
        return { k: 'patrol', ax: from.x, ay: from.y, bx: to.x, by: to.y, leg: 1 };
    return { k: 'attack_move', x: to.x, y: to.y };
}
function addObjective(sim, spec, hidden = false) {
    const id = objectiveId(spec, sim.s.objectives.length);
    if (sim.s.objectives.some((o) => o.id === id))
        return;
    sim.s.objectives.push({ id, spec, state: 'active', hidden: hidden || Boolean(spec.hidden), progress: 0 });
    sim.emit({ t: 'objectives' });
}
export function doActions(sim, list) {
    const s = sim.s;
    for (const d of list) {
        if ('say' in d)
            sim.emit({ t: 'say', who: d.who || s.mission.speaker || 'Drake', text: d.say });
        else if ('spawn' in d) {
            const team = d.team ?? 'enemy';
            const at = sim.pt(d.at);
            const to = d.to ? sim.pt(d.to) : null;
            let k = 0;
            for (const sp of d.spawn) {
                const n = Math.max(1, Math.min(12, sp.count ?? 1));
                for (let i = 0; i < n; i++, k++) {
                    const u = sim.spawnUnit(sp.type, at.x + ((k % 3) - 1) * 34, at.y + (Math.floor(k / 3) - 1) * 34, team, d.tag);
                    if (team === 'enemy' && !d.tag)
                        u.tags.push('cmdr');
                    const o = orderFor(sim, d.order ?? (to ? 'attack_move' : team === 'enemy' ? 'raid' : undefined), to, { x: u.x, y: u.y });
                    if (o)
                        u.orders.push(o);
                }
            }
            if (team === 'enemy')
                sim.emit({ t: 'sfx', s: 'warhorn' });
        }
        else if ('order' in d) {
            const { us } = tagged(sim, d.order);
            for (const u of us) {
                if (d.move)
                    u.orders = [{ k: 'move', ...sim.pt(d.move) }];
                else if (d.attack_move)
                    u.orders = [{ k: 'attack_move', ...sim.pt(d.attack_move) }];
                else if (d.patrol) {
                    const a = sim.pt(d.patrol[0]), b = sim.pt(d.patrol[1]);
                    u.orders = [{ k: 'patrol', ax: a.x, ay: a.y, bx: b.x, by: b.y, leg: 1 }];
                }
            }
        }
        else if ('reveal' in d) {
            const p = sim.pt(d.reveal);
            s.flares.push({ x: p.x, y: p.y, r: (d.radius ?? 6) * 32, until: s.time + (d.seconds ?? 12) });
            sim.updateFog();
        }
        else if ('objective_add' in d)
            addObjective(sim, d.objective_add);
        else if ('objective_reveal' in d) {
            const o = s.objectives.find((x) => x.id === d.objective_reveal);
            if (o && o.hidden) {
                o.hidden = false;
                sim.emit({ t: 'objectives' });
                sim.emit({ t: 'sfx', s: 'objective' });
            }
        }
        else if ('objective_done' in d)
            setObj(sim, d.objective_done, 'done');
        else if ('objective_fail' in d)
            setObj(sim, d.objective_fail, 'failed');
        else if ('win' in d)
            end(sim, 'win', 'Objectives complete');
        else if ('lose' in d)
            end(sim, 'lose', d.lose);
        else if ('give' in d) {
            const ts = s.teams[d.team ?? 'player'];
            ts.timber += d.give.timber || 0;
            ts.bullion += d.give.bullion || 0;
        }
        else if ('unlock' in d) {
            for (const id of d.unlock)
                if (!s.teams.player.unlocked.includes(id))
                    s.teams.player.unlocked.push(id);
            sim.emit({ t: 'sfx', s: 'objective' });
            sim.toast('New orders: ' + d.unlock.map((id) => UNITS[id] ? sim.unitName(id, 'player') : BUILDINGS[id] ? sim.buildingName(id, 'player') : id).join(', ') + ' available.');
        }
        else if ('camera' in d)
            sim.emit({ t: 'camera', ...sim.pt(d.camera) });
        else if ('countdown' in d) {
            s.countdowns = s.countdowns.filter((c) => c.id !== d.countdown);
            s.countdowns.push({ id: d.countdown, label: d.label, endsAt: s.time + d.seconds });
        }
        else if ('countdown_stop' in d)
            s.countdowns = s.countdowns.filter((c) => c.id !== d.countdown_stop);
        else if ('commander' in d) {
            if (d.commander === 'attack_now')
                commanderAttackNow(sim);
            else
                s.commander.paused = d.commander === 'pause';
        }
    }
}
function setObj(sim, id, state) {
    const o = sim.s.objectives.find((x) => x.id === id);
    if (!o || o.state !== 'active')
        return;
    o.state = state;
    o.hidden = false;
    sim.emit({ t: 'objectives' });
    sim.emit({ t: 'sfx', s: state === 'done' ? 'objective' : 'fail' });
    sim.toast((state === 'done' ? 'Objective complete: ' : 'Objective failed: ') + objectiveText(sim, o).label);
    sim.hook('objective', { id, state });
}
export function end(sim, result, reason) {
    if (sim.s.outcome)
        return;
    sim.s.outcome = { result, reason };
    sim.emit({ t: 'outcome', result, reason });
    sim.emit({ t: 'sfx', s: result === 'win' ? 'victory' : 'defeat' });
}
// ---- objectives -----------------------------------------------------------------------------------------------
export function objectiveText(sim, o) {
    const s = sim.s;
    const sp = o.spec;
    const fac = (t) => (UNITS[t] ? sim.unitName(t, 'player') : BUILDINGS[t] ? sim.buildingName(t, 'player') : t);
    switch (sp.type) {
        case 'build': {
            const need = sp.count ?? 1;
            const have = s.buildings.filter((b) => b.team === 'player' && b.complete && b.type === sp.target).length;
            const prog = s.buildings.find((b) => b.team === 'player' && !b.complete && b.type === sp.target);
            return { label: sp.label || 'Build ' + (need > 1 ? need + ' ' : 'a ') + fac(sp.target), detail: o.state === 'done' ? '' : prog ? Math.floor(prog.progress * 100) + '%' : Math.min(have, need) + '/' + need };
        }
        case 'train': {
            const need = sp.count ?? 1, have = s.teams.player.trained[sp.target] || 0;
            return { label: sp.label || 'Launch ' + need + ' ' + fac(sp.target), detail: Math.min(have, need) + '/' + need };
        }
        case 'harvest_timber': return { label: sp.label || 'Harvest ' + sp.amount + ' Timber', detail: Math.min(s.teams.player.totalTimber, sp.amount) + '/' + sp.amount };
        case 'harvest_bullion': return { label: sp.label || 'Gather ' + sp.amount + ' Bullion', detail: Math.min(s.teams.player.totalBullion, sp.amount) + '/' + sp.amount };
        case 'destroy_enemies': {
            const n = enemiesLeft(sim) + pendingEnemySpawns(sim);
            return { label: sp.label || 'Destroy every enemy ship and building', detail: n ? n + ' left' : '' };
        }
        case 'destroy': {
            const n = tagged(sim, sp.tag).n;
            if (sp.count) {
                const sunk = Math.max(0, o.progress - n);
                return { label: sp.label || 'Destroy ' + sp.count + ' ' + sp.tag, detail: Math.min(sunk, sp.count) + '/' + sp.count };
            }
            return { label: sp.label || 'Destroy ' + sp.tag, detail: n ? n + ' left' : '' };
        }
        case 'destroy_buildings': {
            const n = s.buildings.filter((b) => b.team === 'enemy' && (!sp.target || b.type === sp.target || (sp.target === 'keep' && KEEP_LINE.includes(b.type)))).length;
            return { label: sp.label || 'Destroy every enemy building', detail: n ? n + ' left' : '' };
        }
        case 'survive': return { label: sp.label || 'Survive', detail: o.state === 'active' ? fmt(Math.max(0, sp.seconds - s.time)) + ' left' : '' };
        case 'reach': return { label: sp.label || 'Reach ' + sp.area, detail: '' };
        case 'escort': return { label: sp.label || 'Bring ' + sp.tag + ' to ' + sp.area, detail: '' };
        case 'protect': return { label: sp.label || 'Keep ' + sp.tag + ' afloat', detail: '' };
        case 'hold': {
            if (o.state !== 'active')
                return { label: sp.label || 'Hold ' + sp.area, detail: '' };
            // the clock only runs while one of ours is inside and none of theirs: say so when it has stopped
            const { mine, theirs } = holding(sim, sp.area);
            const left = fmt(Math.max(0, sp.seconds - o.progress));
            return { label: sp.label || 'Hold ' + sp.area, detail: theirs ? left + ' left, stopped: sink the enemy ship inside' : !mine ? left + ' left, stopped: bring a warship in' : left + ' to go' };
        }
    }
    return { label: 'Objective', detail: '' };
}
export function fmt(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
}
function evalObjective(sim, o) {
    if (o.state !== 'active' || o.hidden)
        return;
    const s = sim.s;
    const sp = o.spec;
    let done = false;
    switch (sp.type) {
        case 'build':
            done = s.buildings.filter((b) => b.team === 'player' && b.complete && b.type === sp.target).length >= (sp.count ?? 1);
            break;
        case 'train':
            done = (s.teams.player.trained[sp.target] || 0) >= (sp.count ?? 1);
            break;
        case 'harvest_timber':
            done = s.teams.player.totalTimber >= sp.amount;
            break;
        case 'harvest_bullion':
            done = s.teams.player.totalBullion >= sp.amount;
            break;
        case 'destroy_enemies':
            done = s.tick > 2 && enemiesLeft(sim) === 0 && pendingEnemySpawns(sim) === 0;
            break;
        case 'destroy': {
            const n = tagged(sim, sp.tag).n;
            if (!o.progress)
                o.progress = n; // how many there were when it began
            done = s.tick > 2 && (sp.count ? o.progress - n >= sp.count : n === 0);
            break;
        }
        case 'destroy_buildings':
            done = s.tick > 2 && !s.buildings.some((b) => b.team === 'enemy' && (!sp.target || b.type === sp.target || (sp.target === 'keep' && KEEP_LINE.includes(b.type))));
            break;
        case 'survive':
            done = s.time >= sp.seconds;
            break;
        case 'reach':
            done = s.units.some((u) => u.team === 'player' && (!sp.tag || u.tags.includes(sp.tag)) && (!sp.units || sp.units.includes(u.type)) && sim.inArea(sp.area, u.x, u.y));
            break;
        case 'escort': {
            const { us } = tagged(sim, sp.tag);
            if (!us.length) {
                setObj(sim, o.id, 'failed');
                return;
            }
            done = us.some((u) => sim.inArea(sp.area, u.x, u.y));
            break;
        }
        case 'protect':
            if (tagged(sim, sp.tag).n === 0) {
                setObj(sim, o.id, 'failed');
            }
            return;
        case 'hold': {
            const { mine, theirs } = holding(sim, sp.area);
            if (mine && !theirs)
                o.progress += 0.2;
            done = o.progress >= sp.seconds;
            break;
        }
    }
    if (done)
        setObj(sim, o.id, 'done');
}
function checkEnd(sim) {
    const s = sim.s;
    if (s.outcome)
        return;
    // Losing
    const lose = s.mission.lose ?? [{ type: 'no_buildings' }];
    for (const l of lose) {
        if (l.type === 'no_buildings' && !s.buildings.some((b) => b.team === 'player'))
            return end(sim, 'lose', 'Your last harbour has fallen.');
        if (l.type === 'no_units' && !s.units.some((u) => u.team === 'player'))
            return end(sim, 'lose', 'Your fleet is lost.');
        if (l.type === 'no_forces' && !s.buildings.some((b) => b.team === 'player') && !s.units.some((u) => u.team === 'player' && UNITS[u.type].damage > 0))
            return end(sim, 'lose', 'Nothing left to fight with.');
        if (l.type === 'lose_tag' && tagged(sim, l.tag).n === 0)
            return end(sim, 'lose', l.reason || 'You lost ' + l.tag + '.');
        if (l.type === 'timeout' && s.time >= l.seconds)
            return end(sim, 'lose', l.reason || 'Out of time.');
    }
    for (const o of s.objectives) {
        if (o.state === 'failed' && !o.spec.bonus)
            return end(sim, 'lose', 'Failed: ' + objectiveText(sim, o).label);
    }
    // Winning: every required objective done (protect objectives count once nothing else is left)
    const req = s.objectives.filter((o) => !o.spec.bonus);
    if (!req.length)
        return;
    const open = req.filter((o) => o.state !== 'done' && o.spec.type !== 'protect');
    if (!open.length) {
        for (const o of req)
            if (o.spec.type === 'protect' && o.state === 'active')
                o.state = 'done';
        end(sim, 'win', 'Objectives complete');
    }
}
export function runScript(sim) {
    const s = sim.s;
    const triggers = s.mission.triggers || [];
    for (let i = 0; i < triggers.length; i++) {
        const t = triggers[i];
        const id = t.id || 't' + i;
        if (s.fired[id] && !t.repeat && !('every' in t.when))
            continue;
        if (!('every' in t.when) && !('start' in t.when) && !('time' in t.when) && !('countdown' in t.when) && s.tick % 6 !== 0)
            continue;
        if (whenTrue(sim, t.when, id)) {
            s.fired[id] = true;
            doActions(sim, t.do);
            if (s.outcome)
                return;
        }
    }
    if (s.tick % 6 === 0) {
        for (const o of s.objectives)
            evalObjective(sim, o);
        checkEnd(sim);
    }
}
