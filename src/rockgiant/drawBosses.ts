/**
 * Rock Giant: Clockwork Colossus and Dragon boss rendering (painted puppets + procedural fallback).
 * Extracted from rockgiant/view.ts with explicit render context instead of closure state.
 */
import type { Particles } from '../engine/kit.ts';
import { gear, outlined, roundRect } from '../engine/kit.ts';
import { DRAGON, fireSpan, isLow, type Dragon } from './dragon.ts';
import { PAINTED, drawWide, part, puppetReady } from './puppets.ts';
import { BOSS_H, GIANT_H, GROUND, SWIPE_BACK, SWIPE_REACH, SWIPE_WINDUP, type Boss, type Game } from './sim.ts';

export interface BossDrawState {
  g: Game;
  clock: number;
  openAt: number;
  parts: Particles;
}

/** Question mark over a puzzled enemy or boss while the giant is invisible. */
export function drawQuestionMark(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('?', x, y + Math.sin(t * 4) * 4);
}

/** Where the Colossus's six armour plates sit (in its own drawing frame): shoulders, hips and thighs. */
const PLATES: [number, number, number, number][] = [
  [-96, -258, 56, 40], [40, -258, 56, 40],
  [-92, -150, 50, 40], [42, -150, 50, 40],
  [-64, -106, 48, 44], [16, -106, 48, 44],
];

/** Where the six plates sit on the painted Colossus: its shoulders, its back, its belly below the clock, its thighs. */
const PAINTED_PLATES: [number, number, number, number][] = [
  [-100, -292, 50, 38], [28, -292, 50, 38],
  [-104, -206, 44, 36], [-34, -142, 48, 36],
  [-64, -96, 44, 34], [18, -96, 44, 34],
];

const CODE_CLOCK = { x: -22, y: -177, r: 30 };
const PC = {
  body: { x: -92, y: -290, w: 160 },
  head: { x: -38, y: -362, w: 100 },
  leg: { w: 92 },
  shoulder: { x: 46, y: -246 },
  arm: { w: 152, h: 28 },
};

function paintedClock() {
  const bw = PC.body.w, bh = bw * (512 / 373);
  return { x: PC.body.x + PAINTED.clock.x * bw, y: PC.body.y + PAINTED.clock.y * bh, r: PAINTED.clock.r * bw };
}

