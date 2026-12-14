/**
 * The Harbour's certificate (28 November 2026): after a win the host shows "Print the Harbour certificate", and a tap
 * prints this on A4 landscape (engine/certificate.ts): "The Harbour is saved!", both brothers' characters by name,
 * the starfish they won (only those won), their team-ups and the day. Rumble is drawn from his painted parts when they
 * have loaded (rockgiant/puppets.ts, read only), else from code stones; Inky is drawn in code.
 */
import { certificateFrame, certificateLine } from '../engine/certificate.js';
import { clockText, stone } from '../engine/kit.js';
import { drawFit, part, puppetReady } from '../rockgiant/puppets.js';
import { SKINS } from '../rockgiant/skins.js';
export const CERT_TITLE = 'The Harbour is saved!';
export const CERT_NAMES = 'Rumble the Rock Giant and Inky the Kraken';
const STONE = SKINS.find((s) => s.id === 'stone') ?? SKINS[0];
export function harbourCertificate(g) {
    const s = g.stats;
    const n = g.starfish;
    const day = new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
    return {
        label: 'Print the Harbour certificate',
        draw(ctx, w, h) {
            certificateFrame(ctx, w, h, CERT_TITLE, '#2f7fa8');
            certificateLine(ctx, CERT_NAMES, w / 2, 330, 58, '#2a1a3a');
            certificateLine(ctx, 'saved the harbour together, and sank the Admiral’s flagship', w / 2, 410, 40);
            // the two of them: Rumble on the left, Inky on the right
            drawRumble(ctx, 300, 1090, 1.75);
            drawInky(ctx, w - 310, 1070, 1.6);
            // the starfish won, in a row
            for (let i = 0; i < n; i++)
                starfish(ctx, w / 2 + (i - (n - 1) / 2) * 200, 610, 80);
            certificateLine(ctx, `${n === 1 ? 'A starfish' : `${n} starfish`} for you both`, w / 2, 735, 44, '#c0561e');
            const team = s.teamUps === 1 ? '1 team-up' : `${s.teamUps} team-ups`;
            certificateLine(ctx, `${team}  ·  ${s.sunk} ships sunk`, w / 2, 830, 36);
            certificateLine(ctx, `${s.swatted} cannonballs swatted  ·  in ${clockText(g.endT)}`, w / 2, 890, 36);
            certificateLine(ctx, day, w / 2, 1060, 34, '#6a5a40');
        },
    };
}
function drawRumble(ctx, x, y, k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    const painted = puppetReady('giant');
    const p = (name, cx, cy, pw, ph, seed, back, area = 1.5) => {
        const src = painted ? part('giant', name, { skin: STONE, back }) : null;
        if (src)
            drawFit(ctx, src, cx, cy, pw, ph, area);
        else
            stone(ctx, cx, cy, pw, ph, seed, back ? '#5a534a' : '#6e665c', back ? '#8d8478' : '#aaa092');
    };
    p('trunk', -34, -128, 40, 54, 21, true);
    p('fist', -18, -200, 40, 38, 22, true); // one arm up: a wave
    p('leg', -22, -32, 44, 64, 11, true, 1.7);
    p('leg', 22, -32, 44, 64, 12, false, 1.7);
    p('trunk', 0, -110, 114, 100, 1, false, 1.45);
    ctx.fillStyle = '#ff9a3a';
    ctx.beginPath();
    ctx.moveTo(6, -118);
    ctx.lineTo(16, -104);
    ctx.lineTo(6, -88);
    ctx.lineTo(-4, -104);
    ctx.closePath();
    ctx.fill();
    p('head', 12, -170, 58, 46, 5, false, 1.6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(16, -176, 10, 7);
    ctx.fillRect(32, -176, 8, 7);
    ctx.strokeStyle = '#2a2018';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(26, -160, 11, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    p('trunk', 36, -130, 44, 56, 31, false);
    p('fist', 60, -66, 48, 44, 33, false, 1.6);
    ctx.restore();
}
function drawInky(ctx, x, y, k) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    // three arms waving, then the head with his glowing eyes and a grin
    ctx.lineCap = 'round';
    [-1, 0, 1].forEach((i) => {
        ctx.strokeStyle = '#2a1a3a';
        ctx.lineWidth = 20;
        ctx.beginPath();
        ctx.moveTo(i * 60, -30);
        ctx.quadraticCurveTo(i * 120, -120, i * 90 + 20, -200 + Math.abs(i) * 40);
        ctx.stroke();
        ctx.fillStyle = '#d8ff40';
        ctx.beginPath();
        ctx.arc(i * 90 + 20, -200 + Math.abs(i) * 40, 7, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.fillStyle = '#1a1028';
    ctx.beginPath();
    ctx.ellipse(0, -20, 95, 85, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-95, -21, 190, 40);
    for (const ex of [-34, 34]) {
        ctx.fillStyle = '#c8e830';
        ctx.beginPath();
        ctx.ellipse(ex, -50, 18, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10131f';
        ctx.beginPath();
        ctx.arc(ex - 4, -50, 6, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.strokeStyle = '#c8e830';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -18, 22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // a wave under him
    ctx.strokeStyle = '#2f7fa8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = -130; i <= 130; i += 10) {
        const yy = 22 + Math.sin(i * 0.06) * 6;
        if (i === -130)
            ctx.moveTo(i, yy);
        else
            ctx.lineTo(i, yy);
    }
    ctx.stroke();
    ctx.restore();
}
function starfish(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ff8a3d';
    ctx.strokeStyle = '#a0461a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5 - Math.PI / 2, rr = j % 2 ? r * 0.42 : r;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(-r * 0.15, -r * 0.07, r * 0.08, 0, 7);
    ctx.arc(r * 0.15, -r * 0.07, r * 0.08, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, r * 0.07, r * 0.14, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
}
