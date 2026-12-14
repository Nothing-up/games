/**
 * Stateless Canvas 2D HUD, overlay, and voyage-map drawing routines for Inky the Kraken.
 * Extracted from kraken/game.ts so screen-layer rendering stays separate from simulation state.
 */
import { EYES, drawChestIcon } from './shop.ts';
import {
  BAY_TIME,
  CAM,
  H,
  HOME_BTN,
  MAP_STOPS,
  MIC,
  POWER_FULL,
  SEA_BTN,
  STORM_BTN,
  STORM_SAILORS,
  W,
  clamp,
  easeInOut,
  easeOut,
  lerp,
  type Mode,
  type Phase,
} from './constants.ts';

export interface KrakenWord {
  x: number;
  y: number;
  text: string;
  t: number;
  color: string;
  size: number;
  n: number;
}

export function drawPartyHat(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.35 + Math.sin(time * 2) * 0.05);
  ctx.fillStyle = '#ff5a9a'; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(0, -110); ctx.lineTo(40, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe14a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-18 + i * 11, -14 - i * 22, 6, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#7dffa8'; ctx.beginPath(); ctx.arc(0, -114, 13, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawPlayButton(
  ctx: CanvasRenderingContext2D,
  icon: 'play' | 'again',
  time: number,
  glow: (n: number) => number,
) {
  const x = W / 2, y = 128, r = 74 + Math.sin(time * 4) * 5;
  ctx.save();
  ctx.shadowColor = '#d8ff40'; ctx.shadowBlur = glow(40);
  ctx.fillStyle = '#d8ff40'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#10131f'; ctx.strokeStyle = '#10131f';
  if (icon === 'play') { ctx.beginPath(); ctx.moveTo(x - 22, y - 36); ctx.lineTo(x + 38, y); ctx.lineTo(x - 22, y + 36); ctx.closePath(); ctx.fill(); }
  else {
    ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, 36, -Math.PI * 0.35, Math.PI * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 20, y - 52); ctx.lineTo(x + 44, y - 26); ctx.lineTo(x + 10, y - 18); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawSeaButton(ctx: CanvasRenderingContext2D, time: number, glow: (n: number) => number) {
  const r = 56 + Math.sin(time * 3) * 4;
  ctx.save(); ctx.translate(SEA_BTN.x, SEA_BTN.y);
  ctx.shadowColor = '#5ad1ff'; ctx.shadowBlur = glow(30);
  ctx.fillStyle = '#5ad1ff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#0b1838'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const dy of [-14, 8]) { ctx.beginPath(); for (let x = -32; x <= 32; x += 4) { const yy = dy + Math.sin(x * 0.2 + time * 4) * 6; if (x === -32) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); } ctx.stroke(); }
  ctx.restore();
}

