/**
 * The level maker (28 November 2026): the eight-year-old builds his own town for Rumble. A strip of the street he
 * scrolls along, a row of big buttons along the bottom (each kind of house, the bell tower, soldiers, shield walls,
 * lookouts, rocks, barrels, carts, and "take away"), and along the top his three levels, the boss for the end (the
 * Colossus or the dragon) and a big PLAY. Tap a button, then tap the street to put it there; tap a thing again to take
 * it away. Keys work too: ← → move along, ↑ the next thing, J put it here, K take away, S the boss, L play.
 *
 * It runs inside a play (the host's title cannot hold it): every tap and key here is the play's recorded input, and
 * the three levels it starts from ride in the variant (level.ts), so a replay builds the same level and then plays it
 * exactly. Saving the levels in this browser is the cartridge's job, never done in a replay.
 *
 * What is drawn in the street is the real game's own drawing of the level as it stands (view.ts), with the boss
 * waiting in its arena at the end.
 */
import { roundRect, outlined } from '../engine/kit.js';
import { STEP } from '../engine/types.js';
import { ARENA_L, ARENA_R, GATE_X, GROUND, VIEW_H, VIEW_W, newGame, poseBoss } from './sim.js';
import { GIANT_NAME } from './name.js';
import { MAX_ITEMS, SLOTS, encodeLevel, hitAt, isBuilding, place, removeItem, tidy } from './level.js';
export const TOOLS = [
    { id: 'house', name: 'House' }, { id: 'tall', name: 'Tall house' }, { id: 'tower', name: 'Tower' }, { id: 'market', name: 'Stall' },
    { id: 'bell', name: 'Bell' }, { id: 'pike', name: 'Pikeman' }, { id: 'musket', name: 'Musket' }, { id: 'cannon', name: 'Cannon' },
    { id: 'wall', name: 'Shields' }, { id: 'lookout', name: 'Lookout' }, { id: 'rock', name: 'Rock' }, { id: 'barrel', name: 'Barrel' },
    { id: 'cart', name: 'Cart' }, { id: 'erase', name: 'Take away' },
];
/** The street is drawn this much higher than in the game, so the buttons along the bottom do not hide its feet. */
export const SHIFT = 66;
/** Where everything sits on the screen, drawn and tapped from the same numbers. */
export const ED = {
    top: { y: 8, h: 70 },
    map: { x0: 40, x1: VIEW_W - 40, y: 88, h: 26 },
    strip: { y0: 120, y1: 596 },
    arrow: { w: 78, y0: 250, y1: 500 },
    pal: { y: 604, h: 110, w: 84, gap: 5 },
};
/** The buttons along the top. */
export function topButtons() {
    const out = [{ id: 'town', x: 12, w: 176 }];
    let x = 206;
    for (let i = 0; i < SLOTS; i++) {
        out.push({ id: `slot${i}`, x, w: 118 });
        x += 126;
    }
    x += 14;
    out.push({ id: 'colossus', x, w: 168 }, { id: 'dragon', x: x + 176, w: 150 });
    out.push({ id: 'play', x: VIEW_W - 12 - 206, w: 206 });
    return out;
}
export const paletteX = (i) => (VIEW_W - (TOOLS.length * ED.pal.w + (TOOLS.length - 1) * ED.pal.gap)) / 2 + i * (ED.pal.w + ED.pal.gap);
/** The world's span the minimap shows (the street, the gate and the arena). */
const MAP_W = ARENA_R;
const CAM_MAX = ARENA_L;
const mapX = (wx) => ED.map.x0 + (wx / MAP_W) * (ED.map.x1 - ED.map.x0);
export function newEditor(slot, levels) {
    return { slot: Math.max(0, Math.min(SLOTS - 1, slot)), levels: levels.map((l) => tidy(l)), tool: 0, cam: 0, cursor: 640, t: 0, say: null, version: 0, puffs: [], keys: false };
}
export const levelOf = (ed) => ed.levels[ed.slot];
function tell(ed, text, t = 2.2) { if (text)
    ed.say = { text, t }; }
