/**
 * Drake's World: ships drawn in code, seen from above, so every class reads apart on the water at a glance and turns
 * with its heading. Length, beam, masts, rig, gun ports and a mark of their own (the ketch's mortar, the hellburner's
 * fire, the skiff's oars) come from one table. Sails show whose ship it is: the Sea Dogs' white canvas with a red
 * cross, the Armada's gold with a red saltire, the corsairs' brown. The same drawing makes the small icons the
 * panels use for every ship and troop that has no painted plate of its own.
 */
import { UNITS } from '../sim/defs.js';
const LOOKS = {
    worker: { len: 2.0, beam: 0.85, masts: [[0.06, 'lat']], mark: 'hatch' },
    caravel: { len: 2.3, beam: 0.78, masts: [[0.22, 'lat'], [-0.02, 'lat'], [-0.26, 'lat']] },
    galleon: { len: 2.4, beam: 0.92, masts: [[0.22, 'sq'], [-0.01, 'sq'], [-0.25, 'lat']], ports: 4, castle: true },
    transport: { len: 2.2, beam: 1.08, masts: [[0.14, 'sq'], [-0.16, 'sq']], mark: 'hatch' },
    hellburner: { len: 2.0, beam: 0.82, masts: [[0.08, 'sq']], mark: 'fire' },
    frigate: { len: 2.65, beam: 0.76, masts: [[0.24, 'sq'], [0.0, 'sq'], [-0.24, 'lat']], ports: 6, mark: 'chasers' },
    ketch: { len: 2.3, beam: 0.92, masts: [[-0.04, 'sq'], [-0.3, 'lat']], mark: 'mortar' },
    manowar: { len: 2.5, beam: 1.02, masts: [[0.25, 'sq'], [0.02, 'sq'], [-0.22, 'lat']], ports: 6, decks: 2, castle: true },
    hero: { len: 2.4, beam: 0.94, masts: [[0.22, 'sq'], [-0.01, 'sq'], [-0.25, 'lat']], ports: 4, castle: true, mark: 'gold' },
    patrol: { len: 2.15, beam: 0.82, masts: [[0.14, 'sq'], [-0.16, 'lat']], ports: 2 },
    skiff: { len: 1.9, beam: 0.72, masts: [[0.05, 'lat']], mark: 'oars' },
};
export const TEAM_GOLD = '#edd193';
export const TEAM_RED = '#e47166';
/** Sail colours by faction index (0 Sea Dogs, 1 Armada) or 'tribe' for the corsairs. */
function sailOf(style) {
    if (style === 'tribe')
        return { cloth: '#8a5f3e', edge: '#3b2414', emblem: '' };
    return style === 0 ? { cloth: '#f2ead6', edge: '#6d6250', emblem: '#c0392b' } : { cloth: '#e8cd83', edge: '#6e5524', emblem: '#a3231b' };
}
export function hasHull(type) { return Boolean(LOOKS[type]); }
/**
 * Where a ship's great guns are, in her own frame (bow along +x, starboard +y): one side's ports, every deck. A
 * ship drawn with no ports still fires from two places amidships.
 */
