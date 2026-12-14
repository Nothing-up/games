/** Drake's World: the skirmish chart sizes. Kept apart from missions/skirmish.ts so the hosting page can offer them
 *  without bundling the simulation. */
export type SkirmishSize = 'small' | 'medium' | 'large';

export const SKIRMISH_SIZES: Record<SkirmishSize, { w: number; h: number; islands: number; label: string; about: string }> = {
  small: { w: 64, h: 40, islands: 4, label: 'Small', about: 'a short game: his first fleet in six minutes' },
  medium: { w: 88, h: 56, islands: 7, label: 'Medium', about: 'room to expand; he brings frigates and a foundry' },
  large: { w: 112, h: 72, islands: 10, label: 'Large', about: 'a long voyage; he brings bomb ketches' },
};

export const isSkirmishSize = (s: unknown): s is SkirmishSize => s === 'small' || s === 'medium' || s === 'large';
