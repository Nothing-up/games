/**
 * Inky's sticker book (27 November 2026): a reason for a five-year-old to play again. Each sticker is earned by
 * doing something once (the first sailor thrown, the first pirate, the crown), and stays earned. The pictures are
 * fal plates (backend/thorp/dash/art/generate_game_art.py), drawn in a circle.
 *
 * The book lives in this browser's storage; with none (a private window, a sandbox) the stickers are earned for the
 * one play and the game still works.
 */
import { gameImage } from '../engine/assets.ts';

export type StickerId = 'sailor' | 'ship' | 'splash' | 'ink' | 'pirate' | 'treasure' | 'crab' | 'crown' | 'inky' | 'shark';

export interface StickerDef { id: StickerId; how: string }

/** In the book's order. `how` is for grown-ups reading over a shoulder; the game says what to do out loud. */
export const STICKERS: StickerDef[] = [
  { id: 'sailor', how: 'Throw a sailor' },
  { id: 'ship', how: 'Empty a whole ship' },
  { id: 'ink', how: 'Squirt some ink' },
  { id: 'splash', how: 'Throw ten sailors in one game' },
  { id: 'pirate', how: 'Throw the pirate captain' },
  { id: 'treasure', how: 'Catch the treasure' },
  { id: 'crab', how: "Ink the crab's eyes" },
  { id: 'crown', how: 'Win the crown' },
  { id: 'inky', how: 'Win three times' },
  // the stormy sea (28 November): no fal plate yet, so it is drawn in code (drawFallback) until one is made
  { id: 'shark', how: 'Toss the giant shark in the storm' },
];

const KEY = 'kraken.stickers.v1';

/**
 * The book also keeps (28 November 2026) Inky's treasure, which now lasts from game to game (`gold`: chests caught,
 * golden sailors, starfish), what it bought in the treasure shop (`owned`, worn as `eyes` and set out as `deco`), how far
 * the big voyage has got (`stop`: the next sea to sail to) and how many voyages are done.
 */
export interface Book {
  have: StickerId[]; wins: number;
  gold: number; owned: string[]; eyes: string; deco: string[]; stop: number; voyages: number;
  /** All the treasure ever found (spending does not take it away): it grows the baby kraken. */
  found: number;
  /** A book that is never saved: a replay, or the tests (so a replay never spends the treasure twice). */
  dry?: boolean;
}

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function loadBook(): Book {
  const b: Book = { have: [], wins: 0, gold: 0, owned: [], eyes: 'green', deco: [], stop: 0, voyages: 0, found: 0 };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Book>;
      const ids = new Set(STICKERS.map((x) => x.id));
      b.have = strings(s.have).filter((x): x is StickerId => ids.has(x as StickerId));
      b.wins = Math.max(0, Number(s.wins) || 0);
      b.gold = Math.max(0, Math.floor(Number(s.gold) || 0));
      b.owned = strings(s.owned);
      b.eyes = typeof s.eyes === 'string' ? s.eyes : 'green';
      b.deco = strings(s.deco);
      b.stop = Math.max(0, Math.min(2, Math.floor(Number(s.stop) || 0)));
      b.voyages = Math.max(0, Math.floor(Number(s.voyages) || 0));
      // a book from before the baby kraken: count the treasure it holds as found
      b.found = Math.max(b.gold, Math.floor(Number(s.found) || 0));
    }
  } catch { /* no storage */ }
  return b;
}

export function saveBook(b: Book) {
  if (b.dry) return;
  const { dry: _dry, ...keep } = b;
  try { window.localStorage.setItem(KEY, JSON.stringify(keep)); } catch { /* no storage */ }
}

/** Give a sticker; true only the first time, so the game can make a fuss of it. */
export function earn(b: Book, id: StickerId): boolean {
  if (b.have.includes(id)) return false;
  b.have.push(id); saveBook(b);
  return true;
}

/** Count a win; the third earns Inky's own sticker. Returns the stickers this earned. */
export function addWin(b: Book): StickerId[] {
  b.wins += 1; saveBook(b);
  const got: StickerId[] = [];
  if (earn(b, 'crown')) got.push('crown');
  if (b.wins >= 3 && earn(b, 'inky')) got.push('inky');
  return got;
}

// ---- pictures ----------------------------------------------------------------------------------------------------
export type Pics = Partial<Record<StickerId, HTMLImageElement>>;

export function loadPics(base = '/art/kraken/'): Pics {
  const pics: Pics = {};
  if (typeof Image === 'undefined') return pics;
  for (const s of STICKERS) {
    const im = gameImage(`${base}sticker-${s.id}.webp`);
    if (im) pics[s.id] = im;
  }
  return pics;
}

const ready = (im?: HTMLImageElement) => !!im && im.complete && im.naturalWidth > 0;

