/**
 * Rumble's certificate (28 November 2026): after a whole game is won (or a level he made himself), the host shows a
 * "Print Rumble's certificate" button under the game (engine/certificate.ts). The page is the champion's: the giant
 * he played as, the stars from each stage, the time, the challenge badges in his gem jar, today's hat, and the
 * painted title poster when it has loaded.
 */
import { CERT_H, CERT_W, certificateFrame, certificateLine, type Certificate } from '../engine/certificate.ts';
import { clockText } from '../engine/kit.ts';
import { todayKey } from '../engine/daily.ts';
import { RUNS } from './sim.ts';
import { SKINS } from './skins.ts';
import { DAYS } from './days.ts';
import { GIANT_FULL, GIANT_NAME } from './name.ts';
import { art, drawHat } from './view.ts';

export interface PrizeFacts {
  /** 'game': the town and the castle; 'mine': a level he made in the level maker. */
  kind: 'game' | 'mine';
  skin: string;
  /** Stars for each stage played, and what each was ('Town', 'Castle', 'His level'). */
  stars: number[]; labels: string[];
  /** Seconds for the whole game, when it was played from the town. */
  time?: number;
  smashed: number; gems: number;
  /** Challenge badges in the gem jar (sim.ts RUNS ids). */
  badges: string[];
  /** The challenge done this game, if any. */
  run?: string;
  day: string | null;
  boss?: 'colossus' | 'dragon';
}

export function makePrize(f: PrizeFacts): Certificate {
  return {
    label: `Print ${GIANT_NAME}'s certificate`,
    draw(ctx, w = CERT_W, h = CERT_H) { drawPrize(ctx, w, h, f); },
  };
}

const star = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) => {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
  ctx.fillStyle = on ? '#e8b21e' : 'rgba(58,42,16,.12)'; ctx.fill();
  ctx.strokeStyle = '#8a6408'; ctx.lineWidth = 4; ctx.stroke();
};

export function drawPrize(ctx: CanvasRenderingContext2D, w: number, h: number, f: PrizeFacts) {
  certificateFrame(ctx, w, h, GIANT_FULL);
  certificateLine(ctx, f.kind === 'game' ? 'CHAMPION' : 'LEVEL MAKER CHAMPION', w / 2, 320, 88, '#b5452f');
  certificateLine(ctx, f.kind === 'game' ? 'beat the Clockwork Colossus and the dragon, and smashed the town and the castle'
    : `played his own town and beat the ${f.boss === 'dragon' ? 'dragon' : 'Clockwork Colossus'} at the end of it`, w / 2, 410, 34);
  // the picture: the painted poster, framed, at the left
  const pic = art().title;
  const px = 150, py = 480, pw = 640, ph = 360;
  if (pic && pic.complete && pic.naturalWidth > 0) {
    ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 24); ctx.clip();
    const k = Math.max(pw / pic.naturalWidth, ph / pic.naturalHeight);
    ctx.drawImage(pic, px + (pw - pic.naturalWidth * k) / 2, py + (ph - pic.naturalHeight * k) / 2, pic.naturalWidth * k, pic.naturalHeight * k);
    ctx.restore();
  } else { ctx.fillStyle = '#efe2c4'; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 24); ctx.fill(); }
  ctx.strokeStyle = '#c8961e'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 24); ctx.stroke();
  // the giant he played as: a stone face in his skin's colours, wearing today's hat
  const s = SKINS.find((k) => k.id === f.skin) ?? SKINS[0];
  const fx = px + pw - 70, fy = py + ph - 40;
  const gr = ctx.createLinearGradient(fx - 80, fy - 80, fx + 80, fy + 80); gr.addColorStop(0, s.light); gr.addColorStop(1, s.base);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(fx, fy, 80, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = '#3a2a10'; ctx.stroke();
  ctx.fillStyle = s.eye; ctx.fillRect(fx - 40, fy - 18, 26, 16); ctx.fillRect(fx + 14, fy - 18, 26, 16);
  ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(fx, fy + 14, 30, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  const hat = DAYS.find((d) => d.id === f.day)?.hat;
  if (hat) { ctx.save(); ctx.translate(fx, fy - 74); ctx.scale(2.2, 2.2); drawHat(ctx, hat, 0, 0, 0); ctx.restore(); }

  // the numbers, at the right
  const rx = 1230;
  certificateLine(ctx, `as the ${s.name} giant`, rx, 520, 46);
  const labels = f.labels;
  f.stars.forEach((n, i) => {
    const y = 610 + i * 96;
    certificateLine(ctx, labels[i] ?? '', rx - 230, y, 42);
    for (let k = 0; k < 3; k++) star(ctx, rx - 60 + k * 110, y, 40, k < n);
  });
  let y = 610 + f.stars.length * 96 + 10;
  if (f.time !== undefined) { certificateLine(ctx, `Time ${clockText(f.time)}`, rx, y, 44); y += 66; }
  certificateLine(ctx, `${f.smashed} smashed  ·  ${f.gems} gems eaten`, rx, y, 38); y += 64;
  const badges = RUNS.filter((r) => r.id !== 'normal' && f.badges.includes(r.id));
  if (badges.length) { certificateLine(ctx, `Badges: ${badges.map((b) => `🏅 ${b.name}`).join('   ')}`, rx, y, 32, '#8a5a10'); y += 52; }
  const done = RUNS.find((r) => r.id === f.run && r.id !== 'normal');
  if (done) certificateLine(ctx, `Challenge done: ${done.name}!`, rx, y, 34, '#b5452f');
  certificateLine(ctx, `${todayKey()}  ·  Rock Giant, a game designed by an eight-year-old game maker`, w / 2, h - 130, 28, '#6a5a3a');
}
