/**
 * Playing a cartridge with no screen (27 November 2026), for tests: every game should have a scripted player that
 * must win (tests/games/<id>.test.ts), the way Drake's World keeps every mission winnable. The same input passes
 * through InputState and the Recorder as on the page, so `replayed` can check the game is repeatable.
 */
import { GameAudio, Voice } from './audio.ts';
import { InputState } from './input.ts';
import { Player, Recorder, asRecorded, type PlayLog } from './record.ts';
import { makeRng } from './rng.ts';
import { STEP, type Cartridge, type Instance, type Services, type Status } from './types.ts';

export function headlessServices(seed: number): Services {
  const audio = new GameAudio({ headless: true });
  return { rng: makeRng(seed), audio, voice: new Voice(audio), headless: true };
}

/** What a scripted player does on one step: actions to hold, actions to tap, places to tap on the picture. */
export interface Move {
  hold?: string[]; press?: string[]; taps?: { x: number; y: number }[];
  /** A drag: put the finger down here (that is a tap too), move it here, or lift it here. */
  down?: { x: number; y: number }; move?: { x: number; y: number }; up?: { x: number; y: number };
}
export type Brain = (inst: Instance, step: number) => Move | void;

export interface Played { status: Status; inst: Instance; log: PlayLog; seconds: number; svc: Services }

export function playHeadless(cart: Cartridge, o: { seed: number; brain: Brain; seconds: number; checkpoint?: boolean; variant?: string; stopAtEnd?: boolean }): Played {
  const svc = headlessServices(o.seed);
  const inst = cart.create(svc, { seed: o.seed, checkpoint: o.checkpoint, variant: o.variant });
  const input = new InputState();
  const rec = new Recorder(cart.meta.id, o.seed, Boolean(o.checkpoint), o.variant);
  let held = new Set<string>();
  const steps = Math.round(o.seconds / STEP);
  let status = inst.status();
  for (let i = 0; i < steps; i++) {
    const mv = o.brain(inst, i) || {};
    const want = new Set(mv.hold || []);
    for (const a of held) if (!want.has(a)) input.set('key', a, false);
    for (const a of want) input.set('key', a, true);
    held = want;
    for (const a of mv.press || []) { if (!want.has(a)) { input.set('touch', a, true); input.set('touch', a, false); } }
    for (const t of mv.taps || []) input.tap(t.x, t.y);
    if (mv.down) input.pointerDown(mv.down.x, mv.down.y);
    if (mv.move) input.pointerMove(mv.move.x, mv.move.y);
    if (mv.up) input.pointerUp(mv.up.x, mv.up.y);
    const inp = asRecorded(input.take());
    rec.add(inp);
    inst.step(inp);
    status = inst.status();
    if (o.stopAtEnd !== false && status.phase !== 'play') break;
  }
  return { status, inst, log: rec.log, seconds: rec.log.steps * STEP, svc };
}

/** Feed a recorded play to a fresh game and give back where it ended. */
export function replayed(cart: Cartridge, log: PlayLog): { status: Status; inst: Instance } {
  const inst = cart.create(headlessServices(log.seed), { seed: log.seed, checkpoint: log.checkpoint, variant: log.variant });
  const p = new Player(log);
  while (!p.done) inst.step(p.next());
  return { status: inst.status(), inst };
}
