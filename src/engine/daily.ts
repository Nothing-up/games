/**
 * Something new each day (28 November 2026): every game can have a surprise of the day (a golden-sailor day, a
 * rainbow ship, a hat for the giant), the same all day and different tomorrow, so there is a reason to look again.
 *
 * A surprise that changes the rules rides in the play's variant (`|day=<id>`), so a replay gets the same day whenever
 * it is watched; read it back with `dayFromVariant`. The date is the device's own, in its own time zone.
 */

/** Today as YYYY-MM-DD in this device's time zone. */
export function todayKey(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** A small, steady hash of a string (FNV-1a). */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Today's pick from a game's surprises: the same for the whole day, and never the same as yesterday's (when there is
 * more than one to pick from).
 */
export function dailyPick<T>(game: string, items: readonly T[], day: string = todayKey()): T {
  const at = (d: string) => hash(`${game}:${d}`) % items.length;
  let i = at(day);
  if (items.length > 1) {
    const y = new Date(`${day}T12:00:00`); y.setDate(y.getDate() - 1);
    if (i === at(todayKey(y))) i = (i + 1) % items.length;
  }
  return items[i];
}

/** The surprise a play started with, from its variant ("...|day=rainbow|..."), or null. */
export function dayFromVariant(variant: string | undefined): string | null {
  const m = /(?:^|\|)day=([\w-]+)/.exec(variant || '');
  return m ? m[1] : null;
}
