/**
 * Prizes to hold (28 November 2026): a game hands the host a certificate (Instance.certificate), the host shows a
 * "Print a certificate" button under the game, and a tap prints it on an A4 page, landscape: a crown certificate, the
 * sticker book as a sheet of stickers, a champion's badge. It prints from a hidden frame, so nothing is downloaded and
 * no window opens; the picture goes nowhere but the printer.
 */

/** A4 landscape at about 150 dots an inch: big enough to print sharp, small enough to draw at once. */
export const CERT_W = 1754, CERT_H = 1240;

export interface Certificate {
  /** The button's words under the game ("Print Inky's crown certificate"). */
  label: string;
  /** Draw the page: ctx is CERT_W by CERT_H. Images it uses should already be loaded. */
  draw(ctx: CanvasRenderingContext2D, w: number, h: number): void;
}

/** A frame for a certificate: cream paper, a gold double border with corner stars, and a big title. */
export function certificateFrame(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, accent = '#c8961e') {
  ctx.fillStyle = '#fff8e8'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent; ctx.lineWidth = 18; ctx.strokeRect(40, 40, w - 80, h - 80);
  ctx.lineWidth = 5; ctx.strokeRect(76, 76, w - 152, h - 152);
  const star = (x: number, y: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  };
  ctx.fillStyle = accent;
  for (const [x, y] of [[76, 76], [w - 76, 76], [76, h - 76], [w - 76, h - 76]]) star(x, y, 34);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 104px Georgia, "Times New Roman", serif'; ctx.fillStyle = '#3a2a10';
  ctx.fillText(title, w / 2, 200);
}

/** Write a line centred at y in the certificate's lettering. */
export function certificateLine(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 48, color = '#3a2a10') {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`; ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Print a certificate (call from a tap). */
export function printCertificate(c: Certificate) {
  const canvas = document.createElement('canvas'); canvas.width = CERT_W; canvas.height = CERT_H;
  c.draw(canvas.getContext('2d')!, CERT_W, CERT_H);
  const url = canvas.toDataURL('image/png');
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html><head><title>${c.label}</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0}img{width:100vw;height:100vh;object-fit:contain;display:block}</style></head><body><img src="${url}"></body></html>`);
  doc.close();
  const img = doc.querySelector('img')!;
  const go = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => frame.remove(), 60_000); };
  if (img.complete) go(); else img.onload = go;
}
