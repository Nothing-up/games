/**
 * A level of his own (28 November 2026): what the level maker (editor.ts) builds and sim.ts plays. A level is the boss
 * he picked for its end (the Colossus or the dragon, the two he already has) and a row of things along the street:
 * houses of each kind, the bell tower, soldiers, shield walls, lookouts on the roofs, rocks, barrels and carts. The
 * town's gate and the arena stay where they are.
 *
 * A level is written as a short code (a letter for the boss, then three letters a thing: what it is and where), so it
 * rides in the play's variant and a recorded play of a level he made replays exactly. The three levels he can keep
 * live in this browser's storage; a bad or old code is cleaned up rather than refused, so it can never break a play.
 */
import { GATE_X, GROUND, SIZES } from './sim.ts';

export type ItemKind = 'house' | 'tall' | 'tower' | 'market' | 'bell' | 'pike' | 'musket' | 'cannon' | 'wall' | 'lookout' | 'rock' | 'barrel' | 'cart';
/** One thing in the street. A building's `x` is its left side; anything else's is its middle (a shield wall's first pikeman). */
export interface Item { k: ItemKind; x: number }
export type BossPick = 'colossus' | 'dragon';
export interface Level { boss: BossPick; items: Item[] }

export const ITEM_KINDS: ItemKind[] = ['house', 'tall', 'tower', 'market', 'bell', 'pike', 'musket', 'cannon', 'wall', 'lookout', 'rock', 'barrel', 'cart'];
const LETTER: Record<ItemKind, string> = { house: 'h', tall: 't', tower: 'w', market: 'm', bell: 'b', pike: 'p', musket: 'u', cannon: 'c', wall: 's', lookout: 'l', rock: 'r', barrel: 'a', cart: 'k' };
const KIND_OF = Object.fromEntries(Object.entries(LETTER).map(([k, l]) => [l, k])) as Record<string, ItemKind>;

/** Plenty for one street, and it keeps the code short. */
export const MAX_ITEMS = 60;
/** The street he can build on: from a little ahead of where the giant starts to just before the gate. */
export const STREET_L = 380, STREET_R = GATE_X - 120, SMALL_R = GATE_X - 50;
/** The gap kept between two buildings. */
const GAP = 12;
/** How far apart the shield wall's three pikemen stand (as in the game's own town). */
export const WALL_STEP = 34;

export const isBuilding = (k: ItemKind) => k === 'house' || k === 'tall' || k === 'tower' || k === 'market' || k === 'bell';
/** A building's width and height (the bell tower is a church tower). */
export function sizeOf(k: ItemKind): { w: number; h: number } {
  const s = SIZES[k === 'bell' ? 'tower' : (k as 'house')];
  return s ? { w: s.w, h: s.h } : { w: 0, h: 0 };
}
export const emptyLevel = (boss: BossPick = 'colossus'): Level => ({ boss, items: [] });
const snap = (x: number) => Math.round(x / 10) * 10;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---- the code -----------------------------------------------------------------------------------------------------
/** "C" or "D" for the boss, then for each thing its letter and where it is, in tens, in two base-36 digits. */
export function encodeLevel(lv: Level): string {
  return (lv.boss === 'dragon' ? 'D' : 'C') + lv.items.map((it) => LETTER[it.k] + Math.round(it.x / 10).toString(36).padStart(2, '0')).join('');
}
/** A code back into a level, cleaned up (see `tidy`); null when it is not a level code at all. */
export function decodeLevel(code: string | null | undefined): Level | null {
  if (!code || !/^[CD][a-z0-9]*$/.test(code)) return null;
  const items: Item[] = [];
  for (let i = 1; i + 3 <= code.length; i += 3) {
    const k = KIND_OF[code[i]], x = parseInt(code.slice(i + 1, i + 3), 36) * 10;
    if (k && Number.isFinite(x)) items.push({ k, x });
  }
  return tidy({ boss: code[0] === 'D' ? 'dragon' : 'colossus', items });
}
/** Keep a level playable whatever its code says: things on the street, no buildings on top of each other, one bell, a cap. */
export function tidy(lv: Level): Level {
  const out: Item[] = [];
  let bell = false;
  for (const it of lv.items) {
    if (out.length >= MAX_ITEMS) break;
    if (isBuilding(it.k)) {
      const { w } = sizeOf(it.k), x = clamp(snap(it.x), STREET_L, STREET_R - w);
      if (it.k === 'bell' && bell) continue;
      if (clash(out, x, w)) continue;
      if (it.k === 'bell') bell = true;
      out.push({ k: it.k, x });
    } else out.push({ k: it.k, x: clamp(snap(it.x), STREET_L, it.k === 'wall' ? SMALL_R - 2 * WALL_STEP : SMALL_R) });
  }
  return { boss: lv.boss === 'dragon' ? 'dragon' : 'colossus', items: out };
}
function clash(items: readonly Item[], x: number, w: number, except?: Item): Item | undefined {
  return items.find((o) => o !== except && isBuilding(o.k) && x < o.x + sizeOf(o.k).w + GAP && x + w + GAP > o.x);
}

