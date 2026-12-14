import { drawShip, gunPorts, hasHull, hullReach } from './ships.js';
const GOLD = '#edd193', RED = '#e47166';
const MAX = 3000, MIN = 600;
/** Seconds a wake lasts, and its four steps of fading. */
const WAKE_LIFE = 1.0;
const WAKE_ALPHA = [0.34, 0.22, 0.12, 0.05];
/** Below the ships: the sea's things. Everything else draws over them. */
const UNDER = new Set(['plank', 'splash', 'bubble', 'sink', 'wakeRing']);
export class Fx {
    host;
    particles = [];
    budget = MAX;
    /** The camera at the last draw, for "is it near": x, y, w, h in world pixels. */
    cam = { x: 0, y: 0, w: 800, h: 500 };
    shakeOn = true;
    shakeAmp = 0;
    shakeT = 0;
    wakes = new Map();
    smokeT = new Map();
    sprites = {};
    now = 0;
    constructor(host) {
        this.host = host;
        try {
            if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
                this.shakeOn = false;
        }
        catch { /* no media queries */ }
    }
    reset() { this.particles = []; this.wakes.clear(); this.smokeT.clear(); this.shakeAmp = 0; }
    /** Called each frame with the frame's work time: a slow frame lowers the ceiling, a quick one lets it climb. */
    adapt(ms) {
        if (ms > 12)
            this.budget = Math.max(MIN, Math.floor(this.budget * 0.85));
        else
            this.budget = Math.min(MAX, this.budget + 10);
    }
    push(p) { if (this.particles.length < this.budget)
        this.particles.push(p); }
    wind() {
        const w = this.host.sim.s.wind;
        if (!w || w.k < 0.02)
            return { x: 0, y: 0 };
        return { x: Math.cos(w.a) * w.k * 26, y: Math.sin(w.a) * w.k * 26 };
    }
    /** 0 far off, 1 in the middle of the view. */
    near(x, y) {
        const c = this.cam, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
        return Math.max(0, 1 - Math.hypot(x - cx, y - cy) / Math.max(c.w, c.h));
    }
    shake(amp) {
        if (!this.shakeOn || amp < 0.3)
            return;
        if (amp > this.shakeAmp * (this.shakeT / 0.25)) {
            this.shakeAmp = Math.min(6, amp);
            this.shakeT = 0.25;
        }
    }
    /** The offset to draw the chart at this frame, in world pixels. */
    shakeOffset() {
        if (this.shakeT <= 0)
            return { x: 0, y: 0 };
        const a = this.shakeAmp * (this.shakeT / 0.25);
        return { x: (Math.random() * 2 - 1) * a, y: (Math.random() * 2 - 1) * a };
    }
    // ---- events ---------------------------------------------------------------------------------------------------
    onEvent(e) {
        if (e.t !== 'fx')
            return;
        const P = (p) => this.push(p);
        switch (e.fx) {
            case 'fire':
                this.fire(e);
                break;
            case 'hit':
                this.hit(e.x, e.y, e.k || 'hull', e.a ?? 0);
                break;
            case 'boom':
                this.hit(e.x, e.y, 'hull', Math.random() * 6.28);
                break;
            case 'float':
                P({ k: 'float', x: e.x, y: e.y, t: 0.9, max: 0.9, text: e.text });
                break;
            case 'ring':
                P({ k: 'ring', x: e.x, y: e.y, t: 0.5, max: 0.5, r: e.r });
                break;
            case 'spark':
                P({ k: 'spark', x: e.x, y: e.y, t: 0.2, max: 0.2 });
                break;
            case 'blast':
                P({ k: 'blast', x: e.x, y: e.y, t: 0.6, max: 0.6, r: e.r || 60 });
                for (let i = 0; i < 12; i++) {
                    const a = Math.random() * 6.28, s = 40 + Math.random() * 90;
                    P({ k: 'chip', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, t: 0.5, max: 0.5, color: i % 2 ? '#ff9944' : '#ffe082' });
                }
                for (let i = 0; i < 5; i++)
                    this.smoke(e.x + (Math.random() - 0.5) * 30, e.y + (Math.random() - 0.5) * 30, 'dark', 1.4, 0, 0, 0.1 * i);
                this.shake(6 * this.near(e.x, e.y));
                break;
            case 'chop':
                for (let i = 0; i < 5; i++) {
                    const a = Math.random() * 6.28, s = 28 + Math.random() * 44;
                    P({ k: 'chip', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 16, t: 0.38, max: 0.38, color: i === 0 ? GOLD : '#c48f4f' });
                }
                P({ k: 'shake', x: e.x, y: e.y, t: 0.22, max: 0.22, r: e.r });
                break;
            case 'bundle':
                P({ k: 'bundle', x: e.x, y: e.y, tx: e.tx, ty: e.ty, t: 0.35, max: 0.35, color: e.color });
                break;
            case 'deposit':
                for (let i = 0; i < 3; i++)
                    P({ k: 'bundle', x: e.x + (i - 1) * 5, y: e.y, tx: (e.tx ?? e.x) + (i - 1) * 6, ty: e.ty ?? e.y, t: 0.35 + i * 0.08, max: 0.35 + i * 0.08, color: e.color });
                break;
            case 'sink': {
                // tx carries her heading
                P({ k: 'sink', x: e.x, y: e.y, t: 2.5, max: 2.5, r: e.r, art: e.art, team: e.color, text: e.text, a: e.tx ?? 0 });
                const n = 3 + Math.round((e.r || 15) / 8);
                for (let i = 0; i < n; i++) {
                    const a = Math.random() * 6.28, s = 6 + Math.random() * 16;
                    P({ k: 'plank', x: e.x + Math.cos(a) * 6, y: e.y + Math.sin(a) * 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 7 + Math.random() * 2, max: 9, a: Math.random() * 3, g: (Math.random() - 0.5) * 0.6, r: 3.5 + Math.random() * 4 });
                }
                this.splash(e.x, e.y, 1.4);
                this.shake(3 * this.near(e.x, e.y));
                break;
            }
            case 'fall':
                P({ k: 'fall', x: e.x, y: e.y, t: 1, max: 1, team: e.color });
                break;
            case 'collapse':
                P({ k: 'collapse', x: e.x, y: e.y, t: 2.2, max: 2.2, r: e.r });
                for (let i = 0; i < 16; i++) {
                    const a = Math.random() * 6.28, s = 30 + Math.random() * 80;
                    P({ k: 'chip', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, t: 0.8, max: 0.8, color: i % 3 ? '#6b5a48' : '#ff9944' });
                }
                for (let i = 0; i < 6; i++)
                    this.smoke(e.x + (Math.random() - 0.5) * (e.r || 24), e.y + (Math.random() - 0.5) * (e.r || 24), 'dust', 1.6, 0, 0, i * 0.08);
                this.shake(4 * this.near(e.x, e.y));
                break;
        }
    }
    /** A puff of smoke: 'powder' white, 'dark' from fire, 'dust' off stone. vx, vy is its first push; it then drifts. */
    smoke(x, y, kind, size, vx = 0, vy = 0, wait = 0) {
        const life = kind === 'dark' ? 2.4 : kind === 'dust' ? 1.3 : 2.2 + Math.random() * 0.8;
        this.push({ k: 'smoke', x, y, vx, vy, t: life, max: life, r: size, color: kind, wait, a: Math.random() * 6.28 });
    }
    splash(x, y, size = 1) {
        this.push({ k: 'splash', x, y, t: 0.7, max: 0.7, r: size });
        for (let i = 0; i < 6; i++) {
            const a = Math.random() * 6.28, s = (20 + Math.random() * 30) * size;
            this.push({ k: 'drop', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.45, max: 0.45 });
        }
    }
    fire(e) {
        const tx = e.tx ?? e.x, ty = e.ty ?? e.y, r = e.r || 15;
        const dist = Math.hypot(tx - e.x, ty - e.y);
        if (e.k === 'fort') {
            const a = e.a ?? 0, px = e.x + Math.cos(a) * (r - 2), py = e.y + Math.sin(a) * (r - 2);
            this.muzzle(px, py, a, 1.2, 0);
            this.ball(px, py, tx, ty, dist, 0.06);
            this.shake(2 * this.near(e.x, e.y));
            return;
        }
        const h = e.a ?? 0, ch = Math.cos(h), sh = Math.sin(h);
        if (e.k !== 'side' || !e.text || !hasHull(e.text)) {
            // chase guns: one flash at the bow
            const reach = e.text && hasHull(e.text) ? hullReach(e.text, r) : r;
            const gun = e.k === 'side' ? Math.atan2(ty - e.y, tx - e.x) : h;
            this.muzzle(e.x + Math.cos(gun) * reach, e.y + Math.sin(gun) * reach, gun, r / 16, 0);
            this.shake(1 * this.near(e.x, e.y));
            return;
        }
        // a broadside: which side faces the target, then each port down it, bow to stern
        const side = -(tx - e.x) * sh + (ty - e.y) * ch >= 0 ? 1 : -1;
        const gun = Math.atan2(ch * side, -sh * side); // straight out of that side
        const ports = gunPorts(e.text, r);
        const size = r / 16;
        let extra = Math.min(3, ports.length - 1);
        ports.forEach((p, i) => {
            const lx = p.x, ly = p.y * side;
            const wx = e.x + ch * lx - sh * ly, wy = e.y + sh * lx + ch * ly;
            const wait = i * (0.02 + Math.random() * 0.02);
            this.muzzle(wx, wy, gun, size, wait);
            // a few ports throw balls of their own, short or wide of the mark
            if (extra > 0 && i % Math.max(1, Math.floor(ports.length / 3)) === 1) {
                extra--;
                this.ball(wx, wy, tx, ty, dist, wait);
            }
        });
        this.shake(Math.min(6, 1.2 + ports.length * 0.35 * size) * this.near(e.x, e.y));
    }
    muzzle(x, y, a, size, wait) {
        this.push({ k: 'flash', x, y, a, t: 0.12, max: 0.12, r: size, wait });
        const push = 26 + Math.random() * 14;
        this.smoke(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 'powder', size, Math.cos(a) * push, Math.sin(a) * push, wait);
    }
    /** A ball only the screen sees: it falls into the sea near the mark and splashes. */
    ball(x, y, tx, ty, dist, wait) {
        const ang = Math.atan2(ty - y, tx - x) + (Math.random() - 0.5) * 0.14;
        const d = dist * (0.85 + Math.random() * 0.3) + (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 18);
        const ex = x + Math.cos(ang) * d, ey = y + Math.sin(ang) * d;
        const time = Math.max(0.15, d / 320);
        this.push({ k: 'ball', x, y, tx: ex, ty: ey, vx: x, vy: y, t: time, max: time, wait, g: Math.min(1, d / 300) });
    }
    hit(x, y, kind, a) {
        const P = (p) => this.push(p);
        if (kind === 'water') {
            this.splash(x, y, 1);
            return;
        }
        if (kind === 'hull') {
            P({ k: 'flashHit', x, y, t: 0.09, max: 0.09 });
            for (let i = 0; i < 8; i++) {
                const b = a + (Math.random() - 0.5) * 2.2, s = 40 + Math.random() * 80;
                P({ k: 'splinter', x, y, vx: Math.cos(b) * s, vy: Math.sin(b) * s, t: 0.5 + Math.random() * 0.3, max: 0.8, a: Math.random() * 3, g: (Math.random() - 0.5) * 14 });
            }
            this.smoke(x, y, 'powder', 0.6);
            return;
        }
        if (kind === 'stone') {
            for (let i = 0; i < 8; i++) {
                const b = a + Math.PI + (Math.random() - 0.5) * 2.4, s = 30 + Math.random() * 60;
                P({ k: 'chip', x, y, vx: Math.cos(b) * s, vy: Math.sin(b) * s, t: 0.5, max: 0.5, color: i % 2 ? '#8b8072' : '#c9bca6' });
            }
            this.smoke(x, y, 'dust', 1);
            return;
        }
        // troops: a little dust
        this.smoke(x, y, 'dust', 0.6);
        for (let i = 0; i < 3; i++) {
            const b = Math.random() * 6.28, s = 20 + Math.random() * 30;
            P({ k: 'chip', x, y, vx: Math.cos(b) * s, vy: Math.sin(b) * s, t: 0.35, max: 0.35, color: '#b9a585' });
        }
    }
    // ---- per frame: wakes and burning ships ------------------------------------------------------------------------
    /** A ship's place this frame: keeps her wake and, past two thirds lost, her trail of smoke. */
    track(id, x, y, a, reach, beam, moving, burning, dt) {
        let tr = this.wakes.get(id);
        if (!tr) {
            tr = [];
            this.wakes.set(id, tr);
        }
        const last = tr[tr.length - 1];
        if (moving && (!last || this.now - last.t > 0.05))
            tr.push({ x: x - Math.cos(a) * reach, y: y - Math.sin(a) * reach, a, t: this.now, w: beam * 0.45, l: reach * 2 });
        if (burning && dt > 0) {
            const s = (this.smokeT.get(id) || 0) + dt;
            if (s > 0.14) {
                this.smokeT.set(id, 0);
                this.smoke(x + (Math.random() - 0.5) * 6, y + (Math.random() - 0.5) * 6, 'dark', 0.7 + reach / 40);
            }
            else
                this.smokeT.set(id, s);
        }
    }
    /** Advance by dt (game seconds; 0 while paused) and drop wakes of ships no longer tracked. */
    update(dt, now, live) {
        this.now = now;
        if (this.shakeT > 0)
            this.shakeT = Math.max(0, this.shakeT - dt);
        for (const [id, tr] of this.wakes) {
            while (tr.length && now - tr[0].t > WAKE_LIFE)
                tr.shift();
            if (!tr.length && !live.has(id))
                this.wakes.delete(id);
        }
        for (const id of this.smokeT.keys())
            if (!live.has(id))
                this.smokeT.delete(id);
        const w = this.wind();
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            if (p.wait && p.wait > 0) {
                p.wait -= dt;
                continue;
            }
            p.t -= dt;
            if (p.t <= 0) {
                if (p.k === 'ball')
                    this.splash(p.tx ?? p.x, p.ty ?? p.y, 0.8);
                this.particles.splice(i, 1);
                continue;
            }
            switch (p.k) {
                case 'smoke': {
                    // the first push dies away; the wind takes over
                    const damp = Math.exp(-3 * dt);
                    p.vx = (p.vx || 0) * damp;
                    p.vy = (p.vy || 0) * damp;
                    p.x += ((p.vx || 0) + w.x) * dt;
                    p.y += ((p.vy || 0) + w.y) * dt;
                    break;
                }
                case 'plank':
                    p.vx = (p.vx || 0) * Math.exp(-1.2 * dt);
                    p.vy = (p.vy || 0) * Math.exp(-1.2 * dt);
                    p.x += ((p.vx || 0) + w.x * 0.25) * dt;
                    p.y += ((p.vy || 0) + w.y * 0.25) * dt;
                    p.a = (p.a || 0) + (p.g || 0) * dt;
                    break;
                case 'splinter':
                    p.vx = (p.vx || 0) * Math.exp(-3 * dt);
                    p.vy = (p.vy || 0) * Math.exp(-3 * dt);
                    p.x += (p.vx || 0) * dt;
                    p.y += (p.vy || 0) * dt;
                    p.a = (p.a || 0) + (p.g || 0) * dt;
                    break;
                case 'drop':
                    p.vx = (p.vx || 0) * Math.exp(-4 * dt);
                    p.vy = (p.vy || 0) * Math.exp(-4 * dt);
                    p.x += (p.vx || 0) * dt;
                    p.y += (p.vy || 0) * dt;
                    break;
                case 'chip':
                    p.x += (p.vx || 0) * dt;
                    p.y += (p.vy || 0) * dt;
                    p.vy = (p.vy || 0) + 90 * dt;
                    break;
                case 'float':
                    p.y -= 24 * dt;
                    break;
                case 'sink':
                    if (Math.random() < dt * 14)
                        this.push({ k: 'bubble', x: p.x + (Math.random() - 0.5) * (p.r || 15) * 1.6, y: p.y + (Math.random() - 0.5) * (p.r || 15), t: 0.6, max: 0.6, r: 1.5 + Math.random() * 2.5 });
                    break;
            }
        }
    }
    // ---- drawing ---------------------------------------------------------------------------------------------------
    sprite(kind) {
        let c = this.sprites[kind];
        if (c)
            return c;
        c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const rgb = kind === 'dark' ? '46,42,40' : kind === 'dust' ? '176,158,128' : '238,234,224';
        const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grd.addColorStop(0, 'rgba(' + rgb + ',0.95)');
        grd.addColorStop(0.45, 'rgba(' + rgb + ',0.55)');
        grd.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = grd;
        g.fillRect(0, 0, 64, 64);
        this.sprites[kind] = c;
        return c;
    }
    /** Wakes, under every ship. */
    drawWakes(onScreen, into) {
        const ctx = into || this.host.ctx, now = this.now, forSea = Boolean(into);
        const buckets = WAKE_ALPHA.map(() => new Path2D());
        const foam = new Path2D(), churn = new Path2D();
        for (const tr of this.wakes.values()) {
            if (tr.length < 2)
                continue;
            const head = tr[tr.length - 1];
            if (!onScreen(head.x, head.y, 120))
                continue;
            // each side of the V, and the churn behind the stern, as one continuous line per step of fading: a run of
            // separate short strokes reads as dashes, worst of all in the water's quarter-size picture
            let churnOpen = false;
            const open = [-1, -1]; // the fading step each side's line is in, or -1 when none is open
            for (let i = 1; i < tr.length; i++) {
                const p0 = tr[i - 1], p1 = tr[i];
                const age = now - p1.t, age0 = now - p0.t;
                const bi = Math.min(WAKE_ALPHA.length - 1, Math.floor((age / WAKE_LIFE) * WAKE_ALPHA.length));
                const b = buckets[bi];
                // the churned water straight behind the stern, for the first moments
                if (age < WAKE_LIFE * 0.45) {
                    if (!churnOpen)
                        churn.moveTo(p0.x, p0.y);
                    churn.lineTo(p1.x, p1.y);
                    churnOpen = true;
                }
                else
                    churnOpen = false;
                [-1, 1].forEach((s, si) => {
                    const o0 = p0.w + age0 * 16, o1 = p1.w + age * 16;
                    const nx0 = -Math.sin(p0.a) * s, ny0 = Math.cos(p0.a) * s, nx1 = -Math.sin(p1.a) * s, ny1 = Math.cos(p1.a) * s;
                    if (open[si] !== bi)
                        b.moveTo(p0.x + nx0 * o0, p0.y + ny0 * o0);
                    b.lineTo(p1.x + nx1 * o1, p1.y + ny1 * o1);
                    open[si] = bi;
                });
            }
            // foam at the bow while she is under way: the faster, the more
            if (now - head.t < 0.12) {
                const prev = tr[tr.length - 2];
                const v = Math.hypot(head.x - prev.x, head.y - prev.y) / Math.max(0.02, head.t - prev.t);
                if (v > 25) {
                    const rad = head.w * 1.1 + Math.min(1, v / 140) * 2.5;
                    // the trail point sits at the stern: the bow is a hull's length ahead
                    const bx = head.x + Math.cos(head.a) * head.l, by = head.y + Math.sin(head.a) * head.l;
                    foam.moveTo(bx + Math.cos(head.a + 1.9) * rad, by + Math.sin(head.a + 1.9) * rad);
                    foam.arc(bx, by, rad, head.a + 1.9, head.a - 1.9, true);
                }
            }
        }
        ctx.save();
        ctx.lineCap = 'round';
        if (forSea) {
            // for the water's program: white where the sea is broken, wider and stronger, which it softens into foam
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 8;
            ctx.stroke(churn);
            buckets.forEach((b, i) => { ctx.strokeStyle = 'rgba(255,255,255,' + WAKE_ALPHA[i] * 1.4 + ')'; ctx.lineWidth = 4 + i * 1.5; ctx.stroke(b); });
            ctx.strokeStyle = 'rgba(255,255,255,0.55)';
            ctx.lineWidth = 3;
            ctx.stroke(foam);
        }
        else {
            ctx.strokeStyle = 'rgba(210,236,248,0.13)';
            ctx.lineWidth = 7;
            ctx.stroke(churn);
            buckets.forEach((b, i) => { ctx.strokeStyle = 'rgba(225,244,255,' + WAKE_ALPHA[i] + ')'; ctx.lineWidth = 1.4 + i * 0.5; ctx.stroke(b); });
            ctx.strokeStyle = 'rgba(235,248,255,0.6)';
            ctx.lineWidth = 1.8;
            ctx.stroke(foam);
        }
        ctx.restore();
    }
    /** The wakes painted for the water (view/sea.ts) into its quarter-size picture, already set to world pixels. */
    paintWakes(g, onScreen) { this.drawWakes(onScreen, g); }
    /** The particles of one layer: 'under' the ships, or 'over' them. */
    draw(layer, onScreen) {
        const ctx = this.host.ctx;
        for (const p of this.particles) {
            if ((p.wait || 0) > 0)
                continue;
            if (UNDER.has(p.k) !== (layer === 'under'))
                continue;
            if (!onScreen(p.x, p.y, 60))
                continue;
            const f = p.t / p.max;
            switch (p.k) {
                case 'smoke': {
                    const age = 1 - f, size = p.r || 1;
                    const rad = (4 + age * (p.color === 'dark' ? 16 : 13)) * (0.6 + size * 0.5);
                    const alpha = (p.color === 'dark' ? 0.55 : 0.5) * Math.min(1, age * 8) * f;
                    ctx.globalAlpha = alpha;
                    ctx.drawImage(this.sprite(p.color || 'powder'), p.x - rad, p.y - rad, rad * 2, rad * 2);
                    ctx.globalAlpha = 1;
                    break;
                }
                case 'flash': {
                    const s = (p.r || 1) * (7 + (1 - f) * 4);
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.a || 0);
                    ctx.fillStyle = 'rgba(255,236,170,' + f + ')';
                    ctx.beginPath();
                    ctx.moveTo(0, -s * 0.35);
                    ctx.lineTo(s * 1.6, 0);
                    ctx.lineTo(0, s * 0.35);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = 'rgba(255,170,70,' + f * 0.85 + ')';
                    ctx.beginPath();
                    ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    break;
                }
                case 'ball': {
                    const q = 1 - f, x0 = p.vx ?? p.x, y0 = p.vy ?? p.y;
                    const bx = x0 + ((p.tx ?? x0) - x0) * q, by = y0 + ((p.ty ?? y0) - y0) * q;
                    const lift = Math.sin(q * Math.PI) * 14 * (p.g || 0.5);
                    ctx.fillStyle = 'rgba(4,9,15,0.35)';
                    ctx.beginPath();
                    ctx.arc(bx + 2, by + 3, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#2b2622';
                    ctx.beginPath();
                    ctx.arc(bx, by - lift, 2.4, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                }
                case 'splash': {
                    const s = p.r || 1, q = 1 - f;
                    ctx.strokeStyle = 'rgba(230,246,255,' + f * 0.8 + ')';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, (4 + q * 14) * s, 0, Math.PI * 2);
                    ctx.stroke();
                    // the column: up and back down
                    const col = Math.sin(Math.min(1, q * 1.6) * Math.PI) * 6 * s;
                    if (col > 0.3) {
                        ctx.fillStyle = 'rgba(240,250,255,' + Math.min(1, f * 1.3) * 0.9 + ')';
                        ctx.beginPath();
                        ctx.arc(p.x, p.y - col * 0.4, col, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;
                }
                case 'drop':
                    ctx.fillStyle = 'rgba(235,248,255,' + f + ')';
                    ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
                    break;
                case 'bubble':
                    ctx.strokeStyle = 'rgba(220,242,255,' + f * 0.8 + ')';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, (p.r || 2) * (1.4 - f * 0.4), 0, Math.PI * 2);
                    ctx.stroke();
                    break;
                case 'plank': {
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.a || 0);
                    ctx.globalAlpha = Math.min(1, f * 4) * 0.9;
                    ctx.fillStyle = '#7a5130';
                    ctx.fillRect(-(p.r || 5), -1.3, (p.r || 5) * 2, 2.6);
                    ctx.strokeStyle = 'rgba(30,18,8,0.7)';
                    ctx.lineWidth = 0.6;
                    ctx.strokeRect(-(p.r || 5), -1.3, (p.r || 5) * 2, 2.6);
                    ctx.restore();
                    break;
                }
                case 'splinter': {
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.a || 0);
                    ctx.fillStyle = 'rgba(196,143,79,' + Math.min(1, f * 1.6) + ')';
                    ctx.fillRect(-2.5, -0.8, 5, 1.6);
                    ctx.restore();
                    break;
                }
                case 'flashHit':
                    ctx.fillStyle = 'rgba(255,248,225,' + f + ')';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 7 + (1 - f) * 5, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                case 'float':
                    ctx.fillStyle = 'rgba(245,228,184,' + Math.min(1, f * 1.6) + ')';
                    ctx.font = 'bold 12px Georgia, serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(p.text || '', p.x, p.y);
                    break;
                case 'ring':
                    ctx.strokeStyle = 'rgba(237,209,147,' + f + ')';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, (1 - f) * (p.r ? p.r : 44) + 6, 0, Math.PI * 2);
                    ctx.stroke();
                    break;
                case 'chip':
                    ctx.fillStyle = p.color || '#c48f4f';
                    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
                    break;
                case 'bundle': {
                    const prog = 1 - f;
                    const bx = p.x + ((p.tx ?? p.x) - p.x) * prog, by = p.y + ((p.ty ?? p.y) - p.y) * prog - Math.sin(prog * Math.PI) * 18;
                    ctx.fillStyle = p.color || '#b87d3e';
                    ctx.strokeStyle = '#3b240d';
                    ctx.lineWidth = 1;
                    ctx.fillRect(bx - 4, by - 2.5, 8, 5);
                    ctx.strokeRect(bx - 4, by - 2.5, 8, 5);
                    break;
                }
                case 'spark':
                    ctx.fillStyle = 'rgba(244,210,120,' + f + ')';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                case 'blast':
                    ctx.fillStyle = 'rgba(255,150,60,' + f * 0.5 + ')';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, (p.r || 60) * (1 - f * 0.6), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255,230,160,' + f + ')';
                    ctx.lineWidth = 3;
                    ctx.stroke();
                    break;
                case 'sink':
                    this.drawSink(p, f);
                    break;
                case 'fall':
                    ctx.save();
                    ctx.globalAlpha = f;
                    ctx.fillStyle = p.team === 'enemy' ? '#d9a742' : '#c74337';
                    ctx.fillRect(p.x - 5, p.y - 2, 10, 4);
                    ctx.restore();
                    break;
                case 'collapse':
                    for (let k = 0; k < 4; k++) {
                        const ph = ((1 - f) * 1.5 + k / 4) % 1;
                        ctx.fillStyle = 'rgba(55,50,46,' + (0.55 * f * (1 - ph)) + ')';
                        ctx.beginPath();
                        ctx.arc(p.x + Math.sin(k * 2) * 10, p.y - ph * 40, 8 + ph * 14, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.strokeStyle = 'rgba(20,14,8,' + f + ')';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, (p.r || 24) * 0.7, 0, Math.PI * 2);
                    ctx.stroke();
                    break;
            }
        }
    }
    /** A ship going down: she lists, the stern goes under first, the water closes over her. */
    drawSink(p, f) {
        const ctx = this.host.ctx, q = 1 - f, r = p.r || 15;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.a || 0) + q * 0.12);
        ctx.globalAlpha = Math.min(1, f * 5);
        if (p.text && hasHull(p.text)) {
            const hl = hullReach(p.text, r);
            // what is still above water: from a line that climbs from the stern to past the bow
            const cut = -hl - 4 + q * (hl * 2 + 10);
            ctx.save();
            ctx.beginPath();
            ctx.rect(cut, -r * 3, hl * 2 + r * 3, r * 6);
            ctx.clip();
            ctx.scale(1, 1 - 0.35 * q);
            const fi = this.host.sim.facIdx(p.team === 'enemy' ? 'enemy' : 'player');
            drawShip(ctx, p.text, r, { faction: fi, outline: p.team === 'enemy' ? RED : GOLD, t: 0, hurt: 1 });
            ctx.fillStyle = 'rgba(9,24,38,' + q * 0.55 + ')';
            ctx.fillRect(cut, -r * 3, hl * 2 + r * 3, r * 6);
            ctx.restore();
            // foam where she meets the water
            if (cut < hl) {
                ctx.strokeStyle = 'rgba(230,246,255,' + 0.7 * f + ')';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(cut, -r * 0.55);
                ctx.lineTo(cut, r * 0.55);
                ctx.stroke();
            }
        }
        else {
            const rr = r * (0.4 + 0.6 * f);
            if (!p.art || !this.host.drawSprite(p.art, rr)) {
                ctx.fillStyle = '#4a3520';
                ctx.beginPath();
                ctx.arc(0, 0, rr, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(220,242,255,' + f * 0.5 + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + q * 22, 0, Math.PI * 2);
        ctx.stroke();
    }
}
