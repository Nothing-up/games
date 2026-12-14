/**
 * Drake's World: drawing. Land is drawn once into 512-pixel picture chunks and only visible chunks are blitted;
 * fog is one small image (a pixel a tile) scaled up with smoothing for soft edges. Positions are smoothed between
 * simulation steps.
 */
import { BUILDINGS, UNITS } from '../sim/defs.js';
import { DEEP, REEF, ROCK } from '../sim/map.js';
import { KEEP_LINE } from '../sim/defs.js';
import { canPlace } from '../sim/orders.js';
import { drawShip, drawTroop, hullBeam, hullReach, troopCoat } from './ships.js';
import { Fx } from './fx.js';
import { shores, trace } from './coast.js';
import { Sea } from './sea.js';
import { drawClouds, drawLanterns, hourOf, lightOf, makeClouds } from './light.js';
import { chimneys, drawFish, drawGulls } from './life.js';
import { TILE } from '../sim/types.js';
/** Painted land pieces kept at once. Older ones are dropped and painted again if the view comes back to them. */
const MAX_CHUNKS = 64;
const GOLD = '#edd193', RED = '#e47166', GREEN = '#6fd38a';
/** Letter badges for buildings that share a plate. Ships no longer need them: each class has its own hull. */
const TYPE_GLYPH = {
    battery: '⚔', bastion: '⚔', outpost: '⚑', storehouse: 'S', wharf: 'W', foundry: 'F', sail_loft: 'L', chart_house: 'C',
    drydock: 'D', barracks: 'R', fort: 'O', watchtower: 'A', harbour: 'II', admiralty: 'III',
};
export class Renderer {
    sim;
    ctx;
    mctx;
    mini;
    art = {};
    patterns = {};
    chunks = new Map();
    fogCanvas;
    fogImg;
    miniBase = null;
    /** Smoke, splashes, wakes and the rest (view/fx.ts). */
    fx;
    /** Game seconds drawn so far: wakes age by it, so a paused game's wakes hold still. */
    fxClock = 0;
    dpr = 1;
    /** World pixels a side of a painted land piece: 512, or 256 when zoomed in close so each stays small. */
    cs = 512;
    /** Backing pixels per CSS pixel for the minimap (the screen's density times the panels' scale). */
    miniScale = 1;
    /** The hour's light, the chart's coasts as paths, the clouds over it (view/light.ts, view/coast.ts). */
    light = lightOf('day');
    shores;
    paths = { land: new Path2D(), forest: new Path2D(), rock: new Path2D(), shallow: new Path2D() };
    clouds = [];
    /** The sea drawn by the graphics card (view/sea.ts), and whether it is in use: off by choice, or if it failed. */
    sea = null;
    liveSea = false;
    /** Show the whole chart, fog lifted and every enemy drawn (a replay's "reveal"). Changes only what is drawn. */
    reveal = false;
    seen(x, y) { return this.reveal || this.sim.visible(x, y); }
    known(x, y) { return this.reveal || this.sim.explored(x, y); }
    constructor(sim, canvas, mini, artSrc) {
        this.sim = sim;
        this.ctx = canvas.getContext('2d');
        this.mini = mini;
        this.mctx = mini.getContext('2d');
        this.fogCanvas = document.createElement('canvas');
        this.fogCanvas.width = sim.map.w;
        this.fogCanvas.height = sim.map.h;
        // written by the processor every frame and read by the sea's program: kept in ordinary memory
        this.fogImg = this.fogCanvas.getContext('2d', { willReadFrequently: true }).createImageData(sim.map.w, sim.map.h);
        this.fx = new Fx(this);
        try {
            this.sea = new Sea(canvas);
        }
        catch {
            this.sea = null;
        }
        this.liveSea = Boolean(this.sea?.ok);
        if (this.sea && !this.liveSea)
            this.sea.canvas.style.display = 'none';
        this.setChart();
        for (const [k, src] of Object.entries(artSrc)) {
            if (!src)
                continue;
            const im = new Image();
            im.onload = () => {
                if (k.startsWith('tile-')) {
                    // the painted tiles are not seamless: mirror them into a 2×2 block so every edge meets its own reflection
                    try {
                        const w = im.naturalWidth, h = im.naturalHeight;
                        const c = document.createElement('canvas');
                        c.width = w * 2;
                        c.height = h * 2;
                        const g = c.getContext('2d');
                        g.drawImage(im, 0, 0);
                        g.save();
                        g.translate(w * 2, 0);
                        g.scale(-1, 1);
                        g.drawImage(im, 0, 0);
                        g.restore();
                        g.save();
                        g.translate(0, h * 2);
                        g.scale(1, -1);
                        g.drawImage(im, 0, 0);
                        g.restore();
                        g.save();
                        g.translate(w * 2, h * 2);
                        g.scale(-1, -1);
                        g.drawImage(im, 0, 0);
                        g.restore();
                        const p = this.ctx.createPattern(c, 'repeat');
                        if (p)
                            this.patterns[k] = p;
                    }
                    catch { /* ignore */ }
                    this.chunks.clear();
                    this.miniBase = null;
                    if (k === 'tile-ocean')
                        this.sea?.setOcean(im);
                }
            };
            im.src = src;
            this.art[k] = im;
        }
    }
    /** The density land is painted at, and the size of its pieces. Either changing repaints the land. */
    setDpr(dpr, cs = 512) {
        if (dpr !== this.dpr || cs !== this.cs) {
            this.dpr = dpr;
            this.cs = cs;
            this.chunks.clear();
        }
    }
    setSim(sim) {
        this.sim = sim;
        this.chunks.clear();
        this.miniBase = null;
        this.fx.reset();
        this.fogCanvas.width = sim.map.w;
        this.fogCanvas.height = sim.map.h;
        this.fogImg = this.fogCanvas.getContext('2d').createImageData(sim.map.w, sim.map.h);
        this.setChart();
    }
    /** A chart's coasts, light and clouds, once per chart. */
    setChart() {
        const m = this.sim.map;
        this.shores = shores(m, (this.sim.s.mission.map.seed ?? 1588) | 0);
        const path = (ls) => { const p = new Path2D(); trace(p, ls); return p; };
        this.paths = { land: path(this.shores.land), forest: path(this.shores.forest), rock: path(this.shores.rock), shallow: path(this.shores.shallow) };
        this.light = lightOf(hourOf(this.sim.s.mission));
        this.clouds = makeClouds(m.pw, m.ph);
        this.sea?.setChart(m, this.shores);
        this.chunks.clear();
    }
    /** The living sea on or off (the menu's switch, or a fallback when the card fails or is too slow). */
    setLiveSea(on) {
        const ok = on && Boolean(this.sea?.ok);
        if (ok === this.liveSea)
            return;
        this.liveSea = ok;
        if (this.sea)
            this.sea.canvas.style.display = ok ? '' : 'none';
        this.chunks.clear();
    }
    /** The sea's canvas follows the stage's size. */
    resizeSea(cssW, cssH, dpr) { this.sea?.resize(cssW, cssH, dpr); }
    // ---- events from the simulation --------------------------------------------------------------------------
    onEvent(e) { this.fx.onEvent(e); }
    // ---- terrain chunks --------------------------------------------------------------------------------------
    chunk(cx, cy) {
        const key = cx + cy * 1000;
        let c = this.chunks.get(key);
        // most recently used last, so the first in the map is the one to drop
        if (c) {
            this.chunks.delete(key);
            this.chunks.set(key, c);
            return c;
        }
        c = document.createElement('canvas');
        const k = this.dpr, CHUNK = this.cs;
        c.width = Math.round(CHUNK * k);
        c.height = Math.round(CHUNK * k);
        const g = c.getContext('2d');
        const m = this.sim.map;
        g.scale(k, k);
        g.translate(-cx * CHUNK, -cy * CHUNK);
        const x0 = Math.max(0, Math.floor((cx * CHUNK) / TILE) - 2), x1 = Math.min(m.w - 1, Math.ceil(((cx + 1) * CHUNK) / TILE) + 2);
        const y0 = Math.max(0, Math.floor((cy * CHUNK) / TILE) - 2), y1 = Math.min(m.h - 1, Math.ceil(((cy + 1) * CHUNK) / TILE) + 2);
        const each = (fn) => {
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++)
                    fn(x * TILE + TILE / 2, y * TILE + TILE / 2, m.tiles[y * m.w + x]);
        };
        const blob = (x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); };
        const sh = this.light.shadow, P = this.paths;
        // shallows: the living sea colours its own; the plain one gets a pale wash
        if (!this.liveSea) {
            g.fillStyle = 'rgba(46,128,140,0.38)';
            g.fill(P.shallow, 'evenodd');
        }
        // reefs: dark rocks awash, with white specks
        g.beginPath();
        each((x, y, t) => { if (t === REEF)
            blob(x, y, TILE * (this.liveSea ? 0.34 : 0.55)); });
        g.fillStyle = '#26332f';
        g.fill();
        g.fillStyle = 'rgba(230,245,250,0.55)';
        each((x, y, t) => { if (t === REEF)
            for (let k = 0; k < 4; k++) {
                const a = (x * 7 + y * 13 + k * 97) % 628 / 100;
                g.fillRect(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 2, 2);
            } });
        // land: its shadow away from the sun, an ink rim, the sand
        g.save();
        g.translate(sh.x * 6, sh.y * 6);
        g.fillStyle = 'rgba(4,9,15,0.5)';
        g.fill(P.land, 'evenodd');
        g.restore();
        g.strokeStyle = '#120d08';
        g.lineWidth = 4;
        g.lineJoin = 'round';
        g.stroke(P.land);
        g.fillStyle = this.patterns['tile-sand'] || '#c8b07e';
        g.fill(P.land, 'evenodd');
        // inside the coast: wet sand at the waterline, the sun-side rim lit and the far side shaded
        g.save();
        g.clip(P.land, 'evenodd');
        g.strokeStyle = 'rgba(70,52,30,0.4)';
        g.lineWidth = 9;
        g.stroke(P.land);
        g.save();
        g.translate(sh.x * 3, sh.y * 3);
        g.strokeStyle = 'rgba(255,240,205,0.2)';
        g.lineWidth = 7;
        g.stroke(P.land);
        g.restore();
        g.save();
        g.translate(-sh.x * 3, -sh.y * 3);
        g.strokeStyle = 'rgba(20,12,4,0.16)';
        g.lineWidth = 7;
        g.stroke(P.land);
        g.restore();
        g.restore();
        // forest highland, the same way
        g.save();
        g.translate(sh.x * 4, sh.y * 4);
        g.fillStyle = 'rgba(8,14,10,0.45)';
        g.fill(P.forest, 'evenodd');
        g.restore();
        g.strokeStyle = '#1a2415';
        g.lineWidth = 3;
        g.stroke(P.forest);
        // the painted forest is blue-green; laid over a green ground it reads as woods, not water
        g.fillStyle = '#2c4a22';
        g.fill(P.forest, 'evenodd');
        if (this.patterns['tile-forest']) {
            g.save();
            g.globalAlpha = 0.55;
            g.fillStyle = this.patterns['tile-forest'];
            g.fill(P.forest, 'evenodd');
            g.restore();
        }
        g.save();
        g.clip(P.forest, 'evenodd');
        g.save();
        g.translate(sh.x * 3, sh.y * 3);
        g.strokeStyle = 'rgba(230,255,200,0.14)';
        g.lineWidth = 6;
        g.stroke(P.forest);
        g.restore();
        g.restore();
        // rock
        g.fillStyle = '#5d564c';
        g.fill(P.rock, 'evenodd');
        g.fillStyle = 'rgba(255,240,210,0.18)';
        each((x, y, t) => { if (t === ROCK) {
            g.beginPath();
            g.moveTo(x - 8, y - 2);
            g.lineTo(x, y - 12);
            g.lineTo(x + 6, y - 4);
            g.closePath();
            g.fill();
        } });
        this.chunks.set(key, c);
        while (this.chunks.size > MAX_CHUNKS)
            this.chunks.delete(this.chunks.keys().next().value);
        return c;
    }
    // ---- main draw -------------------------------------------------------------------------------------------
    draw(v, alpha, now, dt) {
        const ctx = this.ctx, sim = this.sim, m = sim.map, s = sim.s;
        const t = now * 0.001;
        const { cam } = v;
        ctx.save();
        // the card failed under us (a lost context): fall back to the painted sea
        if (this.liveSea && !this.sea?.ok)
            this.setLiveSea(false);
        if (this.liveSea)
            ctx.clearRect(0, 0, cam.w, cam.h);
        else {
            ctx.fillStyle = '#091826';
            ctx.fillRect(0, 0, cam.w, cam.h);
        }
        this.fxClock += dt;
        const fx = this.fx;
        fx.cam = { x: cam.x, y: cam.y, w: cam.w, h: cam.h };
        const live = new Set();
        for (const u of s.units)
            live.add(u.id);
        fx.update(dt, this.fxClock, live);
        const jolt = fx.shakeOffset();
        ctx.translate(-Math.round(cam.x) + jolt.x, -Math.round(cam.y) + jolt.y);
        const vx0 = cam.x - 40, vy0 = cam.y - 40, vx1 = cam.x + cam.w + 40, vy1 = cam.y + cam.h + 40;
        const onScreen = (x, y, r = 40) => x > vx0 - r && x < vx1 + r && y > vy0 - r && y < vy1 + r;
        const L = this.light, sh = L.shadow, wind = s.wind;
        // sea: the card draws it under this canvas, with the wakes painted for it here; or the painted tile, as before
        if (this.liveSea && this.sea) {
            const g = this.sea.wctx;
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, this.sea.wake.width, this.sea.wake.height);
            this.sea.wakeTransform({ x: cam.x - jolt.x, y: cam.y - jolt.y, w: cam.w, h: cam.h });
            fx.paintWakes(g, onScreen);
            this.sea.draw({ x: Math.round(cam.x) - jolt.x, y: Math.round(cam.y) - jolt.y, w: cam.w, h: cam.h }, this.fogCanvas, t, wind, L);
        }
        else if (this.patterns['tile-ocean']) {
            ctx.fillStyle = this.patterns['tile-ocean'];
            ctx.fillRect(Math.max(0, vx0), Math.max(0, vy0), Math.min(m.pw, vx1) - Math.max(0, vx0), Math.min(m.ph, vy1) - Math.max(0, vy0));
            ctx.fillStyle = 'rgba(7,18,30,0.42)';
            ctx.fillRect(Math.max(0, vx0), Math.max(0, vy0), Math.min(m.pw, vx1) - Math.max(0, vx0), Math.min(m.ph, vy1) - Math.max(0, vy0));
        }
        ctx.strokeStyle = 'rgba(201,161,90,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = Math.ceil(vx0 / 160) * 160; x <= vx1 && x <= m.pw; x += 160) {
            ctx.moveTo(x, Math.max(0, vy0));
            ctx.lineTo(x, Math.min(m.ph, vy1));
        }
        for (let y = Math.ceil(vy0 / 160) * 160; y <= vy1 && y <= m.ph; y += 160) {
            ctx.moveTo(Math.max(0, vx0), y);
            ctx.lineTo(Math.min(m.pw, vx1), y);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(237,209,147,0.13)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (!this.liveSea)
            for (let y = Math.ceil(vy0 / 78) * 78 + 44; y < vy1; y += 78)
                for (let x = Math.ceil(vx0 / 126) * 126 + 48; x < vx1; x += 126) {
                    const i = Math.floor(y / TILE) * m.w + Math.floor(x / TILE);
                    if (m.tiles[i] !== DEEP)
                        continue;
                    const ox = Math.sin(t * 1.15 + y * 0.03 + x * 0.01) * 9;
                    ctx.moveTo(x + ox + 11 * Math.cos(0.22 * Math.PI), y + 11 * Math.sin(0.22 * Math.PI));
                    ctx.arc(x + ox, y, 11, 0.22 * Math.PI, 0.78 * Math.PI);
                }
        ctx.stroke();
        // land chunks
        const CHUNK = this.cs;
        for (let cy = Math.max(0, Math.floor(vy0 / CHUNK)); cy <= Math.min(Math.floor((m.ph - 1) / CHUNK), Math.floor(vy1 / CHUNK)); cy++)
            for (let cx = Math.max(0, Math.floor(vx0 / CHUNK)); cx <= Math.min(Math.floor((m.pw - 1) / CHUNK), Math.floor(vx1 / CHUNK)); cx++)
                ctx.drawImage(this.chunk(cx, cy), cx * CHUNK, cy * CHUNK, CHUNK, CHUNK);
        // fish shadows turning over the shoals
        drawFish(ctx, s.shoals, t, onScreen, (x, y) => this.known(x, y));
        // build mode: show where the building may go
        if (v.mode?.k === 'build') {
            const d = BUILDINGS[v.mode.type];
            const p = canPlace(sim, 'player', v.mode.type, v.mouse.wx, v.mouse.wy);
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.fillStyle = p.ok ? 'rgba(111,211,138,0.25)' : 'rgba(228,113,102,0.25)';
            ctx.strokeStyle = p.ok ? GREEN : RED;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, d.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
            if (!p.ok && p.why) {
                ctx.fillStyle = '#f5e4b8';
                ctx.font = '11px Georgia, serif';
                ctx.textAlign = 'center';
                ctx.fillText(p.why, 0, d.r + 16);
            }
            ctx.restore();
        }
        // shoals
        for (const sh of s.shoals) {
            if (sh.bullion <= 0 || !onScreen(sh.x, sh.y))
                continue;
            if (!this.known(sh.x, sh.y))
                continue;
            const pulse = 0.8 + Math.sin(t * 3 + sh.id) * 0.2;
            const scale = 0.6 + 0.4 * (sh.bullion / sh.max);
            ctx.save();
            ctx.translate(sh.x, sh.y);
            ctx.fillStyle = 'rgba(237,209,147,0.22)';
            ctx.beginPath();
            ctx.arc(0, 0, sh.r * scale + 5 * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 + 0.3, rr = sh.r * scale * (i % 2 ? 0.56 : 0.72);
                if (i)
                    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
                else
                    ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fillStyle = '#d9a742';
            ctx.fill();
            ctx.strokeStyle = '#fff0b8';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
        }
        // trees
        const shaking = new Set();
        for (const p of fx.particles)
            if (p.k === 'shake' && p.r)
                shaking.add(p.r);
        for (const tr of s.trees) {
            if (tr.timber <= 0 || !onScreen(tr.x, tr.y, 20))
                continue;
            const r = tr.r * (0.55 + 0.45 * (tr.timber / tr.max));
            const x = tr.x + (shaking.has(tr.id) ? Math.sin(t * 65 + tr.id) * 2.5 : 0), y = tr.y;
            ctx.fillStyle = 'rgba(6,10,8,0.5)';
            ctx.beginPath();
            ctx.ellipse(x + sh.x * 4, y + sh.y * 4, r * 0.95, r * 0.72, 0.2, 0, Math.PI * 2);
            ctx.fill();
            const pts = [];
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 + (tr.id % 5) * 0.2, rr = r * (i % 2 ? 0.85 : 1.05);
                pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
            }
            for (let i = 0; i < 6; i++) {
                const p1 = pts[i], p2 = pts[(i + 1) % 6];
                const light = i === 3 || i === 4 ? 42 : i === 2 || i === 5 ? 31 : 20;
                ctx.fillStyle = 'hsl(' + tr.hue + ', 42%, ' + light + '%)';
                ctx.beginPath();
                ctx.moveTo(x - 1, y - 1);
                ctx.lineTo(p1[0], p1[1]);
                ctx.lineTo(p2[0], p2[1]);
                ctx.closePath();
                ctx.fill();
            }
            ctx.beginPath();
            pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
            ctx.closePath();
            ctx.strokeStyle = 'rgba(10,16,10,0.75)';
            ctx.lineWidth = 1.1;
            ctx.stroke();
        }
        // buildings
        for (const b of s.buildings) {
            if (!onScreen(b.x, b.y, b.r))
                continue;
            if (b.team === 'enemy' && !this.known(b.x, b.y))
                continue;
            this.drawBuilding(b, v.sel.has(b.id), t);
        }
        // order lines for the selection (shift-queued orders)
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1.2;
        for (const u of s.units) {
            if (!v.sel.has(u.id) || u.team !== 'player' || u.orders.length < 1)
                continue;
            let px = u.x, py = u.y;
            for (const o of u.orders.slice(0, 8)) {
                let tx, ty;
                if ('x' in o && 'y' in o) {
                    tx = o.x;
                    ty = o.y;
                }
                else if (o.k === 'attack') {
                    const e = sim.get(o.id);
                    if (e) {
                        tx = e.x;
                        ty = e.y;
                    }
                }
                else if (o.k === 'patrol') {
                    tx = o.bx;
                    ty = o.by;
                }
                if (tx === undefined || ty === undefined)
                    continue;
                ctx.strokeStyle = o.k === 'attack' || o.k === 'attack_move' ? 'rgba(228,113,102,0.55)' : 'rgba(111,211,138,0.5)';
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(tx, ty);
                ctx.stroke();
                px = tx;
                py = ty;
            }
        }
        ctx.restore();
        // wakes, and smoke from ships past two thirds lost; an enemy in the fog leaves neither
        for (const u of s.units) {
            if (UNITS[u.type].move === 'land')
                continue;
            if (u.team === 'enemy' && !this.seen(u.x, u.y))
                continue;
            const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
            const moving = Math.hypot(u.x - u.px, u.y - u.py) >= 0.6;
            fx.track(u.id, x, y, u.angle, hullReach(u.type, u.r), hullBeam(u.type, u.r), moving, u.hp / u.maxHp < 1 / 3 && onScreen(x, y), dt);
        }
        if (!this.liveSea)
            fx.drawWakes(onScreen);
        chimneys(fx, s.buildings, dt, onScreen, (b) => b.team === 'player' || this.known(b.x, b.y));
        // the sea's own effects: splashes, planks, a ship going down
        fx.draw('under', onScreen);
        // units
        for (const u of s.units) {
            const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
            if (!onScreen(x, y))
                continue;
            if (u.team === 'enemy' && !this.seen(u.x, u.y))
                continue;
            this.drawUnit(u, x, y, v.sel.has(u.id), t, v.hoverId === u.id);
        }
        // projectiles
        for (const p of s.projectiles) {
            if (!onScreen(p.x, p.y))
                continue;
            if (p.team === 'enemy' && !this.seen(p.x, p.y))
                continue;
            const lift = p.arc ? Math.sin(Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / 300) * Math.PI) * 18 : 0;
            const rad = p.kind === 'siege' ? 4.5 : 3.2;
            // its shadow on the water, a short streak behind it, then the ball
            ctx.fillStyle = 'rgba(4,9,15,0.35)';
            ctx.beginPath();
            ctx.arc(p.x + 2, p.y + 3, rad * 0.8, 0, Math.PI * 2);
            ctx.fill();
            const d = Math.hypot(p.tx - p.x, p.ty - p.y) || 1, ux = (p.tx - p.x) / d, uy = (p.ty - p.y) / d;
            ctx.strokeStyle = p.kind === 'fire' ? 'rgba(255,153,68,0.5)' : 'rgba(255,240,200,0.35)';
            ctx.lineWidth = rad * 1.1;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x - ux * 12, p.y - lift - uy * 12);
            ctx.lineTo(p.x, p.y - lift);
            ctx.stroke();
            ctx.lineCap = 'butt';
            ctx.fillStyle = p.kind === 'fire' ? '#ff9944' : p.kind === 'siege' ? '#2b1d12' : '#2b2622';
            ctx.beginPath();
            ctx.arc(p.x, p.y - lift, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = p.kind === 'siege' ? '#ff9944' : 'rgba(255,223,145,0.8)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        // effects over the ships: smoke, flashes, splinters
        fx.draw('over', onScreen);
        // cloud shadows over sea and land alike, and gulls over the harbours and shoals by day
        drawClouds(ctx, this.clouds, L, wind, dt, m.pw, m.ph, onScreen);
        if (L.hour !== 'night') {
            const perches = [];
            for (const b of s.buildings)
                if (KEEP_LINE.includes(b.type) && this.known(b.x, b.y))
                    perches.push({ x: b.x, y: b.y, id: b.id });
            for (const q of s.shoals)
                if (q.bullion > 0 && this.known(q.x, q.y))
                    perches.push({ x: q.x, y: q.y, id: q.id + 5000 });
            drawGulls(ctx, perches, t, sh, onScreen);
        }
        // fog
        this.drawFog();
        // the hour over everything, then lanterns lit through it at dusk and night
        if (L.wash) {
            ctx.fillStyle = L.wash;
            ctx.fillRect(cam.x - 20, cam.y - 20, cam.w + 40, cam.h + 40);
        }
        if (L.lanterns) {
            const pts = [];
            for (const u of s.units) {
                if (UNITS[u.type].move === 'land' || !onScreen(u.x, u.y) || (u.team === 'enemy' && !this.seen(u.x, u.y)))
                    continue;
                const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
                const back = hullReach(u.type, u.r) * 0.8;
                pts.push({ x: x - Math.cos(u.angle) * back, y: y - Math.sin(u.angle) * back, r: 16 + u.r * 0.6, id: u.id });
            }
            for (const b of s.buildings)
                if (b.complete && onScreen(b.x, b.y, b.r) && (b.team === 'player' || this.seen(b.x, b.y)))
                    pts.push({ x: b.x, y: b.y, r: b.r * 1.6, id: b.id });
            drawLanterns(ctx, pts, t);
        }
        // drag box
        if (v.mouse.dragging) {
            const bx = Math.min(v.mouse.dx, v.mouse.wx), by = Math.min(v.mouse.dy, v.mouse.wy);
            ctx.fillStyle = 'rgba(111,211,138,0.12)';
            ctx.strokeStyle = GREEN;
            ctx.lineWidth = 1.2;
            ctx.fillRect(bx, by, Math.abs(v.mouse.wx - v.mouse.dx), Math.abs(v.mouse.wy - v.mouse.dy));
            ctx.strokeRect(bx, by, Math.abs(v.mouse.wx - v.mouse.dx), Math.abs(v.mouse.wy - v.mouse.dy));
        }
        ctx.restore();
        this.drawMinimap(v, t);
    }
    drawSprite(key, r, alpha = 1) {
        const im = this.art[key];
        if (!im || !im.complete || !im.naturalWidth)
            return false;
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(im, -r, -r, r * 2, r * 2);
        ctx.restore();
        return true;
    }
    badge(text, x, y, color = GOLD) {
        const ctx = this.ctx;
        ctx.save();
        ctx.font = 'bold 9px Georgia, serif';
        const w = Math.max(12, ctx.measureText(text).width + 6);
        ctx.fillStyle = 'rgba(20,14,8,0.92)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - 6, w, 12, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y + 0.5);
        ctx.restore();
    }
    /** A flag on its pole, at the building's upper right, streaming the way the wind blows. Called in its frame. */
    drawFlag(b, enemy, t) {
        const ctx = this.ctx, w = this.sim.s.wind;
        const px = b.r * 0.55, py = -b.r * 0.55;
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = '#2a1a0d';
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        const k = w?.k ?? 0;
        ctx.rotate(k > 0.05 ? w.a : Math.PI / 2);
        const len = 8 + 8 * Math.min(1, k * 1.5), wave = Math.sin(t * 8 + b.id) * (1 + 2 * k);
        const fi = this.sim.facIdx(b.team);
        ctx.fillStyle = fi === 0 ? '#f2ead6' : '#e8cd83';
        ctx.strokeStyle = enemy ? RED : '#3b2414';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -3.5);
        ctx.quadraticCurveTo(len * 0.5, -3.5 + wave, len, -3 + wave * 0.6);
        ctx.lineTo(len, 3 + wave * 0.6);
        ctx.quadraticCurveTo(len * 0.5, 3.5 + wave, 0, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // the cross of St George, or the saltire of Burgundy
        ctx.strokeStyle = fi === 0 ? '#c0392b' : '#a3231b';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        if (fi === 0) {
            ctx.moveTo(len * 0.45, -3 + wave * 0.8);
            ctx.lineTo(len * 0.45, 3 + wave * 0.8);
            ctx.moveTo(1, wave * 0.5);
            ctx.lineTo(len, wave * 0.6);
        }
        else {
            ctx.moveTo(1.5, -2.5);
            ctx.lineTo(len - 1, 2.5 + wave * 0.6);
            ctx.moveTo(1.5, 2.5);
            ctx.lineTo(len - 1, -2.5 + wave * 0.6);
        }
        ctx.stroke();
        ctx.restore();
    }
    drawBuilding(b, selected, t) {
        const ctx = this.ctx;
        const d = BUILDINGS[b.type];
        const enemy = b.team === 'enemy';
        ctx.save();
        ctx.translate(b.x, b.y);
        if (selected) {
            ctx.strokeStyle = GREEN;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(0, 0, b.r + 7, 0, Math.PI * 2);
            ctx.stroke();
        }
        const sh = this.light.shadow;
        ctx.fillStyle = 'rgba(4,9,15,0.55)';
        ctx.beginPath();
        ctx.arc(sh.x * 6, sh.y * 6, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = enemy ? '#4a1b18' : '#3b2b1d';
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
        if (!this.drawSprite(d?.art || 'bldg-keep', b.r - 2, b.complete ? 1 : 0.35 + 0.55 * b.progress)) {
            ctx.fillStyle = '#736555';
            ctx.fillRect(-16, -14, 32, 28);
        }
        if (!b.complete) {
            // scaffolding
            ctx.strokeStyle = 'rgba(196,143,79,0.85)';
            ctx.lineWidth = 1.5;
            for (let i = -2; i <= 2; i++) {
                ctx.beginPath();
                ctx.moveTo(i * b.r * 0.35, -b.r * 0.7);
                ctx.lineTo(i * b.r * 0.35, b.r * 0.7);
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.moveTo(-b.r * 0.7, 0);
            ctx.lineTo(b.r * 0.7, 0);
            ctx.stroke();
        }
        ctx.strokeStyle = enemy ? RED : b.complete ? GOLD : '#c9a15a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.stroke();
        if (d?.range && b.complete) {
            // gun ports
            ctx.fillStyle = enemy ? RED : GOLD;
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 + t * 0.2;
                ctx.fillRect(Math.cos(a) * (b.r - 3) - 1.5, Math.sin(a) * (b.r - 3) - 1.5, 3, 3);
            }
        }
        if (b.hp < b.maxHp) {
            ctx.fillStyle = 'rgba(0,0,0,0.68)';
            ctx.fillRect(-24, -b.r - 10, 48, 5);
            const f = Math.max(0, b.hp / b.maxHp);
            ctx.fillStyle = enemy ? RED : f < 0.35 ? '#e8b84a' : GREEN;
            ctx.fillRect(-24, -b.r - 10, 48 * f, 5);
            if (f < 0.5 && b.complete) {
                // smoke
                for (let i = 0; i < 3; i++) {
                    const ph = (t * 0.7 + i / 3) % 1;
                    ctx.fillStyle = 'rgba(60,56,52,' + (0.45 * (1 - ph)) + ')';
                    ctx.beginPath();
                    ctx.arc(-6 + i * 6 + Math.sin(t + i) * 3, -ph * 30, 5 + ph * 7, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        if (!b.complete) {
            ctx.fillStyle = 'rgba(0,0,0,0.68)';
            ctx.fillRect(-24, b.r + 4, 48, 6);
            ctx.fillStyle = GREEN;
            ctx.fillRect(-24, b.r + 4, 48 * b.progress, 6);
        }
        else if (b.queue.length) {
            const pct = Math.min(1, b.timer / b.queue[0].time);
            ctx.strokeStyle = GREEN;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(0, 0, b.r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
            ctx.stroke();
        }
        const glyph = TYPE_GLYPH[b.type];
        if (glyph)
            this.badge(glyph, b.r * 0.7, b.r * 0.7, enemy ? RED : GOLD);
        if (b.garrison.length)
            this.badge('⚑' + b.garrison.length, -b.r * 0.7, b.r * 0.7, enemy ? RED : GREEN);
        // a flag on the keep's line and on forts, flying downwind
        if (b.complete && (KEEP_LINE.includes(b.type) || b.type === 'fort'))
            this.drawFlag(b, enemy, t);
        ctx.restore();
        if (selected && b.rally) {
            ctx.save();
            ctx.strokeStyle = 'rgba(237,209,147,0.65)';
            ctx.setLineDash([5, 5]);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.rally.x, b.rally.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = GOLD;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(b.rally.x, b.rally.y);
            ctx.lineTo(b.rally.x, b.rally.y - 16);
            ctx.stroke();
            ctx.fillStyle = GREEN;
            ctx.beginPath();
            ctx.moveTo(b.rally.x, b.rally.y - 16);
            ctx.lineTo(b.rally.x + 11, b.rally.y - 12);
            ctx.lineTo(b.rally.x, b.rally.y - 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }
    drawUnit(u, x, y, selected, t, hover) {
        const ctx = this.ctx, sim = this.sim;
        const d = UNITS[u.type];
        const enemy = u.team === 'enemy';
        const fi = sim.facIdx(u.team);
        const land = d.move === 'land';
        const ring = land ? u.r + 5 : hullReach(u.type, u.r) + 4;
        ctx.save();
        ctx.translate(x, y);
        if (selected || hover) {
            // a ring that hugs the hull, turned with it, so a selected fleet does not become a tangle of circles
            ctx.strokeStyle = selected ? GREEN : 'rgba(237,209,147,0.6)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            if (land)
                ctx.ellipse(0, 1, ring, ring * 0.8, 0, 0, Math.PI * 2);
            else
                ctx.ellipse(0, 0, ring, hullBeam(u.type, u.r) / 2 + 5, u.angle, 0, Math.PI * 2);
            ctx.stroke();
        }
        if (u.buffUntil > sim.s.time) {
            ctx.strokeStyle = 'rgba(111,211,138,' + (0.4 + 0.3 * Math.sin(t * 8)) + ')';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, ring + 4, 0, Math.PI * 2);
            ctx.stroke();
        }
        if (land) {
            const moving = Math.hypot(u.x - u.px, u.y - u.py) > 0.2;
            drawTroop(ctx, u.type, { coat: troopCoat(fi), trim: enemy ? RED : GOLD, step: moving ? Math.sin(t * 12 + u.id) * 2.4 : 0, angle: u.angle });
        }
        else {
            ctx.save();
            ctx.rotate(u.angle);
            // her shadow falls away from the sun whatever her heading; she rolls a little on the swell
            const sh = this.light.shadow, c = Math.cos(-u.angle), sn = Math.sin(-u.angle);
            const shadow = { x: (sh.x * c - sh.y * sn) * 3.5, y: (sh.x * sn + sh.y * c) * 3.5 };
            const roll = Math.sin(t * 1.15 + u.id * 0.7 + u.x * 0.004);
            ctx.scale(1 + Math.sin(t * 0.9 + u.id) * 0.012, 1 + roll * 0.04);
            ctx.translate(0, roll * 0.6);
            const w = this.sim.s.wind;
            drawShip(ctx, u.type, u.r, { faction: fi, outline: enemy ? RED : GOLD, t, seed: u.id, hurt: 1 - u.hp / u.maxHp, shadow, wind: w ? { rel: u.angle - w.a, k: w.k } : undefined });
            ctx.restore();
            if (u.type === 'hero') {
                ctx.strokeStyle = 'rgba(237,209,147,0.45)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(0, 0, ring + 1, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (u.passengers.length)
                this.badge('⚑' + u.passengers.length, -u.r * 0.75, u.r * 0.9, GREEN);
        }
        ctx.restore();
        if (d.worker && u.cargo > 0) {
            const stacks = Math.max(1, Math.min(5, Math.ceil(u.cargo / 5)));
            for (let k = 0; k < stacks; k++) {
                const lx = x - 7 + (k % 3) * 5, ly = y + u.r - 3 - Math.floor(k / 3) * 4;
                ctx.fillStyle = u.cargoType === 'bullion' ? '#f3d485' : '#b97c3e';
                ctx.strokeStyle = u.cargoType === 'bullion' ? '#7a5814' : '#4e2e10';
                ctx.lineWidth = 0.8;
                ctx.fillRect(lx, ly, 6.5, 3.5);
                ctx.strokeRect(lx, ly, 6.5, 3.5);
            }
        }
        if (u.crew)
            this.drawCrew(u, t);
        if (u.hp < u.maxHp) {
            const w = land ? 16 : Math.max(26, ring * 1.4), top = y - (land ? u.r : ring) - 8;
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(x - w / 2, top, w, 4);
            const f = Math.max(0, u.hp / u.maxHp);
            ctx.fillStyle = enemy ? RED : f < 0.35 ? '#e8b84a' : GREEN;
            ctx.fillRect(x - w / 2, top, w * f, 4);
        }
    }
    drawCrew(u, t) {
        const c = u.crew;
        const ctx = this.ctx;
        const walking = c.phase !== 'chop';
        const bob = walking ? Math.abs(Math.sin(t * 11)) * 2.2 : 0;
        ctx.save();
        ctx.translate(c.x, c.y - bob);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 5 + bob, 4.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        const stride = walking ? Math.sin(t * 11) * 2.5 : 0;
        ctx.strokeStyle = '#2b1d12';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-1.5, 1);
        ctx.lineTo(-1.5 - stride, 5.5);
        ctx.moveTo(1.5, 1);
        ctx.lineTo(1.5 + stride, 5.5);
        ctx.stroke();
        ctx.fillStyle = this.sim.s.mission.faction === 'golden_armada' ? '#d9a742' : '#c74337';
        ctx.beginPath();
        ctx.roundRect(-3.5, -4, 7, 6, 2);
        ctx.fill();
        ctx.fillStyle = '#f2cca0';
        ctx.beginPath();
        ctx.arc(0, -6.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2b1d12';
        ctx.beginPath();
        ctx.arc(0, -7.8, 2.7, Math.PI, Math.PI * 2);
        ctx.fill();
        if (c.phase === 'chop') {
            const ang = -1.2 + Math.sin(c.swing) * 1.35;
            ctx.save();
            ctx.translate(2.5, -2.5);
            ctx.rotate(ang);
            ctx.strokeStyle = '#b97c3e';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -9);
            ctx.stroke();
            ctx.fillStyle = '#e5edf4';
            ctx.beginPath();
            ctx.moveTo(0, -9);
            ctx.lineTo(5, -7.5);
            ctx.lineTo(4, -5);
            ctx.lineTo(0, -6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        else if (c.carrying > 0) {
            ctx.fillStyle = '#c48644';
            ctx.strokeStyle = '#4e2e10';
            ctx.lineWidth = 1;
            ctx.fillRect(-7, -7, 14, 4);
            ctx.strokeRect(-7, -7, 14, 4);
        }
        ctx.restore();
    }
    drawFog() {
        const sim = this.sim, m = sim.map, f = sim.fog, img = this.fogImg.data;
        for (let i = 0; i < f.length; i++) {
            const v = f[i];
            img[i * 4] = 7;
            img[i * 4 + 1] = 14;
            img[i * 4 + 2] = 22;
            img[i * 4 + 3] = this.reveal ? 0 : v === 2 ? 0 : v === 1 ? 105 : 222;
        }
        this.fogCanvas.getContext('2d').putImageData(this.fogImg, 0, 0);
        const ctx = this.ctx;
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(this.fogCanvas, 0, 0, m.w, m.h, 0, 0, m.pw, m.ph);
        ctx.restore();
    }
    /**
     * The wind on the minimap's top-right corner (RTS review item 10): an arrow the way it blows, longer the stronger
     * it is, on a small brass dial. Nothing in a flat calm.
     */
    drawWindVane(g, w) {
        const wind = this.sim.s.wind;
        if (!wind || wind.k < 0.05)
            return;
        const cx = w - 13, cy = 13, r = 10;
        g.save();
        g.fillStyle = 'rgba(12,8,4,0.72)';
        g.strokeStyle = 'rgba(201,161,90,0.8)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        const len = r * (0.45 + 0.5 * wind.k);
        const ex = cx + Math.cos(wind.a) * len, ey = cy + Math.sin(wind.a) * len;
        const sx = cx - Math.cos(wind.a) * len, sy = cy - Math.sin(wind.a) * len;
        g.strokeStyle = '#edd193';
        g.fillStyle = '#edd193';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(ex, ey);
        g.stroke();
        const hx = Math.cos(wind.a), hy = Math.sin(wind.a);
        g.beginPath();
        g.moveTo(ex + hx * 2, ey + hy * 2);
        g.lineTo(ex - hx * 4 - hy * 3, ey - hy * 4 + hx * 3);
        g.lineTo(ex - hx * 4 + hy * 3, ey - hy * 4 - hx * 3);
        g.closePath();
        g.fill();
        g.restore();
    }
    // ---- minimap ---------------------------------------------------------------------------------------------
    miniSize() {
        const m = this.sim.map;
        const w = 168, h = Math.round(Math.min(130, (168 * m.h) / m.w));
        return { w, h };
    }
    drawMinimap(v, t) {
        const sim = this.sim, m = sim.map, g = this.mctx;
        const { w, h } = this.miniSize();
        // drawn in CSS pixels (w × h) onto a backing store as dense as the screen and the panels' scale need
        const k = this.miniScale, bw = Math.round(w * k), bh = Math.round(h * k);
        if (this.mini.width !== bw || this.mini.height !== bh) {
            this.mini.width = bw;
            this.mini.height = bh;
            this.mini.style.width = w + 'px';
            this.mini.style.height = h + 'px';
            this.miniBase = null;
        }
        g.setTransform(k, 0, 0, k, 0, 0);
        if (!this.miniBase) {
            const c = document.createElement('canvas');
            c.width = m.w;
            c.height = m.h;
            const cg = c.getContext('2d');
            const im = cg.createImageData(m.w, m.h);
            const COL = { 0: [16, 42, 62], 1: [36, 92, 104], 2: [40, 52, 50], 3: [190, 168, 120], 4: [62, 92, 52], 5: [100, 94, 84] };
            for (let i = 0; i < m.tiles.length; i++) {
                const c3 = COL[m.tiles[i]] || COL[0];
                im.data[i * 4] = c3[0];
                im.data[i * 4 + 1] = c3[1];
                im.data[i * 4 + 2] = c3[2];
                im.data[i * 4 + 3] = 255;
            }
            cg.putImageData(im, 0, 0);
            this.miniBase = c;
        }
        g.imageSmoothingEnabled = false;
        g.drawImage(this.miniBase, 0, 0, w, h);
        g.imageSmoothingEnabled = true;
        g.drawImage(this.fogCanvas, 0, 0, w, h);
        const sx = w / m.pw, sy = h / m.ph;
        for (const b of sim.s.buildings) {
            if (b.team === 'enemy' && !this.known(b.x, b.y))
                continue;
            g.fillStyle = b.team === 'enemy' ? RED : GOLD;
            g.fillRect(b.x * sx - 2.5, b.y * sy - 2.5, 5, 5);
        }
        for (const u of sim.s.units) {
            if (u.team === 'enemy' && !this.seen(u.x, u.y))
                continue; // fixed: no enemy ships through the fog
            g.fillStyle = u.team === 'enemy' ? RED : v.sel.has(u.id) ? '#ffffff' : GREEN;
            g.fillRect(u.x * sx - 1.5, u.y * sy - 1.5, 3, 3);
        }
        this.drawWindVane(g, w);
        for (const a of v.alerts) {
            const age = t - a.t;
            if (age > 4)
                continue;
            g.strokeStyle = 'rgba(228,113,102,' + (1 - age / 4) + ')';
            g.lineWidth = 1.5;
            g.beginPath();
            g.arc(a.x * sx, a.y * sy, 4 + (age % 1) * 12, 0, Math.PI * 2);
            g.stroke();
        }
        g.strokeStyle = 'rgba(237,209,147,0.9)';
        g.lineWidth = 1;
        g.strokeRect(v.cam.x * sx, v.cam.y * sy, v.cam.w * sx, v.cam.h * sy);
    }
}
