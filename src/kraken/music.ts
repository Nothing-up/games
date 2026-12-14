/**
 * Inky's music, made in code for the shared engine's sequencer (engine/audio.ts Music): sixteenth-note steps, a
 * note name or '.' for a rest and '-' to hold.
 *
 *   DEEP   under the ships: slow and spooky but friendly, A minor, a plodding bass and a music-box tune
 *   CRAB   the giant crab: faster, with drums and a snapping low riff, so the boss arrives with a change of mood
 *   CROWN  after the win: bright C major, the same tune turned happy
 *   STORM  the stormy night sea: D minor, rolling bass like big waves, a wind-like high line
 *   SHARK  the giant shark: a low two-note pulse that creeps faster, with toms, so you hear it coming
 */
import type { Song } from '../engine/audio.ts';

export const DEEP: Song = {
  bpm: 84,
  tracks: [
    { kind: 'melody', wave: 'triangle', vol: 0.32, steps: `
      A2 - - - . . E2 - A2 - - - . . G2 -   F2 - - - . . C2 - F2 - - - . . E2 -
      D2 - - - . . A1 - D2 - - - . . F2 -   E2 - - - . . B1 - E2 - - - G#2 - - -` },
    { kind: 'melody', wave: 'sine', vol: 0.16, steps: `
      . . . . A4 - C5 - E5 - - - D5 - C5 -   . . . . A4 - C5 - F5 - - - E5 - C5 -
      . . . . D5 - F5 - A5 - - - G5 - F5 -   E5 - - - D5 - - - B4 - - - G#4 - - -` },
    { kind: 'melody', wave: 'sine', vol: 0.07, steps: `
      . . E6 . . . . . . . . . . . . .   . . F6 . . . . . . . . . . . . .
      . . A5 . . . . . . . . . . . . .   . . B5 . . . . . . . . . . . . .` },
  ],
};

export const CRAB: Song = {
  bpm: 132,
  tracks: [
    { kind: 'melody', wave: 'sawtooth', vol: 0.13, steps: `
      E2 . E2 . G2 . E2 . A2 . G2 . E2 . D2 .   E2 . E2 . G2 . E2 . B2 . A2 . G2 . F#2 .` },
    { kind: 'melody', wave: 'square', vol: 0.06, steps: `
      E4 - . E4 . . G4 - . . A4 - G4 - E4 -   E4 - . E4 . . G4 - . . B4 - A4 - F#4 -` },
    { kind: 'drums', vol: 0.5, steps: `
      k . h . s . h . k k h . s . h h   k . h . s . h . k . h k s . s s` },
  ],
};

export const CROWN: Song = {
  bpm: 116,
  tracks: [
    { kind: 'melody', wave: 'triangle', vol: 0.3, steps: `
      C3 - - - G2 - - - A2 - - - E2 - - -   F2 - - - C3 - - - G2 - - - G2 - - -` },
    { kind: 'melody', wave: 'triangle', vol: 0.2, steps: `
      C5 - E5 - G5 - - - A5 - G5 - E5 - - -   F5 - A5 - G5 - E5 - D5 - - - G5 - - -` },
    { kind: 'drums', vol: 0.3, steps: `
      k . h . s . h . k . h . s . h .   k . h . s . h . k . h h s . s .` },
  ],
};

export const STORM: Song = {
  bpm: 100,
  tracks: [
    { kind: 'melody', wave: 'triangle', vol: 0.3, steps: `
      D2 - A1 - D2 - F2 - E2 - A1 - E2 - G2 -   F2 - C2 - F2 - A2 - E2 - A1 - C#2 - E2 -` },
    { kind: 'melody', wave: 'sine', vol: 0.14, steps: `
      . . D5 - - - F5 - E5 - - - D5 - A4 -   . . F5 - - - A5 - G5 - - - E5 - C#5 -` },
    { kind: 'drums', vol: 0.32, steps: `
      k . . . h . . . k . k . h . . .   k . . . h . . . k . k . h . s .` },
  ],
};

export const SHARK: Song = {
  bpm: 140,
  tracks: [
    { kind: 'melody', wave: 'sawtooth', vol: 0.14, steps: `
      E2 . . . F2 . . . E2 . . . F2 . . .   E2 . F2 . E2 . F2 . E2 F2 E2 F2 E2 F2 E2 F2` },
    { kind: 'melody', wave: 'square', vol: 0.05, steps: `
      . . . . . . . . B4 - - - C5 - - -   . . . . . . . . B4 - C5 - D5 - E5 -` },
    { kind: 'drums', vol: 0.45, steps: `
      k . . . k . . . k . . . k . s .   k . k . k . k . k k s . k k s s` },
  ],
};