/** One sticker in a circle: the picture when earned, a grey "?" when not. */
export function drawSticker(ctx: CanvasRenderingContext2D, pics: Pics, id: StickerId, x: number, y: number, r: number, earned: boolean) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = earned ? '#fbf3e0' : 'rgba(255,255,255,0.08)'; ctx.fill();
  if (earned && ready(pics[id])) {
    ctx.save(); ctx.clip();
    // the plates have a cream margin around a round sticker: draw a little larger so the sticker fills the circle
    const s = r * 2.25;
    ctx.drawImage(pics[id]!, x - s / 2, y - s / 2, s, s);
    ctx.restore();
  } else if (earned) {
    drawFallback(ctx, id, x, y, r);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = `800 ${Math.round(r * 0.9)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', x, y + r * 0.05);
  }
  ctx.lineWidth = Math.max(3, r * 0.08); ctx.strokeStyle = earned ? '#ffffff' : 'rgba(255,255,255,0.3)';
  ctx.setLineDash(earned ? [] : [r * 0.18, r * 0.14]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/**
 * An earned sticker with no picture yet (a new one before its fal plate is made): drawn in code. The giant shark is a
 * grey fin in a stormy wave under a lightning bolt; anything else gets a gold star.
 */
function drawFallback(ctx: CanvasRenderingContext2D, id: StickerId, x: number, y: number, r: number) {
  ctx.save(); ctx.translate(x, y);
  if (id === 'shark') {
    ctx.fillStyle = '#2a2350'; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe14a';
    ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.8); ctx.lineTo(-r * 0.4, -r * 0.2); ctx.lineTo(-r * 0.12, -r * 0.24);
    ctx.lineTo(-r * 0.3, r * 0.12); ctx.lineTo(r * 0.12, -r * 0.4); ctx.lineTo(-r * 0.12, -r * 0.36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fb3c8'; ctx.strokeStyle = '#4b5d72'; ctx.lineWidth = Math.max(2, r * 0.05);
    ctx.beginPath(); ctx.moveTo(-r * 0.05, r * 0.3); ctx.quadraticCurveTo(r * 0.25, -r * 0.3, r * 0.5, -r * 0.42); ctx.quadraticCurveTo(r * 0.42, r * 0.0, r * 0.55, r * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3d7fc4';
    ctx.beginPath(); ctx.moveTo(-r * 0.9, r * 0.3);
    for (let k = 0; k <= 8; k++) ctx.quadraticCurveTo(-r * 0.9 + (k + 0.5) * r * 0.225, r * (k % 2 ? 0.18 : 0.42), -r * 0.9 + (k + 1) * r * 0.225, r * 0.3);
    ctx.lineTo(r * 0.9, r * 0.9); ctx.lineTo(-r * 0.9, r * 0.9); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#ffd54a'; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.3 : r * 0.7; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** The book's page: the stickers in a grid (3 across, 4 once there are more than nine) on a dark card, centred on (cx, cy). */
export function drawBook(ctx: CanvasRenderingContext2D, pics: Pics, b: Book, cx: number, cy: number, t: number) {
  const n = STICKERS.length, cols = n > 9 ? 4 : 3, rows = Math.ceil(n / cols);
  const r = cols === 4 ? 70 : 78, gap = cols === 4 ? 176 : 196;
  const hw = ((cols - 1) * gap) / 2 + r + 42, hh = ((rows - 1) * gap) / 2 + r + 42;
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,24,0.88)';
  ctx.strokeStyle = 'rgba(216,255,64,0.6)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(cx - hw, cy - hh, hw * 2, hh * 2, 36); ctx.fill(); ctx.stroke();
  STICKERS.forEach((s, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    const x = cx + ((i % cols) - (inRow - 1) / 2) * gap, y = cy + (row - (rows - 1) / 2) * gap;
    const has = b.have.includes(s.id);
    const bob = has ? Math.sin(t * 2 + i) * 3 : 0;
    drawSticker(ctx, pics, s.id, x, y + bob, r, has);
  });
  ctx.restore();
}

/** The book's button: a small open book with the count of stickers earned. */
export function drawBookButton(ctx: CanvasRenderingContext2D, b: Book, x: number, y: number, t: number, glow = false) {
  ctx.save();
  ctx.translate(x, y);
  if (glow) { ctx.shadowColor = '#ffd54a'; ctx.shadowBlur = 20 + Math.sin(t * 6) * 10; }
  ctx.fillStyle = '#d8ff40';
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#10131f';
  ctx.beginPath(); ctx.moveTo(-22, -14); ctx.quadraticCurveTo(-11, -20, 0, -13); ctx.lineTo(0, 17); ctx.quadraticCurveTo(-11, 10, -22, 16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(22, -14); ctx.quadraticCurveTo(11, -20, 0, -13); ctx.lineTo(0, 17); ctx.quadraticCurveTo(11, 10, 22, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5a7a'; ctx.beginPath(); ctx.arc(28, -28, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(b.have.length), 28, -27);
  ctx.restore();
}

/**
 * A sticker just earned: it pops up big in the middle, wobbles, then flies to the book button. `k` runs 0 to 1 over
 * the animation (about 2.2 s).
 */
export function drawNewSticker(ctx: CanvasRenderingContext2D, pics: Pics, id: StickerId, k: number, from: { x: number; y: number }, to: { x: number; y: number }) {
  const pop = Math.min(1, k / 0.18), fly = Math.max(0, (k - 0.7) / 0.3);
  const ease = 1 - (1 - fly) ** 3;
  const x = from.x + (to.x - from.x) * ease, y = from.y + (to.y - from.y) * ease;
  const r = (110 * (pop < 1 ? 1 - (1 - pop) ** 3 * 1.0 + Math.sin(pop * Math.PI) * 0.25 : 1)) * (1 - ease * 0.7);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(Math.sin(k * 18) * 0.12 * (1 - fly));
  // rays behind it
  if (fly === 0) {
    ctx.fillStyle = 'rgba(255,230,120,0.35)';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + k * 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.12) * r * 2, Math.sin(a - 0.12) * r * 2); ctx.lineTo(Math.cos(a + 0.12) * r * 2, Math.sin(a + 0.12) * r * 2); ctx.fill();
    }
  }
  drawSticker(ctx, pics, id, 0, 0, Math.max(8, r), true);
  ctx.restore();
}
