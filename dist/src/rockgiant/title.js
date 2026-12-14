/**
 * Rumble's buttons on the title (28 November 2026), drawn by the cartridge's drawTitle beside the host's card and
 * tapped through titleTap (which runs inside the tap itself, as the microphone and the camera need):
 *
 * - "Today": the surprise of the day (days.ts).
 * - The microphone: record the townsfolk yourselves. A tap records the line it shows, about two and a half seconds,
 *   with the line in big letters and a level meter while it listens; then it plays it back and moves on to the next
 *   line. "Another line" skips one. Recording a line again replaces it. The clips stay in this browser
 *   (engine/recorder.ts) and the play uses them in place of the Kokoro voices.
 * - The camera: a drawing of a house (engine/drawing.ts) becomes every other timber house in the town.
 * - The level maker (or E): a tap opens it at once; E turns it on for Enter.
 *
 * None of this changes the rules. The level maker's levels ride in the play's variant (level.ts) once it opens.
 */
import { loadDrawings, pickDrawing } from '../engine/drawing.js';
import { loadClips, micSupported, startClip } from '../engine/recorder.js';
import { roundRect } from '../engine/kit.js';
import { VIEW_W } from './sim.js';
import { LINES } from './lines.js';
import { today } from './days.js';
import { drawHat } from './view.js';
export const GAME_ID = 'rock-giant';
/** The lines a child can record, in the order the microphone offers them. */
export const RECORDABLE = ['run1', 'rumble1', 'run3', 'putDown', 'rumble3', 'bossIntro', 'bossDown'];
/** The Colossus's lines: played slowed down, like its own voice. */
export const SLOWED = ['bossIntro', 'bossDown'];
export const CLIP_MS = 2500;
/** The title's buttons: one column at the right, beside the card (the middle starts the play). */
export const TITLE_BTN = {
    x: VIEW_W - 222, w: 206, h: 66,
    mic: 160, next: 232, cam: 300, make: 380,
};
export const DAY_BOX = { x: 16, y: 160, w: 206, h: 124 };
export function titleButtonAt(x, y) {
    const { x: bx, w, h } = TITLE_BTN;
    if (x < bx - 8 || x > bx + w + 8)
        return null;
    if (y >= TITLE_BTN.mic - 4 && y < TITLE_BTN.mic + h)
        return 'mic';
    if (y >= TITLE_BTN.next - 2 && y < TITLE_BTN.next + 44)
        return 'next';
    if (y >= TITLE_BTN.cam - 4 && y < TITLE_BTN.cam + h + 4)
        return 'cam';
    if (y >= TITLE_BTN.make - 4 && y < TITLE_BTN.make + h + 8)
        return 'make';
    return null;
}
// ---- what the title holds (this browser only) ---------------------------------------------------------------------
let lineAt = 0;
let rec = null;
let recCtx = null;
let recorded = new Set();
let drawings = new Map();
let picking = false;
let loaded = false;
/** The level maker turned on (a tap on its button, or E): the next play opens it. Not kept after the page closes. */
export let makerOn = false;
export function setMaker(on) { makerOn = on; }
/** Asked for by the play, so its view draws the same drawings. */
export const titleDrawings = () => drawings;
/** Read this browser's drawings and which lines have recordings (once). */
export function loadTitleStore() {
    if (loaded || typeof window === 'undefined')
        return;
    loaded = true;
    void loadDrawings(GAME_ID).then((m) => { for (const [k, v] of m)
        drawings.set(k, v); });
    // which lines have a recording already (a tick on the button)
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC && typeof indexedDB !== 'undefined') {
            const c = new AC();
            void loadClips(c, GAME_ID).then((m) => { recorded = new Set(m.keys()); void c.close(); }).catch(() => { void c.close(); });
        }
    }
    catch { /* no sound here */ }
}
const muted = () => { try {
    return window.localStorage.getItem('games.muted') === '1';
}
catch {
    return false;
} };
/** A tap on one of the title's buttons (inside the tap): true when it took the tap; for 'make', false starts the play. */
export function titleButtonTap(b) {
    if (b === 'next') {
        if (!rec)
            lineAt = (lineAt + 1) % RECORDABLE.length;
        return true;
    }
    if (b === 'mic') {
        if (rec && !rec.result)
            return true;
        if (!micSupported())
            return true;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC)
            return true;
        recCtx ??= new AC();
        void recCtx.resume();
        const id = RECORDABLE[lineAt % RECORDABLE.length];
        let r;
        try {
            r = startClip(recCtx, GAME_ID, id, CLIP_MS);
        }
        catch {
            return true;
        }
        const now = performance.now();
        rec = { id, r, from: now };
        void r.done.then((buf) => {
            if (!rec || rec.r !== r)
                return;
            rec.result = buf ? 'ok' : 'quiet';
            if (buf) {
                recorded.add(id);
                lineAt = (lineAt + 1) % RECORDABLE.length;
                // play it back, the Colossus's lines slowed as the game will
                if (recCtx && !muted()) {
                    const s = recCtx.createBufferSource();
                    s.buffer = buf;
                    s.playbackRate.value = SLOWED.includes(id) ? 0.8 : 1;
                    s.connect(recCtx.destination);
                    s.start();
                }
            }
            setTimeout(() => { if (rec?.r === r)
                rec = null; }, 1800);
        });
        return true;
    }
    if (b === 'cam') {
        if (picking)
            return true;
        picking = true;
        void pickDrawing(GAME_ID, 'house').then((c) => { picking = false; if (c)
            drawings.set('house', c); });
        // some browsers never say the picker was closed: let the button work again after a while
        setTimeout(() => { picking = false; }, 20_000);
        return true;
    }
    // the level maker: on, and start the play now
    makerOn = true;
    return false;
}
// ---- the drawing --------------------------------------------------------------------------------------------------
function button(ctx, y, h, fill, lit = false) {
    const { x, w } = TITLE_BTN;
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.lineWidth = lit ? 4 : 2;
    ctx.strokeStyle = lit ? '#fff3c0' : 'rgba(255,255,255,.35)';
    ctx.stroke();
}
/** The title's own buttons and today's surprise; while a line is recording, the line in big letters across the top. */
export function drawTitleButtons(ctx, clock) {
    loadTitleStore();
    const d = today();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // today's surprise
    const { x: dx, y: dy, w: dw, h: dh } = DAY_BOX;
    ctx.fillStyle = 'rgba(10,6,14,.7)';
    roundRect(ctx, dx, dy, dw, dh, 14);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,208,74,${0.5 + 0.4 * Math.sin(clock * 3)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillStyle = '#ffd04a';
    ctx.fillText('TODAY', dx + dw / 2, dy + 18);
    if (d.hat) {
        ctx.save();
        ctx.translate(dx + dw / 2, dy + 76);
        ctx.scale(0.8, 0.8);
        drawHat(ctx, d.hat, 0, 0, clock);
        ctx.restore();
    }
    else if (d.id === 'gems') {
        ctx.font = '40px system-ui, sans-serif';
        ctx.fillText('💎', dx + dw / 2, dy + 56);
    }
    else {
        const cols = ['#e2453a', '#f08a2a', '#f2c63a', '#5bb04a', '#3a8ae0', '#8a5ad6'];
        cols.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(dx + 22 + i * 28, dy + 70); ctx.lineTo(dx + 36 + i * 28, dy + 42); ctx.lineTo(dx + 50 + i * 28, dy + 70); ctx.fill(); });
    }
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    wrapLines(ctx, d.say, dx + dw / 2, dy + 96, dw - 16, 16);
    // the microphone
    const { x, w, h } = TITLE_BTN, cx = x + w / 2, id = RECORDABLE[lineAt % RECORDABLE.length];
    const canMic = micSupported();
    button(ctx, TITLE_BTN.mic, h, rec && !rec.result ? '#e2453a' : canMic ? 'rgba(36,26,44,.94)' : 'rgba(36,26,44,.7)');
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(canMic ? (rec && !rec.result ? '🎤 Listening…' : '🎤 Record a voice') : '🎤 No microphone here', cx, TITLE_BTN.mic + 22);
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = recorded.has(id) ? '#8ff7ff' : '#ffe08a';
    ctx.fillText(`“${LINES[id]}”${recorded.has(id) ? ' ✓' : ''}`.slice(0, 34), cx, TITLE_BTN.mic + 46);
    ctx.fillStyle = 'rgba(36,26,44,.9)';
    roundRect(ctx, x + 30, TITLE_BTN.next, w - 60, 40, 12);
    ctx.fill();
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('↻ another line', cx, TITLE_BTN.next + 20);
    // the camera, with the drawing he gave it
    const pic = drawings.get('house');
    button(ctx, TITLE_BTN.cam, h, 'rgba(36,26,44,.94)');
    if (pic) {
        const k = Math.min(52 / pic.width, 52 / pic.height);
        ctx.drawImage(pic, x + 12, TITLE_BTN.cam + 7 + (52 - pic.height * k) / 2, pic.width * k, pic.height * k);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(picking ? '📷 …' : pic ? '📷 Your house!' : '📷 Draw a house', cx + (pic ? 26 : 0), TITLE_BTN.cam + 24);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(pic ? 'tap for a new photo' : 'draw it, then photo it', cx + (pic ? 26 : 0), TITLE_BTN.cam + 46);
    // the level maker
    button(ctx, TITLE_BTN.make, h + 4, makerOn ? '#ffd04a' : 'rgba(40,120,60,.94)', makerOn);
    ctx.fillStyle = makerOn ? '#2a1a10' : '#ffffff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText('🛠 Make a level', cx, TITLE_BTN.make + 24);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(makerOn ? 'ON: press Enter (E for off)' : 'your own town · or press E', cx, TITLE_BTN.make + 48);
    // recording: the line in big letters over the giants' row, and how loud it is
    const busy = Boolean(rec);
    if (rec) {
        const t = (performance.now() - rec.from) / CLIP_MS;
        ctx.fillStyle = 'rgba(30,8,10,.92)';
        roundRect(ctx, VIEW_W / 2 - 400, 6, 800, 190, 18);
        ctx.fill();
        ctx.strokeStyle = rec.result ? '#8ff7ff' : '#ff6a4a';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillStyle = '#ffd04a';
        ctx.fillText(rec.result === 'ok' ? 'Got it! Listen…' : rec.result === 'quiet' ? 'I didn\'t hear anything. Try again, louder!' : 'Say it now, loud!', VIEW_W / 2, 32);
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.fillStyle = '#ffffff';
        wrapLines(ctx, LINES[rec.id], VIEW_W / 2, 84, 760, 46);
        if (!rec.result) {
            const lvl = rec.r.level();
            ctx.fillStyle = 'rgba(255,255,255,.15)';
            roundRect(ctx, VIEW_W / 2 - 300, 150, 600, 22, 10);
            ctx.fill();
            ctx.fillStyle = lvl > 0.6 ? '#ff6a4a' : '#5bd06a';
            roundRect(ctx, VIEW_W / 2 - 300, 150, 600 * Math.min(1, lvl * 1.4), 22, 10);
            ctx.fill();
            ctx.fillStyle = '#ffd04a';
            ctx.fillRect(VIEW_W / 2 - 300, 178, 600 * Math.max(0, 1 - t), 6);
        }
    }
    ctx.restore();
    return busy;
}
function wrapLines(ctx, text, x, y, w, lh) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const wd of words) {
        const t = line ? `${line} ${wd}` : wd;
        if (ctx.measureText(t).width > w && line) {
            ctx.fillText(line, x, yy);
            line = wd;
            yy += lh;
        }
        else
            line = t;
    }
    if (line)
        ctx.fillText(line, x, yy);
}
