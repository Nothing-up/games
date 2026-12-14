/**
 * Gamepad reader for Masaq's Reach — Sovereign Australia (powered by @thorp/games/engine/input).
 * Left stick pans the ORBIS TERRARUM chart, LT/RT zoom, A confirms focused control, Start ends round.
 */
import { readPadRaw } from '../../engine/input.js';
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.2;
function tilt(v) {
    const a = Math.abs(v);
    if (a < DEAD)
        return 0;
    const k = Math.min(1, (a - DEAD) / (1 - DEAD));
    return Math.sign(v) * k * k;
}
export class MasaqPad {
    prev = [];
    poll(dt, raw = readPadRaw()) {
        if (!raw) {
            this.prev = [];
            return null;
        }
        const down = new Set();
        raw.buttons.forEach((b, i) => {
            if (b && !this.prev[i])
                down.add(i);
        });
        this.prev = raw.buttons.slice();
        const [lx = 0, ly = 0] = raw.axes;
        const zoom = (raw.values[BTN.RT] ?? (raw.buttons[BTN.RT] ? 1 : 0)) - (raw.values[BTN.LT] ?? (raw.buttons[BTN.LT] ? 1 : 0));
        const panX = tilt(lx) * 420 * dt;
        const panY = tilt(ly) * 420 * dt;
        if (!panX && !panY && Math.abs(zoom) < 0.1 && !down.size)
            return null;
        return {
            panX,
            panY,
            zoom: Math.abs(zoom) < 0.1 ? 0 : zoom,
            endRound: down.has(BTN.START),
            resetView: down.has(BTN.B),
        };
    }
}
