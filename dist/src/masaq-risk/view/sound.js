/**
 * Web Audio soundscape, tactile UI foley, adaptive 2-state chamber score, and voiced narration
 * for Masaq's Reach — Sovereign Australia.
 *
 * Uses @thorp/games/engine/audio (GameAudio + shared limiter + Music sequencer).
 * Zero network fetches inside the sandboxed iframe: optional shared MP3 samples arrive from the
 * host via postMessage (`ingestSoundPack`), and every cue degrades cleanly to Web Audio synth.
 */
import { GameAudio } from '../../engine/audio.js';
/** Contemplative Portolan chart chamber score (D Dorian, 76 BPM). */
const CALM_SCORE = {
    bpm: 76,
    tracks: [
        {
            kind: 'melody',
            wave: 'triangle',
            vol: 0.055,
            steps: 'D4 . . . A4 . F4 . E4 - . . C4 . . . ' +
                'D4 . . . F4 . A4 . G4 - . . E4 . . . ' +
                'A3 . . . E4 . G4 . F4 - . . D4 . . . ' +
                'C4 . . . E4 . G4 . D4 - - . . . . .',
        },
        {
            kind: 'melody',
            wave: 'sine',
            vol: 0.06,
            steps: 'D2 - - - - - - - C2 - - - - - - - ' +
                'A2 - - - - - - - G2 - - - - - - - ' +
                'F2 - - - - - - - G2 - - - - - - - ' +
                'A2 - - - C3 - - - D2 - - - - - - -',
        },
    ],
};
/** Geopolitical crisis pulse (D minor, 96 BPM) for high US dependency, grid stress, or haggling. */
const TENSE_SCORE = {
    bpm: 96,
    tracks: [
        {
            kind: 'melody',
            wave: 'triangle',
            vol: 0.065,
            steps: 'D4 . F4 . A4 . G4 . F4 . E4 . D4 . . . ' +
                'C4 . E4 . G4 . F4 . E4 . D4 . C#4 . . . ' +
                'D4 . A4 . Bb4 . A4 . G4 . F4 . E4 . . . ' +
                'A3 . C#4 . E4 . G4 . F4 - . . D4 . . .',
        },
        {
            kind: 'melody',
            wave: 'sine',
            vol: 0.075,
            steps: 'D2 . . D2 . . D2 . C2 . . C2 . . C2 . ' +
                'Bb2 . . Bb2 . . Bb2 . A2 . . A2 . . A2 .',
        },
        {
            kind: 'drums',
            vol: 0.05,
            steps: 'k . . . . . h . k . . . s . h .',
        },
    ],
};
export class MasaqSound {
    audio;
    decoded = new Map();
    pendingRaw = new Map();
    mood = 'calm';
    woken = false;
    voiceEnabled = false;
    constructor(opts = {}) {
        this.audio = new GameAudio({ headless: opts.headless });
        this.audio.muted = Boolean(opts.muted);
        this.voiceEnabled = Boolean(opts.voice);
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden)
                    this.audio.suspend();
                else if (!this.audio.muted)
                    this.audio.resume();
            });
        }
    }
    get muted() {
        return this.audio.muted;
    }
    /** Wake Web Audio on the first user gesture and start the adaptive chamber score. */
    wake() {
        if (this.audio.headless)
            return;
        this.audio.wake();
        if (!this.woken) {
            this.woken = true;
            this.decodePending();
            if (!this.audio.muted && this.mood !== 'off') {
                this.applyMood(this.mood);
            }
        }
    }
    /** Receive optional MP3 ArrayBuffers streamed by MasaqRiskFrame.tsx over postMessage. */
    ingestSoundPack(pack) {
        for (const [key, buf] of Object.entries(pack)) {
            if (buf && buf.byteLength > 0)
                this.pendingRaw.set(key, buf);
        }
        if (this.audio.ctx)
            this.decodePending();
    }
    decodePending() {
        const ctx = this.audio.ctx;
        if (!ctx || this.pendingRaw.size === 0)
            return;
        for (const [key, buf] of this.pendingRaw.entries()) {
            this.pendingRaw.delete(key);
            void ctx
                .decodeAudioData(buf.slice(0))
                .then((decoded) => this.decoded.set(key, decoded))
                .catch(() => {
                /* synth fallback handles missing/undecodable buffers */
            });
        }
    }
    playSample(key, gain = 0.25, rate = 1) {
        const buf = this.decoded.get(key);
        if (!buf)
            return false;
        return Boolean(this.audio.playBuffer(buf, { gain, rate }));
    }
    setMuted(m) {
        this.audio.setMuted(m);
        if (m) {
            this.audio.music.stop();
        }
        else if (this.woken && this.mood !== 'off') {
            this.applyMood(this.mood);
        }
    }
    setVoiceEnabled(v) {
        this.voiceEnabled = v;
        if (!v && typeof window !== 'undefined') {
            window.speechSynthesis?.cancel();
        }
    }
    setMood(next) {
        if (next === this.mood)
            return;
        this.mood = next;
        if (this.woken && !this.audio.muted) {
            this.applyMood(next);
        }
    }
    applyMood(mood) {
        if (mood === 'off') {
            this.audio.music.stop();
        }
        else if (mood === 'tense') {
            this.audio.music.play(TENSE_SCORE, 0.26);
        }
        else {
            this.audio.music.play(CALM_SCORE, 0.22);
        }
    }
    play(cue) {
        if (this.audio.headless || this.audio.muted)
            return;
        this.wake();
        const a = this.audio;
        const jitter = 0.97 + Math.random() * 0.06;
        switch (cue) {
            case 'select':
                a.tone(540 * jitter, 0.055, 'sine', 0.06, 1.12);
                a.tone(810 * jitter, 0.045, 'triangle', 0.025, 1.04, 0.015);
                break;
            case 'tab':
                a.noise(0.045, 0.045, 1600);
                a.tone(420, 0.04, 'triangle', 0.03, 1.08);
                break;
            case 'energy':
                a.tone(110, 0.34, 'sine', 0.09, 1.5);
                a.jingle([
                    [392, 0.07],
                    [494, 0.07],
                    [587, 0.14],
                ], 'triangle', 0.07);
                break;
            case 'datacentre':
                this.playSample('hammer-1', 0.18, 1.15);
                a.jingle([
                    [523, 0.055],
                    [659, 0.055],
                    [784, 0.055],
                    [1046, 0.14],
                ], 'sine', 0.065);
                break;
            case 'deal':
                this.playSample('coins-1', 0.22, jitter);
                a.tone(440, 0.09, 'triangle', 0.07);
                a.tone(659, 0.16, 'triangle', 0.07, 0, 0.07);
                break;
            case 'treaty':
                this.playSample('bell-1', 0.22, 0.92);
                a.tone(130, 0.16, 'sine', 0.14, 0.7);
                a.jingle([
                    [523, 0.09],
                    [659, 0.09],
                    [784, 0.12],
                    [1046, 0.26],
                ], 'triangle', 0.08);
                break;
            case 'policy':
                a.tone(145, 0.11, 'sine', 0.13, 0.68);
                a.noise(0.05, 0.06, 900);
                a.tone(587, 0.16, 'triangle', 0.06, 0, 0.06);
                break;
            case 'haggle_tick':
                a.tone(720 * jitter, 0.04, 'triangle', 0.055, 0.85);
                break;
            case 'patience_low':
                a.tone(311, 0.12, 'sawtooth', 0.045);
                a.tone(293, 0.18, 'sawtooth', 0.045, 0, 0.11);
                break;
            case 'collapse':
                this.playSample('drum-1', 0.3, 0.78);
                a.jingle([
                    [330, 0.12],
                    [277, 0.12],
                    [220, 0.32],
                ], 'sawtooth', 0.06);
                break;
            case 'offer_alert':
                this.playSample('bell-1', 0.24, 0.75);
                a.tone(293, 0.24, 'triangle', 0.07);
                a.tone(415, 0.32, 'triangle', 0.065, 0, 0.14);
                break;
            case 'shock':
                this.playSample('drum-1', 0.34, 0.85);
                a.noise(0.26, 0.09, 420);
                a.tone(110, 0.36, 'sawtooth', 0.07, 0.65);
                break;
            case 'model':
                this.playSample('bell-1', 0.2, 1.12);
                a.jingle([
                    [440, 0.08],
                    [554, 0.08],
                    [659, 0.08],
                    [880, 0.26],
                ], 'sine', 0.08);
                break;
            case 'undo':
                a.tone(520, 0.07, 'sine', 0.06, 0.72);
                a.tone(380, 0.09, 'sine', 0.05, 0.82, 0.055);
                break;
            case 'end_turn':
                a.tone(330, 0.08, 'triangle', 0.065);
                a.tone(440, 0.13, 'triangle', 0.065, 0, 0.07);
                break;
            case 'victory':
                this.playSample('bell-1', 0.24, 1.0);
                a.jingle([
                    [523, 0.11],
                    [659, 0.11],
                    [784, 0.11],
                    [1046, 0.14],
                    [1318, 0.36],
                ], 'triangle', 0.09);
                break;
            case 'defeat':
                this.playSample('drum-1', 0.3, 0.7);
                a.jingle([
                    [392, 0.16],
                    [349, 0.16],
                    [311, 0.18],
                    [261, 0.42],
                ], 'sine', 0.085);
                break;
        }
    }
    /** Speak a short dispatch or envoy pitch with automatic music/SFX ducking. */
    speak(text, accent = 'au') {
        if (this.audio.headless || this.audio.muted || !this.voiceEnabled)
            return;
        if (typeof window === 'undefined' || !('speechSynthesis' in window))
            return;
        const clean = text.replace(/[“”"']/g, '').trim();
        if (!clean)
            return;
        try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(clean);
            u.lang = accent === 'au' ? 'en-AU' : 'en-US';
            u.rate = accent === 'au' ? 0.96 : 1.02;
            const voices = window.speechSynthesis.getVoices?.() || [];
            const match = voices.find((v) => v.lang.toLowerCase().startsWith(accent === 'au' ? 'en-au' : 'en-us')) ||
                voices.find((v) => v.lang.toLowerCase().startsWith('en'));
            if (match)
                u.voice = match;
            const estSec = Math.max(1.8, Math.min(9, clean.length * 0.065));
            this.audio.duck(estSec);
            window.speechSynthesis.speak(u);
        }
        catch {
            /* ignore speech errors */
        }
    }
}
