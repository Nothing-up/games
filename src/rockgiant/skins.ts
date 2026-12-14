/**
 * Rock Giant's skins (27 November 2026): what the blue gems are for. Every gem eaten, in every play, goes into one
 * jar; a skin unlocks when the jar is full enough (or when the Colossus is beaten). The chosen skin recolours the
 * giant's stones, moss, eyes and belly crystal. It changes nothing in the rules, so plays and replays stay the same.
 *
 * Progress lives in this browser's storage. Storage can be missing (a private window, a sandboxed frame), so every
 * read and write is guarded, and the game plays with the plain stone giant when it is.
 */

export interface Skin {
  id: string;
  name: string;
  /** How it is unlocked, said plainly for the title screen. */
  how: string;
  gems: number;
  needsWin?: boolean;
  base: string; light: string; dark: string; darkLight: string;
  moss: string; eye: string; belly: string;
  /** Lines of light in the cracks (lava's glow, crystal's shine), or null. */
  glow: string | null;
}

export const SKINS: Skin[] = [
  { id: 'stone', name: 'Stone', how: 'Your first giant', gems: 0,
    base: '#6e665c', light: '#aaa092', dark: '#5a534a', darkLight: '#8d8478', moss: '#5f8a3a', eye: '#ffb347', belly: '#ff9a3a', glow: null },
  { id: 'lava', name: 'Lava', how: 'Eat 20 gems', gems: 20,
    base: '#2e2624', light: '#5a4640', dark: '#1f1918', darkLight: '#3e322e', moss: '#3a2a22', eye: '#ffdf5a', belly: '#ff5a1f', glow: '#ff7a2a' },
  { id: 'ice', name: 'Ice', how: 'Eat 60 gems', gems: 60,
    base: '#7fb2d6', light: '#e6f6ff', dark: '#5d8fb5', darkLight: '#a9d3ee', moss: '#ffffff', eye: '#2a6cff', belly: '#9ff3ff', glow: null },
  { id: 'crystal', name: 'Crystal', how: 'Beat the Colossus', gems: 0, needsWin: true,
    base: '#6b3fa0', light: '#c9a2ff', dark: '#4e2a7a', darkLight: '#8f63c9', moss: '#ff8fd8', eye: '#fff36b', belly: '#ff6bd5', glow: '#e6c8ff' },
  { id: 'gold', name: 'Gold', how: 'Eat 150 gems', gems: 150,
    base: '#b8860b', light: '#ffe58a', dark: '#8a6408', darkLight: '#d9a92a', moss: '#5f8a3a', eye: '#ffffff', belly: '#ffffff', glow: '#fff6c8' },
];

export interface Jar {
  gems: number; wins: number; chosen: string;
  /** The best stars in one whole game: three a stage, six in all. */
  bestStars: number;
  /** Where a retry starts (the engine's checkpoint): at the Colossus, the castle gate, or the dragon. */
  resume?: string;
  /** The challenge run picked on the title (sim.ts RUNS), the badges won for them, and the upgrade bought last game
   * (a retry at the castle keeps it). */
  run?: string; badges?: string[]; upgrade?: string;
}
const KEY = 'rockgiant.skins.v1';

export function loadJar(): Jar {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw) as Partial<Jar>;
      return {
        gems: Math.max(0, Number(j.gems) || 0), wins: Math.max(0, Number(j.wins) || 0), chosen: typeof j.chosen === 'string' ? j.chosen : 'stone',
        bestStars: Math.min(6, Math.max(0, Number(j.bestStars) || 0)), resume: typeof j.resume === 'string' ? j.resume : undefined,
        run: typeof j.run === 'string' ? j.run : undefined, upgrade: typeof j.upgrade === 'string' ? j.upgrade : undefined,
        badges: Array.isArray(j.badges) ? j.badges.filter((b): b is string => typeof b === 'string') : [],
      };
    }
  } catch { /* no storage: the plain giant */ }
  return { gems: 0, wins: 0, chosen: 'stone', bestStars: 0, badges: [] };
}

/** A challenge run done: its badge goes in the jar. True when it is new. */
export function addBadge(j: Jar, run: string): boolean {
  const list = (j.badges ??= []);
  if (list.includes(run)) return false;
  list.push(run); saveJar(j);
  return true;
}

export function saveJar(j: Jar) {
  try { window.localStorage.setItem(KEY, JSON.stringify(j)); } catch { /* no storage */ }
}

