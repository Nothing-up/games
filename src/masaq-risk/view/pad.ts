/**
 * Gamepad reader for Masaq's Reach — Sovereign Australia (built on `engine/input.ts` primitives).
 */
import { BTN, PadEdges, readPadRaw, tilt, triggerZoom, type PadRaw } from '../../engine/input.ts';

export { BTN };

export interface MasaqPadFrame {
  panX: number;
  panY: number;
  zoom: number;
  endRound: boolean;
  resetView: boolean;
}

export class MasaqPad {
  private edges = new PadEdges();

  poll(dt: number, raw: PadRaw | null = readPadRaw()): MasaqPadFrame | null {
    if (!raw) { this.edges.reset(); return null; }
    const { down } = this.edges.sample(raw.buttons);
    const [lx = 0, ly = 0] = raw.axes;
    const zoom = triggerZoom(raw);
    const panX = tilt(lx, 0.2) * 420 * dt;
    const panY = tilt(ly, 0.2) * 420 * dt;
    if (!panX && !panY && !zoom && !down.size) return null;
    return {
      panX,
      panY,
      zoom,
      endRound: down.has(BTN.START),
      resetView: down.has(BTN.B),
    };
  }
}
