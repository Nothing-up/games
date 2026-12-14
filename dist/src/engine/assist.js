/**
 * Help that comes when it is needed (28 November 2026). Losing again and again at the same place is where a child
 * gives up, so a game counts losses in a row: after two the game gets a little kinder, after four kinder again, after
 * six as kind as it goes. A win resets it. The level changes the rules (softer hits, more healing, a checkpoint), so a
 * game passes it into each play as part of its variant, and a replay gets the same help back.
 *
 * Kept per game in this browser; a sandbox or a private window simply never gets help, which is safe.
 */
const KEY = (game) => `games.assist.${game}`;
function store() { try {
    return typeof localStorage === 'undefined' ? null : localStorage;
}
catch {
    return null;
} }
export function lossesInARow(game) {
    const n = Number(store()?.getItem(KEY(game)) || 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
export function levelFor(losses) { return losses >= 6 ? 3 : losses >= 4 ? 2 : losses >= 2 ? 1 : 0; }
export function assistLevel(game) { return levelFor(lossesInARow(game)); }
/** Note how a play ended: a loss adds one, a win clears it. */
export function noteEnd(game, won) {
    const s = store();
    if (!s)
        return;
    try {
        s.setItem(KEY(game), String(won ? 0 : lossesInARow(game) + 1));
    }
    catch { /* full or blocked */ }
}
/** How much kinder each level makes things: multiply damage taken by `hurt`, healing by `heal`. */
export function assistScale(level) {
    return [{ hurt: 1, heal: 1 }, { hurt: 0.8, heal: 1.25 }, { hurt: 0.65, heal: 1.5 }, { hurt: 0.5, heal: 1.75 }][level];
}
/** Read `assist=N` out of a variant string like `assist=2|skin=lava`. */
export function assistFromVariant(variant) {
    const m = /(?:^|\|)assist=(\d)/.exec(variant || '');
    const n = m ? Number(m[1]) : 0;
    return (n >= 0 && n <= 3 ? n : 0);
}
