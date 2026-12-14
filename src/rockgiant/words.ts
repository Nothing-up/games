/**
 * Rock Giant's comic words (28 November 2026, third pass). In fast play a dozen "WHEE!", "CLANG!" and "YIKES!" piled
 * on top of each other into noise. These are the same floating words as the engine's Particles.words, kept in order:
 *
 * - at most MAX on screen, and at most SMALL_MAX small ones ("WHEE!", "+6", "poke!");
 * - the same word again near one still showing is merged into it with a count ("WHEE! ×5"), which pops and lasts;
 * - the big moments (a house down, a combo, a hit on a boss, a gate or drawbridge down, a plate off) are BIG: they
 *   push small ones out, last longer and are never merged away;
 * - a new word that would sit on another climbs above it, and small ones slide off the giant's face.
 *
 * Decoration only: nothing here touches the rules, and it runs on wall time.
 */
import { outlined } from '../engine/kit.ts';

/** 0 small chatter, 1 a normal word, 2 a big moment. */
export type Prio = 0 | 1 | 2;
export interface Word {
  x: number; y: number; text: string; key: string; color: string; size: number; prio: Prio;
  n: number; life: number; max: number; age: number; pop: number;
}
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export const MAX = 6, SMALL_MAX = 3;
/** How near (game units) the same word must be to be merged into the one showing, and how young that one must be. */
export const MERGE_X = 300, MERGE_Y = 220, MERGE_AGE = 1.1;
const LIFE: Record<Prio, number> = { 0: 0.8, 1: 0.95, 2: 1.35 };
/** A word's rough width before it is drawn (900-weight system font). */
const widthOf = (text: string, size: number) => text.length * size * 0.62;

export class ComicWords {
  readonly list: Word[] = [];

  /**
   * A word floating up at (x, y), its baseline. `key` groups words that are the same thing said differently
   * ("WHEE!" and "YIKES!" are both a soldier sent flying): they merge, keeping the first one's text.
   */
  add(x: number, y: number, text: string, color = '#ffd04a', size = 34, prio: Prio = 1, key = text): Word | null {
    // the same word, still young and close by: count it instead
    const same = this.list.find((w) => w.key === key && w.age < MERGE_AGE && Math.abs(w.x - x) < MERGE_X && Math.abs(w.y - y) < MERGE_Y);
    if (same) {
      same.n++;
      same.life = same.max; same.age = Math.min(same.age, 0.3); same.pop = 1;
      // drift toward the newest place, so a count follows the action
      same.x += (x - same.x) * 0.35;
      if (prio > same.prio) same.prio = prio;
      return same;
    }
    // room for it: small chatter is capped on its own; when full, the oldest of the lowest rank goes
    if (prio === 0 && this.list.filter((w) => w.prio === 0).length >= SMALL_MAX) {
      if (!this.drop((w) => w.prio === 0)) return null;
    }
    if (this.list.length >= MAX) {
      const lowest = Math.min(...this.list.map((w) => w.prio));
      if (lowest > prio) return null;
      this.drop((w) => w.prio === lowest);
    }
    const w: Word = { x, y, text, key, color, size: prio === 2 ? Math.max(size, 38) : size, prio, n: 1, life: LIFE[prio], max: LIFE[prio], age: 0, pop: 1 };
    // climb above any word it would sit on (a few tries; a big one does not move for a small one)
    for (let i = 0; i < 4; i++) {
      const hit = this.list.find((o) => overlaps(box(w), box(o)) && !(w.prio === 2 && o.prio < 2));
      if (!hit) break;
      w.y = hit.y - hit.size - w.size * 0.15 - 4;
    }
    this.list.push(w);
    return w;
  }

  /** Remove the oldest word matching; false if none did. */
  private drop(which: (w: Word) => boolean): boolean {
    let best = -1;
    this.list.forEach((w, i) => { if (which(w) && (best < 0 || w.age > this.list[best].age)) best = i; });
    if (best < 0) return false;
    this.list.splice(best, 1);
    return true;
  }

  /** Move and age them; `face` is the giant's face, which small and normal words slide off (up and away). */
  update(dt: number, face: Rect | null = null) {
    for (const w of this.list) {
      w.age += dt; w.life -= dt;
      w.y -= (w.prio === 2 ? 45 : 60) * dt;
      w.pop = Math.max(0, w.pop - dt * 7);
      if (face && w.prio < 2) {
        const b = box(w);
        if (overlaps(b, face)) {
          // the shorter way out: over the head, or off to the side it is already leaning to
          const up = b.y1 - face.y0, side = w.x < (face.x0 + face.x1) / 2 ? b.x1 - face.x0 : face.x1 - b.x0;
          if (up <= side) w.y -= Math.min(up, 600 * dt + 2);
          else w.x += (w.x < (face.x0 + face.x1) / 2 ? -1 : 1) * Math.min(side, 600 * dt + 2);
        }
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].life <= 0) this.list.splice(i, 1);
  }

  draw(ctx: CanvasRenderingContext2D) {
    // small ones first, so the big moments are on top
    const order = [...this.list].sort((a, b) => a.prio - b.prio);
    for (const w of order) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, w.life / (w.max * 0.45)));
      const s = 1 + 0.3 * w.pop;
      ctx.translate(w.x, w.y); ctx.scale(s, s);
      outlined(ctx, label(w), 0, 0, `900 ${w.size}px system-ui, sans-serif`, w.color);
      ctx.restore();
    }
  }

  clear() { this.list.length = 0; }
}

/** The text drawn: with its count once merged ("WHEE! ×5"). */
export const label = (w: Word) => (w.n > 1 ? `${w.text} ×${w.n}` : w.text);
export function box(w: Word): Rect {
  const half = widthOf(label(w), w.size) / 2;
  return { x0: w.x - half, y0: w.y - w.size, x1: w.x + half, y1: w.y + w.size * 0.15 };
}
export const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
