/**
 * The host: runs any cartridge on a page (27 November 2026). It builds the canvas, the touch buttons and the bar under
 * the game, and owns the fixed-step loop, pausing, full screen, sound on and off, every input source, the title, pause
 * and end cards, best scores, and recording each play so it can be watched again (R on the end card).
 *
 * Tablets and phones (28 November 2026, after the games would not go full screen in an iPad's child-safe browser):
 * - Full screen is two layers. The game first fills the window itself (`gh-fill`, which works in every browser), then
 *   asks for the browser's real full screen on top, which some browsers (an iPhone, an app's built-in browser) quietly
 *   refuse. On a touch screen, starting a play fills the screen by itself; a home-screen app fills from the start.
 * - A menu button on the picture (pause, sound, full screen, watch again, start again), because in full screen the bar
 *   under the game is out of reach.
 * - Touch buttons sized to the screen, away from the edges the browser uses for its own swipes, and a finger can slide
 *   from one to the next.
 * - A "turn me sideways" card on an upright phone or tablet.
 * - A loading card that waits for the art and voices (engine/assets.ts), and a card when the game breaks, with the error
 *   kept in the play for the playtest report.
 *
 * The same host runs inside a sandboxed frame (`sandboxed`), for games made by people outside the house: there it has
 * no storage and no network, so it reports results to the page by postMessage and the page keeps the bests.
 */
import { GameAudio, Voice } from './audio.js';
import { assetProgress, assetsSettled } from './assets.js';
import { InputState, keyMap, readGamepad } from './input.js';
import { card, clockText, outlined, roundRect } from './kit.js';
import { printCertificate } from './certificate.js';
import { Player, Recorder, asRecorded } from './record.js';
import { dayStamp, downloadPlays, playEnv, readPlays, savePlay } from './plays.js';
import { makeRng } from './rng.js';
import { STEP } from './types.js';
const store = {
    get(k) { try {
        return localStorage.getItem(k);
    }
    catch {
        return null;
    } },
    set(k, v) { try {
        localStorage.setItem(k, v);
    }
    catch { /* private window or sandbox */ } },
};
export function bestKey(id) { return `games.best.${id}`; }
/** Is `v` a new best for this game? (lower is better for a time) */
export function betterThan(kind, v, best) {
    return best === null || (kind === 'time' ? v < best : v > best);
}
/** The loading card waits at most this long (ms) for art and voices; a slow file then arrives during play. */
const LOAD_MAX = 10_000;
function fsElement() { const d = document; return d.fullscreenElement || d.webkitFullscreenElement || null; }
function exitFs() {
    const d = document;
    try {
        void Promise.resolve(d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.()).catch(() => { });
    }
    catch { /* already out */ }
}
/** Opened from a home-screen icon: there is no browser bar to hide, so the game fills the window from the start. */
const asApp = () => (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)
    || Boolean(navigator.standalone);