export function gunPorts(type, r) {
    const look = LOOKS[type] || LOOKS.worker;
    const hl = (r * look.len) / 2, hb = (r * look.beam) / 2;
    const n = look.ports || 2, out = [];
    for (let row = 0; row < (look.decks || 1); row++) {
        const yy = hb * (0.9 - row * 0.2);
        for (let i = 0; i < n; i++)
            out.push({ x: n === 1 ? hl * 0.1 : hl * 0.42 - (i * hl * 1.15) / (n - 1), y: yy });
    }
    return out;
}
/** A number in [0, 1) from a seed and an index, the same each frame (where a sail's holes are). */
const rnd = (seed, i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Half the drawn length of a ship of this type and radius: what a selection ring must clear. */
export function hullReach(type, r) { return ((LOOKS[type]?.len ?? 2) * r) / 2; }
/** The drawn beam of a ship, sails included (the yards stand out past the hull). */
export function hullBeam(type, r) { return (LOOKS[type]?.beam ?? 0.85) * r * 1.3; }
function hullPath(ctx, hl, hb) {
    ctx.beginPath();
    ctx.moveTo(hl, 0);
    ctx.quadraticCurveTo(hl * 0.6, -hb, hl * 0.08, -hb);
    ctx.lineTo(-hl * 0.8, -hb * 0.9);
    ctx.quadraticCurveTo(-hl, -hb * 0.86, -hl, -hb * 0.42);
    ctx.lineTo(-hl, hb * 0.42);
    ctx.quadraticCurveTo(-hl, hb * 0.86, -hl * 0.8, hb * 0.9);
    ctx.lineTo(hl * 0.08, hb);
    ctx.quadraticCurveTo(hl * 0.6, hb, hl, 0);
    ctx.closePath();
}
/** Draw a ship of `type` with radius r at the origin, bow along +x (rotate the context first). */
export function drawShip(ctx, type, r, st) {
    const look = LOOKS[type] || LOOKS.worker;
    const L = r * look.len, B = r * look.beam, hl = L / 2, hb = B / 2;
    const ph = st.t + (st.seed || 0) * 0.37;
    const sail = sailOf(type === 'skiff' ? 'tribe' : st.faction);
    ctx.save();
    ctx.lineJoin = 'round';
    // shadow on the water, then the hull
    ctx.save();
    ctx.translate(st.shadow?.x ?? 2.5, st.shadow?.y ?? 3.5);
    hullPath(ctx, hl, hb);
    ctx.fillStyle = 'rgba(4,9,15,0.42)';
    ctx.fill();
    ctx.restore();
    // bowsprit
    ctx.strokeStyle = '#2a1a0d';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(hl * 0.9, 0);
    ctx.lineTo(hl + r * 0.42, 0);
    ctx.stroke();
    hullPath(ctx, hl, hb);
    ctx.fillStyle = look.mark === 'gold' ? '#5a3418' : '#6b4424';
    ctx.fill();
    ctx.strokeStyle = st.outline;
    ctx.lineWidth = Math.max(1.3, r * 0.09);
    ctx.stroke();
    // deck
    ctx.save();
    ctx.scale(0.84, 0.72);
    hullPath(ctx, hl, hb);
    ctx.restore();
    ctx.fillStyle = '#a5784a';
    ctx.fill();
    if (look.mark === 'gold') {
        ctx.strokeStyle = '#e8c25a';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(70,40,18,0.35)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-hl * 0.75, -hb * 0.24);
    ctx.lineTo(hl * 0.6, -hb * 0.24);
    ctx.moveTo(-hl * 0.75, hb * 0.24);
    ctx.lineTo(hl * 0.6, hb * 0.24);
    ctx.stroke();
    // gun ports along both sides
    if (look.ports) {
        const ps = Math.max(1.4, r * 0.12);
        ctx.fillStyle = '#1b120a';
        for (let row = 0; row < (look.decks || 1); row++) {
            const yy = hb * (0.9 - row * 0.2);
            for (let i = 0; i < look.ports; i++) {
                const x = hl * 0.42 - (i * hl * 1.15) / Math.max(1, look.ports - 1);
                ctx.fillRect(x - ps / 2, -yy - ps / 2, ps, ps);
                ctx.fillRect(x - ps / 2, yy - ps / 2, ps, ps);
            }
        }
    }
    if (look.castle) {
        ctx.fillStyle = '#7d5530';
        ctx.strokeStyle = '#2a1a0d';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.roundRect(-hl * 0.96, -hb * 0.6, hl * 0.42, hb * 1.2, r * 0.08);
        ctx.fill();
        ctx.stroke();
    }
    if (look.mark === 'hatch') {
        ctx.fillStyle = '#4a2f17';
        ctx.strokeStyle = '#2a1a0d';
        ctx.lineWidth = 0.7;
        ctx.fillRect(-hl * 0.42, -hb * 0.32, hl * 0.5, hb * 0.64);
        ctx.strokeRect(-hl * 0.42, -hb * 0.32, hl * 0.5, hb * 0.64);
    }
    if (look.mark === 'mortar') {
        ctx.fillStyle = '#2b2b2b';
        ctx.strokeStyle = '#9a9a9a';
        ctx.lineWidth = Math.max(1, r * 0.07);
        ctx.beginPath();
        ctx.arc(hl * 0.32, 0, hb * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0d0d0d';
        ctx.beginPath();
        ctx.arc(hl * 0.32, 0, hb * 0.28, 0, Math.PI * 2);
        ctx.fill();
    }
    if (look.mark === 'chasers') {
        ctx.strokeStyle = '#1b1b1b';
        ctx.lineWidth = Math.max(1.2, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(hl * 0.45, -hb * 0.32);
        ctx.lineTo(hl * 0.92, -hb * 0.2);
        ctx.moveTo(hl * 0.45, hb * 0.32);
        ctx.lineTo(hl * 0.92, hb * 0.2);
        ctx.stroke();
    }
    if (look.mark === 'oars') {
        ctx.strokeStyle = '#3b2414';
        ctx.lineWidth = 1;
        const sweep = Math.sin(ph * 5) * r * 0.25;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
            const x = hl * 0.35 - i * hl * 0.32;
            ctx.moveTo(x, -hb);
            ctx.lineTo(x - sweep, -hb - r * 0.55);
            ctx.moveTo(x, hb);
            ctx.lineTo(x - sweep, hb + r * 0.55);
        }
        ctx.stroke();
    }
    // masts and sails
    // the canvas fills with the wind abaft the beam or on it, and shakes when she points up into it
    let fill = 1, luff = 0;
    if (st.wind) {
        const run = Math.cos(st.wind.rel); // 1 running before the wind, -1 heading straight into it
        luff = Math.max(0, Math.min(1, (-run - 0.55) / 0.45));
        fill = (1 - luff) * (0.45 + 0.55 * Math.min(1, st.wind.k * 1.6));
    }
    const billow = (1 + Math.sin(ph * 2.1) * 0.08 + Math.sin(ph * 19) * 0.3 * luff) * (0.3 + 0.7 * fill);
    const hurt = st.hurt || 0, holed = hurt > 1 / 3, crippled = hurt > 2 / 3, seed = st.seed || 0;
    let main = 0, mainSpan = 0;
    look.masts.forEach(([pos, rig], i) => {
        const x = pos * L;
        if (crippled && look.masts.length > 1 && i === look.masts.length - 1) {
            // the after mast shot away: a stump, and the spar over the side with its canvas trailing
            const s = rnd(seed, 9) > 0.5 ? 1 : -1;
            const ex = x - r * 0.55, ey = s * hb * 1.7;
            ctx.fillStyle = sail.cloth;
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - r * 0.35, ey + s * r * 0.15);
            ctx.lineTo(ex - r * 0.15, ey + s * r * 0.45);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#3b2414';
            ctx.lineWidth = Math.max(1, r * 0.08);
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.fillStyle = '#2a1a0d';
            ctx.beginPath();
            ctx.arc(x, 0, Math.max(1.2, r * 0.11), 0, Math.PI * 2);
            ctx.fill();
            return;
        }
        const hole = (hx, hy, k) => {
            ctx.fillStyle = 'rgba(28,18,10,0.82)';
            ctx.beginPath();
            ctx.ellipse(hx, hy, r * (0.07 + 0.05 * rnd(seed, k)), r * (0.05 + 0.04 * rnd(seed, k + 1)), rnd(seed, k + 2) * 3, 0, Math.PI * 2);
            ctx.fill();
        };
        if (rig === 'sq') {
            const span = B * (i === 1 || look.masts.length === 1 ? 0.62 : 0.54);
            if (span > mainSpan) {
                mainSpan = span;
                main = x;
            }
            const bulge = r * 0.42 * billow;
            ctx.beginPath();
            ctx.moveTo(x - r * 0.08, -span);
            ctx.quadraticCurveTo(x + bulge, 0, x - r * 0.08, span);
            ctx.quadraticCurveTo(x + bulge * 0.45, 0, x - r * 0.08, -span);
            ctx.fillStyle = sail.cloth;
            ctx.fill();
            ctx.strokeStyle = sail.edge;
            ctx.lineWidth = 0.8;
            ctx.stroke();
            if (holed)
                for (let k = 0; k < (crippled ? 3 : 2); k++)
                    hole(x + bulge * 0.3, (rnd(seed, i * 7 + k) * 2 - 1) * span * 0.7, i * 7 + k * 3);
            // the yard
            ctx.strokeStyle = '#3b2414';
            ctx.lineWidth = Math.max(1, r * 0.07);
            ctx.beginPath();
            ctx.moveTo(x - r * 0.1, -span * 1.04);
            ctx.lineTo(x - r * 0.1, span * 1.04);
            ctx.stroke();
        }
        else {
            const s = r * (look.masts.length > 2 ? 0.55 : 0.7);
            ctx.beginPath();
            ctx.moveTo(x + s * 0.9, -hb * 0.15);
            ctx.quadraticCurveTo(x - s * 0.1, hb * 1.2 * billow, x - s * 1.05, hb * 0.55);
            ctx.lineTo(x - s * 0.9, -hb * 0.25);
            ctx.closePath();
            ctx.fillStyle = sail.cloth;
            ctx.fill();
            ctx.strokeStyle = sail.edge;
            ctx.lineWidth = 0.8;
            ctx.stroke();
            if (holed)
                for (let k = 0; k < (crippled ? 2 : 1); k++)
                    hole(x - s * (0.3 + (rnd(seed, i * 5 + k) - 0.5) * 0.4), hb * (0.25 + (rnd(seed, i * 5 + k + 1) - 0.5) * 0.4), i * 5 + k * 3 + 40);
        }
        ctx.fillStyle = '#2a1a0d';
        ctx.beginPath();
        ctx.arc(x, 0, Math.max(1.2, r * 0.09), 0, Math.PI * 2);
        ctx.fill();
    });
    // the faction's mark on the main course
    if (sail.emblem && mainSpan) {
        const cx = main + r * 0.12, a = mainSpan * 0.5;
        ctx.strokeStyle = sail.emblem;
        ctx.lineWidth = Math.max(1.2, r * 0.1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (st.faction === 0) {
            ctx.moveTo(cx, -a);
            ctx.lineTo(cx, a);
            ctx.moveTo(cx - r * 0.16, 0);
            ctx.lineTo(cx + r * 0.2, 0);
        }
        else {
            ctx.moveTo(cx - r * 0.18, -a * 0.7);
            ctx.lineTo(cx + r * 0.2, a * 0.7);
            ctx.moveTo(cx - r * 0.18, a * 0.7);
            ctx.lineTo(cx + r * 0.2, -a * 0.7);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';
    }
    // pennant from the foremost mast, in the team's colour: it streams the way the wind blows (aft in a calm)
    const fm = look.masts[0][0] * L;
    const wave = Math.sin(ph * 9) * r * 0.12;
    ctx.save();
    ctx.translate(fm, 0);
    if (st.wind && st.wind.k > 0.05)
        ctx.rotate(Math.PI - st.wind.rel);
    ctx.fillStyle = look.mark === 'gold' ? '#f3d24f' : st.outline;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.08);
    ctx.lineTo(-r * (look.mark === 'gold' ? 1.1 : 0.8), wave - r * 0.1);
    ctx.lineTo(-r * 0.6, wave * 0.6);
    ctx.lineTo(0, r * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (crippled) {
        // fire on deck, aft and forward of the main mast
        for (let i = 0; i < 2; i++) {
            const bx = i ? hl * 0.15 : -hl * 0.32, by = (i ? -1 : 1) * hb * 0.18;
            const f = 0.6 + 0.4 * Math.sin(ph * 13 + i * 2.4);
            ctx.fillStyle = 'rgba(255,' + Math.round(110 + 90 * f) + ',50,' + (0.5 + 0.4 * f) + ')';
            ctx.beginPath();
            ctx.arc(bx, by, r * (0.13 + 0.09 * f), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,236,170,' + (0.55 * f) + ')';
            ctx.beginPath();
            ctx.arc(bx, by, r * 0.07, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    if (look.mark === 'fire') {
        // tarred barrels and a flicker
        for (let i = 0; i < 3; i++) {
            const bx = -hl * 0.5 + i * hl * 0.32, by = (i % 2 ? 1 : -1) * hb * 0.25;
            ctx.fillStyle = '#3a2412';
            ctx.beginPath();
            ctx.arc(bx, by, r * 0.15, 0, Math.PI * 2);
            ctx.fill();
            const f = 0.6 + 0.4 * Math.sin(ph * 14 + i * 2);
            ctx.fillStyle = 'rgba(255,' + Math.round(120 + 80 * f) + ',60,' + (0.55 + 0.35 * f) + ')';
            ctx.beginPath();
            ctx.arc(bx - r * 0.06, by, r * (0.1 + 0.08 * f), 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
/** A soldier seen from above and a little in front, about 18 px tall, standing at the origin. */
export function drawTroop(ctx, type, st) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, 1);
    ctx.lineTo(-2 - st.step, 6);
    ctx.moveTo(2, 1);
    ctx.lineTo(2 + st.step, 6);
    ctx.stroke();
    ctx.fillStyle = st.coat;
    ctx.beginPath();
    ctx.roundRect(-4.5, -5, 9, 7, 2);
    ctx.fill();
    ctx.strokeStyle = st.trim;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f2cca0';
    ctx.beginPath();
    ctx.arc(0, -7.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9aa3ab';
    ctx.beginPath();
    ctx.arc(0, -8.6, 3.1, Math.PI, Math.PI * 2);
    ctx.fill(); // morion helmet
    ctx.save();
    ctx.rotate(st.angle);
    ctx.strokeStyle = type === 'musketeers' ? '#4e2e10' : '#b97c3e';
    ctx.lineWidth = type === 'pikemen' ? 1.4 : 2;
    const len = type === 'pikemen' ? 17 : type === 'musketeers' ? 11 : 7;
    ctx.beginPath();
    ctx.moveTo(2, -2);
    ctx.lineTo(2 + len, -2);
    ctx.stroke();
    if (type === 'pikemen') {
        ctx.fillStyle = '#e5edf4';
        ctx.beginPath();
        ctx.moveTo(2 + len, -4);
        ctx.lineTo(6 + len, -2);
        ctx.lineTo(2 + len, 0);
        ctx.fill();
    }
    if (type === 'sappers') {
        ctx.fillStyle = '#2b1d12';
        ctx.beginPath();
        ctx.arc(9, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9944';
        ctx.fillRect(10, -6, 1.5, 3);
    }
    ctx.restore();
    ctx.restore();
}
/** Troop coats by faction: the Sea Dogs in red, the Armada in gold. */
export function troopCoat(faction) { return faction === 0 ? '#c74337' : '#d9a742'; }
// ---- icons for the panels ---------------------------------------------------------------------------------------
const iconKey = (type, fi) => 'icon-' + type + '-' + fi;
/** The types the painted plates were made for. Every other type borrowed one of these; it gets a drawn icon. */
export const PAINTED = new Set(['worker', 'caravel', 'galleon', 'hero', 'patrol']);
/** The art key a panel should show for a unit type and faction: its own painted plate, or its drawn icon. */
export function unitArtKey(type, fi) {
    const d = UNITS[type];
    if (!d)
        return 'unit-pinnace';
    return PAINTED.has(type) ? d.art[fi] : iconKey(type, fi);
}
/** Draw an icon for every unit type and both factions, as data URLs keyed for unitArtKey. Browser only. */
export function makeIcons(size = 72) {
    const out = {};
    if (typeof document === 'undefined')
        return out;
    for (const d of Object.values(UNITS)) {
        for (const fi of [0, 1]) {
            const c = document.createElement('canvas');
            c.width = size;
            c.height = size;
            const g = c.getContext('2d');
            if (!g)
                continue;
            const grd = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.7);
            grd.addColorStop(0, '#1f4a63');
            grd.addColorStop(1, '#0b1a26');
            g.fillStyle = d.move === 'land' ? '#c8b07e' : grd;
            g.fillRect(0, 0, size, size);
            g.translate(size / 2, size / 2);
            if (d.move === 'land') {
                g.scale(size / 26, size / 26);
                g.translate(0, 1);
                drawTroop(g, d.id, { coat: troopCoat(fi), trim: TEAM_GOLD, step: 0, angle: -0.5 });
            }
            else {
                const look = LOOKS[d.id] || LOOKS.worker;
                const r = (size * 0.78) / (look.len + 0.4) / 1.0;
                g.rotate(-Math.PI / 4);
                g.translate(-r * 0.15, 0);
                drawShip(g, d.id, r, { faction: fi, outline: TEAM_GOLD, t: 0 });
            }
            out[iconKey(d.id, fi)] = c.toDataURL('image/png');
        }
    }
    return out;
}
