/**
 * Input as actions, not keys (27 November 2026). A game asks whether `punch` is held or was pressed, never about the J
 * key. The host feeds this from the keyboard, the on-screen touch buttons, gamepads and taps; each source holds an
 * action separately, so letting go of a key does not cancel the same action held on a gamepad.
 */
import { FLING_MIN } from './types.js';
export class InputState {
    by = new Map();
    fresh = new Set();
    taps = [];
    // a drag on the picture: where it went down, where it is now, and the flings let go of since the last step
    down = null;
    at = null;
    flings = [];
    /** A finger or the mouse went down on the picture: a tap, and the start of a possible drag. */
    pointerDown(x, y) { this.taps.push({ x, y }); this.down = { x, y }; this.at = { x, y }; }
    pointerMove(x, y) { if (this.down)
        this.at = { x, y }; }
    /** Let go: a fling if it moved far enough from where it went down. */
    pointerUp(x, y) {
        if (!this.down)
            return;
        const dx = x - this.down.x, dy = y - this.down.y;
        if (Math.hypot(dx, dy) >= FLING_MIN)
            this.flings.push({ x, y, dx, dy });
        this.down = null;
        this.at = null;
    }
    set(source, action, on) {
        let s = this.by.get(action);
        if (!s) {
            s = new Set();
            this.by.set(action, s);
        }
        const was = s.size > 0;
        if (on)
            s.add(source);
        else
            s.delete(source);
        if (!was && s.size > 0)
            this.fresh.add(action);
    }
    tap(x, y) { this.taps.push({ x, y }); }
    isHeld(action) { return (this.by.get(action)?.size ?? 0) > 0; }
    /** What happened since the last call: held now, pressed since, taps since. */
    take() {
        const held = new Set();
        for (const [a, s] of this.by)
            if (s.size)
                held.add(a);
        const out = { held, pressed: new Set(this.fresh), taps: this.taps.slice(), point: this.at && { ...this.at }, flings: this.flings.slice() };
        this.fresh.clear();
        this.taps.length = 0;
        this.flings.length = 0;
        return out;
    }
    /** Let go of everything (the window lost focus). */
    release() { this.by.clear(); this.fresh.clear(); this.taps.length = 0; this.flings.length = 0; this.down = null; this.at = null; }
}
/** KeyboardEvent.code → the actions it drives. */
export function keyMap(actions) {
    const m = new Map();
    for (const a of actions)
        for (const k of a.keys)
            m.set(k, [...(m.get(k) || []), a.id]);
    return m;
}
export function readPadRaw() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads)
        return null;
    let pads;
    try {
        pads = [...navigator.getGamepads()];
    }
    catch {
        return null;
    } // a frame without the gamepad permission
    const pad = pads.find((p) => p && p.connected);
    if (!pad)
        return null;
    return { axes: [...pad.axes], buttons: pad.buttons.map((b) => b.pressed), values: pad.buttons.map((b) => b.value) };
}
/** Which actions the first connected gamepad holds right now (standard mapping). */
export function readGamepad(actions) {
    const pad = readPadRaw();
    if (!pad)
        return null;
    const on = new Set();
    const [ax = 0, ay = 0] = pad.axes;
    for (const a of actions) {
        if (a.buttons?.some((b) => pad.buttons[b]))
            on.add(a.id);
        if (a.stick === 'left' && ax < -0.5)
            on.add(a.id);
        if (a.stick === 'right' && ax > 0.5)
            on.add(a.id);
        if (a.stick === 'up' && ay < -0.5)
            on.add(a.id);
        if (a.stick === 'down' && ay > 0.5)
            on.add(a.id);
    }
    return on;
}
/** The common actions most games want, to spread into a meta.actions list and adjust. */
export const MOVE_LEFT = { id: 'left', label: '◀', keys: ['ArrowLeft', 'KeyA'], buttons: [14], stick: 'left', pad: 'left' };
export const MOVE_RIGHT = { id: 'right', label: '▶', keys: ['ArrowRight', 'KeyD'], buttons: [15], stick: 'right', pad: 'left' };
export const JUMP = { id: 'jump', label: 'Jump', keys: ['ArrowUp', 'KeyW', 'Space'], buttons: [0, 12], pad: 'right' };