export function drawStormButton(ctx: CanvasRenderingContext2D, time: number, glow: (n: number) => number) {
  const r = 62 + Math.sin(time * 3 + 1) * 4, lit = (time % 3.2) < 0.12;
  ctx.save(); ctx.translate(STORM_BTN.x, STORM_BTN.y);
  ctx.shadowColor = '#b48cff'; ctx.shadowBlur = glow(lit ? 60 : 30);
  ctx.fillStyle = lit ? '#6a52b8' : '#3b2a78'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#d8ccff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#9aa0c4';
  ctx.beginPath(); ctx.arc(-18, -26, 16, 0, 7); ctx.arc(2, -32, 20, 0, 7); ctx.arc(22, -24, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe14a';
  ctx.beginPath(); ctx.moveTo(4, -20); ctx.lineTo(-12, 4); ctx.lineTo(0, 4); ctx.lineTo(-8, 24); ctx.lineTo(14, -4); ctx.lineTo(2, -4); ctx.lineTo(12, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c3ccd8'; ctx.strokeStyle = '#3c4a5c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(16, 34); ctx.quadraticCurveTo(30, 6, 44, -2); ctx.quadraticCurveTo(40, 18, 48, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#7fd3ff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); for (let x = -44; x <= 52; x += 4) { const yy = 38 + Math.sin(x * 0.18 + time * 5) * 5; if (x === -44) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); } ctx.stroke();
  ctx.restore();
}

export function drawHomeButton(ctx: CanvasRenderingContext2D) {
  ctx.save(); ctx.translate(HOME_BTN.x, HOME_BTN.y);
  ctx.fillStyle = 'rgba(216,255,64,0.9)'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill();
  ctx.fillStyle = '#10131f';
  ctx.beginPath(); ctx.moveTo(-18, 2); ctx.lineTo(0, -16); ctx.lineTo(18, 2); ctx.closePath(); ctx.fill();
  ctx.fillRect(-12, 2, 24, 16);
  ctx.restore();
}

export function drawCounter(ctx: CanvasRenderingContext2D, phase: Phase, mode: Mode, thrown: number) {
  if (phase === 'title' || thrown === 0) return;
  if (phase === 'sea') {
    ctx.save();
    ctx.fillStyle = '#bfe9ff'; ctx.beginPath(); ctx.moveTo(30, 72); ctx.quadraticCurveTo(40, 40, 48, 20); ctx.quadraticCurveTo(56, 40, 66, 72); ctx.closePath(); ctx.fill();
    ctx.font = '900 54px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = '#0b1838'; ctx.strokeText(String(thrown), 80, 50); ctx.fillStyle = '#ffffff'; ctx.fillText(String(thrown), 80, 50);
    ctx.restore();
    return;
  }
  for (let i = 0; i < (mode === 'storm' ? STORM_SAILORS : 15); i++) {
    const x = 40 + i * 34, y = 34, on = i < thrown;
    ctx.fillStyle = on ? '#bfe9ff' : 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.moveTo(x - 12, y + 12); ctx.quadraticCurveTo(x - 5, y - 4, x, y - 14); ctx.quadraticCurveTo(x + 5, y - 4, x + 12, y + 12); ctx.closePath(); ctx.fill();
  }
}

export function drawCamButton(ctx: CanvasRenderingContext2D, hasShipDrawing: boolean) {
  ctx.save(); ctx.translate(CAM.x, CAM.y);
  ctx.fillStyle = hasShipDrawing ? '#ffb13b' : '#d8ff40'; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
  ctx.fillStyle = '#10131f';
  ctx.beginPath(); ctx.roundRect(-24, -12, 48, 32, 6); ctx.fill(); ctx.fillRect(-10, -18, 20, 8);
  ctx.fillStyle = hasShipDrawing ? '#ffb13b' : '#d8ff40'; ctx.beginPath(); ctx.arc(0, 4, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#10131f'; ctx.beginPath(); ctx.arc(0, 4, 5, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawDayBadge(ctx: CanvasRenderingContext2D, day: string | null, time: number) {
  if (!day) return;
  const x = W - 190, y = 128, r = 44 + Math.sin(time * 3) * 3;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,14,30,0.75)'; ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  if (day === 'golden') { ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fill(); ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(-7, -7, 7, 0, 7); ctx.fill(); }
  else if (day === 'rainbow') { ['#ff5a5a', '#ffb13b', '#ffe14a', '#5ad16a', '#4ab4ff'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 14, 30 - i * 6, Math.PI, 0); ctx.stroke(); }); }
  else if (day === 'hat') { ctx.save(); ctx.scale(0.4, 0.4); drawPartyHat(ctx, 0, 50, time); ctx.restore(); }
  else if (day === 'disco') { for (let i = 0; i < 6; i++) { ctx.fillStyle = `hsl(${(time * 120 + i * 60) % 360},100%,65%)`; ctx.beginPath(); ctx.arc(Math.cos(i) * 20, Math.sin(i) * 20, 8, 0, 7); ctx.fill(); } }
  else { ctx.fillStyle = '#fff6c8'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? 10 : 24; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

export function drawPower(
  ctx: CanvasRenderingContext2D,
  phase: Phase,
  power: number,
  superT: number,
  time: number,
  glow: (n: number) => number,
) {
  const on = phase === 'ships' || phase === 'between' || phase === 'sea' || phase.startsWith('crab') || phase.startsWith('shark');
  if (!on || (power === 0 && superT <= 0)) return;
  const full = power >= POWER_FULL, y = 86;
  ctx.save();
  for (let i = 0; i < POWER_FULL; i++) {
    const x = 44 + i * 40, lit = i < power;
    const r = 14 + (full ? Math.sin(time * 8 + i * 0.6) * 3 : 0);
    ctx.fillStyle = lit ? (full ? '#ffd54a' : '#ff9f3a') : 'rgba(255,255,255,0.14)';
    if (full) { ctx.shadowColor = '#ffd54a'; ctx.shadowBlur = glow(18); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (full) {
    const x = 44 + POWER_FULL * 40 + 10;
    ctx.fillStyle = '#3a0712'; ctx.beginPath(); ctx.ellipse(x, y, 20, 14 + Math.sin(time * 10) * 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4f1e8'; for (const dx of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(x + dx - 4, y - 12); ctx.lineTo(x + dx + 4, y - 12); ctx.lineTo(x + dx, y - 4); ctx.fill(); }
  }
  ctx.restore();
}

export function drawBayClock(ctx: CanvasRenderingContext2D, bayT: number) {
  const x = W / 2, y = 64, left = clamp(bayT / BAY_TIME, 0, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,24,0.7)'; ctx.beginPath(); ctx.arc(x, y, 46, 0, 7); ctx.fill();
  ctx.strokeStyle = left < 0.2 ? '#ff7a5a' : '#ffd54a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  if (left > 0) { ctx.beginPath(); ctx.arc(x, y, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke(); }
  drawChestIcon(ctx, x, y + 6, 20);
  ctx.restore();
}

export function drawStarfish(
  ctx: CanvasRenderingContext2D,
  phase: Phase,
  starfishWon: number,
  starfishT: number,
  time: number,
  glow: (n: number) => number,
) {
  for (let i = 0; i < starfishWon; i++) {
    const k = clamp((starfishT - 1.2 - i * 0.45) / 0.35, 0, 1);
    if (k <= 0) continue;
    const x = 330 + (i - (starfishWon - 1) / 2) * 140 * (phase === 'done' ? 0.75 : 1), y = 380 - (i % 2) * 40;
    const sc = (k < 1 ? easeOut(k) * 1.25 : 1) * (phase === 'done' ? 0.75 : 1);
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(Math.sin(time * 2 + i) * 0.12);
    ctx.fillStyle = '#ff8a3d'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.shadowColor = '#ffb35a'; ctx.shadowBlur = glow(24);
    ctx.beginPath();
    for (let j = 0; j < 10; j++) { const a = (j * Math.PI) / 5 - Math.PI / 2, rr = j % 2 ? 24 : 58; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-9, -4, 4.5, 0, 7); ctx.arc(9, -4, 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 4, 8, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  }
}

export function drawVoyageMap(
  ctx: CanvasRenderingContext2D,
  opts: {
    stop: number;
    mapFrom: number;
    mapT: number;
    time: number;
    eyeStyle: string;
    glow: (n: number) => number;
    drawCrown: (x: number, y: number) => void;
  },
) {
  const { stop, mapFrom, mapT, time, eyeStyle, glow, drawCrown } = opts;
  ctx.save();
  ctx.fillStyle = 'rgba(3,8,20,0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#123a5e'; ctx.strokeStyle = '#d9c38a'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(120, 150, W - 240, H - 260, 40); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,210,255,0.25)'; ctx.lineWidth = 3;
  for (let r = 0; r < 6; r++) { ctx.beginPath(); for (let x = 160; x <= W - 160; x += 10) { const y = 220 + r * 95 + Math.sin(x * 0.02 + time + r) * 6; if (x === 160) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.setLineDash([16, 18]); ctx.strokeStyle = 'rgba(255,240,200,0.8)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); MAP_STOPS.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else { const a = MAP_STOPS[i - 1]; ctx.quadraticCurveTo((a.x + s.x) / 2, Math.min(a.y, s.y) - 120, s.x, s.y); } }); ctx.stroke();
  ctx.setLineDash([]);
  MAP_STOPS.forEach((s, i) => {
    ctx.save(); ctx.translate(s.x, s.y);
    const here = i === stop;
    ctx.fillStyle = i === 3 ? '#e7c46a' : '#2a6f4a'; ctx.beginPath(); ctx.ellipse(0, 30, here ? 120 : 100, here ? 44 : 36, 0, 0, 7); ctx.fill();
    if (i === 0) {
      ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.moveTo(-60, -10); ctx.lineTo(-10, -10); ctx.lineTo(-20, 8); ctx.lineTo(-52, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-36, -60); ctx.lineTo(-36, -12); ctx.lineTo(-12, -12); ctx.fill();
      ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(40, -10, 26, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(66, -40, 14, 0.6, 5.6); ctx.lineTo(66, -40); ctx.fill();
    } else if (i === 1) {
      ctx.fillStyle = '#7d84a8'; ctx.beginPath(); ctx.arc(-34, -66, 24, 0, 7); ctx.arc(-4, -76, 30, 0, 7); ctx.arc(28, -64, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-16, -20); ctx.lineTo(-2, -20); ctx.lineTo(-12, 6); ctx.lineTo(14, -28); ctx.lineTo(0, -28); ctx.lineTo(10, -52); ctx.fill();
      ctx.fillStyle = '#9fb3c8'; ctx.beginPath(); ctx.moveTo(30, 20); ctx.quadraticCurveTo(46, -20, 70, -26); ctx.quadraticCurveTo(62, 0, 74, 20); ctx.fill();
    } else if (i === 2) {
      drawChestIcon(ctx, -30, 0, 28); drawChestIcon(ctx, 30, 4, 24); drawChestIcon(ctx, 0, -34, 26);
    } else {
      drawCrown(0, -40);
    }
    if (i < stop) {
      ctx.fillStyle = '#ffd54a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath();
      for (let j = 0; j < 10; j++) { const a = (j * Math.PI) / 5 - Math.PI / 2, rr = j % 2 ? 14 : 32; ctx.lineTo(70 + Math.cos(a) * rr, -70 + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  });
  const k = easeInOut(mapT / 2.4), a = MAP_STOPS[mapFrom], b = MAP_STOPS[stop];
  const mx = lerp(a.x, b.x, k), my = lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 120 - 70 + Math.sin(time * 3) * 6;
  ctx.save(); ctx.translate(mx, my); ctx.scale(0.36, 0.36);
  ctx.fillStyle = '#0a0a12'; ctx.strokeStyle = 'rgba(140,130,255,0.8)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-170, 40); ctx.bezierCurveTo(-200, -120, -95, -260, 0, -260); ctx.bezierCurveTo(95, -260, 200, -120, 170, 40); ctx.quadraticCurveTo(0, 130, -170, 40); ctx.fill(); ctx.stroke();
  for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.moveTo(-120 + j * 48, 60); ctx.quadraticCurveTo(-140 + j * 48 + Math.sin(time * 6 + j) * 20, 160, -110 + j * 48, 220); ctx.lineWidth = 26; ctx.strokeStyle = '#0a0a12'; ctx.stroke(); }
  const eye = EYES[eyeStyle] || EYES.green;
  ctx.fillStyle = eye.stops[1]; ctx.shadowColor = eye.glow; ctx.shadowBlur = glow(30);
  ctx.beginPath(); ctx.ellipse(-62, -30, 38, 28, 0, 0, 7); ctx.ellipse(62, -30, 38, 28, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
  if (mapT > 1) drawPlayButton(ctx, 'play', time, glow);
}

export function drawWords(ctx: CanvasRenderingContext2D, words: readonly KrakenWord[]) {
  for (const w of words) {
    const k = w.t / 1.1, pop = Math.min(1, w.t / 0.15);
    const sc = (0.4 + 0.6 * pop + Math.sin(Math.min(1, w.t / 0.25) * Math.PI) * 0.25) * (1 + k * 0.1);
    ctx.save(); ctx.translate(w.x, w.y - k * 50); ctx.rotate(Math.sin(w.t * 9) * 0.06); ctx.scale(sc, sc);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
    ctx.font = `900 ${w.size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = w.n > 1 ? `${w.text} ×${w.n}` : w.text;
    ctx.lineJoin = 'round'; ctx.lineWidth = w.size * 0.16; ctx.strokeStyle = '#0b1838'; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = w.color; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}

export function drawMic(ctx: CanvasRenderingContext2D, hasRoar: boolean) {
  ctx.save(); ctx.translate(MIC.x, MIC.y);
  ctx.fillStyle = hasRoar ? '#ff7a9a' : '#d8ff40'; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
  ctx.fillStyle = '#10131f';
  ctx.beginPath(); ctx.roundRect(-10, -26, 20, 32, 10); ctx.fill();
  ctx.strokeStyle = '#10131f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -6, 17, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(0, 22); ctx.moveTo(-9, 22); ctx.lineTo(9, 22); ctx.stroke();
  ctx.restore();
}

export function drawRecording(
  ctx: CanvasRenderingContext2D,
  rec: 'idle' | 'ask' | 'recording' | 'done',
  recLevel: number,
  recT: number,
  time: number,
) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, live = rec === 'recording';
  const r = 110 + (live ? recLevel * 160 : 0) + (rec === 'ask' ? Math.sin(time * 6) * 8 : 0);
  ctx.fillStyle = live ? 'rgba(255,60,90,0.35)' : 'rgba(216,255,64,0.25)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.fillStyle = live ? '#ff3c5a' : rec === 'done' ? '#7dffa8' : '#d8ff40'; ctx.beginPath(); ctx.arc(cx, cy, 100, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); ctx.scale(2.4, 2.4);
  ctx.fillStyle = '#10131f'; ctx.beginPath(); ctx.roundRect(-10, -26, 20, 32, 10); ctx.fill();
  ctx.strokeStyle = '#10131f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -6, 17, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(0, 22); ctx.moveTo(-9, 22); ctx.lineTo(9, 22); ctx.stroke();
  ctx.restore();
  if (live) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, 124, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, 1 - recT / 2.5)); ctx.stroke();
  }
}
