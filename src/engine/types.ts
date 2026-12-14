/**
 * The cartridge: what every game hands the shared engine (27 November 2026). A game is a folder under src/game/<id>/
 * with a `cartridge.ts` whose default export is a Cartridge, plus one line in src/game/registry.ts. The host
 * (host.ts) owns everything a game should not have to write again: the canvas and its sharpness, the fixed-step loop,
 * pausing, full screen, sound on and off, the keyboard, touch buttons, gamepads and taps, the title, pause and
 * win/lose cards, best scores, and recording a play so it can be watched again.
 *
 * Rules stay in the game. The engine never knows what a punch or a sailor is; it only moves input in and pictures out.
 */
import type { GameAudio, Voice } from './audio.ts';
import type { Certificate } from './certificate.ts';
import type { Rng } from './rng.ts';

/** One thing the player can do, and the keys, gamepad buttons and touch button that do it. */
export interface ActionSpec {
  id: string;
  /** The touch button's label and the controls card's name for it. */
  label: string;
  /** KeyboardEvent.code values, e.g. ['ArrowLeft', 'KeyA']. */
  keys: string[];
  /** Standard-mapping gamepad buttons (0 A, 1 B, 2 X, 3 Y, 12-15 the d-pad). */
  buttons?: number[];
  /** The left stick: 'left' | 'right' | 'up' | 'down'. */
  stick?: 'left' | 'right' | 'up' | 'down';
  /** Which side of the screen its touch button sits on. */
  pad?: 'left' | 'right';
}

export interface GameMeta {
  id: string;
  title: string;
  /** One line under the title. */
  tagline: string;
  /** Who designed it, in the words shown on the page (no names of children). */
  designedBy: string;
  /** The picture's fixed size in game units; the host scales it to fit. */
  width: number;
  height: number;
  actions: ActionSpec[];
  /** True when the game is played by tapping or clicking on the picture. */
  taps?: boolean;
  /** 'host': the host draws the title and the end cards. 'own': the game draws its own (a game for non-readers). */
  shell: 'host' | 'own';
  /** Lines for the host's title card: how to play. */
  howTo?: string[];
  /** The same on a touch screen, naming the touch buttons rather than keys (falls back to howTo). */
  howToTouch?: string[];
  /** What a best is: the fastest win, or the highest score. */
  best?: 'time' | 'score';
}

/** What the player did since the last step. */
export interface Input {
  held: ReadonlySet<string>;
  /** Actions that went down since the last step (edges, so a tap of a key is never missed). */
  pressed: ReadonlySet<string>;
  /** Taps and clicks on the picture, in game units. */
  taps: readonly { x: number; y: number }[];
  /**
   * Drags (28 November 2026): where a finger or the mouse button is held down on the picture now, or null when it is
   * up. Only games with `taps` get it; a press still arrives as a tap first, so a game that ignores drags is unchanged.
   */
  point?: { x: number; y: number } | null;
  /** Drags let go of since the last step: where the finger came up, and how far it moved from where it went down. */
  flings?: readonly Fling[];
}

/** A drag that ended: let go at (x, y), having moved (dx, dy) since it went down. */
export interface Fling { x: number; y: number; dx: number; dy: number }
/** A drag shorter than this (game units) is a tap, not a fling. */
export const FLING_MIN = 40;

export type Phase = 'play' | 'won' | 'lost';
export interface Status {
  phase: Phase;
  /** The end card's big word ('YOU WIN!', 'CRUMBLED!'). */
  title?: string;
  /** Seconds played, for a best time. */
  time?: number;
  score?: number;
  /** Lines for the host's end card. */
  lines?: string[];
  /** After losing, start again here rather than from the beginning ('checkpoint' is passed to create). */
  checkpoint?: boolean;
}

/** What the host gives a game. Everything works headless (tests) as well as in the browser. */
export interface Services {
  rng: Rng;
  audio: GameAudio;
  voice: Voice;
  /** True in the node tests and in replays being fast-forwarded: skip anything slow that only decorates. */
  headless: boolean;
  /** True while the host plays back a recorded play: no microphone, nothing that reaches outside the game. */
  replay?: boolean;
}

/** A game in play. */
export interface Instance {
  /** One fixed step of the rules (1/60 s). */
  step(input: Input): void;
  /** Draw the picture. ctx is already scaled so one unit is one game unit; clock is wall time for decoration. */
  draw(ctx: CanvasRenderingContext2D, clock: number): void;
  status(): Status;
  /** Anything a test needs to see (positions to tap, health). */
  peek?(): unknown;
  /**
   * A few numbers for the playtest report: how far the player got and how many (a phase, a count, health left).
   * Kept with every saved play, and worked out again when the report replays it.
   */
  summary?(): Record<string, string | number | boolean>;
  dispose?(): void;
  /**
   * A tap on the picture, called inside the tap's own event (28 November 2026), before it goes to step() as input.
   * For things a browser allows only in a user gesture: opening the camera for a drawing, the microphone for a voice.
   * It must not change the rules (a replay never calls it). Return true to keep the tap out of the game's input.
   */
  uiTap?(x: number, y: number): boolean;
  /** A certificate to print now (a crown won, a sticker sheet), or null: the host shows a print button while there is one. */
  certificate?(): Certificate | null;
}

export interface CreateOptions {
  seed: number;
  checkpoint?: boolean;
  /** Which version of the game the player chose (a giant with its own power, say): it changes the rules, so a replay needs it. */
  variant?: string;
}

export interface Cartridge {
  meta: GameMeta;
  create(svc: Services, opts: CreateOptions): Instance;
  /** Asked as each play starts: the player's current choice that changes the rules. Kept with the play for replays. */
  variant?(): string | undefined;
  /** Effects from the shared library to fetch at start (names in public/drake/sounds). */
  sounds?: string[];
  /**
   * The narrator's lines. Recorded files live at public/games/<id>/voice/<line id>.mp3, made by
   * backend/scripts/game_voices.py from `lines.ts`; a missing file falls back to the browser's speech.
   */
  voice?: { ids: string[]; text(id: string): string; /** where the recordings are, if not /games/<id>/voice/ (a level sharing another's voices) */ base?: string };
  /**
   * Start fetching the pictures a play will need (through engine/assets.ts gameImage), so the host's loading card can
   * wait for them before the title. A game whose pictures are fetched in create() or drawTitle() needs none.
   */
  preload?(): void;
  /** Optional art behind the host's title card (the game's hero, say). */
  drawTitle?(ctx: CanvasRenderingContext2D, clock: number): void;
  /**
   * A tap or click on the host's title screen, in game units (28 November 2026), for buttons the game draws there with
   * drawTitle. Return true when the tap hit one of them: the host then does not start the play.
   */
  titleTap?(x: number, y: number): boolean;
}

export const STEP = 1 / 60;
