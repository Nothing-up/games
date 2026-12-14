/**
 * Drake's World on a gamepad, built on the shared `engine/input.ts` primitives.
 */
import { BTN, PadEdges, tilt, triggerZoom, type PadRaw } from '../../engine/input.ts';

export { BTN, tilt };

/** Cursor speed at full tilt, and view speed, in screen pixels a second. */
export const CURSOR_SPEED = 900;
export const PAN_SPEED = 620;

export interface PadFrame {
  cursor: { dx: number; dy: number };
  pan: { x: number; y: number };
  zoom: number;
  held: Set<number>;
  down: Set<number>;
  up: Set<number>;
  busy: boolean;
}

export class PadState {
  private edges = new PadEdges();

  read(raw: PadRaw | null, dt: number): PadFrame | null {
    if (!raw) { this.edges.reset(); return null; }
    const { held, down, up } = this.edges.sample(raw.buttons);
    const [lx = 0, ly = 0, rx = 0, ry = 0] = raw.axes;
    const z = triggerZoom(raw);
    const px = tilt(rx) + (held.has(BTN.RIGHT) ? 1 : 0) - (held.has(BTN.LEFT) ? 1 : 0);
    const py = tilt(ry) + (held.has(BTN.DOWN) ? 1 : 0) - (held.has(BTN.UP) ? 1 : 0);
    const cursor = { dx: tilt(lx) * CURSOR_SPEED * dt, dy: tilt(ly) * CURSOR_SPEED * dt };
    const pan = { x: Math.max(-1, Math.min(1, px)) * PAN_SPEED * dt, y: Math.max(-1, Math.min(1, py)) * PAN_SPEED * dt };
    const busy = Boolean(cursor.dx || cursor.dy || pan.x || pan.y || z || down.size || up.size);
    return { cursor, pan, zoom: z, held, down, up, busy };
  }
}
