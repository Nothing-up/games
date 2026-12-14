/**
 * Recording a play, and playing it back (27 November 2026), the way Drake's World keeps every order with its tick. A
 * play is a seed plus what the input did on which step; because the rules use only the seeded random number and fixed
 * steps, feeding the same log to a fresh game gives the same game. The host keeps the last play to watch again, and
 * the tests use it to check a game really is repeatable.
 */
import type { Fling, Input } from './types.ts';

export interface PlayLog {
  v: 1;
  game: string;
  seed: number;
  checkpoint: boolean;
  /** The rules-changing choice the play started with (CreateOptions.variant). */
  variant?: string;
  /** How many steps the play lasted. */
  steps: number;
  /**
   * [step, change]: '+punch' went down, '-punch' came up, 't:812.5,340' a tap; for drags, 'p:812,340' the finger moved
   * there (whole units), 'p:-' it came up, 'f:812,340,-120,40' a fling (let go at x,y having moved dx,dy).
   */
  ev: [number, string][];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export class Recorder {
  readonly log: PlayLog;
  private prev = new Set<string>();
  private point: string | null = null;
  constructor(game: string, seed: number, checkpoint = false, variant?: string) {
    this.log = { v: 1, game, seed, checkpoint, steps: 0, ev: [] };
    if (variant !== undefined) this.log.variant = variant;
  }
  /** Note one step's input (call once per step, before the game steps). */
  add(input: Input) {
    const n = this.log.steps++;
    for (const a of input.pressed) {
      if (this.prev.has(a)) this.log.ev.push([n, '-' + a]); // let go and pressed again within the step
      this.log.ev.push([n, '+' + a]);
      if (!input.held.has(a)) this.log.ev.push([n, '-' + a]); // pressed and let go within the step
    }
    for (const a of this.prev) if (!input.held.has(a) && !input.pressed.has(a)) this.log.ev.push([n, '-' + a]);
    for (const a of input.held) if (!this.prev.has(a) && !input.pressed.has(a)) this.log.ev.push([n, '+' + a]);
    for (const t of input.taps) this.log.ev.push([n, `t:${r1(t.x)},${r1(t.y)}`]);
    // the finger's place is kept to whole units, and only when it moves, so a drag costs a few events, not one a step
    const p = input.point ? `${Math.round(input.point.x)},${Math.round(input.point.y)}` : null;
    if (p !== this.point) { this.log.ev.push([n, `p:${p ?? '-'}`]); this.point = p; }
    for (const f of input.flings || []) this.log.ev.push([n, `f:${r1(f.x)},${r1(f.y)},${r1(f.dx)},${r1(f.dy)}`]);
    this.prev = new Set(input.held);
  }
}

/**
 * The input as the game sees it after recording: the finger's place rounded the way the log keeps it. The host and the
 * harness step the game with this, so the live play and its replay see exactly the same numbers.
 */
export function asRecorded(input: Input): Input {
  return {
    ...input,
    taps: input.taps.map((t) => ({ x: r1(t.x), y: r1(t.y) })),
    point: input.point ? { x: Math.round(input.point.x), y: Math.round(input.point.y) } : null,
    flings: (input.flings || []).map((f) => ({ x: r1(f.x), y: r1(f.y), dx: r1(f.dx), dy: r1(f.dy) })),
  };
}

/** Gives back each step's input from a log. */
export class Player {
  private held = new Set<string>();
  private i = 0;
  step = 0;
  readonly log: PlayLog;
  constructor(log: PlayLog) { this.log = log; }
  get done() { return this.step >= this.log.steps; }
  private point: { x: number; y: number } | null = null;
  next(): Input {
    const pressed = new Set<string>();
    const taps: { x: number; y: number }[] = [];
    const flings: Fling[] = [];
    const ev = this.log.ev;
    while (this.i < ev.length && ev[this.i][0] === this.step) {
      const e = ev[this.i++][1];
      if (e[0] === '+') { this.held.add(e.slice(1)); pressed.add(e.slice(1)); }
      else if (e[0] === '-') this.held.delete(e.slice(1));
      else if (e.startsWith('t:')) { const [x, y] = e.slice(2).split(',').map(Number); taps.push({ x, y }); }
      else if (e.startsWith('p:')) { const v = e.slice(2); this.point = v === '-' ? null : (([x, y]) => ({ x, y }))(v.split(',').map(Number)); }
      else if (e.startsWith('f:')) { const [x, y, dx, dy] = e.slice(2).split(',').map(Number); flings.push({ x, y, dx, dy }); }
    }
    this.step++;
    return { held: new Set(this.held), pressed, taps, point: this.point && { ...this.point }, flings };
  }
}
