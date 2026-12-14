/**
 * Drake's World: the game inside the sandboxed frame. Joins the simulation (fixed 30 Hz steps) to the screen,
 * the mouse, the keys and touch. Talks to the hosting page only by postMessage: results, saves, "next mission".
 */
import { missionFromConfig } from '../config.js';
import { BUILDINGS, UNITS } from '../sim/defs.js';
import { headline, playRecord } from '../sim/playtest.js';
import { Replayer, issue } from '../sim/record.js';
import { loadGame, saveGame, savedGroups } from '../sim/save.js';
import { objectiveText } from '../sim/script.js';
import { step } from '../sim/step.js';
import { STEP_DT, TILE } from '../sim/types.js';
import { DEEP, FOREST, ROCK, SAND } from '../sim/map.js';
import { createWorld } from '../sim/world.js';
import * as audio from './audio.js';
import { musicOn, setMood, setMusicOn } from './music.js';
import { commandsFor, objectivesHtml, renderObjectives, renderSelection, renderTop, resetHud } from './hud.js';
import { Renderer } from './render.js';
import { makeIcons } from './ships.js';
import { ackIds, lineId } from './voices.js';
import { readPadRaw } from '../../engine/input.js';
import { BTN, PadState } from './pad.js';
const boot = window.__DRAKE__;
const ART = boot.art || {};
const CFG = boot.config || {};
const MISSION = missionFromConfig(CFG);
const DIFF = CFG.difficulty === 'easy' || CFG.difficulty === 'hard' ? CFG.difficulty : 'normal';
const SAVEABLE = !MISSION.custom_js;
// a model-written stage runs its own script on the world, outside the order log: it cannot be replayed
const RECORDABLE = !MISSION.custom_js;
const $ = (id) => document.getElementById(id);
// every message names its mission: the host ignores any that do not (so the in-game Campaign buttons need it too)
const post = (msg) => { try {
    window.parent.postMessage({ drake: true, mission: MISSION.id, ...msg }, '*');
}
catch { /* sandbox */ } };
const REPLAY = boot.replay && boot.replay.whole && boot.replay.mission === MISSION.id ? boot.replay : null;
let sim = (!REPLAY && boot.save && loadGame(boot.save, MISSION.id)) || createWorld(MISSION, DIFF);
const resumed = Boolean(!REPLAY && boot.save && sim.s.tick > 0);
// a game resumed from a save made before orders were logged has no log of its start, so it cannot be replayed
let whole = !resumed || Array.isArray(boot.save?.log);
// while a replay plays, the log feeds the world and the player's own orders are refused
let rp = REPLAY ? new Replayer(sim, REPLAY.log) : null;
let watched = REPLAY;
const canvas = $('world');
const mini = $('minimap');
const renderer = new Renderer(sim, canvas, mini, ART);
// drawn icons for every ship and troop with no painted plate of its own (view/ships.ts unitArtKey)
Object.assign(ART, makeIcons());
const ZOOM_MIN = 0.45, ZOOM_MAX = 2.5;
/** The zoom a mission opens at: about 20 tiles of chart top to bottom, so ships read as ships on a big screen. */
const fitZoom = (stageH) => Math.max(1, Math.min(1.75, stageH / 640));
/** Set once the player zooms by hand; until then the zoom follows the window (full screen, a resized pane). */
let userZoomed = false;
const view = {
    cam: { x: 0, y: 0, w: 800, h: 500 },
    zoom: 1,
    sel: new Set(),
    mode: null,
    mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, dragging: false, dx: 0, dy: 0, inside: false },
    alerts: [],
    hoverId: 0,
};
let menu = '';
let speed = 1;
let paused = true; // until the briefing is closed
let banner = 'briefing';
const groups = resumed ? savedGroups(boot.save, sim) : new Map();
let lastGroupTap = { n: -1, t: 0 };
let lastClick = { id: 0, t: 0 };
let lastAutosave = 0;
let lastAlert = null;
let speechTimer = 0;
/** The music plays the march until 30 s after the last attack on you. */
let battleUntil = 0;
const speechQueue = [];
// ---- helpers ---------------------------------------------------------------------------------------------------
/** Every order goes through here, so it is logged for the replay. During a replay the player's orders are refused. */
function order(c) {
    if (rp) {
        toast('Watching a replay: press T, or Take the helm, to play on from here.');
        return undefined;
    }
    return issue(sim, c);
}
const ids = (xs) => xs.map((x) => x.id);
function selUnits() { return sim.s.units.filter((u) => view.sel.has(u.id)); }
function selBuildings() { return sim.s.buildings.filter((b) => view.sel.has(b.id)); }
function mineSel() { return selUnits().filter((u) => u.team === 'player'); }
function clearSel() { view.sel.clear(); menu = ''; view.mode = null; }
function centreOn(x, y) {
    view.cam.x = x - view.cam.w / 2;
    view.cam.y = y - view.cam.h / 2;
    clampCam();
}
function clampCam() {
    const m = sim.map;
    view.cam.x = Math.max(0, Math.min(Math.max(0, m.pw - view.cam.w), view.cam.x));
    view.cam.y = Math.max(0, Math.min(Math.max(0, m.ph - view.cam.h), view.cam.y));
}
function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.t);
    toast.t = window.setTimeout(() => el.classList.remove('show'), 2600);
}
/** The crew answers: a spoken line by class when one was recorded (view/voices.ts), else the coded bell or call. */
let lastAck = 0;
function ack(us, kind = 'select') {
    const u = us.find((x) => x.type === 'hero') || us[0];
    if (!u)
        return;
    const d = UNITS[u.type];
    const now = performance.now();
    if (now - lastAck > 900) {
        const cls = u.type === 'hero' ? 'hero' : d.worker ? 'worker' : d.move === 'land' ? 'troop' : d.move === 'large' ? 'large' : 'small';
        const choices = ackIds(cls, kind);
        if (audio.speak(choices[Math.floor(Math.random() * choices.length)], false) > 0) {
            lastAck = now;
            return;
        }
    }
    audio.play(d.worker ? 'ack_worker' : d.move === 'land' ? 'ack_troop' : d.move === 'large' ? 'ack_large' : 'ack_small');
}
/** Where a sound is for the listener: its place across the screen, how near the middle, the zoom. */
function placeOf(x, y) {
    const c = view.cam, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    const half = Math.max(c.w, c.h) / 2;
    const onScreen = x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h;
    return { pan: (x - cx) / (c.w / 2), near: Math.max(0, 1 - Math.hypot(x - cx, y - cy) / (half * 1.5)), zoom: view.zoom, edge: !onScreen };
}
/** Is a point near enough the view to be heard, and not hidden in the fog? */
function audible(x, y) {
    const c = view.cam;
    return x >= c.x - 200 && x <= c.x + c.w + 200 && y >= c.y - 200 && y <= c.y + c.h + 200 && sim.visible(x, y);
}
const SPEAKER_ART = { Drake: 'hero-drake', 'John Hawkins': 'hero-drake', Lookout: 'unit-caravel', 'Santa Cruz': 'hero-armada' };
function say(who, text) {
    speechQueue.push({ who, text });
    if (!speechTimer)
        nextSpeech();
}
function nextSpeech() {
    const el = $('speech');
    const s = speechQueue.shift();
    if (!s) {
        el.classList.remove('show');
        speechTimer = 0;
        return;
    }
    const k = SPEAKER_ART[s.who] || MISSION.plate || 'hero-drake';
    const img = $('speech-img');
    if (ART[k]) {
        img.src = ART[k];
        img.style.display = '';
    }
    else
        img.style.display = 'none';
    $('speech-who').textContent = s.who;
    $('speech-text').textContent = s.text;
    el.classList.add('show');
    // a recorded line holds the bubble for its own length; without one, the bubble's chime
    const spoken = audio.speak(lineId(s.who, s.text));
    if (!spoken)
        audio.play('select');
    speechTimer = window.setTimeout(() => { speechTimer = 0; nextSpeech(); }, Math.max(3500, s.text.length * 60, spoken * 1000 + 600));
}
// ---- simulation events -------------------------------------------------------------------------------------------
function handleEvents(evs) {
    for (const e of evs) {
        renderer.onEvent(e);
        switch (e.t) {
            case 'sfx': {
                if (e.x !== undefined && e.y !== undefined) {
                    if (!audible(e.x, e.y))
                        break;
                    audio.play(e.s, e.size, placeOf(e.x, e.y));
                }
                else
                    audio.play(e.s, e.size);
                break;
            }
            case 'fx': {
                // the screen's own sounds for what it draws: timber struck, a ball into the sea, a ship going down
                if (!audible(e.x, e.y))
                    break;
                if (e.fx === 'hit') {
                    if (e.k === 'hull')
                        audio.play('hit_wood', undefined, placeOf(e.x, e.y));
                    else if (e.k === 'water')
                        audio.play('splash', undefined, placeOf(e.x, e.y));
                }
                else if (e.fx === 'sink' && e.text && UNITS[e.text]?.move !== 'land') {
                    audio.play('mast', undefined, placeOf(e.x, e.y));
                    audio.play('groan', undefined, placeOf(e.x, e.y));
                }
                break;
            }
            case 'toast':
                toast(e.text);
                break;
            case 'say':
                say(e.who, e.text);
                break;
            case 'alert': {
                battleUntil = performance.now() / 1000 + 30;
                setMood('battle');
                view.alerts.push({ x: e.x, y: e.y, t: performance.now() / 1000 });
                lastAlert = { x: e.x, y: e.y, t: performance.now() / 1000 };
                const c = view.cam;
                if (e.x < c.x || e.x > c.x + c.w || e.y < c.y || e.y > c.y + c.h) {
                    audio.play('alarm');
                    toast('We are under attack! Backspace jumps there.');
                }
                break;
            }
            case 'camera':
                centreOn(e.x, e.y);
                break;
            case 'objectives':
                renderObjectives(sim);
                autosave('objective');
                break;
            case 'outcome':
                showOutcome(e.result, e.reason);
                break;
            case 'hook': break;
        }
    }
}
// ---- saves and the host page ---------------------------------------------------------------------------------
function autosave(why) {
    if (!SAVEABLE || !boot.campaign || sim.s.outcome || rp)
        return;
    post({ type: 'save', slot: 'auto', mission: MISSION.id, why, save: saveGame(sim, 'Autosave', groups) });
    lastAutosave = sim.s.time;
}
function manualSave() {
    if (!SAVEABLE) {
        toast('Stages with custom scripts cannot be saved.');
        return;
    }
    if (rp) {
        toast('Take the helm before saving.');
        return;
    }
    if (!boot.campaign) {
        toast('Saving works in the campaign.');
        return;
    }
    post({ type: 'save', slot: 'manual', mission: MISSION.id, save: saveGame(sim, 'Saved game', groups) });
    toast('Game saved.');
}
// ---- banners -----------------------------------------------------------------------------------------------------
function showBanner(kind, html) {
    banner = kind;
    paused = true;
    $('bn-eyebrow').innerHTML = html.eyebrow;
    $('bn-title').textContent = html.title;
    $('bn-body').innerHTML = html.body;
    const hero = $('bn-hero'), wide = $('bn-plate');
    const k = MISSION.plate || (MISSION.faction === 'golden_armada' ? 'hero-armada' : 'hero-drake');
    // the mission's own wide picture on the briefing and the end, the round medallion otherwise
    const pic = MISSION.picture && ART[MISSION.picture] && (kind === 'briefing' || kind === 'outcome') ? ART[MISSION.picture] : '';
    if (pic) {
        wide.src = pic;
        wide.style.display = 'block';
        hero.style.display = 'none';
    }
    else {
        wide.style.display = 'none';
        if (ART[k]) {
            hero.src = ART[k];
            hero.style.display = 'block';
        }
        else
            hero.style.display = 'none';
    }
    const row = $('bn-buttons');
    row.innerHTML = '';
    for (const b of html.buttons) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = b.primary ? 'go-btn' : 'tbtn big';
        el.textContent = b.label;
        el.onclick = () => { audio.unlock(); b.run(); };
        row.appendChild(el);
    }
    $('banner').classList.remove('hide');
    row.querySelector('.go-btn')?.focus();
}
function hideBanner() { banner = null; paused = false; $('banner').classList.add('hide'); }
function briefing() {
    const tips = (MISSION.tips || []).map((t) => '<li>' + t + '</li>').join('');
    showBanner('briefing', {
        eyebrow: [MISSION.year, MISSION.place].filter(Boolean).join(' · ') || 'Drake’s World',
        title: MISSION.title,
        body: MISSION.briefing.map((p) => '<p>' + p + '</p>').join('') +
            '<div class="tips"><b>Objectives</b><ul>' + objectivesHtml(sim) + '</ul>' + (tips ? '<b>How to</b><ul>' + tips + '</ul>' : '') +
            '<div class="diff">Difficulty: ' + DIFF + ' · press <b>?</b> in game for the keys</div></div>',
        buttons: [
            { label: resumed ? 'Resume' : 'Set Sail', primary: true, run: () => { hideBanner(); audio.play('order'); if (!resumed)
                    autosave('start'); } },
            ...(boot.campaign ? [{ label: 'Campaign', run: () => toMenu() }] : []),
        ],
    });
}
/** This game so far as a play record, or null when it cannot be replayed (a scripted stage). */
function currentRecord() {
    if (!RECORDABLE || rp)
        return null;
    return { ...playRecord(sim, CFG, whole), screen: screenNotes() };
}
// ---- what the screen saw (phase 5): kept for the play record, outside the rules ------------------------------------
const seen = { touch: false, mouse: false, groupsSet: 0, groupsUsed: 0, attackMove: 0, hotkeys: 0, buttons: 0, seaFellBack: false };
/** Frame gaps in whole milliseconds, counted: index 200 holds everything longer. */
const gaps = new Uint32Array(201);
function screenNotes() {
    const total = gaps.reduce((a, b) => a + b, 0);
    const at = (q) => { let n = 0; for (let i = 0; i < gaps.length; i++) {
        n += gaps[i];
        if (n >= total * q)
            return i;
    } return 200; };
    return {
        w: window.innerWidth, h: window.innerHeight, touch: seen.touch, mouse: seen.mouse,
        frameP50: total ? at(0.5) : 0, frameP95: total ? at(0.95) : 0,
        sea: renderer.liveSea ? 'living' : 'plain', seaFellBack: seen.seaFellBack,
        groupsSet: seen.groupsSet, groupsUsed: seen.groupsUsed, attackMove: seen.attackMove, hotkeys: seen.hotkeys, buttons: seen.buttons,
    };
}
/**
 * Three questions at a mission's end, for the people tuning it: fun and hard on a scale of five, and one line on what
 * annoyed. Each answer goes to the host at once and is kept with the play (every answer is optional).
 */
