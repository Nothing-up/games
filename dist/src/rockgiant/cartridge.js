/**
 * Rock Giant as a cartridge for the shared engine (27 November 2026). The rules are sim.ts, the picture view.ts.
 *
 * On top of the rules, the cartridge adds what only changes how it feels: a hit-stop (the world holds still for a
 * few frames when a punch lands, a house falls or the Colossus is struck), the gem jar (skins.ts), the first-minute
 * coach (tutorial.ts), and the end's three stars. The giants' powers are rules, so the jar's giants go into each
 * play as the engine's `variant` ("lava|stone,lava,ice") and come back from a replay's log. The hit-stop follows the
 * rules' own events, so a recorded play still replays exactly.
 *
 * The card between the stages (28 November, second pass) is a shop: ← → choose an upgrade the play's gems can buy,
 * Punch (or Grab, or Jump) takes it. The keys pressed on it are the play's own input, so a replay buys the same. A
 * challenge run, picked on the title with the number keys, rides in the variant ("…|run=throws"), and a whole game won
 * on it puts its badge in the gem jar.
 */
import { assistFromVariant, assistLevel, noteEnd } from '../engine/assist.js';
import { clockText } from '../engine/kit.js';
import { JUMP, MOVE_LEFT, MOVE_RIGHT } from '../engine/input.js';
import { STEP } from '../engine/types.js';
import { VOICE_IDS, lineText } from './lines.js';
import { GATE_X, NO_KEYS, PAR_TIME, RUNS, SPEED_PAR, UPGRADES, VIEW_H, VIEW_W, gate, newGame, runOf, stars, step, upgradeOf } from './sim.js';
import { SKINS, addBadge, addPlay, choose, drawSkinRow, loadJar, parseVariant, saveJar, unlocked, variantOf } from './skins.js';
import { Coach } from './tutorial.js';
import { SOUNDS, art, makeTitleArt, makeView } from './view.js';
import { preloadPuppets } from './puppets.js';
import { loadClips } from '../engine/recorder.js';
import { GIANT_FULL, GIANT_NAME } from './name.js';
import { dayOf, today } from './days.js';
import { editFromVariant, editVariant, encodeLevel, loadShelf, saveShelf } from './level.js';
import { drawEditor, editorStep, makeEditorPicture, newEditor } from './editor.js';
import { GAME_ID, drawTitleButtons, loadTitleStore, makerOn, setMaker, titleButtonAt, titleButtonTap, titleDrawings } from './title.js';
import { makePrize } from './prize.js';
/** The end card's big word for a win: his name. */
export const WIN_TITLE = `${GIANT_NAME.toUpperCase()} WINS!`;
/** How long the world holds still after each kind of hit, in seconds. */
const HIT_STOP = { slam: 0.08, charge: 0.12, pound: 0.12, domino: 0.06, punch: 0.05, crack: 0.045, knock: 0.04, collapse: 0.09, stomp: 0.04, bossHit: 0.07, clang: 0.05, bossDown: 0.3, pop: 0.06 };
/** The engine's actions as the sim's keys; a press shorter than a step still counts. */
export function toKeys(inp) {
    const k = { ...NO_KEYS };
    for (const a of Object.keys(k))
        k[a] = inp.held.has(a) || inp.pressed.has(a);
    return k;
}
/** Where the host's checkpoint retry starts, carried in the play's variant ("…|resume=castle"). */
export function resumeFromVariant(v) {
    const m = /(?:^|\|)resume=(colossus|castle|dragon)(?:\||$)/.exec(v || '');
    return m?.[1] ?? 'colossus';
}
/** One `key=value` out of the play's variant. */
export function fromVariant(v, key) {
    return new RegExp(`(?:^|\\|)${key}=([a-z]+)(?:\\||$)`).exec(v || '')?.[1];
}
/** The play's variant: the giants, the help, where a retry starts, the challenge run, and the upgrade a retry keeps. */
export function variantFor(j, assist) {
    return `${variantOf(j)}|assist=${assist}|resume=${j.resume ?? 'colossus'}|run=${runOf(j.run)}${upgradeOf(j.upgrade) ? `|up=${j.upgrade}` : ''}`;
}
export function judgeRun(run, first, g, fresh) {
    if (run === 'normal')
        return null;
    if (g.phase !== 'won')
        return { run, done: false, why: '' };
    if (!fresh || !first)
        return { run, done: false, why: 'A challenge counts for a whole game, from the town.' };
    if (run === 'unseen' && first.alarms > 0)
        return { run, done: false, why: 'The alarm bell rang: sneak past it invisible next time.' };
    if (run === 'speed' && first.endT + g.endT > SPEED_PAR)
        return { run, done: false, why: `Too slow this time: under ${clockText(SPEED_PAR)} wins it.` };
    return { run, done: true, why: '' };
}
/** The card stays at least this long (so a punch still held from the fight does not buy by accident), and at most this. */
export const SHOP_MIN = 1.2, SHOP_MAX = 30;
export function openShop(gems) {
    const i = UPGRADES.findIndex((u) => u.cost <= gems);
    return { t: 0, pick: i < 0 ? UPGRADES.length : i, gems, bought: null, said: '', armed: -1 };
}
/** The shop's boxes on the card (four upgrades and "Go on"), drawn and tapped from the same numbers. */
export const SHOP_BOX = { w: 210, h: 176, gap: 16, y: 222 };
export function shopBoxX(i) {
    const n = UPGRADES.length + 1, { w, gap } = SHOP_BOX;
    return (VIEW_W - (n * w + (n - 1) * gap)) / 2 + i * (w + gap);
}
/** Which box a tap is on, or -1: each box's hit area is wider and taller than the box, for fingers (no gaps between). */
export function shopBoxAt(x, y) {
    const { w, h, gap, y: top } = SHOP_BOX;
    if (y < top - 40 || y > top + h + 34)
        return -1;
    for (let i = 0; i <= UPGRADES.length; i++) {
        const bx = shopBoxX(i);
        if (x >= bx - gap / 2 && x < bx + w + gap / 2)
            return i;
    }
    return -1;
}
/**
 * One step of the shop from the keys pressed and the taps: ← → move, Punch/Grab/Jump take the lit one (the last box
 * is "Go on"); a tap lights a box and a second tap on it takes it. Returns true when he is done and the castle should
 * start. The taps are the play's recorded input, so a replay buys the same.
 */
