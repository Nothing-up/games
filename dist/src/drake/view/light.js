/** The hour of each mission, by the story: Cádiz burns at dusk, the landing comes at first light. */
const HOUR_OF = {
    'sea-dogs/01': 'day', 'sea-dogs/02': 'day', 'sea-dogs/03': 'dusk', 'sea-dogs/04': 'dawn', 'sea-dogs/05': 'dusk',
    'sea-dogs/06': 'day', 'sea-dogs/07': 'dawn', 'sea-dogs/08': 'day', 'sea-dogs/09': 'dusk', 'sea-dogs/10': 'dawn',
    'sea-dogs/11': 'night', 'sea-dogs/12': 'day',
};
export function hourOf(m) { return m.night ? 'night' : HOUR_OF[m.id] || 'day'; }
const norm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export function lightOf(hour) {
    const at = (sun, color, night, tint, wash, cloud, lanterns) => {
        // a shadow falls away from the sun, longer as it sinks; held to a sensible length
        const len = Math.min(2.2, Math.hypot(sun[0], sun[1]) / Math.max(0.2, sun[2]));
        const d = Math.hypot(sun[0], sun[1]) || 1;
        return { hour, sun, color, night, tint, wash, cloud, lanterns, shadow: { x: (-sun[0] / d) * len, y: (-sun[1] / d) * len } };
    };
    switch (hour) {
        case 'dawn': return at(norm(0.85, -0.25, 0.42), [1.0, 0.78, 0.6], 0.12, 0.6, 'rgba(255,176,130,0.05)', 0.1, false);
        case 'dusk': return at(norm(-0.85, -0.15, 0.4), [1.0, 0.66, 0.38], 0.18, 0.8, 'rgba(255,136,60,0.055)', 0.1, true);
        case 'night': return at(norm(-0.3, -0.7, 0.55), [0.62, 0.72, 0.95], 1, 0, 'rgba(6,12,40,0.34)', 0.05, true);
        default: return at(norm(-0.55, -0.62, 0.75), [1.0, 0.96, 0.86], 0, 0, null, 0.14, false);
    }
}
let sprite = null;
function cloudSprite() {
    if (sprite)
        return sprite;
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const g = sprite.getContext('2d');
    // a few soft lobes, so a cloud's shadow is not a perfect disc
    for (const [x, y, r] of [[64, 64, 52], [40, 58, 34], [88, 70, 36], [60, 44, 30], [72, 84, 28]]) {
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, 'rgba(10,18,30,0.55)');
        grd.addColorStop(1, 'rgba(10,18,30,0)');
        g.fillStyle = grd;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
    }
    return sprite;
}
/** The clouds over a chart: a few, seeded by its size, so the sky is the same each time the mission is played. */
export function makeClouds(pw, ph) {
    const n = Math.max(4, Math.round((pw * ph) / 900000));
    const out = [];
    let s = (pw * 7 + ph * 13) | 0;
    const r = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 8) & 0xffff) / 65536; };
    for (let i = 0; i < n; i++)
        out.push({ x: r() * pw, y: r() * ph, r: 260 + r() * 360, sq: 0.6 + r() * 0.5 });
    return out;
}
/** Drift the clouds downwind and draw their shadows over whatever is on screen. */
export function drawClouds(ctx, clouds, light, wind, dt, pw, ph, onScreen) {
    if (light.cloud <= 0)
        return;
    const speed = 6 + (wind?.k ?? 0.3) * 22, a = wind?.a ?? 0;
    const img = cloudSprite();
    ctx.save();
    ctx.globalAlpha = light.cloud / 0.55;
    for (const c of clouds) {
        c.x += Math.cos(a) * speed * dt;
        c.y += Math.sin(a) * speed * dt;
        // off one side, back on the other
        if (c.x > pw + c.r)
            c.x -= pw + c.r * 2;
        else if (c.x < -c.r)
            c.x += pw + c.r * 2;
        if (c.y > ph + c.r)
            c.y -= ph + c.r * 2;
        else if (c.y < -c.r)
            c.y += ph + c.r * 2;
        if (!onScreen(c.x, c.y, c.r))
            continue;
        ctx.drawImage(img, c.x - c.r, c.y - c.r * c.sq, c.r * 2, c.r * 2 * c.sq);
    }
    ctx.restore();
}
// ---- lanterns ----------------------------------------------------------------------------------------------------
let glow = null;
function glowSprite() {
    if (glow)
        return glow;
    glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    const g = glow.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,214,140,0.9)');
    grd.addColorStop(0.25, 'rgba(255,170,80,0.35)');
    grd.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return glow;
}
/** A lantern's glow at each point, flickering a little. Drawn after the wash, so the light shows through the dark. */
export function drawLanterns(ctx, points, t) {
    const img = glowSprite();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of points) {
        const f = 0.85 + 0.15 * Math.sin(t * 7 + p.id * 1.7);
        const rad = p.r * f;
        ctx.globalAlpha = 0.55;
        ctx.drawImage(img, p.x - rad, p.y - rad, rad * 2, rad * 2);
    }
    ctx.restore();
}