// ---- building it, a tap at a time ---------------------------------------------------------------------------------
/** The building whose walls stand at x (a little to spare at each side, for a finger), if any. */
export function buildingAt(lv: Level, x: number): Item | undefined {
  return lv.items.find((o) => isBuilding(o.k) && x >= o.x - 10 && x <= o.x + sizeOf(o.k).w + 10);
}
/** Where a thing is drawn, in the world (for a tap to find it): a box round it. */
export function boxOf(lv: Level, it: Item): { x0: number; x1: number; y0: number; y1: number } {
  if (isBuilding(it.k)) { const { w, h } = sizeOf(it.k); return { x0: it.x, x1: it.x + w, y0: GROUND - h, y1: GROUND }; }
  if (it.k === 'lookout') {
    const b = buildingAt(lv, it.x), roof = b ? GROUND - sizeOf(b.k).h : GROUND;
    return { x0: it.x - 30, x1: it.x + 30, y0: roof - 90, y1: roof + 10 };
  }
  if (it.k === 'wall') return { x0: it.x - 30, x1: it.x + 2 * WALL_STEP + 30, y0: GROUND - 90, y1: GROUND + 10 };
  const r = it.k === 'cart' ? 34 : it.k === 'cannon' ? 36 : 30;
  return { x0: it.x - r, x1: it.x + r, y0: GROUND - 90, y1: GROUND + 10 };
}
/** The thing a tap at (x, y) lands on: the small things first (they stand in front of the houses), then the buildings. */
export function hitAt(lv: Level, x: number, y: number, only?: 'building' | 'small'): Item | null {
  const inside = (it: Item, pad: number) => { const b = boxOf(lv, it); return x >= b.x0 - pad && x <= b.x1 + pad && y >= b.y0 - pad && y <= b.y1 + pad; };
  if (only !== 'building') {
    // the nearest small thing under the finger
    const small = lv.items.filter((it) => !isBuilding(it.k) && inside(it, 8)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    if (small[0]) return small[0];
  }
  if (only === 'small') return null;
  return lv.items.find((it) => isBuilding(it.k) && inside(it, 4)) ?? null;
}
/** Take a thing away; a building takes its lookouts with it. */
export function removeItem(lv: Level, it: Item) {
  const i = lv.items.indexOf(it);
  if (i < 0) return;
  lv.items.splice(i, 1);
  if (isBuilding(it.k)) {
    const w = sizeOf(it.k).w;
    lv.items = lv.items.filter((o) => !(o.k === 'lookout' && o.x >= it.x - 10 && o.x <= it.x + w + 10 && !buildingAt(lv, o.x)));
  }
}

export interface Placed { ok: boolean; say: string; item?: Item; removed?: Item }
/**
 * Put a thing in the street at x (where the finger is). A building is moved along a little to find room, and says
 * so when there is none; the bell moves if there is one already; a lookout climbs onto the roof under it (a second
 * tap on the same roof takes him down).
 */
export function place(lv: Level, k: ItemKind, wx: number): Placed {
  if (k === 'lookout') {
    const b = buildingAt(lv, wx);
    if (!b) return { ok: false, say: 'Lookouts stand on a roof: tap a house or a tower!' };
    const x = snap(b.x + sizeOf(b.k).w / 2);
    const there = lv.items.find((o) => o.k === 'lookout' && buildingAt(lv, o.x) === b);
    if (there) { removeItem(lv, there); return { ok: true, say: 'The lookout climbs down', removed: there }; }
    if (lv.items.length >= MAX_ITEMS) return full();
    const item: Item = { k, x };
    lv.items.push(item);
    return { ok: true, say: 'A lookout up on the roof!', item };
  }
  if (lv.items.length >= MAX_ITEMS && k !== 'bell') return full();
  if (!isBuilding(k)) {
    const x = clamp(snap(k === 'wall' ? wx - WALL_STEP : wx), STREET_L, k === 'wall' ? SMALL_R - 2 * WALL_STEP : SMALL_R);
    const item: Item = { k, x };
    lv.items.push(item);
    return { ok: true, say: '', item };
  }
  const { w } = sizeOf(k);
  const want = clamp(snap(wx - w / 2), STREET_L, STREET_R - w);
  let moved: Item | undefined;
  if (k === 'bell') { moved = lv.items.find((o) => o.k === 'bell'); if (moved) removeItem(lv, moved); }
  if (lv.items.length >= MAX_ITEMS) return full();
  // the nearest free spot, up to 160 either way
  for (let d = 0; d <= 160; d += 10) {
    for (const x of d ? [want + d, want - d] : [want]) {
      if (x < STREET_L || x + w > STREET_R || clash(lv.items, x, w)) continue;
      const item: Item = { k, x };
      lv.items.push(item);
      return { ok: true, say: moved ? 'The bell tower moved here' : '', item };
    }
  }
  if (moved) lv.items.push(moved);
  return { ok: false, say: 'No room there! Take something away first.' };
}
const full = (): Placed => ({ ok: false, say: `That's ${MAX_ITEMS} things! Take something away first.` });

// ---- the three levels he keeps ------------------------------------------------------------------------------------
export const SLOTS = 3;
const KEY = 'rockgiant.levels.v1';
export interface Shelf { slot: number; codes: string[] }
export function loadShelf(): Shelf {
  const out: Shelf = { slot: 0, codes: Array.from({ length: SLOTS }, () => encodeLevel(emptyLevel())) };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return out;
    const j = JSON.parse(raw) as Partial<Shelf>;
    out.slot = Number.isInteger(j.slot) && j.slot! >= 0 && j.slot! < SLOTS ? j.slot! : 0;
    for (let i = 0; i < SLOTS; i++) { const lv = decodeLevel(j.codes?.[i]); if (lv) out.codes[i] = encodeLevel(lv); }
  } catch { /* no storage: three empty streets */ }
  return out;
}
export function saveShelf(s: Shelf) {
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* no storage */ }
}

/** The level maker's variant: which level is open, and all three (so switching between them replays too). */
export function editVariant(s: Shelf): string {
  return `|edit=${s.slot}${s.codes.map((c, i) => `|lv${i}=${c}`).join('')}`;
}
/** The level maker's start from a play's variant, or null for a play of the game's own town. */
export function editFromVariant(v: string | undefined): { slot: number; levels: Level[] } | null {
  const m = /(?:^|\|)edit=(\d)(?:\||$)/.exec(v || '');
  if (!m) return null;
  const levels = Array.from({ length: SLOTS }, (_, i) => decodeLevel(new RegExp(`(?:^|\\|)lv${i}=([A-Za-z0-9]*)`).exec(v || '')?.[1]) ?? emptyLevel());
  return { slot: Math.min(SLOTS - 1, Number(m[1])), levels };
}