export function shopStep(sh, pressed, taps = []) {
    sh.t += STEP;
    if (sh.t < SHOP_MIN)
        return false;
    const n = UPGRADES.length + 1;
    if (pressed.has('left')) {
        sh.pick = (sh.pick + n - 1) % n;
        sh.said = '';
        sh.armed = -1;
    }
    if (pressed.has('right')) {
        sh.pick = (sh.pick + 1) % n;
        sh.said = '';
        sh.armed = -1;
    }
    let take = pressed.has('punch') || pressed.has('grab') || pressed.has('jump');
    for (const tp of taps) {
        const i = shopBoxAt(tp.x, tp.y);
        if (i < 0)
            continue;
        if (sh.armed === i && sh.pick === i) {
            take = true;
            break;
        }
        sh.pick = i;
        sh.armed = i;
        sh.said = '';
    }
    if (sh.t >= SHOP_MAX) {
        const u = UPGRADES[sh.pick];
        sh.bought = u && u.cost <= sh.gems ? u.id : null;
        return true;
    }
    if (!take)
        return false;
    const u = UPGRADES[sh.pick];
    if (!u)
        return true;
    if (u.cost > sh.gems) {
        sh.said = `${u.name} needs ${u.cost} gems: you ate ${sh.gems}.`;
        return false;
    }
    sh.bought = u.id;
    return true;
}
/** The whole game's end: both stages' stars when won, and where a retry will start when lost. */
export function runStatus(stage, g, first, fresh, newSkins = [], ch = null) {
    const unlocked = newSkins.length ? [`NEW GIANT: ${newSkins.map((s) => s.name).join(' and ')}! Press S (or Giant) in the next game.`] : [];
    const name = ch ? RUNS.find((r) => r.id === ch.run)?.name : '';
    if (ch && g.phase === 'won')
        unlocked.unshift(ch.done ? `CHALLENGE DONE: ${name}!${ch.isNew ? ' A new badge in your gem jar!' : ''}` : `Challenge (${name}) not done. ${ch.why}`);
    if (g.phase === 'town' || g.phase === 'boss')
        return { phase: 'play', time: (first?.endT ?? 0) + g.t };
    // stage 1 lost: as the town always ended (a retry at the Colossus if it was reached)
    if (stage === 1 && g.phase === 'lost')
        return statusOf(g, newSkins);
    // stage 1 won: the game goes on, through the stage card into the castle
    if (stage === 1)
        return { phase: 'play', time: g.endT };
    if (g.phase === 'lost') {
        return {
            phase: 'lost', title: 'CRUMBLED!', checkpoint: true,
            lines: [`${GIANT_NAME} fell to bits. Rock giants always come back.`, g.reachedBoss ? 'You will start again at the dragon.' : 'You will start again at the castle gate (stage 2).', ...unlocked],
        };
    }
    const mark = (s) => '★'.repeat(s.count) + '☆'.repeat(3 - s.count);
    const town = first ? stars(first) : null, castle = stars(g);
    const time = (first?.endT ?? 0) + g.endT;
    return {
        phase: 'won', title: WIN_TITLE,
        // a game picked up at the castle has no whole time, so it cannot set a fastest win
        time: fresh && first ? time : undefined,
        lines: [
            `The Colossus and the dragon are beaten: the town and the castle are ${GIANT_NAME}'s!`,
            `${town ? `Town ${mark(town)}     ` : ''}Castle ${mark(castle)}     (★ smash ¾ · ★ under ${clockText(PAR_TIME)} · ★ few hits)`,
            `${fresh && first ? `Time ${clockText(time)}  ·  ` : ''}smashed ${(first?.smashed ?? 0) + g.smashed}  ·  best combo x${Math.max(1, first?.combo.best ?? 0, g.combo.best)}  ·  gems ${(first?.gemsEaten ?? 0) + g.gemsEaten}`,
            ...unlocked,
        ],
    };
}
export function statusOf(g, newSkins = []) {
    const unlocked = newSkins.length ? [`NEW GIANT: ${newSkins.map((s) => s.name).join(' and ')}! Press S (or Giant) in the next game.`] : [];
    if (g.phase === 'won') {
        return {
            phase: 'won', title: WIN_TITLE, time: g.endT,
            lines: [
                g.level === 'castle' ? `The dragon is beaten, and the castle is ${GIANT_NAME}'s!` : 'The Clockwork Colossus is a pile of scrap!',
                starLine(g),
                `Time ${clockText(g.endT)}  ·  smashed ${g.smashed} of ${g.houses}  ·  best combo x${Math.max(1, g.combo.best)}  ·  gems ${g.gemsEaten}`,
                ...unlocked,
            ],
        };
    }
    if (g.phase === 'lost') {
        return {
            phase: 'lost', title: 'CRUMBLED!', checkpoint: g.reachedBoss,
            lines: [`${GIANT_NAME} fell to bits. Rock giants always come back.`, g.reachedBoss ? `You will start again at the ${g.bossKind === 'dragon' ? 'dragon' : 'Colossus'}.` : 'Tip: go invisible (L) when the cannons are firing.', ...unlocked],
        };
    }
    return { phase: 'play', time: g.t };
}
/** A level he made himself: won, lost (a retry starts at its boss), or still going. Never a best time: it is not the game's own town. */
export function mineStatus(g, newSkins = []) {
    const unlocked = newSkins.length ? [`NEW GIANT: ${newSkins.map((s) => s.name).join(' and ')}! Press S (or Giant) in the next game.`] : [];
    if (g.phase === 'won') {
        return {
            phase: 'won', title: WIN_TITLE,
            lines: [`Your own town is smashed and the ${g.bossKind === 'dragon' ? 'dragon' : 'Colossus'} is beaten!`, starLine(g), `Time ${clockText(g.endT)}  ·  smashed ${g.smashed} of ${g.houses}  ·  gems ${g.gemsEaten}`, 'Next: the level maker again, to change it or play it.', ...unlocked],
        };
    }
    if (g.phase === 'lost') {
        return {
            phase: 'lost', title: 'CRUMBLED!', checkpoint: g.reachedBoss,
            lines: [`${GIANT_NAME} fell to bits. Rock giants always come back.`, g.reachedBoss ? `You will start again at the ${g.bossKind === 'dragon' ? 'dragon' : 'Colossus'}.` : 'Back to the level maker: make it a little easier, or try again!', ...unlocked],
        };
    }
    return { phase: 'play', time: g.t };
}
/** The three stars, filled or empty, and what each was for: smash most of the town, win fast, take little damage. */
export function starLine(g) {
    const s = stars(g);
    const mark = (on) => (on ? '★' : '☆');
    return `${mark(s.smash)} Smash ¾ of the town    ${mark(s.speed)} Win in ${clockText(PAR_TIME)}    ${mark(s.sneak)} Get through with few hits`;
}
/** For the playtest report: how far the giant got, and how the fight went. */
export function summaryOf(g) {
    return {
        reached: g.phase === 'won' ? 'won' : g.reachedBoss ? (g.bossKind === 'dragon' ? 'the dragon' : 'the Colossus') : gate(g).downT >= 0 ? 'past the gate' : 'the town',
        townCrossed: `${Math.round(Math.min(1, g.giant.x / GATE_X) * 100)}%`,
        smashed: g.smashed, gemsEaten: g.gemsEaten, strengthLeft: Math.round(g.giant.hp),
        colossusLeft: g.boss ? `${Math.round((g.boss.hp / g.boss.max) * 100)}%` : '-',
        dragonLeft: g.dragon ? `${Math.round((g.dragon.hp / g.dragon.max) * 100)}%` : '-', level: g.level,
        seconds: Math.round(g.t), help: g.assist,
        giant: g.skin, stars: stars(g).count, bestCombo: g.combo.best,
        alarms: g.alarms, run: g.run, upgrade: g.upgrade ?? '-',
    };
}
let titleArt = null;
/** When the title was last drawn (wall time), so the number keys pick a challenge only while it shows. */
let titleShownAt = -1;
let titleKeys = false;
/** The skin row's swatches as last drawn on the title, for a tap. */
let skinBoxes = [];
/** The number keys on the title pick the challenge run (they are not game actions, so the host lets them by). */
function listenOnTitle() {
    if (titleKeys || typeof window === 'undefined')
        return;
    titleKeys = true;
    window.addEventListener('keydown', (e) => {
        if (performance.now() - titleShownAt > 300)
            return;
        // E: the level maker on (or off); Enter then opens it
        if (e.code === 'KeyE' && !e.repeat) {
            setMaker(!makerOn);
            return;
        }
        const n = Number(e.key);
        if (!Number.isInteger(n) || n < 1 || n > RUNS.length)
            return;
        const j = loadJar();
        j.run = RUNS[n - 1].id;
        saveJar(j);
    });
}
/** The title's row of giants above the host's card, with the gem jar, and the challenge runs with their badges. */
function skinRow(ctx, clock) {
    const jar = loadJar();
    titleShownAt = typeof performance !== 'undefined' ? performance.now() : 0;
    listenOnTitle();
    ctx.save();
    // across the top, above the host's card: the card's own lines fill the middle and the bottom
    ctx.fillStyle = 'rgba(10,6,14,.6)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 300, 6, 600, 134, 16);
    ctx.fill();
    skinBoxes = drawSkinRow(ctx, jar, VIEW_W / 2, 72, clock);
    // the challenges below the host's card, above its footer
    ctx.fillStyle = 'rgba(10,6,14,.6)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 400, RUN_ROW.y - 24, 800, 48, 14);
    ctx.fill();
    drawRunRow(ctx, jar, RUN_ROW.cx, RUN_ROW.y, clock);
    ctx.restore();
}
/** Where the title's row of challenges sits, drawn and tapped from the same numbers. */
export const RUN_ROW = { cx: VIEW_W / 2 + 50, y: 616, w: 150, h: 36, gap: 8 };
const runX0 = (cx) => cx - (RUNS.length * RUN_ROW.w + (RUNS.length - 1) * RUN_ROW.gap) / 2;
/**
 * What a tap on the title lands on: a challenge (its button, made taller and wider than drawn for a finger) or a giant's
 * swatch. Null for anywhere else, which starts the play.
 */
