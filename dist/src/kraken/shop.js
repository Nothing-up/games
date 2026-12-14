/**
 * Inky's treasure shop (28 November 2026). The treasure Inky catches now lasts from game to game, and buys things for
 * him: a new glow for his eyes (he stays the five-year-old's "big scary monster, black with glowing eyes"; only the
 * glow changes colour) and things for his cave on the sea floor. All pictures and chest-counts, no words: a five-year-old
 * buys with a tap, and the narrator says the rest.
 *
 * Cosmetic only: nothing here changes the rules, so a replay is the same whatever was bought.
 */
import { saveBook } from './stickers.js';
import { gameImage } from '../engine/assets.js';
export const SHOP = [
    { id: 'red', kind: 'eyes', cost: 3 },
    { id: 'blue', kind: 'eyes', cost: 3 },
    { id: 'pink', kind: 'eyes', cost: 4 },
    { id: 'starfish', kind: 'deco', cost: 3 },
    { id: 'shell', kind: 'deco', cost: 4 },
    { id: 'castle', kind: 'deco', cost: 5 },
    { id: 'coral', kind: 'deco', cost: 6 },
    { id: 'wreck', kind: 'deco', cost: 8 },
];
/** Inky's eye glows: the inside, the middle and the edge of the eye, and the glow round it. */
export const EYES = {
    green: { stops: ['#fffbc4', '#ebff3d', '#8fd400'], glow: '#d8ff40' },
    red: { stops: ['#ffe4d6', '#ff5a3d', '#c41a00'], glow: '#ff6040' },
    blue: { stops: ['#e4f9ff', '#4adfff', '#0080d4'], glow: '#40c8ff' },
    pink: { stops: ['#ffe4f6', '#ff7ad9', '#c4008f'], glow: '#ff60d0' },
};
export function useItem(b, it) {
    const owned = b.owned.includes(it.id);
    if (!owned) {
        if (b.gold < it.cost)
            return 'short';
        b.gold -= it.cost;
        b.owned.push(it.id);
    }
    let res = owned ? 'worn' : 'bought';
    if (it.kind === 'eyes') {
        // a second tap on the eyes being worn goes back to green
        if (owned && b.eyes === it.id) {
            b.eyes = 'green';
            res = 'off';
        }
        else
            b.eyes = it.id;
    }
    else if (owned && b.deco.includes(it.id)) {
        b.deco = b.deco.filter((d) => d !== it.id);
        res = 'off';
    }
    else if (!b.deco.includes(it.id))
        b.deco.push(it.id);
    saveBook(b);
    return res;
}
// ---- the shop's page ----------------------------------------------------------------------------------------------
export const SHOP_LAYOUT = { cols: 4, w: 250, h: 230, gap: 26 };
/** Where item i's tile is on a page centred on (cx, cy). */
export function tileAt(i, cx, cy) {
    const { cols, w, h, gap } = SHOP_LAYOUT, rows = Math.ceil(SHOP.length / cols);
    const c = i % cols, r = Math.floor(i / cols);
    return { x: cx + (c - (cols - 1) / 2) * (w + gap), y: cy + 40 + (r - (rows - 1) / 2) * (h + gap) };
}
/** The tile a tap at (x, y) is on, or -1. */
export function tileHit(x, y, cx, cy) {
    const { w, h } = SHOP_LAYOUT;
    for (let i = 0; i < SHOP.length; i++) {
        const t = tileAt(i, cx, cy);
        if (Math.abs(x - t.x) < w / 2 && Math.abs(y - t.y) < h / 2)
            return i;
    }
    return -1;
}
/** A little treasure chest, the shop's money: drawn at (x, y), r across. */
export function drawChestIcon(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.roundRect(-r, -r * 0.35, r * 2, r * 1.05, r * 0.18);
    ctx.fill();
    ctx.fillStyle = '#a86b33';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.35, r, r * 0.55, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(-r, -r * 0.42, r * 2, r * 0.16);
    ctx.fillRect(-r * 0.14, -r * 0.42, r * 0.28, r * 0.5);
    ctx.restore();
}
// ---- the painted things (28 November: fal plates, cut out; generate_game_art.py deco-*) ---------------------------
const decoPics = {};
/** How wide each painted thing is drawn at size 1, its bottom centre on the spot. */
const DECO_W = { starfish: 96, shell: 116, castle: 140, coral: 112, wreck: 250 };
/** Fetch the painted things once (in a browser; with none, the code drawings below stand in). */
export function loadDecoPics(base = '/art/kraken/') {
    if (typeof Image === 'undefined')
        return;
    for (const id of Object.keys(DECO_W)) {
        if (decoPics[id])
            continue;
        const im = gameImage(`${base}deco-${id}.webp`);
        if (im)
            decoPics[id] = im;
    }
}
const painted = (id) => { const im = decoPics[id]; return im && im.complete && im.naturalWidth > 0 ? im : null; };
/** One thing for the cave, drawn at (x, y) on the sea floor, `s` its size (1 is the cave's own size). */
export function drawDeco(ctx, id, x, y, s, time) {
    const pic = painted(id);
    if (pic) {
        // the painting, standing on the spot; the starfish wiggles, the coral sways
        const w = DECO_W[id] * s, h = (w * pic.naturalHeight) / pic.naturalWidth;
        ctx.save();
        ctx.translate(x, y);
        if (id === 'starfish')
            ctx.rotate(Math.sin(time * 0.8) * 0.08);
        if (id === 'coral') {
            ctx.transform(1, 0, Math.sin(time * 0.9) * 0.05, 1, 0, 0);
        }
        ctx.drawImage(pic, -w / 2, -h, w, h);
        ctx.restore();
        return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (id === 'starfish') {
        ctx.rotate(Math.sin(time * 0.8) * 0.08);
        ctx.fillStyle = '#ff8a3d';
        ctx.strokeStyle = '#b8481a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? 16 : 40;
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr - 30);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(-7, -34, 3.5, 0, 7);
        ctx.arc(7, -34, 3.5, 0, 7);
        ctx.fill();
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -28, 6, 0.2, Math.PI - 0.2);
        ctx.stroke();
    }
    else if (id === 'shell') {
        const open = 0.3 + 0.2 * Math.sin(time * 1.2);
        ctx.fillStyle = '#f2c6d8';
        ctx.strokeStyle = '#b77a96';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -14, 48, 22, 0, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.translate(0, -14);
        ctx.rotate(-open);
        ctx.beginPath();
        ctx.ellipse(0, 0, 48, 30, 0, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(i * 18, -28 + Math.abs(i) * 6);
            ctx.stroke();
        }
        ctx.restore();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -20, 11, 0, 7);
        ctx.fill();
    }
    else if (id === 'castle') {
        ctx.fillStyle = '#e8c98a';
        ctx.strokeStyle = '#a5844a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-60, 0);
        ctx.lineTo(-60, -60);
        ctx.lineTo(60, -60);
        ctx.lineTo(60, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        for (const tx of [-60, 30]) {
            ctx.fillRect(tx, -100, 30, 42);
            ctx.strokeRect(tx, -100, 30, 42);
            for (let k = 0; k < 3; k++)
                ctx.fillRect(tx + k * 11, -110, 8, 12);
        }
        ctx.fillRect(-18, -92, 36, 34);
        ctx.strokeRect(-18, -92, 36, 34);
        ctx.fillStyle = '#6b4a22';
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(-14, -26);
        ctx.arc(0, -26, 14, Math.PI, 0);
        ctx.lineTo(14, 0);
        ctx.fill();
        ctx.fillStyle = '#ff5a7a';
        ctx.beginPath();
        ctx.moveTo(0, -92);
        ctx.lineTo(0, -126);
        ctx.lineTo(24, -116 + Math.sin(time * 4) * 3);
        ctx.lineTo(0, -108);
        ctx.fill();
    }
    else if (id === 'coral') {
        ctx.strokeStyle = '#ff6b8b';
        ctx.lineCap = 'round';
        const branch = (bx, by, a, len, w, depth) => {
            const ex = bx + Math.cos(a) * len, ey = by + Math.sin(a) * len;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            if (depth > 0) {
                branch(ex, ey, a - 0.5 + Math.sin(time + depth) * 0.04, len * 0.72, w * 0.7, depth - 1);
                branch(ex, ey, a + 0.45, len * 0.7, w * 0.7, depth - 1);
            }
        };
        branch(-20, 0, -Math.PI / 2 - 0.2, 46, 14, 3);
        ctx.strokeStyle = '#ffa14a';
        branch(26, 0, -Math.PI / 2 + 0.25, 38, 11, 3);
    }
    else if (id === 'wreck') {
        ctx.rotate(-0.12);
        ctx.fillStyle = '#4a3322';
        ctx.strokeStyle = '#2a1c12';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-110, -50);
        ctx.lineTo(110, -60);
        ctx.quadraticCurveTo(90, 0, 0, 4);
        ctx.quadraticCurveTo(-90, 0, -110, -50);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#3a281a';
        ctx.fillRect(-6, -170, 12, 116);
        ctx.fillStyle = 'rgba(220,210,190,0.55)';
        ctx.beginPath();
        ctx.moveTo(6, -160);
        ctx.quadraticCurveTo(70, -130, 40, -80);
        ctx.lineTo(6, -84);
        ctx.fill();
        ctx.fillStyle = '#ffd54a';
        for (let i = 0; i < 5; i++) {
            ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 3 + i);
            ctx.beginPath();
            ctx.arc(-60 + i * 26, -46 - (i % 2) * 6, 6, 0, 7);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
    ctx.restore();
}
/** An eye in a shop tile: the glow it buys. */
function drawEye(ctx, id, x, y) {
    const e = EYES[id] || EYES.green;
    ctx.save();
    ctx.fillStyle = '#0a0a12';
    ctx.beginPath();
    ctx.ellipse(x, y, 86, 62, 0, 0, 7);
    ctx.fill();
    for (const side of [-1, 1]) {
        const ex = x + side * 36;
        ctx.shadowColor = e.glow;
        ctx.shadowBlur = 24;
        const g = ctx.createRadialGradient(ex, y, 3, ex, y, 26);
        g.addColorStop(0, e.stops[0]);
        g.addColorStop(0.5, e.stops[1]);
        g.addColorStop(1, e.stops[2]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ex, y, 26, 19, side * 0.12, 0, 7);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#050505';
        ctx.beginPath();
        ctx.ellipse(ex, y, 5, 14, 0, 0, 7);
        ctx.fill();
    }
    ctx.restore();
}
/** The shop's page: Inky's treasure at the top, then the tiles, each with its picture and its price in chests. */
export function drawShop(ctx, b, cx, cy, time, shake) {
    const { cols, w, h, gap } = SHOP_LAYOUT, rows = Math.ceil(SHOP.length / cols);
    const hw = (cols * w + (cols - 1) * gap) / 2 + 36, hh = (rows * h + (rows - 1) * gap) / 2 + 100;
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,24,0.92)';
    ctx.strokeStyle = 'rgba(255,213,74,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cx - hw, cy - hh + 30, hw * 2, hh * 2, 36);
    ctx.fill();
    ctx.stroke();
    // the treasure Inky has: a chest and the number
    drawChestIcon(ctx, cx - 50, cy - hh + 92, 34);
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#0b1838';
    ctx.strokeText(String(b.gold), cx, cy - hh + 96);
    ctx.fillStyle = '#ffd54a';
    ctx.fillText(String(b.gold), cx, cy - hh + 96);
    SHOP.forEach((it, i) => {
        const t = tileAt(i, cx, cy), owned = b.owned.includes(it.id);
        const on = it.kind === 'eyes' ? b.eyes === it.id : b.deco.includes(it.id);
        const can = owned || b.gold >= it.cost;
        const jig = shake && shake.i === i ? Math.sin(shake.t * 40) * 10 * Math.max(0, 1 - shake.t / 0.5) : 0;
        ctx.save();
        ctx.translate(t.x + jig, t.y);
        ctx.fillStyle = on ? 'rgba(216,255,64,0.22)' : can ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
        ctx.strokeStyle = on ? '#d8ff40' : can ? 'rgba(255,213,74,0.7)' : 'rgba(255,255,255,0.2)';
        ctx.lineWidth = on ? 6 : 3;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 24);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = can ? 1 : 0.45;
        if (it.kind === 'eyes')
            drawEye(ctx, it.id, 0, -24);
        else
            drawDeco(ctx, it.id, 0, it.id === 'wreck' ? 30 : 24, it.id === 'wreck' ? 0.62 : 0.95, time);
        ctx.globalAlpha = 1;
        if (owned) {
            // bought: a big tick
            ctx.strokeStyle = '#7dffa8';
            ctx.lineWidth = 12;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(-26, h / 2 - 44);
            ctx.lineTo(-6, h / 2 - 24);
            ctx.lineTo(30, h / 2 - 64);
            ctx.stroke();
        }
        else {
            // the price: that many little chests
            const n = it.cost, per = Math.min(36, (w - 40) / n);
            for (let k = 0; k < n; k++)
                drawChestIcon(ctx, (k - (n - 1) / 2) * per, h / 2 - 38, Math.min(15, per * 0.42));
        }
        ctx.restore();
    });
    ctx.restore();
}
/** The shop's button on the title: a treasure chest with Inky's gold in a bubble. */
export function drawShopButton(ctx, b, x, y, time) {
    const r = 56 + Math.sin(time * 3 + 2) * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#ffd54a';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffcf3a';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    drawChestIcon(ctx, 0, 6, 30);
    ctx.fillStyle = '#ff5a7a';
    ctx.beginPath();
    ctx.arc(38, -38, 22, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(b.gold), 38, -37);
    ctx.restore();
}
