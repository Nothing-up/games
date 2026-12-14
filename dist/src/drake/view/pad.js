export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
/** Cursor speed at full tilt, and view speed, in screen pixels a second. */
export const CURSOR_SPEED = 900;
export const PAN_SPEED = 620;
const DEAD = 0.18;
/** A stick's tilt past the dead zone, squared so small tilts are fine and full tilts are fast. */
export function tilt(v) {
    const a = Math.abs(v);
    if (a < DEAD)
        return 0;
    const k = Math.min(1, (a - DEAD) / (1 - DEAD));
    return Math.sign(v) * k * k;
}
export class PadState {
    prev = [];
    read(raw, dt) {
        if (!raw) {
            this.prev = [];
            return null;
        }
        const held = new Set(), down = new Set(), up = new Set();
        raw.buttons.forEach((b, i) => {
            if (b)
                held.add(i);
            if (b && !this.prev[i])
                down.add(i);
            if (!b && this.prev[i])
                up.add(i);
        });
        this.prev = raw.buttons.slice();
        const [lx = 0, ly = 0, rx = 0, ry = 0] = raw.axes;
        // the triggers are analogue on most pads; LT and RT are zoom, not clicks
        const zoom = (raw.values[BTN.RT] ?? (held.has(BTN.RT) ? 1 : 0)) - (raw.values[BTN.LT] ?? (held.has(BTN.LT) ? 1 : 0));
        const px = tilt(rx) + (held.has(BTN.RIGHT) ? 1 : 0) - (held.has(BTN.LEFT) ? 1 : 0);
        const py = tilt(ry) + (held.has(BTN.DOWN) ? 1 : 0) - (held.has(BTN.UP) ? 1 : 0);
        const cursor = { dx: tilt(lx) * CURSOR_SPEED * dt, dy: tilt(ly) * CURSOR_SPEED * dt };
        const pan = { x: Math.max(-1, Math.min(1, px)) * PAN_SPEED * dt, y: Math.max(-1, Math.min(1, py)) * PAN_SPEED * dt };
        const z = Math.abs(zoom) < 0.1 ? 0 : zoom;
        const busy = Boolean(cursor.dx || cursor.dy || pan.x || pan.y || z || down.size || up.size);
        return { cursor, pan, zoom: z, held, down, up, busy };
    }
}
