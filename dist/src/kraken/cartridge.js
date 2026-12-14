import { H, VOICE_IDS, W, makeKraken } from './game.js';
import { lineText } from './lines.js';
import { dailyPick } from '../engine/daily.js';
import { DAYS } from './game.js';
import { loadBook } from './stickers.js';
const cartridge = {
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
    voice: { ids: VOICE_IDS, text: (id) => lineText(id) },
    // the sticker book's crown (the stormy sea open), the voyage's next sea, and today's surprise (engine/daily.ts)
    variant: () => { const b = loadBook(); return [b.wins > 0 ? 'unlocked' : '', `stop=${b.stop}`, `day=${dailyPick('kraken', DAYS)}`].filter(Boolean).join('|'); },
    create: (svc, opts) => makeKraken(svc, opts),
};
export default cartridge;