function askHtml() {
    const row = (q, label, lo, hi) => '<div class="q"><span>' + label + '</span><span class="lo">' + lo + '</span>' +
        [1, 2, 3, 4, 5].map((n) => '<button type="button" class="pick" data-q="' + q + '" data-v="' + n + '">' + n + '</button>').join('') + '<span class="hi">' + hi + '</span></div>';
    return '<div class="ask"><b>Three questions for the people making the game</b>' + row('fun', 'Fun', 'dull', 'great') + row('hard', 'Hard', 'easy', 'too hard') +
        '<input id="ask-note" type="text" maxlength="200" placeholder="One thing that annoyed you (optional)" /></div>';
}
function wireAsk(at) {
    const answers = {};
    const send = () => post({ type: 'answers', at, answers });
    for (const el of Array.from(document.querySelectorAll('.ask .pick'))) {
        el.onclick = () => {
            const q = el.dataset.q;
            answers[q] = Number(el.dataset.v);
            for (const o of Array.from(document.querySelectorAll('.ask .pick[data-q="' + q + '"]')))
                o.classList.toggle('on', o === el);
            send();
        };
    }
    const note = document.getElementById('ask-note');
    if (note) {
        let timer = 0;
        note.oninput = () => { clearTimeout(timer); timer = window.setTimeout(() => { answers.note = note.value.trim().slice(0, 200); send(); }, 500); };
        // keys typed here are words, not orders
        note.onkeydown = (e) => e.stopPropagation();
    }
}
/** Back to the campaign menu, handing the host the unfinished play (where people give up is worth knowing). */
function toMenu(mission) {
    const play = sim.s.tick > 30 * 30 && !sim.s.outcome ? currentRecord() : null;
    post({ type: 'menu', ...(mission ? { mission } : {}), ...(play ? { play } : {}) });
}
function numbersHtml(rec) {
    return '<div class="numbers"><b>Your play</b>' + headline(rec).map((h) => '<span>' + h.label + ' <b>' + h.value + '</b></span>').join('') + '</div>';
}
function showOutcome(result, reason) {
    if (rp) {
        replayOver(result === 'win' ? 'Victory' : 'Defeat: ' + reason);
        return;
    }
    const st = sim.s.stats, ts = sim.team('player');
    const score = '<div class="score"><span>Time <b>' + Math.floor(sim.s.time / 60) + ':' + String(Math.floor(sim.s.time % 60)).padStart(2, '0') + '</b></span>' +
        '<span>Sunk <b>' + st.shipsSunk + '</b></span><span>Lost <b>' + st.shipsLost + '</b></span>' +
        '<span>Razed <b>' + st.buildingsRazed + '</b></span><span>Timber <b>' + ts.totalTimber + '</b></span><span>Bullion <b>' + ts.totalBullion + '</b></span></div>';
    const bonus = sim.s.objectives.filter((o) => o.spec.bonus).map((o) => '<li>' + (o.state === 'done' ? '✓ ' : '✗ ') + objectiveText(sim, o).label + '</li>').join('');
    const rec = currentRecord();
    post({ type: 'result', mission: MISSION.id, result, reason, difficulty: DIFF, time: Math.round(sim.s.time), stats: st, ...(rec ? { play: rec } : {}) });
    const numbers = rec ? numbersHtml(rec) : '';
    const watch = rec && rec.whole ? [{ label: 'Watch the replay', run: () => startReplay(rec) }] : [];
    // a skirmish ends with the offer of a new chart (the host deals it; the frame has no say in the seed)
    const skirmish = MISSION.id === 'skirmish' && boot.campaign;
    const newChart = { label: 'New chart', primary: true, run: () => post({ type: 'skirmish', mission: 'skirmish', size: CFG.skirmish?.size }) };
    if (result === 'win') {
        showBanner('outcome', {
            eyebrow: 'Victory',
            title: MISSION.title,
            body: (MISSION.debrief || ['Objectives complete.']).map((p) => '<p>' + p + '</p>').join('') + score + (bonus ? '<ul class="bonus">' + bonus + '</ul>' : '') + numbers + (rec ? askHtml() : ''),
            buttons: skirmish
                ? [newChart, { label: 'Same chart again', run: restart }, ...watch, { label: 'Menu', run: () => post({ type: 'menu', mission: 'skirmish' }) }]
                : [
                    ...(boot.campaign && boot.next ? [{ label: 'Next mission', primary: true, run: () => post({ type: 'next', mission: boot.next }) }] : []),
                    ...(boot.campaign ? [{ label: 'Campaign', primary: !boot.next, run: () => post({ type: 'menu' }) }] : []),
                    { label: 'Play again', primary: !boot.campaign, run: restart },
                    ...watch,
                ],
        });
    }
    else {
        showBanner('outcome', {
            eyebrow: 'Defeat',
            title: reason,
            body: '<p>' + (MISSION.par ? 'Take heart: even Drake lost ships. Try another approach.' : 'Try again.') + '</p>' + score + numbers + (rec ? askHtml() : ''),
            buttons: skirmish
                ? [{ label: 'Same chart again', primary: true, run: restart }, { ...newChart, primary: false }, ...watch, { label: 'Menu', run: () => post({ type: 'menu', mission: 'skirmish' }) }]
                : [
                    { label: 'Try again', primary: true, run: restart },
                    ...watch,
                    ...(boot.campaign ? [{ label: 'Campaign', run: () => post({ type: 'menu' }) }] : []),
                ],
        });
    }
    if (rec)
        wireAsk(rec.at);
}
function pauseMenu() {
    showBanner('menu', {
        eyebrow: 'Paused',
        title: MISSION.title,
        body: '<div class="tips"><b>Objectives</b><ul>' + objectivesHtml(sim) + '</ul></div>' + volumeHtml(),
        buttons: [
            { label: 'Resume', primary: true, run: hideBanner },
            ...(SAVEABLE && boot.campaign ? [{ label: 'Save', run: () => { manualSave(); hideBanner(); } }] : []),
            { label: 'Restart', run: restart },
            { label: 'Keys', run: keysPanel },
            // big guns nearby shake the chart a little; off from the start for anyone who asks for reduced motion
            { label: 'Shake: ' + (renderer.fx.shakeOn ? 'on' : 'off'), run: () => { renderer.fx.shakeOn = !renderer.fx.shakeOn; pauseMenu(); } },
            // the living sea is drawn by the graphics card; plain is the painted sea, for a slow or failing card
            ...(renderer.sea?.ok ? [{ label: 'Water: ' + (renderer.liveSea ? 'living' : 'plain'), run: () => { renderer.setLiveSea(!renderer.liveSea); pauseMenu(); } }] : []),
            ...(rp ? [{ label: 'Take the helm', run: () => { hideBanner(); takeHelm(); } }] : []),
            ...(boot.campaign ? [{ label: 'Campaign', run: () => toMenu(MISSION.id === 'skirmish' ? 'skirmish' : undefined) }] : []),
        ],
    });
    wireVolumes();
}
function keysPanel() {
    const rows = [
        ['Left-click / drag', 'Select a ship, or drag a box round several'],
        ['Shift-click', 'Add or remove one from the selection'],
        ['Double-click', 'Select all of that type on screen'],
        ['Right-click', 'Move, attack, harvest, build, repair, board, land — whatever fits'],
        ['Shift + right-click', 'Queue the order after the ones already given'],
        ['Ctrl/⌘ + 1–9', 'Make a group; 1–9 selects it, twice jumps there'],
        ['A / P / H / S / D', 'Attack-move · Patrol · Hold · Stop · Stance'],
        ['G', 'Harvest the nearest wood (workers)'],
        ['B then a letter', 'Build menu (workers)'],
        ['Q / W', 'Spyglass or Broadside · Rally'],
        ['. (full stop)', 'Next idle worker'],
        [', (comma)', 'Next idle warship'],
        ['` or F2', 'Select every warship'],
        ['Backspace', 'Jump to the last attack'],
        ['Arrows, screen edge, middle-drag', 'Move the view; click or drag the chart too'],
        ['Wheel, pinch · 0', 'Zoom in and out · back to normal'],
        ['V', 'Full screen, and back'],
        ['Space', 'Pause'],
        ['The wind', 'The arrow on the chart. Ships sail fastest with it on the beam, slowest straight into it'],
        ['Broadsides', 'Great guns fire from a ship’s sides: in range she turns side-on. Bow and stern guns throw less'],
        ['+ / −', 'Game speed (½×, 1×, 2×)'],
        ['Esc', 'Cancel; with nothing to cancel, open the menu'],
        ['A gamepad', 'Left stick: the cursor · A select (hold to drag a box) · B order · X attack-move · Y idle worker'],
        ['', 'Right stick or d-pad: the view · triggers zoom · LB every warship · RB last attack · Start menu · Back keys'],
    ];
    showBanner('keys', {
        eyebrow: 'Orders',
        title: 'The keys',
        body: '<table class="keys">' + rows.map(([k, v]) => '<tr><td>' + k + '</td><td>' + v + '</td></tr>').join('') + '</table>',
        buttons: [{ label: 'Back to the game', primary: true, run: hideBanner }],
    });
}
function freshWorld() {
    sim = createWorld(missionFromConfig(CFG), DIFF);
    groups.clear();
    renderer.setSim(sim);
    installGameApi();
    clearSel();
    resetHud();
    speechQueue.length = 0;
    placeCamera();
    renderObjectives(sim);
}
// ---- replays (sim/record.ts) ------------------------------------------------------------------------------------
const REPLAY_HINT = 'Replay. R lifts the fog, T takes the helm, + and − change the speed.';
/** Watch a play again from the start: a fresh world fed the same orders at the same ticks. */
function startReplay(rec) {
    freshWorld();
    rp = new Replayer(sim, rec.log);
    watched = rec;
    speed = Math.max(speed, 2);
    hideBanner();
    replayBar();
    toast(REPLAY_HINT);
}
/** Stop watching and play on from this moment: the orders already run become this game's log. */
function takeHelm() {
    if (!rp)
        return;
    sim.log = rp.log.slice(0, rp.i);
    rp = null;
    whole = true;
    renderer.reveal = false;
    speed = 1;
    replayBar();
    toast('You have the helm.');
    audio.play('order');
}
function replayOver(what) {
    const rec = watched;
    showBanner('outcome', {
        eyebrow: 'End of the replay',
        title: what,
        body: rec ? numbersHtml(rec) : '',
        buttons: [
            ...(rec ? [{ label: 'Watch again', primary: true, run: () => startReplay(rec) }] : []),
            ...(!sim.s.outcome ? [{ label: 'Take the helm', run: () => { hideBanner(); takeHelm(); } }] : []),
            { label: 'Play it yourself', run: restart },
            ...(boot.campaign ? [{ label: 'Campaign', run: () => post({ type: 'menu', ...(MISSION.id === 'skirmish' ? { mission: 'skirmish' } : {}) }) }] : []),
        ],
    });
}
const fmtClock = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
/** The bar along the top of the chart while a replay plays: where it is, the speed, the fog, the helm. */
function replayBar() {
    let bar = document.getElementById('replay-bar');
    if (!rp) {
        bar?.remove();
        return;
    }
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'replay-bar';
        bar.className = 'panel';
        bar.innerHTML = '<b>Replay</b><span id="rp-clock"></span><i id="rp-prog"><i></i></i>' +
            '<button type="button" class="tbtn" id="rp-play"></button><button type="button" class="tbtn" id="rp-speed" title="Speed (+ / −)"></button>' +
            '<button type="button" class="tbtn" id="rp-fog" title="Lift the fog (R)">Fog</button><button type="button" class="tbtn" id="rp-helm" title="Play on from here (T)">Take the helm</button>';
        $('stage').appendChild(bar);
        $('rp-play').onclick = () => { if (!banner)
            paused = !paused; replayBar(); };
        $('rp-speed').onclick = () => { speed = speed >= 8 ? 1 : speed * 2; replayBar(); };
        $('rp-fog').onclick = () => { renderer.reveal = !renderer.reveal; replayBar(); };
        $('rp-helm').onclick = takeHelm;
    }
    const total = watched?.ticks || 1;
    $('rp-clock').textContent = fmtClock(sim.s.time) + ' / ' + fmtClock(total / 30);
    $('rp-prog').firstChild.style.width = Math.min(100, (sim.s.tick / total) * 100).toFixed(1) + '%';
    $('rp-play').textContent = paused ? '▶' : '❚❚';
    $('rp-speed').textContent = speed + '×';
    $('rp-fog').classList.toggle('on', renderer.reveal);
}
function restart() {
    rp = null;
    whole = true;
    watched = null;
    renderer.reveal = false;
    replayBar();
    freshWorld();
    hideBanner();
    autosave('restart');
}
// ---- commands ----------------------------------------------------------------------------------------------------
const act = {
    get modeName() { return view.mode ? (view.mode.k === 'build' ? 'build:' + view.mode.type : view.mode.k) : ''; },
    build(type) {
        const [ct, cb] = sim.costOf(type);
        const why = sim.whyNot('player', type) || (!sim.afford('player', ct, cb) ? 'Need ' + ct + ' Timber' + (cb ? ' & ' + cb + ' Bullion' : '') : '');
        if (why) {
            toast(why);
            return;
        }
        view.mode = { k: 'build', type };
        toast('Click where the ' + BUILDINGS[type].name[sim.facIdx('player')] + ' should go. ' + (BUILDINGS[type].place === 'shore' ? 'Open sand by the water.' : 'Water beside an island.'));
    },
    mode(m) {
        view.mode = view.mode?.k === m ? null : { k: m };
        toast(m === 'attack' ? 'Click the sea or an enemy to attack-move.' : m === 'patrol' ? 'Click where to patrol to.' : m === 'unload' ? 'Click the shore to land the troops.' : 'Click what to repair.');
    },
    stop() { order({ c: 'stop', u: ids(mineSel()) }); view.mode = null; audio.play('order'); },
    hold() { order({ c: 'hold', u: ids(mineSel()) }); audio.play('order'); },
    stance() {
        const us = mineSel();
        const cycle = ['aggressive', 'defensive', 'hold'];
        const next = cycle[(cycle.indexOf(us[0]?.stance ?? 'aggressive') + 1) % 3];
        order({ c: 'stance', u: ids(us), s: next });
        toast('Stance: ' + next);
    },
    harvest() { order({ c: 'harvestNearest', u: ids(mineSel()) }); ack(mineSel(), 'move'); },
    spyglass() { order({ c: 'spyglass', u: ids(mineSel()) }); handleEvents(sim.events.splice(0)); },
    broadside() { order({ c: 'broadside', u: ids(mineSel()) }); handleEvents(sim.events.splice(0)); },
    rally() { order({ c: 'rallyCry', u: ids(mineSel()) }); handleEvents(sim.events.splice(0)); },
    menu(m) { menu = m; view.mode = null; },
    train(type) { order({ c: 'train', b: ids(selBuildings().filter((b) => b.team === 'player')), type }); handleEvents(sim.events.splice(0)); },
    research(id) { const b = selBuildings().find((x) => x.team === 'player'); if (b)
        order({ c: 'research', b: b.id, id }); handleEvents(sim.events.splice(0)); },
    ungarrison() { const b = selBuildings()[0]; if (b && b.team === 'player')
        order({ c: 'ungarrison', b: b.id }); },
    cancelBuild() { const b = selBuildings()[0]; if (b && b.team === 'player' && !rp) {
        order({ c: 'cancelBuild', b: b.id });
        clearSel();
    } },
};
function currentCmds() {
    return commandsFor(sim, selUnits(), selBuildings(), menu, act);
}
function refreshHud() {
    const idle = sim.s.units.filter((u) => u.team === 'player' && UNITS[u.type].worker && !u.orders.length).length;
    renderTop(sim, ART, idle, speed, paused && !banner);
    renderObjectives(sim);
    renderSelection(sim, ART, selUnits(), selBuildings(), currentCmds(), (id) => { view.sel = new Set([id]); }, (b, i) => { order({ c: 'cancelQueue', b: b.id, i }); });
    canvas.style.cursor = view.mode ? (view.mode.k === 'attack' ? 'crosshair' : 'cell') : view.hoverId && sim.get(view.hoverId)?.team === 'enemy' && mineSel().length ? 'crosshair' : 'default';
}
// ---- mouse -------------------------------------------------------------------------------------------------------
function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    return { x, y, wx: x / view.zoom + view.cam.x, wy: y / view.zoom + view.cam.y };
}
/** Zoom to z, keeping the world point under screen point (sx, sy) where it is. */
function setZoom(z, sx = view.cam.w * view.zoom / 2, sy = view.cam.h * view.zoom / 2) {
    const nz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    if (Math.abs(nz - view.zoom) < 0.001)
        return;
    const wx = sx / view.zoom + view.cam.x, wy = sy / view.zoom + view.cam.y;
    view.zoom = nz;
    resize();
    view.cam.x = wx - sx / nz;
    view.cam.y = wy - sy / nz;
    clampCam();
}
/** Jump the view to the last place we were attacked (within the last 20 s). */
function jumpToAlert() {
    if (!lastAlert || performance.now() / 1000 - lastAlert.t > 20) {
        toast('No recent attack.');
        return;
    }
    centreOn(lastAlert.x, lastAlert.y);
}
function pickAt(wx, wy, team) {
    let best = null, bd = Infinity;
    for (const u of sim.s.units) {
        if (team && u.team !== team)
            continue;
        if (u.team === 'enemy' && !sim.visible(u.x, u.y))
            continue;
        const d = Math.hypot(u.x - wx, u.y - wy);
        if (d <= u.r + 8 && d < bd) {
            bd = d;
            best = u;
        }
    }
    if (best)
        return best;
    for (const b of sim.s.buildings) {
        if (team && b.team !== team)
            continue;
        if (b.team === 'enemy' && !sim.explored(b.x, b.y))
            continue;
        if (Math.hypot(b.x - wx, b.y - wy) <= b.r + 6)
            return b;
    }
    return null;
}
function leftClickAt(wx, wy, shift) {
    const m = view.mode;
    if (m) {
        const us = mineSel();
        if (m.k === 'build') {
            const b = order({ c: 'build', u: ids(us), type: m.type, x: wx, y: wy, ...(shift ? { q: 1 } : {}) });
            handleEvents(sim.events.splice(0));
            if (b) {
                if (!shift)
                    view.mode = null;
                menu = '';
            }
            return;
        }
        if (m.k === 'attack') {
            const foe = pickAt(wx, wy, 'enemy');
            if (foe)
                order({ c: 'smart', u: ids(us), x: foe.x, y: foe.y, ...(shift ? { q: 1 } : {}) });
            else
                order({ c: 'move', u: ids(us), x: wx, y: wy, a: 1, ...(shift ? { q: 1 } : {}) });
            audio.play('attack');
            ack(us, 'attack');
            seen.attackMove++;
            renderer.onEvent({ t: 'fx', fx: 'ring', x: wx, y: wy });
        }
        else if (m.k === 'patrol') {
            order({ c: 'patrol', u: ids(us), x: wx, y: wy, ...(shift ? { q: 1 } : {}) });
            ack(us, 'move');
        }
        else if (m.k === 'unload') {
            order({ c: 'unload', u: ids(us), x: wx, y: wy, ...(shift ? { q: 1 } : {}) });
            ack(us, 'move');
        }
        else if (m.k === 'repair') {
            const t = pickAt(wx, wy, 'player');
            if (t)
                order({ c: 'repair', u: ids(us), id: t.id, ...(shift ? { q: 1 } : {}) });
            ack(us, 'move');
        }
        if (!shift)
            view.mode = null;
        return;
    }
    const hit = pickAt(wx, wy);
    const now = performance.now();
    if (hit && lastClick.id === hit.id && now - lastClick.t < 350 && 'orders' in hit) {
        // double-click: every one of this type on screen
        const c = view.cam;
        view.sel = new Set(sim.s.units.filter((u) => u.team === hit.team && u.type === hit.type && u.x >= c.x && u.x <= c.x + c.w && u.y >= c.y && u.y <= c.y + c.h).map((u) => u.id));
        audio.play('select');
        return;
    }
    lastClick = { id: hit?.id ?? 0, t: now };
    if (shift && hit && hit.team === 'player' && 'orders' in hit) {
        if (view.sel.has(hit.id))
            view.sel.delete(hit.id);
        else {
            for (const id of view.sel)
                if (sim.building(id))
                    view.sel.delete(id);
            view.sel.add(hit.id);
        }
    }
    else {
        clearSel();
        if (hit)
            view.sel.add(hit.id);
    }
    menu = '';
    if (hit) {
        audio.play('select');
        if ('orders' in hit && hit.team === 'player')
            ack([hit]);
    }
}
function boxSelect(x1, y1, x2, y2, shift) {
    const [ax, bx] = [Math.min(x1, x2), Math.max(x1, x2)], [ay, by] = [Math.min(y1, y2), Math.max(y1, y2)];
    const inBox = (o) => o.x >= ax && o.x <= bx && o.y >= ay && o.y <= by;
    const us = sim.s.units.filter((u) => u.team === 'player' && inBox(u));
    if (!shift)
        clearSel();
    if (us.length) {
        // warships before workers when both are boxed, as in the classics
        const armed = us.filter((u) => !UNITS[u.type].worker);
        for (const u of (armed.length && armed.length < us.length && !shift ? armed : us))
            view.sel.add(u.id);
        audio.play('select');
        ack(us);
    }
    else {
        const bs = sim.s.buildings.filter((b) => b.team === 'player' && inBox(b));
        if (bs.length) {
            const t = bs[0].type;
            for (const b of bs)
                if (b.type === t)
                    view.sel.add(b.id);
            audio.play('select');
        }
    }
    menu = '';
}
function rightClickAt(wx, wy, shift) {
    if (view.mode) {
        view.mode = null;
        return;
    }
    const us = mineSel();
    if (us.length) {
        const what = order({ c: 'smart', u: ids(us), x: wx, y: wy, ...(shift ? { q: 1 } : {}) });
        handleEvents(sim.events.splice(0));
        if (rp)
            return;
        if (what === 'attack') {
            audio.play('attack');
            ack(us, 'attack');
        }
        else
            ack(us, 'move');
        renderer.onEvent({ t: 'fx', fx: 'ring', x: wx, y: wy });
        return;
    }
    const bs = selBuildings().filter((b) => b.team === 'player' && BUILDINGS[b.type].trains.length);
    if (bs.length && !rp) {
        order({ c: 'rally', b: ids(bs), x: wx, y: wy });
        handleEvents(sim.events.splice(0));
        toast('Rally point set.');
    }
}
let panDrag = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    if (banner)
        return;
    const p = toWorld(e);
    Object.assign(view.mouse, p);
    if (e.button === 1) {
        panDrag = { x: e.clientX, y: e.clientY, cx: view.cam.x, cy: view.cam.y };
        e.preventDefault();
        return;
    }
    if (e.button === 2) {
        rightClickAt(p.wx, p.wy, e.shiftKey);
        return;
    }
    seen.mouse = true;
    if (e.button === 0) {
        if (view.mode) {
            leftClickAt(p.wx, p.wy, e.shiftKey);
            return;
        }
        view.mouse.down = true;
        view.mouse.dx = p.wx;
        view.mouse.dy = p.wy;
        view.mouse.dragging = false;
    }
});
window.addEventListener('mousemove', (e) => {
    if (padOn) {
        padOn = false;
        padCursor.style.display = 'none';
    }
    const p = toWorld(e);
    Object.assign(view.mouse, p);
    const r = canvas.getBoundingClientRect();
    view.mouse.inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (panDrag) {
        view.cam.x = panDrag.cx - (e.clientX - panDrag.x) / view.zoom;
        view.cam.y = panDrag.cy - (e.clientY - panDrag.y) / view.zoom;
        clampCam();
        return;
    }
    if (view.mouse.down && Math.hypot(p.wx - view.mouse.dx, p.wy - view.mouse.dy) > 6)
        view.mouse.dragging = true;
    const h = pickAt(p.wx, p.wy);
    view.hoverId = h ? h.id : 0;
});
window.addEventListener('mouseup', (e) => {
    if (e.button === 1) {
        panDrag = null;
        return;
    }
    if (e.button !== 0 || !view.mouse.down)
        return;
    view.mouse.down = false;
    const p = toWorld(e);
    if (view.mouse.dragging)
        boxSelect(view.mouse.dx, view.mouse.dy, p.wx, p.wy, e.shiftKey);
    else
        leftClickAt(p.wx, p.wy, e.shiftKey);
    view.mouse.dragging = false;
    refreshHud();
});
document.addEventListener('mouseleave', () => { view.mouse.inside = false; });
// the wheel (and a trackpad pinch, which arrives as a wheel with ctrl held) zooms about the pointer
canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (banner)
        return;
    const p = toWorld(e);
    const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    userZoomed = true;
    setZoom(view.zoom * k, p.x, p.y);
}, { passive: false });
// minimap: left to look, right to send
function miniPoint(e) {
    const r = mini.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * sim.map.pw, y: ((e.clientY - r.top) / r.height) * sim.map.ph };
}
let miniDrag = false;
mini.addEventListener('contextmenu', (e) => e.preventDefault());
mini.addEventListener('mousedown', (e) => {
    const p = miniPoint(e);
    if (e.button === 2) {
        const us = mineSel();
        if (us.length) {
            order({ c: 'smart', u: ids(us), x: p.x, y: p.y, ...(e.shiftKey ? { q: 1 } : {}) });
            ack(us, 'move');
        }
        return;
    }
    miniDrag = true;
    centreOn(p.x, p.y);
});
window.addEventListener('mousemove', (e) => { if (miniDrag) {
    const p = miniPoint(e);
    centreOn(p.x, p.y);
} });
window.addEventListener('mouseup', () => { miniDrag = false; });
// ---- touch: tap selects, drag boxes, two fingers pan, long-press gives an order -----------------------------------
const touches = new Map();
let longPress = 0, twoFinger = null;
canvas.addEventListener('touchstart', (e) => {
    seen.touch = true;
    audio.unlock();
    if (banner)
        return;
    e.preventDefault();
    for (const t of Array.from(e.changedTouches))
        touches.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now() });
    clearTimeout(longPress);
    if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        twoFinger = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, cx: view.cam.x, cy: view.cam.y, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: view.zoom };
        view.mouse.down = false;
        view.mouse.dragging = false;
    }
    else if (touches.size === 1) {
        const t = e.changedTouches[0];
        const p = toWorld(t);
        Object.assign(view.mouse, p);
        view.mouse.down = true;
        view.mouse.dx = p.wx;
        view.mouse.dy = p.wy;
        view.mouse.dragging = false;
        longPress = window.setTimeout(() => { if (view.mouse.down && !view.mouse.dragging) {
            view.mouse.down = false;
            rightClickAt(p.wx, p.wy, false);
            if (navigator.vibrate)
                navigator.vibrate(15);
        } }, 450);
    }
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
        const o = touches.get(t.identifier);
        if (o) {
            o.x = t.clientX;
            o.y = t.clientY;
        }
    }
    if (twoFinger && touches.size >= 2) {
        const [a, b] = [...touches.values()];
        // pinch to zoom about the first midpoint, then pan by how far the fingers have moved together
        const r = canvas.getBoundingClientRect();
        const sx = twoFinger.x - r.left, sy = twoFinger.y - r.top;
        const wx = sx / twoFinger.z + twoFinger.cx, wy = sy / twoFinger.z + twoFinger.cy;
        const nz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, twoFinger.z * (Math.hypot(a.x - b.x, a.y - b.y) / twoFinger.d)));
        if (Math.abs(nz - view.zoom) > 0.001) {
            userZoomed = true;
            view.zoom = nz;
            resize();
        }
        view.cam.x = wx - (sx + (a.x + b.x) / 2 - twoFinger.x) / nz;
        view.cam.y = wy - (sy + (a.y + b.y) / 2 - twoFinger.y) / nz;
        clampCam();
        return;
    }
    const t = e.changedTouches[0];
    const p = toWorld(t);
    Object.assign(view.mouse, p);
    if (view.mouse.down && Math.hypot(p.wx - view.mouse.dx, p.wy - view.mouse.dy) > 10) {
        view.mouse.dragging = true;
        clearTimeout(longPress);
    }
}, { passive: false });
canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    clearTimeout(longPress);
    for (const t of Array.from(e.changedTouches))
        touches.delete(t.identifier);
    if (twoFinger) {
        if (!touches.size)
            twoFinger = null;
        return;
    }
    if (!view.mouse.down)
        return;
    view.mouse.down = false;
    if (view.mouse.dragging)
        boxSelect(view.mouse.dx, view.mouse.dy, view.mouse.wx, view.mouse.wy, false);
    else if (mineSel().length && !pickAt(view.mouse.wx, view.mouse.wy, 'player') && !view.mode)
        rightClickAt(view.mouse.wx, view.mouse.wy, false); // tap the sea with ships selected: go there
    else
        leftClickAt(view.mouse.wx, view.mouse.wy, false);
    view.mouse.dragging = false;
    refreshHud();
}, { passive: false });
// ---- keys --------------------------------------------------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Escape') {
        if (banner === 'keys' || banner === 'menu') {
            hideBanner();
            return;
        }
        if (banner)
            return;
        if (view.mode)
            view.mode = null;
        else if (menu)
            menu = '';
        else
            pauseMenu();
        return;
    }
    if (banner) {
        if (e.code === 'Enter')
            document.querySelector('#bn-buttons .go-btn')?.click();
        return;
    }
    if (e.code === 'Space') {
        paused = !paused;
        e.preventDefault();
        refreshHud();
        return;
    }
    if (e.key === '?' || (e.code === 'Slash' && e.shiftKey) || e.code === 'F1') {
        keysPanel();
        e.preventDefault();
        return;
    }
    if (e.code === 'F10') {
        pauseMenu();
        e.preventDefault();
        return;
    }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        speed = speed === 0.5 ? 1 : Math.min(rp ? 8 : 2, speed * 2);
        refreshHud();
        return;
    }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        speed = speed <= 1 ? 0.5 : speed / 2;
        refreshHud();
        return;
    }
    if (rp && e.code === 'KeyT') {
        takeHelm();
        return;
    }
    if (rp && e.code === 'KeyR') {
        renderer.reveal = !renderer.reveal;
        replayBar();
        return;
    }
    if (e.code === 'Period') {
        cycleIdle();
        return;
    }
    if (e.code === 'Comma') {
        cycleIdleWarship();
        return;
    }
    if (e.code === 'Backquote' || e.code === 'F2') {
        selectAllWarships();
        e.preventDefault();
        return;
    }
    if (e.code === 'Backspace' || e.code === 'Home') {
        jumpToAlert();
        e.preventDefault();
        return;
    }
    if (e.code === 'Digit0' && !e.ctrlKey && !e.metaKey) {
        userZoomed = false;
        setZoom(fitZoom($('stage').clientHeight || 500));
        return;
    }
    if (e.code === 'F8') {
        togglePerf();
        e.preventDefault();
        return;
    }
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) {
        const n = Number(digit[1]);
        if (e.ctrlKey || e.metaKey) {
            seen.groupsSet++;
            groups.set(n, [...view.sel]);
            toast('Group ' + n + ' set (' + view.sel.size + ').');
            e.preventDefault();
            return;
        }
        const ids = (groups.get(n) || []).filter((id) => sim.get(id));
        if (ids.length)
            seen.groupsUsed++;
        if (!ids.length)
            return;
        if (e.shiftKey)
            for (const id of ids)
                view.sel.add(id);
        else
            view.sel = new Set(ids);
        menu = '';
        view.mode = null;
        const now = performance.now();
        if (lastGroupTap.n === n && now - lastGroupTap.t < 400) {
            const f = sim.get(ids[0]);
            if (f)
                centreOn(f.x, f.y);
        }
        lastGroupTap = { n, t: now };
        audio.play('select');
        refreshHud();
        return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey)
        return;
    // V is kept free of every command card (tests/drake/controls.test.ts)
    if (e.code === 'KeyV') {
        askFullscreen();
        return;
    }
    // command card hotkeys
    const k = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (!k)
        return;
    // a key runs every button that carries it: Q fires the spyglass and the broadside together when both are selected
    const cs = currentCmds().filter((x) => x.key === k);
    if (cs.length) {
        e.preventDefault();
        seen.hotkeys++;
        for (const c of cs)
            c.run();
        refreshHud();
    }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k of Object.keys(keys))
    keys[k] = false; });
/** The player's armed ships (not workers, not troops). */
function warships() {
    return sim.s.units.filter((u) => u.team === 'player' && UNITS[u.type].damage > 0 && !UNITS[u.type].worker && UNITS[u.type].move !== 'land');
}
function selectAllWarships() {
    const ws = warships();
    if (!ws.length)
        return;
    view.sel = new Set(ws.map((u) => u.id));
    menu = '';
    view.mode = null;
    ack(ws);
    refreshHud();
}
let idleWarIdx = 0;
function cycleIdleWarship() {
    const idle = warships().filter((u) => !u.orders.length);
    if (!idle.length) {
        toast('Every warship has orders.');
        return;
    }
    const u = idle[idleWarIdx++ % idle.length];
    view.sel = new Set([u.id]);
    menu = '';
    view.mode = null;
    centreOn(u.x, u.y);
    ack([u]);
    refreshHud();
}
let idleIdx = 0;
function cycleIdle() {
    const idle = sim.s.units.filter((u) => u.team === 'player' && UNITS[u.type].worker && !u.orders.length);
    if (!idle.length)
        return;
    const u = idle[idleIdx++ % idle.length];
    view.sel = new Set([u.id]);
    menu = '';
    centreOn(u.x, u.y);
    ack([u]);
    refreshHud();
}
// ---- top bar buttons ---------------------------------------------------------------------------------------------
$('btn-music').onclick = () => { setMusicOn(!musicOn()); $('btn-music').classList.toggle('off', !musicOn()); };
$('btn-mute').onclick = () => { audio.setMuted(!audio.isMuted()); $('btn-mute').textContent = audio.isMuted() ? '🔇' : '🔊'; };
$('btn-pause').onclick = () => { if (!banner) {
    paused = !paused;
    refreshHud();
} };
$('btn-speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; refreshHud(); };
$('btn-menu').onclick = () => { if (!banner)
    pauseMenu(); };
$('btn-keys').onclick = () => { if (!banner)
    keysPanel(); };
$('btn-full').onclick = () => askFullscreen();
// orders given by clicking the command card rather than by its keys
$('cmd-box').addEventListener('click', (e) => { if (e.target.closest('.cmd'))
    seen.buttons++; });
// ---- sound from the host: the recordings (after "ready"), and the volumes kept between games -----------------------
if (boot.audio)
    audio.setVolumes(boot.audio);
window.addEventListener('message', (e) => {
    if (e.source !== window.parent)
        return;
    const d = e.data;
    if (!d || !d.drakeHost)
        return;
    if (d.type === 'audio' && d.files && typeof d.files === 'object')
        audio.addRecordings(d.files);
});
/** What the ear hears of the chart: the wind, land near the middle of the view, ships under way, ships burning. */
function listenToChart() {
    const c = view.cam, m = sim.map;
    let land = false;
    for (let i = 1; i < 4 && !land; i++)
        for (let j = 1; j < 4 && !land; j++) {
            const tx = Math.floor((c.x + (c.w * i) / 4) / TILE), ty = Math.floor((c.y + (c.h * j) / 4) / TILE);
            const t = tx >= 0 && ty >= 0 && tx < m.w && ty < m.h ? m.tiles[ty * m.w + tx] : DEEP;
            land = t === SAND || t === FOREST || t === ROCK;
        }
    let sailing = 0, burning = 0;
    for (const u of sim.s.units) {
        if (UNITS[u.type].move === 'land' || u.x < c.x || u.x > c.x + c.w || u.y < c.y || u.y > c.y + c.h)
            continue;
        if (u.team === 'enemy' && !sim.visible(u.x, u.y))
            continue;
        if (Math.hypot(u.x - u.px, u.y - u.py) > 0.6)
            sailing++;
        if (u.hp / u.maxHp < 1 / 3)
            burning++;
    }
    audio.listen({ wind: sim.s.wind?.k ?? 0, land, sailing, burning });
}
/** The pause menu's three volumes; each change goes to the host, which keeps it for the next game. */
function volumeHtml() {
    const v = audio.volumes();
    const row = (k, label, x) => '<label class="vol">' + label + '<input type="range" id="vol-' + k + '" min="0" max="100" value="' + Math.round(x * 100) + '" /></label>';
    return '<div class="tips"><b>Sound</b>' + row('music', 'Music', v.music) + row('sfx', 'Effects', v.sfx) + row('voice', 'Voices', v.voice) + '</div>';
}
function wireVolumes() {
    for (const k of ['music', 'sfx', 'voice']) {
        const el = document.getElementById('vol-' + k);
        if (!el)
            continue;
        el.oninput = () => { audio.unlock(); audio.setVolumes({ [k]: Number(el.value) / 100 }); post({ type: 'volumes', volumes: audio.volumes() }); };
    }
}
/**
 * If frames come slowly with the living sea on (16 to 40 a second) for five seconds, the water first drops to half
 * its resolution, and if that is still slow, goes plain and says so; the menu turns it back on. Gaps longer than
 * that are a throttled or hidden window, not a slow card, and are not counted.
 */
let lastFrameAt = 0, slowFor = 0;
function watchWater(now) {
    const gap = now - lastFrameAt;
    lastFrameAt = now;
    const sea = renderer.sea;
    if (!renderer.liveSea || !sea || banner || document.visibilityState !== 'visible') {
        slowFor = 0;
        return;
    }
    if (gap > 25 && gap < 60)
        slowFor += gap;
    else
        slowFor = Math.max(0, slowFor - gap * 0.5);
    if (slowFor < 5000)
        return;
    slowFor = 0;
    if (sea.scale > 0.5) {
        sea.scale = 0.5;
        resize();
        return;
    }
    renderer.setLiveSea(false);
    seen.seaFellBack = true;
    toast('The water went plain: this screen was slow drawing it. The menu turns it back on.');
}
/** The frame cannot fill the screen itself (its sandbox): it asks the host page, which toggles full screen. */
function askFullscreen() { post({ type: 'fullscreen' }); }
// ---- frame times (F8): how long each frame's work takes, for holding later phases to 12 ms ------------------------
const perfEl = $('perf');
const frameMs = [];
let perfOn = false, perfT = 0, perfFrames = 0;
function togglePerf() { perfOn = !perfOn; perfEl.style.display = perfOn ? '' : 'none'; frameMs.length = 0; }
function notePerf(ms, now) {
    if (!perfOn)
        return;
    frameMs.push(ms);
    if (frameMs.length > 100)
        frameMs.shift();
    perfFrames++;
    if (now - perfT < 500)
        return;
    const sorted = [...frameMs].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0;
    const fps = (perfFrames * 1000) / Math.max(1, now - perfT);
    const ships = sim.s.units.filter((u) => UNITS[u.type].move !== 'land').length;
    perfEl.textContent = 'work p95 ' + p95.toFixed(1) + ' ms · ' + fps.toFixed(0) + ' fps · ' + ships + ' ships · sea ' + (renderer.liveSea && renderer.sea ? 'living ×' + renderer.sea.scale : 'plain') + ' · fx ' + renderer.fx.particles.length + '/' + renderer.fx.budget + ' · zoom ' + view.zoom.toFixed(2) +
        ' · sound ' + audio.recordingCount() + ' rec, peak ' + (Number.isFinite(audio.peakDb()) ? audio.peakDb().toFixed(1) + ' dB' : '–');
    perfEl.classList.toggle('slow', p95 > 12);
    perfT = now;
    perfFrames = 0;
}
$('ui-idle').onclick = cycleIdle;
// ---- custom scripts (model-written stages) -------------------------------------------------------------------------
function installGameApi() {
    const api = {
        config: CFG,
        get resources() { return sim.team('player'); },
        get units() { return sim.s.units; },
        get buildings() { return sim.s.buildings; },
        spawnUnit: (type, x, y, team = 'player') => sim.spawnUnit(type, x, y, team),
        spawnBuilding: (type, x, y, team = 'player', complete = true) => sim.spawnBuilding(type, x, y, team, complete),
        addToast: toast,
        say,
        on(ev, fn) { sim.onHook(ev, fn); },
    };
    window.game = api;
    if (MISSION.custom_js) {
        try {
            new Function('game', MISSION.custom_js)(api);
        }
        catch (err) {
            toast('Custom script: ' + (err instanceof Error ? err.message : String(err)));
        }
    }
}
// ---- layout and the loop -------------------------------------------------------------------------------------------
/**
 * The panels' scale: 1 up to 720 pixels tall, growing to 1.5 at 1080 and over, so the top bar and the bottom panels
 * stay in proportion on a big screen. Held back on narrow windows, where the panels must fit side by side.
 */
function panelScale() {
    const h = window.innerHeight || 720, w = window.innerWidth || 1000;
    if (w < 720)
        return 1;
    return Math.max(1, Math.min(1.5, 1 + (0.5 * (h - 720)) / 360, w / 1000));
}
function resize() {
    const ui = panelScale();
    document.documentElement.style.setProperty('--ui', ui.toFixed(3));
    const stage = $('stage');
    const sw = stage.clientWidth || 800, sh = stage.clientHeight || 500;
    // until the player zooms by hand, the zoom follows the window, keeping the same point of the chart in the middle
    const midX = view.cam.x + view.cam.w / 2, midY = view.cam.y + view.cam.h / 2;
    const refit = !userZoomed && Math.abs(fitZoom(sh) - view.zoom) > 0.001;
    if (refit)
        view.zoom = fitZoom(sh);
    view.cam.w = sw / view.zoom;
    view.cam.h = sh / view.zoom;
    if (refit) {
        view.cam.x = midX - view.cam.w / 2;
        view.cam.y = midY - view.cam.h / 2;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(sw * dpr), ch = Math.round(sh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
    }
    renderer.ctx.setTransform(dpr * view.zoom, 0, 0, dpr * view.zoom, 0, 0);
    // land is painted into pieces at screen resolution, in three steps to limit repaints; close in, the pieces halve
    // so each stays about the same size in memory
    if (view.zoom > 1.7)
        renderer.setDpr(dpr * 2.5, 256);
    else
        renderer.setDpr(dpr * (view.zoom > 1.05 ? 1.6 : 1), 512);
    renderer.miniScale = dpr * ui;
    renderer.resizeSea(sw, sh, dpr);
    clampCam();
}
window.addEventListener('resize', resize);
function placeCamera() {
    const p = sim.pt(MISSION.camera, [0, 0]);
    const home = sim.s.buildings.find((b) => b.team === 'player') || sim.s.units.find((u) => u.team === 'player');
    if (home)
        centreOn(home.x + view.cam.w * 0.15, home.y);
    else
        centreOn(p.x + view.cam.w / 2, p.y + view.cam.h / 2);
}
$('ui-title').textContent = MISSION.title;
resize();
installGameApi();
placeCamera();
renderObjectives(sim);
if (rp) {
    paused = false;
    banner = null;
    $('banner').classList.add('hide');
    speed = 2;
    replayBar();
    toast(REPLAY_HINT);
}
else
    briefing();
// ---- a gamepad (view/pad.ts): the left stick is a cursor on the chart, the buttons its clicks ----------------------
const padState = new PadState();
let padOn = false;
const padCursor = document.createElement('div');
padCursor.setAttribute('aria-hidden', 'true');
padCursor.style.cssText = 'position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border:3px solid #ffd04a;border-radius:50%;'
    + 'box-shadow:0 0 0 2px rgba(0,0,0,.55),0 0 12px rgba(255,208,74,.6);pointer-events:none;display:none;z-index:6';
$('stage').append(padCursor);
function usePad(dt) {
    const pf = padState.read(readPadRaw(), dt);
    if (!pf || !pf.busy)
        return;
    audio.unlock();
    const sw = view.cam.w * view.zoom, sh = view.cam.h * view.zoom;
    if (!padOn) {
        padOn = true;
        padCursor.style.display = 'block';
        if (!view.mouse.inside) {
            view.mouse.x = sw / 2;
            view.mouse.y = sh / 2;
        }
    }
    if (banner) {
        if (pf.down.has(BTN.A) || pf.down.has(BTN.START))
            document.querySelector('#bn-buttons .go-btn')?.click();
        else if (pf.down.has(BTN.B) && (banner === 'keys' || banner === 'menu'))
            hideBanner();
        return;
    }
    view.mouse.x = Math.max(0, Math.min(sw, view.mouse.x + pf.cursor.dx));
    view.mouse.y = Math.max(0, Math.min(sh, view.mouse.y + pf.cursor.dy));
    view.mouse.inside = true;
    if (pf.pan.x || pf.pan.y) {
        view.cam.x += pf.pan.x / view.zoom;
        view.cam.y += pf.pan.y / view.zoom;
        clampCam();
    }
    if (pf.zoom) {
        userZoomed = true;
        setZoom(view.zoom * Math.exp(pf.zoom * dt * 1.6), view.mouse.x, view.mouse.y);
    }
    view.mouse.wx = view.mouse.x / view.zoom + view.cam.x;
    view.mouse.wy = view.mouse.y / view.zoom + view.cam.y;
    const { wx, wy } = view.mouse;
    padCursor.style.left = canvas.offsetLeft + view.mouse.x + 'px';
    padCursor.style.top = canvas.offsetTop + view.mouse.y + 'px';
    const h = pickAt(wx, wy);
    view.hoverId = h ? h.id : 0;
    if (pf.down.has(BTN.A)) {
        if (view.mode)
            leftClickAt(wx, wy, false);
        else {
            view.mouse.down = true;
            view.mouse.dx = wx;
            view.mouse.dy = wy;
            view.mouse.dragging = false;
        }
    }
    if (view.mouse.down && pf.held.has(BTN.A) && Math.hypot(wx - view.mouse.dx, wy - view.mouse.dy) > 6)
        view.mouse.dragging = true;
    if (pf.up.has(BTN.A) && view.mouse.down) {
        view.mouse.down = false;
        if (view.mouse.dragging)
            boxSelect(view.mouse.dx, view.mouse.dy, wx, wy, false);
        else
            leftClickAt(wx, wy, false);
        view.mouse.dragging = false;
    }
    if (pf.down.has(BTN.B))
        rightClickAt(wx, wy, false);
    if (pf.down.has(BTN.X) && mineSel().length)
        act.mode('attack');
    if (pf.down.has(BTN.Y))
        cycleIdle();
    if (pf.down.has(BTN.LB))
        selectAllWarships();
    if (pf.down.has(BTN.RB))
        jumpToAlert();
    if (pf.down.has(BTN.R3)) {
        userZoomed = false;
        setZoom(fitZoom($('stage').clientHeight || 500));
    }
    if (pf.down.has(BTN.BACK))
        keysPanel();
    if (pf.down.has(BTN.START))
        pauseMenu();
    if (pf.down.size || pf.up.size)
        refreshHud();
}
let last = performance.now(), acc = 0, hudT = 0;
function frame(now) {
    const work0 = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    usePad(dt);
    // camera: arrows and screen edges
    if (!banner) {
        const pan = (520 * dt) / view.zoom;
        if (keys.ArrowLeft)
            view.cam.x -= pan;
        if (keys.ArrowRight)
            view.cam.x += pan;
        if (keys.ArrowUp)
            view.cam.y -= pan;
        if (keys.ArrowDown)
            view.cam.y += pan;
        if (view.mouse.inside && !view.mouse.down && !panDrag && !touches.size) {
            const edge = 10, sw = view.cam.w * view.zoom, sh = view.cam.h * view.zoom;
            if (view.mouse.x < edge)
                view.cam.x -= pan;
            if (view.mouse.x > sw - edge)
                view.cam.x += pan;
            if (view.mouse.y < edge)
                view.cam.y -= pan;
            if (view.mouse.y > sh - edge)
                view.cam.y += pan;
        }
        clampCam();
    }
    if (!paused && !banner && !sim.s.outcome) {
        acc += dt * speed;
        let n = 0;
        while (acc >= STEP_DT && n < 8) {
            if (rp) {
                // the recording ran out before the game ended (the player left): stop there
                if (!rp.left && watched && sim.s.tick >= watched.ticks) {
                    replayOver('The player left here');
                    break;
                }
                rp.due();
                handleEvents(sim.events.splice(0));
            }
            step(sim);
            handleEvents(sim.events.splice(0));
            acc -= STEP_DT;
            n++;
            if (sim.s.outcome)
                break;
        }
        if (n >= 8)
            acc = 0;
        // drop selections of the dead
        for (const id of view.sel)
            if (!sim.get(id))
                view.sel.delete(id);
        if (sim.s.time - lastAutosave >= 60)
            autosave('timer');
    }
    const alpha = paused || banner ? 1 : Math.min(1, acc / STEP_DT);
    renderer.draw(view, alpha, now, paused || banner ? 0 : dt * speed);
    hudT += dt;
    if (hudT > 0.12) {
        hudT = 0;
        refreshHud();
        listenToChart();
        if (rp)
            replayBar();
        if (battleUntil && now / 1000 > battleUntil) {
            battleUntil = 0;
            setMood('calm');
        }
    }
    const workMs = performance.now() - work0;
    if (!paused && !banner && last > 0)
        gaps[Math.min(200, Math.round(dt * 1000))]++;
    renderer.fx.adapt(workMs);
    watchWater(now);
    notePerf(workMs, now);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
post({ type: 'ready', mission: MISSION.id });
void TILE;
