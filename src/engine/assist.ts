/**
 * Help that comes when it is needed (28 November 2026). Losing again and again at the same place is where a child
 * gives up, so a game counts losses in a row: after two the game gets a little kinder, after four kinder again, after
 * six as kind as it goes. A win resets it. The level changes the rules (softer hits, more healing, a checkpoint), so a
 * game passes it into each play as part of its variant, and a replay gets the same help back.
 *
 * Kept per game in this browser; a sandbox or a private window simply never gets help, which is safe.
 */

/** 0: none. 1: a little (after 2 losses in a row). 2: more (after 4). 3: the most (after 6). */
export type AssistLevel = 0 | 1 | 2 | 3;

const KEY = (game: string) => `games.assist.${game}`;
function store(): Storage | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }

export function lossesInARow(game: string): number {
  const n = Number(store()?.getItem(KEY(game)) || 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
export function levelFor(losses: number): AssistLevel { return losses >= 6 ? 3 : losses >= 4 ? 2 : losses >= 2 ? 1 : 0; }
export function assistLevel(game: string): AssistLevel { return levelFor(lossesInARow(game)); }

/** Note how a play ended: a loss adds one, a win clears it. */
export function noteEnd(game: string, won: boolean) {
  const s = store();
  if (!s) return;
  try { s.setItem(KEY(game), String(won ? 0 : lossesInARow(game) + 1)); } catch { /* full or blocked */ }
}

/** How much kinder each level makes things: multiply damage taken by `hurt`, healing by `heal`. */
export function assistScale(level: AssistLevel): { hurt: number; heal: number } {
  return [{ hurt: 1, heal: 1 }, { hurt: 0.8, heal: 1.25 }, { hurt: 0.65, heal: 1.5 }, { hurt: 0.5, heal: 1.75 }][level];
}

/** Read `assist=N` out of a variant string like `assist=2|skin=lava`. */
export function assistFromVariant(variant: string | undefined): AssistLevel {
  const m = /(?:^|\|)assist=(\d)/.exec(variant || '');
  const n = m ? Number(m[1]) : 0;
  return (n >= 0 && n <= 3 ? n : 0) as AssistLevel;
}
