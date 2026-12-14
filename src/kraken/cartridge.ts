/**
 * Inky the Kraken as a cartridge for the shared engine (27 November 2026). The game draws its own title and end
 * (shell 'own'): the player is five and does not read, so everything is a big button, a pointing hand and the
 * narrator's voice. The host gives it the canvas, the loop, taps, sound and full screen.
 *
 * The variant (28 November): 'unlocked' when this browser's sticker book already holds a crown, so the stormy sea and
 * Inky's Sea are open from the title. It goes into every saved play, so a play that went to the storm replays there
 * even where the book is empty (the report, the tests).
 */
import type { Cartridge } from '../engine/types.ts';
import { H, VOICE_IDS, W, makeKraken } from './game.ts';
import { lineText, type LineId } from './lines.ts';
import { dailyPick } from '../engine/daily.ts';
import { DAYS } from './game.ts';
import { loadBook } from './stickers.ts';

const cartridge: Cartridge = {
  meta: {
    id: 'kraken',
    title: 'Inky the Kraken',
    tagline: 'Throw the sailors off the ships, squirt ink at the giant crab, win the crown, then brave the stormy sea and its giant shark.',
    designedBy: 'Designed by a five-year-old game maker',
    width: W,
    height: H,
    shell: 'own',
    taps: true,
    actions: [],
    best: 'time',
  },
  sounds: ['splash-1', 'splash-2', 'splash-3', 'coins-1', 'coins-2', 'steel-1', 'steel-2'],
  voice: { ids: VOICE_IDS, text: (id) => lineText(id as LineId) },
  // the sticker book's crown (the stormy sea open), the voyage's next sea, and today's surprise (engine/daily.ts)
  variant: () => { const b = loadBook(); return [b.wins > 0 ? 'unlocked' : '', `stop=${b.stop}`, `day=${dailyPick('kraken', DAYS)}`].filter(Boolean).join('|'); },
  create: (svc, opts) => makeKraken(svc, opts),
};
export default cartridge;
