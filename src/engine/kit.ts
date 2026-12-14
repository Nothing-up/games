/**
 * The drawing kit every game can reuse (27 November 2026): particles (dust, chunks, sparks, smoke), comic words that
 * float up ("CRASH!"), lumpy rocks, gears, rounded boxes, outlined text, bars and the cards the host draws. All of it
 * is plain canvas 2D, in game units.
 */

type Ctx = CanvasRenderingContext2D;

// ---- particles -----------------------------------------------------------------------------------------------------
export type ParticleKind = 'dust' | 'chunk' | 'spark' | 'smoke' | 'text';
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; kind: ParticleKind; text?: string; rot: number }

export class Particles {
  private list: Particle[] = [];
  /** Chunks bounce on this line (the ground); Infinity for none. */
  floor: number;
  constructor(floor = Infinity) { this.floor = floor; }

  burst(n: number, x: number, y: number, kind: ParticleKind, color: string, speed: number, size: number, life: number, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, life, max: life, size: size * (0.6 + Math.random() * 0.8), color, kind, rot: Math.random() * 6 });
    }
  }
  /** A word that floats up and fades: "CRASH!", "+6". */
  words(x: number, y: number, text: string, color = '#ffd04a', size = 34) {
    this.list.push({ x, y, vx: 0, vy: -60, life: 0.9, max: 0.9, size, color, kind: 'text', text, rot: 0 });
  }
  /** A puff that drifts up: chimney smoke, say. */
  puff(x: number, y: number, color: string, size = 14, life = 1.6) {
    this.list.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -80, life, max: life, size, color, kind: 'smoke', rot: 0 });
  }
  clear() { this.list.length = 0; }
  get count() { return this.list.length; }

  update(dt: number) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'chunk') {
        p.vy += 1300 * dt; p.rot += dt * 8;
        if (p.y > this.floor) { p.y = this.floor; p.vy *= -0.3; p.vx *= 0.6; }
      } else if (p.kind === 'smoke' || p.kind === 'dust') { p.vx *= 0.96; p.vy = p.vy * 0.96 - 20 * dt; p.size += dt * 18; }
      else if (p.kind === 'spark') p.vy += 500 * dt;
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].life <= 0) this.list.splice(i, 1);
  }

  draw(ctx: Ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'text') {
        ctx.save();
        ctx.globalAlpha = a;
        outlined(ctx, p.text || '', p.x, p.y, `900 ${p.size}px system-ui, sans-serif`, p.color);
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = p.kind === 'smoke' || p.kind === 'dust' ? a * 0.6 : a;
      ctx.fillStyle = p.color;
      if (p.kind === 'chunk') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
}

// ---- shapes --------------------------------------------------------------------------------------------------------
/** A lumpy outline, the same every frame for the same seed. */
export function lump(ctx: Ctx, cx: number, cy: number, w: number, h: number, seed: number, sides = 9) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const j = 0.82 + 0.18 * Math.abs(Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453 % 1);
    const px = cx + Math.cos(a) * (w / 2) * j;
    const py = cy + Math.sin(a) * (h / 2) * j;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
/** A shaded rock. */
export function stone(ctx: Ctx, cx: number, cy: number, w: number, h: number, seed: number, base: string, light: string) {
  lump(ctx, cx, cy, w, h, seed);
  const gr = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 3, cy + h / 2);
  gr.addColorStop(0, light); gr.addColorStop(1, base);
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = 'rgba(30,25,20,.55)'; ctx.lineWidth = 3; ctx.stroke();
}
export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function gear(ctx: Ctx, cx: number, cy: number, r: number, teeth: number, angle: number, color: string) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r * 1.22;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fillStyle = '#2a2a2e'; ctx.fill();
  ctx.restore();
}

// ---- text, bars and cards ------------------------------------------------------------------------------------------
/** Big comic text with a dark outline, centred on x. */
export function outlined(ctx: Ctx, text: string, x: number, y: number, font: string, fill: string | CanvasGradient, stroke = '#2a1a10') {
  ctx.font = font; ctx.textAlign = 'center';
  const px = Number(/(\d+)px/.exec(font)?.[1] || 30);
  ctx.lineWidth = Math.max(4, px / 7); ctx.strokeStyle = stroke; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
/** A labelled bar (health, energy). */
export function bar(ctx: Ctx, x: number, y: number, w: number, label: string, v: number, max: number, color: string, flash = false) {
  ctx.fillStyle = 'rgba(0,0,0,.5)'; roundRect(ctx, x, y, w, 30, 10); ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : color; roundRect(ctx, x + 4, y + 4, Math.max(0, (w - 8) * Math.max(0, Math.min(1, v / max))), 22, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 16px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 12, y + 21);
}
/** A dimmed card over the picture: a big title, lines, and a pulsing foot ("Press Enter or tap to play"). */
export function card(ctx: Ctx, w: number, h: number, title: string, lines: string[], color: string, foot: string | null, clock: number, dim = 0.62) {
  ctx.fillStyle = `rgba(10,6,14,${dim})`; ctx.fillRect(0, 0, w, h);
  const s = h / 720;
  const top = h * 0.35;
  outlined(ctx, title, w / 2, top, `900 ${Math.round(84 * s)}px system-ui, sans-serif`, color);
  ctx.font = `600 ${Math.round(26 * s)}px system-ui, sans-serif`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, w / 2, top + 70 * s + i * 40 * s));
  if (foot) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 4);
    ctx.font = `800 ${Math.round(30 * s)}px system-ui, sans-serif`; ctx.fillStyle = '#ffd04a';
    ctx.fillText(foot, w / 2, top + 70 * s + lines.length * 40 * s + 50 * s);
    ctx.globalAlpha = 1;
  }
}
/** m:ss */
export function clockText(t: number) { const m = Math.floor(t / 60); const s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }
