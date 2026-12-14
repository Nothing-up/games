/**
 * Drake's World: music (RTS review item 9, 26 November), made in code like every other sound in the game. Nothing is
 * fetched or sampled, so nothing needs a licence: the tunes are of Drake's own time and long out of copyright, and
 * the instruments are a few oscillators.
 *
 * - At peace: "Greensleeves" (registered in London in 1580, the year Drake came home round the world), a recorder
 *   over a plucked lute with a bass on the strong beats.
 * - Under fire: a fife-and-tabor march, a fixed tune in D dorian over a side drum, until the fighting dies down.
 *
 * Notes are scheduled a little ahead on the audio clock (the usual Web Audio look-ahead), so the beat holds steady
 * however busy the game loop is.
 */
import { out } from './audio.js';
// semitone names round A4: A=0 B=2 C=3 D=5 E=7 F=8 F#=9 G=10 G#=11 a=12; below A4 negative
const A = 0, B = 2, C = 3, D = 5, E = 7, F = 8, Fs = 9, G = 10, Gl = -2, Gsl = -1, El = -5;
// Greensleeves in A minor, 6/8, eight bars of verse then eight of refrain. Lengths in eighths (a sixteenth is 0.5).
// Each part starts on its first full bar and ends with the pickup note of the next, so the bars line up.
const VERSE = [
    [C, 2], [D, 1], [E, 1.5], [F, 0.5], [E, 1], [D, 2], [B, 1], [Gl, 1.5], [A, 0.5], [B, 1],
    [C, 2], [A, 1], [A, 1.5], [Gsl, 0.5], [A, 1], [B, 2], [Gsl, 1], [El, 2], [A, 1],
    [C, 2], [D, 1], [E, 1.5], [F, 0.5], [E, 1], [D, 2], [B, 1], [Gl, 1.5], [A, 0.5], [B, 1],
    [C, 1.5], [B, 0.5], [A, 1], [Gsl, 1.5], [-3, 0.5], [Gsl, 1], [A, 3], [null, 2], [A, 1],
];
const REFRAIN = [
    [G, 3], [G, 1.5], [Fs, 0.5], [E, 1], [D, 2], [B, 1], [Gl, 1.5], [A, 0.5], [B, 1],
    [C, 2], [A, 1], [A, 1.5], [Gsl, 0.5], [A, 1], [B, 2], [Gsl, 1], [El, 3],
    [G, 3], [G, 1.5], [Fs, 0.5], [E, 1], [D, 2], [B, 1], [Gl, 1.5], [A, 0.5], [B, 1],
    [C, 1.5], [B, 0.5], [A, 1], [Gsl, 1.5], [-3, 0.5], [Gsl, 1], [A, 3], [null, 2], [A, 1],
];
// the lute's bass, one root a bar (6 eighths): verse then refrain
const VERSE_BASS = [A, Gl, A, El, A, Gl, El, A].map((r) => r - 24);
const REFRAIN_BASS = [C, Gl, A, El, C, Gl, El, A].map((r) => r - 24);
// the march: D dorian, 2/4 in eighths, eight bars
const MARCH = [
    [D, 1], [F, 1], [A + 12, 1], [F, 1], [G, 1], [E, 1], [D, 2],
    [D, 1], [E, 1], [F, 1], [G, 1], [A + 12, 2], [null, 2],
    [A + 12, 1], [C + 12, 1], [B + 12, 1], [A + 12, 1], [G, 1], [F, 1], [E, 2],
    [F, 1], [E, 1], [D, 1], [C, 1], [D, 3], [null, 1],
];
const MARCH_BASS = [D - 24, D - 24, A - 24, D - 24, D - 24, C - 24, A - 24, D - 24];
const hz = (semi) => 440 * Math.pow(2, semi / 12);
let on = true;
let mood = 'calm';
let bus = null;
let timer = 0;
let nextAt = 0; // audio-clock time of the next note
let idx = 0; // position in the current tune
let tune = null;
let beat = 0; // eighths played in this tune (for the bass and the drum)
function voice(c, kind, f, t, dur) {
    if (!bus)
        return;
    const g = c.createGain();
    g.connect(bus);
    if (kind === 'lute' || kind === 'bass') {
        // a pluck: bright at the start, dying away
        const o = c.createOscillator(), o2 = c.createOscillator();
        o.type = 'triangle';
        o2.type = 'sine';
        o.frequency.value = f;
        o2.frequency.value = f * 2;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(kind === 'bass' ? 900 : 2600, t);
        lp.frequency.exponentialRampToValueAtTime(400, t + dur);
        const v = kind === 'bass' ? 0.11 : 0.06;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.3, dur * 1.4));
        const g2 = c.createGain();
        g2.gain.value = 0.3;
        o.connect(lp);
        o2.connect(g2);
        g2.connect(lp);
        lp.connect(g);
        o.start(t);
        o2.start(t);
        o.stop(t + dur * 1.5 + 0.05);
        o2.stop(t + dur * 1.5 + 0.05);
        return;
    }
    // a wind voice: a soft attack, a little breath and vibrato
    const o = c.createOscillator();
    o.type = kind === 'fife' ? 'triangle' : 'sine';
    o.frequency.value = f;
    const vib = c.createOscillator(), vg = c.createGain();
    vib.frequency.value = 5.2;
    vg.gain.value = f * 0.006;
    vib.connect(vg);
    vg.connect(o.frequency);
    const v = kind === 'fife' ? 0.05 : 0.07;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.04);
    g.gain.setValueAtTime(v, t + Math.max(0.05, dur - 0.06));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    o.start(t);
    vib.start(t);
    o.stop(t + dur + 0.02);
    vib.stop(t + dur + 0.02);
}
function tabor(c, t, accent) {
    if (!bus)
        return;
    const len = Math.floor(c.sampleRate * 0.12);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++)
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.value = accent ? 0.09 : 0.045;
    src.connect(bp);
    bp.connect(g);
    g.connect(bus);
    src.start(t);
    const o = c.createOscillator(), og = c.createGain();
    o.frequency.setValueAtTime(accent ? 140 : 180, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    og.gain.setValueAtTime(accent ? 0.09 : 0.04, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(og);
    og.connect(bus);
    o.start(t);
    o.stop(t + 0.16);
}
function pickTune(m) {
    // the calm tune alternates verse and refrain; the march repeats
    if (m === 'battle')
        return { notes: MARCH, bass: MARCH_BASS, eighth: 0.17, mood: m };
    const refrain = tune?.mood === 'calm' && tune.notes === VERSE;
    return refrain ? { notes: REFRAIN, bass: REFRAIN_BASS, eighth: 0.29, mood: m } : { notes: VERSE, bass: VERSE_BASS, eighth: 0.29, mood: m };
}
function schedule() {
    const o = out();
    if (!o || !on)
        return;
    const c = o.ctx;
    // o.master is the music's own volume (view/audio.ts), which dips under speech
    if (!bus) {
        bus = c.createGain();
        bus.gain.value = 0.55;
        bus.connect(o.master);
    }
    if (nextAt < c.currentTime)
        nextAt = c.currentTime + 0.1;
    while (nextAt < c.currentTime + 0.6) {
        if (!tune || idx >= tune.notes.length || (tune.mood !== mood && beat % (tune.mood === 'battle' ? 4 : 6) === 0)) {
            // change tune only at the end of one, or on a bar line when the mood has changed
            if (tune && idx < tune.notes.length && tune.mood !== mood)
                nextAt += tune.eighth * 2; // a breath between
            tune = pickTune(mood);
            idx = 0;
            beat = 0;
        }
        const [semi, len] = tune.notes[idx++];
        const t = nextAt, dur = len * tune.eighth;
        const bar = tune.mood === 'battle' ? 4 : 6;
        // the bass and the drum fall on the beats inside this note
        for (let b = Math.ceil(beat - 1e-6); b < beat + len - 1e-6; b++) {
            const bt = t + (b - beat) * tune.eighth;
            if (tune.mood === 'battle') {
                tabor(c, bt, b % bar === 0);
                if (b % 2 === 0)
                    voice(c, 'bass', hz(tune.bass[Math.floor(b / bar) % tune.bass.length]), bt, tune.eighth * 1.6);
            }
            else if (b % 3 === 0)
                voice(c, b % bar === 0 ? 'bass' : 'lute', hz(tune.bass[Math.floor(b / bar) % tune.bass.length] + (b % bar === 0 ? 0 : 19)), bt, tune.eighth * 2.6);
        }
        if (semi !== null)
            voice(c, tune.mood === 'battle' ? 'fife' : 'recorder', hz(semi), t, dur * 0.95);
        beat += len;
        nextAt += dur;
    }
}
/** Start the music (after the first click: browsers allow no sound before one). */
export function startMusic() {
    if (timer)
        return;
    timer = window.setInterval(schedule, 120);
    schedule();
}
/** Peace or battle: the music changes at the next bar line. */
export function setMood(m) { mood = m; }
export function musicOn() { return on; }
export function setMusicOn(v) {
    on = v;
    if (bus)
        bus.gain.value = v ? 0.55 : 0;
    if (v) {
        nextAt = 0;
        startMusic();
    }
}
