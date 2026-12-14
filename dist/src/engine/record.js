const r1 = (v) => Math.round(v * 10) / 10;
export class Recorder {
    log;
    prev = new Set();
    point = null;
    constructor(game, seed, checkpoint = false, variant) {
        this.log = { v: 1, game, seed, checkpoint, steps: 0, ev: [] };
        if (variant !== undefined)
            this.log.variant = variant;
    }
    /** Note one step's input (call once per step, before the game steps). */
    add(input) {
        const n = this.log.steps++;
        for (const a of input.pressed) {
            if (this.prev.has(a))
                this.log.ev.push([n, '-' + a]); // let go and pressed again within the step
            this.log.ev.push([n, '+' + a]);
            if (!input.held.has(a))
                this.log.ev.push([n, '-' + a]); // pressed and let go within the step
        }
        for (const a of this.prev)
            if (!input.held.has(a) && !input.pressed.has(a))
                this.log.ev.push([n, '-' + a]);
        for (const a of input.held)
            if (!this.prev.has(a) && !input.pressed.has(a))
                this.log.ev.push([n, '+' + a]);
        for (const t of input.taps)
            this.log.ev.push([n, `t:${r1(t.x)},${r1(t.y)}`]);
        // the finger's place is kept to whole units, and only when it moves, so a drag costs a few events, not one a step
        const p = input.point ? `${Math.round(input.point.x)},${Math.round(input.point.y)}` : null;
        if (p !== this.point) {
            this.log.ev.push([n, `p:${p ?? '-'}`]);
            this.point = p;
        }
        for (const f of input.flings || [])
            this.log.ev.push([n, `f:${r1(f.x)},${r1(f.y)},${r1(f.dx)},${r1(f.dy)}`]);
        this.prev = new Set(input.held);
    }
}
/**
 * The input as the game sees it after recording: the finger's place rounded the way the log keeps it. The host and the
 * harness step the game with this, so the live play and its replay see exactly the same numbers.
 */
export function asRecorded(input) {
    return {
        ...input,
        taps: input.taps.map((t) => ({ x: r1(t.x), y: r1(t.y) })),
        point: input.point ? { x: Math.round(input.point.x), y: Math.round(input.point.y) } : null,
        flings: (input.flings || []).map((f) => ({ x: r1(f.x), y: r1(f.y), dx: r1(f.dx), dy: r1(f.dy) })),
    };
}
/** Gives back each step's input from a log. */
export class Player {
    held = new Set();
    i = 0;
    step = 0;
    log;
    constructor(log) { this.log = log; }
    get done() { return this.step >= this.log.steps; }
    point = null;
    next() {
        const pressed = new Set();
        const taps = [];
        const flings = [];
        const ev = this.log.ev;
        while (this.i < ev.length && ev[this.i][0] === this.step) {
            const e = ev[this.i++][1];
            if (e[0] === '+') {
                this.held.add(e.slice(1));
                pressed.add(e.slice(1));
            }
            else if (e[0] === '-')
                this.held.delete(e.slice(1));
            else if (e.startsWith('t:')) {
                const [x, y] = e.slice(2).split(',').map(Number);
                taps.push({ x, y });
            }
            else if (e.startsWith('p:')) {
                const v = e.slice(2);
                this.point = v === '-' ? null : (([x, y]) => ({ x, y }))(v.split(',').map(Number));
            }
            else if (e.startsWith('f:')) {
                const [x, y, dx, dy] = e.slice(2).split(',').map(Number);
                flings.push({ x, y, dx, dy });
            }
        }
        this.step++;
        return { held: new Set(this.held), pressed, taps, point: this.point && { ...this.point }, flings };
    }
}
