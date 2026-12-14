/**
 * Rumble's surprise of the day (28 November 2026), picked with the engine's daily.ts: the same all day, different
 * tomorrow. Most are decoration (a hat on his head, rainbow roofs on the town); gem day is a rule (every house drops an
 * extra gem). Every pick rides in the play's variant as `|day=<id>`, the rule and the decoration alike, so a replay
 * watched next week looks and plays as it did today.
 */
import { dailyPick, dayFromVariant, todayKey } from '../engine/daily.ts';
import { GIANT_NAME } from './name.ts';

export type Hat = 'party' | 'crown' | 'pirate' | 'flower';
export type DayId = Hat | 'gems' | 'rainbow';
export interface Day { id: DayId; say: string; hat?: Hat }

export const DAYS: Day[] = [
  { id: 'party', say: `${GIANT_NAME}'s party hat!`, hat: 'party' },
  { id: 'crown', say: `${GIANT_NAME} wears a golden crown!`, hat: 'crown' },
  { id: 'pirate', say: `${GIANT_NAME}'s pirate hat!`, hat: 'pirate' },
  { id: 'flower', say: `A flower for ${GIANT_NAME}!`, hat: 'flower' },
  { id: 'gems', say: 'Gem day: every house drops an extra gem!' },
  { id: 'rainbow', say: 'Rainbow roofs all over town!' },
];

/** Today's surprise (the device's own date). */
export function today(day: string = todayKey()): Day { return dailyPick('rock-giant', DAYS, day); }
/** The surprise a play started with, from its variant; null for an old play (no surprise). */
export function dayOf(variant: string | undefined): Day | null {
  const id = dayFromVariant(variant);
  return DAYS.find((d) => d.id === id) ?? null;
}
