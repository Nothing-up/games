/**
 * Waiting for the art and the voices (28 November 2026). Games fetch their pictures and sound files as they start, and
 * a game that begins before they arrive shows code-drawn stand-ins that pop into paintings a moment later, and speaks
 * its first lines in the browser's robot voice. Everything a game fetches goes through `gameImage` (pictures) or the
 * audio engine (which calls `track`), and the host shows a loading card until `assetsSettled()` (or a time limit).
 */

const pending = new Set<Promise<void>>();
let total = 0;
let done = 0;

/** Count a fetch the host should wait for. Failures count as done: a missing file never blocks a game. */
export function track(p: Promise<unknown>) {
  total++;
  const q: Promise<void> = p.then(() => {}, () => {}).finally(() => { done++; pending.delete(q); });
  pending.add(q);
}

/** A picture for a game, fetched now and counted by the loading card. Null where there is no DOM (the tests). */
export function gameImage(src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const im = new Image();
  im.decoding = 'async';
  track(new Promise<void>((resolve) => { im.onload = () => resolve(); im.onerror = () => resolve(); }));
  im.src = src;
  return im;
}

export function assetsSettled(): boolean { return pending.size === 0; }
/** How far the fetching has got, 0..1 (1 when there was nothing to fetch). */
export function assetProgress(): number { return total ? done / total : 1; }