function changed(ed, x, y, add) { ed.version++; ed.puffs.push({ x, y, t: 0, add }); }
/** Use the chosen tool at a place in the street (world units): put a thing there, or take one away. */
export function useTool(ed, wx, wy) {
    const lv = levelOf(ed), tool = TOOLS[ed.tool].id;
    ed.cursor = wx;
    if (tool === 'erase') {
        const it = hitAt(lv, wx, wy);
        if (!it) {
            tell(ed, 'Tap a thing in the street to take it away');
            return;
        }
        removeItem(lv, it);
        changed(ed, wx, wy, false);
        return;
    }
    // a tap on a thing of the same sort takes it away (a house on a house, a soldier on a soldier)
    if (tool !== 'lookout') {
        const it = hitAt(lv, wx, wy, isBuilding(tool) ? 'building' : 'small');
        if (it) {
            removeItem(lv, it);
            changed(ed, wx, wy, false);
            return;
        }
    }
    const r = place(lv, tool, wx);
    tell(ed, r.say);
    if (r.ok)
        changed(ed, r.item ? r.item.x : wx, wy, Boolean(r.item));
}
/** One step of the level maker from the play's input. */
export function editorStep(ed, inp) {
    ed.t += STEP;
    if (ed.say && (ed.say.t -= STEP) <= 0)
        ed.say = null;
    for (const p of ed.puffs)
        p.t += STEP;
    ed.puffs = ed.puffs.filter((p) => p.t < 0.6);
    const lv = levelOf(ed);
    // keys
    const held = (a) => inp.held.has(a) || inp.pressed.has(a);
    const move = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (move) {
        ed.keys = true;
        ed.cursor = Math.max(200, Math.min(GATE_X - 40, ed.cursor + move * 520 * STEP));
        if (ed.cursor - ed.cam > VIEW_W - 220)
            ed.cam = ed.cursor - (VIEW_W - 220);
        if (ed.cursor - ed.cam < 220)
            ed.cam = ed.cursor - 220;
    }
    if (inp.pressed.has('jump')) {
        ed.tool = (ed.tool + 1) % TOOLS.length;
        ed.keys = true;
    }
    if (inp.pressed.has('skin')) {
        lv.boss = lv.boss === 'dragon' ? 'colossus' : 'dragon';
        ed.version++;
    }
    if (inp.pressed.has('punch')) {
        ed.keys = true;
        useTool(ed, ed.cursor, GROUND - 40);
    }
    if (inp.pressed.has('grab')) {
        ed.keys = true;
        const it = hitAt(lv, ed.cursor, GROUND - 40) ?? hitAt(lv, ed.cursor, GROUND - 160);
        if (it) {
            removeItem(lv, it);
            changed(ed, ed.cursor, GROUND - 40, false);
        }
        else
            tell(ed, 'Nothing here to take away');
    }
    if (inp.pressed.has('hide'))
        return { play: tidy(lv) };
    // a finger held on an arrow scrolls the street
    const pt = inp.point;
    if (pt && pt.y >= ED.arrow.y0 && pt.y <= ED.arrow.y1) {
        if (pt.x < ED.arrow.w)
            ed.cam -= 760 * STEP;
        else if (pt.x > VIEW_W - ED.arrow.w)
            ed.cam += 760 * STEP;
    }
    // taps
    for (const tp of inp.taps) {
        const out = tapAt(ed, tp.x, tp.y);
        if (out)
            return out;
    }
    ed.cam = Math.max(0, Math.min(CAM_MAX, ed.cam));
    return null;
}
function tapAt(ed, x, y) {
    const lv = levelOf(ed);
    if (y >= ED.top.y - 6 && y <= ED.top.y + ED.top.h + 4) {
        for (const b of topButtons()) {
            if (x < b.x - 4 || x > b.x + b.w + 4)
                continue;
            if (b.id === 'town')
                return { town: true };
            if (b.id === 'play')
                return { play: tidy(lv) };
            if (b.id === 'colossus' || b.id === 'dragon') {
                if (lv.boss !== b.id) {
                    lv.boss = b.id;
                    ed.version++;
                }
                return null;
            }
            const s = Number(b.id.slice(4));
            if (s !== ed.slot) {
                ed.slot = s;
                ed.cam = 0;
                ed.cursor = 640;
                ed.version++;
                tell(ed, `Level ${s + 1}`, 1.2);
            }
            return null;
        }
        return null;
    }
    if (y >= ED.map.y - 6 && y <= ED.map.y + ED.map.h + 6) {
        const wx = ((x - ED.map.x0) / (ED.map.x1 - ED.map.x0)) * MAP_W;
        ed.cam = Math.max(0, Math.min(CAM_MAX, wx - VIEW_W / 2));
        return null;
    }
    if (y >= ED.pal.y - 4) {
        for (let i = 0; i < TOOLS.length; i++) {
            const bx = paletteX(i);
            if (x >= bx - ED.pal.gap / 2 && x < bx + ED.pal.w + ED.pal.gap / 2) {
                ed.tool = i;
                return null;
            }
        }
        return null;
    }
    if (y >= ED.arrow.y0 && y <= ED.arrow.y1 && (x < ED.arrow.w || x > VIEW_W - ED.arrow.w))
        return null; // held: scrolls
    if (y >= ED.strip.y0 && y <= ED.strip.y1) {
        const wx = ed.cam + x;
        if (wx > GATE_X - 20) {
            tell(ed, wx > ARENA_L ? `The ${lv.boss === 'dragon' ? 'dragon' : 'Colossus'} waits here. Pick it up at the top!` : 'The town gate stays: the boss is behind it');
            return null;
        }
        useTool(ed, wx, y + SHIFT);
    }
    return null;
}
// ---- the picture --------------------------------------------------------------------------------------------------
/** The picture of the street: the real game's drawing of the level, rebuilt only when it changes. */
export function makeEditorPicture(opts) {
    let key = '', game = null;
    return (ed) => {
        const k = `${ed.slot}:${ed.version}`;
        if (!game || k !== key) {
            key = k;
            game = newGame(1, false, { ...opts, custom: levelOf(ed) });
            game.banner = null;
            poseBoss(game);
        }
        game.cam = ed.cam;
        return game;
    };
}
export function drawEditor(ctx, ed, pic, view, clock, touch) {
    const lv = levelOf(ed);
    ctx.save();
    ctx.fillStyle = '#120c18';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // the street, as the game will draw it
    ctx.save();
    ctx.translate(0, -SHIFT);
    view.draw(ctx, pic, clock, false);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ED.strip.y0, VIEW_W, ED.strip.y1 - ED.strip.y0);
    ctx.clip();
    // puffs where things went in or came out
    for (const p of ed.puffs) {
        const k = p.t / 0.6, sx = p.x - ed.cam, sy = p.y - SHIFT;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = p.add ? '#ffe08a' : '#ffffff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(sx, sy, 20 + k * 70, 0, Math.PI * 2);
        ctx.stroke();
        outlined(ctx, p.add ? 'POP!' : 'POOF!', sx, sy - 60 - k * 40, '900 34px system-ui, sans-serif', p.add ? '#ffd04a' : '#ffffff');
    }
    ctx.globalAlpha = 1;
    // the boss's name over its arena
    const bx = ARENA_L + 640 - ed.cam;
    if (bx > -300 && bx < VIEW_W + 300)
        outlined(ctx, lv.boss === 'dragon' ? 'THE DRAGON waits here' : 'THE CLOCKWORK COLOSSUS waits here', bx, 190, '900 34px system-ui, sans-serif', '#ffd04a');
    // the keyboard's cursor
    if (ed.keys) {
        const cx = ed.cursor - ed.cam, cy = GROUND - SHIFT - 280 + Math.sin(clock * 6) * 8;
        ctx.fillStyle = '#ffd04a';
        ctx.strokeStyle = '#2a1a10';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - 22, cy - 26);
        ctx.lineTo(cx + 22, cy - 26);
        ctx.lineTo(cx, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.font = '800 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(TOOLS[ed.tool].name, cx, cy - 36);
    }
    // the arrows at the sides, to scroll along the street
    for (const dir of [-1, 1]) {
        const x = dir < 0 ? 8 : VIEW_W - 8 - (ED.arrow.w - 12), w = ED.arrow.w - 12, y = ED.arrow.y0 + 40, h = ED.arrow.y1 - ED.arrow.y0 - 80;
        ctx.fillStyle = 'rgba(10,6,14,.55)';
        roundRect(ctx, x, y, w, h, 18);
        ctx.fill();
        ctx.fillStyle = '#ffd04a';
        ctx.beginPath();
        const cx = x + w / 2, cy = y + h / 2;
        ctx.moveTo(cx - dir * 16, cy - 30);
        ctx.lineTo(cx + dir * 18, cy);
        ctx.lineTo(cx - dir * 16, cy + 30);
        ctx.closePath();
        ctx.fill();
    }
    // a word for him, and the first hint on an empty street
    const say = ed.say?.text ?? (lv.items.length === 0 ? (touch ? 'Pick a thing below, then tap the street to put it there!' : 'Pick a thing below, then click the street (or press J) to put it there!') : '');
    if (say) {
        ctx.font = '800 26px system-ui, sans-serif';
        const w = ctx.measureText(say).width + 44;
        ctx.fillStyle = 'rgba(10,6,14,.72)';
        roundRect(ctx, (VIEW_W - w) / 2, 152, w, 46, 14);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(say, VIEW_W / 2, 176);
        ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
    // the top: Rumble's town, the three levels, the boss, PLAY
    ctx.fillStyle = 'rgba(10,6,14,.86)';
    ctx.fillRect(0, 0, VIEW_W, ED.map.y + ED.map.h + 8);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of topButtons()) {
        const { y, h } = ED.top;
        const on = b.id === `slot${ed.slot}` || b.id === lv.boss;
        const play = b.id === 'play';
        ctx.fillStyle = play ? `rgb(${60 + 20 * Math.sin(clock * 4)},170,70)` : on ? '#ffd04a' : 'rgba(255,255,255,.13)';
        roundRect(ctx, b.x, y, b.w, h, 16);
        ctx.fill();
        ctx.lineWidth = on || play ? 4 : 2;
        ctx.strokeStyle = play ? '#d8ffd0' : on ? '#fff3c0' : 'rgba(255,255,255,.3)';
        ctx.stroke();
        ctx.fillStyle = on ? '#2a1a10' : '#ffffff';
        if (b.id === 'play') {
            ctx.font = '900 34px system-ui, sans-serif';
            ctx.fillText('▶ PLAY', b.x + b.w / 2, y + h / 2 + 1);
        }
        else if (b.id === 'town') {
            ctx.font = '800 17px system-ui, sans-serif';
            ctx.fillText(`◀ ${GIANT_NAME}'s town`, b.x + b.w / 2, y + 24);
            ctx.font = '600 13px system-ui, sans-serif';
            ctx.fillText('the game\'s own', b.x + b.w / 2, y + 48);
        }
        else if (b.id === 'colossus' || b.id === 'dragon') {
            ctx.font = '800 19px system-ui, sans-serif';
            ctx.fillText(b.id === 'colossus' ? 'The Colossus' : 'The dragon', b.x + b.w / 2, y + 26);
            ctx.font = '600 13px system-ui, sans-serif';
            ctx.fillText(on ? 'the boss at the end' : 'tap for this boss', b.x + b.w / 2, y + 50);
        }
        else {
            const s = Number(b.id.slice(4));
            ctx.font = '800 20px system-ui, sans-serif';
            ctx.fillText(`Level ${s + 1}`, b.x + b.w / 2, y + 26);
            ctx.font = '600 13px system-ui, sans-serif';
            const n = ed.levels[s].items.length;
            ctx.fillText(n ? `${n} thing${n === 1 ? '' : 's'}` : 'empty', b.x + b.w / 2, y + 50);
        }
    }
    // the minimap: the whole street, the things on it, and where the screen is
    const { x0, x1, y, h } = ED.map;
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    roundRect(ctx, x0, y, x1 - x0, h, 8);
    ctx.fill();
    for (const it of lv.items) {
        ctx.fillStyle = isBuilding(it.k) ? '#efe2c4' : it.k === 'rock' || it.k === 'barrel' || it.k === 'cart' ? '#c9a46a' : '#ff8a6a';
        const hh = isBuilding(it.k) ? h - 6 : 10;
        ctx.fillRect(mapX(it.x) - 2, y + h - 3 - hh, isBuilding(it.k) ? 6 : 4, hh);
    }
    ctx.fillStyle = '#9b958a';
    ctx.fillRect(mapX(GATE_X), y + 2, 6, h - 4);
    ctx.fillStyle = lv.boss === 'dragon' ? '#e0602a' : '#d63a2a';
    ctx.beginPath();
    ctx.arc(mapX(ARENA_L + 800), y + h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8ff7ff';
    ctx.beginPath();
    ctx.arc(mapX(200), y + h / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd04a';
    ctx.lineWidth = 3;
    roundRect(ctx, mapX(ed.cam), y - 2, mapX(ed.cam + VIEW_W) - mapX(ed.cam), h + 4, 6);
    ctx.stroke();
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.textAlign = 'right';
    ctx.fillText(`${lv.items.length} / ${MAX_ITEMS}`, x0 - 6 + 34, y - 0.5 + h + 14);
    if (!touch) {
        ctx.textAlign = 'center';
        ctx.fillText('← → move   ↑ next thing   J put it here   K take away   S boss   L play   (or use the mouse)', VIEW_W / 2, y + h + 14);
    }
    // the things to put in the street
    ctx.fillStyle = 'rgba(10,6,14,.9)';
    ctx.fillRect(0, ED.pal.y - 6, VIEW_W, VIEW_H - ED.pal.y + 6);
    for (let i = 0; i < TOOLS.length; i++) {
        const x = paletteX(i), { y: py, h: ph, w: pw } = ED.pal, on = i === ed.tool;
        const lift = on ? -4 + Math.sin(clock * 6) * 2 : 0;
        ctx.fillStyle = on ? '#ffd04a' : TOOLS[i].id === 'erase' ? 'rgba(255,120,100,.18)' : 'rgba(255,255,255,.1)';
        roundRect(ctx, x, py + lift, pw, ph - 4, 14);
        ctx.fill();
        ctx.lineWidth = on ? 4 : 2;
        ctx.strokeStyle = on ? '#fff3c0' : 'rgba(255,255,255,.25)';
        ctx.stroke();
        drawToolIcon(ctx, TOOLS[i].id, x + pw / 2, py + lift + 44, on);
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.fillStyle = on ? '#2a1a10' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(TOOLS[i].name, x + pw / 2, py + lift + ph - 18);
    }
    ctx.restore();
}
/** A small picture of each thing for its button, drawn in code. */
export function drawToolIcon(ctx, id, cx, cy, on) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const ink = on ? '#2a1a10' : '#1e140c';
    const person = (coat, held) => {
        ctx.fillStyle = '#f0c8a0';
        ctx.beginPath();
        ctx.arc(0, -24, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5a5a60';
        ctx.beginPath();
        ctx.arc(0, -28, 8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = coat;
        ctx.fillRect(-8, -16, 16, 22);
        ctx.fillStyle = '#3a2a1e';
        ctx.fillRect(-7, 6, 5, 14);
        ctx.fillRect(2, 6, 5, 14);
        ctx.strokeStyle = '#6a4424';
        ctx.lineWidth = 3;
        if (held === 'pike') {
            ctx.beginPath();
            ctx.moveTo(12, 20);
            ctx.lineTo(12, -40);
            ctx.stroke();
            ctx.fillStyle = '#c8ccd4';
            ctx.beginPath();
            ctx.moveTo(8, -38);
            ctx.lineTo(12, -50);
            ctx.lineTo(16, -38);
            ctx.fill();
        }
        else {
            ctx.beginPath();
            ctx.moveTo(4, -6);
            ctx.lineTo(26, -14);
            ctx.stroke();
        }
    };
    switch (id) {
        case 'house':
        case 'tall': {
            const h = id === 'tall' ? 50 : 34, w = id === 'tall' ? 34 : 44;
            ctx.fillStyle = '#efe2c4';
            ctx.fillRect(-w / 2, 22 - h, w, h);
            ctx.strokeStyle = '#4a3020';
            ctx.lineWidth = 3;
            ctx.strokeRect(-w / 2, 22 - h, w, h);
            ctx.fillStyle = '#b5452f';
            ctx.beginPath();
            ctx.moveTo(-w / 2 - 6, 24 - h);
            ctx.lineTo(0, 4 - h);
            ctx.lineTo(w / 2 + 6, 24 - h);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#4a3020';
            ctx.fillRect(-5, 10, 10, 12);
            break;
        }
        case 'tower':
        case 'bell': {
            ctx.fillStyle = '#9b958a';
            ctx.fillRect(-14, -18, 28, 40);
            ctx.fillStyle = '#4e5a6a';
            ctx.beginPath();
            ctx.moveTo(-18, -16);
            ctx.lineTo(0, -44);
            ctx.lineTo(18, -16);
            ctx.closePath();
            ctx.fill();
            if (id === 'bell') {
                ctx.fillStyle = '#d9b44a';
                ctx.beginPath();
                ctx.moveTo(-9, 4);
                ctx.quadraticCurveTo(-9, -12, 0, -12);
                ctx.quadraticCurveTo(9, -12, 9, 4);
                ctx.closePath();
                ctx.fill();
            }
            else {
                ctx.fillStyle = '#2b2620';
                roundRect(ctx, -6, -8, 12, 18, 6);
                ctx.fill();
            }
            break;
        }
        case 'market':
            ctx.fillStyle = '#7a5230';
            ctx.fillRect(-20, -12, 4, 34);
            ctx.fillRect(16, -12, 4, 34);
            for (let i = 0; i < 5; i++) {
                ctx.fillStyle = i % 2 ? '#e8e0c8' : '#c4403a';
                ctx.fillRect(-26 + i * 10.4, -22, 10.4, 14);
            }
            ctx.fillStyle = '#9a6a3e';
            ctx.fillRect(-22, 8, 44, 14);
            ctx.fillStyle = '#e8b04a';
            ctx.beginPath();
            ctx.arc(-8, 6, 5, 0, Math.PI * 2);
            ctx.arc(6, 6, 5, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 'pike':
            person('#2f5a8a', 'pike');
            break;
        case 'musket':
            person('#a33a32', 'musket');
            break;
        case 'lookout':
            ctx.fillStyle = '#b5452f';
            ctx.beginPath();
            ctx.moveTo(-26, 22);
            ctx.lineTo(0, 6);
            ctx.lineTo(26, 22);
            ctx.closePath();
            ctx.fill();
            ctx.save();
            ctx.translate(0, -10);
            ctx.scale(0.8, 0.8);
            person('#a33a32', 'musket');
            ctx.restore();
            break;
        case 'cannon':
            ctx.fillStyle = '#3a3a3e';
            ctx.save();
            ctx.rotate(-0.35);
            roundRect(ctx, -22, -10, 40, 16, 7);
            ctx.fill();
            ctx.restore();
            ctx.fillStyle = '#6a4424';
            ctx.beginPath();
            ctx.arc(-4, 12, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#3a2410';
            ctx.beginPath();
            ctx.arc(-4, 12, 4, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 'wall':
            for (let i = 0; i < 3; i++) {
                const x = -18 + i * 18;
                ctx.fillStyle = '#8a8f99';
                ctx.beginPath();
                ctx.moveTo(x - 9, -18);
                ctx.lineTo(x + 9, -18);
                ctx.lineTo(x + 9, 4);
                ctx.lineTo(x, 16);
                ctx.lineTo(x - 9, 4);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#d9b44a';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            break;
        case 'rock':
            ctx.fillStyle = '#857d72';
            ctx.beginPath();
            ctx.ellipse(0, 6, 24, 18, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#aaa092';
            ctx.beginPath();
            ctx.ellipse(-6, 0, 10, 6, 0.2, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 'barrel':
            ctx.fillStyle = '#8a5a2e';
            roundRect(ctx, -16, -18, 32, 40, 10);
            ctx.fill();
            ctx.fillStyle = '#4a3020';
            ctx.fillRect(-16, -8, 32, 4);
            ctx.fillRect(-16, 10, 32, 4);
            break;
        case 'cart':
            ctx.fillStyle = '#9a6a3e';
            ctx.fillRect(-26, -10, 52, 20);
            ctx.fillStyle = '#5a3a1e';
            ctx.beginPath();
            ctx.arc(-14, 14, 9, 0, Math.PI * 2);
            ctx.arc(14, 14, 9, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 'erase':
            ctx.strokeStyle = on ? ink : '#ff8a6a';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(-16, -16);
            ctx.lineTo(16, 16);
            ctx.moveTo(16, -16);
            ctx.lineTo(-16, 16);
            ctx.stroke();
            break;
    }
    ctx.restore();
}
/** The level he is about to play, as its code (for the report and the dev console). */
export const codeOf = (ed) => encodeLevel(levelOf(ed));
