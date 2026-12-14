/**
 * Every game on the site, in one list (27 November 2026). The menus (lib/crumbs.ts), the New here page and the /play
 * pages are all made from it, so adding a game is a folder under src/game/<id>/ and one entry here
 * (`pnpm new-game <id> "<Title>"` writes both). Light on purpose: the site menus import this file, and each game's code
 * loads only when its page asks for it.
 */
import type { PlayReader } from './engine/report.ts';
import type { Cartridge } from './engine/types.ts';

export interface GameEntry {
  id: string;
  title: string;
  /** The menu's short line. */
  note: string;
  /** A sentence for the New here page and the /play list. */
  blurb: string;
  /**
   * 'cartridge': runs on the shared host at /play/<id>. 'frame': brings its own screen in its own sandboxed frame (Drake's
   * World, an RTS with an interface of its own) and joins the engine for its page, plays, report and gamepads.
   */
  kind: 'cartridge' | 'frame';
  /** 'house': ours, runs on the page. 'outside': made by someone else, always runs in a sandboxed frame. */
  trust: 'house' | 'outside';
  /** Who it is for, in plain words. */
  ages: string;
  href: string;
  /** The game's folder under src/game/ (cartridges only). */
  folder?: string;
  /** The cartridge's file in that folder, when it is not cartridge.ts (a second level sharing a folder). */
  entry?: string;
  load?: () => Promise<{ default: Cartridge }>;
  /** A 'frame' game's plays reader for the playtest report (a cartridge is read through its cartridge). */
  reader?: () => Promise<{ default: PlayReader }>;
}

export const GAMES: GameEntry[] = [
  {
    id: 'drake', title: 'Drake’s World', note: 'the Sea Dogs campaign · a strategy game', kind: 'frame', trust: 'house', ages: 'older players',
    blurb: 'A real-time strategy game at sea: the Sea Dogs campaign, twelve missions from Plymouth to Gravelines. Mouse, touch or a gamepad.',
    href: '/play/drake', folder: 'drake', reader: () => import('./drake/plays.ts'),
  },
  {
    id: 'masaq-risk', title: 'Sovereign Australia', note: 'sovereign strategy · Australia vs Edith Cowan', kind: 'frame', trust: 'house', ages: 'older players',
    blurb: 'Play as Australia across 70 charted nations against Edith Cowan: renegotiate treaties, trade critical minerals for silicon links, build clean-backed sovereign data centres, and train capable Australian models.',
    href: '/play/masaq-risk', folder: 'masaq-risk', reader: () => import('./masaq-risk/plays.ts'),
  },
  {
    id: 'rock-giant', title: 'Rock Giant', note: 'a monster game in two stages · the town and the Colossus, the castle and the dragon', kind: 'cartridge', trust: 'house', ages: 'eight and up',
    blurb: 'A monster game in two stages: stomp through a Tudor town as a giant made of rock and beat the Clockwork Colossus, then smash the castle on the hill and pull the fire-breathing dragon out of the sky.',
    href: '/play/rock-giant', folder: 'rockgiant', load: () => import('./rockgiant/cartridge.ts'),
  },
  {
    id: 'kraken', title: 'Inky the Kraken', note: 'a tapping game for little ones · throw the sailors, ink the crab', kind: 'cartridge', trust: 'house', ages: 'four and up, no reading',
    blurb: 'A tapping game for little ones, and it talks, so no reading needed: throw the sailors off the ships, squirt ink at the giant crab, win the crown.',
    href: '/play/kraken', folder: 'kraken', load: () => import('./kraken/cartridge.ts'),
  },
  {
    id: 'harbour', title: 'The Harbour', note: 'two brothers at once · the giant on the docks, Inky in the sea', kind: 'cartridge', trust: 'house', ages: 'two players, eight and five (or one alone)',
    blurb: 'The brothers’ level: one plays the Rock Giant on the docks with the keys or buttons, the other taps the sea as Inky. Sink the ships, swat the cannonballs, beat the Admiral’s flagship together.',
    href: '/play/harbour', folder: 'harbour', load: () => import('./harbour/cartridge.ts'),
  },
];

export const gameById = (id: string) => GAMES.find((g) => g.id === id);
