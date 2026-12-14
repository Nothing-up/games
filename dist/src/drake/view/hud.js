/**
 * Drake's World: the panels. The command card is built from the data tables, so new ships, buildings and upgrades
 * appear without touching this file. Buttons are rebuilt only when what they show changes, so clicks are never lost.
 */
import { BUILDINGS, UNITS, UPGRADES } from '../sim/defs.js';
import { researchBlock, trainBlock } from '../sim/orders.js';
import { fmt, objectiveText } from '../sim/script.js';
import { unitArtKey } from './ships.js';
const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function costText(t, b) {
    return (t ? t + 'T' : '') + (t && b ? ' · ' : '') + (b ? b + 'B' : '') || 'free';
}
let lastCmdSig = '', lastQueueSig = '', lastObjSig = '', lastMultiSig = '';
export function resetHud() { lastCmdSig = ''; lastQueueSig = ''; lastObjSig = ''; lastMultiSig = ''; }
export function renderTop(sim, art, idle, speed, paused) {
    const ts = sim.team('player');
    $('ui-timber').textContent = String(Math.floor(ts.timber));
    $('ui-bullion').textContent = String(Math.floor(ts.bullion));
    const hasBase = sim.s.buildings.some((b) => b.team === 'player');
    $('ui-fleet').textContent = hasBase ? sim.used('player') + '/' + sim.cap('player') : String(sim.used('player'));
    const idleEl = $('ui-idle');
    idleEl.textContent = '⛵ ' + idle;
    idleEl.style.display = idle ? '' : 'none';
    $('ui-clock').textContent = fmt(sim.s.time);
    $('btn-speed').textContent = speed === 1 ? '1×' : speed === 2 ? '2×' : '½×';
    $('btn-pause').textContent = paused ? '▶' : '❚❚';
    // One clock on top: a labelled countdown, or else the hold the player is on (its real time left, or why it has
    // stopped). A countdown with no label is a mission's private timer and is never shown.
    const cd = sim.s.countdowns.find((c) => c.label);
    const hold = sim.s.objectives.find((o) => o.spec.type === 'hold' && o.state === 'active' && !o.hidden);
    const cdEl = $('countdown');
    if (cd) {
        cdEl.style.display = '';
        cdEl.textContent = cd.label + ' · ' + fmt(Math.max(0, cd.endsAt - sim.s.time));
    }
    else if (hold) {
        const tx = objectiveText(sim, hold);
        cdEl.style.display = '';
        cdEl.textContent = tx.label.replace(/ \(\d+ of \d+\)$/, '') + ' · ' + tx.detail;
    }
    else
        cdEl.style.display = 'none';
    void art;
}
export function renderObjectives(sim) {
    const rows = sim.s.objectives.filter((o) => !o.hidden).map((o) => {
        const tx = objectiveText(sim, o);
        return { state: o.state, bonus: o.spec.bonus, label: tx.label, detail: tx.detail };
    });
    const sig = JSON.stringify(rows);
    if (sig === lastObjSig)
        return;
    lastObjSig = sig;
    const req = rows.filter((r) => !r.bonus);
    const done = req.filter((r) => r.state === 'done').length;
    const pill = $('ui-obj-pill');
    pill.textContent = done + ' / ' + req.length;
    pill.classList.toggle('done', req.length > 0 && done === req.length);
    $('obj-list').innerHTML = rows.map((r) => '<div class="ol-row ' + r.state + (r.bonus ? ' bonus' : '') + '">' + (r.state === 'done' ? '✓' : r.state === 'failed' ? '✗' : '◦') + ' ' +
        esc(r.label) + (r.bonus ? ' <i>(bonus)</i>' : '') + (r.detail ? ' <span>' + esc(r.detail) + '</span>' : '') + '</div>').join('');
}
export function objectivesHtml(sim) {
    return sim.s.objectives.filter((o) => !o.hidden).map((o) => '<li>' + esc(objectiveText(sim, o).label) + (o.spec.bonus ? ' <i>(bonus)</i>' : '') + '</li>').join('');
}
export function renderSelection(sim, art, units, blds, cmds, onPick, onCancel) {
    const portEl = $('sel-portrait');
    const titleEl = $('sel-title'), subEl = $('sel-sub'), barEl = $('sel-bar'), qEl = $('sel-queue'), multiEl = $('sel-multi');
    const barFill = barEl.firstElementChild;
    let pKey = '';
    if (units.length)
        pKey = unitArtKey(units[0].type, sim.facIdx(units[0].team));
    else if (blds.length)
        pKey = BUILDINGS[blds[0].type]?.art || 'bldg-keep';
    else
        pKey = sim.s.mission.faction === 'golden_armada' ? 'hero-armada' : 'hero-drake';
    if (art[pKey]) {
        if (portEl.dataset.k !== pKey) {
            portEl.src = art[pKey];
            portEl.dataset.k = pKey;
        }
        portEl.style.display = 'block';
    }
    else
        portEl.style.display = 'none';
    barEl.style.display = 'none';
    qEl.style.display = 'none';
    multiEl.style.display = 'none';
    if (units.length === 1) {
        const u = units[0], d = UNITS[u.type];
        titleEl.textContent = sim.unitName(u.type, u.team) + (u.team === 'enemy' ? ' (enemy)' : '');
        const bits = ['Hull ' + Math.ceil(u.hp) + '/' + u.maxHp];
        if (d.worker)
            bits.push('Cargo ' + u.cargo + '/' + sim.cargoMax(u));
        else if (d.damage)
            bits.push('Dmg ' + d.damage + ' · Rng ' + d.range);
        if (d.carry)
            bits.push('Troops ' + u.passengers.length + '/' + d.carry);
        if (u.team === 'player' && d.damage)
            bits.push(u.stance);
        bits.push(u.orders[0] ? u.orders[0].k.replace('_', ' ') : 'idle');
        subEl.textContent = bits.join(' · ');
        if (d.ability === 'spyglass' && u.abilityCd > 0)
            subEl.textContent += ' · spyglass ' + Math.ceil(u.abilityCd) + 's';
    }
    else if (units.length > 1) {
        titleEl.textContent = units.length + ' selected';
        subEl.textContent = 'Right-click to order. Ctrl+1–9 makes a group.';
        const sig = units.map((u) => u.id + ':' + Math.round((u.hp / u.maxHp) * 10)).join(',');
        multiEl.style.display = 'grid';
        if (sig !== lastMultiSig) {
            lastMultiSig = sig;
            multiEl.innerHTML = '';
            for (const u of units.slice(0, 24)) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'mslot';
                b.title = sim.unitName(u.type, u.team);
                const k = unitArtKey(u.type, sim.facIdx(u.team));
                b.innerHTML = (art[k] ? '<img src="' + art[k] + '" alt="" />' : '') + '<i style="width:' + Math.round((u.hp / u.maxHp) * 100) + '%"></i>';
                b.onclick = () => onPick(u.id);
                multiEl.appendChild(b);
            }
        }
    }
    else if (blds.length) {
        const b = blds[0];
        titleEl.textContent = (blds.length > 1 ? blds.length + ' × ' : '') + b.name + (b.team === 'enemy' ? ' (enemy)' : '');
        const d = BUILDINGS[b.type];
        if (!b.complete) {
            subEl.textContent = 'Under construction (' + Math.floor(b.progress * 100) + '%)';
            barEl.style.display = 'block';
            barFill.style.width = b.progress * 100 + '%';
        }
        else if (b.queue.length && b.team === 'player') {
            const q0 = b.queue[0];
            subEl.textContent = (q0.kind === 'unit' ? 'Building ' + sim.unitName(q0.type, 'player') : 'Researching ' + UPGRADES[q0.id].name) + ' · click a slot to cancel';
            barEl.style.display = 'block';
            barFill.style.width = Math.min(100, (b.timer / q0.time) * 100) + '%';
            qEl.style.display = 'flex';
            const sig = b.id + ':' + b.queue.map((q) => (q.kind === 'unit' ? q.type : q.id)).join(',');
            if (sig !== lastQueueSig) {
                lastQueueSig = sig;
                qEl.innerHTML = '';
                b.queue.forEach((q, i) => {
                    const slot = document.createElement('button');
                    slot.type = 'button';
                    slot.className = 'qslot' + (i === 0 ? ' first' : '');
                    const k = q.kind === 'unit' ? unitArtKey(q.type, sim.facIdx('player')) : BUILDINGS[b.type].art;
                    slot.title = 'Cancel (full refund)';
                    slot.innerHTML = (art[k] ? '<img src="' + art[k] + '" alt="" />' : '') + '<span>' + (q.kind === 'research' ? '↑' : i + 1) + '</span>';
                    slot.onclick = () => onCancel(b, i);
                    qEl.appendChild(slot);
                });
            }
        }
        else {
            const bits = ['Hull ' + Math.ceil(b.hp) + '/' + b.maxHp];
            if (d.damage)
                bits.push('Guns ' + d.damage + ' · Rng ' + d.range);
            if (d.garrison)
                bits.push('Garrison ' + b.garrison.length + '/' + d.garrison);
            if (b.team === 'player' && d.trains.length)
                bits.push('right-click to set a rally point');
            subEl.textContent = bits.join(' · ');
            if (b.team === 'player')
                subEl.textContent += '. ' + d.blurb;
        }
    }
    else {
        titleEl.textContent = sim.s.mission.faction === 'golden_armada' ? 'Golden Armada' : 'Sea Dogs';
        subEl.textContent = 'Click a ship or building. Drag a box to select several. Press ? for the keys.';
    }
    // command card
    const cmdSig = JSON.stringify(cmds.map((c) => [c.key, c.label, c.cost, c.why, c.active]));
    if (cmdSig !== lastCmdSig) {
        lastCmdSig = cmdSig;
        const box = $('cmd-box');
        box.innerHTML = '';
        for (const c of cmds) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cmd' + (c.active ? ' active' : '') + (c.why ? ' off' : '');
            btn.title = c.why || '';
            btn.innerHTML = (c.art && art[c.art] ? '<img src="' + art[c.art] + '" alt="" />' : '') +
                '<b>' + (c.key ? '<u>' + esc(c.key) + '</u> ' : '') + esc(c.label) + '</b><span>' + esc(c.why || c.cost || '') + '</span>';
            btn.onclick = (e) => { e.stopPropagation(); c.run(); };
            box.appendChild(btn);
        }
    }
}
/** Command buttons for what is selected. `menu` is the open sub-card ('build' for the build menu). */
export function commandsFor(sim, units, blds, menu, act) {
    const out = [];
    const fi = sim.facIdx('player');
    const mine = units.filter((u) => u.team === 'player');
    if (mine.length) {
        const workers = mine.filter((u) => UNITS[u.type].worker);
        const armed = mine.filter((u) => UNITS[u.type].damage > 0);
        if (menu === 'build' && workers.length) {
            for (const d of Object.values(BUILDINGS)) {
                if (d.upgradeOf || d.id === 'outpost')
                    continue;
                if (!sim.allowed('player', d.id))
                    continue;
                const [ct, cb] = sim.costOf(d.id);
                const why = sim.whyNot('player', d.id) || (!sim.afford('player', ct, cb) ? 'Need ' + costText(ct, cb) : '');
                out.push({ key: d.key, label: d.name[fi], cost: costText(ct, cb), why, art: d.art, active: act.modeName === 'build:' + d.id, run: () => act.build(d.id) });
            }
            out.push({ key: 'Esc', label: 'Back', run: () => act.menu('') });
            return out;
        }
        if (workers.length) {
            // G, not H: H is Hold for the warships, and a mixed selection must reach both by key
            out.push({ key: 'G', label: 'Harvest', cost: 'nearest wood', run: act.harvest });
            out.push({ key: 'B', label: 'Build…', cost: 'buildings', run: () => act.menu('build') });
            out.push({ key: 'R', label: 'Repair', cost: '1T per 4 hull', active: act.modeName === 'repair', run: () => act.mode('repair') });
        }
        if (armed.length) {
            out.push({ key: 'A', label: 'Attack-move', cost: 'fight on the way', active: act.modeName === 'attack', run: () => act.mode('attack') });
            out.push({ key: 'P', label: 'Patrol', cost: 'to and fro', active: act.modeName === 'patrol', run: () => act.mode('patrol') });
            out.push({ key: 'H', label: 'Hold', cost: 'stay and fire', run: act.hold });
            const st = armed[0].stance;
            out.push({ key: 'D', label: 'Stance', cost: st, run: act.stance });
        }
        const scouts = mine.filter((u) => UNITS[u.type].ability === 'spyglass');
        if (scouts.length) {
            const ready = scouts.some((u) => u.abilityCd <= 0);
            out.push({ key: 'Q', label: 'Spyglass', cost: ready ? 'clear fog 10s' : '', why: ready ? '' : Math.ceil(Math.min(...scouts.map((u) => u.abilityCd))) + 's', run: act.spyglass });
        }
        const hero = mine.find((u) => UNITS[u.type].ability === 'hero');
        if (hero) {
            out.push({ key: 'Q', label: 'Broadside', cost: 'double volley', why: hero.abilityCd > 0 ? Math.ceil(hero.abilityCd) + 's' : '', run: act.broadside });
            out.push({ key: 'W', label: 'Rally', cost: 'speed nearby', why: hero.ability2Cd > 0 ? Math.ceil(hero.ability2Cd) + 's' : '', run: act.rally });
        }
        if (mine.some((u) => UNITS[u.type].carry && u.passengers.length))
            out.push({ key: 'U', label: 'Unload', cost: 'click the shore', active: act.modeName === 'unload', run: () => act.mode('unload') });
        out.push({ key: 'S', label: 'Stop', cost: 'drop orders', run: act.stop });
        return out;
    }
    const own = blds.filter((b) => b.team === 'player');
    if (own.length) {
        const b = own[0];
        const d = BUILDINGS[b.type];
        if (!b.complete) {
            out.push({ key: 'Esc', label: 'Cancel', cost: '75% back', run: act.cancelBuild });
            return out;
        }
        for (const t of d.trains) {
            const ud = UNITS[t];
            if (ud.enemyOnly || !sim.allowed('player', t))
                continue;
            const why = own.map((x) => trainBlock(sim, x, t)).sort((a, z) => a.length - z.length)[0];
            out.push({ key: ud.key, label: ud.name[fi], cost: costText(ud.costT, ud.costB), why, art: unitArtKey(t, fi), run: () => act.train(t) });
        }
        for (const id of d.researches) {
            if (!sim.allowed('player', id))
                continue;
            const up = UPGRADES[id];
            if (sim.up('player', id))
                continue;
            out.push({ key: up.key, label: up.name, cost: costText(up.costT, up.costB), why: researchBlock(sim, b, id), run: () => act.research(id) });
        }
        if (d.garrison && b.garrison.length)
            out.push({ key: 'U', label: 'Send out', cost: b.garrison.length + ' troops', run: act.ungarrison });
    }
    return out;
}