function drawPlates(
  ctx: CanvasRenderingContext2D,
  clock: number,
  b: Boss,
  iron: string,
  ironL: string,
  brass: string,
  paintedPlate: CanvasImageSource | null = null,
) {
  const heat = 0.5 + 0.5 * Math.sin(clock * (b.angry ? 12 : 5));
  (paintedPlate ? PAINTED_PLATES : PLATES).forEach(([px, py, pw, ph], i) => {
    const on = i < b.plates;
    if (!on) {
      ctx.fillStyle = '#1a1210'; roundRect(ctx, px + 4, py + 4, pw - 8, ph - 8, 8); ctx.fill();
      ctx.fillStyle = `rgba(255,120,40,${0.35 + 0.35 * heat})`; ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 16;
      roundRect(ctx, px + 10, py + 10, pw - 20, ph - 20, 6); ctx.fill(); ctx.shadowBlur = 0;
      gear(ctx, px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.3, 7, clock * (i % 2 ? 4 : -4), brass);
      return;
    }
    ctx.strokeStyle = `rgba(255,${b.angry ? 80 : 140},40,${0.35 + 0.4 * heat})`; ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 12; ctx.lineWidth = 4;
    roundRect(ctx, px - 1, py - 1, pw + 2, ph + 2, 10); ctx.stroke(); ctx.shadowBlur = 0;
    if (paintedPlate) {
      ctx.save(); ctx.translate(px + pw / 2, py + ph / 2); ctx.rotate(px + pw / 2 < -10 ? -Math.PI / 2 : Math.PI / 2);
      ctx.drawImage(paintedPlate, -ph / 2 - 2, -pw / 2 - 2, ph + 4, pw + 4);
      ctx.restore();
      return;
    }
    const gr = ctx.createLinearGradient(px, py, px, py + ph);
    gr.addColorStop(0, ironL); gr.addColorStop(0.5, iron); gr.addColorStop(1, '#2a2c32');
    ctx.fillStyle = gr; roundRect(ctx, px, py, pw, ph, 9); ctx.fill();
    ctx.strokeStyle = '#1d1f24'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(px + 6, py + 4, pw - 12, 4);
    ctx.fillStyle = brass;
    for (const [rx, ry] of [[px + 7, py + 7], [px + pw - 7, py + 7], [px + 7, py + ph - 7], [px + pw - 7, py + ph - 7]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
    }
  });
}

function drawBossWarnings(ctx: CanvasRenderingContext2D, b: Boss, st: BossDrawState) {
  const { clock, g } = st;
  const fast = b.frantic ? 1.7 : b.angry ? 1.4 : 1;
  if (b.action === 'swipe' && !b.struck) {
    const k = Math.min(1, b.t / (SWIPE_WINDUP / fast));
    const x0 = b.x - b.face * SWIPE_BACK, x1 = b.x + b.face * SWIPE_REACH, lo = Math.min(x0, x1), w = Math.abs(x1 - x0);
    const flash = k > 0.75 && Math.floor(clock * 16) % 2 === 0;
    ctx.save();
    ctx.fillStyle = 'rgba(255,60,30,.22)'; roundRect(ctx, lo, GROUND - 10, w, 24, 12); ctx.fill();
    const fw = w * k;
    ctx.fillStyle = flash ? 'rgba(255,240,200,.75)' : `rgba(255,70,30,${0.35 + 0.3 * k})`;
    roundRect(ctx, b.face > 0 ? lo : lo + w - fw, GROUND - 10, fw, 24, 12); ctx.fill();
    const edge = x1;
    ctx.strokeStyle = flash ? '#ffffff' : '#ff3a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(edge, GROUND - 40); ctx.lineTo(edge, GROUND + 14); ctx.stroke();
    ctx.setLineDash([14, 12]); ctx.lineWidth = 4; ctx.strokeStyle = `rgba(255,90,50,${0.3 + 0.5 * k})`;
    ctx.beginPath(); ctx.moveTo(b.x + b.face * 60, b.y - BOSS_H - 20); ctx.quadraticCurveTo(b.x + b.face * (SWIPE_REACH + 40), b.y - BOSS_H, edge, GROUND - 30); ctx.stroke();
    ctx.restore();
  }
  if (b.action === 'crouch' || b.action === 'leap') {
    const k = b.action === 'crouch' ? 0.3 * Math.min(1, b.t / (0.55 / fast)) : 0.3 + 0.7 * Math.min(1, b.t / 1.07);
    const pulse = 0.5 + 0.5 * Math.sin(clock * 16);
    ctx.save();
    ctx.fillStyle = `rgba(255,50,30,${0.12 + 0.25 * k})`;
    ctx.beginPath(); ctx.ellipse(b.leapX, GROUND + 6, 130, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,50,30,${0.6 + 0.4 * pulse})`; ctx.lineWidth = 6; ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = `rgba(255,230,200,${0.4 + 0.5 * k})`;
    for (const r of [1 - k * 0.6, 0.45 * (1 - k * 0.5)]) { ctx.beginPath(); ctx.ellipse(b.leapX, GROUND + 6, 130 * r, 22 * r, 0, 0, Math.PI * 2); ctx.stroke(); }
    const ay = (Math.abs(g.giant.x - b.leapX) < 170 ? g.giant.y - GIANT_H - 60 : GROUND - 70) - Math.abs(Math.sin(clock * 6)) * 18;
    ctx.fillStyle = '#ff3a2a'; ctx.strokeStyle = '#2a1010'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(b.leapX - 22, ay - 26); ctx.lineTo(b.leapX + 22, ay - 26); ctx.lineTo(b.leapX + 22, ay - 6); ctx.lineTo(b.leapX + 38, ay - 6);
    ctx.lineTo(b.leapX, ay + 30); ctx.lineTo(b.leapX - 38, ay - 6); ctx.lineTo(b.leapX - 22, ay - 6); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  }
}

function drawOpenClock(ctx: CanvasRenderingContext2D, b: Boss, c: { x: number; y: number; r: number }, clock: number, openAt: number) {
  const since = clock - openAt;
  if (b.open > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 12);
    ctx.fillStyle = '#fff4c0'; ctx.shadowColor = '#ffef6a'; ctx.shadowBlur = 30 + pulse * 20;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#d63a2a'; ctx.lineWidth = Math.max(3, c.r * 0.14);
    for (const f of [0.75, 0.42]) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r * f, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#d63a2a'; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(clock * 6) * c.r * 0.7, c.y + Math.sin(clock * 6) * c.r * 0.7); ctx.stroke();
    ctx.strokeStyle = `rgba(255,60,40,${0.5 + pulse * 0.5})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 10 + pulse * 8, 0, Math.PI * 2); ctx.stroke();
    const left = Math.min(1, b.open / (b.frantic ? 2.6 : 2.2));
    ctx.strokeStyle = '#ffef6a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
  }
  if (since >= 0 && since < 0.8) {
    const t = since / 0.8;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * (1 + t), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffef6a'; ctx.lineWidth = 12 * (1 - t) + 2;
    for (const d of [0, 0.18]) { const r = c.r + 220 * Math.max(0, t - d); ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
}

export function drawBoss(ctx: CanvasRenderingContext2D, b: Boss, st: BossDrawState) {
  const { clock, g, openAt } = st;
  drawBossWarnings(ctx, b, st);
  ctx.save();
  ctx.translate(b.x, b.y);
  let tilt = 0, sink = 0;
  if (b.action === 'fall') { tilt = Math.min(1.3, b.t * 0.6) * -b.face; sink = Math.min(60, b.t * 30); }
  if (b.action === 'crouch') sink = 24;
  ctx.translate(0, sink);
  ctx.rotate(tilt);
  ctx.scale(b.face, 1);
  const fast = b.frantic ? 1.7 : b.angry ? 1.4 : 1;
  const hurt = b.hurtT > 0;
  const iron = hurt ? '#c9cdd6' : '#4c515c', ironL = hurt ? '#ffffff' : '#6f7684', brass = '#c3943a';
  const lg = b.action === 'walk' ? Math.sin(b.t * 8) * 16 : 0;
  const swipe = b.action === 'swipe';
  const sp = swipe ? Math.min(1, b.t / (SWIPE_WINDUP / fast)) : 0;
  const raised = swipe && !b.struck;
  const stunned = b.action === 'stun';
  let armA = 0.5;
  if (b.action === 'aim') armA = -0.55;
  if (raised) armA = -1.9 * sp;
  else if (swipe) armA = 0.15;
  const windGlow = (c: CanvasRenderingContext2D, len: number) => {
    if (!raised) return;
    const late = sp > 0.75 && Math.floor(clock * 16) % 2 === 0;
    c.save();
    c.strokeStyle = late ? 'rgba(255,250,230,.95)' : `rgba(255,${Math.round(150 - 90 * sp)},30,${0.45 + 0.45 * sp})`;
    c.shadowColor = late ? '#ffffff' : '#ff4a1a'; c.shadowBlur = 14 + 36 * sp;
    c.lineCap = 'round'; c.lineWidth = 26 + 22 * sp;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke();
    c.restore();
    c.shadowColor = late ? '#ffffff' : '#ff4a1a'; c.shadowBlur = 10 + 30 * sp;
  };
  let clockAt = CODE_CLOCK;
  if (puppetReady('colossus')) {
    const tint = hurt ? 'white' : null;
    const leg = part('colossus', 'leg', tint)!, legBack = part('colossus', 'leg', hurt ? 'white' : 'dark')!;
    for (const [lx, off, src] of [[-40, lg, legBack], [40, -lg, leg]] as [number, number, CanvasImageSource][]) {
      const w = PC.leg.w, h = w * (441 / 371);
      ctx.drawImage(src, lx - w / 2 + off * 0.6, -h + 4, w, h);
    }
    const body = part('colossus', 'body', tint)!;
    drawWide(ctx, body, PC.body.x, PC.body.y, PC.body.w);
    clockAt = paintedClock();
    if (b.angry) { ctx.fillStyle = `rgba(255,90,40,${0.15 + 0.1 * Math.sin(clock * 12)})`; ctx.beginPath(); ctx.arc(clockAt.x, clockAt.y, clockAt.r + 14, 0, Math.PI * 2); ctx.fill(); }
    drawPlates(ctx, clock, b, iron, ironL, brass, part('colossus', 'plate', tint));
    drawOpenClock(ctx, b, clockAt, clock, openAt);
    const head = part('colossus', 'head', tint)!;
    const hh = drawWide(ctx, head, PC.head.x, PC.head.y, PC.head.w);
    const ex0 = PC.head.x + PAINTED.slit.x0 * PC.head.w, ex1 = PC.head.x + PAINTED.slit.x1 * PC.head.w, ey = PC.head.y + PAINTED.slit.y * hh;
    if (stunned) { ctx.fillStyle = '#ffe18a'; ctx.font = '700 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('x  x', (ex0 + ex1) / 2, ey + 6); }
    else {
      ctx.fillStyle = b.angry ? '#ff2a1a' : '#ff5a2a'; ctx.shadowColor = '#ff3a2a'; ctx.shadowBlur = 14;
      const ew = (ex1 - ex0) * 0.5, ex = b.action === 'aim' ? ex1 - ew : ex0 + (ex1 - ex0 - ew) / 2;
      ctx.fillRect(ex, ey - 3, ew, 6); ctx.shadowBlur = 0;
    }
    ctx.save();
    ctx.translate(PC.shoulder.x, PC.shoulder.y); ctx.rotate(armA);
    windGlow(ctx, PC.arm.w - 20);
    ctx.drawImage(part('colossus', 'arm', tint)!, -16, -PC.arm.h / 2, PC.arm.w, PC.arm.h);
    ctx.shadowBlur = 0;
    if (b.action === 'aim') { ctx.fillStyle = `rgba(255,150,60,${0.5 + 0.5 * Math.sin(clock * 20)})`; ctx.beginPath(); ctx.arc(PC.arm.w - 18, 0, 12, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  } else {
    for (const [lx, off, col] of [[-40, lg, '#3d414a'], [40, -lg, iron]] as [number, number, string][]) {
      ctx.fillStyle = col; roundRect(ctx, lx - 22 + off * 0.5, -110, 44, 70, 10); ctx.fill();
      ctx.fillStyle = brass; ctx.beginPath(); ctx.arc(lx + off * 0.5, -40, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; roundRect(ctx, lx - 18 + off, -40, 36, 40, 8); ctx.fill();
      ctx.fillStyle = '#2a2c32'; roundRect(ctx, lx - 30 + off, -10, 60, 12, 5); ctx.fill();
    }
    ctx.fillStyle = '#3a3d44'; ctx.fillRect(-70, -300, 26, 80);
    ctx.fillStyle = brass; ctx.fillRect(-74, -304, 34, 8);
    const tg = ctx.createLinearGradient(-90, -250, 90, -110);
    tg.addColorStop(0, ironL); tg.addColorStop(1, iron);
    ctx.fillStyle = tg; roundRect(ctx, -88, -250, 176, 140, 34); ctx.fill();
    ctx.strokeStyle = '#25272c'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = brass;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-70 + i * 28, -238, 4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(-70 + i * 28, -122, 4, 0, Math.PI * 2); ctx.fill(); }
    drawPlates(ctx, clock, b, iron, ironL, brass);
    const glow = 0.6 + 0.4 * Math.sin(clock * (b.angry ? 14 : 6));
    ctx.fillStyle = `rgba(255,${b.angry ? 70 : 140},40,${glow})`;
    ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 25;
    roundRect(ctx, -50, -200, 56, 46, 10); ctx.fill();
    ctx.shadowBlur = 0;
    drawOpenClock(ctx, b, clockAt, clock, openAt);
    if (b.open > 0) { ctx.fillStyle = '#6f7684'; ctx.save(); ctx.translate(-52, -200); ctx.rotate(-1.1); roundRect(ctx, -6, 0, 12, 48, 4); ctx.fill(); ctx.restore(); }
    ctx.strokeStyle = '#25272c'; ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-50 + i * 14, -200); ctx.lineTo(-50 + i * 14, -154); ctx.stroke(); }
    gear(ctx, 42, -180, 22, 9, clock * (b.angry ? 5 : 2), brass);
    ctx.fillStyle = iron; ctx.beginPath(); ctx.arc(10, -268, 36, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-26, -268, 72, 24);
    ctx.fillStyle = '#25272c'; ctx.fillRect(-14, -266, 60, 10);
    ctx.fillStyle = stunned ? '#ffe18a' : '#ff3a2a'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
    if (stunned) { ctx.font = '700 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('x  x', 18, -256); }
    else ctx.fillRect(8 + (b.action === 'aim' ? 14 : 0), -265, 26, 7);
    ctx.shadowBlur = 0;
    ctx.fillStyle = brass; ctx.beginPath(); ctx.moveTo(4, -304); ctx.lineTo(14, -326); ctx.lineTo(24, -304); ctx.fill();
    ctx.save();
    ctx.translate(76, -210);
    ctx.rotate(armA);
    windGlow(ctx, 100);
    ctx.fillStyle = raised ? (sp > 0.75 && Math.floor(clock * 16) % 2 === 0 ? '#ffd0b0' : `rgb(${58 + Math.round(150 * sp)},61,68)`) : '#3a3d44';
    roundRect(ctx, -14, -14, 110, 30, 12); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = brass; ctx.fillRect(90, -18, 14, 38);
    if (b.action === 'aim') { ctx.fillStyle = `rgba(255,150,60,${0.5 + 0.5 * Math.sin(clock * 20)})`; ctx.beginPath(); ctx.arc(108, 1, 10, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.save();
    ctx.translate(-70, -205);
    ctx.rotate(swipe ? (raised ? -2.2 * sp : 0.4) : 0.35 + Math.sin(b.t * 3) * 0.05);
    ctx.fillStyle = '#3d414a'; roundRect(ctx, -12, -10, 26, 120, 12); ctx.fill();
    gear(ctx, 0, 120, 26, 8, clock * 3, brass);
    ctx.restore();
  }
  if (stunned) {
    for (let i = 0; i < 3; i++) {
      const a = clock * 4 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#ffe18a'; ctx.font = '700 22px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('★', 10 + Math.cos(a) * 46, -340 + Math.sin(a) * 12);
    }
  }
  ctx.restore();
  if (g.giant.invisible && b.action !== 'fall' && b.action !== 'enter') drawQuestionMark(ctx, b.x, b.y - BOSS_H - 70, clock);
  const warn = (b.action === 'swipe' && !b.struck) || b.action === 'crouch' || (b.action === 'aim' && b.t < 0.35);
  if (warn) {
    const flash = Math.floor(clock * 10) % 2 === 0;
    ctx.save(); ctx.translate(b.x, b.y - BOSS_H - 90 + (b.action === 'crouch' ? 24 : 0));
    ctx.fillStyle = flash ? '#ff3a2a' : '#ffffff'; ctx.strokeStyle = '#2a1010'; ctx.lineWidth = 6;
    ctx.font = '900 56px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText('!', 0, 0); ctx.fillText('!', 0, 0);
    ctx.restore();
  }
}

export function drawDragon(ctx: CanvasRenderingContext2D, d: Dragon, st: BossDrawState) {
  const { clock, g, parts } = st;
  if (d.action === 'breathe') {
    const span = fireSpan(d);
    if (!span) {
      const a = 0.25 + 0.25 * Math.sin(clock * 12);
      ctx.fillStyle = `rgba(255,120,40,${a})`; ctx.fillRect(d.fireX - 130, GROUND - 8, 260, 12);
    } else {
      for (let i = 0; i < 14; i++) {
        const fx = span[0] + (i / 13) * (span[1] - span[0]);
        const h = 60 + 40 * Math.abs(Math.sin(clock * 9 + i * 1.7));
        const gr = ctx.createLinearGradient(fx, GROUND, fx, GROUND - h);
        gr.addColorStop(0, 'rgba(255,220,90,.95)'); gr.addColorStop(0.5, 'rgba(255,110,30,.85)'); gr.addColorStop(1, 'rgba(200,40,20,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(fx - 18, GROUND); ctx.quadraticCurveTo(fx, GROUND - h * 1.1, fx + 18, GROUND); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,140,40,.55)'; ctx.lineWidth = 26; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(d.x + d.face * 120, d.y - 30); ctx.lineTo(d.fireX, GROUND - 30); ctx.stroke();
    }
  }
  const down = d.action === 'grounded';
  const fallTilt = d.action === 'fall' ? Math.min(1.2, d.t * 0.7) : 0;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(fallTilt * d.face);
  ctx.scale(d.face, 1);
  const hurt = d.hurtT > 0;
  const red = hurt ? '#ffd0c0' : d.angry ? '#c0281c' : '#a8321e', dark = hurt ? '#ffb0a0' : '#6e1e12', belly = '#e8b060';
  const flap = down ? 0.2 : Math.sin(clock * (d.action === 'swoop' ? 14 : 7));
  if (puppetReady('dragon')) {
    const tint = hurt ? 'white' : null;
    const wingAt = (src: CanvasImageSource, rx: number, ry: number, w: number, lift: number) => {
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(lift); ctx.scale(-1, 1);
      ctx.drawImage(src, -8, -w * 0.5 * 0.66, w, w * 0.5);
      ctx.restore();
    };
    const lift = down ? 0.05 : 0.15 + 0.6 * (0.5 + 0.5 * flap);
    wingAt(part('dragon', 'wing', hurt ? 'white' : 'dark')!, -8, -36, 160, lift + 0.15);
    ctx.save(); ctx.translate(-34, down ? 34 : 22); ctx.rotate(Math.sin(clock * 3) * 0.08 + (down ? 0.2 : 0)); ctx.scale(-1, 1);
    ctx.drawImage(part('dragon', 'tail', tint)!, -16, -76, 236, 131);
    ctx.restore();
    const hx = 112, hy = down ? 18 : -54 + Math.sin(clock * 2) * 8;
    ctx.strokeStyle = hurt ? '#ffd0c0' : '#b5402f'; ctx.lineWidth = 30; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(50, -10); ctx.quadraticCurveTo(100, -30, hx, hy + 8); ctx.stroke();
    ctx.drawImage(part('dragon', 'body', tint)!, -105, -84, 210, 176);
    ctx.drawImage(part('dragon', 'head', tint)!, hx - 22, hy - 50, 104, 83);
    if (down) for (let i = 0; i < 3; i++) { const a = clock * 4 + (i * Math.PI * 2) / 3; ctx.fillStyle = '#ffe18a'; ctx.font = '700 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', hx + 30 + Math.cos(a) * 40, hy - 60 + Math.sin(a) * 10); }
    if (d.action === 'breathe' && d.t < 0.9 && Math.random() < 0.4) parts.puff(d.x + d.face * (hx + 78), d.y + hy + 8, '#5a4a44', 8, 0.8);
    wingAt(part('dragon', 'wing', tint)!, 14, -30, 196, lift);
    ctx.restore();
    if (isLow(d) && Math.abs(d.x - g.giant.x) < 240) outlined(ctx, 'GRAB! (K)', d.x, d.y - DRAGON.h, '900 34px system-ui, sans-serif', '#ffd04a');
    return;
  }
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-10, -30); ctx.lineTo(-70, -30 - 110 * (0.5 + 0.5 * flap)); ctx.lineTo(-130, -20 - 60 * flap); ctx.lineTo(-40, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = red; ctx.lineWidth = 18; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-60, 10); ctx.quadraticCurveTo(-140, 40 + Math.sin(clock * 3) * 20, -200, down ? 60 : 10); ctx.stroke();
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-200, (down ? 60 : 10) - 14); ctx.lineTo(-232, down ? 60 : 10); ctx.lineTo(-200, (down ? 60 : 10) + 14); ctx.fill();
  ctx.fillStyle = red; ctx.beginPath(); ctx.ellipse(0, 0, 95, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(10, 20, 70, 26, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = dark;
  for (const lx of [-40, 40]) { ctx.beginPath(); ctx.ellipse(lx, 45, 16, down ? 14 : 22, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = red; ctx.lineWidth = 34;
  const hx = 120, hy = down ? 10 : -60 + Math.sin(clock * 2) * 8;
  ctx.beginPath(); ctx.moveTo(60, -20); ctx.quadraticCurveTo(110, -40, hx, hy); ctx.stroke();
  ctx.fillStyle = red; ctx.beginPath(); ctx.ellipse(hx + 10, hy, 42, 26, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(hx - 10, hy - 20); ctx.lineTo(hx - 30, hy - 56); ctx.lineTo(hx + 4, hy - 26); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 6, hy - 22); ctx.lineTo(hx - 4, hy - 60); ctx.lineTo(hx + 20, hy - 24); ctx.fill();
  if (down) {
    ctx.strokeStyle = '#ffe18a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx + 12, hy - 10); ctx.lineTo(hx + 22, hy); ctx.moveTo(hx + 22, hy - 10); ctx.lineTo(hx + 12, hy); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = clock * 4 + (i * Math.PI * 2) / 3; ctx.fillStyle = '#ffe18a'; ctx.font = '700 20px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', hx + Math.cos(a) * 40, hy - 50 + Math.sin(a) * 10); }
  } else {
    ctx.fillStyle = d.action === 'breathe' && d.t < 0.9 ? '#fff6a0' : '#ffd84a'; ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(hx + 18, hy - 6, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  }
  if (d.action === 'breathe' && d.t < 0.9 && Math.random() < 0.4) parts.puff(d.x + d.face * (hx + 50), d.y + hy, '#5a4a44', 8, 0.8);
  ctx.fillStyle = red;
  ctx.beginPath(); ctx.moveTo(10, -30); ctx.lineTo(-30, -30 - 140 * (0.5 + 0.5 * flap)); ctx.lineTo(-100, -10 - 80 * flap); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  if (isLow(d) && Math.abs(d.x - g.giant.x) < 240) outlined(ctx, 'GRAB! (K)', d.x, d.y - DRAGON.h, '900 34px system-ui, sans-serif', '#ffd04a');
}