/** The player left full screen on purpose this visit: stop filling the screen by itself. */
let fillDeclined = false;
/** Ask once per visit to keep this browser's gems, stickers and drawings (engine/keep.ts has the save file). */
let askedToKeep = false;
export function mountGame(cart, root, opts = {}) {
    injectStyle();
    const m = cart.meta;
    const own = m.shell === 'own';
    const W = m.width, H = m.height;
    const touchDevice = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    // ---- the DOM: stage (canvas, touch pad, menu, cards), then the bar ---------------------------------------------
    root.classList.add('gh');
    root.classList.toggle('gh-wide', W > H);
    root.style.setProperty('--gh-aspect', String(W / H));
    root.innerHTML = '';
    const stage = el('div', 'gh-stage');
    const canvas = el('canvas', 'gh-canvas');
    canvas.style.aspectRatio = `${W} / ${H}`;
    canvas.setAttribute('aria-label', `${m.title}: the game`);
    canvas.tabIndex = 0;
    stage.append(canvas);
    const padActions = m.actions.filter((a) => a.pad);
    const padButtons = [];
    let pad = null;
    if (padActions.length) {
        pad = el('div', 'gh-pad');
        pad.setAttribute('aria-hidden', 'true');
        for (const side of ['left', 'right']) {
            const g = el('div', `gh-side gh-${side}`);
            for (const a of padActions.filter((x) => x.pad === side)) {
                const b = el('button', '');
                b.type = 'button';
                b.textContent = a.label;
                b.dataset.action = a.id;
                g.append(b);
                padButtons.push(b);
            }
            pad.append(g);
        }
        stage.append(pad);
    }
    // the menu on the picture: everything in the bar, within reach in full screen
    const menuBtn = el('button', 'gh-menu');
    menuBtn.type = 'button';
    menuBtn.textContent = '❚❚';
    menuBtn.setAttribute('aria-label', 'Pause and menu');
    const panel = el('div', 'gh-panel');
    panel.hidden = true;
    const box = el('div', 'gh-panel-box');
    const pResume = menuButton('▶  Keep playing');
    const pSound = menuButton('Sound off');
    const pFull = menuButton('Full screen');
    const pAgain = menuButton('Watch that again');
    const pCert = menuButton('Print a certificate');
    const pRestart = menuButton('Start again');
    box.append(pResume, pSound, pFull, pAgain, pCert, pRestart);
    panel.append(box);
    // an upright phone or tablet: a wide game wants turning
    const turn = el('div', 'gh-turn');
    turn.innerHTML = '<div class="gh-turn-icon">📱↻</div><b>Turn me sideways</b><span>or tap to play this way</span>';
    // the game broke: say so, and offer a way on
    const crashEl = el('div', 'gh-crash');
    crashEl.hidden = true;
    crashEl.innerHTML = '<b>Oops! The game got stuck.</b><span>Start again, or reload the page.</span>';
    const crashAgain = menuButton('Start again');
    const crashReload = menuButton('Reload the page');
    crashEl.append(crashAgain, crashReload);
    stage.append(menuBtn, panel, turn, crashEl);
    const barEl = el('div', 'gh-bar');
    const fullBtn = button('Full screen');
    const muteBtn = button('Sound off');
    const againBtn = button('Watch that again');
    againBtn.hidden = true;
    // a certificate to print (engine/certificate.ts): shown while the game has one to give
    const certBtn = button('Print a certificate');
    certBtn.hidden = true;
    // the playtest kit: every play is kept in this browser; this hands them over as one file
    const playsBtn = button('Save my plays');
    playsBtn.title = 'Download every play of this game kept in this browser, to send for tuning';
    barEl.append(fullBtn, muteBtn, againBtn, certBtn, playsBtn);
    root.append(stage, barEl);
    const ctx = canvas.getContext('2d');
    // ---- services ------------------------------------------------------------------------------------------------
    const audio = new GameAudio();
    audio.setMuted(store.get('games.muted') === '1');
    if (cart.sounds?.length)
        audio.library(cart.sounds);
    const voiceBase = opts.voiceBase === undefined ? cart.voice?.base ?? `/games/${m.id}/voice/` : opts.voiceBase;
    const voice = new Voice(audio, cart.voice?.text, opts.sandboxed ? null : voiceBase, cart.voice?.ids || []);
    const services = (seed, replay = false) => ({ rng: makeRng(seed), audio, voice, headless: false, replay });
    cart.preload?.();
    // ---- state ---------------------------------------------------------------------------------------------------
    const input = new InputState();
    const keys = keyMap(m.actions);
    let screen = 'title';
    let inst = null;
    let recorder = null;
    let player = null;
    let lastLog = null;
    let endStatus = null;
    let endAt = 0;
    let lastPhase = 'play';
    let best = opts.best ?? (Number(store.get(bestKey(m.id))) || null);
    let acc = 0, last = performance.now(), clock = 0, raf = 0, hidden = false;
    let padHeld = new Set();
    // the loading card: up until the art and voices are in (or LOAD_MAX), drawn over the first frames
    let loading = true, loadFrames = 0;
    const loadFrom = performance.now();
    // the game broke (an error in its step or draw): the message, kept with the play
    let crashed = null;
    // an upright screen showing the turn card: the play holds still
    const upright = typeof matchMedia !== 'undefined' ? matchMedia('(orientation: portrait)') : null;
    let uprightOk = false;
    const turning = () => touchDevice && W > H && !uprightOk && Boolean(upright?.matches);
    // the play being kept: when it started, and how it ended (null while it goes on)
    let playAt = '';
    let playOutcome = 'quit';
    const showPlays = () => {
        const n = opts.sandboxed ? 0 : readPlays(m.id).length;
        playsBtn.hidden = n === 0;
        playsBtn.textContent = `Save my plays (${n})`;
    };
    /** Keep the play in this browser. Short starts (under 5 s) are not worth keeping, unless the game broke. */
    function keepPlay() {
        if (opts.sandboxed || !recorder || !inst || !playAt || (recorder.log.steps < 300 && !crashed))
            return;
        let st = null;
        try {
            st = inst.status();
        }
        catch { /* the game is broken: keep what we have */ }
        let summary;
        try {
            summary = inst.summary?.();
        }
        catch {
            summary = undefined;
        }
        const rec = {
            v: 1, game: m.id, at: playAt, saved: new Date().toISOString(), outcome: playOutcome,
            seconds: Math.round(recorder.log.steps / 6) / 10, time: st?.time, score: st?.score,
            device: touchDevice ? 'touch' : 'mouse', summary, env: playEnv(fullState()), error: crashed ?? undefined,
            log: { ...recorder.log, ev: recorder.log.ev.slice() },
        };
        savePlay(rec);
        showPlays();
    }
    showPlays();
    function newPlay(checkpoint = false) {
        keepPlay(); // the one before, if it was left unfinished
        try {
            inst?.dispose?.();
        }
        catch { /* it was broken anyway */ }
        const seed = Math.floor(Math.random() * 2 ** 31);
        const cp = checkpoint || Boolean(opts.atCheckpoint);
        const variant = cart.variant?.();
        inst = cart.create(services(seed), { seed, checkpoint: cp, variant });
        recorder = new Recorder(m.id, seed, cp, variant);
        playAt = new Date().toISOString();
        playOutcome = 'quit';
        player = null;
        lastPhase = 'play';
        input.take();
        acc = 0;
        screen = 'play';
        againBtn.hidden = true;
        audio.wake();
        keepThings();
    }
    function watchAgain() {
        if (!lastLog)
            return;
        try {
            inst?.dispose?.();
        }
        catch { /* it was broken anyway */ }
        inst = cart.create(services(lastLog.seed, true), { seed: lastLog.seed, checkpoint: lastLog.checkpoint, variant: lastLog.variant });
        player = new Player(lastLog);
        lastPhase = 'play';
        acc = 0;
        screen = 'replay';
        againBtn.hidden = true;
    }
    function confirm() {
        if (loading || crashed)
            return;
        audio.wake();
        if (screen === 'title') {
            fillForPlay();
            newPlay();
        }
        else if (screen === 'paused')
            screen = 'play';
        else if (screen === 'end' && clock - endAt > 0.6)
            newPlay(endStatus?.phase === 'lost' && Boolean(endStatus.checkpoint));
        else if (screen === 'replay') {
            screen = 'end';
            endAt = clock - 1;
            againBtn.hidden = false;
        }
    }
    function togglePause() {
        if (screen === 'play') {
            screen = 'paused';
            input.release();
        }
        else if (screen === 'paused') {
            screen = 'play';
            closeMenu(false);
        }
    }
    function ended(st) {
        endStatus = st;
        playOutcome = st.phase === 'won' ? 'won' : 'lost';
        keepPlay();
        const kind = m.best || 'time';
        const v = kind === 'time' ? st.time : st.score;
        if (st.phase === 'won' && typeof v === 'number' && betterThan(kind, v, best)) {
            best = v;
            store.set(bestKey(m.id), String(v));
        }
        const r = { game: m.id, phase: st.phase === 'won' ? 'won' : 'lost', time: st.time, score: st.score, best };
        opts.onResult?.(r);
        if (opts.sandboxed)
            try {
                window.parent.postMessage({ gameResult: r }, '*');
            }
            catch { /* no parent */ }
        if (!own) {
            screen = 'end';
            endAt = clock;
            againBtn.hidden = !lastLog;
        }
    }
    /** Ask the browser to keep this site's storage (gems, stickers, drawings) through its clear-outs; once a visit. */
    function keepThings() {
        if (askedToKeep || opts.sandboxed || !(touchDevice || asApp()) || /Firefox/.test(navigator.userAgent))
            return;
        askedToKeep = true;
        try {
            void navigator.storage?.persist?.().catch(() => { });
        }
        catch { /* not offered */ }
    }
    // ---- full screen ---------------------------------------------------------------------------------------------
    /** A fill waiting for a tap the browser counts as a gesture, to ask for its real full screen on top. */
    let wantReal = false;
    /** In the browser's real full screen (and not only filling the window). */
    let real = false;
    const filled = () => stage.classList.contains('gh-fill');
    const isFull = () => filled() || fsElement() === stage;
    const fullState = () => (fsElement() === stage ? 'real' : filled() ? 'fill' : 'no');
    function setFill(on) {
        // filling, the stage moves to the end of <body>: inside the page, an ancestor's stacking keeps the site's header
        // and the chat console on top of it whatever its z-index. It moves back under the game's heading after.
        if (on && stage.parentElement !== document.body)
            document.body.append(stage);
        if (!on && stage.parentElement !== root)
            root.insertBefore(stage, barEl);
        stage.classList.toggle('gh-fill', on);
        document.documentElement.classList.toggle('gh-filling', on);
        syncLabels();
    }
    function askReal() {
        wantReal = false;
        if (opts.sandboxed || fsElement())
            return;
        const s = stage;
        const req = s.requestFullscreen ? () => s.requestFullscreen({ navigationUI: 'hide' }) : s.webkitRequestFullscreen ? () => s.webkitRequestFullscreen() : null;
        if (!req || document.fullscreenEnabled === false)
            return;
        try {
            Promise.resolve(req()).then(() => { real = Boolean(fsElement()); lockWide(); syncLabels(); }, () => { });
        }
        catch { /* refused */ }
    }
    /** Fill the window now; the real full screen at once when this is a gesture the browser accepts, else on the next. */
    function enterFull(gestureNow) {
        setFill(true);
        if (gestureNow)
            askReal();
        else
            wantReal = true;
    }
    function leaveFull() {
        wantReal = false;
        real = false;
        setFill(false);
        if (fsElement())
            exitFs();
        try {
            window.screen.orientation?.unlock?.();
        }
        catch { /* not locked */ }
    }
    /** On a phone in the browser's full screen, hold the picture sideways (Android allows it; others ignore it). */
    function lockWide() {
        if (W <= H)
            return;
        try {
            void window.screen.orientation?.lock?.('landscape')?.catch(() => { });
        }
        catch { /* not offered */ }
    }
    /** Starting a play on a touch screen fills the screen by itself (unless the player left full screen this visit). */
    function fillForPlay() {
        if (touchDevice && !isFull() && !fillDeclined && !opts.sandboxed)
            enterFull(false);
    }
    const onFsChange = () => {
        // the browser's own way out (Esc, a swipe): back to the page, not left filling the window
        if (!fsElement() && real) {
            real = false;
            setFill(false);
        }
        syncLabels();
    };
    // pointerdown is not a gesture for full screen on a touch screen in every browser; the lift that follows it is
    const onLift = () => { if (wantReal)
        askReal(); };
    if (asApp() && !opts.sandboxed)
        setFill(true);
    // a phone held sideways shows little of the page: bring the game into view, clear of the site's bars
    else if (touchDevice && !opts.sandboxed)
        requestAnimationFrame(() => { try {
            stage.scrollIntoView({ block: 'center' });
        }
        catch { /* old browser */ } });
    // ---- the menu ------------------------------------------------------------------------------------------------
    function syncLabels() {
        const full = isFull();
        fullBtn.textContent = full ? 'Leave full screen' : 'Full screen';
        pFull.textContent = full ? 'Leave full screen' : 'Full screen';
        const snd = audio.muted ? 'Sound on' : 'Sound off';
        muteBtn.textContent = snd;
        pSound.textContent = audio.muted ? '🔇  Sound on' : '🔊  Sound off';
        pAgain.hidden = !(lastLog && screen === 'end');
        let cert = null;
        try {
            cert = inst?.certificate?.() ?? null;
        }
        catch { /* broken */ }
        pCert.hidden = !cert;
        if (cert)
            pCert.textContent = cert.label;
        pRestart.hidden = screen === 'title';
    }
    function openMenu() {
        if (loading || crashed)
            return;
        audio.wake();
        if (screen === 'play') {
            screen = 'paused';
            input.release();
        }
        syncLabels();
        panel.hidden = false;
    }
    function closeMenu(resume = true) {
        panel.hidden = true;
        if (resume && screen === 'paused')
            screen = 'play';
        canvas.focus({ preventScroll: true });
    }
    menuBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    menuBtn.addEventListener('click', () => (panel.hidden ? openMenu() : closeMenu()));
    panel.addEventListener('click', (e) => { if (e.target === panel)
        closeMenu(); });
    pResume.addEventListener('click', () => closeMenu());
    pSound.addEventListener('click', () => { toggleMute(); syncLabels(); });
    pFull.addEventListener('click', () => { if (isFull()) {
        fillDeclined = true;
        leaveFull();
    }
    else
        enterFull(true); closeMenu(); });
    pAgain.addEventListener('click', () => { closeMenu(false); watchAgain(); });
    pCert.addEventListener('click', () => { let c = null; try {
        c = inst?.certificate?.();
    }
    catch { /* broken */ } if (c)
        printCertificate(c); });
    pRestart.addEventListener('click', () => { closeMenu(false); audio.wake(); newPlay(); });
    turn.addEventListener('click', () => { uprightOk = true; root.classList.remove('gh-turning'); });
    crashAgain.addEventListener('click', () => {
        crashed = null;
        crashEl.hidden = true;
        if (own)
            newPlay();
        else {
            try {
                inst?.dispose?.();
            }
            catch { /* broken */ }
            inst = null;
            screen = 'title';
        }
    });
    crashReload.addEventListener('click', () => location.reload());
    // own-shell games (for non-readers) draw their own title: start at once, sound wakes on the first tap
    if (own)
        newPlay();
    // ---- input sources -------------------------------------------------------------------------------------------
    const inView = () => { const r = root.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; };
    function onKey(e, down) {
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable))
            return;
        if (!inView() || loading || crashed)
            return;
        if (!panel.hidden && down && e.code === 'Escape') {
            e.preventDefault();
            closeMenu();
            return;
        }
        // Esc leaves a fill the browser did not make (its own full screen handles Esc itself); in play it pauses first
        if (down && e.code === 'Escape' && filled() && !fsElement() && screen !== 'play' && screen !== 'paused') {
            e.preventDefault();
            leaveFull();
            return;
        }
        const acts = keys.get(e.code);
        const special = ['Enter', 'Escape', 'KeyP', 'KeyM', 'KeyR'].includes(e.code);
        if (!acts && !special)
            return;
        e.preventDefault();
        if (down)
            audio.wake();
        const playing = screen === 'play';
        if (acts && (playing || !down))
            for (const a of acts)
                input.set('key', a, down);
        if (!down || e.repeat)
            return;
        if (e.code === 'Enter' || (!playing && e.code === 'Space')) {
            closeMenu(false);
            confirm();
        }
        else if ((e.code === 'KeyP' || e.code === 'Escape') && (screen === 'play' || screen === 'paused'))
            togglePause();
        else if (e.code === 'KeyM')
            toggleMute();
        else if (e.code === 'KeyR' && screen === 'end')
            watchAgain();
        else if (!playing && acts && screen !== 'replay' && (own || screen !== 'end' || clock - endAt > 0.6)) {
            closeMenu(false);
            confirm();
        }
    }
    const kd = (e) => onKey(e, true);
    const ku = (e) => onKey(e, false);
    function toGame(e) {
        const r = canvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    }
    const pdown = (e) => {
        e.preventDefault();
        if (loading || crashed)
            return;
        audio.wake();
        canvas.focus({ preventScroll: true });
        // a game that starts at once (own shell) fills the screen on its first tap instead
        if (own && e.pointerType !== 'mouse')
            fillForPlay();
        if (screen === 'play' && (m.taps || own)) {
            const p = toGame(e);
            // the game's own buttons that need the tap itself (a camera, a microphone) come first, and stay out of the input
            if (inst?.uiTap?.(p.x, p.y))
                return;
            input.pointerDown(p.x, p.y);
            // keep the drag even when the finger leaves the picture
            try {
                canvas.setPointerCapture(e.pointerId);
            }
            catch { /* an old browser */ }
        }
        // the title can have its own buttons (a challenge to pick, say): a tap the game takes does not start the play
        else if (screen === 'title' && cart.titleTap) {
            const p = toGame(e);
            if (!cart.titleTap(p.x, p.y))
                confirm();
        }
        else if (screen !== 'play')
            confirm();
    };
    // drags on the picture (a game sees the finger's place and the fling when it lets go)
    const pmove = (e) => { if (screen === 'play') {
        const p = toGame(e);
        input.pointerMove(p.x, p.y);
    } };
    const pup = (e) => { const p = toGame(e); input.pointerUp(p.x, p.y); };
    // the touch pad: each finger holds the button it is on, and can slide from one to the next (◀ to ▶)
    const fingers = new Map();
    const holders = (a) => [...fingers.values()].filter((x) => x === a).length;
    const buttonOf = (a) => padButtons.find((b) => b.dataset.action === a);
    function padAt(x, y) {
        const hit = document.elementFromPoint(x, y)?.closest?.('.gh-pad button');
        return hit && padButtons.includes(hit) ? hit.dataset.action ?? null : null;
    }
    function finger(id, a) {
        const was = fingers.get(id) ?? null;
        if (was === a)
            return;
        if (a)
            fingers.set(id, a);
        else
            fingers.delete(id);
        if (was && holders(was) === 0) {
            buttonOf(was)?.classList.remove('on');
            input.set('touch', was, false);
        }
        if (a && holders(a) === 1) {
            buttonOf(a)?.classList.add('on');
            if (screen === 'play')
                input.set('touch', a, true);
            else if (was === null) {
                closeMenu(false);
                confirm();
            }
        }
    }
    const padDown = (e) => {
        const b = e.target.closest?.('button');
        if (!b)
            return;
        e.preventDefault();
        audio.wake();
        try {
            b.setPointerCapture(e.pointerId);
        }
        catch { /* an old browser */ }
        if (!loading && !crashed)
            finger(e.pointerId, b.dataset.action ?? null);
    };
    const padMove = (e) => { if (fingers.has(e.pointerId))
        finger(e.pointerId, padAt(e.clientX, e.clientY)); };
    const padUp = (e) => finger(e.pointerId, null);
    if (pad) {
        pad.addEventListener('pointerdown', padDown);
        pad.addEventListener('pointermove', padMove);
        pad.addEventListener('pointerup', padUp);
        pad.addEventListener('pointercancel', padUp);
        pad.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    function pollGamepad() {
        const now = readGamepad(m.actions);
        if (!now)
            return;
        for (const a of now)
            if (!padHeld.has(a)) {
                if (screen === 'play')
                    input.set('pad', a, true);
                else if (screen !== 'replay') {
                    closeMenu(false);
                    confirm();
                }
            }
        for (const a of padHeld)
            if (!now.has(a))
                input.set('pad', a, false);
        padHeld = now;
    }
    function pauseForAway() {
        input.release();
        for (const id of [...fingers.keys()])
            finger(id, null);
        if (screen === 'play' && !own)
            screen = 'paused';
    }
    const blur = () => pauseForAway();
    const vis = () => {
        hidden = document.hidden;
        if (hidden) {
            pauseForAway();
            audio.suspend();
            keepPlay();
        }
        else {
            audio.resume();
            last = performance.now();
        }
    };
    // closing the tab or leaving the page: keep the play as it stands (a play given up is worth seeing)
    const pagehide = () => keepPlay();
    function toggleMute() {
        audio.setMuted(!audio.muted);
        store.set('games.muted', audio.muted ? '1' : '0');
        syncLabels();
    }
    const onTurn = () => root.classList.toggle('gh-turning', turning());
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    window.addEventListener('pagehide', pagehide);
    document.addEventListener('pointerup', onLift, true);
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    upright?.addEventListener?.('change', onTurn);
    onTurn();
    certBtn.addEventListener('click', () => { let c = null; try {
        c = inst?.certificate?.();
    }
    catch { /* broken */ } if (c)
        printCertificate(c); });
    playsBtn.addEventListener('click', () => {
        keepPlay();
        const plays = readPlays(m.id);
        if (plays.length)
            downloadPlays(plays, `${m.id}-plays-${dayStamp()}.json`);
    });
    document.addEventListener('visibilitychange', vis);
    canvas.addEventListener('pointerdown', pdown);
    canvas.addEventListener('pointermove', pmove);
    canvas.addEventListener('pointerup', pup);
    canvas.addEventListener('pointercancel', pup);
    muteBtn.addEventListener('click', toggleMute);
    againBtn.addEventListener('click', watchAgain);
    fullBtn.addEventListener('click', () => { if (isFull()) {
        fillDeclined = true;
        leaveFull();
    }
    else
        enterFull(true); });
    syncLabels();
    // ---- sizing --------------------------------------------------------------------------------------------------
    function fit() {
        const r = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
    }
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    fit();
    // ---- the loop ------------------------------------------------------------------------------------------------
    function stepOnce() {
        if (!inst)
            return;
        let inp;
        if (screen === 'replay' && player) {
            inp = player.next();
        }
        else {
            // rounded as the log keeps it, so the play and its replay see the same numbers
            inp = asRecorded(input.take());
            recorder?.add(inp);
        }
        inst.step(inp);
        const st = inst.status();
        if (st.phase !== lastPhase) {
            if (st.phase !== 'play' && screen === 'play') {
                if (recorder) {
                    lastLog = recorder.log;
                }
                ended(st);
            }
            else if (st.phase !== 'play' && screen === 'replay') {
                // the replay reached the end it recorded: hold there a moment, then the card
                endAt = clock + 1.2;
            }
            lastPhase = st.phase;
        }
        if (screen === 'replay' && player?.done && clock > endAt) {
            screen = 'end';
            againBtn.hidden = false;
        }
    }
    /** The game threw: stop it, keep the play with the error, and show the card. */
    function crash(e) {
        if (crashed)
            return;
        crashed = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 300) : String(e).slice(0, 300);
        console.error(`[${m.id}] the game stopped:`, e);
        input.release();
        panel.hidden = true;
        keepPlay();
        playAt = ''; // kept once, with its error: starting again must not save it a second time without
        try {
            voice.cancel();
            audio.music.stop();
        }
        catch { /* sound is broken too */ }
        crashEl.hidden = false;
    }
    function frame(now) {
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        clock += dt;
        if (hidden || crashed)
            return;
        try {
            if (loading) {
                loadFrames++;
                // the first frames draw the game under the card, so pictures fetched on first draw are asked for too
                if ((loadFrames > 2 && assetsSettled()) || now - loadFrom > LOAD_MAX)
                    loading = false;
            }
            // the print button follows the game: there while it has a certificate to give
            const cert = inst?.certificate?.() ?? null;
            if (certBtn.hidden !== !cert)
                certBtn.hidden = !cert;
            if (cert && certBtn.textContent !== cert.label)
                certBtn.textContent = cert.label;
            if (!panel.hidden && screen === 'play')
                panel.hidden = true; // resumed by a key or a button
            if (!panel.hidden)
                syncLabels();
            pollGamepad();
            voice.pump();
            if (!loading && !turning() && (screen === 'play' || screen === 'replay')) {
                acc += dt;
                let n = 0;
                while (acc >= STEP && n < 8) {
                    acc -= STEP;
                    n++;
                    stepOnce();
                }
                if (n === 8)
                    acc = 0;
            }
            draw();
        }
        catch (e) {
            crash(e);
        }
    }
    raf = requestAnimationFrame(frame);
    // ---- drawing -------------------------------------------------------------------------------------------------
    function draw() {
        ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
        if (inst && screen !== 'title')
            inst.draw(ctx, clock);
        else {
            ctx.fillStyle = '#120c18';
            ctx.fillRect(0, 0, W, H);
            cart.drawTitle?.(ctx, clock);
        }
        ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
        const s = H / 720;
        if (loading) {
            drawLoading(s);
            return;
        }
        if (own) {
            if (screen === 'paused')
                card(ctx, W, H, '❚❚', [], '#ffd04a', 'tap', clock, 0.4);
            return;
        }
        const tap = touchDevice;
        if (screen === 'title') {
            const how = (tap && m.howToTouch) || m.howTo || [];
            card(ctx, W, H, m.title.toUpperCase(), [m.tagline, '', ...how], '#ffd04a', tap ? 'Tap to start' : 'Press Enter or tap to start', clock, cart.drawTitle ? 0.4 : 0.55);
            ctx.font = `500 ${Math.round(16 * s)}px system-ui, sans-serif`;
            ctx.fillStyle = 'rgba(255,255,255,.75)';
            ctx.textAlign = 'center';
            ctx.fillText(tap ? `${m.designedBy}  ·  ❚❚ for sound and full screen` : `${m.designedBy}  ·  M turns the sound off  ·  gamepads work too`, W / 2, H - 24 * s);
            if (best !== null) {
                ctx.font = `600 ${Math.round(20 * s)}px system-ui, sans-serif`;
                ctx.fillStyle = '#8ff7ff';
                ctx.fillText(`Your best: ${fmtBest(best)}`, W / 2, H - 56 * s);
            }
        }
        else if (screen === 'paused') {
            card(ctx, W, H, 'Paused', [tap ? 'Tap to keep going.' : 'Press P or Enter to keep going.'], '#ffd04a', null, clock);
        }
        else if (screen === 'end' && endStatus) {
            const won = endStatus.phase === 'won';
            const lines = [...(endStatus.lines || [])];
            if (won && best !== null)
                lines.push(best === (m.best === 'score' ? endStatus.score : endStatus.time) ? 'That is your best yet!' : `Your best: ${fmtBest(best)}`);
            const foot = tap ? (won ? 'Tap to play again' : 'Tap to try again') : (won ? 'Press Enter or tap to play again' : 'Press Enter or tap to try again');
            card(ctx, W, H, endStatus.title || (won ? 'YOU WIN!' : 'OH NO!'), lines, won ? '#ffd04a' : '#ff8a5a', clock - endAt > 0.6 ? foot : null, clock);
            if (lastLog) {
                ctx.font = `600 ${Math.round(18 * s)}px system-ui, sans-serif`;
                ctx.fillStyle = 'rgba(255,255,255,.8)';
                ctx.textAlign = 'center';
                ctx.fillText(tap ? '❚❚  watch that again' : 'R  watch that again', W / 2, H - 30 * s);
            }
        }
        else if (screen === 'replay') {
            ctx.fillStyle = 'rgba(0,0,0,.55)';
            roundRect(ctx, W / 2 - 210 * s, 14 * s, 420 * s, 44 * s, 12 * s);
            ctx.fill();
            outlined(ctx, tap ? '▶ Watching your play · tap to stop' : '▶ Watching your play · Enter to stop', W / 2, 44 * s, `800 ${Math.round(20 * s)}px system-ui, sans-serif`, '#ffffff');
        }
    }
    function drawLoading(s) {
        ctx.fillStyle = '#120c18';
        ctx.fillRect(0, 0, W, H);
        outlined(ctx, m.title, W / 2, H * 0.42, `900 ${Math.round(64 * s)}px system-ui, sans-serif`, '#ffd04a');
        const bw = 420 * s, bx = W / 2 - bw / 2, by = H * 0.52;
        ctx.fillStyle = 'rgba(255,255,255,.15)';
        roundRect(ctx, bx, by, bw, 18 * s, 9 * s);
        ctx.fill();
        ctx.fillStyle = '#ffd04a';
        roundRect(ctx, bx, by, Math.max(18 * s, bw * assetProgress()), 18 * s, 9 * s);
        ctx.fill();
        ctx.font = `600 ${Math.round(20 * s)}px system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.textAlign = 'center';
        ctx.fillText('Getting the pictures and voices ready…', W / 2, by + 56 * s);
    }
    function fmtBest(v) { return m.best === 'score' ? String(v) : clockText(v); }
    // a handle for checking the game from the browser console on the dev server
    const dev = /localhost$/.test(location.hostname) || location.hostname === '127.0.0.1';
    if (dev) {
        window.__game = {
            cart, get instance() { return inst; }, get screen() { return screen; }, get loading() { return loading; }, get crashed() { return crashed; },
            start: (cp = false) => newPlay(cp),
            steps(n, held = []) { for (let i = 0; i < n; i++) {
                for (const a of held)
                    input.set('key', a, true);
                stepOnce();
            } for (const a of held)
                input.set('key', a, false); },
        };
    }
    return {
        get instance() { return inst; },
        destroy() {
            keepPlay();
            cancelAnimationFrame(raf);
            leaveFull();
            window.removeEventListener('pagehide', pagehide);
            ro.disconnect();
            window.removeEventListener('keydown', kd);
            window.removeEventListener('keyup', ku);
            window.removeEventListener('blur', blur);
            document.removeEventListener('visibilitychange', vis);
            document.removeEventListener('pointerup', onLift, true);
            document.removeEventListener('fullscreenchange', onFsChange);
            document.removeEventListener('webkitfullscreenchange', onFsChange);
            upright?.removeEventListener?.('change', onTurn);
            try {
                inst?.dispose?.();
            }
            catch { /* broken */ }
            inst = null;
            voice.cancel();
            audio.close();
            root.innerHTML = '';
            root.classList.remove('gh', 'gh-wide', 'gh-turning');
            if (dev)
                delete window.__game;
        },
    };
}
function el(tag, cls) { const e = document.createElement(tag); if (cls)
    e.className = cls; return e; }
function button(label) { const b = el('button', 'tc-btn gh-btn'); b.type = 'button'; b.textContent = label; return b; }
function menuButton(label) { const b = el('button', 'gh-mbtn'); b.type = 'button'; b.textContent = label; return b; }
const CSS = `
.gh { width: 100%; max-width: calc((100vh - 260px) * var(--gh-aspect, 1.7778)); max-width: calc((100dvh - 260px) * var(--gh-aspect, 1.7778)); min-width: min(100%, 320px); margin: 0 auto; }
.gh-stage { position: relative; background: #120c18; border-radius: 10px; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
.gh-canvas { display: block; width: 100%; height: auto; outline: none; cursor: pointer; }
.gh-pad { display: none; padding: 10px 28px 12px; justify-content: space-between; align-items: flex-end; gap: 12px; pointer-events: none; }
.gh-side { display: flex; gap: clamp(8px, 1.6vmin, 14px); align-items: flex-end; }
.gh-right { display: grid; grid-template-columns: repeat(2, auto); }
.gh-pad button { pointer-events: auto; width: clamp(56px, 12vmin, 96px); height: clamp(56px, 12vmin, 96px); border-radius: 50%; border: 2px solid rgba(255,255,255,.55); background: rgba(20,12,24,.55); color: #fff; font: 700 clamp(13px, 2.4vmin, 19px) system-ui, sans-serif; touch-action: none; padding: 0; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.gh-pad button.on { background: rgba(255,208,74,.6); transform: scale(.94); }
@media (pointer: coarse) { .gh-pad { display: flex; } }
.gh-stage:fullscreen, .gh-stage.gh-fill { width: 100vw; height: 100vh; height: 100dvh; border-radius: 0; display: flex; align-items: center; justify-content: center; }
.gh-stage.gh-fill { position: fixed; inset: 0; z-index: 2147483000; }
.gh-stage:fullscreen .gh-canvas, .gh-stage.gh-fill .gh-canvas { width: min(100vw, calc(100vh * var(--gh-aspect, 1.7778))); width: min(100vw, calc(100dvh * var(--gh-aspect, 1.7778))); }
.gh-stage:fullscreen .gh-pad, .gh-stage.gh-fill .gh-pad { position: absolute; inset: auto 0 0 0; padding: 10px max(28px, calc(env(safe-area-inset-right) + 16px)) max(22px, calc(env(safe-area-inset-bottom) + 12px)) max(28px, calc(env(safe-area-inset-left) + 16px)); }
html.gh-filling, html.gh-filling body { overflow: hidden; overscroll-behavior: none; }
.gh-menu { position: absolute; top: max(8px, env(safe-area-inset-top)); right: max(8px, env(safe-area-inset-right)); z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 2px solid rgba(255,255,255,.5); background: rgba(20,12,24,.5); color: #fff; font: 700 15px system-ui, sans-serif; padding: 0; opacity: .75; touch-action: manipulation; }
.gh-menu:hover, .gh-menu:focus-visible { opacity: 1; }
.gh-panel, .gh-crash, .gh-turn { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
.gh-panel { z-index: 4; background: rgba(10,6,14,.55); touch-action: manipulation; }
.gh-panel[hidden], .gh-crash[hidden] { display: none; }
.gh-panel-box { display: grid; gap: 10px; min-width: min(300px, 80%); padding: 18px; border-radius: 16px; background: rgba(28,18,34,.95); border: 1px solid rgba(255,208,74,.45); }
@media (max-height: 440px) { .gh-panel-box { grid-template-columns: 1fr 1fr; } }
.gh-panel-box { max-height: 92%; overflow: auto; }
.gh-mbtn { min-height: 48px; padding: 10px 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,.3); background: #2a2030; color: #f3e6c8; font: 700 18px system-ui, sans-serif; touch-action: manipulation; cursor: pointer; }
.gh-mbtn:first-child { background: #ffd04a; color: #1a1020; border-color: #ffd04a; }
.gh-mbtn[hidden] { display: none; }
.gh-crash { z-index: 6; flex-direction: column; gap: 12px; padding: 16px; background: rgba(10,6,14,.92); color: #fff; text-align: center; font: 500 16px system-ui, sans-serif; }
.gh-crash b { font-size: clamp(17px, 4.5vmin, 26px); color: #ffd04a; }
.gh-crash .gh-mbtn { min-height: 40px; padding: 6px 16px; font-size: 15px; }
.gh-turn { z-index: 5; display: none; flex-direction: column; gap: 8px; background: rgba(10,6,14,.94); color: #fff; text-align: center; font: 500 15px system-ui, sans-serif; touch-action: manipulation; }
.gh-turn b { font-size: 24px; color: #ffd04a; }
.gh-turn-icon { font-size: 48px; }
.gh.gh-turning .gh-turn { display: flex; }
.gh-bar { display: flex; gap: 8px; justify-content: center; margin-top: 10px; flex-wrap: wrap; }
.gh-btn[hidden] { display: none; }
`;
function injectStyle() {
    if (document.getElementById('gh-style'))
        return;
    const s = document.createElement('style');
    s.id = 'gh-style';
    s.textContent = CSS;
    document.head.append(s);
}