export function titleHit(x, y, skins = []) {
    const { w, gap } = RUN_ROW, x0 = runX0(RUN_ROW.cx);
    if (Math.abs(y - RUN_ROW.y) <= 30) {
        for (let i = 0; i < RUNS.length; i++) {
            const bx = x0 + i * (w + gap);
            if (x >= bx - gap / 2 && x < bx + w + gap / 2)
                return { run: RUNS[i].id };
        }
    }
    for (const b of skins)
        if (Math.hypot(x - b.x, y - b.y) <= b.r + 6)
            return { skin: b.id };
    return null;
}
/**
 * The host's title tap: a challenge or an open giant is picked and kept in the gem jar; a locked giant's swatch takes
 * the tap too (so a near miss does not start the game), and anywhere else starts it.
 */
export function onTitleTap(x, y) {
    // Rumble's own buttons at the right: the microphone, the camera, the level maker
    const btn = titleButtonAt(x, y);
    if (btn)
        return titleButtonTap(btn);
    const hit = titleHit(x, y, skinBoxes);
    if (!hit)
        return false;
    const j = loadJar();
    if ('run' in hit) {
        j.run = hit.run;
        saveJar(j);
    }
    else {
        const s = SKINS.find((k) => k.id === hit.skin);
        if (s && unlocked(s, j))
            choose(j, s.id);
    }
    return true;
}
/** The challenge runs: press 1–4 or tap one on the title. A won challenge shows its badge. */
export function drawRunRow(ctx, jar, cx, y, clock) {
    const chosen = runOf(jar.run), { w, h, gap } = RUN_ROW, x0 = runX0(cx);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    RUNS.forEach((r, i) => {
        const x = x0 + i * (w + gap), on = r.id === chosen, badge = (jar.badges ?? []).includes(r.id);
        ctx.fillStyle = on ? 'rgba(255,208,74,.95)' : 'rgba(255,255,255,.12)';
        ctx.beginPath();
        ctx.roundRect(x, y - h / 2, w, h, 12);
        ctx.fill();
        if (on) {
            ctx.strokeStyle = `rgba(255,240,180,${0.6 + 0.4 * Math.sin(clock * 5)})`;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.fillStyle = on ? '#2a1a10' : '#ffffff';
        ctx.fillText(`${i + 1}  ${r.name}${badge ? '  🏅' : ''}`, x + w / 2, y + 1);
    });
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.textAlign = 'right';
    ctx.fillText(`Challenge (1–${RUNS.length}):`, x0 - 12, y + 1);
    ctx.restore();
}
/** The stage card between the town and the castle, with the gem shop. */
function drawStageCard(ctx, first, sh, touch, clock) {
    const k = Math.min(1, sh.t / 0.4), s = stars(first);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(10,6,14,.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillStyle = '#ffd04a';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#2a1a10';
    ctx.strokeText('STAGE 1 DONE!', VIEW_W / 2, 90);
    ctx.fillText('STAGE 1 DONE!', VIEW_W / 2, 90);
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillStyle = '#ffe08a';
    ctx.fillText('★'.repeat(s.count) + '☆'.repeat(3 - s.count), VIEW_W / 2, 142);
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`The Clockwork Colossus is a pile of scrap! You ate ${sh.gems} gem${sh.gems === 1 ? '' : 's'}: buy ONE upgrade for the castle.`, VIEW_W / 2, 186);
    // the shop: four upgrades and "Go on"
    const n = UPGRADES.length + 1, { w, h, y } = SHOP_BOX;
    for (let i = 0; i < n; i++) {
        const u = UPGRADES[i], x = shopBoxX(i), lit = i === sh.pick, can = !u || u.cost <= sh.gems;
        const lift = lit ? -6 + Math.sin(clock * 6) * 2 : 0;
        ctx.globalAlpha = k * (can ? 1 : 0.45);
        ctx.fillStyle = lit ? '#ffd04a' : 'rgba(255,255,255,.1)';
        ctx.beginPath();
        ctx.roundRect(x, y + lift, w, h, 16);
        ctx.fill();
        ctx.lineWidth = lit ? 5 : 2;
        ctx.strokeStyle = lit ? '#fff3c0' : 'rgba(255,255,255,.3)';
        ctx.stroke();
        drawUpgradeIcon(ctx, u?.id ?? null, x + w / 2, y + lift + 44, lit ? '#2a1a10' : '#ffe08a', clock);
        ctx.fillStyle = lit ? '#2a1a10' : '#ffffff';
        ctx.font = '900 20px system-ui, sans-serif';
        ctx.fillText(u ? u.name : 'Go on', x + w / 2, y + lift + 92);
        ctx.font = '600 13px system-ui, sans-serif';
        wrap(ctx, u ? u.say : 'Keep your gems and go', x + w / 2, y + lift + 116, w - 24);
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.fillStyle = lit ? '#2a1a10' : '#8ff7ff';
        if (u)
            ctx.fillText(`💎 ${u.cost} gems`, x + w / 2, y + lift + h - 16);
        // lit by a tap: a second tap takes it
        if (lit && sh.armed === i && sh.t >= SHOP_MIN) {
            ctx.globalAlpha = k * (0.75 + 0.25 * Math.sin(clock * 8));
            ctx.fillStyle = '#ff9a3a';
            ctx.beginPath();
            ctx.roundRect(x + 18, y + lift + h - 6, w - 36, 30, 12);
            ctx.fill();
            ctx.font = '900 16px system-ui, sans-serif';
            ctx.fillStyle = '#2a1a10';
            ctx.fillText(can ? (u ? 'TAP AGAIN TO BUY' : 'TAP AGAIN TO GO') : 'NOT ENOUGH GEMS', x + w / 2, y + lift + h + 9);
        }
    }
    ctx.globalAlpha = k;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillStyle = sh.said ? '#ff9a7a' : '#ffffff';
    ctx.fillText(sh.said || (sh.t < SHOP_MIN ? ' ' : touch ? 'Tap one, then tap it again to take it' : '← → choose  ·  J (Punch) to take it  ·  or tap one twice'), VIEW_W / 2, 446);
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillStyle = '#ff9a3a';
    const pulse = 1 + Math.sin(clock * 6) * 0.03;
    ctx.save();
    ctx.translate(VIEW_W / 2, 506);
    ctx.scale(pulse, pulse);
    ctx.strokeText('STAGE 2: THE CASTLE', 0, 0);
    ctx.fillText('STAGE 2: THE CASTLE', 0, 0);
    ctx.restore();
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Smash the castle on the hill, then pull the dragon out of the sky!', VIEW_W / 2, 560);
    ctx.restore();
}
function wrap(ctx, text, x, y, w) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const wd of words) {
        const t = line ? `${line} ${wd}` : wd;
        if (ctx.measureText(t).width > w && line) {
            ctx.fillText(line, x, yy);
            line = wd;
            yy += 16;
        }
        else
            line = t;
    }
    if (line)
        ctx.fillText(line, x, yy);
}
/** A small picture for each upgrade, drawn in code. */
function drawUpgradeIcon(ctx, id, x, y, col, clock) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    if (id === 'stomp') {
        // a foot coming down on rings of dust
        ctx.beginPath();
        ctx.roundRect(-16, -26 + Math.abs(Math.sin(clock * 4)) * 6, 32, 26, 8);
        ctx.fill();
        for (const r of [22, 34]) {
            ctx.beginPath();
            ctx.ellipse(0, 14, r, r * 0.25, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    else if (id === 'sneak') {
        // an eye, half shut, fading
        ctx.globalAlpha *= 0.55 + 0.45 * Math.sin(clock * 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, 28, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-30, 14);
        ctx.lineTo(30, -14);
        ctx.stroke();
    }
    else if (id === 'throw') {
        // a rock on an arc
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(-30, 18);
        ctx.quadraticCurveTo(0, -36, 26, 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(24, 0, 10, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (id === 'strength') {
        // a rock heart
        ctx.beginPath();
        ctx.moveTo(0, 22);
        ctx.bezierCurveTo(-34, 0, -22, -28, 0, -10);
        ctx.bezierCurveTo(22, -28, 34, 0, 0, 22);
        ctx.fill();
    }
    else {
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(20, 0);
        ctx.moveTo(8, -12);
        ctx.lineTo(20, 0);
        ctx.lineTo(8, 12);
        ctx.stroke();
    }
    ctx.restore();
}
const ID = 'rock-giant';
/** Rock Giant: the town and the Colossus, then the castle and the dragon. */
export function makeRockGiant() {
    const id = ID;
    return {
        meta: {
            id,
            title: 'Rock Giant',
            tagline: `${GIANT_FULL}: smash the town, then the castle!`,
            designedBy: 'Designed by an eight-year-old game maker',
            width: 1280,
            height: 720,
            shell: 'host',
            best: 'time',
            // taps reach the play for the shop card between the stages (and are ignored everywhere else)
            taps: true,
            actions: [
                MOVE_LEFT, MOVE_RIGHT,
                { ...JUMP },
                { id: 'hide', label: 'Hide', keys: ['KeyL', 'KeyC', 'ShiftLeft', 'ShiftRight'], buttons: [3], pad: 'right' },
                { id: 'punch', label: 'Punch', keys: ['KeyJ', 'KeyZ'], buttons: [2, 7], pad: 'right' },
                { id: 'grab', label: 'Grab', keys: ['KeyK', 'KeyX'], buttons: [1, 6], pad: 'right' },
                { id: 'skin', label: 'Giant', keys: ['KeyS'], buttons: [8], pad: 'left' },
            ],
            howTo: [
                '← →  walk      ↑ or Space  jump (land to STOMP)',
                'J  punch      K  grab and throw      L  go invisible',
                'Blue gems give you strength.   Dragon swooping low? GRAB it (K)!',
            ],
            howToTouch: [
                '◀ ▶  walk      Jump  (land to STOMP)',
                'Punch      Grab  (and throw)      Hide  to go invisible',
                'Blue gems give you strength.   Dragon swooping low? GRAB it!',
            ],
        },
        // the painted giant and the plates, fetched before the title so nothing pops in (the loading card waits for them)
        preload: () => { preloadPuppets(); art(); },
        sounds: SOUNDS,
        voice: { ids: VOICE_IDS, text: lineText, base: '/games/rock-giant/voice/' },
        // the giants this browser has unlocked, and the one chosen: asked by the host as each play starts
        // (and the help earned by losses in a row, engine/assist.ts: it softens hits, so a replay needs it too)
        // (and where a checkpoint retry starts: the Colossus, the castle gate or the dragon)
        // (and today's surprise, days.ts; and, with the level maker on, his three levels, level.ts)
        variant: () => `${variantFor(loadJar(), assistLevel(id))}|day=${today().id}${makerOn ? editVariant(loadShelf()) : ''}`,
        create(svc, { seed, checkpoint, variant }) {
            const run = runOf(fromVariant(variant, 'run'));
            const opts = { ...parseVariant(variant), assist: assistFromVariant(variant), run, day: dayOf(variant)?.id ?? null };
            // the level maker (editor.ts): it opens first, unless this is a retry at the boss of his own level
            const edit = editFromVariant(variant);
            let mode = edit ? (checkpoint ? 'mine' : 'edit') : 'game';
            let ed = mode === 'edit' && edit ? newEditor(edit.slot, edit.levels) : null;
            let mine = mode === 'mine' && edit ? edit.levels[edit.slot] : null;
            const keeps = !svc.headless && !svc.replay;
            // a retry starts where the last game was lost; a new game starts in the town
            const resume = checkpoint ? resumeFromVariant(variant) : null;
            let stage = resume === 'castle' || resume === 'dragon' ? 2 : 1;
            const fresh = !resume;
            // a retry in the castle keeps the upgrade bought on the card
            let g = mine ? newGame(seed, true, { ...opts, run: 'normal', custom: mine })
                : stage === 2
                    ? newGame(seed + 1, resume === 'dragon', { ...opts, level: 'castle', upgrade: fromVariant(variant, 'up') })
                    : newGame(seed, resume === 'colossus' && mode === 'game', { ...opts, level: 'town' });
            if (mode !== 'game')
                stage = 1;
            let first = null, shop = null, challenge = null;
            const view = makeView(svc.headless ? null : svc.audio, svc.headless ? null : svc.voice);
            // the jar and the coach live in this browser; neither touches the rules
            const jar = svc.headless || svc.replay ? null : loadJar();
            let skinNow = g.skin;
            let coach = svc.headless || svc.replay || checkpoint || mode !== 'game' ? null : new Coach();
            // the children's drawings and voices (title.ts), and the level maker's picture of the street
            const picView = makeView(null);
            const picture = makeEditorPicture(opts);
            let clipsAsked = false;
            if (!svc.headless) {
                loadTitleStore();
                view.setDrawings(titleDrawings());
                picView.setDrawings(titleDrawings());
            }
            const askClips = () => {
                const c = svc.audio.ctx;
                if (clipsAsked || svc.headless || !c)
                    return;
                clipsAsked = true;
                void loadClips(c, GAME_ID).then((m) => view.setClips(m)).catch(() => { });
            };
            askClips();
            let prize = null;
            let saved = 0;
            if (coach?.on)
                view.setKeyStrip(false);
            const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
            let freeze = 0, counted = false, newSkins = [];
            const pending = new Set();
            // taps only matter on the shop card (everywhere else Rock Giant is played with keys and buttons)
            const pendingTaps = [];
            // the dev server only: the game for the browser console, to set up a moment and look at it
            if (import.meta.env?.DEV && typeof window !== 'undefined' && !svc.replay)
                window.__rock = { get g() { return g; }, view, get stage() { return stage; }, get shop() { return shop; }, get ed() { return ed; }, get mode() { return mode; } };
            return {
                step(inp) {
                    // the level maker: its taps and keys are the play's input; it ends in a play of his level, or Rumble's town
                    if (ed) {
                        const out = editorStep(ed, inp);
                        if (keeps && ed.version !== saved) {
                            saved = ed.version;
                            saveShelf({ slot: ed.slot, codes: ed.levels.map(encodeLevel) });
                        }
                        if (!out)
                            return;
                        if ('play' in out) {
                            mode = 'mine';
                            mine = out.play;
                            g = newGame(seed, false, { ...opts, run: 'normal', custom: mine });
                            if (keeps)
                                saveShelf({ slot: ed.slot, codes: ed.levels.map((l, i) => (i === ed.slot ? encodeLevel(out.play) : encodeLevel(l))) });
                        }
                        else {
                            mode = 'game';
                            g = newGame(seed, false, { ...opts, level: 'town' });
                            if (keeps) {
                                setMaker(false);
                                coach = new Coach();
                                if (coach.on)
                                    view.setKeyStrip(false);
                            }
                        }
                        skinNow = g.skin;
                        ed = null;
                        pending.clear();
                        return;
                    }
                    // presses during a hit-stop are kept for the first step after it, so no tap is lost
                    for (const a of inp.pressed)
                        pending.add(a);
                    if (shop)
                        pendingTaps.push(...inp.taps);
                    if (freeze > 0) {
                        freeze -= STEP;
                        return;
                    }
                    // the card between the town and the castle, with the gem shop; then the same giant walks on
                    if (shop) {
                        const before = shop.pick;
                        const done = shopStep(shop, pending, pendingTaps);
                        if (shop.pick !== before)
                            view.onEvent({ type: 'shopMove', x: 0, y: 0 }, g);
                        pending.clear();
                        pendingTaps.length = 0;
                        if (done) {
                            stage = 2;
                            g = newGame(seed + 1, false, { ...opts, skin: first.skin, level: 'castle', upgrade: shop.bought ?? undefined });
                            if (jar) {
                                jar.upgrade = shop.bought ?? undefined;
                                saveJar(jar);
                            }
                            view.onEvent({ type: shop.bought ? 'bought' : 'shopGo', x: g.giant.x, y: g.giant.y }, g);
                            if (shop.bought)
                                view.say(UPGRADES.find((u) => u.id === shop.bought).name.toUpperCase() + '!', '#8ff7ff');
                            skinNow = g.skin;
                            shop = null;
                            // the moves have been learned in the town: no coach in the castle
                            coach = null;
                            view.setKeyStrip(false);
                        }
                        return;
                    }
                    const keys = toKeys({ ...inp, pressed: new Set(pending) });
                    pending.clear();
                    step(g, keys);
                    for (const e of g.events)
                        freeze = Math.max(freeze, HIT_STOP[e.type] ?? 0);
                    // the skin key is a rule (each giant has a power): remember the choice for next time
                    if (g.skin !== skinNow) {
                        skinNow = g.skin;
                        if (jar)
                            choose(jar, g.skin);
                    }
                    if (!svc.headless)
                        for (const e of g.events)
                            view.onEvent(e, g);
                    if (coach) {
                        const done = coach.step(g, g.events, STEP);
                        if (done)
                            view.say(done === 'hide' ? 'SNEAKY!' : 'NICE!', '#8ff7ff');
                    }
                    // the Colossus is down: the card and its shop, then the castle
                    if (mode === 'game' && stage === 1 && g.phase === 'won' && !first) {
                        first = g;
                        shop = openShop(g.gemsEaten);
                        g.banner = null; // (the shop card is up: nothing behind it to read)
                        view.setTimeBase(g.endT);
                        coach?.finish();
                        return;
                    }
                    if (!counted && (g.phase === 'won' || g.phase === 'lost')) {
                        counted = true;
                        const won = g.phase === 'won';
                        if (!svc.headless && !svc.replay)
                            noteEnd(id, won);
                        const starCount = (first ? stars(first).count : 0) + stars(g).count;
                        const judged = stage === 2 ? judgeRun(run, first, g, fresh) : null;
                        if (judged)
                            challenge = { ...judged, isNew: false };
                        if (jar) {
                            newSkins = addPlay(jar, (first?.gemsEaten ?? 0) + g.gemsEaten, won, starCount);
                            if (mode === 'game')
                                jar.resume = stage === 1 ? 'colossus' : g.reachedBoss ? 'dragon' : 'castle';
                            if (challenge?.done)
                                challenge.isNew = addBadge(jar, run);
                            saveJar(jar);
                        }
                        // a whole game won, or his own level: a certificate to print
                        if (won && (mode === 'mine' || stage === 2)) {
                            prize = mode === 'mine'
                                ? { kind: 'mine', skin: g.skin, stars: [stars(g).count], labels: ['His level'], smashed: g.smashed, gems: g.gemsEaten, badges: jar?.badges ?? [], day: g.day, boss: g.bossKind }
                                : {
                                    kind: 'game', skin: g.skin, stars: first ? [stars(first).count, stars(g).count] : [stars(g).count], labels: first ? ['Town', 'Castle'] : ['Castle'],
                                    time: fresh && first ? first.endT + g.endT : undefined, smashed: (first?.smashed ?? 0) + g.smashed, gems: (first?.gemsEaten ?? 0) + g.gemsEaten,
                                    badges: jar?.badges ?? [], run: challenge?.done ? run : undefined, day: g.day,
                                };
                        }
                    }
                },
                draw(ctx, clock) {
                    askClips();
                    if (ed) {
                        drawEditor(ctx, ed, picture(ed), picView, clock, touch);
                        return;
                    }
                    view.draw(ctx, g, clock);
                    if (shop && first)
                        drawStageCard(ctx, first, shop, touch, clock);
                    else
                        coach?.draw(ctx, g.giant.x - g.cam, g.giant.y - 210, touch);
                },
                status: () => (ed ? { phase: 'play' } : mode === 'mine' ? mineStatus(g, newSkins) : runStatus(stage, g, first, fresh, newSkins, challenge)),
                summary: () => (ed ? { mode: 'level maker', slot: ed.slot + 1, things: ed.levels[ed.slot].items.length }
                    : { ...summaryOf(g), stage, mode: mode === 'mine' ? 'his own level' : 'the game', ...(mine ? { levelCode: encodeLevel(mine) } : {}), ...(first ? { townStars: stars(first).count, townAlarms: first.alarms } : {}) }),
                certificate: () => (prize ? makePrize(prize) : null),
                peek: () => g,
                dispose() { svc.audio.music.stop(); },
            };
        },
        drawTitle(ctx, clock) {
            titleArt ??= makeTitleArt(skinRow);
            titleArt(ctx, clock);
            drawTitleButtons(ctx, clock);
        },
        titleTap: onTitleTap,
    };
}
const cartridge = makeRockGiant();
export default cartridge;