export const unlocked = (s: Skin, j: Jar) => j.gems >= s.gems && (!s.needsWin || j.wins > 0);

/** The skin to draw: the chosen one if it is still unlocked, else stone. */
export function current(j: Jar): Skin {
  const s = SKINS.find((k) => k.id === j.chosen);
  return s && unlocked(s, j) ? s : SKINS[0];
}

/**
 * A play's skins, for the engine's `variant`: the chosen one, then every one open, as "lava|stone,lava,ice". The
 * rules take it in (the giants' powers are rules), and a replay gets the same giants back from its log.
 */
export function variantOf(j: Jar): string {
  return `${current(j).id}|${SKINS.filter((s) => unlocked(s, j)).map((s) => s.id).join(',')}`;
}
export function parseVariant(v: string | undefined): { skin?: string; skins?: string[] } {
  if (!v) return {};
  const [skin, list = ''] = v.split('|');
  return { skin, skins: list.split(',').filter(Boolean) };
}
/** The giant switched in play: remember the choice for next time. */
export function choose(j: Jar, id: string) { j.chosen = id; saveJar(j); }

/** Count a finished play into the jar; returns the skins it unlocked, for a "New skin!" moment. */
export function addPlay(j: Jar, gemsEaten: number, won: boolean, starCount = 0): Skin[] {
  const before = SKINS.filter((s) => unlocked(s, j)).map((s) => s.id);
  j.gems += Math.max(0, gemsEaten);
  if (won) j.wins += 1;
  j.bestStars = Math.max(j.bestStars, starCount);
  saveJar(j);
  return SKINS.filter((s) => unlocked(s, j) && !before.includes(s.id));
}

/** The next skin along, cycling through the unlocked ones (the S key, or a tap on the title's skin picker). */
export function nextSkin(j: Jar, dir: 1 | -1 = 1): Skin {
  const open = SKINS.filter((s) => unlocked(s, j));
  const i = Math.max(0, open.findIndex((s) => s.id === current(j).id));
  const s = open[(i + dir + open.length) % open.length];
  j.chosen = s.id; saveJar(j);
  return s;
}

/**
 * The title's skin row: a swatch per skin, locked ones dimmed with what unlocks them. Returns each swatch's box so
 * the cartridge can hit-test a tap.
 */
export function drawSkinRow(ctx: CanvasRenderingContext2D, j: Jar, cx: number, y: number, t: number): { id: string; x: number; y: number; r: number }[] {
  const boxes: { id: string; x: number; y: number; r: number }[] = [];
  const gap = 96, x0 = cx - ((SKINS.length - 1) * gap) / 2, chosen = current(j).id;
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < SKINS.length; i++) {
    const s = SKINS[i], x = x0 + i * gap, open = unlocked(s, j), sel = s.id === chosen, r = sel ? 34 + Math.sin(t * 5) * 2 : 30;
    ctx.globalAlpha = open ? 1 : 0.45;
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, s.light); g.addColorStop(1, s.base);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#ffd04a' : 'rgba(20,14,10,.7)'; ctx.stroke();
    ctx.fillStyle = s.eye; ctx.shadowColor = s.eye; ctx.shadowBlur = open ? 10 : 0;
    ctx.fillRect(x - 12, y - 6, 8, 6); ctx.fillRect(x + 4, y - 6, 8, 6);
    ctx.shadowBlur = 0;
    ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = '#fff';
    ctx.fillText(open ? s.name : '🔒 ' + s.name, x, y + 50);
    if (!open) { ctx.font = '500 12px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText(s.how, x, y + 64); }
    boxes.push({ id: s.id, x, y, r: 40 });
  }
  ctx.globalAlpha = 1;
  ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#8ff7ff';
  const best = '★'.repeat(j.bestStars) + '☆'.repeat(Math.max(0, 6 - j.bestStars));
  ctx.fillText(`Gem jar: ${j.gems}   ·   Best: ${best}   ·   tap a giant, or press S, to change`, cx, y - 44);
  ctx.restore();
  return boxes;
}

/** Pick a skin by tapping its swatch; true when the tap landed on an unlocked one. */
export function tapSkin(j: Jar, boxes: { id: string; x: number; y: number; r: number }[], px: number, py: number): boolean {
  for (const b of boxes) {
    if (Math.hypot(px - b.x, py - b.y) > b.r) continue;
    const s = SKINS.find((k) => k.id === b.id);
    if (s && unlocked(s, j)) { j.chosen = s.id; saveJar(j); return true; }
  }
  return false;
}
