/**
 * The playtest kit's memory (27 November 2026): every play of every game is kept in this browser, won, lost or given
 * up, as its seed and input log (record.ts) plus the game's own few numbers. "Save my plays" under a game downloads them
 * as one file, which `pnpm games:plays -- <files or folder>` reads back (engine/report.ts), replaying each one through
 * the game to see where children win, lose, get stuck or stop.
 *
 * Plays where a child gave up are the most useful of all, so a play is saved when it ends and again when the page is
 * hidden or closed.
 */
import type { PlayLog } from './record.ts';

export interface PlayRecord {
  v: 1;
  game: string;
  /** When the play started and when it was last saved (ISO). */
  at: string;
  saved: string;
  /** 'quit': the page was closed or a new game started before this one ended. */
  outcome: 'won' | 'lost' | 'quit';
  /** Seconds of play. */
  seconds: number;
  time?: number;
  score?: number;
  device: 'touch' | 'mouse';
  /** The game's own few numbers at the end (how far, how many). */
  summary?: Record<string, string | number | boolean>;
  /** The engine's input log (cartridge games). */
  log?: PlayLog;
  /** The device it was played on, for reading a report from a tablet or phone (28 November 2026). */
  env?: PlayEnv;
  /** What broke, when the play ended in an error rather than a win, a loss or a quit. */
  error?: string;
  /** A game that keeps its own play log (Drake's World's orders): its own record, read by its PlayReader. */
  native?: unknown;
}

/** Where a play happened: the browser, the screen, and whether the game had the whole screen. */
export interface PlayEnv {
  ua: string;
  /** The window's size in CSS pixels, and the pixel ratio. */
  w: number; h: number; dpr: number;
  /** Opened from a home-screen icon. */
  app: boolean;
  /** 'real': the browser's full screen; 'fill': the game filled the window; 'no': in the page. */
  full: 'real' | 'fill' | 'no';
}
export function playEnv(full: PlayEnv['full']): PlayEnv | undefined {
  if (typeof window === 'undefined') return undefined;
  const app = (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return { ua: navigator.userAgent.slice(0, 300), w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1, app, full };
}

/** Plays kept per game in this browser; the oldest go first. */
export const MAX_PLAYS = 40;
const PREFIX = 'games.plays.';

function store(): Storage | null { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } }

export function isPlayRecord(x: unknown): x is PlayRecord {
  const r = x as PlayRecord;
  if (!r || r.v !== 1 || typeof r.game !== 'string' || typeof r.at !== 'string') return false;
  if (r.log) return Array.isArray(r.log.ev) && typeof r.log.seed === 'number';
  return r.native !== undefined && r.native !== null;
}

export function readPlays(game: string): PlayRecord[] {
  const s = store();
  if (!s) return [];
  try {
    const list = JSON.parse(s.getItem(PREFIX + game) || '[]') as unknown[];
    return Array.isArray(list) ? list.filter(isPlayRecord) : [];
  } catch { return []; }
}

/** Keep a play (replacing an earlier save of the same play). Returns how many this game now has. */
export function savePlay(rec: PlayRecord): number {
  const s = store();
  if (!s) return 0;
  let list = [rec, ...readPlays(rec.game).filter((p) => p.at !== rec.at)].slice(0, MAX_PLAYS);
  // stay well inside the browser's few megabytes: drop the oldest until it fits
  while (list.length > 1) {
    const text = JSON.stringify(list);
    if (text.length < 1_500_000) {
      try { s.setItem(PREFIX + rec.game, text); return list.length; } catch { /* full: drop one more */ }
    }
    list = list.slice(0, -1);
  }
  try { s.setItem(PREFIX + rec.game, JSON.stringify(list)); } catch { return 0; }
  return list.length;
}

/** Every game's plays in this browser. */
export function allPlays(): PlayRecord[] {
  const s = store();
  if (!s) return [];
  const out: PlayRecord[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX)) out.push(...readPlays(k.slice(PREFIX.length)));
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export function clearPlays(game?: string) {
  const s = store();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(PREFIX) && (!game || k === PREFIX + game)) keys.push(k); }
  for (const k of keys) s.removeItem(k);
}

/** Hand the viewer a file of plays (on an iPad it goes to Files; from there AirDrop or mail it). */
export function downloadPlays(plays: PlayRecord[], name: string) {
  const blob = new Blob([JSON.stringify({ kind: 'nothing-up-plays', v: 1, plays }, null, 0)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** The plays in a saved file: the file the button makes, a bare list, or one play. */
export function playsInFile(json: unknown): PlayRecord[] {
  if (Array.isArray(json)) return json.filter(isPlayRecord);
  const j = json as { plays?: unknown };
  if (j && Array.isArray(j.plays)) return j.plays.filter(isPlayRecord);
  return isPlayRecord(json) ? [json] : [];
}

export const dayStamp = (d = new Date()) => d.toISOString().slice(0, 10);
