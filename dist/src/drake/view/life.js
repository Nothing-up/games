/** Buildings with a hearth: their smoke rises and drifts. */
const CHIMNEY = new Set(['keep', 'harbour', 'admiralty', 'foundry', 'shipyard', 'barracks', 'storehouse', 'fort']);
const seeded = (id, k) => { const v = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Fish shadows round a shoal: under the ships, so drawn with the sea's own effects. */
export function drawFish(ctx, shoals, t, onScreen, known) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,16,24,0.28)';
    for (const sh of shoals) {
        if (sh.bullion <= 0 || !onScreen(sh.x, sh.y, sh.r * 3) || !known(sh.x, sh.y))
            continue;
        for (let k = 0; k < 4; k++) {
            const sp = 0.25 + seeded(sh.id, k) * 0.3, dir = seeded(sh.id, k + 9) > 0.5 ? 1 : -1;
            const a = t * sp * dir + seeded(sh.id, k + 3) * 6.28, rad = sh.r * (1.4 + seeded(sh.id, k + 5) * 1.2);
            const x = sh.x + Math.cos(a) * rad, y = sh.y + Math.sin(a) * rad * 0.8;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2));
            ctx.beginPath();
            ctx.ellipse(0, 0, 5, 1.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-4.5, 0);
            ctx.lineTo(-7.5, -2);
            ctx.lineTo(-7.5, 2);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }
    ctx.restore();
}
/** Gulls wheeling over your keep and other harbours, and over shoals; each with its shadow on the water. */
export function drawGulls(ctx, centres, t, shadow, onScreen) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const c of centres) {
        if (!onScreen(c.x, c.y, 140))
            continue;
        const n = 2 + Math.floor(seeded(c.id, 1) * 2);
        for (let k = 0; k < n; k++) {
            const sp = 0.35 + seeded(c.id, k + 2) * 0.25, rad = 60 + seeded(c.id, k + 4) * 70;
            const a = t * sp + seeded(c.id, k + 6) * 6.28;
            const x = c.x + Math.cos(a) * rad, y = c.y + Math.sin(a) * rad * 0.7;
            const heading = a + Math.PI / 2, flap = Math.sin(t * 9 + k * 2 + c.id) * 0.5;
            const lift = 34; // how high it flies, for its shadow
            const wing = (g, ox, oy) => {
                g.save();
                g.translate(ox, oy);
                g.rotate(heading);
                g.beginPath();
                g.moveTo(-1, -6);
                g.quadraticCurveTo(-3.5, -2.5 + flap * 2, 0, 0);
                g.quadraticCurveTo(-3.5, 2.5 - flap * 2, -1, 6);
                g.stroke();
                g.restore();
            };
            ctx.strokeStyle = 'rgba(4,9,15,0.3)';
            ctx.lineWidth = 1.6;
            wing(ctx, x + shadow.x * lift, y + shadow.y * lift);
            ctx.strokeStyle = 'rgba(244,246,240,0.95)';
            ctx.lineWidth = 1.5;
            wing(ctx, x, y);
        }
    }
    ctx.restore();
}
/** Chimney smoke from buildings on screen, a puff every half second or so each, through the shared smoke. */
export function chimneys(fx, buildings, dt, onScreen, seen) {
    if (dt <= 0)
        return;
    let n = 0;
    for (const b of buildings) {
        if (!b.complete || !CHIMNEY.has(b.type) || !onScreen(b.x, b.y, 80) || !seen(b))
            continue;
        if (++n > 30)
            break;
        if (Math.random() < dt * 1.8)
            fx.smoke(b.x + b.r * 0.3, b.y - b.r * 0.4, 'dark', 0.45, 0, -6);
    }
}
